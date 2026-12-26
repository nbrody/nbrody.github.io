/** The "L" and the commuter lines on their mapped tracks: steel structure, street bridges, stations and moving trains. */
import * as THREE from 'three';
import { Batch, Signs } from './tools.js';
import { decodeLine } from '../../../city/data.js';
import { sweep, boxAt } from '../../../city/structures.js';
import { mergeGeometries } from '../../../city/merge.js';

const LIFT = 6.7, STEP = 3, STEEL = '#8b8270', DARK = '#6d6656', TIE = '#4c4338', GREEN = '#40584f', WOOD = '#7f7463';
const key = (x, z) => `${Math.round(x * 5)},${Math.round(z * 5)}`;

/** Follow mapped track pieces end to end, always taking the straightest way on. */
export function chains(pieces) {
    const ends = new Map(), used = new Set(), at = (p, end) => end ? [p[p.length - 2], p[p.length - 1]] : [p[0], p[1]];
    const out = (p, end) => { const n = p.length, [x, z] = at(p, end), i = end ? n - 4 : 2, dx = x - p[i], dz = z - p[i + 1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
    pieces.forEach((t, i) => { for (const e of [0, 1]) { const k = key(...at(t.q, e)); if (!ends.has(k)) ends.set(k, []); ends.get(k).push([i, e]); } });
    const walk = (i, e) => {
        const list = []; for (;;) {
            const t = pieces[i], d = out(t.q, e); let best = null;
            for (const [j, f] of ends.get(key(...at(t.q, e))) || []) { if (used.has(j) || pieces[j].k !== t.k) continue; const o = out(pieces[j].q, f), c = -(o[0] * d[0] + o[1] * d[1]); if (c > .8 && (!best || c > best[2])) best = [j, f, c]; }
            if (!best) return list; used.add(best[0]); list.push([best[0], best[1] === 1]); i = best[0]; e = 1 - best[1];
        }
    };
    return pieces.map((t, i) => { if (used.has(i)) return null; used.add(i); const after = walk(i, 1), before = walk(i, 0); return [...before.reverse().map(([j, r]) => [j, !r]), [i, false], ...after]; }).filter(Boolean)
        .map(list => list.map(([j, reverse]) => ({ t: pieces[j], reverse }))).sort((a, b) => b.length - a.length);
}

/** Even samples along a chain: {x, z, s, tx, tz, bridge}. */
function sampled(list) {
    const R = []; let s = 0;
    for (const { t, reverse } of list) {
        let q = Array.from(t.q); if (reverse) { const r = []; for (let i = q.length - 2; i >= 0; i -= 2) r.push(q[i], q[i + 1]); q = r; }
        for (let i = 0; i + 3 < q.length; i += 2) { const dx = q[i + 2] - q[i], dz = q[i + 3] - q[i + 1], L = Math.hypot(dx, dz); if (L < .02) continue; const n = Math.max(1, Math.round(L / STEP)); for (let k = 0; k < n; k++) R.push({ x: q[i] + dx * k / n, z: q[i + 1] + dz * k / n, s: s + L * k / n, bridge: !!t.b }); s += L; R.end = { x: q[i + 2], z: q[i + 3], s, bridge: !!t.b }; }
    }
    if (R.end) R.push(R.end); R.total = s;
    R.forEach((p, i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.tx = (b.x - a.x) / L; p.tz = (b.z - a.z) / L; }); return R;
}

/** Rail height: on the ground, carried across a street, or up on the steel. */
function grade(R, field) {
    const n = R.length, g = R.map(p => Math.max(field.at(p.x, p.z), .6)), y = g.map(v => v + .3); let i = 0;
    while (i < n) {
        if (!R[i].bridge) { i++; continue; } let j = i; while (j + 1 < n && R[j + 1].bridge) j++;
        const long = R[j].s - R[i].s > 150, a = Math.max(0, i - 1), b = Math.min(n - 1, j + 1);
        for (let k = i; k <= j; k++) { if (long) { R[k].high = true; let s = 0, c = 0; for (let m = Math.max(0, k - 25); m <= Math.min(n - 1, k + 25); m++) if (g[m] > 1.5) { s += g[m]; c++; } y[k] = (c ? s / c : 5) + LIFT; } else { R[k].span = true; y[k] = y[a] + (y[b] - y[a]) * (R[k].s - R[a].s) / (R[b].s - R[a].s || 1); } }
        i = j + 1;
    }
    let v = y; for (let pass = 0; pass < 2; pass++) v = v.map((_, k) => { let s = 0, c = 0; for (let m = Math.max(0, k - 8); m <= Math.min(n - 1, k + 8); m++) { s += v[m]; c++; } return s / c; });
    R.forEach((p, k) => { p.y = v[k]; }); return R;
}
const find = (R, s) => { let lo = 0, hi = R.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; if (R[m].s <= s) lo = m; else hi = m; } const a = R[lo], b = R[hi], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))); return [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t]; };

