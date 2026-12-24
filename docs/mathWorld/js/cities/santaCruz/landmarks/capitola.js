/** Capitola Village: the Venetian Court of 1924, the Six Sisters on their lawn, and the beach at the mouth of Soquel Creek. */
import * as THREE from 'three';
import { Batch, Facades, angleOf, lerp } from '../kit.js';
import { crowd } from '../crowd.js';

const COURT = ['w892089791', 'w892089792', 'w892089793', 'w892089794', 'w892089795', 'w892089798'], SISTERS = ['w892085080', 'w892085081', 'w892085082'];
export const REPLACES = [...COURT, ...SISTERS];
export const LOOKS = {
    w278917657: { style: 'lady', color: '#f1ead6', roof: 'gable', slope: .7, chimney: false },                                  // Superintendent's Office (Hihn Building)
    w941861189: { style: 'cottage', color: '#a33f33', roof: 'gable', slope: .7, chimney: false },                              // Capitola Historical Museum
    w924711967: { style: 'lady', color: '#efe7d2', roof: 'hip', slope: .5, chimney: false },                                   // Inn at Depot Hill, the old station
    w254674936: { style: 'pacificStucco', color: '#e9dcc0', roof: 'flat', roofCover: 'membrane', shop: true, parapet: .7 }, w254674939: { style: 'cottage', color: '#c9dbe0', roof: 'flat', roofCover: 'membrane', shop: true, parapet: .7 },
    w254674943: { style: 'pacificStucco', color: '#e3b48e', roof: 'flat', roofCover: 'membrane', shop: true, parapet: .7 }, w254674938: { style: 'cottage', color: '#9fc0b8', roof: 'flat', roofCover: 'membrane', shop: true, parapet: .7 },
    w254674946: { style: 'pacificStucco', color: '#f0e2c2', roof: 'flat', roofCover: 'membrane', shop: true, parapet: .9 }
};
const PASTEL = ['#e98f7a', '#f2cf73', '#7fb7c4', '#f3e6cd', '#d97f96', '#8fc0a0', '#eea868', '#b7a3cf', '#f6efe0', '#6fa3c0', '#e8b7a4', '#c9d68a'], DOOR = ['#2f6f86', '#a5432f', '#3f7a5a', '#6a4a8a', '#c98a2e'];
const hash = i => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

/** One long row [ax,az,bx,bz,width, stories, seaside], cut into narrow stucco houses that step up and down. */
const ROWS = [[6912, 206.4, 6887.2, 254, 9.4, 2.3, 0], [6919.2, 210.6, 6898.6, 258.8, 9.2, 2.3, 0], [6923.8, 222.6, 6910.4, 263.4, 7.6, 2, 1], [6908.6, 266.6, 6893.4, 292.6, 7.2, 2, 1], [6897, 261.8, 6875.4, 307.6, 9.6, 2.6, 0], [6875.5, 252.4, 6870.2, 264, 5.6, 2.2, 0]];

