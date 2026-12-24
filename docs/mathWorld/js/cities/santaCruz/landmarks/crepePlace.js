/**
 * The Crepe Place at 1134 Soquel Avenue on a Grateful Sunday: the storefront, the garden behind it, and the band on the garden
 * stage with everybody dancing. Drawn in the building's own frame: u runs along the street, v from the street to the back
 * fence, both in meters from the back corner of the building beside the alley. SOURCES.md says what is known and what is guessed.
 */
import { Batch, Facades, lerp, shade } from '../kit.js';
import { DYES, MOVES, Puppets } from '../puppets.js';
import { BandSound } from '../bandSound.js';
import { amp as ampBox, corrugated, drums, guitar, keyboard, random, sticks, wardrobe } from '../bandstand.js';

export const REPLACES = ['w64281627'];
const AX = 1775.8, AZ = -577, ROT = .567, C = Math.cos(ROT), S = Math.sin(ROT), Y = 23.66, FRONT = -23, GARDEN = { u0: -3.4, u1: 10.6, v1: 23.2 };
/** Garden frame to city meters, and the compass bearing of a direction in that frame. */
export const at = (u, v) => [AX + u * C + v * S, AZ - u * S + v * C];
const bearing = (du, dv) => Math.atan2(du * C + dv * S, du * S - dv * C) * 180 / Math.PI;
export const STAGE = { u: 7.4, v: 20.4, u0: 4.4, u1: 10.5, v0: 17.8, v1: 23.1, h: .36 };
export const sound = new BandSound(...at(STAGE.u, STAGE.v));

/** Parked cars stay out of the garden (the map draws the parking lot's rows straight through it). */
export function inGarden(x, z) { const dx = x - AX, dz = z - AZ, u = dx * C - dz * S, v = dx * S + dz * C; return u > -6 && u < 13.4 && v > -23 && v < 26; }
/** The neighbors on both sides turn blank walls to the garden and the alley. */
const party = (i, ax, az, bx, bz) => { const dx = (ax + bx) / 2 - AX, dz = (az + bz) / 2 - AZ, u = dx * C - dz * S; return Math.abs(u + 4.6) < .8 || Math.abs(u - 10.5) < .8 ? { style: 'blank', color: '#e9e6de', shop: false, door: false } : null; };
export const LOOKS = { w35127185: { style: 'retail', color: '#e6d9bd', roof: 'flat', roofCover: 'membrane', shop: true, wall: party }, w35556387: { style: 'retail', color: '#dfdccf', roof: 'flat', roofCover: 'membrane', shop: true, wall: party } };

const WOOD = ['#a9773f', '#b98549', '#9a6a38', '#c19152', '#8f6335'], FENCE = ['#8a6b4c', '#7d6146', '#96765a', '#846549'], GREEN = '#3c7459', LEAF = ['#4f7d3a', '#3f6b33', '#6b9446', '#5a8a4e', '#2f5a30'];

/** Level the lot, whose surveyed ground differs by a few hand widths. Called from prepare(). */
export function prepareCrepePlace(world) { const f = world.field, { h, cols, cell, x0, z0 } = f; for (let j = Math.floor((-606 - z0) / cell); j < (-545 - z0) / cell; j++) for (let i = Math.floor((1755 - x0) / cell); i < (1803 - x0) / cell; i++) { const dx = x0 + i * cell - AX, dz = z0 + j * cell - AZ, u = dx * C - dz * S, v = dx * S + dz * C; if (u > -5.6 && u < 11.6 && v > -21.5 && v < 24.5) h[j * cols + i] = Y - .02; } }

/** Trees seen from the air: the big one by the west fence, two on the east side, and shrubs along the edges. */
export function plantGarden(T, world) {
    const sp = n => world.meta.species.indexOf(n), extra = [[-2.3, 15.2, 9.2, 5, 'broadleaf'], [9.9, 11.2, 5.6, 2.3, 'broadleaf'], [12.2, 14.6, 6.4, 2.7, 'broadleaf'], [2, 24.6, 4.6, 2, 'maple'], [-3, 22.6, 2.3, 1.3, 'shrub'], [-2.9, 9.6, 1.5, .9, 'shrub'], [12.3, 18.6, 2, 1, 'shrub'], [12.3, 22.4, 1.8, 1, 'shrub'], [7, 24.4, 2, 1.3, 'shrub'], [-1, 24.4, 2.2, 1.4, 'shrub'], [9.9, 7.4, 1.3, .8, 'shrub'], [-4.1, -4, 1.5, .7, 'shrub'], [-4.1, -9, 1.3, .7, 'shrub']];
    const keep = []; for (let i = 0; i < T.n; i++) { const dx = T.x[i] - AX, dz = T.z[i] - AZ, u = dx * C - dz * S, v = dx * S + dz * C; if (!(u > -5 && u < 13 && v > -24 && v < 25)) keep.push(i); }
    const n = keep.length + extra.length, out = { n }; for (const k of ['x', 'z', 'h', 'r', 'sp', 'seed']) { const a = out[k] = new T[k].constructor(n); keep.forEach((i, j) => { a[j] = T[k][i]; }); }
    extra.forEach(([u, v, h, r, name], i) => { const j = keep.length + i, [x, z] = at(u, v); out.x[j] = x; out.z[j] = z; out.h[j] = h; out.r[j] = r; out.sp[j] = Math.max(0, sp(name)); out.seed[j] = 40 + i * 53; }); return out;
}

/** Boards side by side from (u,v) to (u,v). */
function boards(b, u0, v0, u1, v1, y, h, tones, r, w = .2, t = .045) { const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / w)), rot = Math.atan2(-(v1 - v0), u1 - u0); for (let i = 0; i < n; i++) { const k = (i + .5) / n; b.box(lerp(u0, u1, k), y, lerp(v0, v1, k), L / n - .012, h + (r() - .5) * .05, t, shade(tones[r() * tones.length | 0], .88 + r() * .24), rot); } }

