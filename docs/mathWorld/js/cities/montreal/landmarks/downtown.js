/** Downtown stone: Mary Queen of the World, Windsor Station, Christ Church, Sun Life's colonnades and a cap for Place Ville Marie. */
import { gps, landmark, ngon, rect } from './model.js';

const COPPER = '#7f9c8d', LIME = '#aba79c', PALE = '#c2beb3', SLATE = '#4a4d52';

/** A half-scale Saint Peter's, Victor Bourgeau and Joseph Michaud, 1875-94. Heights are above the frame's base at 37 m. */
function cathedral(m) {
    const roof = (x0, z0, x1, z1, y, rise, axis) => m.gable(x0, z0, x1, z1, y, rise, axis, { color: COPPER, cover: 'copper', wall: { color: LIME }, eaves: .4 });
    // Nave and aisles, transept, choir
    m.prism(rect(-13, -66, 17, 44), -4, 17, { style: 'beaux', color: LIME, floor: 14, bay: 6, base: 2, roof: false, solid: true }); roof(-13, -66, 17, 44, 17, 8.5, 'z');
    m.prism(rect(-22, -40, 27, 41), -4, 10.5, { style: 'beaux', color: LIME, floor: 9, bay: 5, base: 1, roof: { color: COPPER, cover: 'copper' }, solid: true });
    m.prism(rect(-31, -23, 37, -7), -4, 17, { style: 'beaux', color: LIME, floor: 14, bay: 5.4, base: 2, roof: false, solid: true }); roof(-31, -23, 37, -7, 17, 7, 'x'); m.block3(2, 16.4, -11, 31, .8, 111, PALE);
    // Façade: attached giant columns, attic, thirteen patron saints
    const f = 50.8, x0 = -23.5, x1 = 30.8, c = 3.6; m.prism(rect(x0, 41, x1, f), -4, 19.5, { style: 'beaux', color: LIME, floor: 8.6, bay: 5.4, base: 1, roof: { color: COPPER, cover: 'copper' }, solid: true }); m.block3(c, 15.6, 46, x1 - x0 + 1.6, 1.4, 11.4, PALE); m.block3(c, 19.2, 46, x1 - x0 + 1.4, .7, 11.2, PALE);
    m.box(c, -2, f + 1.4, 17, 17.4, 2.6, { color: LIME }); for (const x of [-21, -14.5, -7.4, -3.4, 3.4, 7.4, 14.5, 21]) m.column(c + x, 1.2, f + (Math.abs(x) < 9 ? 3.2 : .6), .88, 14.3, PALE, true); m.block3(c, 15.5, f + 2.2, 18.6, 1.6, 4.4, PALE); m.pediment(c, 17.1, f + 4.2, 18.6, 3.8, 5, LIME);
    for (let i = 0; i < 13; i++) m.statue(c - 24 + i * 4, i > 3 && i < 9 ? 20.6 : 19.9, f - .4, 3.6, '#7c9a8b', 'metal'); for (const [x, w, h] of [[0, 3.2, 7], [-10.8, 2.4, 5.4], [10.8, 2.4, 5.4]]) m.window(c + x, 1.2, x ? f + .05 : f + 2.72, w, h, { arch: 1, lights: 2, glass: '#33261d', trim: .3, trimColor: PALE });
    for (let i = 0; i < 6; i++) m.box(c, -3, f + 3.6 + i * .5, 40 - i * .3, 4.2 - i * .24, .55, { color: PALE });
    // Dome on a drum of paired columns, lantern and cross
    const [dx, dz] = m.local(-863.5, 612.5); m.prism(ngon(8, 16, dx, dz, Math.PI / 8), 14, 26, { color: LIME, roof: { color: COPPER, cover: 'copper' } }); m.prism(ngon(24, 11.6, dx, dz), 25, 37.5, { color: LIME }); for (let i = 0; i < 16; i++) m.in(dx, 0, dz, (i + .5) / 16 * 2 * Math.PI, () => { for (const x of [-.7, .7]) m.column(x, 27, 12.7, .42, 8.4, PALE, true); }); for (let i = 0; i < 16; i++) m.in(dx, 0, dz, i / 16 * 2 * Math.PI, () => m.window(0, 28, 11.56, 1.9, 6, { trimColor: PALE, lights: 2, rows: 3 }));
    m.lathe(dx, 35.4, dz, [[13.6, 0], [13.6, 1.2], [12.2, 1.4], [12.2, 3.4], [11.8, 3.6]], PALE, 'matte', 40); m.dome(dx, 39, dz, 11.8, 16, COPPER, 'metal', 48); for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * Math.PI; for (let k = 0; k < 7; k++) { const t = k / 8 * 1.57, u = (k + 1) / 8 * 1.57, q = v => [dx + Math.cos(a) * 11.9 * Math.cos(v), 39 + 16.1 * Math.sin(v), dz + Math.sin(a) * 11.9 * Math.cos(v)]; m.bar(q(t), q(u), .2, '#8fab9d', 'metal', 4); } }
    m.lathe(dx, 54.4, dz, [[2.9, 0], [2.9, .8], [2, 1], [2, 5.4], [2.6, 5.6], [2.3, 6.4], [.5, 9], [.35, 10.2]], PALE, 'matte', 16); m.ball(dx, 65.2, dz, .7, '#b3913f', 'metal'); m.bar([dx, 65.6, dz], [dx, 70, dz], .14, '#b3913f', 'metal'); m.block3(dx, 68.3, dz, 2, .26, .26, '#b3913f', 'metal');
    for (const [x, z] of [[-13.5, 3], [18.5, 3]]) { m.prism(ngon(12, 5, x, z), 9, 16, { color: LIME }); m.dome(x, 16, z, 5.1, 5.6, COPPER, 'metal', 24); m.lathe(x, 21.4, z, [[.9, 0], [.9, 1.6], [.05, 2.6]], PALE, 'matte', 10); }
}

