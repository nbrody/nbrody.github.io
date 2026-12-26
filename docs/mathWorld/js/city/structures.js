/** Bridges, piers, walls and fences built from mapped lines and areas. Decks are walkable (see Decks). */
import * as THREE from 'three';
import { decodeLine, pointInRing, SpatialIndex } from './data.js';
import { mergeGeometries, tinted } from './merge.js';

/** Raised walkable surfaces: strips {p, y[], w} and polygons {ring, y}. */
export class Decks {
    constructor() { this.idx = new SpatialIndex(24); }
    strip(p, y, w) { const s = { p, y, w }; this.idx.addLine(s, p, w / 2); return s; }
    area(ring, y) { const s = { ring, h: y }; this.idx.addLine(s, ring, 0); return s; }
    /** Highest deck at (x,z) not above maxY. */
    at(x, z, maxY) {
        let best = -Infinity;
        for (const s of this.idx.cellAt(x, z)) {
            if (s.ring) { if (s.h <= maxY && s.h > best && pointInRing(s.ring, x, z)) best = s.h; continue; }
            const p = s.p; for (let i = 0, k = 0; i + 3 < p.length; i += 2, k++) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = dx * dx + dz * dz || 1, t = ((x - p[i]) * dx + (z - p[i + 1]) * dz) / L; if (t < -.02 || t > 1.02) continue; if (Math.abs((x - p[i]) * dz - (z - p[i + 1]) * dx) / Math.sqrt(L) > s.w / 2) continue; const y = s.y[k] + (s.y[k + 1] - s.y[k]) * Math.max(0, Math.min(1, t)); if (y <= maxY && y > best) best = y; }
        }
        return best;
    }
}
function resample(p, step) { const o = [p[0], p[1]]; for (let i = 0; i + 3 < p.length; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.ceil(L / step)); for (let k = 1; k <= n; k++) o.push(p[i] + (p[i + 2] - p[i]) * k / n, p[i + 1] + (p[i + 3] - p[i + 1]) * k / n); } return new Float32Array(o); }
function lengths(p) { const s = [0]; for (let i = 2; i < p.length; i += 2) s.push(s[s.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); return s; }
/** Ribbon cross-section swept along a line: prof = [[offset, dy], ...] */
export function sweep(p, y, prof, color, closed = false) {
    const n = p.length / 2, m = prof.length, pos = [], idx = [], nx = [], nz = []; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[2 * b] - p[2 * a], dz = p[2 * b + 1] - p[2 * a + 1], L = Math.hypot(dx, dz) || 1; nx.push(-dz / L); nz.push(dx / L); }
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k + 1 < m + (closed ? 1 : 0); k++) { const A = prof[k], B = prof[(k + 1) % m], v = pos.length / 3, P = (j, q) => pos.push(p[2 * j] + nx[j] * q[0], y[j] + q[1], p[2 * j + 1] + nz[j] * q[0]); P(i, A); P(i + 1, A); P(i + 1, B); P(i, B); idx.push(v, v + 1, v + 2, v, v + 2, v + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return tinted(g, color);
}
export function boxAt(x, y, z, w, h, d, rot, color) { const g = new THREE.BoxGeometry(w, h, d); if (rot) g.rotateY(rot); g.translate(x, y, z); g.deleteAttribute('uv'); return tinted(g, color); }

export class Structures {
    constructor(world, doc) {
        this.world = world; this.group = new THREE.Group(); this.group.name = 'structures'; const f = world.field, D = world.decks, geo = [], C = world.config, skip = world.replaced, S = { deck: '#6d6c69', side: '#a9a69c', rail: '#8f9391', pier: '#8a7760', pile: '#5c4c3d', wall: '#a39a8a', fence: '#8d8068', hedge: '#4f6638', ...(C.structures || {}) };
        const cells = new Map(), put = (g, x, z) => { const k = `${Math.floor(x / 384)},${Math.floor(z / 384)}`; let a = cells.get(k); if (!a) cells.set(k, a = []); a.push(g); }; this.bridges = [];
        // Bridges: consecutive tagged ways are joined by levels sampled at their mapped ends.
        const ends = new Map(), K = (x, z) => `${Math.round(x)},${Math.round(z)}`, br = doc.roads.filter(r => r.b && !r.u && !skip.has('w' + r.i)); for (const r of br) { r.q = resample(decodeLine(r.p), 6); for (const i of [0, r.q.length - 2]) { const k = K(r.q[i], r.q[i + 1]); ends.set(k, (ends.get(k) || 0) + 1); } }
        const ground = new Set(); for (const r of doc.roads) if (!r.b && !r.u) { const q = decodeLine(r.p); ground.add(K(q[0], q[1])); ground.add(K(q[q.length - 2], q[q.length - 1])); }
        const lifted = new Map();
        for (const r of br) {
            const q = r.q, n = q.length / 2, s = lengths(q), L = s[n - 1] || 1, up = (i) => { const k = K(q[i], q[i + 1]); if (lifted.has(k)) return lifted.get(k); let y = f.at(q[i], q[i + 1]); if (!ground.has(k) && ends.get(k) > 1) y = Math.max(y, midLevel(f, q) + 5.6); lifted.set(k, y); return y; };
            const y0 = up(0), y1 = up(2 * n - 2), y = Float32Array.from({ length: n }, (_, i) => y0 + (y1 - y0) * s[i] / L); let lo = 1e9; for (let i = 0; i < n; i++) lo = Math.min(lo, y[i] - f.at(q[2 * i], q[2 * i + 1])); const foot = r.w < 4.6, w = r.w + (foot ? .3 : 2.6), t = foot ? .35 : .95;
            D.strip(q, y.map(v => v + .03), w); const m = (n >> 1) * 2, X = q[m], Z = q[m + 1]; put(sweep(q, y, [[-w / 2, .03], [w / 2, .03]], S.deck), X, Z); put(sweep(q, y, [[w / 2, .03], [w / 2, -t], [-w / 2, -t], [-w / 2, .03]], S.side), X, Z);
            if (!foot) { for (const a of [-1, 1]) put(sweep(q, y, [[a * (w / 2 - .02), .03], [a * (w / 2 - .02), .85], [a * (w / 2 - .27), .85], [a * (w / 2 - .27), .03]], S.side), X, Z); if (r.c !== 'service') { if (!r.o) put(sweep(q, y, [[-.18, .055], [.18, .055]], '#d9ab45'), X, Z); for (const a of [-1, 1]) put(sweep(q, y, [[a * (r.w / 2 - .5) - .07, .055], [a * (r.w / 2 - .5) + .07, .055]], '#e2e0d8'), X, Z); } }
            else for (const a of [-1, 1]) { put(sweep(q, y, [[a * (w / 2 - .05), 1.02], [a * (w / 2 + .03), 1.02], [a * (w / 2 + .03), 1.1], [a * (w / 2 - .05), 1.1]], S.rail, true), X, Z); for (let i = 0; i < n; i++) put(boxAt(q[2 * i] + 0, y[i] + .55, q[2 * i + 1], .07, 1.1, .07, 0, S.rail).translate(...normal(q, i, a * w / 2)), X, Z); }
            this.bridges.push({ ...r, y });
            if (S.customSupports?.includes(r.i)) continue;
            for (let i = 1; i + 1 < n; i++) if (Math.floor(s[i] / 24) !== Math.floor(s[i - 1] / 24)) { const g = f.at(q[2 * i], q[2 * i + 1]), h = y[i] - t - g; if (h > 1.8) { const [ax, , az] = normal(q, i, 1); put(boxAt(q[2 * i], g + h / 2 - .5, q[2 * i + 1], Math.max(.7, w * .55), h + 1, .8, -Math.atan2(az, ax), S.side), X, Z); } }
        }
        // Piers: mapped platforms over water, on piles.
        for (const a of doc.areas) if (a.k === 'pier' && !skip.has(a.i)) { const p = decodeLine(a.p); this.pier(p, C.pierHeight?.(a, world) ?? 4.2, S, put); }
        for (const l of doc.lines) if (!open(l, S) && /^(wall|retaining_wall|fence|hedge|city_wall|guard_rail)$/.test(l.k) && !l.u) { const p = resample(decodeLine(l.p), 5), h = Math.min(4, parseFloat(l.h) || (l.k === 'fence' ? 1.5 : l.k === 'hedge' ? 1.4 : 1.1)), t = l.k === 'hedge' ? .8 : l.k === 'fence' ? .06 : .3, y = Float32Array.from({ length: p.length / 2 }, (_, i) => f.at(p[2 * i], p[2 * i + 1])); put(sweep(p, y, [[-t / 2, -.4], [-t / 2, h], [t / 2, h], [t / 2, -.4]], S[l.k] || S.wall), p[0], p[1]); if (h > .55) for (let i = 0; i + 3 < p.length; i += 2) world.solids.segment(p[i], p[i + 1], p[i + 2], p[i + 3], y[i >> 1] - 1, y[i >> 1] + h); }
        this.fences(doc, S, f);
        this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: THREE.DoubleSide, envMapIntensity: .5 });
        for (const list of cells.values()) { const m = new THREE.Mesh(mergeGeometries(list), this.mat); m.castShadow = m.receiveShadow = true; m.userData.noCollision = true; m.matrixAutoUpdate = false; m.geometry.computeBoundingSphere(); this.group.add(m); list.forEach(g => g.dispose()); }
    }
    /** Railings and wire fences: a ribbon whose gaps are cut in the shader, dithered away with distance. */
    fences(doc, S, f) {
        const cells = new Map(), dark = new THREE.Color(S.railing || '#2b302f'), wire = new THREE.Color('#8f9694');
        for (const l of doc.lines) if (open(l, S) && !l.u) {
            const p = resample(decodeLine(l.p), 4), h = Math.min(3.2, parseFloat(l.h) || (/chain|wire/.test(l.ft || '') ? 1.8 : 1.15)), k = `${Math.floor(p[0] / 384)},${Math.floor(p[1] / 384)}`, mesh = /chain|wire/.test(l.ft || '') ? 1 : 0, c = mesh ? wire : dark; let e = cells.get(k); if (!e) cells.set(k, e = { p: [], n: [], u: [], c: [], i: [] }); let s = 0;
            for (let i = 0; i < p.length; i += 2) {
                const a = Math.max(0, i - 2), b = Math.min(p.length - 2, i + 2), dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], L = Math.hypot(dx, dz) || 1, y = f.at(p[i], p[i + 1]), v = e.p.length / 3; if (i) s += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
                e.p.push(p[i], y, p[i + 1], p[i], y + h, p[i + 1]); for (let q = 0; q < 2; q++) { e.n.push(-dz / L, 0, dx / L); e.u.push(s, q * h, h + mesh * 10); e.c.push(c.r, c.g, c.b); } if (i) e.i.push(v - 2, v, v + 1, v - 2, v + 1, v - 1);
                if (i && h > .55) this.world.solids.segment(p[i - 2], p[i - 1], p[i], p[i + 1], y - 1, y + h);
            }
        }
        if (!cells.size) return; const m = this.fenceMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .2, side: THREE.DoubleSide, envMapIntensity: .5 });
        m.onBeforeCompile = s => {
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aF;varying vec3 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=aF;');
            s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;').replace('#include <map_fragment>', `
                { bool net=vF.z>8.; float h=net?vF.z-10.:vF.z, u=vF.x, v=vF.y, w=max(fwidth(u),fwidth(v)); float post=step(abs(fract(u/2.4)-.5)*2.4,.035+w*.4), rail=step(abs(v-h+.04),.025+w*.4)+(net?0.:step(abs(v-.14),.02+w*.4)); float cover, near;
                  if(net){ vec2 d=vec2(u+v,u-v)/.085; vec2 q=abs(fract(d)-.5); near=step(.455,max(q.x,q.y)); cover=.17; w/=.085; } else { near=step(abs(fract(u/.13)-.5)*.13,.011)*step(v,h-.02); cover=.17; w/=.13; }
                  float dither=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float fill=mix(near,step(dither,cover),smoothstep(.25,.5,w)); if(max(fill,min(1.,post+rail))<.5) discard; }`);
        }; m.customProgramCacheKey = () => 'city-fence';
        for (const e of cells.values()) { const g = new THREE.BufferGeometry(); for (const [n, a, z] of [['position', e.p, 3], ['normal', e.n, 3], ['aF', e.u, 3], ['color', e.c, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, z)); g.setIndex(e.i); g.computeBoundingSphere(); const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.userData.noCollision = true; q.matrixAutoUpdate = false; this.group.add(q); }
    }
    pier(p, y, S, put) {
        const f = this.world.field, V = []; for (let i = 0; i < p.length; i += 2) V.push(new THREE.Vector2(p[i], p[i + 1])); if (THREE.ShapeUtils.isClockWise(V)) V.reverse(); this.world.decks.area(p, y); const n = V.length, pos = [], idx = []; for (const q of V) pos.push(q.x, y, q.y); for (const t of THREE.ShapeUtils.triangulateShape(V, [])) idx.push(t[0], t[2], t[1]);
        for (let i = 0; i < n; i++) { const a = V[i], b = V[(i + 1) % n], k = pos.length / 3; pos.push(a.x, y, a.y, b.x, y, b.y, b.x, y - .55, b.y, a.x, y - .55, a.y); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); put(tinted(g, S.pier), V[0].x, V[0].y);
        let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const q of V) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.y); z1 = Math.max(z1, q.y); } let c = 0; for (let x = x0 + 1; x < x1 && c < 1400; x += 5) for (let z = z0 + 1; z < z1 && c < 1400; z += 5) if (pointInRing(p, x, z)) { const b = f.at(x, z); if (b < y - 1.2) { const h = y - .3 - Math.max(b, -9), q = new THREE.CylinderGeometry(.19, .22, h, 6, 1, true); q.translate(x, y - .3 - h / 2, z); q.deleteAttribute('uv'); put(tinted(q, S.pile), V[0].x, V[0].y); c++; } }
    }
    dispose() { this.group.children.forEach(m => m.geometry.dispose()); this.mat.dispose(); this.fenceMat?.dispose(); }
}
/** See-through fences: tagged so, or untagged in a city whose `structures.fences` is 'open'. */
const open = (l, S) => l.k === 'guard_rail' ? false : l.k === 'fence' && (l.ft ? /chain|wire|metal|rail|bars|pole|mesh|grid/.test(l.ft) : S.fences === 'open');
const normal = (p, i, d) => { const n = p.length / 2, a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[2 * b] - p[2 * a], dz = p[2 * b + 1] - p[2 * a + 1], L = Math.hypot(dx, dz) || 1; return [-dz / L * d, 0, dx / L * d]; };
function midLevel(f, q) { const i = (q.length >> 2) * 2; return f.at(q[i], q[i + 1]); }
