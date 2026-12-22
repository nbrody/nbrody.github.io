/** Mount Royal: the cross, the chalet, the Cartier monument, and Saint Joseph's Oratory on the far slope. */
import { gps, landmark, ngon, rect } from './model.js';

const GRANITE = '#a9a69d', PALE = '#bdbab0', COPPER = '#7a9c8b', BRONZE = '#5c7a6c';

/** Steel cross of 1924, 31.4 m high. */
function cross(m) {
    const S = '#8c9294', leg = (a, b, r = .16) => m.bar(a, b, r, S, 'metal', 4), H = 31.4;
    const mast = (x0, x1, y0, y1) => { const w = 1.15; for (const z of [-w, w]) { leg([x0, y0, z], [x0, y1, z]); leg([x1, y0, z], [x1, y1, z]); } const along = y1 - y0 > x1 - x0, n = Math.round((along ? y1 - y0 : x1 - x0) / 2.3); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, f = i % 2; for (const z of [-w, w]) { if (along) { const p = y0 + (y1 - y0) * a, q = y0 + (y1 - y0) * b; leg([f ? x0 : x1, p, z], [f ? x1 : x0, q, z], .08); leg([x0, q, z], [x1, q, z], .08); } else { const p = x0 + (x1 - x0) * a, q = x0 + (x1 - x0) * b; leg([p, f ? y0 : y1, z], [q, f ? y1 : y0, z], .08); leg([q, y0, z], [q, y1, z], .08); } } } };
    mast(-1.5, 1.5, 0, H); mast(-7.8, -1.5, 19.4, 22.4); mast(1.5, 7.8, 19.4, 22.4); m.block3(0, -1.5, 0, 5, 1.8, 4.4, '#98948a'); m.block(rect(-1.8, -1.5, 1.8, 1.5), -1, 6);
    for (let i = 0; i < 24; i++) for (const s of [-1.5, 1.5]) m.ball(s, 1.5 + i * 1.25, 1.25, .13, '#f3efdf', 'glow');
}

/** Aristide Beaugrand-Champagne, 1932: long stone hall with a broad roof, facing the terrace. */
function chalet(m) {
    const S = '#b3a88f', R = '#6d5f50', c = -3.5; m.prism(rect(-15.6, -22.6, 8.5, 9.2), -2, 9, { color: S, roof: false, solid: true }); m.gable(-15.6, -22.6, 8.5, 9.2, 9, 6, 'x', { color: R, cover: 'shingle', wall: { color: S }, eaves: 1.2 });
    for (const [a, b] of [[-31.7, -15.6], [8.5, 24.8]]) { m.prism(rect(a, -16.6, b, 9), -2, 6.4, { color: S, roof: false, solid: true }); m.hip(a, -16.6, b, 9, 6.4, 5, { color: R, cover: 'shingle', eaves: 1.1 }); for (let i = 0; i < 3; i++) m.window(a + 3 + i * 5, .8, 9.02, 2.5, 4, { arch: 1, lights: 3, rows: 3, trimColor: '#c5bba4' }); }
    for (let i = 0; i < 5; i++) m.window(c - 9 + i * 4.5, .2, 9.25, 2.9, 6.8, { arch: 1, lights: 3, rows: 4, trimColor: '#c5bba4', glass: '#2d3437' }); m.block3(c, -.6, 11.4, 30, .7, 4.4, '#a89f8b'); m.block3(c, -1, 13.8, 31, .7, 1, '#a89f8b');
}
/** Balustrade along the mapped edge of the lookout terrace, with coin telescopes. */
const EDGE = [[-2363.3, 144.6], [-2355.6, 154], [-2352.2, 157], [-2348.1, 159.5], [-2343.4, 161.6], [-2337.9, 163.5], [-2334.2, 163.9], [-2328.4, 163.7], [-2323.3, 162.5], [-2317.3, 160], [-2312.1, 156.5], [-2308, 152.2], [-2304.5, 146.5], [-2302, 140], [-2301.1, 133.6], [-2301.5, 128.1], [-2302.3, 123.5], [-2305, 117.3], [-2308.3, 112.3], [-2311.9, 107.4]];
function belvedere(m) {
    const P = EDGE.map(p => m.local(...p)), base = m.kit.origin.y;
    for (let i = 0; i + 1 < P.length; i++) {
        const [ax, az] = P[i], [bx, bz] = P[i + 1], x = (ax + bx) / 2, z = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az), t = Math.atan2(bz - az, bx - ax);
        // Stand on the terrace side: the ground drops away right behind the wall
        const inX = x - (bz - az) / L * -1.2, inZ = z + (bx - ax) / L * -1.2, y = Math.max(m.ground(inX, inZ), m.ground(2 * x - inX, 2 * z - inZ));
        m.block3(x, y - 3, z, L + .3, 3.4, .5, '#aaa28f', 'matte', -t); m.block3(x, y + .9, z, L + .3, .16, .6, '#bdb5a1', 'matte', -t); m.block3(ax, y - .2, az, .55, 1.35, .55, '#aaa28f', 'matte', -t);
        for (let k = 1, n = Math.round(L / .5); k < n; k++) m.block3(ax + (bx - ax) * k / n, y + .4, az + (bz - az) * k / n, .17, .5, .2, '#b5ad99', 'matte', -t);
        const [wx, wz] = m.world2(x, z); m.kit.solids.box(wx, wz, L + .3, .5, m.rot - t, base + y - 2, base + y + 1.1);
        if (i % 3 === 1) { const tx = x + (inX - x) * .8, tz = z + (inZ - z) * .8; m.cyl(tx, y, tz, .1, .07, 1.25, '#4c5a55', 'metal', 8); m.in(tx, y + 1.42, tz, -t, () => m.block3(0, -.16, 0, .36, .34, .6, '#5d6f68', 'metal')); }
    }
}