/** Canadian Pacific's headquarters station: Bruce Price, 1889, gray limestone Romanesque; the tower wing followed in 1916. */
function windsor(m) {
    const S = '#97938a', T = '#aaa69b', wing = (x0, z0, x1, z1, y, o = {}) => { m.prism(rect(x0, z0, x1, z1), -14, 9, { style: 'stoneArch', color: S, floor: 9, bay: 5.2, base: 0, roof: false, solid: true }); m.prism(rect(x0, z0, x1, z1), 9, y, { style: 'stoneArch', color: S, floor: 4.2, bay: 3, base: 9, roof: false }); m.prism(rect(x0 - .3, z0 - .3, x1 + .3, z1 + .3), y - .6, y + .2, { color: T, roof: { color: '#66635c' } }); if (o.roof !== false) m.hip(x0, z0, x1, z1, y + .2, o.rise || 6, { color: SLATE, cover: 'slate', eaves: .5 }); };

    // Front range on Peel Street with corner towers, long range on De La Gauchetière, tower wing at the far corner
    wing(-50, -66, -28, -40.5, 21); wing(-28, -65, 46, -44, 21); wing(24, -44, 46.4, 40, 25); wing(-6, 54, 40, 88, 32, { rise: 5 });
    m.prism(rect(-4, -44, 24, 54), -12, 6, { style: 'ashlar', color: S, roof: { color: '#6f7478', cover: 'metal' }, solid: true }); m.gable(-3, -40, 23, 54, 6, 4, 'z', { color: '#8d9699', cover: 'metal', wall: { color: S } });
    const tower = (x, z, h, w, cap) => { m.prism(rect(x - w, z - w, x + w, z + w), -14, h, { style: 'stoneArch', color: S, floor: 7, bay: 3.4, base: 0, roof: { color: '#66635c' } }); m.battlements(rect(x - w, z - w, x + w, z + w), h, .8, 1.1, .5, T); m.block3(x, h - .8, z, 2 * w + .9, .8, 2 * w + .9, T); m.skirt(rect(x - w + .7, z - w + .7, x + w - .7, z + w - .7), h + .4, h + cap, w * .7, SLATE); for (const a of [-1, 1]) for (const b of [-1, 1]) { m.cyl(x + a * w, h - 5, z + b * w, .9, .9, 7, T, 'matte', 10); m.cyl(x + a * w, h + 2, z + b * w, 1.05, .05, 3, SLATE, 'matte', 10); } };
    tower(-22, -56, 26, 6, 8); const [tx, tz] = m.local(-804, 862.5); tower(tx, tz, 50, 6.4, 7);
}