/** Profile of the awning from its front edge up to the wall: [height, distance out]. */
const hood = t => { const a = t * Math.PI / 2; return [2.72 + 1.45 * Math.sin(a), .1 + 1.75 * Math.pow(Math.max(0, Math.cos(a)), .5)]; };
/** Street front, upstairs bays, roofs. */
function house(b, g, f, kit, sign) {
    const { solids } = kit, W = 10.4, WALL = '#c4bdab', CREAM = '#efe6cd', DEEP = '#1f4d40', ring = (u0, v0, u1, v1) => [...at(u0, v0), ...at(u1, v0), ...at(u1, v1), ...at(u0, v1)], front = ring(0, FRONT, W, -11), back = ring(0, -11, W, 0);
    const wall = (p, q, y0, y1, o) => f.wall(...at(...p), ...at(...q), y0, y1, { style: 'lady', color: WALL, floor: 3.6, ...o });
    wall([0, FRONT], [W, FRONT], Y - .5, Y + 4, { plain: true, color: DEEP }); wall([0, FRONT], [W, FRONT], Y + 4, Y + 7.6, { plain: true }); wall([W, FRONT], [W, -11], Y - .5, Y + 7.6); wall([W, -11], [0, -11], Y - .5, Y + 7.6); wall([0, -11], [0, FRONT], Y - .5, Y + 7.6);
    f.ring(back, Y - .5, Y + 3.9, { style: 'lady', color: '#b9b29f', floor: 3.4, plain: true, roof: '#dddcd6', parapet: .3 }); solids.ring(front, Y - 1, Y + 7.6); solids.ring(back, Y - 1, Y + 3.9);
    b.at(W / 2, 7.6, -17, Math.PI / 2, q => { q.hip(0, 0, 0, 12, W, 1.7, '#7a6459', 0, .45); q.box(0, -.32, 0, 12.7, .32, W + .7, CREAM); });
    b.at(W / 2, 0, FRONT, Math.PI, q => {
        // Shop windows under a band of textured glass, with painted moldings above.
        q.box(0, -.3, .1, W, 1.02, .22, '#1b4540'); q.box(0, .72, .14, W, .07, .34, '#6f7f78'); for (const s of [-1, 1]) { g.at(W / 2, 0, FRONT, Math.PI, k => k.box(s * 3.2, .8, .06, 3.9, 2, .06, '#2c2723')); for (const x of s < 0 ? [1.2, 3.2, 5.12] : [1.2, 5.12]) q.box(s * x, .72, .12, .14, 2.2, .2, DEEP); }
        q.box(0, 2.82, .13, W, .2, .26, DEEP).box(0, 3.02, .1, W, .1, .2, CREAM); for (let i = 0; i < 12; i++) { const x = -W / 2 + (i + .5) * W / 12; q.box(x, 3.12, .06, W / 12 - .06, .5, .06, i % 3 ? '#98a19e' : '#aab1ab'); q.box(x + W / 24, 3.12, .08, .06, .5, .1, CREAM); } q.box(0, 3.62, .12, W, .05, .24, '#8d2f2a').box(0, 3.67, .14, W, .1, .28, CREAM).box(0, 3.77, .12, W, .16, .24, '#4a6594').box(0, 3.93, .18, W, .1, .36, CREAM).box(0, 4.03, .26, W + .1, .14, .55, DEEP);
        // Doorway: varnished door with an oval light, brick step.
        q.box(0, 0, .08, 2.3, 2.82, .1, '#171311').box(-.52, .02, .16, .95, 2.35, .07, '#b27c3d').box(0, -.2, .8, 2.3, .24, 1.6, '#94492f'); q.box(.55, .02, .15, .06, 2.4, .1, DEEP).box(1, .4, .16, .7, 1.9, .05, '#2b3330'); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, e = (i + 1) / 10 * 6.283; q.face([[-.52, 1.5, .2], [-.52 + .24 * Math.cos(a), 1.5 + .46 * Math.sin(a), .2], [-.52 + .24 * Math.cos(e), 1.5 + .46 * Math.sin(e), .2]], '#40433d'); }
        // Upstairs: two canted bays and a window between them.
        for (const c of [-3, 3]) { const B = [[-1.5, .02], [-.85, .8], [.85, .8], [1.5, .02]]; for (let i = 0; i < 3; i++) { const [p, e] = [B[i], B[i + 1]], m = (t, y) => [c + lerp(p[0], e[0], t), y, lerp(p[1], e[1], t) + .015]; q.face([[c + p[0], 4.2, p[1]], [c + e[0], 4.2, e[1]], [c + e[0], 7.2, e[1]], [c + p[0], 7.2, p[1]]], WALL).face([m(.1, 4.95), m(.9, 4.95), m(.9, 6.8), m(.1, 6.8)], CREAM).face([m(.17, 5.05), m(.83, 5.05), m(.83, 5.85), m(.17, 5.85)].map(v => [v[0], v[1], v[2] + .012]), '#56656c').face([m(.17, 5.93), m(.83, 5.93), m(.83, 6.7), m(.17, 6.7)].map(v => [v[0], v[1], v[2] + .012]), '#7d8a8e'); } q.face([[c - 1.65, 7.2, .02], [c - .95, 7.2, .95], [c + .95, 7.2, .95], [c + 1.65, 7.2, .02]].reverse(), CREAM).box(c, 7.2, .42, 2.7, .3, .84, CREAM); }
        q.box(0, 5, .05, 1.1, 1.8, .08, CREAM).box(0, 5.1, .08, .86, 1.6, .06, '#5a686e');
        // Barrel awning.
        const N = 9, w = 2.9, P = i => hood(i / N); for (const s of [-1, 1]) for (let i = 0; i < N; i++) q.face([[s * w / 2, 2.72, .1], [s * w / 2, ...P(i)], [s * w / 2, ...P(i + 1)]], '#17463a');
    });
    sign.curve(' \nTHE\nCREPE\nPLACE', W / 2, FRONT, 2.9, { bg: '#17463a', fg: '#f3f4ec', px: 200 }); for (const s of [-1, 1]) sign('1134\nA SANTA CRUZ\nRESTAURANT', W / 2 - s * 1.47, FRONT - .75, 3.18, .95, .62, Math.PI + s * Math.PI / 2, { bg: '#17463a', fg: '#dfe9dd', px: 90 });
    sign('The Crêpe Place', W / 2 - 3.2, FRONT - .11, 1.85, 2.5, .8, Math.PI, { bg: '#2c2723', fg: '#dfe9e2', px: 110, font: 'italic {}px "Snell Roundhand", "Brush Script MT", Georgia, serif' }); sign('HEATED OUTDOOR SEATING', W / 2 - 3.2, FRONT - .22, .52, 2.6, .2, Math.PI, { bg: '#1b4540', fg: '#e8efe6', px: 40 });
    // The old tin policeman who asks traffic to slow down.
    b.at(W / 2 + 1.55, 0, FRONT - .85, Math.PI - .35, q => { q.cyl(0, 0, 0, .3, .3, .06, '#a33a30', 16).box(-.1, .06, 0, .15, .72, .03, '#2f5f8f').box(.1, .06, 0, .15, .72, .03, '#2f5f8f').box(0, .75, 0, .42, .62, .03, '#3a70a5').box(0, 1.37, 0, .2, .22, .03, '#e2b08c').box(0, 1.55, 0, .3, .1, .035, '#27517c').box(-.32, 1.05, 0, .3, .11, .03, '#3a70a5').box(0, .98, .02, .42, .05, .01, '#e9e4d2'); });
    sign('SLOW', W / 2 + 2.02, FRONT - .98, 1.2, .62, .46, Math.PI - .35, { bg: '#f4f2ea', fg: '#17181a', px: 80, border: '#17181a' });
}

