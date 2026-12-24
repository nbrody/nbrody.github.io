/**
 * Paints ground tiles off the main thread: aerial imagery underneath, then sidewalks, curbs,
 * asphalt, lane markings, crosswalks, paths and rails from the map data on top.
 * Nothing here is geometry, so streets follow the terrain exactly and cannot z-fight.
 */
import { fetchGzJson, decodeLine, SpatialIndex, rng } from './data.js';

let S, F, base, ready; const images = new Map();
const DRIVE = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link', 'busway']);
const RANK = { service: 0, living_street: 1, residential: 1, unclassified: 1, tertiary: 2, tertiary_link: 2, secondary: 3, secondary_link: 3, primary: 4, primary_link: 4, trunk: 5, trunk_link: 5, motorway: 6, motorway_link: 6 };
const PAVED = { asphalt: 'asphalt', concrete: 'concrete', paving_stones: 'pavers', sett: 'cobble', cobblestone: 'cobble', 'unhewn_cobblestone': 'cobble', bricks: 'brick', brick: 'brick', wood: 'wood', gravel: 'gravel', fine_gravel: 'gravel', compacted: 'gravel', dirt: 'dirt', ground: 'dirt', earth: 'dirt', unpaved: 'dirt', sand: 'sand', woodchips: 'dirt', grass: null };

function noiseTile(size, draw) { const c = new OffscreenCanvas(size, size), g = c.getContext('2d'); draw(g, size); return c; }
const pats = {};
function pattern(ctx, name, color) {
    const k = name + color; if (pats[k]) return pats[k];
    const r = rng(name.length * 977 + 5), N = 256;                      // 256 px = 12.8 m
    const c = noiseTile(N, g => {
        g.fillStyle = color; g.fillRect(0, 0, N, N);
        const speck = (n, a, s) => { for (let i = 0; i < n; i++) { g.fillStyle = r() < .5 ? `rgba(0,0,0,${a * r()})` : `rgba(255,255,255,${a * r()})`; g.fillRect(r() * N, r() * N, s, s); } };
        if (name === 'asphalt') {
            for (let i = 0; i < 26; i++) { const x = r() * N, y = r() * N, q = 14 + r() * 40, d = g.createRadialGradient(x, y, 0, x, y, q), v = r() < .5 ? '0,0,0' : '255,255,255'; d.addColorStop(0, `rgba(${v},.05)`); d.addColorStop(1, `rgba(${v},0)`); g.fillStyle = d; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { g.setTransform(1, 0, 0, 1, ox, oy); g.fillRect(x - q, y - q, 2 * q, 2 * q); } }
            g.setTransform(1, 0, 0, 1, 0, 0); speck(9000, .13, 1);
            g.strokeStyle = 'rgba(15,15,18,.28)'; g.lineWidth = .8; for (let i = 0; i < 3; i++) { let x = 30 + r() * 190, y = 30 + r() * 190; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (r() - .5) * 26; y += (r() - .5) * 26; g.lineTo(x, y); } g.stroke(); }
        } else if (name === 'pavers' || name === 'brick' || name === 'cobble') {
            const w = name === 'brick' ? 5 : name === 'cobble' ? 5 : 12, h = name === 'brick' ? 2.5 : name === 'cobble' ? 4 : 12, nx = Math.round(N / w), ny = Math.round(N / h);
            for (let j = 0; j < ny; j++) for (let i = -1; i < nx; i++) { const x = (i + (j % 2) * .5) * N / nx, y = j * N / ny; g.fillStyle = r() < .5 ? `rgba(0,0,0,${.14 * r()})` : `rgba(255,255,255,${.12 * r()})`; g.fillRect(x, y, N / nx, N / ny); g.strokeStyle = 'rgba(20,18,16,.32)'; g.lineWidth = name === 'cobble' ? 1.1 : .6; g.strokeRect(x, y, N / nx, N / ny); }
        } else if (name === 'wood') {
            for (let j = 0; j < 64; j++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,240,220'},${.16 * r()})`; g.fillRect(0, j * 4, N, 4); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, j * 4, N, .6); }
        } else { speck(7000, name === 'concrete' ? .08 : .2, name === 'concrete' ? 1 : 1.6); }
    });
    const p = ctx.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix().scale(.05)); return pats[k] = p;
}