/** Anglican cathedral by Frank Wills, 1857-59, with its aluminum spire of 1940. */
function christChurch(m) {
    // Frame looks along the avenue at the west front on Sainte-Catherine's side; x runs up Sainte-Catherine.
    const S = '#a59b88', TR = '#8d6f58', R = '#5b5f5e';
    m.prism(rect(-22.4, -4.2, 36, 5.6), -2, 14, { style: 'lancet', color: S, floor: 12, bay: 4.4, base: 2, roof: false, solid: true }); m.gable(-22.4, -4.2, 36, 5.6, 14, 6, 'x', { color: R, cover: 'slate', wall: { color: S } });
    for (const z of [[-8, -4.2], [5.6, 14.4]]) { m.prism(rect(1.8, z[0], 36, z[1]), -2, 6.4, { style: 'lancet', color: S, floor: 6, bay: 4.4, base: 0, roof: false, solid: true }); const lo = z[0] < 0; m.slope(lo ? [[36, 6.4, -8], [1.8, 6.4, -8], [1.8, 10.5, -4.2], [36, 10.5, -4.2]] : [[1.8, 6.4, 14.4], [36, 6.4, 14.4], [36, 10.5, 5.6], [1.8, 10.5, 5.6]], R); }
    m.prism(rect(-8.3, -12.9, 1.8, 19.7), -2, 13, { style: 'lancet', color: S, floor: 11, bay: 5, base: 1, roof: false, solid: true }); m.gable(-8.3, -12.9, 1.8, 19.7, 13, 6.4, 'z', { color: R, cover: 'slate', wall: { color: S } });
    // West front (toward +x): gable with rose window, triple porch
    m.in(36, 0, .7, Math.PI / 2, () => { m.window(0, 7.2, .05, 4.4, 8, { arch: 2, lights: 4, rows: 4, trimColor: TR, trim: .3 }); m.gable(-3, -.2, 3, 3.4, 4.4, 3, 'z', { color: R, wall: { color: S } }); m.prism(rect(-3, 0, 3, 3.2), -1, 4.4, { color: S, roof: false }); m.window(0, 0, 3.25, 2.4, 4.6, { arch: 2, glass: '#5a2f24', lights: 2, trim: .35, trimColor: TR }); for (const x of [-9.4, 9.4]) m.window(x, 0, .05, 1.5, 3.4, { arch: 2, glass: '#5a2f24', trim: .25, trimColor: TR }); for (const x of [-5.2, 5.2]) { m.block3(x, -1, .5, 1.3, 16, 1.3, S); m.pinnacle(x, 15, .5, 1.3, 5, TR); } });
    // Crossing tower and spire
    const tx = -3.2, tz = .7, h = 4.4; m.prism(rect(tx - h, tz - h, tx + h, tz + h), 10, 27, { style: 'lancet', color: S, floor: 12, bay: 3, base: 15, roof: { color: R } }); m.battlements(rect(tx - h, tz - h, tx + h, tz + h), 27, .6, 1, .4, TR); m.block3(tx, 26.4, tz, 9.6, .6, 9.6, TR); for (const a of [-1, 1]) for (const b of [-1, 1]) m.pinnacle(tx + a * h, 26.6, tz + b * h, 1.2, 6, S); m.spire(ngon(8, 3.9, tx, tz, Math.PI / 8), 27, 53, '#8f8b82', 'metal'); m.sides(tx, tz, 3.4, () => m.gable(-.9, -1.4, .9, .5, 29.5, 2, 'z', { color: '#8f8b82', cover: 'metal', wall: { color: '#4a4943' } })); m.bar([tx, 52, tz], [tx, 55, tz], .06, '#b3913f', 'metal');
}

