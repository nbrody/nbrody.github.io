/** Jacques Cartier Bridge, 1925-30: cantilever trusses over the ship channel, deck trusses elsewhere. Heights come from the 2 m lidar. */
import { Model, gps } from './model.js';
import { sweep } from '../../../city/structures.js';

const LINE = [[215.2, -2329.8], [255.8, -2304], [275.8, -2294], [463, -2223.6], [487.2, -2212.8], [780, -2017.9], [799.3, -2006.6], [819.8, -1997.6], [839.1, -1991.5], [1246.1, -1885.6], [1497.9, -1824], [1642.4, -1787.2], [1678.5, -1779.8], [1707, -1776.3], [1736.7, -1774.7], [1758.6, -1775], [1788.9, -1777.5], [2940, -1915.4]];
/** Deck height above sea level at arc length s. */
const DECK = [[0, 25.6], [80, 28], [260, 35], [480, 45], [720, 53.5], [860, 57.5], [1040, 60], [1195, 59], [1330, 55], [1460, 47], [1570, 43], [1700, 43], [1840, 41], [2020, 40.3], [2140, 43.5], [2260, 48.5], [2380, 50.5], [2500, 47], [2650, 41], [2740, 37], [2860, 33]];
/** Top of the through trusses above the deck: two cantilevers over the ship channel. */
const TOP = [[740, 7], [800, 24], [861, 44], [905, 30], [960, 17], [1028, 13.5], [1096, 17], [1152, 28], [1196, 42], [1250, 25], [1325, 8]];
const lerp = (t, s) => { let i = 0; while (i < t.length - 2 && s > t[i + 1][0]) i++; const [a, x] = t[i], [b, y] = t[i + 1]; return x + (y - x) * Math.min(1, Math.max(0, (s - a) / (b - a))); };
const IDS = [420427004, 426366140, 852435428, 1208000505, 426646173, 426646174, 426646175, 852435426, 1208000512, 1331433208, 1208000504, 1208000502, 1208000503], STEEL = '#6f8377', STONE = '#a19c90';

