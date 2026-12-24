/** The Felton Covered Bridge of 1892: a redwood truss boxed in tall board walls. v runs along the deck, west to east. */
import { Batch, lerp, shade } from '../../santaCruz/kit.js';
import { Site, clearTrees, planks, random } from '../../santaCruz/bandstand.js';

export const REPLACES = ['w865248966', 'w39933865'];
const L = 50.4, Y = 79.95; export const site = new Site(160.9, 32.3, Math.atan2(.898, -.44), Y);
export const prepareBridge = world => { site.level(world, [[-3.4, -9, 3.4, -.1]], Y - .04); site.level(world, [[-3.4, L + .1, 3.4, L + 9]], Y - .04); };
export const plantBridge = T => clearTrees(T, site, [[-6.5, -9, 6.5, L + 9]]);

export function buildBridge(kit, M, signs) {
    const b = new Batch(), r = random(1892), W = 3, EAVE = 5.1, RIDGE = 7.5, RED = ['#7d5a44', '#6f5040', '#8a664c', '#765848'], { solids } = kit;
    site.frame([b], () => {
        planks(b, -W, 0, W, L, 0, ['#7a6450', '#6d5846', '#857060'], r, .24, 5); b.box(0, -.75, L / 2, 6.2, .7, L, '#4d3d31'); for (const u of [-2.6, 0, 2.6]) b.box(u, -1.2, L / 2, .4, .5, L, '#5b4838');
        // Board walls with a long opening for light under the eaves, trusses inside.
        for (const s of [-1, 1]) { const n = Math.round(L / .3); for (let i = 0; i < n; i++) b.box(s * W, -.9, (i + .5) * L / n, .05, EAVE - .1, L / n - .012, shade(RED[r() * 4 | 0], .82 + r() * .36)); b.box(s * W, EAVE - .15, L / 2, .22, .25, L, '#5b4030'); for (let v = 0; v < L - 1; v += L / 14) { const e = v + L / 14, x = s * (W - .2); b.beam([x, .15, v], [x, EAVE - .15, e], .16, .2, '#5f4635').beam([x, .15, e], [x, EAVE - .15, v], .12, .16, '#6b5140').box(x, 0, v + .1, .18, EAVE, .18, '#54402f'); } }
        for (let v = 0; v <= L; v += L / 14) { b.beam([-W, EAVE - .3, v], [W, EAVE - .3, v], .16, .22, '#54402f'); for (const s of [-1, 1]) b.beam([s * W, EAVE, v], [0, RIDGE - .12, v], .1, .16, '#5f4635').beam([s * W, EAVE - 1.2, v], [s * (W - 1.2), EAVE - .3, v], .1, .12, '#5f4635'); }
        for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (let j = 0; j < 42; j++) { const a = i / 9, c = (i + 1) / 9, X = t => s * (W + .75) * (1 - t), H = t => lerp(EAVE - .55, RIDGE, t) + (t === a ? .035 : 0), v = -.9 + j * (L + 1.8) / 42, e = v + (L + 1.8) / 42 - .01, F = [[X(a), H(a), v], [X(a), H(a), e], [X(c), H(c), e], [X(c), H(c), v]]; b.face(s > 0 ? F.reverse() : F, shade('#6d6257', .8 + r() * .36)); }
        for (const s of [-1, 1]) { const F = [[s * (W + .7), EAVE - .62, -.85], [s * (W + .7), EAVE - .62, L + .85], [0, RIDGE - .05, L + .85], [0, RIDGE - .05, -.85]]; b.face(s > 0 ? F.reverse() : F, '#4a3b30'); }
        // Portals: boards above a tall opening.
        for (const [v, k] of [[-.05, -1], [L + .05, 1]]) { for (let i = 0; i < 22; i++) { const a = lerp(-W - .4, W + .4, i / 22), e = lerp(-W - .4, W + .4, (i + 1) / 22), m = Math.abs((a + e) / 2), top = u => RIDGE - .1 - (RIDGE - EAVE + .5) * Math.abs(u) / (W + .75), y = m > 2.55 ? -.4 : 4.15 - .5 * Math.max(0, m - 1.7); const F = [[a, y, v], [e - .01, y, v], [e - .01, top(e), v], [a, top(a), v]]; b.face(k < 0 ? F.reverse() : F, shade(RED[i % 4], .85 + r() * .3)); } for (const s of [-1, 1]) b.beam([0, RIDGE + .02, v + k * .85], [s * (W + .8), EAVE - .57, v + k * .85], .06, .24, '#8a7a68'); }
        // Abutments and the timber bents standing in the river bed.
        for (const v of [1.2, L - 1.2]) b.box(0, -3.4, v, 6.4, 2.7, 2.2, '#8d877a'); for (const v of [13, L - 11]) { for (const u of [-2.4, 0, 2.4]) b.beam([u * 1.35, -7.5, v], [u, -1.1, v], .36, .36, '#5b4838'); b.box(0, -1.35, v, 6, .34, .4, '#5b4838').beam([-3, -6, v], [2.6, -1.4, v], .12, .24, '#5b4838').beam([3, -6, v], [-2.6, -1.4, v], .12, .24, '#5b4838'); }
        for (const [v0, v1] of [[-9, 0], [L, L + 9]]) for (const s of [-1, 1]) { for (let v = v0 + .3; v < v1; v += 2.1) b.box(s * 3.2, -.3, v, .14, 1.35, .14, '#7a6450'); for (const y of [.5, .95]) b.box(s * 3.2, y, (v0 + v1) / 2, .07, .14, 9, '#857060'); }
    });
    site.signs(signs)('FELTON COVERED BRIDGE\n1892', 0, -.1, 5.15, 2.9, .62, Math.PI, { bg: '#4a3528', fg: '#efe0bd', px: 110 }); site.signs(signs)('FELTON COVERED BRIDGE\n1892', 0, L + .1, 5.15, 2.9, .62, 0, { bg: '#4a3528', fg: '#efe0bd', px: 110 });
    kit.group.add(b.mesh(M.matte)); solids.box(...site.at(0, L / 2), 6, L + .6, site.rot, Y - 1.6, Y); for (const s of [-1, 1]) solids.segment(...site.at(s * W, -9), ...site.at(s * W, L + 9), Y - 1.5, Y + 3);
}