/** Colonnades of the Sun Life Building facing Dorchester Square; the walls behind keep their mapped shape. */
function sunLife(m) {
    const S = '#bbb8af', D = '#cbc8be';
    // Frame faces the square: x along Metcalfe Street
    m.block3(0, -1, 1, 60, 3, 2.6, S); for (let i = 0; i < 12; i++) m.column(-27.5 + i * 5, 6.4, 1.7, .95, 15.6, D, true); m.block3(0, 4.6, 1.4, 60, 1.9, 3, S); m.block3(0, 21.9, 1.4, 60.6, 2.6, 3.2, S); m.block3(0, 24.4, 1.4, 61.4, .6, 3.9, D);
    for (let i = 0; i < 4; i++) m.box(0, -1, 3 + i * .5, 18 - i * .1, 2.6 - i * .5, .55, { color: D }); for (const x of [-5, 0, 5]) m.window(x, 1.4, .3, 2.8, 5, { glass: '#3a2d1e', lights: 2, trim: .3, trimColor: D });
}
export default [
    landmark('Cathédrale Marie-Reine-du-Monde', gps(-876, 601), 124, 'w21335240,w1144585445,w1144585446,w1144585447,w1144585448,w113858562,w1144585421,w1144585423,w1144585422,w1144585439,w1144585440,w1144585424,w1144585425,w1144585426,w1144585427,w1144585435,w1144585436,w1144585441,w1144585442,w1144585443,w1144585444,w1144585454,w1144585455,w1144585460,w1144585433,w1144585434,w1144585449,w1144585450,w1144585459,w1144585453,w1144585456,w1144585428,w1144585429,w1144585430,w1144585431,w1144585432,w1144585437,w1144585438,w1144585451,w1144585452,w1373564212'.split(','), cathedral, { y: 37, radius: 66, description: 'Bishop Ignace Bourget wanted a copy of Saint Peter’s in Rome in the middle of Protestant downtown. Built between 1875 and 1894, the cathedral is about one third as long and wide as the original. The statues on the front are the patron saints of thirteen Montréal parishes.' }),
    landmark('Gare Windsor', gps(-871, 859), 304, ['w1111887984', 'w1111887986', 'w1111887985', 'w1111887987', 'w1111887983', 'w1111887988', 'r2998015'], m => m.in(0, 0, 0, 0, () => windsor(m)), { y: 34, radius: 70, description: 'Windsor Station was the Montréal terminus and head office of the Canadian Pacific Railway. Bruce Price designed the first part, opened in 1889, shortly before he drew the Château Frontenac in Québec City. The last commuter trains left in 1993.' }),
    landmark('Cathédrale Christ Church', gps(-1012, 105), 34.3, ['w20167895'], christChurch, { y: 35.8, radius: 34, description: 'The stone spire of this Anglican cathedral of 1859 was so heavy that it began to sink and was taken down in 1927. The one you see is aluminum, added in 1940. In the 1980s the whole church was held up on stilts while a shopping mall was dug beneath it.' }),
    landmark('Édifice Sun Life', gps(-1067.4, 504.1), 33.8, [], m => m.in(0, 0, 0, 0, () => sunLife(m)), { y: 36.2, radius: 40, description: 'When its last stage was finished in 1931, the Sun Life Building was the largest building by floor area in the British Empire. During the Second World War, gold and securities from Britain were kept in a vault three levels underground.' }),
    { name: 'Place Ville Marie', at: gps(-930, 392), heading: 60, description: 'I. M. Pei and Henry Cobb designed this cross-shaped tower, opened in 1962. The shops under its plaza were the start of the underground city, which now links some thirty kilometers of passages. The rotating beacon on the roof sweeps the sky at night.', radius: 40, build() {} }
];