function build(kit) {
    const ox = kit.origin.x, oz = kit.origin.z, oy = kit.origin.y, m = new Model(kit), cum = [0]; for (let i = 1; i < LINE.length; i++) cum.push(cum[i - 1] + Math.hypot(LINE[i][0] - LINE[i - 1][0], LINE[i][1] - LINE[i - 1][1]));
    const L = cum[cum.length - 1], at = s => { let i = 0; while (i < cum.length - 2 && s > cum[i + 1]) i++; const t = (s - cum[i]) / (cum[i + 1] - cum[i]), a = LINE[i], b = LINE[i + 1], l = cum[i + 1] - cum[i]; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l }; };
    const n = Math.ceil(L / 12), P = new Float32Array(2 * n + 2), H = new Float32Array(n + 1), Y = new Float32Array(n + 1); for (let i = 0; i <= n; i++) { const s = i / n * L, q = at(s); P[2 * i] = q.x - ox; P[2 * i + 1] = q.z - oz; H[i] = lerp(DECK, s); Y[i] = H[i] - oy; }
    kit.decks.strip(P.map((v, i) => v + (i % 2 ? oz : ox)), H.map(v => v + .05), 24);
    const ribbon = (prof, c) => m.add(sweep(P, Y, prof, c), c); ribbon([[-8.4, .05], [8.4, .05]], '#5a5a59'); for (const k of [-1, 1]) { ribbon([[k * 8.4, .05], [k * 8.4, .3], [k * 11.8, .3], [k * 11.8, -.9]], '#a3a099'); ribbon([[k * 8.5, .3], [k * 8.5, 1.15], [k * 8.7, 1.15], [k * 8.7, .3]], '#8b9490'); ribbon([[k * 11.7, 1.3], [k * 11.7, 1.45], [k * 11.85, 1.45], [k * 11.85, 1.3]], STEEL); } ribbon([[-11.8, -.9], [11.8, -.9]], '#77766f'); for (const o of [-5.4, -1.8, 1.8, 5.4]) ribbon([[o - .08, .09], [o + .08, .09]], '#dddacf');
    const pt = (s, side, y) => { const q = at(s); return [q.x + q.nx * side - ox, y - oy, q.z + q.nz * side - oz]; }, bar = (a, b, r) => m.bar(a, b, r, STEEL, 'matte', 4), W = 10.6;
    // Through trusses
    const A = TOP[0][0], B = TOP[TOP.length - 1][0], k = 39, ds = (B - A) / k; for (let i = 0; i < k; i++) { const s0 = A + i * ds, s1 = s0 + ds, y0 = lerp(DECK, s0), y1 = lerp(DECK, s1), low = s => 2.5 + 11 * Math.max(0, 1 - Math.min(Math.abs(s - 861), Math.abs(s - 1196)) / 62), t0 = y0 + lerp(TOP, s0), t1 = y1 + lerp(TOP, s1), b0 = y0 - low(s0), b1 = y1 - low(s1); for (const e of [-W, W]) { bar(pt(s0, e, t0), pt(s1, e, t1), .55); bar(pt(s0, e, b0), pt(s1, e, b1), .55); bar(pt(s0, e, b0), pt(s0, e, t0), .32); bar(i % 2 ? pt(s0, e, t0) : pt(s0, e, b0), i % 2 ? pt(s1, e, b1) : pt(s1, e, t1), .32); } if (t0 - y0 > 6.5) { bar(pt(s0, -W, t0), pt(s0, W, t0), .28); bar(pt(s0, -W, t0), pt(s1, W, t1), .16); } }
    for (const s of [861, 1196]) for (const e of [-W, W]) { const y = lerp(DECK, s), t = y + lerp(TOP, s); bar(pt(s, e, y - 14), pt(s, e, t), 1.1); bar(pt(s, e, t), pt(s, e, t + 4.5), .3); for (let j = 0; j < 3; j++) { bar(pt(s, e, y + 9 + j * 10), pt(s, -e, y + 19 + j * 10), .28); } }
    // Deck trusses and their piers
    for (let s = 60; s < L - 20; s += 14) { if (s > A - 14 && s < B) continue; const y0 = lerp(DECK, s) - 1, y1 = lerp(DECK, s + 14) - 1, d = Math.min(7, Math.max(2, y0 - kit.field.at(at(s).x, at(s).z) - 5)); for (const e of [-7.5, 7.5]) { bar(pt(s, e, y0 - d), pt(s + 14, e, y1 - d), .3); bar(pt(s, e, y0), pt(s + 7, e, y0 - d), .22); bar(pt(s + 7, e, y0 - d), pt(s + 14, e, y1), .22); } }
    const piers = [861, 1196]; for (let s = 90; s < L - 30; s += s > 1900 && s < 2140 ? 78 : 74) if (s < A - 25 || s > B + 20) piers.push(s); piers.push(A, B);
    for (const s of piers) { const q = at(s), big = s === 861 || s === 1196, top = lerp(DECK, s) - (big ? 14 : 8), g = kit.field.at(q.x, q.z), yaw = Math.atan2(q.nx, q.nz); if (top - g < 1.5) continue; const stone = big ? top : Math.min(top, g + Math.max(5, (top - g) * .45)); m.in(q.x - ox, 0, q.z - oz, yaw, () => { m.box(0, g - 6 - oy, 0, big ? 9 : 4.4, stone - g + 6, big ? 30 : 22, { color: STONE }); m.block3(0, stone - oy, 0, big ? 10 : 5.2, .8, big ? 31 : 23, '#b3aea2'); }); if (stone < top) for (const e of [-7.5, 7.5]) { bar(pt(s, e * 1.25, stone), pt(s, e, top + 1), .6); bar(pt(s, e * 1.25, stone), pt(s, -e, top + 1), .22); } kit.solids.cylinder(q.x, q.z, big ? 8 : 5, g - 5, stone); }
    for (let s = 40; s < L; s += 46) for (const e of [-8.9, 8.9]) { const y = lerp(DECK, s), a = pt(s, e, y), b = pt(s, e, y + 8), c = pt(s, e * .72, y + 8.4); m.bar(a, b, .09, '#8b9490', 'metal', 4); m.bar(b, c, .06, '#8b9490', 'metal', 4); }
    m.finish();
}
export default [{ name: 'Pont Jacques-Cartier', at: gps(1028, -1941), heading: 0, y: 6, radius: 60, replaces: IDS.map(i => 'w' + i), build }];