function plants(b, r) {
    const quad = (p, d, w, c, droop = .4) => { const l = Math.hypot(d[0], d[2]) || 1, s = [-d[2] / l * w, d[0] / l * w], m = [p[0] + d[0] * .55, p[1] + d[1] * .8, p[2] + d[2] * .55], e = [p[0] + d[0], p[1] + d[1] - droop * l, p[2] + d[2]]; b.face([[p[0], p[1], p[2]], [m[0] + s[0], m[1], m[2] + s[1]], e, [m[0] - s[0], m[1], m[2] - s[1]]], shade(c, .8 + r() * .45)); };
    const fern = (u, v, s, y = 0) => { for (let i = 0; i < 15; i++) { const a = i * 2.4 + r(), k = s * (.7 + r() * .4); quad([u, y, v], [Math.cos(a) * k, k * (.55 + r() * .35), Math.sin(a) * k], .075 * s + .02, LEAF[i % 5], .5); } };
    const ginger = (u, v, s) => { for (let k = 0; k < 4; k++) { const x = u + (r() - .5) * .5, z = v + (r() - .5) * .5, h = s * (.8 + r() * .5); b.beam([x, 0, z], [x + (r() - .5) * .2, h, z + (r() - .5) * .2], .035, .035, '#6f9448'); for (let i = 0; i < 9; i++) { const a = i * 2.6 + k, y = h * (.25 + .75 * i / 9); quad([x, y, z], [Math.cos(a) * .5, .16, Math.sin(a) * .5], .085, LEAF[(i + k) % 4], .35); } } };
    const agave = (u, v, s, y = 0, c = '#7c9c86') => { for (let i = 0; i < 18; i++) { const a = i * 2.4, e = .25 + i / 18, l = s * (1 - i / 30); quad([u, y, v], [Math.cos(a) * l * Math.cos(e), l * Math.sin(e), Math.sin(a) * l * Math.cos(e)], .06 * s + .015, c, 0); } };
    const pot = (u, v, s, c) => { b.lathe([[.14 * s, 0], [.22 * s, .3 * s], [.25 * s, .34 * s], [.2 * s, .34 * s], [.19 * s, .3 * s], [0, .3 * s]], u, 0, v, 10, c); };
    const vine = (u0, v0, u1, v1, y0, y1, n, off) => { const W = Math.hypot(u1 - u0, v1 - v0), sway = random(n); for (let s = 0; s < n / 26; s++) { let t = sway(); const long = (y1 - y0) * (.35 + .65 * sway()), lean = (sway() - .5) * .5; for (let k = 0; k < 26; k++) { const h = k / 26, w = t + (lean * h * long + (r() - .5) * (.16 + .1 * h)) / W, u = lerp(u0, u1, w) + off[0], v = lerp(v0, v1, w) + off[1], y = y1 - h * long + (r() - .5) * .1, a = r() * 6.28, i = s + (k >> 2); if (w < 0 || w > 1) continue; b.face([[u, y, v], [u + off[0] * 2 + .07 * Math.cos(a), y - .06, v + off[1] * 2 + .07 * Math.sin(a)], [u + off[0], y - .15, v + off[1]], [u + off[0] * 2 - .07 * Math.cos(a), y - .06, v + off[1] * 2 - .07 * Math.sin(a)]], shade(LEAF[i % 5], .65 + r() * .6)); } } };
    for (let i = 0; i < 13; i++) fern(-3.95 + r() * .5, .8 + i * .62, .45 + r() * .25); for (const [u, v] of [[-3.7, 2], [-3.6, 5.2], [-3.9, 8.2], [10, 9], [10.1, 12.8], [-2.9, 12.6], [3.7, 22.8], [-2.8, 20.8]]) ginger(u, v, 1.2 + r() * .5); for (let i = 0; i < 16; i++) { const u = -3 + i * .44; fern(u, 22.7, .4 + r() * .2); } for (let i = 0; i < 7; i++) fern(10.1, 8.6 + i * .8, .38 + r() * .15);
    [[4.5, 4.4, 1, '#b5694a'], [10, 4.2, .9, '#5b7f94'], [.35, .5, 1.1, '#a75f43'], [1.2, .45, .8, '#cfc3a5'], [-1.1, 7.7, .9, '#7d8f5c'], [3.4, 4.9, .8, '#c78950'], [-.3, -1.4, .9, '#a75f43'], [-.35, -8, 1, '#5b7f94'], [-.35, -14, .9, '#b5694a']].forEach(([u, v, s, c], i) => { pot(u, v, s, c); i % 3 === 1 ? fern(u, v, .5, .3 * s) : agave(u, v, .42 + .1 * (i % 2), .3 * s, ['#7c9c86', '#8fa873', '#a08a9c'][i % 3]); });
    for (let i = 0; i < 26; i++) { const a = i * 2.4, q = .25 + .1 * Math.sqrt(i); agave(-2.2 + Math.cos(a) * q * .9, 18.4 + Math.sin(a) * q * 2, .13 + r() * .1, .02, ['#8fae7a', '#a7b98d', '#b98f9a', '#7fa39a'][i % 4]); }
    vine(-4.42, -1, -4.42, 8.7, .3, 5.4, 2300, [.03, 0]); vine(-3.35, 9.5, -3.35, 23, .5, 2.45, 1100, [.03, 0]); vine(-3.3, 23.1, 4.2, 23.1, .5, 2.45, 750, [0, -.03]); vine(10.42, 3.9, 10.42, 7.8, .8, 4.9, 900, [-.03, 0]); vine(10.5, 8, 10.5, 14.5, .6, 2.5, 600, [-.03, 0]);
}

