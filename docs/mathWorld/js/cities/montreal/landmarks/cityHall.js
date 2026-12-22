/** City Hall, the Vauquelin monument, and Place Jacques-Cartier with Nelson's Column. */
import { gps, landmark, offset, rect } from './model.js';

const STONE = '#a9a69c', LIGHT = '#bdbab0', COPPER = '#7f9c8d', DARK = '#5c7467';

/** Perrault and Hutchison, 1872-78; upper parts and tower rebuilt in copper after the fire of 1922. */
function hall(m) {
    const body = m.footprint('w20919180'), cx = 20.6, eaves = 21.5;
    m.prism(body, -5, 5.2, { style: 'stoneArch', color: STONE, floor: 5, bay: 3.2, base: .3, roof: false, solid: true });
    m.prism(body, 5.2, eaves, { style: 'beaux', color: STONE, floor: 5.4, bay: 3.2, base: 5.3, roof: false });
    for (const [y, h, o] of [[5, .5, .25], [10.6, .4, .2], [eaves - .8, 1, .6]]) m.prism(offset(body, -o), y, y + h, { color: LIGHT, roof: { color: LIGHT, cover: 'membrane' } });
    const deck = m.skirt(offset(body, .3), eaves + .2, 30.5, 2.6, COPPER, 'copper'); m.prism(offset(deck, -.15), 30.4, 31.1, { color: DARK, roof: { color: COPPER, cover: 'copper' } });
    // Dormers along the front and the Place Vauquelin side
    const dormer = () => { m.block3(0, 0, -.9, 2.1, 3.7, 2.4, COPPER); m.window(0, .5, .32, 1.15, 2.4, { arch: 1, trim: .14, trimColor: LIGHT }); m.pediment(0, 3.7, .45, 2.5, .95, 2.4, COPPER); };
    for (const x of [-11.6, -7.7, -3.8, .1, 4, 7.9, 11.4]) m.in(x, eaves + 1.4, -.9, 0, dormer); for (const x of [45.6, 49, 52.4]) m.in(x, eaves + 1.4, 1.2, 0, dormer); for (let i = 0; i < 8; i++) m.in(-13.4, eaves + 1.4, -3.4 - i * 4.05, -Math.PI / 2, dormer);
    // Corner pavilions with taller roofs
    for (const [x0, z0, x1, z1] of [[-14.6, -9.5, -5.5, .4], [44, -8, 55.6, 2.7]]) { m.prism(rect(x0, z0, x1, z1), eaves - .5, eaves + 2.2, { style: 'ashlar', color: STONE }); m.skirt(rect(x0 - .4, z0 - .4, x1 + .4, z1 + .4), eaves + 2.2, 35, 2.4, COPPER, 'copper'); m.block3((x0 + x1) / 2, 35, (z0 + z1) / 2, x1 - x0 - 4.4, .8, z1 - z0 - 4.4, DARK); }
    // Center pavilion: two tiers of paired columns, balcony, pedimented clock, tower
    const f = 6.6; m.prism(rect(cx - 8.2, -8, cx + 8.2, f - .4), eaves, 25.4, { style: 'beaux', color: STONE, floor: 3.8, bay: 3.2, roof: { color: COPPER, cover: 'copper' } });
    for (const [y, h] of [[5.6, 4.9], [11.2, 9]]) for (const x of [-4.2, -2.9, 2.9, 4.2]) m.column(cx + x, y, f + .55, .42, h, LIGHT, true);
    m.block3(cx, 5, f + .5, 10.2, .7, 2.4, LIGHT); m.block3(cx, 10.4, f + .5, 10, .8, 1.7, LIGHT); m.block3(cx, 20.3, f + .5, 10.4, 1.3, 1.9, LIGHT);
    for (let i = 0; i < 17; i++) m.block3(cx - 4.8 + i * .6, 5.7, f + 1.5, .2, .8, .2, LIGHT); m.block3(cx, 6.5, f + 1.5, 10.1, .2, .34, LIGHT);
    m.window(cx, .2, f + .06, 3.2, 4.6, { arch: 1, lights: 2, glass: '#2c241d', trim: .3, trimColor: LIGHT }); m.window(cx, 6.2, f + .06, 2.5, 4, { arch: 1, lights: 2, trimColor: LIGHT }); m.window(cx, 12, f + .06, 2.8, 6.2, { arch: 1, lights: 2, rows: 3, trimColor: LIGHT });
    for (let i = 0; i < 9; i++) m.box(cx, -5, f + 1 + i * .42, 9.4 - i * .1, 5.4 - i * .19, .45, { color: LIGHT }); m.block(rect(cx - 5, f, cx + 5, f + 2), -4, .3, true);
    m.skirt(rect(cx - 8.6, -8.4, cx + 8.6, f), 25.4, 36.5, 4, COPPER, 'copper'); m.block3(cx, 25.2, f - 1.6, 7.6, 7.2, 3.6, LIGHT); m.pediment(cx, 32.3, f + .35, 8.4, 2.5, 3.6, LIGHT); m.clock(cx, 29, f + .28, 2, { rim: COPPER });
    const tz = -1; m.prism(rect(cx - 3.6, tz - 3.6, cx + 3.6, tz + 3.6), 36, 40.6, { color: COPPER, roof: { color: COPPER, cover: 'copper' } }); m.sides(cx, tz, 3.62, () => { for (const x of [-1.8, 0, 1.8]) m.window(x, 36.8, 0, 1.1, 3, { arch: 1, trim: .1, trimColor: '#8fb5a5', glass: '#2a3a34' }); });
    m.block3(cx, 40.6, tz, 8, .5, 8, DARK); m.lathe(cx, 41, tz, [[3.5, 0], [3.4, 1.4], [2.7, 3], [1.7, 4], [1.5, 4.4], [1.5, 6.8], [1.8, 7], [1, 8], [.22, 9.6], [.1, 11.5]], COPPER, 'metal', 8);
    m.bar([cx, 52, tz], [cx, 58, tz], .08, '#c9c9c4', 'metal'); m.block3(cx + 1.25, 56, tz, 2.4, 1.5, .04, '#e9e9e4'); m.block3(cx + 1.25, 56.55, tz, 2.42, .4, .06, '#b0302c');
}
/** Eugène Benet's bronze of the naval officer Jean Vauquelin, 1930, in front of a basin. */
function vauquelin(m) { m.box(0, -.4, 0, 2.2, 3.6, 2.2, { color: '#9a978f' }); m.block3(0, 3.2, 0, 2.5, .3, 2.5, '#aaa79f'); m.statue(0, 3.5, 0, 2.8, '#4f6a5e', 'metal'); m.block(rect(-1.1, -1.1, 1.1, 1.1), -1, 4); }
/** Robert Mitchell, 1808-09: a Doric column with Coade-stone reliefs and an admiral turned away from the river. */
function nelson(m) {
    m.box(0, -.8, 0, 5.4, 1.4, 5.4, { color: '#96938c' }); m.box(0, .6, 0, 3.6, .7, 3.6, { color: '#a8a59d' }); m.box(0, 1.3, 0, 2.9, 3.2, 2.9, { color: '#a8a59d' }); m.block3(0, 4.5, 0, 3.4, .4, 3.4, LIGHT);
    m.sides(0, 0, 1.46, () => { m.block3(0, 1.8, 0, 2.2, 2.1, .1, '#d0c9b8'); for (const x of [-.6, 0, .6]) m.statue(x, 2, .06, 1.35, '#c3bcab'); });
    for (const x of [-1, 1]) for (const z of [-1, 1]) m.bar([x * 2.3, .6, z * 2.3], [x * 2.3, 1.9, z * 2.3], .2, '#33352f', 'metal', 8);
    m.cyl(0, 4.9, 0, 1.05, .98, .6, LIGHT, 'matte', 20); m.cyl(0, 5.5, 0, .9, .72, 11.4, '#aeaba2', 'matte', 20); m.cyl(0, 16.9, 0, .76, 1.05, .5, LIGHT, 'matte', 20); m.block3(0, 17.4, 0, 2.2, .35, 2.2, LIGHT); m.cyl(0, 17.75, 0, .62, .62, .7, LIGHT, 'matte', 14); m.statue(0, 18.4, 0, 2.5, '#cfc8b6'); m.block(rect(-2.7, -2.7, 2.7, 2.7), -1, 5);
}
/** Flower and café terraces of the square: planters and big parasols between the two lanes. */
function square(m) {
    const bloom = ['#c2412e', '#d98a2b', '#b8458a', '#e2c33a'];
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const z = -10 - i * 13.5, x = s * 5.2, y = m.ground(x, z); m.block3(x, y, z, 1.5, .62, 1.5, '#5e574d'); for (let k = 0; k < 5; k++) m.ball(x + Math.sin(k * 2.4) * .42, y + .8, z + Math.cos(k * 2.4) * .42, .34, k % 2 ? '#4f6b34' : bloom[(i + k) % 4], 'matte', .8); m.block(rect(x - .75, z - .75, x + .75, z + .75), y - 1, y + 1.2); }
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const z = -34 - i * 17, x = s * 11.4, y = m.ground(x, z), c = ['#a63a32', '#e7dfcd', '#2f5b4e'][i % 3]; m.bar([x, y, z], [x, y + 2.5, z], .04, '#57524b'); m.cyl(x, y + 2.3, z, 1.75, .05, .62, c, 'matte', 8, true); m.cyl(x, y, z, .42, .42, .74, '#6b6258', 'matte', 10); for (const a of [.8, 2.4, 4, 5.5]) m.block3(x + Math.cos(a) * .95, y, z + Math.sin(a) * .95, .42, .46, .42, '#4a3f34'); }
}
export default [
    landmark('Hôtel de ville de Montréal', gps(246, -429.5), 299.4, ['w20919180'], hall, { y: 25.4, radius: 40, description: 'Montréal’s city hall was built from 1872 to 1878. A fire in 1922 left little but the outer walls, and the building came back in 1926 with an extra floor, a new steel frame and a copper roof. Charles de Gaulle spoke from the balcony on July 24, 1967.' }),
    landmark('Monument à Jean Vauquelin', gps(200, -421), 299, [], vauquelin, {}),
    landmark('Colonne Nelson', gps(263, -386), 304, [], nelson, { radius: 14, description: 'Raised in 1809, four years after Trafalgar, this is the oldest monument in Montréal and older than the column in London’s Trafalgar Square. The statue on top today is a copy; the original is kept out of the weather.' }),
    landmark('Place Jacques-Cartier', gps(263, -386), 304 - 180 + 180, [], m => m.in(0, 0, 0, Math.PI, () => square(m)), {})
];