function car(metra) {
    const b = new Batch(), L = metra ? 24 : 14.4, H = metra ? 1.6 : 0, body = metra ? '#b9bdbd' : '#c6ccce'; b.box(0, .95, 0, 2.75, .95, L, body); b.box(0, 1.9, 0, 2.7, 1.05, L - .1, '#262c30'); b.box(0, 2.95, 0, 2.75, .45 + H, L, body); if (metra) b.box(0, 3.25, 0, 2.78, .8, L - 1.4, '#262c30'); b.box(0, 3.4 + H, 0, 2.3, .28, L - .5, '#a9b0b3'); b.box(0, 1.62, 0, 2.8, .16, L + .02, metra ? '#e07b28' : '#2b5f9e'); if (!metra) b.box(0, 1.44, 0, 2.79, .08, L + .02, '#b3322c');
    for (let i = -Math.floor(L / 4.4); i <= L / 4.4; i++) for (const s of [-1, 1]) b.box(s * 1.36, 1.9, i * 2, .06, 1.05, .28, body); for (const z of [-L * .32, L * .32]) for (const s of [-1, 1]) b.box(s * 1.37, .98, z, .07, 1.98, 1.3, '#a4abae'); for (const z of [-L * .33, L * .33]) b.box(0, .25, z, 2.3, .7, 2.6, '#34363a'); for (const s of [-1, 1]) b.box(0, 1.95, s * L / 2, 1.9, .95, .06, '#1d2225'); return b.geometry();
}