/** Carved wooden Buddha among the ferns, stone basin, ceramic totem, bronze, bottle pergola. */
function ornaments(b, g, r) {
    b.at(-3.35, 0, 4.1, Math.PI / 2 - .2, q => {
        const T = i => shade(['#8b8069', '#7b725d', '#948a72', '#6f6754'][i & 3], 1); q.box(0, 0, 0, .9, .34, .7, '#7b7a73'); q.lathe([[.3, .3], [.33, .7], [.29, 1.1], [.33, 1.45], [.24, 1.62], [.1, 1.68]], 0, 0, 0, 18, i => T(i)); q.sphere(0, 1.88, 0, .165, '#8f856e', 14, 1.25).sphere(0, 1.99, -.02, .172, '#6d7350', 14, .85).sphere(0, 2.13, -.02, .075, '#68704a', 8);
        for (const s of [-1, 1]) q.box(s * .165, 1.76, -.01, .035, .2, .06, '#857b64').sphere(s * .06, 1.9, .158, .018, '#5d5644', 5, .5); q.box(0, 1.84, .165, .03, .09, .04, '#978c74').box(0, 1.79, .155, .075, .014, .02, '#5d5644'); q.beam([.31, 1.4, .05], [.36, 1.08, .16], .12, .13, '#83795f').beam([.36, 1.08, .16], [.2, 1.36, .34], .1, .1, '#8b8168').box(.2, 1.33, .35, .1, .17, .04, '#968b73').beam([-.31, 1.4, .05], [-.37, .92, .12], .12, .13, '#83795f').sphere(-.37, .88, .14, .065, '#968b73', 7); for (let i = 0; i < 5; i++) q.tube(Array.from({ length: 9 }, (_, k) => { const a = -.9 + k * .225; return [Math.sin(a) * .335, 1.28 - i * .13 - .12 * Math.cos(a * 1.6), Math.cos(a) * .335]; }), .014, '#6a614e', 4); q.lathe([[.335, 1.2], [.335, 1.25]], 0, 0, 0, 16, '#8a6fa8');
    });
    b.at(-2.9, 0, 7, 0, q => { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; q.sphere(Math.cos(a) * .55, .1, Math.sin(a) * .5, .15 + r() * .06, ['#8b8a83', '#77766f', '#9a988f'][i % 3], 6, .75); } q.box(-.42, 0, 0, .5, .75, .6, '#7f7d76', .2).box(-.36, .75, 0, .42, .13, .5, '#908e86', -.1); }); g.disc(-2.9, .13, 7, .5, '#4d767c', 16).box(-3.02, .13, 7, .02, .74, .12, '#bcd6dc');
    let y = 0; ['#2f6f86', '#d9b25a', '#a5432f', '#e8dfc8', '#3f7a5a', '#c98a2e', '#5b4a86', '#2f6f86'].forEach((c, i) => { const h = i % 2 ? .13 : .3, k = .19 - i * .012; g.lathe(i % 2 ? [[k * .6, 0], [k * 1.3, h / 2], [k * .6, h]] : [[k * .8, 0], [k, h * .3], [k, h * .7], [k * .75, h]], 9.75, y, 5.4, 14, c); y += h; }); g.sphere(9.75, y + .09, 5.4, .1, '#d9b25a', 10);
    b.box(-2.5, 0, 20.1, .5, .6, .5, '#8f8b82'); g.tube(Array.from({ length: 26 }, (_, i) => { const a = i / 25 * 9.42; return [-2.5 + .24 * Math.cos(a), .75 + i * .032, 20.1 + .24 * Math.sin(a * 1.5)]; }), .045, '#7a5530', 7);
    // Pergola with colored bottles hanging from the slats.
    const P = '#7b5a3e'; for (const u of [-1.2, 3]) for (const v of [2.6, 7]) b.box(u, 0, v, .14, 2.6, .14, P); for (const v of [2.6, 7]) b.box(.9, 2.6, v, 5, .18, .08, P); for (let i = 0; i < 13; i++) { const u = -1.4 + i * .385; b.box(u, 2.78, 4.8, .05, .12, 5.3, shade(P, .9 + (i % 3) * .1)); for (let k = 0; k < 7; k++) { if (r() < .22) continue; const v = 2.6 + k * .72 + r() * .3, d = .12 + r() * .4, c = ['#1f4fae', '#2f8a4c', '#c9781f', '#b8323a', '#7fc2cf', '#6b3f94', '#d9c23c'][r() * 7 | 0]; b.beam([u, 2.78, v], [u, 2.78 - d, v], .008, .008, '#3b352e'); g.lathe([[0, 0], [.036, .005], [.038, .15], [.014, .205], [.015, .28]], u, 2.5 - d, v, 7, c); } }
}