function court(b, f, kit) {
    const { field, solids } = kit; let id = 0; for (const [ax, az, bx, bz, D, st, sea] of ROWS) {
        const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / 5.3)), ux = (bx - ax) / L, uz = (bz - az) / L, vx = -uz, vz = ux, w = L / n, rot = angleOf(ux, uz); for (let i = 0; i < n; i++, id++) {
            const r = hash(id), h = (st + (r > .66 ? .9 : r > .3 ? .35 : 0)) * 2.75 + .5, s0 = i * w, P = (s, o) => [ax + ux * s + vx * o, az + uz * s + vz * o], off = (hash(id + 40) - .5) * .7, ring = [...P(s0, -D / 2 + off), ...P(s0 + w, -D / 2 + off), ...P(s0 + w, D / 2 + off), ...P(s0, D / 2 + off)], c = P(s0 + w / 2, off), g = Math.min(field.at(ring[0], ring[1]), field.at(ring[2], ring[3]), field.at(ring[4], ring[5]), field.at(ring[6], ring[7])), y = Math.max(field.at(...c), g), color = PASTEL[(id * 5 + (id >> 2)) % PASTEL.length], T = y + h, trim = '#fbf5e6', tile = '#b5654a', door = DOOR[id % 5];
            f.ring(ring, g - .5, T, { style: 'spanish', color, floor: 2.75, roof: '#cfc6b4', parapet: .55 }); solids.ring(ring, g - 1, T); b.at(c[0], 0, c[1], rot, q => {
                // Tile coping, a raised middle on some fronts, and a small tiled chimney.
                for (const s of [-1, 1]) q.box(0, T, s * (D / 2 - .12), w, .13, .42, tile).box(s * (w / 2 - .12), T, 0, .36, .12, D, tile); if (r > .5) for (const s of [-1, 1]) q.box(0, T, s * (D / 2 - .14), w * .46, .75, .3, color).box(0, T + .75, s * (D / 2 - .14), w * .52, .12, .44, tile); q.box(w * .3, T - .4, D * .18, .6, 1.5, .6, color).box(w * .3, T + 1.1, D * .18, .8, .12, .8, tile);
                for (const s of [-1, 1]) q.at(0, 0, s * (D / 2 + .02), s > 0 ? 0 : Math.PI, k => {
                    const x = 0, B = (hash(id + s * 9) - .5) * Math.max(0, w - 2.9), Y = field.at(c[0] + vx * s * (D / 2 + .5), c[1] + vz * s * (D / 2 + .5)); if (Y > y + 2) return; k.box(x, Y - .3, .02, 1.36, 2.35, .1, trim).box(x, Y - .3, .06, 1.02, 2.2, .1, door); k.lathe([[.68, 0], [.68, .1]], x, 0, 0, 1, trim, 0, .01); for (let j = 0; j < 8; j++) { const a = Math.PI * j / 8, e = Math.PI * (j + 1) / 8, R = .68, Z = .08; k.face([[x, Y + 2.05, Z], [x + Math.cos(a) * R, Y + 2.05 + Math.sin(a) * R, Z], [x + Math.cos(e) * R, Y + 2.05 + Math.sin(e) * R, Z]], j % 2 ? trim : color); }
                    // Balcony or flower box on the upper floor; the sea side has a walled terrace.
                    if (hash(id + s * 17) > .45) { k.box(B, Y + 2.75, .5, 2.5, .14, 1, trim); k.rail([[B - 1.2, Y + 2.89, .06], [B - 1.2, Y + 2.89, .95], [B + 1.2, Y + 2.89, .95], [B + 1.2, Y + 2.89, .06]], .85, '#3d3a36', { post: .3, bars: 2, r: .035 }); } else { k.box(B, Y + 3.3, .18, 1.6, .22, .3, tile); for (let j = 0; j < 7; j++) k.sphere(B - .66 + j * .22, Y + 3.58, .2, .13, ['#d8465a', '#5f8a4a', '#e9a13b', '#5f8a4a', '#e86f9a'][j % 5], 5); }
                    if (sea && s < 0) { k.box(0, Y - .6, 2.5, w + .05, 1.35, .22, '#f1e7d2').box(0, Y + .75, 2.5, w + .05, .09, .34, tile); k.box(w / 2, Y - .6, 1.25, .2, 1.35, 2.5, '#f1e7d2'); }
                });
            });
        }
    }
    // Low wall of the court along the beach, and palms in the lane.
    const palm = (x, z, h) => { const y = field.at(x, z); b.cyl(x, y - .3, z, .24, .17, h, '#8a7458', 8); for (let i = 0; i < 11; i++) { const a = i * 2.399, r = 1.9 + (i % 3) * .35, up = .9 - (i % 4) * .35, m = [x + Math.cos(a) * r * .55, y + h + up * .8, z + Math.sin(a) * r * .55], e = [x + Math.cos(a) * r, y + h + up * .5 - 1, z + Math.sin(a) * r], s = [-Math.sin(a) * .34, Math.cos(a) * .34], o = [x, y + h - .2, z]; for (const [p, q, wa, wb] of [[o, m, .3, 1], [m, e, 1, .15]]) b.face([[p[0] - s[0] * wa, p[1], p[2] - s[1] * wa], [p[0] + s[0] * wa, p[1], p[2] + s[1] * wa], [q[0] + s[0] * wb, q[1], q[2] + s[1] * wb], [q[0] - s[0] * wb, q[1], q[2] - s[1] * wb]], i % 2 ? '#5f7d43' : '#6f8c4c'); } solids.cylinder(x, z, .3, y - 1, y + h); }; for (const [x, z, h] of [[6867.5, 240, 7], [6866.5, 274, 6.4], [6890.5, 259.4, 7.6], [6907.6, 262.6, 6.8]]) palm(x, z, h);
}