async function init(m) {
    S = m.style; base = m.base; const doc = m.features ? JSON.parse(new TextDecoder().decode(m.features)) : await fetchGzJson(base + 'features.json');
    F = { meta: m.meta, idx: new SpatialIndex(96), ai: new SpatialIndex(96), pi: new SpatialIndex(96), li: new SpatialIndex(96), di: new SpatialIndex(96) };
    const nodes = new Map();
    F.roads = doc.roads.filter(r => !r.u).map(r => ({ ...r, p: decodeLine(r.p), rank: RANK[r.c] ?? -1, drive: DRIVE.has(r.c) }));
    for (const r of F.roads) {
        if (r.drive) for (let i = 0; i < r.p.length; i += 2) {
            const k = `${Math.round(r.p[i] * 2)},${Math.round(r.p[i + 1] * 2)}`, e = nodes.get(k) || { x: r.p[i], z: r.p[i + 1], arms: 0, w: 0, names: new Set() };
            e.arms += i === 0 || i === r.p.length - 2 ? 1 : 2; e.w = Math.max(e.w, r.w); nodes.set(k, e);
        }
        if (!r.b) F.idx.addLine(r, r.p, r.w / 2 + 4);
    }
    F.junction = new SpatialIndex(48); for (const e of nodes.values()) if (e.arms > 2) F.junction.add(e, e.x - e.w - 20, e.z - e.w - 20, e.x + e.w + 20, e.z + e.w + 20);
    F.areas = doc.areas.map((a, order) => ({ ...a, order, p: decodeLine(a.p), h: (a.h || []).map(decodeLine) })); for (const a of F.areas) F.ai.addLine(a, a.p, 1);
    for (const l of doc.lines) { if (l.u || l.b) continue; const q = { ...l, p: decodeLine(l.p) }; if (/^(rail|tram|light_rail|subway|narrow_gauge|miniature|preserved)$/.test(l.k)) F.li.addLine(q, q.p, 3); }
    for (const p of doc.points) if (p.k === 'crossing') { const q = { x: p.x / 10, z: p.z / 10, m: p.x_ }; const near = nearestRoad(q.x, q.z); if (near) { Object.assign(q, near); F.pi.add(q, q.x - 14, q.z - 14, q.x + 14, q.z + 14); } }
    for (const b of doc.buildings) { if (b.a < 60 || b.k === 'roof' || m.replaced?.includes(b.i)) continue; const q = { p: decodeLine(b.p) }; F.di.addLine(q, q.p, 1.5); }
    for (const d of m.decals || []) F.di.addLine(d, d.p, d.w || 2);
}
function nearestRoad(x, z) {
    let best = null, bd = 7;
    for (const r of F.idx.query(x - 6, z - 6, x + 6, z + 6)) if (r.drive) for (let i = 0; i + 3 < r.p.length; i += 2) {
        const ax = r.p[i], az = r.p[i + 1], dx = r.p[i + 2] - ax, dz = r.p[i + 3] - az, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d < bd) { bd = d; best = { a: Math.atan2(dz, dx), w: r.w, cx: ax + dx * t, cz: az + dz * t }; }
    }
    return best;
}
async function image(i, j) {
    const g = F.meta.ground; if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) return null;
    const k = `${i}_${j}`; let e = images.get(k);
    if (!e) { e = { p: fetch(`${base}ground/${k}.webp`).then(r => r.ok ? r.blob() : null).then(b => b && createImageBitmap(b)).catch(() => null) }; images.set(k, e); }
    e.t = performance.now(); const bmp = await e.p;
    if (images.size > 14) { const old = [...images].sort((a, b) => a[1].t - b[1].t)[0]; if (old[0] !== k) { images.delete(old[0]); old[1].p.then(b => b?.close?.()); } }
    return bmp;
}
let overview;
const trace = (g, p) => { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); };
const path = (g, p, holes) => { g.beginPath(); trace(g, p); g.closePath(); for (const h of holes || []) { trace(g, h); g.closePath(); } };
/** Dashes and side offsets for lane lines, interrupted at junctions. */
/** A line along a road, broken at junctions. With `only`, it is drawn just within that many meters of one. */
function laneLine(g, r, off, dash, gap, width, color, only = 0) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash ? [dash, gap] : []); g.lineCap = 'butt'; g.beginPath(); let open = false;
    const p = r.p; let ox = 0, oz = 0;
    for (let i = 0; i + 3 < p.length; i += 2) {
        const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz) || 1, nx = -dz / L * off, nz = dx / L * off, n = Math.max(1, Math.ceil(L / 2.5));
        for (let k = 0; k <= n; k++) {
            const x = p[i] + dx * k / n, z = p[i + 1] + dz * k / n; let hit = !!only;
            for (const e of F.junction.cellAt(x, z)) { const d = Math.hypot(x - e.x, z - e.z) - e.w / 2 - 2.6; if (d < 0) { hit = true; break; } if (d < only) hit = false; }
            if (hit) { open = false; continue; }
            if (!open) g.moveTo(x + nx, z + nz); else g.lineTo(x + nx, z + nz); open = true; ox = x; oz = z;
        }
    }
    g.stroke(); g.setLineDash([]);
}
async function paint(x0, z0, size, px) {
    const c = new OffscreenCanvas(px, px), g = c.getContext('2d', { alpha: false }), k = px / size, mpp = size / px, x1 = x0 + size, z1 = z0 + size, B = F.meta.bounds;
    g.fillStyle = S.ground || '#7d7a66'; g.fillRect(0, 0, px, px); g.imageSmoothingQuality = 'high'; g.setTransform(k, 0, 0, k, -x0 * k, -z0 * k);
    // Keep full-resolution aerial tiles local. The overview covers distant terrain,
    // while roads and buildings retain their own levels of detail.
    if (size > 192) {
        overview ||= fetch(base + 'overview.webp').then(r => r.blob()).then(createImageBitmap); const o = await overview; g.drawImage(o, B.x0, B.z0, B.x1 - B.x0, B.z1 - B.z0);
    } else {
        const jobs = []; for (let i = Math.floor((x0 - B.x0) / 1024); i <= Math.floor((x1 - B.x0 - .01) / 1024); i++) for (let j = Math.floor((z0 - B.z0) / 1024); j <= Math.floor((z1 - B.z0 - .01) / 1024); j++) jobs.push(image(i, j).then(b => [i, j, b]));
        for (const [i, j, b] of await Promise.all(jobs)) if (b) try { g.drawImage(b, B.x0 + i * 1024, B.z0 + j * 1024, 1024, 1024); } catch { /* evicted while painting: overview color stays */ }
    }
    if (S.tint) { g.fillStyle = S.tint; g.globalCompositeOperation = S.tintMode || 'soft-light'; g.fillRect(x0, z0, size, size); g.globalCompositeOperation = 'source-over'; }
    const fine = mpp < .2, mid = mpp < 1.2, colors = { asphalt: '#55565a', concrete: '#a9a59b', pavers: '#9c948a', cobble: '#77736d', brick: '#8f5d4a', wood: '#8a7256', gravel: '#a39a86', dirt: '#8d7a5e', sand: '#cdb990', ...S.colors };
    const pat = n => pattern(g, n, colors[n]);
    const areas = [...F.ai.query(x0, z0, x1, z1)].sort((a, b) => a.order - b.order);
    for (const a of areas) {
        const o = S.areasById && a.i in S.areasById ? S.areasById[a.i] : (S.areas || {})[a.k]; let fill = null, al = 1;
        if (o === null) continue; if (o) { fill = o.pattern ? pat(o.pattern) : o.color; al = o.alpha ?? 1; }
        else if (a.k === 'parking' && a.pk !== 'underground' && a.pk !== 'multi-storey') { fill = pat('asphalt'); al = .82; }
        else if (a.k === 'plaza' || a.k === 'square') { if (a.lu || /grass/.test(a.s || '')) continue; fill = pat(PAVED[a.s] || S.plaza || 'pavers'); al = .85; }
        else if (a.k === 'beach' || a.k === 'sand') { fill = pat('sand'); al = .45; }
        else if (a.k === 'swimming_pool') { fill = '#4fb3c9'; al = .9; }
        else if (a.k === 'garden' && a.a < 4000) { fill = '#5f7a45'; al = .25; }
        else if (a.k === 'track' && a.sp) { fill = '#a4553f'; al = .5; }
        if (!fill) continue;
        g.globalAlpha = al; g.fillStyle = fill; path(g, a.p, a.h); g.fill('evenodd'); g.globalAlpha = 1;
    }
    if (!mid) return c.transferToImageBitmap();
    // Contact shadow around buildings hides the footprint seam and grounds the walls.
    if (fine) for (const b of F.di.query(x0, z0, x1, z1)) if (!b.draw && b.w === undefined) { g.strokeStyle = 'rgba(25,22,18,.13)'; g.lineJoin = 'round'; path(g, b.p); for (const w of [2.2, 1.1]) { g.lineWidth = w; g.stroke(); } }
    const roads = [...F.idx.query(x0 - 4, z0 - 4, x1 + 4, z1 + 4)].sort((a, b) => a.rank - b.rank || a.i - b.i), own = r => (r.n && S.walkStreets?.[r.n]) || {}, walkOf = r => own(r).width ?? S.sidewalk ?? 2;
    g.lineJoin = 'round'; g.lineCap = 'round';
    const stroke = (r, w, st) => { g.strokeStyle = st; g.lineWidth = w; g.beginPath(); trace(g, r.p); g.stroke(); };
    // Paths first; streets then cut across them.
    for (const r of roads) if (r.rank < 0) {
        const m = PAVED[r.s] === undefined ? (/^(path|track|bridleway)$/.test(r.c) ? (S.path || 'dirt') : r.c === 'cycleway' ? 'asphalt' : (S.footway || 'concrete')) : PAVED[r.s]; if (!m) continue;
        g.globalAlpha = r.c === 'path' ? .72 : .92; if (fine && m !== 'dirt') stroke(r, r.w + .25, 'rgba(40,36,30,.3)'); stroke(r, r.w, r.c === 'cycleway' && S.cyclewayColor ? pattern(g, 'asphalt', S.cyclewayColor) : pat(m)); g.globalAlpha = 1;
        if (r.c === 'cycleway' && r.w > 2.2 && fine) { g.setLineDash([1.6, 2.4]); stroke(r, .09, 'rgba(240,215,90,.8)'); g.setLineDash([]); g.lineCap = 'round'; }
        if (r.c === 'steps' && fine) { g.setLineDash([.06, .28]); g.lineCap = 'butt'; stroke(r, r.w, 'rgba(30,28,24,.45)'); g.setLineDash([]); g.lineCap = 'round'; }
    }
    const urban = r => r.drive && r.rank < 5 && r.sw !== 'no' && r.sw !== 'none' && walkOf(r) > 0 && !(r.sw === undefined && S.sidewalkDefault === false);
    for (const r of roads) if (urban(r)) stroke(r, r.w + 2 * walkOf(r) + .4, 'rgba(50,46,40,.35)');
    for (const r of roads) if (urban(r)) stroke(r, r.w + 2 * walkOf(r), pat(own(r).walk || S.walk || 'concrete'));
    if (fine) for (const r of roads) if (urban(r)) {              // sidewalk joints
        g.strokeStyle = 'rgba(40,36,30,.34)'; g.lineWidth = .035; g.lineCap = 'butt'; g.beginPath(); let s = 0; const a = r.w / 2, b = a + walkOf(r);
        for (let i = 0; i + 3 < r.p.length; i += 2) { const dx = r.p[i + 2] - r.p[i], dz = r.p[i + 3] - r.p[i + 1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L; for (; s < L; s += 1.5) { const x = r.p[i] + ux * s, z = r.p[i + 1] + uz * s; if (x < x0 - 12 || x > x1 + 12 || z < z0 - 12 || z > z1 + 12) continue; for (const q of [-1, 1]) { g.moveTo(x - uz * a * q, z + ux * a * q); g.lineTo(x - uz * b * q, z + ux * b * q); } } s -= L; }
        g.stroke(); g.lineCap = 'round';
    }
    for (const r of roads) if (r.rank >= 0) stroke(r, r.w + (urban(r) ? .36 : .2), urban(r) ? '#bdb8ad' : 'rgba(60,56,48,.5)');
    for (const r of roads) if (r.rank >= 0) stroke(r, r.w + .06, 'rgba(38,36,34,.6)');
    for (const r of roads) if (r.rank >= 0) stroke(r, r.w, pat(PAVED[r.s] || S.road || 'asphalt'));
    if (mpp < .8) {
        const white = 'rgba(236,234,226,.82)', yellow = S.center === 'white' ? white : 'rgba(226,178,58,.88)';
        for (const r of roads) if (r.drive) {
            const lanes = r.l || (r.rank >= 3 ? 2 : r.rank === 2 ? 2 : 0), paved = PAVED[r.s] === undefined || PAVED[r.s] === 'asphalt' || PAVED[r.s] === 'concrete'; if (!paved) continue;
            const park = r.rank < 5 && r.w > lanes * 3.4 + 1.5 ? (r.w - lanes * 3.2) / 2 : .3, inner = r.w - 2 * park, lw = lanes ? inner / lanes : inner;
            if (fine && r.rank < 5) { g.globalAlpha = .1; for (let i = 0; i < Math.max(1, lanes); i++) for (const q of [-.8, .8]) laneLine(g, r, -inner / 2 + lw * (i + .5) + q, 0, 0, .5, '#15151a'); g.globalAlpha = 1; }
            if (!r.o && r.rank >= 2) { if (S.doubleCenter === false) laneLine(g, r, 0, 3, 6, .13, yellow); else { laneLine(g, r, .13, 0, 0, .1, yellow); laneLine(g, r, -.13, 0, 0, .1, yellow); } }
            else if (!r.o && r.rank === 1 && S.residentialCenter) laneLine(g, r, 0, 3, 9, .1, yellow);
            for (let i = 1; i < lanes; i++) { const off = -inner / 2 + lw * i; if (!r.o && Math.abs(off) < .4) continue; laneLine(g, r, off, 3, r.rank >= 5 ? 9 : 6, .12, white); }
            if (r.rank >= 5) for (const q of [-1, 1]) laneLine(g, r, q * (r.w / 2 - .5), 0, 0, .13, white);
            else if (/lane/.test(r.cy || '')) for (const q of [-1, 1]) { laneLine(g, r, q * (r.w / 2 - .6 - Math.max(1.6, park * .5)), 0, 0, .12, white); if (S.bikeLane) laneLine(g, r, q * (r.w / 2 - .3 - Math.max(1.6, park * .5) / 2), 0, 0, 1.3, S.bikeLane, 16); }
        }
        for (const q of F.pi.query(x0, z0, x1, z1)) if (q.m !== 'unmarked' && q.m !== 'no') {
            g.save(); g.translate(q.cx, q.cz); g.rotate(q.a); g.fillStyle = S.crosswalk || white; const w = q.w - .6;
            if (S.crosswalkStyle === 'lines') { g.fillRect(-1.6, -w / 2, .3, w); g.fillRect(1.3, -w / 2, .3, w); }
            else for (let y = -w / 2; y < w / 2 - .2; y += 1.05) g.fillRect(-1.5, y, 3, .52);
            g.restore();
        }
        for (const l of F.li.query(x0, z0, x1, z1)) {
            const tram = l.k === 'tram' || l.k === 'miniature'; g.lineCap = 'butt'; if (!tram) { stroke(l, 3.2, pattern(g, 'gravel', '#857b70')); g.setLineDash([.24, .42]); stroke(l, 2.5, 'rgba(66,52,42,.9)'); g.setLineDash([]); }
            const G = l.k === 'miniature' || l.k === 'narrow_gauge' ? .3 : .72; for (const q of [-G, G]) { g.strokeStyle = '#8d8782'; g.lineWidth = .09; g.beginPath(); for (let i = 0; i + 3 < l.p.length; i += 2) { const dx = l.p[i + 2] - l.p[i], dz = l.p[i + 3] - l.p[i + 1], L = Math.hypot(dx, dz) || 1; g.moveTo(l.p[i] - dz / L * q, l.p[i + 1] + dx / L * q); g.lineTo(l.p[i + 2] - dz / L * q, l.p[i + 3] + dx / L * q); } g.stroke(); }
        }
        if (fine) for (const a of areas) if (a.k === 'parking' && a.a > 350 && a.pk !== 'underground' && a.pk !== 'multi-storey') stalls(g, a, roads, white);
    }
    for (const d of F.di.query(x0, z0, x1, z1)) if (d.draw) {       // city-supplied decals: {p:[x,z..], draw:'fill'|'stroke', color|pattern, w, dash, alpha}
        g.globalAlpha = d.alpha ?? 1; const st = d.pattern ? pattern(g, d.pattern, d.color || colors[d.pattern]) : d.color; g.setLineDash(d.dash || []); g.lineCap = d.cap || 'butt';
        if (d.draw === 'fill') { path(g, d.p, d.h); g.fillStyle = st; g.fill('evenodd'); } else { g.beginPath(); trace(g, d.p); if (d.close) g.closePath(); g.strokeStyle = st; g.lineWidth = d.w || .1; g.stroke(); }
        g.setLineDash([]); g.globalAlpha = 1;
    }
    return c.transferToImageBitmap();
}
/** Stall lines on both sides of mapped parking aisles. Shared with the parked-car placement (furniture.js). */
function stalls(g, a, roads, color) {
    g.save(); path(g, a.p, a.h); g.clip('evenodd'); g.strokeStyle = color; g.lineWidth = .1; g.lineCap = 'butt'; g.beginPath();
    for (const r of roads) if (r.c === 'service' && r.sv === 'parking_aisle') { let s = 2; for (let i = 0; i + 3 < r.p.length; i += 2) { const dx = r.p[i + 2] - r.p[i], dz = r.p[i + 3] - r.p[i + 1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L; for (; s < L - 1; s += 2.7) for (const q of [-1, 1]) { const x = r.p[i] + ux * s, z = r.p[i + 1] + uz * s; g.moveTo(x - uz * 2.9 * q, z + ux * 2.9 * q); g.lineTo(x - uz * 7.9 * q, z + ux * 7.9 * q); } s = Math.max(0, s - L); } }
    g.stroke(); g.restore();
}
onmessage = async ({ data: m }) => {
    if (m.type === 'init') { ready = init(m).then(() => postMessage({ type: 'ready' }), e => postMessage({ type: 'error', message: String(e.stack || e) })); return; }
    await ready;
    try { const bmp = await paint(m.x0, m.z0, m.size, m.px); postMessage({ type: 'tile', id: m.id, bmp }, [bmp]); }
    catch (e) { postMessage({ type: 'tile', id: m.id, error: String(e.stack || e) }); }
};
