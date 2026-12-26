/** The University of Chicago, its museum neighbors, and Northwestern. */
import sites from '../sites.js';
import { model, box, ngon, cut, colonnade, steps, placed } from './tools.js';

const LIME = '#bfb49f', TRIM = '#cfc5b0', SLATE = '#6a5850', IRON = '#1d1f20';

/** Battlements around a flat roof. */
function crenels(b, x, z, w, d, y, color, h = 1.1) {
    for (const [ax, az, bx, bz] of [[-w / 2, -d / 2, w / 2, -d / 2], [w / 2, -d / 2, w / 2, d / 2], [w / 2, d / 2, -w / 2, d / 2], [-w / 2, d / 2, -w / 2, -d / 2]]) {
        const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / 2.2)), along = Math.abs(bx - ax) > .1; b.box(x + (ax + bx) / 2, y, z + (az + bz) / 2, along ? L + .5 : .5, .7, along ? .5 : L + .5, color);
        for (let i = 0; i <= n; i++) b.box(x + ax + (bx - ax) * i / n, y + .7, z + az + (bz - az) * i / n, 1, h, 1, color);
    }
}
const pinnacle = (b, x, y, z, r, h, color) => { b.box(x, y, z, r * 2, h * .45, r * 2, color); b.cyl(x, y + h * .45, z, r * 1.25, .04, h * .55, color, 4); };
/** Gabled hall with stone gable ends; the ridge follows the longer side. */
function hall(q, x, z, w, d, h, rise, o = {}) {
    q.tier(box(x, z, w, d), 0, h, { style: 'lime', color: LIME, floor: 3.9, ...o }); const turn = d > w, W = Math.max(w, d), D = Math.min(w, d); q.b.gable(x, h, z, W, D, rise, SLATE, turn ? Math.PI / 2 : 0, .15, o.color || LIME);
}