function bar(b, g, kit, sign, r) {
    boards(b, 5.1, 3.05, 9.9, 3.05, 0, 1.02, WOOD, r, .18, .06); boards(b, 5.1, .9, 5.1, 3.05, 0, 1.02, WOOD, r, .18, .06); g.box(7.5, 1.03, 2.95, 5.2, .07, .62, '#8a5a30'); b.box(7.6, 0, .3, 4.6, 1, .5, '#6e4d31'); for (const y of [1.45, 1.95]) b.box(7.6, y, .22, 4.4, .05, .3, '#8a6440'); for (let i = 0; i < 46; i++) { const y = [1.5, 2, 1][i % 3]; g.lathe([[.035, 0], [.037, .16], [.013, .21], [.013, .29]], 5.6 + (i / 46) * 4.1, y, .22 + (r() - .5) * .1, 6, ['#3f6b3a', '#7a4a22', '#c9b98a', '#2f4f7a', '#a03a30', '#e0dccb'][r() * 6 | 0]); }
    g.box(7.1, 1.1, 2.75, 1.5, .34, .12, '#b9bdbd'); for (let i = 0; i < 6; i++) g.cyl(6.5 + i * .24, 1.44, 2.78, .018, .03, .24, ['#a5432f', '#2f6f86', '#d9b25a', '#3f7a5a', '#e8dfc8', '#5b4a86'][i], 6); for (const [u, v] of [[5.1, 3.3], [9.95, 3.3]]) b.box(u, 0, v, .12, 2.7, .12, '#5f4630'); b.box(7.5, 2.62, 3.3, 5.3, .16, .1, '#5f4630'); corrugated(b, [4.9, 2.98, .02], [10.2, 2.98, .02], [0, -.22, 3.7], '#9aa09f', .17, .035, [0, 1, 0]);
    sign('GARDEN BAR', 7.5, 3.38, 2.47, 2.3, .32, 0, { bg: '#5f4630', fg: '#f3dfae', px: 90 }); kit.solids.box(...at(7.5, 3), 5, .5, -ROT * -1, Y - 1, Y + 1.15); kit.solids.box(...at(7.6, 1.2), 4.8, 2.6, ROT, Y - 1, Y + 1.1, false);
}

function stage(b, g, lit, kit, sign, r) {
    const { u0, u1, v0, v1, h } = STAGE, top = 3.25; b.box((u0 + u1) / 2, 0, (v0 + v1) / 2, u1 - u0, h - .03, v1 - v0, '#4d4338'); for (let v = v0 + .07; v < v1; v += .14) b.box((u0 + u1) / 2, h - .03, v, u1 - u0 + .06, .03, .132, shade('#857a6b', .85 + r() * .3)); kit.solids.box(...at((u0 + u1) / 2, (v0 + v1) / 2), u1 - u0, v1 - v0, ROT, Y - 1, Y + h);
    // Green metal behind the band, rough planks at the side, corrugated roof on green beams.
    corrugated(b, [u0, h, v1], [u1, h, v1], [0, top - h - .1, 0], GREEN, .15, .04, [0, 0, -1]); boards(b, u1, v0, u1, v1, 0, top - .05, WOOD, r, .24, .05); sign('CREPE PLACE', 7.5, v1 - .07, 2.72, 4.9, .56, Math.PI, { bg: '#40795d', fg: '#c98f63', px: 170, font: 'bold {}px "Rockwell", "Courier New", serif' });
    for (const [u, v] of [[u0, v0], [u1, v0], [u0, v1]]) b.box(u, 0, v, .14, top + .1, .14, GREEN); for (const v of [v0, (v0 + v1) / 2, v1]) b.box((u0 + u1) / 2, top - (v - v0) * .045, v, u1 - u0 + .5, .17, .1, GREEN); for (let u = u0; u <= u1 + .1; u += 1.52) b.beam([u, top + .12, v0 - .5], [u, top - .16, v1 + .2], .09, .12, GREEN); corrugated(b, [u0 - .4, top + .26, v0 - .7], [u1 + .35, top + .26, v0 - .7], [0, -.3, v1 - v0 + 1], '#8b8f8d', .15, .035, [0, 1, 0]);
    for (const v of [19.2, 21.8]) { b.at(u1 - .06, 1.5, v, -Math.PI / 2, q => { q.box(0, 0, 0, .92, .92, .05, '#4a3826').box(0, .86, .04, 1.1, .12, .08, '#caa468').box(0, -.06, .06, 1.1, .3, .16, '#c49c5f').box(-.5, 0, .04, .11, .9, .08, '#caa468').box(.5, 0, .04, .11, .9, .08, '#caa468'); for (let i = 0; i < 12; i++) q.sphere(-.36 + i * .065, .28 + r() * .14, .09, .06, LEAF[i % 5], 5); }); } b.at(u1 - .1, 2.15, 20.5, -Math.PI / 2, q => { q.box(0, 0, 0, .34, .42, .22, '#a67c49').gable(0, .42, 0, .3, .34, .2, '#7a5a38', Math.PI / 2, .08, '#a67c49').box(0, .18, .115, .09, .09, .01, '#241a12'); });
    // Rug, drum kit, amplifiers, keyboard, microphones, floor monitors on milk crates.
    b.box(7.4, h, 20.6, 3.6, .015, 2.7, '#7d2f2c').box(7.4, h + .004, 20.6, 3.2, .015, 2.3, '#c7a468').box(7.4, h + .008, 20.6, 2.9, .015, 2, '#2f4263').box(7.4, h + .012, 20.6, 1.5, .015, 1, '#93402f');
    g.at(7.5, h, 21.6, Math.PI, q => drums(q));
    const amp = (u, v, w, H, c, cloth) => b.at(u, h, v, Math.PI, q => { ampBox(q, w, H, c, cloth); }); amp(9.7, 22.65, .75, 1, '#e4dfd0', '#5b4a36'); amp(8.85, 22.7, .62, .56, '#2a2826', '#8d8a80'); amp(5.1, 22.65, .7, .75, '#26282a', '#6f7274');
    g.at(5.35, h, 20.35, Math.PI + .35, q => keyboard(q));
    for (const [u, v, a] of [[7.35, 18.85, 0], [9.25, 19.35, .2], [5.55, 19.55, -.2]]) g.cyl(u, h, v, .15, .15, .02, '#1c1d1f', 12).cyl(u, h, v, .012, .012, 1.42, '#2a2b2d', 6).beam([u, h + 1.42, v], [u + a * .5, h + 1.5, v + .22], .02, .02, '#2a2b2d').sphere(u + a * .5, h + 1.5, v + .25, .035, '#8d9091', 7);
    for (const u of [5.8, 8.6]) b.at(u, 0, 17.35, 0, q => { q.box(0, 0, 0, .5, .3, .34, '#2d6b45').face([[-.36, .3, .22], [.36, .3, .22], [.36, .62, -.02], [-.36, .62, -.02]].reverse(), '#1d1f21').box(0, .3, -.1, .72, .3, .22, '#1a1b1d'); }); for (const u of [4.05, 10.05]) { g.cyl(u, 0, 17.1, .02, .02, 1.7, '#232527', 6); for (let i = 0; i < 3; i++) g.beam([u, .6, 17.1], [u + .4 * Math.cos(i * 2.09), 0, 17.1 + .4 * Math.sin(i * 2.09)], .02, .02, '#232527'); b.box(u, 1.7, 17.1, .42, .72, .4, '#191a1c').box(u, 1.75, 16.895, .36, .62, .01, '#333537'); }
    for (const [u, v] of [[7.2, 18.35], [9.1, 18.7]]) { g.box(u, h, v, .55, .06, .28, '#24262a'); for (let i = 0; i < 5; i++) g.box(u - .21 + i * .105, h + .06, v, .07, .05, .12, ['#d8573f', '#3f8fb0', '#e0ab3c', '#7bb06a', '#b56fb0'][i]); lit.box(u + .2, h + .115, v + .09, .02, .02, .02, '#5a8cff'); }
}

