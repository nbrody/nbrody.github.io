/** Capitola Wharf as it reopened in 2024 after the storm of January 2023: 855 feet long, the trestle widened to 36 feet. */
import { decodeLine, pointInRing, ringArea } from '../../../city/data.js';
import { Batch, along, lerp } from '../kit.js';
import { crowd } from '../crowd.js';
import { planks } from './wharf.js';

export const DECK = 6.35, IDS = ['w29545612', 'w1127841267'];
/** Mapped outline (surveyed before the rebuild), with the narrow part widened toward the east. */
const WESTSIDE = [[6857.3, 305.9], [6858.3, 311.6], [6854.6, 312.4], [6857, 333.1], [6861, 332.3], [6870.2, 373.8], [6872.4, 386], [6875.7, 399], [6889.3, 471.1], [6886.2, 471.8], [6885.4, 475.6], [6887, 484], [6883.9, 492.4], [6897.7, 560.9]], EASTSIDE = [[6908.4, 566.2], [6916.8, 554.8], [6903.6, 488.6], [6900.4, 481.7], [6886.4, 397.9], [6883.6, 386], [6881.2, 372.5], [6870.6, 321.3], [6865.4, 304.8]];
export const OUTLINE = [...WESTSIDE, ...EASTSIDE];
const MID = [[6861.4, 305], [6865, 327], [6875.7, 373], [6878, 386], [6881, 398.5], [6893.5, 471], [6894.5, 490], [6906, 556]], W = ['#8d7c66', '#97866f', '#827260', '#a08e77'];

/** Nothing may be painted on the sea bed below the deck. Called from prepare(). */
export function prepareCapitolaWharf(world, doc) { const ring = OUTLINE.flat(), inside = r => { const p = decodeLine(r.p), m = (p.length >> 2) * 2; return pointInRing(ring, p[m], p[m + 1]) && p[m + 1] > 312; }; doc.roads = doc.roads.filter(r => !(Math.abs(decodeLine(r.p)[0] - 6880) < 60 && r.i !== 0 && inside(r))); }