/** Three mapped blocks hold two houses each: narrow, two stories, gable to the lawn, porch below and bay window above. */
function sisters(b, f, kit) {
    const { field, solids } = kit, C = ['#e9d9b4', '#cfdcd2', '#e6c3a8', '#c9d3df', '#efe4c8', '#d3c3b0'], rot = -.2495, ux = .969, uz = .247, vx = -.247, vz = .969, W = 5.6, D = 14.2, W2 = '#fbf7ea'; [[7068.6, 195.6], [7080.4, 198.8], [7092.8, 202.2]].forEach(([cx, cz], k) => { for (const s of [-1, 1]) {
        const i = 2 * k + (s > 0), x = cx + ux * s * 2.95, z = cz + uz * s * 2.95, y = field.at(x, z), P = (a, o) => [x + ux * a + vx * o, z + uz * a + vz * o], ring = [...P(-W / 2, -D / 2), ...P(W / 2, -D / 2), ...P(W / 2, D / 2), ...P(-W / 2, D / 2)], E = y + 6.5, color = C[i]; f.ring(ring, y - .5, E, { style: 'lady', color, floor: 3.2, roof: false }); solids.ring(ring, y - 1, E); b.at(x, 0, z, rot, q => {
            q.gable(0, E, 0, D, W, 2.7, '#7d6552', Math.PI / 2, .42, color); q.at(0, 0, D / 2, 0, r => {
                r.box(0, E - .1, .1, W + .5, .24, .24, W2); for (const g of [-1, 1]) r.beam([g * (W / 2 + .3), E - .25, .42], [0, E + 2.72, .42], .09, .3, W2); r.face([[-.45, E + .55, .06], [.45, E + .55, .06], [.45, E + 1.5, .06], [-.45, E + 1.5, .06]], '#46565e').box(0, E + .45, .06, 1.1, .1, .1, W2);
                // Porch with turned posts; canted bay above it.
                r.box(0, y - .5, 1, W, .95, 2, '#a99c8a').box(0, y + 2.75, 1, W + .2, .22, 2.2, W2).face([[-W / 2 - .15, y + 2.97, 2.15], [W / 2 + .15, y + 2.97, 2.15], [W / 2 + .1, y + 3.5, .05], [-W / 2 - .1, y + 3.5, .05]], '#7d6552'); for (const g of [-2.6, -.9, .9, 2.6]) r.box(g, y + .45, 1.86, .13, 2.3, .13, W2); for (const [a, c] of [[-2.6, -.9], [.9, 2.6]]) r.rail([[a, y + .45, 1.86], [c, y + .45, 1.86]], .8, W2, { post: .24, bars: 2, r: .05 }); for (let t = 0; t < 3; t++) r.box(0, y - .5, 2.2 + t * .3, 1.7, .72 - t * .2, .32, '#b3a693');
                r.box(1.35, y + .45, .05, 1, 2.1, .1, DOOR[i % 5]).box(-1.2, y + 1.1, .05, 1.3, 1.4, .08, '#46565e'); const B = [[-1.5, .05], [-.85, .85], [.85, .85], [1.5, .05]]; for (let t = 0; t < 3; t++) { const [a, c] = [B[t], B[t + 1]], m = (p, e) => [lerp(a[0], c[0], p), e, lerp(a[1], c[1], p) + .02]; r.face([[a[0], y + 3.5, a[1]], [c[0], y + 3.5, c[1]], [c[0], y + 6.1, c[1]], [a[0], y + 6.1, a[1]]], W2).face([m(.12, y + 4.2), m(.88, y + 4.2), m(.88, y + 5.7), m(.12, y + 5.7)], '#46565e'); } r.face([[-1.65, y + 6.1, .05], [-.95, y + 6.1, 1], [.95, y + 6.1, 1], [1.65, y + 6.1, .05]].reverse(), W2).face([[-1.65, y + 6.1, .05], [-.95, y + 6.1, 1], [.95, y + 6.1, 1], [1.65, y + 6.1, .05]], '#7d6552');
            });
        });
    } });
    // White picket fence around the lawn on the Esplanade.
    const F = [[7057.6, 226], [7060.8, 212.2]], G = [[7057.6, 226], [7074, 231], [7091.2, 230.6]], H = [[7091.2, 230.6], [7095.2, 217]]; for (const L of [F, G, H]) b.rail(L.flatMap(([x, z]) => [[x, field.at(x, z), z]]), .85, W2, { post: .3, bars: 2, r: .06 });
}