/** Floor, fences, gates, tables, heaters, lights, merchandise. */
function yard(b, g, lit, kit, sign, r) {
    const { solids } = kit, { u0, u1, v1 } = GARDEN, fence = (p, q, h = 2.25, solid = true) => { boards(b, ...p, ...q, -.2, h + .2, FENCE, r, .17, .035); b.beam([p[0], h - .2, p[1]], [q[0], h - .2, q[1]], .07, .09, '#6b523a'); if (solid) solids.segment(...at(...p), ...at(...q), Y - 1, Y + h); };
    const GRIT = ['#a4957c', '#a69780', '#a29279', '#a79982']; for (let v = FRONT + .4; v < v1; v += .55) for (let u = -4.45; u < u1; u += .55) { if (v < 0 ? u > -.3 : v > 8.6 && u < u0 - .2) continue; const e = Math.min(u + .55, v < 0 ? 0 : u1), k = Math.min(v + .55, v1); b.face([[u, .03, k], [e, .03, k], [e, .03, v], [u, .03, v]], shade(GRIT[r() * 4 | 0], .985 + r() * .03)); }
    const path = [[-2.2, -22.6], [-2.2, -1], [-1.6, 3], [.6, 7.6], [3, 10]]; for (let i = 0; i + 1 < path.length; i++) { const [a, c] = [path[i], path[i + 1]], n = Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / .72); for (let k = 0; k < n; k++) for (const s of [-.4, .36]) b.cyl(lerp(a[0], c[0], k / n) + s + (r() - .5) * .12, .03, lerp(a[1], c[1], k / n) + (r() - .5) * .2, .31 + r() * .05, .29, .025, shade('#8f8d86', .85 + r() * .3), 6 + (r() * 3 | 0)); }
    // The lot joins the neighbor's wall by the alley; a gate beside the stage opens to the parking lot.
    fence([-4.4, 8.9], [u0, 9.1]); fence([u0, 9.1], [u0, v1]); fence([u0, v1], [STAGE.u0, v1]); fence([STAGE.u0, v1 + .06], [u1, v1 + .06], 2.6); fence([u1 + .05, STAGE.v0], [u1 + .05, v1], 2.6); fence([u1, 7.9], [u1, 14.7]); fence([u1, 16.5], [u1, STAGE.v0]); for (const v of [14.7, 16.5]) b.box(u1, 0, v, .16, 2.7, .16, '#5f4a35'); b.box(u1, 2.6, 15.6, .14, .16, 2.1, '#5f4a35'); b.at(u1 + .06, .1, 16.45, -.35, q => { for (let i = 0; i < 8; i++) q.box(.1 + i * .2, 0, 0, .07, 1.5 + .25 * Math.sin(i / 7 * Math.PI), .04, '#8a6b4c'); q.box(.8, .3, .03, 1.6, .09, .03, '#6b523a').box(.8, 1.2, .03, 1.6, .09, .03, '#6b523a'); });
    for (const u of [-4.3, -.1]) b.box(u, 0, -21.4, .16, 3, .16, '#5f4a35'); b.box(-2.2, 2.9, -21.4, 4.5, .16, .2, '#5f4a35'); const shows = { bg: '#3b2a63', fg: '#ffd76a', px: 150, border: '#e2574c', font: 'bold {}px "Cooper Black", "Bookman Old Style", Georgia, serif' }; sign('GRATEFUL SUNDAY', -2.2, -21.55, 2.52, 3.7, .55, Math.PI, shows); sign('GRATEFUL SUNDAY', u1 + .12, 15.6, 2.38, 1.7, .34, Math.PI / 2, { ...shows, px: 90 });
    b.at(-3.3, 0, -23.9, Math.PI + .25, q => { q.beam([-.36, 0, .28], [-.36, 1.15, 0], .05, .05, '#5f4a35').beam([.36, 0, .28], [.36, 1.15, 0], .05, .05, '#5f4a35').beam([-.36, 0, -.28], [-.36, 1.15, 0], .05, .05, '#5f4a35').beam([.36, 0, -.28], [.36, 1.15, 0], .05, .05, '#5f4a35').box(0, .2, 0, .66, .9, .06, '#23262a'); }); sign('TODAY\nGrateful Sunday\nHartle Gold Band\nGarden Stage\n6 to 9', -3.3, -23.96, .68, .64, .86, Math.PI + .25, { bg: '#23262a', fg: '#f6efd9', px: 260 });
    // Tables, stools, heaters.
    for (const [u, v] of TABLES) { b.cyl(u, .7, v, .52, .52, .05, '#9b7146', 16).cyl(u, 0, v, .05, .05, .7, '#3c3f40', 8).cyl(u, 0, v, .28, .24, .04, '#3c3f40', 12); solids.cylinder(...at(u, v), .5, Y - 1, Y + .75); for (let i = 0; i < 4; i++) { const a = i * 1.571 + u; b.cyl(u + .92 * Math.cos(a), 0, v + .92 * Math.sin(a), .15, .17, .46, '#7d5c3d', 10); } g.cyl(u + .2, .75, v - .15, .035, .042, .13, '#d99a2b', 8).cyl(u - .22, .75, v + .12, .035, .042, .13, '#b8641f', 8).cyl(u, .75, v, .14, .15, .015, '#f0ece0', 14).cyl(u, .765, v, .1, .07, .03, '#dcae62', 10); }
    for (const [u, v] of [[3.9, 3.9], [-.6, 13.4], [9.9, 13.6]]) { g.cyl(u, 0, v, .22, .2, .75, '#5d6465', 12).cyl(u, .75, v, .035, .035, 1.3, '#a9afaf', 8).cyl(u, 2.28, v, .46, .06, .16, '#b9bebd', 16); lit.cyl(u, 2.05, v, .1, .13, .2, '#ff9a4a', 10); solids.cylinder(...at(u, v), .22, Y - 1, Y + 2.2); }
    // Festoon lights.
    const span = (a, c, sag = .5) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(3, Math.round(L / .75)), P = i => { const t = i / n; return [lerp(a[0], c[0], t), lerp(a[2], c[2], t) - 4 * sag * t * (1 - t), lerp(a[1], c[1], t)]; }; for (let i = 0; i < n; i++) { b.beam(P(i), P(i + 1), .014, .014, '#26282a'); if (i) { const p = P(i); b.box(p[0], p[1] - .06, p[2], .03, .06, .03, '#26282a'); lit.sphere(p[0], p[1] - .1, p[2], .05, i % 2 ? '#ffdf9a' : '#ffd27a', 7, 1.2); } } };
    const A = [.1, .1, 3.8], B = [10.3, .1, 3.8], M = [5, .1, 3.8], L1 = [STAGE.u0, STAGE.v0, 3.4], R1 = [STAGE.u1, STAGE.v0, 3.4], W1 = [-3.3, 10, 3.6], W2 = [-3.3, 21, 3.6], E1 = [10.5, 9, 3.6]; for (const [u, v] of [W1, W2, E1]) b.box(u, 0, v, .1, 3.7, .1, '#5f4a35'); for (const [p, q] of [[A, L1], [M, L1], [B, L1], [M, R1], [B, W1], [A, E1], [W1, L1], [W2, L1], [E1, L1]]) span(p, q, .55); span(L1, R1, .22); let last = [-4.3, -21, 3.2]; for (const p of [[-.05, -16, 3.6], [-4.35, -11, 3.6], [-.05, -6, 3.5], [-4.35, -1, 3.5], A]) { span(last, p, .3); last = p; }
    // Dyed shirts for sale on a line, and a dyed cloth on the fence.
    b.beam([-3.2, 1.95, 16.6], [-3.2, 1.95, 20.6], .012, .012, '#e6e0cf'); for (let i = 0; i < 5; i++) { const v = 17 + i * .8, dye = DYES[i % 4]; const G = 7, w = .5, h = .62; for (let j = 0; j < G; j++) for (let k = 0; k < G; k++) { const p = (a, e) => [-3.17, 1.93 - h * e, v + w * (a - .5)], c = Math.floor(Math.atan2(k - 3, j - 3) * 1.6 + Math.hypot(j - 3, k - 3) * 1.1 + 20) % dye.length; b.face([p(j / G, (k + 1) / G), p((j + 1) / G, (k + 1) / G), p((j + 1) / G, k / G), p(j / G, k / G)], dye[c]); } for (const s of [-1, 1]) b.face([[-3.17, 1.93, v + s * .25], [-3.17, 1.6, v + s * .44], [-3.17, 1.48, v + s * .34], [-3.17, 1.72, v + s * .25]], dye[(i + 1) % dye.length]); }
    sign.paint('dye', -3.28, 12.2, 1.35, 2.5, 1.7, Math.PI / 2, (c, w, h) => { const n = 150, pal = ['#e23b2e', '#f28a1c', '#f6dc3a', '#37a457', '#2c6fd2', '#7b3fb4']; for (let i = n; i > 0; i--) for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + i * .055, q = i / n * w * .75; c.fillStyle = pal[k]; c.globalAlpha = .75; c.beginPath(); c.moveTo(w / 2, h / 2); c.arc(w / 2, h / 2, q, a, a + 1.12); c.fill(); } });
    // Sound desk facing the stage, and a table by the way in where the evening is paid for.
    b.at(1.1, 0, 10.6, .45, q => { q.box(0, 0, 0, 1.3, .8, .6, '#3a3d40').face([[-.6, .82, .26], [.6, .82, .26], [.6, .98, -.26], [-.6, .98, -.26]].reverse(), '#23262a'); for (let i = 0; i < 12; i++) q.box(-.5 + i * .09, .87, .05, .025, .04, .05, ['#e9e6dc', '#d8573f', '#e0ab3c'][i % 3]); }); solids.box(...at(1.1, 10.6), 1.3, .6, ROT + .45, Y - 1, Y + 1); b.box(-.75, 0, -18.4, .6, .74, 1, '#7d5c3d').box(-.75, .74, -18.4, .3, .12, .36, '#4a5a50');
}
const TABLES = [[1, 4.6], [7.4, 6.1], [4.3, 7.6], [-1.3, 11.6], [-1.5, 18]];