/** George-William Hill, 1919: a winged Renown on a tall column among eighteen bronzes. */
function cartier(m) {
    for (let i = 0; i < 5; i++) m.box(0, -1.4, 0, 30 - i * 2.4, 1.6 + i * .4, 20 - i * 2, { color: GRANITE }); m.box(0, 1.4, 0, 12, 1.4, 9, { color: PALE }); m.box(0, 2.8, 0, 7, 5.4, 6, { color: GRANITE }); m.block3(0, 8.1, 0, 7.8, .7, 6.8, PALE);
    m.lathe(0, 8.8, 0, [[2.2, 0], [2.1, .8], [1.55, 1.2], [1.35, 15], [2.1, 16.4], [2.1, 17.2], [1.2, 17.4], [1.2, 18]], GRANITE, 'matte', 20); m.statue(0, 26.8, 0, 4.2, BRONZE, 'metal'); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) m.bar([s * .3, 29.6, -.3], [s * (1.5 + k * .35), 31.6 - k * .75, -.7], .16, BRONZE, 'metal', 4); m.bar([.5, 29.6, .2], [1.1, 31.8, .5], .1, BRONZE, 'metal');
    m.statue(0, 4.2, 4.6, 3.4, BRONZE, 'metal'); m.block3(0, 2.8, 4.6, 2.4, 1.4, 2.4, PALE); for (const [x, z] of [[-5, 3], [5, 3], [-5, -3], [5, -3], [-3.6, 4.4], [3.6, 4.4]]) { m.block3(x, 1.4, z, 1.5, 1.4, 1.5, PALE); m.statue(x, 2.8, z, 2.3, BRONZE, 'metal'); } for (const x of [-13, 13]) for (const z of [-8.4, 8.4]) { m.block3(x, 0, z, 2.6, 1.2, 3.8, PALE); m.in(x, 1.2, z, 0, () => { m.ball(0, .7, 0, 1, BRONZE, 'metal', .6); m.ball(0, 1.2, 1.1, .5, BRONZE, 'metal'); m.block3(0, 0, .8, .9, .4, 1.8, BRONZE, 'metal'); }); }
    m.block(rect(-6, -5, 6, 5), -1, 9);
}