export default {
    name: 'The L and the railroads', citywide: true, y: 0,
    build({ group, world, field, solids, decks }) {
        const sec = world.config.section, doc = world.doc, B = world.meta.bounds, own = p => !sec || sec.boxes.some(([a, b, c, d]) => p.x + sec.x >= a && p.x + sec.x < c && p.z + sec.z >= b && p.z + sec.z < d), mat = world.structures.mat;
        const pieces = doc.lines.filter(l => /^(subway|light_rail|rail)$/.test(l.k) && !l.u && !l.sv).map(l => ({ ...l, k: l.k === 'rail' ? 'rail' : 'subway', q: decodeLine(l.p) }));
        const all = chains(pieces).map(c => grade(Object.assign(sampled(c), { k: c[0].t.k }), field)).filter(R => R.length > 3), grid = new Map();
        for (const R of all) for (const p of R) { p.R = R; const k = `${p.x >> 3},${p.z >> 3}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
        const near = (x, z, r) => { const o = [], n = Math.ceil(r / 8); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const p of grid.get(`${(x >> 3) + i},${(z >> 3) + j}`) || []) if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) o.push(p); return o; };
        /** Distance to the next track on one side (+1 is to the right of travel), or null. */
        const beside = (p, s) => { let best = null; for (const q of near(p.x, p.z, 8)) { if (q.R === p.R && Math.abs(q.s - p.s) < 30) continue; const dx = q.x - p.x, dz = q.z - p.z, off = (-p.tz * dx + p.tx * dz) * s, along = Math.abs(p.tx * dx + p.tz * dz); if (off > 1.5 && along < 2.4 && Math.abs(q.y - p.y) < 3 && (best === null || off < best)) best = off; } return best; };
        const cells = new Map(), put = (g, p) => { const k = `${Math.floor(p.x / 300)},${Math.floor(p.z / 300)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(g); };
        const closed = (o, y, w, h) => [[o - w / 2, y + h], [o + w / 2, y + h], [o + w / 2, y], [o - w / 2, y]];
        for (const R of all) for (let i = 0; i < R.length - 1;) {
            const p = R[i], up = p.high || p.span; if (!up || !own(p)) { i++; continue; } let j = i + 1; while (j < R.length - 1 && j - i < 36 && !!R[j].high === !!p.high && (R[j].high || R[j].span) && own(R[j])) j++;
            const run = R.slice(i, j + 1), q = run.flatMap(r => [r.x, r.z]), y = run.map(r => r.y), mid = run[run.length >> 1], L = beside(mid, -1), T = beside(mid, 1), strip = (o, dy, w, h, c) => put(sweep(q, y, closed(o, dy, w, h), c, true), p);
            if (p.high) {
                for (const o of [-1, 1]) strip(o, -1.3, .32, 1.05, STEEL); strip(0, -.25, L === null || T === null ? 3.6 : 3.2, .2, TIE);
                for (const [s, d] of [[-1, L], [1, T]]) if (d === null) { strip(s * 2.6, -.25, 1.2, .14, WOOD); strip(s * 3.15, .95, .06, .07, STEEL); strip(s * 3.15, .45, .05, .05, STEEL); }
                for (let k = 0; k < run.length - 1; k++) if ((i + k) % 5 === 0) {
                    const r = run[k], a = Math.atan2(-r.tz, r.tx), l = beside(r, -1), t = beside(r, 1), A = l === null ? -3.6 : -l / 2 - .1, C = t === null ? 3.6 : t / 2 + .1, o = (A + C) / 2; put(boxAt(r.x - r.tz * o, r.y - 1.75, r.z + r.tx * o, .5, .85, C - A, a, DARK), p);
                    for (const [s, d] of [[-1, l], [1, t]]) if (d === null) { const x = r.x - r.tz * 3.4 * s, z = r.z + r.tx * 3.4 * s, g = field.at(x, z), h = r.y - 1.4 - g; if (g < .4 || h < 1.2) continue; put(boxAt(x, g + h / 2, z, .46, h, .46, a, STEEL), p); put(boxAt(x, g + .2, z, .85, .5, .85, a, DARK), p); solids.cylinder(x, z, .36, g - 1, g + h); }
                }
            } else { strip(0, -1, 3.6, .8, '#5f5a50'); for (const [s, d] of [[-1, L], [1, T]]) if (d === null) strip(s * 2.1, -1.25, .35, 2, R.k === 'rail' ? '#5b6a5e' : STEEL); }
            for (const o of [-.72, .72]) strip(o, -.06, .09, .15, '#a9a49b'); i = j;
        }
        for (const list of cells.values()) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = m.receiveShadow = true; m.userData.noCollision = true; group.add(m); list.forEach(g => g.dispose()); }

        // Stations: a platform between the tracks where the map leaves room for one, else one on each side.
        const signs = new Signs(1024), stops = [], b = new Batch(), named = [], face = { bg: '#20303a', fg: '#ffffff', font: 'bold {}px Helvetica, Arial, sans-serif', px: 36 };
        for (const st of doc.points) {
            if (st.k !== 'railway' || st.v !== 'station') continue; const X = st.x / 10, Z = st.z / 10, hits = near(X, Z, 45).filter(p => p.high || !p.span).sort((a, c) => Math.hypot(a.x - X, a.z - Z) - Math.hypot(c.x - X, c.z - Z)), p = hits.find(q => q.R.k === 'subway') || hits[0]; if (!p || !own(p) || named.some(q => Math.hypot(q[0] - p.x, q[1] - p.z) < 130)) continue; named.push([p.x, p.z]);
            const metra = p.R.k === 'rail', off = []; for (const q of near(p.x, p.z, 17)) { const dx = q.x - p.x, dz = q.z - p.z; if (Math.abs(p.tx * dx + p.tz * dz) < 1.7 && Math.abs(q.y - p.y) < 2.5) { const o = -p.tz * dx + p.tx * dz; if (!off.some(v => Math.abs(v - o) < 1.4)) off.push(o); } } off.sort((u, v) => u - v);
            let gap = null; for (let i = 0; i + 1 < off.length; i++) if (off[i + 1] - off[i] > 6.2 && off[i + 1] - off[i] < 16) gap = [off[i], off[i + 1]];
            const plats = gap ? [[(gap[0] + gap[1]) / 2, gap[1] - gap[0] - 3.3, 0]] : [[off[0] - 3.4, 3.4, -1], [off[off.length - 1] + 3.4, 3.4, 1]], y = p.y, a = Math.atan2(-p.tz, p.tx), L = 62, name = st.n || 'Station'; stops.push([p.x, p.z]); for (const q of near(p.x, p.z, 17)) if (Math.abs(q.y - y) < 2.5) q.stop = true;
            for (const [c, W, s] of plats) {
                const w = Math.min(W, 6.5), at = (u, v = 0) => [p.x + p.tx * u - p.tz * (c + v), p.z + p.tz * u + p.tx * (c + v)], [mx, mz] = at(0), roof = s ? -s * .3 : 0;
                b.at(mx, y, mz, a, k => { k.box(0, .82, 0, L, .22, w, WOOD); for (const e of s ? [-s] : [-1, 1]) k.box(0, 1.03, e * (w / 2 - .18), L, .03, .3, '#3f77b5'); k.box(0, .1, 0, L, .72, .3, STEEL); for (let i = -3; i <= 3; i++) { k.box(i * 9, 1, s * .9, .2, 3.2, .2, GREEN); k.box(i * 9, 3.95, roof, .14, .14, w, GREEN); } k.box(0, 4.05, roof, L - 5, .12, w + .3, '#7e8b84'); if (s) k.box(0, 1.05, s * (w / 2 - .06), L, 1.05, .07, '#8a9791'); for (const i of [-1, 1]) { k.box(i * 13, 1.05, s * 1.1, 2.4, .5, .5, '#6b4b32'); k.box(i * 13, 1.05, s * 1.35, 2.4, 1, .08, '#6b4b32'); } });
                for (const i of [-1, 0, 1]) { const [x, z] = at(i * 20, s * .4); for (const r of [a, a + Math.PI]) signs.board(name, x, y + 3.05, z, 3.4, .6, r, face); }
                const top = y + 1.04; decks.strip([...at(-L / 2), ...at(L / 2)], [top, top], w);
                const v = s * (w / 2 + 1), foot = at(-L / 2 + (s ? 17 : -15.5), v), head = at(-L / 2 + (s ? 2.6 : -.2), v), g = field.at(...foot), H = top - g; if (H < 1.2) { const e = at(-L / 2 - 4); decks.strip([...e, ...at(-L / 2)], [field.at(...e), top], w); b.at((e[0] + mx) / 2, 0, (e[1] + mz) / 2, 0, () => {}); continue; }
                decks.strip([...foot, ...head], [g, top], 1.7); if (s) { decks.strip([...at(-L / 2 + 1.4, v + s * .8), ...at(-L / 2 + 1.4, 0)], [top, top], 2.8); const l = at(-L / 2 + 1.4, v - s * .2); b.at(l[0], top - .16, l[1], a, k => k.box(0, 0, 0, 2.9, .16, 2.4, WOOD)); }
                const n = 26, h = H / n, dx = head[0] - foot[0], dz = head[1] - foot[1], run = Math.hypot(dx, dz); for (let i = 0; i < n; i++) { const t = (i + .5) / n; b.at(foot[0] + dx * t, g + i * h, foot[1] + dz * t, a, k => k.box(0, h - .07, 0, run / n + .05, .07, 1.7, '#8a8375')); }
                for (const o of [-.9, .9]) { const e = [-p.tz * o, p.tx * o]; b.beam([foot[0] + e[0], g + .95, foot[1] + e[1]], [head[0] + e[0], top + .95, head[1] + e[1]], .08, .08, GREEN).beam([foot[0] + e[0], g, foot[1] + e[1]], [head[0] + e[0], top, head[1] + e[1]], .1, .34, GREEN); }
            }
            world.addPlace({ name: name + (/station/i.test(name) ? '' : ' station'), x: p.x, z: p.z, y, radius: 16, tall: 9, type: 'transit', description: name === 'Quincy' ? 'Opened in 1897 and restored to its original look.' : metra ? 'Metra trains run from here to the edge of the metropolis and, in the other direction, downtown.' : p.high ? 'The city’s trains have run on steel stilts since 1892; everyone calls them the “L.”' : 'The tracks here run on an embankment, with the streets passing underneath.' });
        }
        if (!b.empty) group.add(b.mesh(mat)); signs.meshes(group);

        // Trains keep right: a track with its partner on the left is ridden forward, otherwise backward.
        const trains = { subway: [], rail: [] };
        for (const R of all) {
            const L = R.total, rail = R.k === 'rail'; if (L < (rail ? 1800 : 700) || rail && trains.rail.length > 5) continue; let vote = 0; for (let i = 10; i < R.length; i += 60) { if (beside(R[i], -1) !== null) vote++; if (beside(R[i], 1) !== null) vote--; }
            const marks = []; for (const p of R) if (p.stop && (!marks.length || p.s - marks[marks.length - 1] > 90)) marks.push(p.s); const n = rail ? 1 : Math.max(1, Math.round(L / 1500)), dir = vote < 0 ? -1 : 1;
            for (let i = 0; i < n; i++) trains[R.k].push({ R, dir, s: L * (i + .35) / n, v: 9, marks, cars: rail ? 5 : L > 2500 ? 6 : 4 });
        }
        const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3(), sets = [];
        for (const [k, list] of Object.entries(trains)) if (list.length) { const m = new THREE.InstancedMesh(car(k === 'rail'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .25 }), list.reduce((n, t) => n + t.cars, 0)); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.userData.noCollision = true; group.add(m); sets.push([m, list, k === 'rail' ? 24.8 : 15, k === 'rail' ? 20 : 12]); }
        const inside = (x, z) => x > B.x0 + 20 && x < B.x1 - 20 && z > B.z0 + 20 && z < B.z1 - 20 && own({ x, z });
        const run = dt => { for (const [m, list, pitch, top] of sets) { let k = 0; for (const t of list) {
            const L = t.R.total, mid = t.s - t.dir * t.cars * pitch / 2; let gap = 1e9; for (const s of t.marks) gap = Math.min(gap, Math.abs(s - mid)); t.v += Math.max(-3 * dt, Math.min(1.4 * dt, Math.max(.7, Math.min(top, gap * .16)) - t.v)); t.s = (t.s + t.dir * t.v * dt + L) % L;
            for (let c = 0; c < t.cars; c++) { const s = t.s - t.dir * c * pitch; if (s < 12 || s > L - 12) { M.makeScale(0, 0, 0); m.setMatrixAt(k++, M); continue; } const a = find(t.R, s - t.dir * pitch * .32), e = find(t.R, s + t.dir * pitch * .32), dx = e[0] - a[0], dz = e[2] - a[2], l = Math.hypot(dx, dz) || 1, x = (a[0] + e[0]) / 2, z = (a[2] + e[2]) / 2; if (!inside(x, z)) M.makeScale(0, 0, 0); else M.compose(V.set(x, (a[1] + e[1]) / 2 + .02, z), Q.setFromEuler(E.set(-Math.atan2(e[1] - a[1], l), Math.atan2(dx, dz), 0, 'YXZ')), one); m.setMatrixAt(k++, M); }
        } m.instanceMatrix.needsUpdate = true; } }; run(0);
        return { update: dt => run(Math.min(dt, .1)) };
    }
};