/** Everybody in the garden. */
export function people() {
    const r = random(77), out = [], look = wardrobe(r);
    const add = (u, v, y, du, dv, pose, o) => { const [x, z] = at(u, v); out.push({ x, z, y: Y + y, heading: bearing(du, dv), pose, ...o }); }, cup = b => b.cyl(0, -LOW, -.05, .032, .042, .13, '#e39b2c', 8), LOW = .38;
    // Band, facing the street. These are not portraits.
    const h = STAGE.h; add(7.35, 19.35, h, 0, -1, MOVES.guitar(0), look(0, { dye: DYES[0], long: false, beard: true, hat: 0, shades: 0, skirt: 0, shorts: false, hair: '#8d8a84', pants: '#33507a', wear: guitar('#b5652b', '#6b4526', 0) })); add(9.3, 19.9, h, -.15, -1, MOVES.guitar(1.9), look(0, { shirt: '#5b4a86', dye: null, long: true, beard: false, skirt: 0, shorts: false, pants: '#20242a', hat: '#6b4a30', wear: guitar('#e6dfcb', '#3a261a', .22) }));
    add(5.52, 20.66, h, .35, -1, MOVES.keys(.7), look(0, { dye: DYES[3], long: true, skirt: 0, shorts: false, beard: false })); add(7.5, 22.05, h, 0, -1, MOVES.drums(0), look(0, { dye: DYES[2], long: false, skirt: 0, shorts: true, beard: true, sleeves: 0, hat: 0, held: sticks }));
    // Dance floor: scattered, but nobody inside anybody else.
    const spots = []; for (let k = 0; k < 4000 && spots.length < 27; k++) { const u = .4 + r() * 9.2, v = 11.7 + r() * 5, near = Math.hypot(u - 1.1, v - 10.6) < 1.25 || u > 9 && v < 14.6 || Math.hypot(u + .6, v - 13.4) < .8 || v > 16.6 && (Math.abs(u - 5.8) < .8 || Math.abs(u - 8.6) < .8 || u < 4.8 || u > 9.3); if (!near && spots.every(p => Math.hypot(p[0] - u, p[1] - v) > 1.02)) spots.push([u, v]); }
    const WAYS = ['noodle', 'noodle', 'bop', 'twirl', 'noodle', 'praise', 'cup', 'noodle', 'clap', 'bop']; spots.forEach(([u, v], i) => { const way = WAYS[i % WAYS.length], o = look(i); if (way === 'twirl') { o.skirt = .5; o.long = true; o.beard = false; } if (way === 'cup') o.held = cup; if (i === 13) { o.size = .64; o.beard = false; o.hat = 0; } add(u, v, 0, STAGE.u - u + (r() - .5) * 5, STAGE.v - v, MOVES[way](r() * 6.28), o); });
    // Tables, bar, desk, door, and friends catching up.
    TABLES.forEach(([u, v], t) => { for (const i of [[0, 1, 2], [0, 2], [1, 3], [0, 1, 3], [0, 2]][t]) { const a = i * 1.571 + u; add(u + .92 * Math.cos(a), v + .92 * Math.sin(a), 0, -Math.cos(a), -Math.sin(a), MOVES.sit(r() * 6), look(t * 4 + i, { held: i % 2 ? cup : undefined, skirt: 0 })); } });
    add(7.3, 1.9, 0, 0, 1, MOVES.pour(1), look(0, { dye: null, shirt: '#26292e', skirt: 0 })); for (const [u, v, du, dv] of [[6.1, 3.85, .3, -1], [8.6, 3.9, -.5, -1], [9.2, 4.2, -1, -.4], [-.7, 8.3, 1, .3], [.2, 8.7, -1, -.2], [-1.9, 9, 1, 1], [9.2, 9.6, -.2, 1], [-2.4, -20.4, 1, .6], [-2.9, -3.4, 0, 1]]) add(u, v, 0, du, dv, MOVES.cup(r() * 6), look(out.length, { held: cup })); add(.8, 9.95, 0, .5, 1, MOVES.pour(3), look(0, { dye: null, shirt: '#26292e', skirt: 0, hat: 0, long: true })); add(-.72, -17.5, 0, -1, -.3, MOVES.sit(2), look(2, { skirt: 0, dye: DYES[1] })); return out;
}

