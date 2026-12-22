/** Around Place d'Armes: Maisonneuve monument, Bank of Montreal head office, New York Life building. */
import { gps, landmark, ngon, rect } from './model.js';

const GRANITE = '#8f8c88', BRONZE = '#4f5f55', LIME = '#b9b6ad', PALE = '#c7c4bb', SANDSTONE = '#85503f', SAND_TRIM = '#966350';

/** Louis-Philippe Hébert's monument, 1895: bronze figures on a granite pedestal in a basin. */
function maisonneuve(m) {
    m.prism(ngon(16, 5.1), -.3, .55, { color: '#9a968e', roof: { color: '#6b7a7c', cover: 'membrane' } }); m.prism(ngon(16, 4.6), .4, .62, { color: '#7b8f93', roof: { color: '#5f7073', cover: 'membrane' } });
    m.box(0, .3, 0, 4.4, .9, 4.4, { color: GRANITE }); m.box(0, 1.2, 0, 3.1, 1.5, 3.1, { color: GRANITE }); m.box(0, 2.7, 0, 2, 2.6, 2, { color: GRANITE }); m.block3(0, 5.3, 0, 2.5, .35, 2.5, '#9a9793');
    m.statue(0, 5.65, 0, 2.9, BRONZE, 'metal'); m.bar([.5, 6.4, .3], [.95, 10, .2], .035, BRONZE, 'metal'); m.block3(1.5, 9, .2, 1.1, .8, .05, BRONZE, 'metal');
    for (const [x, z, h] of [[-1.7, -1.7, 1.55], [1.7, -1.7, 1.7], [-1.7, 1.7, 1.5], [1.7, 1.7, 1.6]]) m.statue(x, 1.2, z, h, BRONZE, 'metal');
    m.sides(0, 0, 1.02, () => m.block3(0, 3.1, 0, 1.4, 1.5, .08, BRONZE, 'metal')); m.block(ngon(12, 5.1), -1, .9);
}
/** Head office of the Bank of Montreal: John Wells, 1845-47, Corinthian portico; dome of the 1905 rebuilding by McKim, Mead & White. */
function bank(m) {
    const w0 = -23.2, w1 = 8.9, c = -7.2, top = 17.2;
    m.prism(rect(w0, -11.4, w1, 13.4), -3, top, { style: 'beaux', color: LIME, floor: 7.2, bay: 3.9, base: .4, solid: true, roof: { color: '#8f8b81' } });
    m.block3(c, top - 2.2, 1, w1 - w0 + 1, .7, 25.8, PALE); m.block3(c, top - .3, 1, w1 - w0 + 1.4, .7, 26.2, PALE);
    // Portico
    const pw = 19.6; m.box(c, -3, 16.4, pw + 1.6, 4.1, 7, { color: LIME }); for (let i = 0; i < 6; i++) m.box(c, -3, 20.2 + i * .38, pw + 1, 3.9 - i * .2, .5, { color: PALE });
    for (let i = 0; i < 6; i++) m.column(c - pw / 2 + .9 + i * (pw - 1.8) / 5, 1.1, 18.6, .68, 11.4, PALE, true);
    m.block3(c, 12.5, 16.4, pw + 1, 2, 6.6, LIME); m.pediment(c, 14.7, 19.8, pw + 1.4, 4.6, 6.4, LIME);
    for (const [x, h] of [[-5.4, 1], [-3.4, 1.6], [-1.3, 2.2], [0, 2.6], [1.3, 2.2], [3.4, 1.6], [5.4, 1]]) m.statue(c + x, 14.95, 19.95, h, '#d3d0c6');
    for (const x of [-6, 0, 6]) m.window(c + x, x ? 3 : 1.1, 13.42, 2, x ? 4.5 : 5.6, { lights: 2, rows: 3, glass: x ? '#28323a' : '#2f221a', trimColor: PALE, trim: .35 });
    m.block(rect(c - pw / 2, 13.4, c + pw / 2, 19.6), -3, 1.1, true);
    // Dome over the original banking hall
    const dx = m.local(-66.8, -16.7); m.lathe(dx[0], 0, dx[1], [[11.6, top], [11.6, 23.5], [12.1, 23.6], [12.1, 24.5], [11, 24.6]], LIME, 'matte', 40); m.dome(dx[0], 24.5, dx[1], 11, 9.6, '#7d978b', 'metal', 40); m.lathe(dx[0], 33.6, dx[1], [[2.3, 0], [2.3, .9], [1.9, 1.5], [.05, 2.4]], '#8aa194', 'metal', 16);
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; m.in(dx[0], 0, dx[1], a, () => m.window(0, 18.8, 11.58, 1.5, 3.4, { trim: .14 })); }
}
/** New York Life: Babb, Cook & Willard, 1887-89; red Scottish sandstone, Montréal's first eight-story building. */
function newYorkLife(m) {
    const x0 = -11.75, x1 = 11.75, d = -32.4, cornice = 33;
    m.prism(rect(x0, d, x1, 0), -2, 10.4, { style: 'stoneArch', color: SANDSTONE, floor: 5.2, bay: 3.9, base: .2, roof: false, solid: true });
    m.prism(rect(x0, d, x1, 0), 10.4, cornice, { style: 'beaux', color: SANDSTONE, floor: 3.75, bay: 1.95, base: 10.4, roof: { color: '#5d5a56' } });
    for (const y of [10, 21.4, 29]) m.block3(0, y, d / 2, 24.1, .5, -d + .6, SAND_TRIM); m.block3(0, cornice - .7, d / 2, 24.9, 1.1, -d + 1.4, SAND_TRIM);
    m.prism(rect(x0 + .3, d + .3, x1 - .3, -.3), cornice, cornice + 1.2, { color: SANDSTONE, roof: { color: '#5d5a56' } });
    // Clock tower rises off the right rear
    const tx = 6.6, tz = -9.5, h = 4.6; m.prism(rect(tx - h, tz - h, tx + h, tz + h), cornice, 47.6, { style: 'stoneArch', color: SANDSTONE, floor: 7, bay: 3, base: cornice + .4, roof: { color: '#5d5a56' } });
    m.sides(tx, tz, h, () => { m.clock(0, 44.7, .08, 1.7, { rim: SAND_TRIM }); }); m.block3(tx, 47.3, tz, 10.2, .7, 10.2, SAND_TRIM); m.battlements(rect(tx - h, tz - h, tx + h, tz + h), 48, .7, 1.2, .5, SAND_TRIM); for (const x of [-1, 1]) for (const z of [-1, 1]) m.pinnacle(tx + x * h * .92, 47.9, tz + z * h * .92, 1, 3.6, SAND_TRIM); m.bar([tx, 48, tz], [tx, 55, tz], .07, '#8a8a88', 'metal');
    // Arched entrance porch
    m.pierced(-3.6, 3.6, -1, 8.6, 1.1, 1.3, [{ x: 0, w: 3.7, y: -1, h: 7.6, arch: 1 }], SAND_TRIM); m.block3(0, 8.5, .6, 7.8, .5, 1.6, SAND_TRIM); m.window(0, .3, .02, 2.9, 5.4, { arch: 1, lights: 2, glass: '#2d2420', trim: 0 });
}
export default [
    landmark('Monument à Maisonneuve', gps(-3, -9), 124, [], maisonneuve, { radius: 13, description: 'Louis-Philippe Hébert’s bronze of 1895 honors Paul de Chomedey de Maisonneuve, who founded the settlement of Ville-Marie in 1642. The four corner figures are Jeanne Mance, Charles Le Moyne, Lambert Closse with the dog Pilote, and an Iroquois warrior.' }),
    landmark('Banque de Montréal', gps(-64, -25), 298, ['w126410865', 'w126410867'], bank, { y: 21.4, radius: 30, description: 'The Bank of Montreal, founded in 1817, is Canada’s oldest bank. John Wells designed this head office in the 1840s; its low dome and the great hall behind it belong to the 1905 rebuilding by McKim, Mead and White.' }),
    landmark('Édifice New York Life', gps(5, -46.4), 26.2, ['w339885417'], newYorkLife, { y: 22.7, radius: 22, description: 'Finished in 1889 in red Scottish sandstone, this eight-story office building is often called Montréal’s first skyscraper. Next door, the limestone setbacks of the Aldred Building followed in 1931.' })
];
