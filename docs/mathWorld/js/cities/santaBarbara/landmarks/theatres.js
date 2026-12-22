/** The three historic downtown theaters: Arlington (1931), Granada (1924), Lobero (1924). */
import { Model, DARKWOOD, IRON, SANDSTONE, lettering } from '../kit.js';
import { WHITE as W, ROOF, tileRim, shed, arches, balcony } from './parts.js';

const GOLD = '#c9a25c';

function buildArlington(kit) {
    const m = new Model(kit), Z = 39.2, cx = -2;
    // Auditorium: a long hall ringed with tile, cross gable over the lobby.
    m.block(.2, -29.8, 33.4, 65, -3, 15, 'blank', W, { cap: null }); tileRim(m, -16.5, 16.9, -62.3, 2.7, 15, { rise: 2.4, inset: 5 }); m.solid(.2, -29.8, 33.4, 65, -4, 16); m.roof(cx, -4.5, 13.4, 15, 14.6, 4, { axis: 'z', o: .8, color: ROOF }); m.box(cx, 8, -4.2, 13.4, 6.6, 14.4, W);
    m.wall(cx - 6.7, 0, 3.4, 13.4, 9, .6, arches(13.4, 3, 2.8, 4.6, { fill: 'door', trim: SANDSTONE }), W); for (const s of [-1, 1]) m.wall(cx + s * 11 - 3, 0, 2.9, 6, 8, .3, [{ x: 3, y0: 1.4, w: 1.6, h: 3.4, trim: SANDSTONE }], W);
    // Tower: square shaft, open belfry, tiled cone, and the slender 1930s metal finial.
    const tx = -12.2, tz = -2.6; m.box(tx, 0, tz, 7.4, 22, 7.4, W); m.box(tx, 21.7, tz, 8, .5, 8, W); m.box(tx, 14.8, tz, 7.8, .35, 7.8, SANDSTONE);
    for (let k = 0; k < 4; k++) { const r = k * Math.PI / 2, c = Math.cos(r), s = Math.sin(r), at = (a, d) => [tx + a * c + d * s, tz - a * s + d * c], [ax, az] = at(-2.7, 2.7); m.wall(ax, 22.2, az, 5.4, 5.4, .5, [{ x: 2.7, y0: .7, w: 2.1, h: 3.8, fill: null }], W, { rot: r, trim: SANDSTONE }); const [bx, bz] = at(3.3, 3.3); m.lathe(bx, 22.2, bz, [[.42, 0], [.42, 1.2], [.55, 1.35], [.1, 2.1], [.02, 2.3]], W, { n: 8 }); const [wx, wz] = at(-.45, 3.75); m.wall(wx - 0, 9, wz, .9, 3.4, .1, [{ x: .45, y0: .1, w: .7, h: 3, fill: 'dark' }], W, { rot: r }); }
    m.box(tx, 27.5, tz, 6, .4, 6, W); m.cyl(tx, 27.9, tz, 2.7, 2.7, 1.5, W, { n: 8 }); m.spire(tx, 29.4, tz, 3.1, 3.6, ROOF, { n: 8, rot: 0 }); m.lathe(tx, 32.6, tz, [[.75, 0], [.85, .5], [.5, 1.1], [.42, 3], [.3, 5.8], [.12, 8], [.02, 9.4]], '#a9b6ad', { n: 8, bucket: 'gloss' }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; m.bar([tx + .75 * Math.cos(a), 33, tz + .75 * Math.sin(a)], [tx + .2 * Math.cos(a), 39.6, tz + .2 * Math.sin(a)], .05, GOLD, { bucket: 'gloss', n: 4 }); }
    // Entrance on State Street: one big arch between two small ones, lettering above, tile gable behind a low parapet.
    const L = 14.1, x0 = cx - 7.05; m.wall(x0, 0, Z, L, 9.4, 1, [{ x: L / 2, y0: 0, w: 5.8, h: 6.6, fill: null }, { x: 1.75, y0: 0, w: 1.7, h: 3.4, fill: null }, { x: L - 1.75, y0: 0, w: 1.7, h: 3.4, fill: null }, { x: 1.75, y0: 5.2, w: 1.1, h: 1.9 }, { x: L - 1.75, y0: 5.2, w: 1.1, h: 1.9 }], W, { trim: SANDSTONE });
    m.wall(cx + 7.05, 0, Z - 8, L, 9.4, .8, [{ x: L / 2, y0: 0, w: 5.8, h: 6.6, fill: null }, { x: 1.75, y0: 0, w: 1.7, h: 3.4, fill: null }, { x: L - 1.75, y0: 0, w: 1.7, h: 3.4, fill: null }], W, { rot: Math.PI }); for (const s of [-1, 1]) m.box(cx + s * 6.8, 0, Z - 4, .5, 9.4, 7.6, W); m.box(cx, 6.9, Z - 4, 13.4, .3, 7.2, DARKWOOD); for (let i = 0; i < 9; i++) m.box(cx - 6 + i * 1.5, 6.55, Z - 4, .28, .4, 7, '#5b3d28'); for (const s of [-1, 1]) m.box(cx + s * 3.7, 0, Z - 4, .8, 6.9, 7.4, W);
    m.roof(cx, Z - 4, L, 8, 9.4, 2.4, { axis: 'x', color: ROOF, o: .7 }); m.sign(cx, 7.25, Z + .06, 7.6, 1.3, lettering('ARLINGTON', { color: '#8c2f22', size: .78, spacing: .1 }), { px: 100, lit: true });
    for (const s of [-1, 1]) { m.box(cx + s * 4.6, 4.35, Z + .5, 1.5, .1, 1, DARKWOOD); m.box(cx + s * 3.55, 3.5, Z + .35, .3, .75, .3, '#f3dfa8'); m.solid(cx + s * 3.7, Z - 4, .9, 8, -3, 8); m.solid(cx + s * 6.9, Z - 4, .5, 8, -3, 8); }
    // Forecourt: tiled floor, arcades with sloping roofs on both sides, the free-standing ticket kiosk.
    m.box(cx, -.6, 21, 13.8, .64, 36, '#a96b50'); m.deck([[cx - 6.9, 3], [cx + 6.9, 3], [cx + 6.9, Z + .3], [cx - 6.9, Z + .3]], .04);
    for (const s of [-1, 1]) { const x = cx + s * 3.6, len = 27.6; if (s > 0) m.wall(x, 0, Z - 8.2 - len, len, 4.6, .5, arches(len, 8, 2.5, 3.6, { fill: null }), W, { rot: -Math.PI / 2 }); else m.wall(x, 0, Z - 8.2, len, 4.6, .5, arches(len, 8, 2.5, 3.6, { fill: null }), W, { rot: Math.PI / 2 }); const e = x - s * .5, k = cx + s * 7; m.slope(s > 0 ? [[e, 4.6, 3.4], [e, 4.6, Z - 8], [k, 5.9, Z - 8], [k, 5.9, 3.4]] : [[e, 4.6, Z - 8], [e, 4.6, 3.4], [k, 5.9, 3.4], [k, 5.9, Z - 8]], ROOF); m.box(k, 0, 17.3, .3, 6, 27.6, W); for (let i = 0; i < 9; i++) m.solid(x, Z - 8.2 - i * len / 8, .6, .8, -2, 4); m.solid(k, 17, .4, 28, -2, 5); for (let i = 0; i < 6; i++) m.box(k - s * .2, 1.1, 6 + i * 4.4, .08, 1.9, 1.4, i % 2 ? '#7d3c34' : '#2f4a5b'); }
    m.cyl(cx, 0, 26, 1.5, 1.5, 1.1, '#3f6f74', { n: 8, rot: Math.PI / 8 }); m.cyl(cx, 1.1, 26, 1.35, 1.35, 1.5, null, { n: 8, rot: Math.PI / 8, bucket: 'glass' }); for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; m.cyl(cx + 1.42 * Math.cos(a), 1.1, 26 + 1.42 * Math.sin(a), .09, .09, 1.6, DARKWOOD, { n: 5 }); } m.spire(cx, 2.7, 26, 1.95, 1.2, ROOF, { n: 8, rot: Math.PI / 8 }); m.ball(cx, 4, 26, .16, GOLD, { bucket: 'gloss', n: 8 }); m.solid(cx, 26, 2.8, 2.8, -2, 3);
    m.cyl(cx, 0, 13, 1.9, 1.9, .6, '#b98a62', { n: 8 }); m.cyl(cx, .45, 13, 1.65, 1.65, .18, '#4d8a90', { n: 8, bucket: 'gloss' }); m.lathe(cx, .4, 13, [[.35, 0], [.2, .5], [.75, 1], [.8, 1.1], [.12, 1.12], [.1, 1.6]], '#b98a62', { n: 12 }); m.solid(cx, 13, 3.6, 3.6, -2, 1); m.finish();
}

