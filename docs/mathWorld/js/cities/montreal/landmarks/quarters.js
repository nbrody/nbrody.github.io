/** McGill's gates and Arts Building, the gates of Chinatown, and the colored glass of the Palais des congrès. */
import { gps, landmark, ngon, rect } from './model.js';

const LIME = '#a7a398', PALE = '#c0bcb1';

/** Roddick Gates, 1924: a curved Doric screen on Sherbrooke Street with a small clock tower. Rows follow the mapped plan. */
function roddick(m) {
    const C = '#c9c4b6', arc = [[-14.7, 3.8], [-13.5, 1.2], [-11.6, -.8], [-9.2, -2.2], [-6.2, -3.1]], right = arc.map(([x, z]) => [-x - .4, z]);
    for (const side of [arc, right]) for (let i = 0; i < side.length; i++) { m.column(side[i][0], 0, side[i][1], .36, 4.1, C); if (!i) continue; const [x0, z0] = side[i - 1], [x1, z1] = side[i]; m.in((x0 + x1) / 2, 0, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0), () => { m.block3(0, 4.1, 0, Math.hypot(x1 - x0, z1 - z0) + .5, .95, 1, C); m.block3(0, 5, 0, Math.hypot(x1 - x0, z1 - z0) + .7, .25, 1.3, C); }); }
    for (const x of [-15.2, 14.6]) { m.box(x, -.6, 4.8, 1.7, 5.7, 2, { color: C, solid: true }); m.block3(x, 5, 4.8, 2.1, .3, 2.4, C); } for (const x of [-5, 4.6]) { m.box(x, -.6, -3.1, 1.6, 5.9, 1.5, { color: C, solid: true }); m.block3(x, 5.2, -3.1, 2, .3, 1.9, C); }
    m.box(-2.6, -.6, -3.2, 2, 6.6, 1.9, { color: C, solid: true }); m.block3(-2.6, 5.9, -3.2, 2.5, .3, 2.4, C); m.sides(-2.6, -3.2, .97, () => m.clock(0, 4.9, .04, .6, { rim: '#6f6a5e' })); m.lathe(-2.6, 6.2, -3.2, [[1, 0], [.9, .5], [.3, 1], [.05, 1.6]], '#7f9a8d', 'metal', 12);
    for (const x of [-4.1, 1.2]) m.block3(x, -.3, -3.1, .1, .1, .1, C); for (const [a, b] of [[-1.4, 3.7]]) for (let x = a; x <= b; x += .28) m.bar([x, 0, -3], [x, 2.6, -3], .018, '#23282a', 'metal', 3);
}
/** Arts Building: John Ostell's central block, 1843, Doric porch, cupola with the university flag; wings rebuilt in the 1920s. */
function arts(m) {
    const top = 15.6, wing = (x0, z0, x1, z1, y) => { m.prism(rect(x0, z0, x1, z1), -3, y, { style: 'beaux', color: LIME, floor: 4.9, bay: 3.2, base: .4, roof: { color: '#77756e' }, solid: true }); m.block3((x0 + x1) / 2, y - .6, (z0 + z1) / 2, x1 - x0 + .7, .6, z1 - z0 + .7, PALE); };
    wing(-51.6, -31, -35.9, 12, 13); wing(33.6, -13, 50.4, 13.3, 14.6); wing(-36, -11, -13.6, 7.7, 11.8); wing(12, -10.4, 34, 8.8, 11.8); wing(-13.8, -22.8, 12.2, 9.8, top);
    m.hip(-13.8, -14, 12.2, 9.8, top, 3.4, { color: '#5b5f60', cover: 'metal' }); m.pediment(-.8, top - .2, 10.4, 13, 3, 3, LIME); for (const x of [-43.8, 42]) m.pediment(x, x < 0 ? 13 : 14.6, x < 0 ? 12.3 : 13.6, 13, 2.6, 2, LIME);
    m.box(-.8, -1, 13, 11, 1.4, 6.4, { color: PALE }); for (const x of [-4.6, -1.6, 1.6, 4.6]) m.column(-.8 + x, .4, 15.2, .46, 5, PALE); m.block3(-.8, 5.4, 12.8, 11, 1.1, 6, PALE); m.block3(-.8, 6.4, 12.8, 11.6, .3, 6.5, PALE); m.window(-.8, .4, 9.86, 2, 4, { lights: 2, glass: '#2e2a24', trim: .3, trimColor: PALE }); for (let i = 0; i < 5; i++) m.box(-.8, -1.4, 16.4 + i * .4, 10 - i * .1, 1.7 - i * .28, .5, { color: PALE });
    const x = -.9, z = 0; m.box(x, top + 1.4, z, 6, 3.4, 6, { color: '#d6d2c7', style: 'blank' }); m.prism(ngon(8, 2.5, x, z, Math.PI / 8), top + 4.8, top + 9, { color: '#dedad0', style: 'blank' }); for (let i = 0; i < 8; i++) m.in(x, 0, z, i / 8 * 2 * Math.PI, () => m.window(0, top + 5.3, 2.3, 1, 3, { arch: 1, trim: .1, trimColor: '#f0ede4', glass: '#3c4648' })); m.dome(x, top + 9, z, 2.7, 2.5, '#7f9a8d', 'metal', 24); m.bar([x, top + 11, z], [x, top + 20, z], .07, '#d8d8d4', 'metal'); m.block3(x + 1.5, top + 17.8, z, 2.9, 1.8, .04, '#c22a2f'); m.block3(x + 1.5, top + 18.3, z, 1, .8, .06, '#f1efe9');
}
/** Paifang given by Shanghai in 1999: three bays, red posts, gold and green brackets, curved tile roofs. */
function paifang(m) {
    const RED = '#a5281f', GOLD = '#c99a35', TILE = '#3f7a5d', roof = (x, y, w, d) => { const n = 10; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = i / n * 2 - 1, b = (i + 1) / n * 2 - 1, up = t => .55 * t * t * t * t; m.slope([[x + a * w / 2, y + up(a), s * d / 2], [x + b * w / 2, y + up(b), s * d / 2], [x + b * w / 2 * .93, y + 1.15 + up(b), 0], [x + a * w / 2 * .93, y + 1.15 + up(a), 0]], TILE, 'tile'); } m.block3(x, y + 1.05, 0, w * .9, .28, .3, GOLD); for (const e of [-1, 1]) m.bar([x + e * w * .44, y + 1.3, 0], [x + e * w * .5, y + 2.1, 0], .1, GOLD, 'matte', 5); };
    for (const x of [-7, -4, 4, 7]) { const h = Math.abs(x) < 5 ? 7.6 : 5.6; m.block3(x, -.6, 0, 1, 1.5, 1.6, '#b3ada0'); m.cyl(x, .9, 0, .3, .28, h - .9, RED, 'matte', 12); const [wx, wz] = m.world2(x, 0); m.kit.solids.cylinder(wx, wz, .5, m.kit.origin.y - 1, m.kit.origin.y + 6); }
    for (const [x, w, y] of [[0, 8, 6], [-5.5, 3, 4.5], [5.5, 3, 4.5]]) { m.block3(x, y, 0, w, .42, .5, RED); m.block3(x, y + .42, 0, w, .8, .3, '#24594b'); m.block3(x, y + 1.22, 0, w, .3, .55, RED); for (let i = 0; i < w * 1.6; i++) m.block3(x - w / 2 + (i + .5) / 1.6, y + 1.5, 0, .22, .42, 1.1, i % 2 ? GOLD : '#2f6e8a'); }
    for (const s of [0, Math.PI]) m.in(0, 0, 0, s, () => { m.sign('唐人街', 0, 6.82, .19, 3.8, .8, { color: '#e0b34a', back: '#1f4d41', font: '"Songti SC", "Noto Serif CJK SC", SimSun, serif' }); for (const x of [-5.5, 5.5]) m.block3(x, 5.05, .17, 2.2, .5, .04, GOLD); });
    roof(0, 8, 9.6, 3.6); roof(-6, 6.4, 4.4, 3); roof(6, 6.4, 4.4, 3); for (const x of [-8.6, 8.6]) { m.block3(x, 0, 1.4, 1, .9, 1.4, '#b3ada0'); m.ball(x, 1.4, 1.4, .5, '#c2bcae', 'matte', 1.1); m.ball(x, 2.05, 1.75, .36, '#c2bcae'); }
}
/** Colored glass on the Bleury side of the convention center, Mario Saia and Hal Ingberg, 2002. World coordinates. */
function congres(m) {
    const COL = ['#d6417a', '#f0a21f', '#2f9ed0', '#7dbb3c', '#e8d22e', '#d8362c', '#7a4a9c', '#f07fa8', '#3bb3a0'], walls = [[-330.8, 70.2, 40.4, 118], [-311.8, 30, 21.2, 111.3], [-300.1, 7.2, 30.1, 121], [-281.9, -40, 68.9, 121.5]]; let k = 0;
    for (const [x, z, w, look] of walls) m.in(x, 13.8, z, -look * Math.PI / 180, () => { const n = Math.round(w / 3), u = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { k = (k * 5 + i * 3 + j + 1) % 97; const c = COL[(k + (i >> 1)) % 9]; m.block3(-w / 2 + (i + .5) * u, 4.2 + j * 5.1, .35, u - .16, 4.94, .12, c, 'glass'); } for (let j = 0; j <= 4; j++) m.block3(0, 4.1 + j * 5.1, .4, w, .16, .3, '#7d8488', 'metal'); });
}
/** Giant ring at the top of the Esplanade Place Ville Marie stairs, 2022: 30 meters of steel tube. */
function ring(m) { const n = 72, R = 15; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI; m.bar([Math.cos(a) * R, 17 + Math.sin(a) * R, 0], [Math.cos(b) * R, 17 + Math.sin(b) * R, 0], .5, '#d5d8d9', 'metal', 10); } for (const s of [-1, 1]) m.bar([s * 11, 26, 0], [s * 24, 30, 0], .12, '#aeb3b5', 'metal'); }