/** Bertram Goodhue's chapel: a nave of plain cut stone, tall windows between buttresses, and a carillon tower beside the crossing. */
function rockefeller(kit) {
    const q = model(kit), c = '#c4b9a3', T = [12.5, -20]; q.tier(box(-1.5, 0, 20, 78), 0, 19, { style: 'lancet', color: c, floor: 19 }); q.b.gable(-1.5, 19, 0, 78, 20, 8, SLATE, Math.PI / 2, .1, c); q.tier(box(-1.5, -10, 36, 13), 0, 18, { style: 'lancet', color: c, floor: 18 }); q.b.gable(-1.5, 18, -10, 36, 13, 6, SLATE, 0, .1, c);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = -34 + i * 8.9, x = -1.5 + s * 11; if (s > 0 && z < -8 || z > -18 && z < -2) continue; q.b.box(x, 0, z, 2.6, 12, 1.5, c); q.b.box(x - s * .4, 12, z, 1.8, 6, 1.2, c); pinnacle(q.b, x - s * .5, 18, z, .55, 4, TRIM); }
    q.tier(cut(...T, 13.4, 13.4, 1.4), 0, 34, { style: 'ashlar', color: c }); q.tier(cut(...T, 12.6, 12.6, 1.4), 34, 58, { style: 'lancet', color: c, floor: 24 }); crenels(q.b, ...T, 12.4, 12.4, 58, TRIM, 1.6); for (const x of [-6, 6]) for (const z of [-6, 6]) pinnacle(q.b, T[0] + x, 56, T[1] + z, .8, 7, TRIM);
    // South front on the Midway: a deep portal under the great window
    q.g.box(-1.5, 7, 39.1, 8, 9, .2, '#38434a'); q.g.at(-1.5, 16, 39.2, 0, b => b.face([[-4, 0, 0], [4, 0, 0], [2.6, 3.2, 0], [0, 5.4, 0], [-2.6, 3.2, 0]], '#38434a')); for (let i = -3; i <= 3; i++) q.b.box(-1.5 + i * 1.33, 7, 39.3, .22, 12.5 - Math.abs(i) * 1.2, .3, TRIM); for (const y of [10, 13, 16]) q.b.box(-1.5, y, 39.3, 8, .22, .3, TRIM);
    q.b.box(-1.5, 0, 39.6, 7.4, 6.4, 1.4, TRIM); q.g.box(-1.5, 0, 40.32, 4.6, 5, .1, '#3a271c'); for (const s of [-1, 1]) { q.b.box(-1.5 + s * 10, 0, 38.6, 3, 24, 3, c); pinnacle(q.b, -1.5 + s * 10, 24, 38.6, 1.2, 7, TRIM); } steps(q.b, -1.5, 44, 16, 5, .16, .6, '#c9c0ae'); return q.done();
}
/** Harper Memorial Library faces the Midway with two towers that do not match. */
function harper(kit) {
    const q = model(kit), c = LIME; hall(q, 0, 0, 44, 20, 19, 7, { floor: 5 });
    for (const [x, w, t] of [[-30.3, 17, 0], [29.5, 18, 1]]) { q.tier(box(x, 0, w, 24), 0, 35, { style: 'lime', color: c, floor: 4.4 }); crenels(q.b, x, 0, w, 24, 35, TRIM, 1.4); for (const a of [-1, 1]) for (const b of [-1, 1]) { const r = t ? 1.7 : 1.4; q.b.cyl(x + a * w / 2, 0, b * 12, r, r, 38, c, 8); if (t) q.b.cyl(x + a * w / 2, 38, b * 12, r * 1.2, .1, 4.5, TRIM, 8); else crenels(q.b, x + a * w / 2, b * 12, r * 1.4, r * 1.4, 38, TRIM, .8); } }
    for (let i = -3; i <= 3; i++) q.b.box(i * 6, 0, 10.6, 1, 17, 1.4, TRIM); return q.done();
}
/** Cobb Gate: a steep gable climbed by gargoyles, on the path between Regenstein Library and the quadrangles. */
function cobbGate(kit) {
    const q = model(kit), c = '#c2b7a1'; for (const s of [-1, 1]) { q.tier(box(s * 6.6, 0, 8.4, 9), 0, 6.5, { style: 'ashlar', color: c }); for (const z of [-4.6, 4.6]) pinnacle(q.b, s * 10.4, 6.5, z, .6, 4.6, TRIM); }
    q.b.box(0, 5.2, 0, 5.2, 1.4, 9, c); q.b.gable(0, 6.5, 0, 9, 21.6, 7.4, SLATE, Math.PI / 2, 0, c); for (const z of [-4.7, 4.7]) { q.b.beam([-10.8, 6.4, z], [0, 14, z], .5, .6, TRIM).beam([10.8, 6.4, z], [0, 14, z], .5, .6, TRIM); for (const s of [-1, 1]) for (const t of [.2, .45, .7]) q.b.box(s * 10.8 * (1 - t), 6.7 + 7.6 * t, z, .7, 1, .7, '#b0a48c'); pinnacle(q.b, 0, 13.6, z, .5, 3, TRIM); q.g.box(0, 8, z * 1.005, 2.2, 2.8, .1, '#39434a'); } return q.done();
}
/** Robie House: Roman brick, limestone sills, and roofs that reach far past their walls. */
function robie(kit) {
    const q = model(kit), B = '#9a5a3f', S = '#d2c6ae', R = '#7a5140'; const wall = (x, z, w, d, y, h) => { q.b.box(x, y, z, w, h, d, B); q.b.box(x, y + h, z, w + .5, .28, d + .5, S); };
    const roof = (x, y, z, w, d, rise) => { q.b.box(x, y - .32, z, w, .34, d, '#d9cdb4'); q.b.hip(x, y, z, w, d, rise, R, 0, .05); };
    q.tier(box(-3, 3, 30, 7.4), 0, 2.9, { style: 'plain', color: B }); q.block(box(2, -4.2, 32, 6), -1, 6); wall(-3, 7.6, 26, 2, 0, 2.5); wall(-19, 3, 4, 5, 0, 1.9); wall(13.5, 3, 4, 6, 0, 1.9); wall(4, -4.2, 32, 6, 0, 5.6);
    q.b.box(-3, 2.9, 3, 31, .9, 7.6, B); q.b.box(-3, 3.8, 3, 31.4, .2, 8, S); q.g.box(-3, 4, 3, 28, 1.7, 6.6, '#7f8a72'); for (let i = 0; i <= 14; i++) for (const z of [-.4, 6.4]) q.b.box(-17 + i * 2, 4, z, .3, 1.7, .3, '#5b3a29'); roof(-3, 6, 3, 42, 12, 1.4); roof(6, 6, -4.4, 34, 9, 1.2);
    wall(3, 0, 11, 8, 6.4, 1.2); q.g.box(3, 7.8, 0, 10, 1.1, 7, '#7f8a72'); roof(3, 9.2, 0, 17, 13, 1.2); q.b.box(-3.2, 0, -.4, 3.4, 11.6, 1.8, B); q.b.box(-3.2, 11.6, -.4, 3.8, .3, 2.2, S); for (const [x, z] of [[-19, 3], [13.5, 5]]) { q.b.cyl(x, 2.2, z, .5, 1.1, .8, S, 14); q.b.sphere(x, 3.2, z, .9, '#5f8a3e', 8, .5); } return q.done();
}
/** Helmut Jahn's glass shell over the Mansueto reading room; the books are fifteen meters below. */
function mansueto(kit) {
    const q = model(kit), rx = 19, rz = 35, H = 10.7, P = (u, a) => { const c = Math.cos(u * Math.PI / 2), s = Math.sin(u * Math.PI / 2); return [Math.cos(a) * rx * c ** .8, .5 + H * s, Math.sin(a) * rz * c ** .8]; }, N = 36, M = 8;
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i / N * 6.28319, b = (i + 1) / N * 6.28319, u = j / M, v = (j + 1) / M; q.g.face([P(u, b), P(u, a), P(v, a), P(v, b)], j % 2 ^ i % 2 ? '#8fabb8' : '#9ab6c2'); if (j < 7) q.m.beam(P(u, a), P(v, a), .14, .14, '#e6eaeb'); if (j) q.m.beam(P(u, a), P(u, b), .14, .14, '#e6eaeb'); }
    const ring = ngon(0, 0, rx + .8, 36, 0, rz + .8); q.b.prism(ring, -.6, .55, '#bdb7aa'); q.block(ring, -2, 6); q.g.box(rx + 1, 0, 6, 5, 3.2, 6, '#7d97a2'); q.m.box(rx + 1, 3.2, 6, 5.6, .2, 6.6, '#dfe3e4'); return q.done();
}
/** The Museum of Science and Industry: three domed pavilions, Ionic columns and rows of caryatids. */
function science(kit) {
    const q = model(kit), c = '#cbc2ad', dome = '#8a9b8c', dish = (x, y, z, r, h) => { q.b.lathe([[r * 1.06, y - 3], [r * 1.06, y], [r, y + .1], [r * .92, y + h * .42], [r * .7, y + h * .74], [r * .38, y + h * .94], [.1, y + h]], x, 0, z, 36, dome); };
    const block = (x, z, w, d, h) => { q.tier(box(x, z, w, d), 0, h, { style: 'ashlar', color: c, roofColor: '#9aa394' }); q.b.box(x, h - 1.2, z, w + 1.6, 1.2, d + 1.6, '#d8cfba'); q.b.box(x, 0, z, w + 1, 1.8, d + 1, '#bcb39e'); };
    block(0, 24, 154, 84, 17); block(-2, -14, 92, 26, 18); block(-137, -54, 70, 48, 17); block(136, -46, 68, 72, 17); block(-88, -34, 34, 18, 13); block(88, -32, 34, 18, 13); q.tier(ngon(-2, 26, 21, 24), 17, 25, { style: 'ashlar', color: c }); dish(-2, 26, 26, 20, 13); for (const [x, z] of [[-137, -54], [136, -46]]) { q.tier(ngon(x, z, 13, 20), 17, 21, { style: 'ashlar', color: c }); dish(x, 22, z, 12.4, 8); }
    const front = (x, z, w, n, h = 14) => { colonnade(q.b, x - w / 2, z, x + w / 2, z, 1.8, h, 1, n, '#d8cfba'); q.b.box(x, h + 1.8, z + 1, w + 4, 2.2, 5, '#d8cfba'); }; front(-2, -34, 28, 6); q.b.box(-2, 0, -31, 34, 1.8, 12, '#bcb39e'); q.b.face([[16, 18, -36.6], [-20, 18, -36.6], [-2, 24, -36.6]], '#d2c9b4'); q.b.face([[-20, 18, -36.6], [-20, 18, -22], [-2, 24, -22], [-2, 24, -36.6]], dome).face([[16, 18, -22], [16, 18, -36.6], [-2, 24, -36.6], [-2, 24, -22]], dome);
    front(-137, -80.5, 30, 6); front(136, -84.5, 30, 6); for (const s of [-1, 1]) colonnade(q.b, -2 + s * 20, -28.6, -2 + s * 44, -28.6, 1.8, 13, .8, 7, '#d8cfba'); q.b.at(-2, 0, -38, Math.PI, b => steps(b, 0, 8, 34, 9, .2, .7, '#c6bda9'));
    q.signs.board('MUSEUM OF SCIENCE AND INDUSTRY', -2, 16.9, -37.4 + .9, 27, 1.2, Math.PI, { bg: '#d8cfba', fg: '#5a5344' }); return q.done();
}
/** The museum tower of the Obama Presidential Center, a granite form meant to suggest four hands coming together. */
function obama(kit) { const q = model(kit), c = '#c8c1b4', o = { style: 'ashlar', color: c }, A = cut(0, 0, 31, 29, 6), B = cut(0, 0, 35, 34, 3), C = cut(0, 0, 33, 31, 9), D = cut(0, 0, 26, 25, 7); q.taper(A, B, 0, 34, o); q.taper(B, C, 34, 56, o); q.taper(C, D, 56, 71.5, o); q.f.cap(D, 71.5, '#b5afa3'); q.block(B, -2, 71.5); for (let i = 0; i < 7; i++) q.b.box(12.6 - i * .1, 52 + i * 2, 15.4 - i * .32, 9, 1, .5, '#e4dfd3'); q.g.box(-17.2, 12, 4, .3, 20, 8, '#5f727a'); return q.done(); }
/** Henry Moore's Nuclear Energy: a skull, a dome, a cloud. */
function moore(kit) { const q = model(kit), c = '#5b4a33'; q.b.cyl(0, 0, 0, 3.6, 3.6, .25, '#a7a196', 28); for (const a of [.4, 2.5, 4.6]) q.s.tube([[Math.cos(a) * 1, .25, Math.sin(a) * 1], [Math.cos(a) * 1.1, 1, Math.sin(a) * 1.1], [Math.cos(a) * .8, 2.2, Math.sin(a) * .8]], .42, c, 10); q.s.sphere(0, 2.8, 0, 1.25, c, 22, .95); q.s.lathe([[1.1, 1.7], [1.32, 2.1], [1.1, 2.4]], 0, 0, 0, 22, '#4b3c29'); kit.solids.cylinder(kit.origin.x, kit.origin.z, 1.4, kit.origin.y - 1, kit.origin.y + 4); return q.done(); }

