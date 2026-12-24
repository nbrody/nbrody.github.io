/** East Cliff from Twin Lakes to the Hook: railings along the parkway, stairs down to the breaks, surfers, and the radio masts in Corcoran Lagoon. */
import { decodeLine } from '../../../city/data.js';
import { Batch, lerp } from '../kit.js';
import { crowd } from '../crowd.js';
import { cliffRails, surfers } from './coast.js';

/** Jack O'Neill's house, alone on the sea side of East Cliff Drive. */
export const LOOKS = { w224176637: { style: 'cottage', color: '#6f9079', roof: 'hip', slope: .3, chimney: true, chimneyColor: '#8d877c' } };
/** Mapped stairways, by map id: 12th Avenue, Black's Beach, Sunny Cove side, Rockview, 35th, 38th, the Hook, Hooper Beach, Wharf Road, Depot Hill. */
const STAIRS = new Set([672573597, 1217018662, 347994062, 224176642, 678302860, 34577586, 146634684, 35343902, 668142583, 668142584, 31489861]);

function flight(b, kit, q, w = 1.7) {
    const { field, decks } = kit, P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i], q[i + 1]]); const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = S.at(-1), a = field.at(...P[0]) + .08, c = Math.max(.9, field.at(...P.at(-1))) + .08, y = s => lerp(a, c, s / L), hs = P.map((_, i) => y(S[i])); if (Math.abs(a - c) < .6) return;
    for (let i = 0; i + 1 < P.length; i++) { const l = S[i + 1] - S[i]; if (l < .3) continue; const dx = (P[i + 1][0] - P[i][0]) / l, dz = (P[i + 1][1] - P[i][1]) / l, r = Math.atan2(-dz, dx), n = Math.max(2, Math.ceil(Math.max(l / .55, Math.abs(hs[i] - hs[i + 1]) / .19))); for (let k = 0; k < n; k++) { const t = (k + .5) / n; b.at(P[i][0] + dx * l * t, lerp(hs[i], hs[i + 1], t), P[i][1] + dz * l * t, r, g => g.box(0, -.5, 0, l / n + .05, .5, w, k % 2 ? '#aca597' : '#b6af9f')); } for (const s of [-1, 1]) b.rail([0, 1].map(t => [P[i][0] + dx * l * t - dz * s * w / 2, lerp(hs[i], hs[i + 1], t), P[i][1] + dz * l * t + dx * s * w / 2]), 1, '#8c8f8c', { post: 2, bars: 2, r: .06 }); b.box(P[i][0], hs[i] - .5, P[i][1], w, .5, w, '#b1aa9b', r); }
    decks.strip(new Float32Array(q), hs, w); for (let i = 1; i + 1 < P.length; i++) { const g = field.at(...P[i]); if (hs[i] - g > .8) b.box(P[i][0], g - .5, P[i][1], .3, hs[i] - g, .3, '#9a9385'); }
}

export function buildEastCliff(kit, M, signs) {
    const { world, field } = kit, b = new Batch(); cliffRails(b, kit, (r, q) => (r.n === 'East Cliff Drive Parkway' || r.i === 224176641 || r.i === 971472537) && q[0] > 5150); for (const r of world.doc.roads) if (STAIRS.has(r.i)) flight(b, kit, decodeLine(r.p));
    // KSCO's masts stand in the lagoon, held by guy wires.
    for (const [x, z, h] of [[4299, 1388, 52], [4373, 1339, 52]]) { const y = Math.max(2.6, field.at(x, z)); b.box(x, y - 1.5, z, 2.4, 2.4, 2.4, '#a9a498'); for (let k = 0; k < 8; k++) { const c = k % 2 ? '#e9e6dd' : '#c2452f', y0 = y + .9 + k * h / 8, y1 = y0 + h / 8; for (let i = 0; i < 3; i++) { const a = i * 2.094, e = a + 2.094, p = (t, Y) => [x + Math.cos(t) * .32, Y, z + Math.sin(t) * .32]; b.beam(p(a, y0), p(a, y1), .07, .07, c); for (let j = 0; j < 4; j++) b.beam(p(a, lerp(y0, y1, j / 4)), p(e, lerp(y0, y1, (j + 1) / 4)), .035, .035, c); } } for (let i = 0; i < 3; i++) for (const t of [.45, .92]) { const a = i * 2.094 + .5; b.beam([x, y + h * t, z], [x + Math.cos(a) * h * .5, 2.8, z + Math.sin(a) * h * .5], .03, .03, '#6d7371'); } }
    kit.group.add(b.mesh(M.matte));
    const wait = [[5300, 2078], [5308, 2086], [5292, 2090], [5316, 2070], [5325, 2095], [5340, 2062], [5485, 1905], [5494, 1898], [5476, 1915], [5505, 1910], [5520, 1890], [5640, 1822], [5650, 1812], [5632, 1830], [5905, 1655], [5914, 1648], [5922, 1660], [5930, 1644], [5897, 1664], [5940, 1655], [5918, 1672], [7035, 372], [7046, 368], [7027, 380], [4190, 1790], [4200, 1784], [4182, 1800]], rides = [[[5320, 2075], [5395, 1985]], [[5500, 1900], [5575, 1818]], [[5648, 1815], [5720, 1735]], [[5925, 1652], [5960, 1575]], [[7040, 375], [7075, 335]], [[5310, 2085], [5380, 1998]]];
    const s = surfers(kit, M, { wait, rides, center: [5700, 1700], range: 2100 }), p = crowd(kit, M, [[5872.6, 1536, 130, 'lean'], [5874, 1532, 120, 'lean'], [5868, 1541, 150, 'stand'], [5845, 1574, 150, 'stand'], [5846.4, 1575, 330, 'stand'], [5630, 1705, 160, 'lean'], [5562, 1731, 170, 'stand'], [5500, 1773, 150, 'sit'], [5410, 1862, 140, 'stand'], [5411.4, 1861, 300, 'stand'], [5318, 1955, 130, 'stand'], [5262, 2034, 150, 'lean'], [5250, 2040, 160, 'stand']]);
    return { update(dt, t, eye) { s(dt, t, eye); p(dt, t, eye); } };
}