const CHINA = 'Workers from southern China settled around La Gauchetière Street from the 1870s, many after building the Canadian Pacific Railway. The gates over Saint-Laurent were made in Shanghai, Montréal’s sister city, and put up in 1999.';
export default [
    landmark('Portail Roddick', gps(-1378, 94), 304.5, ['w143798969', 'w1275026253', 'w1275026264', 'w1275026270'], roddick, { y: 43.1, radius: 22, description: 'Lady Amy Redpath Roddick gave these gates to McGill University in 1925 in memory of her husband, the surgeon Thomas Roddick. The clocks and bells were part of the gift, because Roddick was known for always being on time.' }),
    landmark('Pavillon des Arts, Université McGill', gps(-1596, -61), 304.5, ['w21340756', 'w1272862873', 'w1272859409', 'w1272859410', 'w1272859411', 'w1329927172', 'w1329927168', 'w1272862874'], arts, { y: 51, radius: 36, description: 'The Arts Building is the oldest on campus, opened in 1843. James McGill, a fur trader, left his country estate and money for a college when he died in 1813. A stone marks his grave under the tree in front of the steps.' }),
    landmark('Porte du quartier chinois', gps(-130, -320), 304, ['w264386314'], paifang, { y: 16, radius: 22, description: CHINA }), landmark('Porte du quartier chinois, ouest', gps(-319, -444), 304, ['w264386313'], paifang, { y: 22.9, radius: 22, description: CHINA }),
    landmark('Palais des congrès', gps(0, 0), 0, [], congres, { y: 0 }),
    landmark('L’Anneau', gps(-983.5, 378.5), 124, [], ring, { radius: 20, description: 'A stainless steel ring 30 meters across, hung over the steps of Place Ville Marie in June 2022. Claude Cormier’s office designed it to frame the view up McGill College Avenue to the mountain.' })
];