// ---------------------------------------------------------------- Northwestern and its neighbors

/** The Weber Arch: iron tracery between limestone posts, which every first-year student marches through. */
function arch(kit) {
    const q = model(kit), { solids, origin } = kit, S = '#cfc6b4', a = kit.group.rotation.y; for (const s of [-1, 1]) for (const [x, h, w] of [[4.6, 5.6, 1.5], [8.6, 3.6, 1.3]]) { q.b.box(s * x, 0, 0, w, h, w, S); q.b.box(s * x, h, 0, w + .5, .4, w + .5, '#dcd4c3'); q.b.box(s * x, 0, 0, w + .4, .6, w + .4, '#bdb39f'); q.b.sphere(s * x, h + .8, 0, .42, '#dcd4c3', 12); solids.box(origin.x + Math.cos(a) * s * x, origin.z - Math.sin(a) * s * x, w, w, -a, origin.y - 1, origin.y + h, false); }
    const bow = (r, y) => Array.from({ length: 17 }, (_, i) => { const t = Math.PI * i / 16; return [-Math.cos(t) * 3.9, y + Math.sin(t) * r, 0]; }); q.m.tube(bow(1.6, 5), .09, IRON, 6).tube(bow(3, 5.1), .09, IRON, 6); for (let i = 1; i < 16; i++) { const A = bow(1.6, 5)[i], B = bow(3, 5.1)[i]; q.m.beam(A, B, .05, .05, IRON); }
    for (const r of [0, Math.PI]) q.signs.board('NORTHWESTERN UNIVERSITY', 0, 7.2, r ? -.06 : .06, 6, .75, r, { bg: '#1d1f20', fg: '#e9e4f2' }); for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) q.m.box(s * (5.6 + i * .2), .4, 0, .04, 2.5, .04, IRON); q.m.box(s * 6.6, 2.7, 0, 2.6, .07, .07, IRON); q.m.box(s * 6.6, .5, 0, 2.6, .07, .07, IRON); } return q.done();
}
/** University Hall, 1869: the oldest building on campus, rough Joliet limestone with a clock tower. */
function universityHall(kit) {
    const q = model(kit), c = '#c9bd9c', o = { style: 'stoneArch', color: c, floor: 4.6 }; q.tier(box(1, 0, 22, 29), 0, 14.5, o); q.b.hip(1, 14.5, 0, 29, 22, 6, SLATE, Math.PI / 2, .5); q.tier(box(-11.5, 5, 8, 9), 0, 24, o); q.b.box(-11.5, 24, 5, 9, .8, 10, '#ddd2b5'); q.tier(box(-11.5, 5, 6.6, 7.4), 24.8, 30, o); q.b.hip(-11.5, 30, 5, 7.4, 6.6, 9, SLATE, Math.PI / 2, .5, .4); for (const x of [-15.3, -7.7]) for (const z of [.7, 9.3]) pinnacle(q.b, x, 24, z, .5, 5, c);
    for (const [x, z, r] of [[-14.95, 5, -Math.PI / 2], [-11.5, 8.82, 0], [-11.5, 1.18, Math.PI]]) q.b.at(x, 27.4, z, r, b => { b.prism(ngon(0, 0, 1.4, 20), 0, 0, c); b.face(Array.from({ length: 20 }, (_, i) => [Math.cos(i / 10 * Math.PI) * 1.4, Math.sin(i / 10 * Math.PI) * 1.4, .06]), '#efe9d8'); b.box(0, 0, .1, .14, 1.1, .05, IRON); b.box(.35, -.05, .1, .7, .14, .05, IRON); });
    for (const z of [-9, 10]) { q.b.at(-10.4, 14.5, z, -Math.PI / 2, b => b.face([[-4, 0, 0], [4, 0, 0], [0, 6.4, 0]], c)); } steps(q.b, 0, 19, 6, 5, .2, .5, '#c4b999'); return q.done();
}
/** Deering Library, James Gamble Rogers's cathedral of books, facing its meadow. */
function deering(kit) {
    const q = model(kit), c = '#cbbf9f'; q.tier(box(-16.5, 0, 14, 60), 0, 19, { style: 'lancet', color: c, floor: 19 }); crenels(q.b, -16.5, 0, 14, 60, 19, TRIM, 1); q.tier(box(7, 0, 33, 40), 0, 13, { style: 'lime', color: c, floor: 4.4 }); q.b.gable(-16.5, 19, 0, 58, 11, 4, SLATE, Math.PI / 2, 0, c);
    for (const x of [-23.6, -9.4]) for (const z of [-30.4, 30.4]) { q.b.cyl(x, 0, z, 1.9, 1.7, 25, c, 8); q.b.cyl(x, 25, z, 2.1, .1, 4.2, TRIM, 8); } for (let i = 0; i < 12; i++) { const z = -25.7 + i * 4.67; q.b.box(-24, 0, z, 1.6, 15, .9, c); pinnacle(q.b, -23.8, 15, z, .4, 5, TRIM); }
    q.b.box(-25.6, 0, 0, 4, 6, 15, c); for (const z of [-4.6, 0, 4.6]) q.g.box(-27.66, 0, z, .1, 4, 2.4, '#3a271c'); q.b.at(-28, 0, 0, -Math.PI / 2, b => steps(b, 0, 7, 20, 8, .16, .7, '#c4baa0')); return q.done();
}
function dearborn(kit) { const q = model(kit), c = '#b9ae96'; q.tier(box(0, 3, 21, 18), 0, 8, { style: 'stoneArch', color: c, floor: 4 }); q.b.hip(0, 8, 5, 21, 14, 3, SLATE); q.tier(ngon(0, -6, 6.6, 20), 0, 9.5, { style: 'stoneArch', color: c, floor: 4.7 }); q.m.lathe([[6.4, 9.5], [6.4, 10.6], [6, 13], [4.6, 15.2], [2.4, 16.6], [.1, 17]], 0, 0, -6, 32, '#a9b8b1'); q.m.box(0, 11, -11.6, 1.6, 5, 1, '#7d8b86'); return q.done(); }
function grossePoint(kit) {
    const q = model(kit), c = '#e3d5ae'; q.b.lathe([[3.6, -1], [3.5, 1], [3.1, 6], [2.5, 16], [2.1, 25.5], [2.6, 26.6], [3, 27]], 0, 0, 0, 28, c); q.block(ngon(0, 0, 3.5, 12), -2, 27); q.m.cyl(0, 27, 0, 3.3, 3.3, .25, '#2a2c2c', 24); q.m.rail(Array.from({ length: 25 }, (_, i) => [Math.cos(i / 12 * Math.PI) * 3.2, 27.2, Math.sin(i / 12 * Math.PI) * 3.2]), 1.1, '#2a2c2c', { post: 1.2 }); q.g.cyl(0, 27.2, 0, 1.8, 1.8, 3.4, '#a9c2c6', 12); q.l.sphere(0, 28.9, 0, .7, '#fff0c4', 12); for (let i = 0; i < 12; i++) { const a = i / 6 * Math.PI; q.m.box(Math.cos(a) * 1.85, 27.2, Math.sin(a) * 1.85, .1, 3.4, .1, '#8c2f27'); } q.m.lathe([[2.3, 30.6], [1.8, 31.6], [.5, 32.8], [.3, 33.4], [.05, 34.4]], 0, 0, 0, 20, '#8c2f27');
    for (const [y, a] of [[6, 1.6], [12, 1.6], [18, 1.6]]) q.g.box(0, y, 3.15 - y * .045, .8, 1.7, .3, '#39444a', 0 * a); q.b.box(0, 0, -7, 6, 3.4, 9, c); q.b.gable(0, 3.4, -7, 9, 6, 2.4, '#7c4336', Math.PI / 2, .4, c); q.block(box(0, -7, 6, 9), -1, 4); return q.done();
}
/** Louis Bourgeois's temple: nine doors, nine ribs, and concrete cast with white quartz so fine it reads as lace. */
function bahai(kit) {
    const q = model(kit), c = '#f1ece1', N = 9, step = Math.PI * 2 / N, off = Math.PI / 2 + step / 2; steps(q.b, 0, 0, 0, 0, 0, 0, c); q.b.lathe([[33, -.6], [33, .3], [31, .3], [31, .7], [29, .7], [29, 1.1], [27, 1.1], [27, 1.5], [0, 1.5]], 0, 0, 0, 54, '#ddd6c8');
    const story = (r, y, h, pier, inset) => { for (let i = 0; i < N; i++) { const a = off + i * step, b = a + step, A = [Math.cos(a) * r, Math.sin(a) * r], B = [Math.cos(b) * r, Math.sin(b) * r], m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], L = Math.hypot(...m), k = 1 - inset / L, arc = t => { const u = t * 2 - 1, x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t, s = 1 - (1 - k) * (1 - u * u); return [x * s, z * s]; };
        q.b.cyl(A[0], y, A[1], pier, pier * .8, h * 1.12, c, 9); q.b.cyl(A[0], y + h * 1.12, A[1], pier * .95, pier * .1, h * .16, c, 9); for (let j = 0; j < 8; j++) { const p = arc(j / 8), n = arc((j + 1) / 8); q.b.face([[n[0], y, n[1]], [p[0], y, p[1]], [p[0], y + h, p[1]], [n[0], y + h, n[1]]], j % 2 ? '#e9e3d6' : c); if (j) q.b.box(p[0], y, p[1], .34, h, .34, '#fbf8f0'); }
        const d = Math.atan2(m[0], m[1]), M = [m[0] * k, m[1] * k]; q.g.at(M[0], y, M[1], d, g => { g.face([[-r * .16, .2, .5], [r * .16, .2, .5], [r * .16, h * .5, .5], [r * .11, h * .66, .5], [0, h * .76, .5], [-r * .11, h * .66, .5], [-r * .16, h * .5, .5]], '#8d9a9a'); }); q.b.at(M[0], y, M[1], d, g => { for (let j = -3; j <= 3; j++) g.box(j * r * .046, .2, .6, .16, h * (.72 - Math.abs(j) * .06), .16, c); for (const v of [.18, .34, .5]) g.box(0, h * v, .6, r * .32, .16, .16, c); }); } q.b.slab(ngon(0, 0, r, N, off), y + h, '#e6dfd1'); };
    story(22.6, 1.5, 13.5, 1.7, 2.6); story(16.6, 15, 12.5, 1.25, 1.6); const R = 13.6, dome = t => [R * Math.cos(t) ** .62, 30.5 + 14.2 * Math.sin(t)]; q.b.lathe([[14.4, 27.5], [14.4, 30.5], [R, 30.5]], 0, 0, 0, 45, c); q.g.lathe(Array.from({ length: 12 }, (_, i) => { const [r, y] = dome(i / 11 * 1.5); return [r - .25, y]; }), 0, 0, 0, 45, '#d9dedb');
    for (let i = 0; i < 45; i++) { const a = off + i / 45 * Math.PI * 2, big = i % 5 === 0, pts = Array.from({ length: 11 }, (_, j) => { const [r, y] = dome(j / 10 * (big ? 1.5 : 1.36)); return [Math.cos(a) * (r + (big ? .5 : 0)), y, Math.sin(a) * (r + (big ? .5 : 0))]; }); q.b.tube(pts, big ? .42 : .17, c, 6); } for (let j = 1; j < 11; j++) { const [r, y] = dome(j / 11 * 1.4); q.b.tube(Array.from({ length: 45 }, (_, i) => [Math.cos(i / 45 * 6.28319) * r, y, Math.sin(i / 45 * 6.28319) * r]), .15, c, 5, true); }
    q.block(ngon(0, 0, 20, 18), 0, 28); return q.done();
}

