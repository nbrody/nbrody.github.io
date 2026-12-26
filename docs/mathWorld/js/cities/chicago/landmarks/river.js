/** Bridge tender houses, tour boats and cafe tables along the Chicago River. */
import * as THREE from 'three';
import { model, Batch } from './tools.js';
import { decodeLine } from '../../../city/data.js';
import { chains } from './rails.js';

/** Evenly spaced points down the middle of a mapped stretch of river, as [x, z, tx, tz]. */
function course(pieces, step = 12) {
    const [list] = chains(pieces); if (!list) return []; const raw = [];
    for (const { t, reverse } of list) { const P = []; for (let i = 0; i < t.q.length; i += 2) P.push([t.q[i], t.q[i + 1]]); if (reverse) P.reverse(); raw.push(...P.slice(raw.length ? 1 : 0)); }
    const out = []; let left = 0; for (let i = 0; i + 1 < raw.length; i++) { const [a, b] = [raw[i], raw[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (; left < L; left += step) out.push([a[0] + (b[0] - a[0]) * left / L, a[1] + (b[1] - a[1]) * left / L, (b[0] - a[0]) / L, (b[1] - a[1]) / L]); left -= L; } return out;
}

function boat(kind) {
    const b = new Batch(), L = kind ? 14 : 27, W = kind ? 4 : 6.4, hull = kind ? '#e3b727' : '#f1f1ec', ring = []; for (let i = 0; i <= 12; i++) { const t = i / 12; ring.push([(t < .72 ? 1 : Math.sqrt(1 - ((t - .72) / .28) ** 2)) * W / 2, -L / 2 + t * L]); } const P = [...ring.map(([x, z]) => [x, z]), ...[...ring].reverse().map(([x, z]) => [-x, z])].flat(); b.prism(P, -.5, 1.1, hull, '#a88f6d'); b.prism(P.map(v => v * 1.012), .75, .95, kind ? '#2c3a40' : '#1f4a78', null);
    if (kind) { b.box(0, 1.1, -1, 3.2, 2, 8, '#dfe6e8'); b.box(0, 1.7, -1, 3.26, .8, 7.4, '#2c363b'); b.box(0, 3.1, -1, 3.6, .16, 8.6, '#e3b727'); }
    else { b.box(0, 1.1, 8.4, 3, 2.3, 2.6, '#f1f1ec'); b.box(0, 2.1, 8.4, 3.06, .8, 2.7, '#2c363b'); for (let r = 0; r < 14; r++) for (const s of [-1.55, 1.55]) { b.box(s, 1.1, -11 + r * 1.25, 2.3, .45, .45, '#2d5f94'); b.box(s, 1.5, -11.2 + r * 1.25, 2.3, .5, .08, '#2d5f94'); } let q = 3; for (let r = 0; r < 14; r++) for (const s of [-2.4, -1.8, -1.1, .8, 1.5, 2.2]) { q = (q * 7 + r * 3 + 5) % 23; if (q < 13) { b.box(s, 1.5, -11 + r * 1.25, .42, .62, .28, ['#c24a3f', '#3e6d9a', '#e7e2d4', '#4f7a57', '#d59a3c', '#59516b'][q % 6]); b.sphere(s, 2.28, -11 + r * 1.25, .13, ['#e2b998', '#8c5d42', '#c98f6b'][q % 3], 6); } } b.rail(ring.map(([x, z]) => [x * .96, 1.1, z]), 1, '#d5d9da', { post: 2.2 }).rail(ring.map(([x, z]) => [-x * .96, 1.1, z]), 1, '#d5d9da', { post: 2.2 }); }
    return b;
}

export default {
    name: 'Chicago River', citywide: true, y: 0,
    build(kit) {
        const { group, world, field, solids } = kit, q = model({ ...kit, origin: { x: 0, y: 0, z: 0 } }), stone = '#cfc5ae', B = world.meta.bounds, inside = ([x, z]) => x > B.x0 + 60 && x < B.x1 - 60 && z > B.z0 + 60 && z < B.z1 - 60;
        const water = world.doc.lines.filter(l => l.k === 'river').map(l => ({ ...l, q: decodeLine(l.p) })), reach = name => course(water.filter(l => l.n === name)).filter(inside), main = reach('Chicago River'), branches = [reach('South Branch Chicago River'), reach('North Branch Chicago River')], middle = [main, ...branches].flat(), built = [];
        const over = r => { let best = 1e9; for (let i = 0; i + 3 < r.q.length; i += 2) for (const [x, z] of middle) { const dx = r.q[i + 2] - r.q[i], dz = r.q[i + 3] - r.q[i + 1], t = Math.max(0, Math.min(1, ((x - r.q[i]) * dx + (z - r.q[i + 1]) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(r.q[i] + dx * t - x, r.q[i + 1] + dz * t - z)); } return best; };
        // A tender's house at two opposite corners of every movable bridge; Michigan Avenue has four, with sculpted reliefs.
        for (const r of world.structures.bridges) { if (r.w < 8 || !r.n || /Lake Shore|Halsted|Expressway|Lower/.test(r.n)) continue; const P = r.q, n = P.length, L = Math.hypot(P[n - 2] - P[0], P[n - 1] - P[1]); if (L < 40 || L > 160 || over(r) > 9 || built.some(([x, z]) => Math.hypot(x - P[0] / 2 - P[n - 2] / 2, z - P[1] / 2 - P[n - 1] / 2) < 45)) continue; built.push([P[0] / 2 + P[n - 2] / 2, P[1] / 2 + P[n - 1] / 2]); const ux = (P[n - 2] - P[0]) / L, uz = (P[n - 1] - P[1]) / L, four = /Michigan/.test(r.n), a = Math.atan2(-uz, ux), o = r.w / 2 + 3.6;
            for (const [e, s] of four ? [[0, 1], [0, -1], [1, 1], [1, -1]] : [[0, 1], [1, -1]]) { const x = P[e * (n - 2)] + ux * (e ? 3 : -3) - uz * o * s, z = P[e * (n - 2) + 1] + uz * (e ? 3 : -3) + ux * o * s, y = r.y[e ? r.y.length - 1 : 0], g = Math.min(field.at(x, z), y) - 1, W = four ? 5.4 : 4; if ([[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].some(([i, j]) => world.buildings.at(x + i, z + j))) continue; q.b.at(x, 0, z, a, b => { b.box(0, g, 0, W, y - g + (four ? 11 : 6), W, stone); b.box(0, y + (four ? 11 : 6), 0, W + .8, .6, W + .8, '#ded5bf'); b.hip(0, y + (four ? 11.6 : 6.6), 0, W, W, four ? 3.4 : 2, '#6f9486', 0, .1, 0); for (const k of [-1, 1]) { b.box(k * (W / 2 + .04), y + (four ? 6.6 : 2.6), 0, .1, 2.4, W * .6, '#39444a'); b.box(0, y + (four ? 6.6 : 2.6), k * (W / 2 + .04), W * .6, 2.4, .1, '#39444a'); if (four) b.box(0, y + 1.4, k * (W / 2 + .1), W * .7, 3.8, .3, '#bfb49a'); } }); solids.box(x, z, W, W, a, g, y + 8, false); } }
        // Umbrellas and planters on the Riverwalk
        const colors = ['#c3423a', '#f0ece0', '#2f6d92']; for (let i = 0; i < main.length; i += 2) { const [mx, mz, tx, tz] = main[i], side = tx > 0 ? 1 : -1, nx = -tz * side, nz = tx * side; let o = 14, y = 0; while (o < 60 && !((y = field.at(mx + nx * o, mz + nz * o)) > .8 && Math.abs(field.at(mx + nx * (o + 3), mz + nz * (o + 3)) - y) < .25)) o++; if (o >= 60 || y > 3.6) continue; const p = { x: mx + nx * (o + 2.5) }, z = mz + nz * (o + 2.5); y = field.at(p.x, z); if (world.buildings.at(p.x, z)) continue; if (i / 2 % 3 === 2) { q.b.box(p.x, y - .1, z + 1, 5, .8, 1.3, '#8f8a80'); for (let k = 0; k < 6; k++) q.b.sphere(p.x - 2 + k * .8, y + .95, z + 1 + (k % 2) * .3, .42, ['#5f8a45', '#7a9c4e', '#b54f7d'][k % 3], 7); continue; } q.b.cyl(p.x, y, z, .05, .05, 2.6, '#ddd', 6); q.b.hip(p.x, y + 2.2, z, 2.6, 2.6, .7, colors[i / 2 % 3], 0, 0, 0); q.b.cyl(p.x, y + .72, z, .5, .5, .05, '#d8d4c8', 12); for (const s of [-1, 1]) { q.b.box(p.x + s * .85, y, z, .42, .46, .42, '#4a5458'); q.b.box(p.x + s * 1.04, y + .46, z, .05, .45, .42, '#4a5458'); } }
        q.done();
        const routes = [main, ...branches].filter(c => c.length > 20).map(c => { const curve = new THREE.CatmullRomCurve3(c.filter((_, i) => i % 5 === 0).map(([x, z]) => new THREE.Vector3(x, .12, z))); return { curve, len: curve.getLength() }; });
        const fleet = [[0, .1, 2.6, 0], [0, .55, 2.3, 0], [1, .3, 3.6, 0], [0, 1.4, 2.5, 0], [1, 1.75, 3.4, 1], [0, .4, 2.4, 1], [1, .8, 3, 2]].filter(f => routes[f[3]]).map(([kind, u, v, r]) => { const m = boat(kind).mesh(q.mats.matte); group.add(m); return { m, u, v, ...routes[r], off: r ? 8 : 13 }; }), p = new THREE.Vector3(), d = new THREE.Vector3();
        return { update(dt, t) { for (const b of fleet) { b.u = (b.u + b.v * Math.min(dt, .1) / b.len) % 2; const back = b.u > 1, u = back ? 2 - b.u : b.u; b.curve.getPointAt(Math.min(.999, u), p); b.curve.getTangentAt(Math.min(.999, u), d); if (back) d.negate(); const turn = Math.min(1, Math.min(u, 1 - u) * b.len / 30); b.m.position.set(p.x - d.z * b.off * turn, .12 + Math.sin(t * .9 + b.v * 9) * .04, p.z + d.x * b.off * turn); b.m.rotation.set(0, Math.atan2(d.x, d.z), Math.sin(t * .7 + b.v) * .008); } } };
    }
};
