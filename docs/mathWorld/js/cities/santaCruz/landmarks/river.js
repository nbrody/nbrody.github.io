/** The 1905 railroad bridge over the mouth of the San Lorenzo River: a plate girder and two through Warren trusses. */
import { Batch, lerp } from '../kit.js';

const A = [1551.2, 939.3], B = [1635.3, 887.7], L = 98.7, ROT = .55, Y = 8.2, RUST = '#6b4a3c', DARK = '#54392f', CONC = '#aaa495';

function truss(b, x0, x1) {
    const n = 6, w = (x1 - x0) / n, H = 7.6, W = 2.75, T = (x, y, s) => [x, y, s * W]; for (const s of [-1, 1]) {
        b.beam(T(x0, .1, s), T(x1, .1, s), .42, .5, RUST).beam(T(x0 + w, H, s), T(x1 - w, H, s), .42, .5, RUST).beam(T(x0, .1, s), T(x0 + w, H, s), .42, .48, RUST).beam(T(x1, .1, s), T(x1 - w, H, s), .42, .48, RUST); for (let i = 1; i < n; i++) { const x = x0 + i * w; b.beam(T(x, .1, s), T(x, H, s), .26, .3, RUST); if (i < n - 1) b.beam(T(x, i % 2 ? H : .1, s), T(x + w, i % 2 ? .1 : H, s), .32, .34, RUST); b.box(x, -.15, s * W, .9, .6, .5, DARK).box(x, H - .35, s * W, .8, .6, .5, DARK); }
    }
    for (let i = 1; i < n; i++) { const x = x0 + i * w; b.beam([x, H, -W], [x, H, W], .24, .3, RUST).beam([x, H - 1.1, -W], [x, H - 1.1, W], .12, .14, RUST); for (const s of [-1, 1]) b.beam([x, H - .1, s * W], [x, H - 1.1, s * 1.2], .1, .12, RUST); if (i < n - 1) b.beam([x, H, -W], [x + w, H, W], .1, .12, RUST).beam([x, H, W], [x + w, H, -W], .1, .12, RUST); } for (let i = 0; i <= n; i++) b.box(x0 + i * w, -.75, 0, .4, .6, 2 * W, DARK); for (const s of [-1, 1]) b.beam([x0, -.45, s * .9], [x1, -.45, s * .9], .3, .55, DARK);
}

export function buildRiver(kit, M) {
    const b = new Batch(), g = (t) => kit.field.at(lerp(A[0], B[0], t), lerp(A[1], B[1], t)); b.at((A[0] + B[0]) / 2, Y, (A[1] + B[1]) / 2, ROT, q => {
        const x = m => m - L / 2, a = 24, m = 60.6, e = 97.4; truss(q, x(a), x(m) - .3); truss(q, x(m) + .3, x(e)); for (const s of [-1, 1]) { q.box((x(2) + x(a)) / 2, -1.5, s * 1.3, a - 2.4, 1.7, .16, RUST); for (let i = 0; i < 12; i++) q.box(x(3 + i * 1.85), -1.5, s * 1.42, .1, 1.7, .16, DARK); }
        for (let i = 0; i < 170; i++) q.box(x(.6 + i * .578), -.08, 0, .23, .2, 2.7, i % 5 ? '#5d5146' : '#6d6154'); for (const s of [-.72, .72]) q.beam([x(-8), .22, s], [x(L + 8), .22, s], .07, .16, '#8a6f5e');
        for (const [d, w] of [[2, 6], [a, 7], [m, 7.6], [e, 6.5]]) { const y = g(d / L) - Y - 1.5; q.box(x(d), y, 0, 2.2, -1.7 - y, w, CONC).box(x(d), -1.75, 0, 2.7, .5, w + .7, '#b9b3a4'); if (d === m || d === a) q.box(x(d), y, 0, 3.4, -Y + .9 - y, w + 1.6, '#8f8a7c'); }
    }); kit.group.add(b.mesh(M.matte));
}