/** Dalbé Viau and Alphonse Venne, 1924; octagonal copper dome by Dom Paul Bellot, 1937-41. Heights are above sea level less 150. */
function oratory(m, kit) {
    const S = GRANITE, base = -13;
    // Basilica: portico, nave, transepts, chevet
    m.prism(rect(-17.5, 14, 17.5, 57), base, 33.5, { style: 'beaux', color: S, floor: 9.5, bay: 6, base: 4, roof: { color: COPPER, cover: 'copper' }, solid: true }); m.prism(rect(-9, 10, 9, 58), 33, 45, { style: 'beaux', color: S, floor: 11, bay: 5, base: 33.5, roof: false }); m.gable(-9, 10, 9, 58, 45, 2.6, 'z', { color: COPPER, cover: 'copper', wall: { color: S } });
    m.prism(rect(-36, -11, 36, 11), base, 41, { style: 'beaux', color: S, floor: 12, bay: 6, base: 4, roof: false, solid: true }); m.gable(-36, -11, 36, 11, 41, 4.5, 'x', { color: COPPER, cover: 'copper', wall: { color: S } }); m.prism(rect(-16, -46, 16, -8), base + 8, 41, { style: 'beaux', color: S, floor: 12, bay: 6, base: 6, roof: { color: COPPER, cover: 'copper' }, solid: true });
    m.prism(rect(-19, 55, 19, 60), base, 35, { color: S, roof: { color: COPPER, cover: 'copper' }, solid: true }); for (let i = 0; i < 6; i++) m.column(-10.5 + i * 4.2, 2.4, 64.5, 1.25, 27, PALE, true); m.box(0, 29.4, 63, 25, 4.2, 7, { color: S }); m.pediment(0, 33.6, 66.6, 26.5, 5.6, 8, S); m.box(0, base, 64, 27, 15.5, 9, { color: S }); for (const x of [-6.3, 0, 6.3]) m.window(x, 3, 60.05, 2.8, 8.4, { arch: 1, lights: 2, glass: '#2c2620', trim: .4, trimColor: PALE }); for (const x of [-15.2, 15.2]) { m.window(x, 8, 60.05, 3, 13, { arch: 1, lights: 2, rows: 5, trim: .4, trimColor: PALE }); }
    // Drum and dome
    m.prism(ngon(8, 23.5, 0, 0, Math.PI / 8), 30, 52, { color: S, roof: { color: COPPER, cover: 'copper' } }); m.prism(ngon(16, 18.6, 0, 0, Math.PI / 16), 51, 63, { color: S }); for (let i = 0; i < 16; i++) m.in(0, 0, 0, i / 16 * 2 * Math.PI, () => { m.window(0, 53, 18.3, 3, 8, { arch: 1, lights: 2, rows: 4, trim: .4, trimColor: PALE }); }); for (let i = 0; i < 16; i++) m.in(0, 0, 0, (i + .5) / 16 * 2 * Math.PI, () => m.block3(0, 51, 18.6, 1.6, 12, 1.4, PALE));
    m.lathe(0, 62.6, 0, [[20.2, 0], [20.2, 1.3], [19.2, 1.6], [19, 2.4]], PALE, 'matte', 48); const prof = Array.from({ length: 15 }, (_, i) => { const t = i / 14 * Math.PI / 2; return [18.9 * Math.pow(Math.cos(t), .92) + .001, 64.5 + 25.5 * Math.sin(t)]; }); m.lathe(0, 0, 0, prof, COPPER, 'metal', 64); for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * 2 * Math.PI; for (let k = 0; k < 13; k++) { const q = ([r, y]) => [Math.cos(a) * (r + .12), y + .1, Math.sin(a) * (r + .12)]; m.bar(q(prof[k]), q(prof[k + 1]), .34, '#8db0a0', 'metal', 4); } }
    m.lathe(0, 89, 0, [[4.4, 0], [4.4, 1], [3.1, 1.3], [3.1, 6.6], [3.8, 7], [3.4, 8.4], [2, 11], [.6, 12.6], [.4, 14]], COPPER, 'metal', 16); for (let i = 0; i < 8; i++) m.in(0, 0, 0, i / 8 * 2 * Math.PI, () => m.window(0, 91, 3.02, 1.2, 4.2, { arch: 1, trim: .12, trimColor: '#9dbcae' })); m.bar([0, 102, 0], [0, 108.5, 0], .2, '#c0a04a', 'metal'); m.block3(0, 106, 0, 3, .35, .35, '#c0a04a', 'metal');
    // Terrace over the crypt church, with its arcade, and the long stair
    m.prism(rect(-33, 60, 33, 112), base - 4, .6, { style: 'stoneArch', color: S, floor: 12, bay: 6.6, base: base + .5, roof: { color: '#aaa598', cover: 'membrane' } }); m.block(rect(-33, 60, 33, 112), base - 6, .6, true); m.block3(0, .4, 112, 66.6, 1.1, .7, PALE); for (const x of [-33, 33]) m.block3(x, .4, 86, .7, 1.1, 52, PALE);
    for (let k = 0; k < 2; k++) for (const s of [-1, 1]) m.block3(s * 13, base - 2, 113.4, 1.2, 13, 2.4, PALE); m.window(0, base + .4, 112.1, 4.4, 7.4, { arch: 1, lights: 2, glass: '#2c2620', trim: .5, trimColor: PALE });
    const lo = z => m.ground(0, z), top = 116, end = 206, yT = base + .2, n = 84, yE = lo(end); for (let i = 0; i < n; i++) { const t = (i + .5) / n, z = top + (end - top) * t, y = yT + (yE - yT) * t; for (const x of [-5.4, 5.4]) m.block3(x, y - 1.6, z, 7.6, 1.7, (end - top) / n + .02, i % 14 === 0 ? '#8f8b80' : '#b4b0a5'); m.block3(0, y - 1.6, z, 3, 1.75, (end - top) / n + .02, '#80684c'); } for (const x of [-9.6, 9.6]) { m.bar([x, yT + 1, top], [x, yE + 1, end], .08, '#6d7472', 'metal'); m.block3(x, yT - 1.4, top, .5, 2.6, .6, PALE); }
    const A = m.world2(0, top - 4), B = m.world2(0, end); kit.decks.strip(new Float32Array([A[0], A[1], B[0], B[1]]), new Float32Array([kit.origin.y + yT + .1, kit.origin.y + yE + .1]), 18);
}
export default [
    landmark('Croix du mont Royal', gps(-2398, -458), 236, ['m308'], cross, { radius: 30, description: 'In 1643 Paul de Chomedey de Maisonneuve carried a wooden cross up the mountain to give thanks that a flood had spared the settlement. This steel cross, 31 meters high, was put up in 1924 and is lit every night.' }),
    landmark('Chalet du Mont-Royal', gps(-2360, 90), 323.5, ['w46867134'], chalet, { y: 197.4, radius: 26, description: 'The chalet was built in 1932 as a public works project in the Depression. Seventeen paintings of Montréal’s early history hang under its roof beams, and carved squirrels sit at the ends of the trusses.' }),
    landmark('Belvédère Kondiaronk', gps(-2331, 148), 323.5, [], belvedere, { radius: 24, description: 'The lookout is named after Kondiaronk, the Wendat leader who helped bring about the Great Peace of Montréal in 1701. City rules keep new towers lower than the top of the mountain, 233 meters above the sea.' }),
    landmark('Monument à sir George-Étienne Cartier', gps(-2173, -1153), 236, [], cartier, { y: 78, radius: 34, description: 'The monument to one of the Fathers of Confederation was unveiled in 1919. On warm Sundays drummers and dancers fill the lawn around it for the Tam-Tams, which began in 1978.' }),
    landmark('Oratoire Saint-Joseph', gps(-4634, 1426), 124.5, ['w132499529', 'w132499526', 'w132499516'], oratory, { y: 150, radius: 125, description: 'Brother André, the doorkeeper of the school across the road, started with a small wooden chapel in 1904. The basilica that grew from it was finished in 1967, and its copper dome is among the largest church domes in the world. Pilgrims climb the 99 wooden steps on their knees.' })
];