function buildGranada(kit) {
    const m = new Model(kit), x0 = -4, w = 24.5, cx = x0 + w / 2, Z = 35.7, D = 19, G = '#eadfca';
    // Eight stories of offices on State Street; the hall and its stage house behind.
    m.block(6, -10.5, 29.8, 45, -3, 17, 'blank', '#e3d8c3', { cap: '#d5d0c4' }); m.block(6, -23, 29.6, 19, 17, 25, 'blank', '#e3d8c3', { cap: '#cfcabf' }); m.solid(6, -10.5, 29.8, 45, -4, 17);
    m.block(cx, Z - D / 2, w, D, 6.4, 25.4, 'oficina', G, { cap: '#cfcabf', floor: 3.17, bays: null, sides: 'flrb' }); m.solid(cx, Z - D / 2, w, D, -4, 28); m.box(cx, -2, Z - D / 2 - .5, w, 8.4, D - 1, G);
    m.wall(x0, 0, Z, w, 6.4, .7, [{ x: w / 2, y0: 0, w: 7.6, h: 4.7, arch: 0, fill: 'dark' }, ...[3.1, w - 3.1].map(x => ({ x, y0: 0, w: 3.7, h: 4.7, arch: 1 })), ...[6.9, w - 6.9].map(x => ({ x, y0: 0, w: 1.9, h: 4.2, arch: 1, fill: 'door' }))], G, { trim: '#cbb48d' });
    for (const [y, h, e] of [[6.3, .5, .7], [22.1, .35, .5], [25.3, .5, 1.1]]) m.box(cx, y, Z - D / 2, w + e, h, D + e, '#d8c7a3'); m.wall(x0, 25.8, Z, w, 3.1, .5, arches(w, 9, 1.35, 2.1, { y0: .45 }), G, { trim: '#cbb48d' }); m.block(cx, Z - D / 2 - .25, w, D - .5, 25.8, 28.9, 'casaArch', G, { cap: null, sides: 'lrb' }); tileRim(m, x0, x0 + w, Z - D, Z, 28.9, { rise: 1.2, inset: 2.4, o: 1 });
    // Marquee and vertical sign.
    m.box(cx, 5, Z + 1.5, 11, 1.25, 3, '#7a2a25', { bucket: 'gloss' }); m.box(cx, 4.9, Z + 1.5, 11.2, .12, 3.2, GOLD, { bucket: 'gloss' }); m.box(cx, 6.22, Z + 1.5, 11.2, .12, 3.2, GOLD, { bucket: 'gloss' }); m.sign(cx, 5.12, Z + 3.03, 10.2, 1, lettering('THE GRANADA THEATRE', { color: '#fff1c9', size: .62, spacing: .06 }), { px: 96, lit: true });
    for (const s of [-1, 1]) m.sign(cx + s * 5.52, 5.12, Z + 1.5, 2.7, 1, lettering('GRANADA', { color: '#fff1c9', size: .42 }), { px: 96, lit: true, rot: s * Math.PI / 2 }); for (let i = 0; i < 4; i++) m.box(cx - 3 + i * 2, .1, Z - .3, 1.7, 2.9, .1, '#5a3222'); m.finish();
}