export function buildCrepePlace(kit, M, signs) {
    const b = new Batch(), g = new Batch(), lit = new Batch(), f = new Facades(kit.world), r = random(1134), { group } = kit, [mx, mz] = at(3, 8);
    const sign = (text, u, v, y, w, h, rot, o) => { const [x, z] = at(u, v); signs.board(text, x, Y + y, z, w, h, ROT + rot, o); };
    sign.paint = (key, u, v, y, w, h, rot, draw) => sign(key, u, v, y, w, h, rot, { px: 220, draw });
    /** Lettering that follows the front of the barrel awning. */
    sign.curve = (text, u, v, w, o) => { const { page, uv } = signs.add(text, { aspect: w / 2.6, ...o }), N = 9, [x, z] = at(u, v); page.batch.at(x, Y, z, ROT + Math.PI, q => { for (let i = 0; i < N; i++) { const p = hood(i / N), e = hood((i + 1) / N), t0 = lerp(uv[1], uv[3], i / N), t1 = lerp(uv[1], uv[3], (i + 1) / N); q.face([[-w / 2, ...p], [w / 2, ...p], [w / 2, ...e], [-w / 2, ...e]], '#ffffff', [[uv[0], t0], [uv[2], t0], [uv[2], t1], [uv[0], t1]]); } }); };
    const frame = fn => b.at(AX, Y, AZ, ROT, () => g.at(AX, Y, AZ, ROT, () => lit.at(AX, Y, AZ, ROT, fn)));
    frame(() => { house(b, g, f, kit, sign); yard(b, g, lit, kit, sign, r); bar(b, g, kit, sign, r); stage(b, g, lit, kit, sign, r); ornaments(b, g, r); plants(b, r); });
    group.add(b.mesh(M.matte), f.mesh()); const small = g.mesh(M.gloss), lamps = lit.mesh(M.lamp, { shadow: false }); small.userData.near = [mx, mz, 260]; lamps.userData.near = [mx, mz, 420]; group.add(small, lamps);
    const crowd = new Puppets(people(), M.matte, kit.world.lowQuality ? 3 : 2); group.add(crowd.mesh);
    return { update(dt, time, eye) { if (Math.hypot(eye.x - mx, eye.z - mz) < 420) sound.update(eye, globalThis.mathWorld?.player?.yaw); crowd.update(sound.beat(time), eye); } };
}