export const uchicago = [
    placed(sites.rockefeller, 'Rockefeller Chapel', 'Bertram Goodhue, 1928. The tower holds seventy-two bells, the second largest carillon in the world.', rockefeller, { radius: 46, tall: 70 }),
    placed(sites.harper, 'Harper Memorial Library', 'The university’s Gothic was modeled on Oxford and Cambridge; Harper’s two towers borrow from one college of each.', harper, { radius: 40 }),
    placed(sites.cobbGate, 'Cobb Gate', 'Students say the gargoyles climbing the gable stand for the four years of college, with the triumphant fourth-year on top.', cobbGate, { radius: 16 }),
    placed(sites.robie, 'Frederick C. Robie House', 'Frank Lloyd Wright, 1910. The living room roof reaches out about six meters past its last support, on hidden steel beams.', robie, { radius: 30 }),
    placed(sites.mansueto, 'Mansueto Library', 'Helmut Jahn, 2011. Robotic cranes fetch the books from racks fifteen meters below the reading room.', mansueto, { radius: 40 }),
    placed(sites.science, 'Museum of Science and Industry', 'The Palace of Fine Arts of the 1893 World’s Fair, rebuilt in stone. Inside are a captured submarine and a coal mine.', science, { radius: 120 }),
    placed(sites.obama, 'Obama Presidential Center', 'The museum tower of the presidential center in Jackson Park, on the South Side where the Obamas lived.', obama, { radius: 40, tall: 80 }),
    placed(sites.moore, 'Nuclear Energy', 'Henry Moore’s bronze marks the spot where Enrico Fermi’s team started the first controlled chain reaction, on December 2, 1942.', moore, { radius: 14 })
];
export const northwestern = [
    placed(sites.arch, 'The Arch', 'New students march through the Weber Arch at the start of their first year, and out again at the end of their last.', arch, { radius: 18 }),
    placed(sites.universityHall, 'University Hall', 'Opened in 1869 and built of the same Joliet limestone as the Chicago Water Tower.', universityHall, { radius: 26 }),
    placed(sites.deering, 'Deering Library', 'James Gamble Rogers, 1933, after King’s College Chapel in Cambridge.', deering, { radius: 44 }),
    placed(sites.dearborn, 'Dearborn Observatory', 'With the eighteen-and-a-half-inch lens now housed here, Alvan Graham Clark discovered the companion of Sirius in 1862.', dearborn, { radius: 22 }),
    placed(sites.grossePoint, 'Grosse Point Lighthouse', 'Built in 1873 after a run of shipwrecks off Evanston. Its lens still lights the lake.', grossePoint, { radius: 22, tall: 40 }),
    placed(sites.bahai, 'Bahá’í House of Worship', 'The oldest surviving Bahá’í temple, begun in 1912 and dedicated in 1953. It has nine sides, nine doors and nine gardens.', bahai, { radius: 50, tall: 60 })
];
