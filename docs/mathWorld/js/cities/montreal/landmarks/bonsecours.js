/** Bonsecours Market and the sailors' church, Notre-Dame-de-Bon-Secours. */
import { gps, landmark, ngon, rect } from './model.js';

const STONE = '#a5a299', LIGHT = '#b9b6ac', SILVER = '#aeb6ba', COPPER = '#7f9a8d';

/** William Footner, 1844-47. The river front faces the viewer; Saint-Paul Street and its Doric portico are behind. */
function market(m) {
    const eaves = 15.4;
    m.prism(rect(-9, -22.8, 147, -.9), -4, eaves, { style: 'beaux', color: STONE, floor: 5, bay: 3.05, base: .2, roof: false, solid: true });
    for (const [x0, x1] of [[-13, -8.6], [146.9, 151]]) m.prism(rect(x0, -20.8, x1, .3), -4, eaves, { style: 'beaux', color: STONE, floor: 5, bay: 3.05, base: .2, roof: false, solid: true });
    for (const [x0, x1] of [[-8.6, 6.1], [26.3, 39.6], [99.4, 113], [132, 146.9]]) m.prism(rect(x0, -3, x1, 1), -4, eaves, { style: 'beaux', color: LIGHT, floor: 5, bay: 3.2, base: .2, roof: { color: '#7c8386', cover: 'metal' }, solid: true });
    m.prism(rect(59.2, -4, 79, 1.5), -4, eaves + 4.2, { style: 'beaux', color: LIGHT, floor: 5, bay: 3.2, base: .2, roof: { color: '#7c8386', cover: 'metal' }, solid: true });
    m.block3(69, 4.6, -11.2, 164.6, .4, 23.4, LIGHT); m.block3(69, eaves - .5, -11.3, 165.2, .75, 24.2, LIGHT);
    // Long metal roof with chimneys, higher end pavilions
    m.gable(-13.2, -22.9, 58, -.4, eaves + .2, 4.4, 'x', { color: '#8c9599', cover: 'metal', wall: { color: STONE }, eaves: .3 }); m.gable(80, -22.9, 151.2, -.4, eaves + .2, 4.4, 'x', { color: '#8c9599', cover: 'metal', wall: { color: STONE }, eaves: .3 });
    for (const [a, b] of [[-13, 6], [132, 151]]) { m.prism(rect(a, -22.8, b, 1), eaves, eaves + 3.4, { style: 'beaux', color: STONE, floor: 3.4, bay: 3.05, roof: false }); m.hip(a, -22.8, b, 1, eaves + 3.4, 3.8, { color: '#8c9599', cover: 'metal' }); m.block3((a + b) / 2, eaves + 3, -10.9, b - a + .8, .5, 24.6, LIGHT); }
    for (let i = 0; i < 8; i++) { const x = 13 + (i > 3 ? 78 : 0) + (i % 4) * 12.5; m.box(x, eaves + 2, -18, 1.8, 5, .9, { color: STONE }); m.box(x, eaves + 2, -5, 1.8, 5, .9, { color: STONE }); }
    // Center block, drum and tin dome
    m.prism(rect(58, -23.4, 80, 0), eaves - 1, 21.2, { style: 'beaux', color: STONE, floor: 5, bay: 3.2, base: eaves + .4, roof: { color: '#8c9599', cover: 'metal' } }); m.pediment(69, 19.8, 1.9, 20, 4.4, 9, LIGHT); m.in(69, 0, -24.4, Math.PI, () => m.pediment(0, 19.8, 2.4, 21, 4.6, 9, LIGHT)); m.block3(69, 20.7, -11.7, 22.8, .7, 24.2, LIGHT);
    const [dx, dz] = m.local(446.6, -470); m.prism(ngon(24, 9.3, dx, dz), 20, 24, { color: LIGHT }); m.prism(ngon(20, 7.4, dx, dz), 24, 32, { color: LIGHT, roof: { color: SILVER, cover: 'metal' } });
    for (let i = 0; i < 20; i++) m.in(dx, 0, dz, (i + .5) / 20 * Math.PI * 2, () => { if (i % 2) m.column(0, 24, 8.1, .42, 7.4, LIGHT); else m.window(0, 25, 7.36, 1.35, 5.2, { arch: 1, lights: 2, rows: 4, trimColor: LIGHT }); });
    m.lathe(dx, 31.2, dz, [[9, 0], [9, .8], [8.4, 1], [8.2, 2]], LIGHT, 'matte', 40); m.dome(dx, 33, dz, 8.2, 8.4, SILVER, 'metal', 40);
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; for (let k = 0; k < 6; k++) { const t0 = k / 7 * 1.571, t1 = (k + 1) / 7 * 1.571; m.bar([dx + Math.cos(a) * 8.24 * Math.cos(t0), 33 + 8.44 * Math.sin(t0), dz + Math.sin(a) * 8.24 * Math.cos(t0)], [dx + Math.cos(a) * 8.24 * Math.cos(t1), 33 + 8.44 * Math.sin(t1), dz + Math.sin(a) * 8.24 * Math.cos(t1)], .07, '#959da1', 'metal', 3); } }
    m.lathe(dx, 41, dz, [[1.5, 0], [1.5, .5], [1, .7], [1, 2.4], [1.3, 2.5], [.7, 3.3], [.06, 4.4]], SILVER, 'metal', 12);
    // Doric portico on Saint-Paul Street
    m.in(69, m.ground(69, -28), -24.6, Math.PI, () => { for (let i = 0; i < 6; i++) m.column(-8.4 + i * 3.36, .7, 3.6, .56, 8.2, '#c2bfb5'); m.block3(0, 8.8, 2.2, 19, 1.7, 4.6, LIGHT); m.block3(0, 10.4, 2.2, 19.8, .4, 5.2, LIGHT); for (let i = 0; i < 4; i++) m.box(0, -1.2, 4.6 + i * .4, 19.6 - i * .1, 1.9 - i * .19, .5, { color: LIGHT }); m.box(0, -1.2, 2.2, 19.4, 1.9, 4.8, { color: LIGHT }); for (const x of [-5, 0, 5]) m.window(x, .8, .1, 1.8, 4.6, { glass: '#3a2a20', lights: 2, trimColor: LIGHT }); });

}
/** Chapel of 1771-75, given a new front and towers in the 1880s and 1890s; the statue faces the harbor. */
function chapel(m) {
    // Viewer on Saint-Paul Street looks east-southeast at the front; the apse and statue are toward the river.

    const x0 = -17.6, x1 = 2.6, z1 = 10.4, z0 = -26.5, c = (x0 + x1) / 2;
    m.prism(rect(x0, z0, x1, z1), -3, 13, { style: 'lancet', color: STONE, floor: 12, bay: 4.6, base: 0, roof: false, solid: true }); m.gable(x0, z0, x1, z1, 13, 9.5, 'z', { color: '#6f7a7a', cover: 'metal', wall: { color: STONE }, eaves: .3 });
    // Front: pediment, three doors, big arched window, two small towers and a central steeple
    m.pierced(x0 + 2.8, x1 - 2.8, 12.8, 20, z1 + .3, .7, [{ x: c, w: 3.4, y: 14, h: 4.6, arch: 1 }], LIGHT); m.statue(c, 14, z1 - .1, 3, '#d9d5c8'); m.pediment(c, 20, z1 + .5, 14.6, 2.6, 1.2, LIGHT);
    m.window(c, .4, z1 + .02, 2.4, 5, { arch: 1, lights: 2, glass: '#4a2a1c', trim: .3, trimColor: LIGHT }); for (const s of [-1, 1]) { m.window(c + s * 4.6, .4, z1 + .02, 1.6, 3.8, { arch: 1, glass: '#4a2a1c', trim: .25, trimColor: LIGHT }); m.window(c + s * 4.6, 6.4, z1 + .02, 1.6, 4.6, { arch: 1, trimColor: LIGHT }); } m.window(c, 6.8, z1 + .02, 3, 5.4, { arch: 1, lights: 3, rows: 3, trimColor: LIGHT });
    for (const x of [x0 + 1.2, x1 - 1.2]) { m.prism(rect(x - 1.9, z1 - 3.3, x + 1.9, z1 + .5), -3, 19, { color: STONE }); m.sides(x, z1 - 1.4, 1.92, () => m.window(0, 13.4, 0, 1.4, 4, { arch: 1, trimColor: LIGHT, glass: '#3b3f3e' }), [0, 1, 3]); m.block3(x, 18.8, z1 - 1.4, 4.4, .5, 4.4, LIGHT); m.lathe(x, 19.2, z1 - 1.4, [[1.7, 0], [1.6, 1.2], [1.9, 1.4], [1.3, 2.6], [.7, 3.4], [.7, 4.6], [.9, 4.7], [.1, 6.8]], COPPER, 'metal', 8); }
    const [sx, sz] = m.local(465.5, -571.5); m.prism(ngon(8, 1.9, sx, sz), 19, 28.4, { color: COPPER }); for (let i = 0; i < 8; i++) m.in(sx, 0, sz, (i + .5) / 8 * Math.PI * 2, () => m.window(0, 22.6, 1.78, .8, 4.2, { arch: 1, trim: .1, trimColor: '#93b7a8', glass: '#26332e' })); m.lathe(sx, 28.4, sz, [[2.2, 0], [2.2, .3], [1.5, .9], [.75, 2.8], [.12, 8]], COPPER, 'metal', 8); m.bar([sx, 36, sz], [sx, 38.6, sz], .06, '#b08a3a', 'metal'); m.block3(sx, 37.6, sz, 1, .1, .1, '#b08a3a', 'metal');
    // River end: lookout with Our Lady of the Harbour, arms open to the ships
    const rz = z0 + 2.5; m.prism(rect(c - 5, z0 - 2.2, c + 5, z0 + 5), -3, 19.5, { style: 'lancet', color: STONE, floor: 15, bay: 3.3, base: 3, solid: true }); m.block3(c, 19.4, rz - 1.1, 10.8, .6, 8, LIGHT); for (let i = 0; i < 12; i++) m.block3(c - 5 + i * .91, 20, z0 - 2.3, .22, .9, .22, LIGHT); m.block3(c, 20.9, z0 - 2.3, 10.4, .2, .4, LIGHT);
    m.prism(ngon(8, 2.5, c, rz), 19.5, 25, { color: LIGHT }); m.lathe(c, 25, rz, [[2.9, 0], [2.7, .8], [1.8, 2], [1.1, 2.6], [1.1, 3]], COPPER, 'metal', 16); m.in(c, 28, rz, Math.PI, () => { m.statue(0, 0, 0, 5.4, '#87a497', 'metal'); for (const s of [-1, 1]) m.bar([s * .6, 4.1, 0], [s * 2.1, 3.2, 1], .17, '#87a497', 'metal'); m.lathe(0, 5, 0, [[.95, .5], [.95, .56]], '#c9a13c', 'metal', 14); });
    // Sisters' wing to the south
    m.prism([[-23.6, -28.2], [-17.6, -28.2], [-17.6, -12.6], [-24.6, -12.8]], -3, 9.5, { style: 'rubble', color: STONE, solid: true, roof: { color: '#7c8386', cover: 'metal' } });
}
export default [
    landmark('Marché Bonsecours', gps(435, -400), 288.5, ['w87389029', 'w207977352'], market, { y: 14.6, radius: 46, description: 'Opened in 1847, the market was Montréal’s main public market for more than a century and served as city hall from 1852 to 1878. Parliament met here in 1849 after rioters burned its own building. The tin dome was a landmark for ships coming up the river.' }),
    landmark('Chapelle Notre-Dame-de-Bon-Secours', gps(470, -562), 106, ['w87389036'], chapel, { y: 16.4, radius: 26, description: 'Marguerite Bourgeoys, Montréal’s first teacher, had a chapel built on this spot in the 1650s to 1670s. The present church dates from 1771. Sailors left small model ships here in thanks for safe passage, and they still hang from the ceiling.' }),
];