export function buildCapitolaWharf(kit, M, signs) {
    const { field, solids, decks, group } = kit, b = new Batch(), ring = OUTLINE.flat(), n = OUTLINE.length, s = ringArea(ring) < 0 ? -1 : 1; decks.area(new Float32Array(ring), DECK); b.slab(ring, DECK, '#8a7965');
    for (let i = 0; i < n; i++) { const a = OUTLINE[s > 0 ? i : (i + 1) % n], c = OUTLINE[s > 0 ? (i + 1) % n : i]; b.face([[a[0], DECK - .75, a[1]], [c[0], DECK - .75, c[1]], [c[0], DECK, c[1]], [a[0], DECK, a[1]]].reverse(), '#6b5a48').face([[a[0], DECK - .75, a[1]], [c[0], DECK - .75, c[1]], [c[0], DECK, c[1]], [a[0], DECK, a[1]]], '#6b5a48'); }
    planks(b, MID.slice(1), 9.6, DECK);
    // Piles in rows across the deck, each row under a cap beam.
    let k = 0; for (const p of along(MID, 4.9)) { const sx = -p.dz, sz = p.dx, hit = []; for (let o = -14; o <= 14; o += .5) if (pointInRing(ring, p.x + sx * o, p.z + sz * o)) hit.push(o); if (!hit.length || p.z < 310) continue; const lo = hit[0] + .5, hi = hit.at(-1) - .5, m = Math.max(2, Math.round((hi - lo) / 3)); b.beam([p.x + sx * lo, DECK - .95, p.z + sz * lo], [p.x + sx * hi, DECK - .95, p.z + sz * hi], .36, .4, '#5e4f40'); for (let i = 0; i <= m; i++) { const o = lerp(lo, hi, i / m), x = p.x + sx * o, z = p.z + sz * o, g = Math.max(-7, field.at(x, z)) - .6; b.cyl(x, g, z, .19, .17, DECK - 1 - g, k % 3 ? '#59493a' : '#4d4236', 7, false).cyl(x, g, z, .215, .215, Math.max(.1, 1.1 - g), '#3e4236', 7, false); } k++; }
    // Railings all round except at the shore, lamps, benches and the boat hoist near the end.
    const edge = side => { const P = along(side, 2.4).filter(p => p.z > 310).map(p => { const i = p.x < lerp(6861, 6900, (p.z - 310) / 250) ? 1 : -1; return [p.x + .18 * i, DECK, p.z]; }); b.rail(P, 1.08, '#93826b', { post: 2.4, bars: 4, r: .075 }); for (let i = 0; i + 1 < P.length; i++) { solids.segment(P[i][0], P[i][2], P[i + 1][0], P[i + 1][2], DECK - .5, DECK + 1.2); b.beam([P[i][0], DECK + 1.1, P[i][2]], [P[i + 1][0], DECK + 1.1, P[i + 1][2]], .17, .05, '#a6957d'); } }; edge(WESTSIDE); edge([WESTSIDE.at(-1), ...EASTSIDE.slice(0, 2)]); edge(EASTSIDE.slice(1));
    for (const p of along(MID.slice(1), 21)) { const x = p.x - p.dz * 4.2, z = p.z + p.dx * 4.2; b.cyl(x, DECK, z, .09, .06, 4.1, '#39443f', 8).sphere(x, DECK + 4.25, z, .22, '#fbf4dc', 8); const X = p.x + p.dz * 3.9 + p.dx * 7, Z = p.z - p.dx * 3.9 + p.dz * 7; if (Z < 552) b.at(X, DECK, Z, Math.atan2(-p.dz, -p.dx) * -1 + Math.PI / 2, q => { q.box(0, .42, 0, .45, .07, 1.9, W[1]).box(.24, .55, 0, .07, .42, 1.9, W[3]); for (const o of [-.75, .75]) q.box(0, 0, o, .42, .42, .09, '#4a4f4c'); }); }
    b.at(6911, DECK, 556, -.6, q => { q.box(0, 0, 0, 1.2, .3, 1.2, '#7c8483').cyl(0, .3, 0, .2, .17, 4, '#8d9695', 10).beam([0, 4.1, 0], [4.2, 5, 0], .22, .28, '#8d9695').beam([0, 2.4, 0], [2.4, 4.5, 0], .12, .14, '#8d9695').beam([4.1, 4.9, 0], [4.1, 2.2, 0], .03, .03, '#33383a'); });
    b.at(6901, DECK, 532, -.2, q => { q.box(0, 0, 0, 1.5, .8, 1, '#b9b4a6').box(0, .8, 0, 1.7, .08, 1.2, '#8d9695'); });              // fish cleaning table
    signs.board('CAPITOLA WHARF', 6861.6, DECK + 3.35, 313.5, 5.2, .8, Math.PI - .16, { bg: '#2f5a66', fg: '#f7ecd0', px: 90, double: true }); b.at(6861.6, DECK, 313.5, -.16, q => { for (const o of [-2.9, 2.9]) q.box(o, -.2, 0, .3, 4.1, .3, W[2]); q.box(0, 3.8, 0, 6.4, .22, .26, W[1]).box(0, 2.78, 0, 5.9, .14, .2, W[1]); });
    group.add(b.mesh(M.matte)); const p = crowd(kit, M, [[6893.5, 440, 75, 'lean', DECK], [6885.4, 470, 270, 'lean', DECK], [6903, 520, 80, 'lean', DECK], [6889, 505, 262, 'lean', DECK], [6890.8, 520, 262, 'lean', DECK], [6908, 545, 60, 'stand', DECK], [6903, 548, 170, 'stand', DECK], [6904.4, 549, 200, 'stand', DECK], [6880, 392, 350, 'stand', DECK], [6881, 391, 20, 'stand', DECK], [6893, 478, 10, 'stand', DECK]]); return { update: (dt, t, eye) => p(dt, t, eye) };
}