/** Towels, umbrellas and the lifeguard tower on the sand. */
function beach(b, kit) {
    const { field } = kit, C = ['#d8573f', '#2f7fb0', '#e9c34a', '#4c9a7a', '#f2efe4', '#c9638a', '#2f5fa0']; for (let i = 0; i < 74; i++) { const x = 6936 + hash(i) * 238, z = 252 + hash(i + 200) * 58 - Math.max(0, 6965 - x) * .2, y = field.at(x, z); if (y < 1 || y > 4.4 || field.at(x, z + 5) < .7) continue; const c = C[i % 7]; b.box(x, y + .01, z, .95, .03, 1.9, c, hash(i + 400) * 3); if (i % 3 === 0) { b.beam([x + .7, y - .1, z], [x + .82, y + 2.1, z], .05, .05, '#e9e6dc'); b.lathe([[1.25, 1.75], [.7, 2.05], [0, 2.25]], x + .82, y, z, 8, (k, j) => k % 2 ? c : '#f7f4ea'); } }
    for (let i = 0; i < 12; i++) { const x = 7047 + (i % 6) * 2.6, z = 251 + (i / 6 | 0) * 3 - (i % 6) * .25, y = field.at(x, z); b.cyl(x, y, z, .05, .05, 2.3, '#d9d5c8', 6).lathe([[1.35, 2], [0, 2.6]], x, y, z, 8, '#2e6fb0').box(x, y, z + .6, .55, .42, .55, '#eae5d8'); }
    const x = 7179, z = 265, y = field.at(x, z); b.at(x, y, z, 0, q => { for (const s of [-1, 1]) for (const t of [-1, 1]) q.beam([s * 1.3, -.4, t * 1.2], [s, 1.7, t], .14, .14, '#e8e4d8'); q.box(0, 1.6, 0, 2.7, .14, 2.6, '#d6d1c4').box(0, 1.74, -.3, 2, 2, 1.7, '#a9d3df').hip(0, 3.74, -.3, 2.2, 1.9, .5, '#f2efe6', 0, .2); q.box(0, 2.5, .57, 1.6, .85, .05, '#33474f'); q.rail([[-1.3, 1.74, .6], [-1.3, 1.74, 1.25], [1.3, 1.74, 1.25], [1.3, 1.74, .6]], .8, '#e8e4d8', { post: .65, bars: 2 }); });
}

export function buildCapitola(kit, M, signs) {
    const b = new Batch(), f = new Facades(kit.world), { field } = kit; court(b, f, kit); sisters(b, f, kit); beach(b, kit);
    signs.board('CAPITOLA VENETIAN', 6905, field.at(6905, 206) + 3.4, 206.2, 3.6, .7, Math.PI - .55, { bg: '#f7ecd0', fg: '#a5432f', px: 80, double: true }); for (const o of [-1.5, 1.5]) b.box(6905 + o * .85, field.at(6905, 206) - .3, 206.2 + o * .52, .14, 4.1, .14, '#8a6a4a');
    kit.group.add(b.mesh(M.matte), f.mesh()); const p = crowd(kit, M, [[6996, 288, 170, 'sit'], [6999, 289, 160, 'sit'], [7010, 270, 200, 'stand'], [7030, 268, 180, 'sit'], [7060, 272, 170, 'sit'], [7063, 271, 190, 'sit'], [7090, 262, 150, 'stand'], [7110, 268, 200, 'sit'], [7125, 262, 180, 'sit'], [7140, 270, 170, 'stand'], [7155, 262, 200, 'sit'], [6950, 268, 120, 'stand'], [6953, 270, 300, 'stand'], [7100, 243, 180, 'stand'], [7112, 242, 170, 'stand'], [7128, 238, 190, 'stand'], [7070, 246, 0, 'stand'], [7020, 290, 170, 'stand'], [7075, 288, 190, 'stand'], [7118, 284, 180, 'stand']]); return { update: (dt, t, eye) => p(dt, t, eye) };
}