function buildLobero(kit) {
    const m = new Model(kit);
    // Three rising masses behind an arcaded foyer: the stepped tile roofs are what one remembers.
    m.block(5, 14.1, 28.4, 5.8, -3, 6.6, 'blank', W, { cap: null }); m.box(5.35, 5.2, 19.4, 19, .2, 3, DARKWOOD); m.block(4.8, 1, 28.4, 21, -3, 11.4, 'blank', W, { cap: null }); m.roof(4.8, 1, 28.4, 21, 11.4, 3.6, { axis: 'x', color: ROOF, o: .7 }); m.block(5.6, -17.6, 24, 16, -3, 19, 'blank', W, { cap: null }); m.roof(5.6, -17.6, 24, 16, 19, 3.3, { axis: 'x', hip: true, color: ROOF, o: .8 }); m.solid(5, -3, 28.4, 42, -4, 18);
    shed(m, -9.8, 19.8, 11.4, 18.9, 6.6, 2.4); for (const x of [-9, 19]) m.quad([x, 6.6, 18.2], [x, 6.6, 11.4], [x, 8.9, 11.4], null, W); const x0 = -4.2, L = 19.1;
    m.wall(x0, 0, 21, L, 5.6, .6, arches(L, 5, 2.7, 4.2, { fill: null }), W, { trim: '#d9c6a2' }); m.box(5.35, 0, 18.16, 18.4, 5.2, .06, '#c9b797'); shed(m, x0 - .6, x0 + L + .6, 17.6, 21.7, 5.6, 1.5); for (const x of [x0 + .3, x0 + L - .3]) m.box(x, 0, 19.4, .6, 5.7, 3.4, W); m.wall(-9.2, 0, 18.2, 28.4, 6.4, .5, [2, 26.4].map(x => ({ x, y0: 1.2, w: 1.5, h: 2.9, trim: '#d9c6a2' })).concat([].map(x => ({ x, y0: 0, w: 1.8, h: 3, arch: 0, fill: 'door' }))), W); for (let i = 0; i <= 5; i++) m.solid(x0 + i * L / 5, 20.7, .9, .8, -3, 5);
    for (let i = 0; i < 5; i++) m.wall(x0 + L * (i + .5) / 5 - 1, .02, 18.3, 2, 3.2, .1, [{ x: 1, w: 1.7, h: 2.9, arch: 0, fill: i % 2 ? 'glass' : 'door' }], W);
    m.box(5.35, -.5, 19.8, 20, .55, 4.6, '#a96b50'); m.steps(5.35, 21.9, 14, 2, { y: -.3, rise: .16, color: SANDSTONE });
    for (let i = 0; i < 5; i++) m.wall(-5.2 + i * 4.6, 8.9, 11.6, 1.6, 1.9, .1, [{ x: .8, y0: .1, w: 1.1, h: 1.6 }], W); balcony(m, 5.6, 13.6, -9.5, 7, { roof: true }); m.wall(3.6, 13.7, -9.45, 4, 2.5, .2, [{ x: 1.1, w: 1.2, h: 2.2, fill: 'door' }, { x: 2.9, w: 1.2, h: 2.2, fill: 'door' }], W);
    m.sign(5.35, 4.55, 21.06, 7, .8, lettering('LOBERO THEATRE', { color: '#4a3020', size: .7, spacing: .08 }), { px: 110 }); for (const s of [-1, 1]) m.lamp(5.35 + s * 8.4, 0, 24, 3.2, IRON); m.finish();
}

export const arlington = { name: 'Arlington Theatre', at: [34.424406, -119.70675], heading: 221, y: 28.75, radius: 52, type: 'landmark', replaces: ['w54676718'], build: buildArlington, description: 'A movie palace that opened in May 1931 on the site of the old Arlington Hotel. Edwards and Plunkett, a local firm, designed it in the style of a Spanish village. You reach the hall through an open courtyard off State Street, past a free-standing ticket booth.' };
export const granada = { name: 'Granada Theatre', at: [34.424081, -119.704673], heading: 41, y: 25.95, radius: 48, type: 'landmark', replaces: ['w234951447'], build: buildGranada, description: 'The Granada opened in April 1924. With its tall block of offices on State Street, it was known as Santa Barbara\'s only skyscraper. It is now a hall for music, opera, and dance.' };
export const lobero = { name: 'Lobero Theatre', at: [34.42162, -119.700038], heading: 311, y: 16.1, radius: 34, type: 'landmark', replaces: ['w243609077'], build: buildLobero, description: 'José Lobero opened a theater here in 1873. George Washington Smith and Lutah Maria Riggs designed this building, which replaced his in August 1924. It came through the great earthquake of the next year almost untouched. Look for the tile roofs that climb in steps from the street.' };
