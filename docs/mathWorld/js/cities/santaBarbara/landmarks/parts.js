/** Spanish Colonial building parts shared by several downtown landmarks. */
import { STUCCO, DARKWOOD, IRON } from '../kit.js';

export const WHITE = '#ece6d9', ROOF = '#b0603f';

/** Band of clay tile rising inward around a flat roof: outer rectangle, eave height, rise and depth. */
export function tileRim(m, x0, x1, z0, z1, y, { rise = 1.7, inset = 4, o = .6, color = ROOF, cap = '#c9c4b8' } = {}) {
    const a = [[x0 - o, z1 + o], [x1 + o, z1 + o], [x1 + o, z0 - o], [x0 - o, z0 - o]], b = [[x0 + inset, z1 - inset], [x1 - inset, z1 - inset], [x1 - inset, z0 + inset], [x0 + inset, z0 + inset]], e = y - o * rise / inset, h = y + rise;
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.slope([[a[i][0], e, a[i][1]], [a[j][0], e, a[j][1]], [b[j][0], h, b[j][1]], [b[i][0], h, b[i][1]]], color); m.quad([a[i][0], e - .2, a[i][1]], [a[j][0], e - .2, a[j][1]], [a[j][0], e, a[j][1]], [a[i][0], e, a[i][1]], DARKWOOD); }
    m.top(b, h - .3, cap); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.quad([b[j][0], h - .5, b[j][1]], [b[i][0], h - .5, b[i][1]], [b[i][0], h, b[i][1]], [b[j][0], h, b[j][1]], STUCCO); }
}
/** Lean-to of tile: eave along z = z1 at height y, meeting the wall at z0. */
export function shed(m, x0, x1, z0, z1, y, rise, color = ROOF) { m.slope([[x0, y, z1], [x1, y, z1], [x1, y + rise, z0], [x0, y + rise, z0]], color); m.quad([x0, y - .2, z1], [x1, y - .2, z1], [x1, y, z1], [x0, y, z1], DARKWOOD); for (const x of [x0, x1]) m.quad([x, y - .2, z1], [x, y, z1], [x, y + rise, z0], [x, y + rise - .2, z0], DARKWOOD); }
/** Evenly spaced arches for wall(): n openings of width w across a wall of length L. */
export const arches = (L, n, w, h, more = {}) => Array.from({ length: n }, (_, i) => ({ x: L * (i + .5) / n, w, h, y0: 0, arch: 1, ...more }));
/** Wooden or iron balcony hung on a front wall. */
export function balcony(m, x, y, z, w, { d = 1.1, wood = true, roof = false } = {}) {
    const c = wood ? DARKWOOD : IRON; m.box(x, y, z + d / 2, w, .14, d, c); for (let i = 0; i <= Math.round(w / 1.4); i++) m.box(x - w / 2 + .1 + i * (w - .2) / Math.round(w / 1.4), y - .34, z + d * .45, .14, .34, d * .9, c); m.railing([[x - w / 2, y + .1, z], [x - w / 2, y + .1, z + d], [x + w / 2, y + .1, z + d], [x + w / 2, y + .1, z]], .95, c);
    if (roof) { for (const s of [-1, 0, 1]) m.box(x + s * (w / 2 - .1), y, z + d - .08, .12, 2.5, .12, c); shed(m, x - w / 2 - .2, x + w / 2 + .2, z, z + d + .3, y + 2.5, .55); }
}
/** Espadaña: a wall pierced for bells. */
export function bellWall(m, x, y, z, w, h, t, bells, color = WHITE) { m.wall(x - w / 2, y, z, w, h, t, bells.map(b => ({ x: w / 2 + b[0], y0: b[1], w: b[2], h: b[3], arch: 1, fill: null })), color); for (const b of bells) m.lathe(x + b[0], y + b[1] + b[3] * .35, z - t / 2, [[b[2] * .3, 0], [b[2] * .24, .2 * b[2]], [b[2] * .18, .5 * b[2]], [.03, .6 * b[2]]], '#6d6a4d', { n: 10, bucket: 'gloss' }); }
