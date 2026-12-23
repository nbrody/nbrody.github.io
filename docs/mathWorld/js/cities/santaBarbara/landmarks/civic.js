/** Museum of Art, Public Library, City Hall, Casa de la Guerra, the Presidio chapel and the railroad station. */
import { Model, DARKWOOD, SANDSTONE, lettering } from '../kit.js';
import { WHITE as W, ROOF, tileRim, shed, arches, balcony, bellWall } from './parts.js';

const Q = Math.PI / 2, ADOBE = '#efe8da';

function buildMuseum(kit) {
    const m = new Model(kit), Z = 64.4, C = '#ddcfb4';
    m.block(-23, 45.5, 25.2, 37.4, -3, 10.6, 'blank', C, { cap: null }); tileRim(m, -35.6, -10.5, 26.6, Z, 10.6, { rise: 1.9, inset: 5 }); m.solid(-23, 45.5, 25.2, 37.6, -4, 11);
    m.block(-38.5, 47.9, 7.8, 20.5, -3, 8.2, 'casaArch', C, { sides: 'fl', cap: null }); tileRim(m, -42.4, -34.8, 37.7, 58.1, 8.2, { rise: 1.1, inset: 2.6 }); m.solid(-38.5, 47.9, 7.8, 20.5, -4, 8);
    m.block(4.8, 46.5, 31.6, 33, -3, 7.4, 'blank', C, { cap: '#cbc6ba' }); m.block(11, 67.8, 19.6, 9.6, -3, 7.4, 'blank', C, { cap: null }); tileRim(m, 1.4, 20.8, 63, 72.6, 7.4, { rise: 1, inset: 2.4 }); m.solid(4.8, 46.5, 31.6, 33, -4, 7); m.solid(11, 67.8, 19.6, 9.6, -4, 7);
    // Front: three tall arches over broad steps, square piers, a balustrade under the tile.
    m.wall(-35.6, 0, Z + .7, 25.2, 9.6, 1.2, [...[-1, 0, 1].map(i => ({ x: 12.6 + i * 4.5, y0: .9, w: 3.1, h: 6.3, fill: 'glass', frame: '#3a3a36' })), ...[2.7, 22.5].map(x => ({ x, y0: 2, w: 1.8, h: 4, arch: 1 }))], C, { trim: '#efe5cf' }); m.box(-23, 9.4, Z, 26, .5, 2, '#efe5cf'); m.box(-23, 7.9, Z + .5, 25.4, .3, 1, '#efe5cf'); m.steps(-23, Z + .8, 15, 6, { rise: .15, run: .42, color: SANDSTONE }); for (const s of [-1, 1]) { m.box(-23 + s * 8.3, 0, Z + 2, 1.3, 1.5, 3, C); m.lathe(-23 + s * 8.3, 1.5, Z + 2.6, [[.3, 0], [.55, .5], [.5, .9], [.3, .95]], '#b2653f', { n: 10 }); m.ball(-23 + s * 8.3, 2.9, Z + 2.6, .6, '#4c6b3a', { bucket: 'matte', n: 8 }); }
    m.sign(-23, 8.35, Z + .74, 15, .85, lettering('SANTA BARBARA MUSEUM OF ART', { color: '#4a3a2a', size: .66, spacing: .08 }), { px: 68 }); m.wall(1.4, 0, 72.7, 19.4, 6.6, .3, [3, 9.7, 16.4].map(x => ({ x, y0: .4, w: 3.2, h: 4.4, arch: 0 })), C); for (const [x, c] of [[-31.6, '#a23c2b'], [-14.4, '#2f5f73']]) m.box(x, 2.4, Z + 1.15, .9, 4.4, .06, c); m.finish();
}

function buildLibrary(kit) {
    const m = new Model(kit), C = '#e6dac2', x0 = -36.2, x1 = 11.5, z0 = -60.2, z1 = -19.4;
    m.block((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, -3, 9.8, 'casaArch', C, { cap: null, sides: 'frb', bays: null }); m.solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, -4, 10); tileRim(m, x0, x1, z0, z1, 9.8, { rise: 4.4, inset: 15, o: 1 });
    m.block(-1.2, -5, 17.6, 29, -3, 6.4, 'casa', C, { cap: '#e9e6de' }); m.solid(-1.2, -5, 17.6, 29, -4, 6);
    // Anapamu Street: the carved and painted portal, and tall arched reading-room windows on each side.
    const L = z1 - z0; m.wall(x0 - .5, 0, z0, L, 9.6, .5, [...[4, 9.4, L - 9.4, L - 4].map(x => ({ x, y0: 1.7, w: 2.7, h: 5.6 }))], C, { rot: -Q, trim: SANDSTONE });
    const pz = (z0 + z1) / 2; m.wall(x0 - 1.4, 0, pz - 5.4, 10.8, 10.9, 1.2, [{ x: 5.4, y0: .5, w: 5, h: 7.6, fill: null }], '#d9c49e', { rot: -Q, trim: '#efe2c6' }); m.box(x0 - .9, 10.9, pz, 1.9, .5, 11.6, '#efe2c6'); m.wall(x0 - .75, 0, pz - 2.6, 5.2, 8.4, .2, [{ x: 2.6, y0: .5, w: 2.4, h: 3.8, arch: 0, fill: 'door' }], '#7f8f87', { rot: -Q });
    m.sign(x0 - .8, 5, pz, 4.6, 2.6, (g, w, h) => { g.fillStyle = '#3f6f8a'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9b566'; for (let i = 0; i < 9; i++) { g.save(); g.translate(w / 2, h); g.rotate((i - 4) * .3); g.fillRect(-3, -h, 6, h * .5); g.restore(); } g.fillStyle = '#e9dcc0'; for (const s of [.28, .72]) { g.beginPath(); g.arc(w * s, h * .42, h * .13, 0, 7); g.fill(); g.fillRect(w * s - h * .15, h * .55, h * .3, h * .45); } g.fillStyle = '#a5402f'; g.fillRect(w * .42, h * .5, w * .16, h * .5); }, { rot: -Q, px: 90 });
    for (const s of [-1, 1]) { m.box(x0 - 1.7, 8.6, pz + s * 4.1, .5, 1.5, .8, '#cdb68c'); m.lamp(x0 - 3.6, 0, pz + s * 5.6, 3.4); } m.steps(x0 - 1.4, pz, 8, 3, { rot: -Q, rise: .15, color: SANDSTONE });
    m.sign(x0 - 1.42, 8.75, pz, 8.4, .8, lettering('PUBLIC LIBRARY', { color: '#5a4530', size: .72, spacing: .1 }), { rot: -Q, px: 90 }); m.finish();
}

function buildCityHall(kit) {
    const m = new Model(kit), x0 = -24.8, x1 = 9.8, L = x1 - x0, Z = -5.3, c = (x0 + x1) / 2;
    m.block(c, Z - 7.9, L, 14.2, -3, 8.2, 'casa', W, { cap: null, sides: 'lrb' }); m.roof(c, Z - 7.6, L, 14.8, 8.2, 3, { axis: 'x', hip: true, color: ROOF, o: .9 }); m.solid(c, Z - 7.6, L, 14.8, -4, 9); m.block(-6.5, -30, 14.8, 21, -3, 8, 'casa', W, { cap: '#dcd8ce' }); m.block(-19.4, -22.6, 10.6, 7, -3, 8.2, 'casa', W, { cap: null }); m.roof(-19.4, -22.6, 10.6, 7.4, 8.2, 2, { axis: 'z', color: ROOF }); m.solid(-6.5, -30, 14.8, 21, -4, 8);
    m.wall(x0, 0, Z, L, 8.2, .6, [{ x: 8.2, y0: 0, w: 3, h: 4.2, fill: 'door', trimW: .4 }, ...[2.6, 13.6, 18.2, 22.8, 27.4, 32].map(x => ({ x, y0: 1, w: 1.5, h: 2.5, arch: 0 })), ...[2.6, 13.6, 18.2, 22.8, 27.4, 32].map(x => ({ x, y0: 4.9, w: 1.3, h: 2.2, arch: x > 13 && x < 28 ? 1 : 0 })), { x: 8.2, y0: 4.9, w: 1.6, h: 2.5, fill: 'door' }], W, { trim: '#dccaa6' });
    balcony(m, x0 + 8.2, 4.75, Z, 4.6); balcony(m, x0 + 20.5, 4.75, Z, 11, { roof: true }); m.sign(x0 + 8.2, 7.45, Z + .03, 3.6, .55, lettering('CITY HALL', { color: '#3f2d1f', size: .75, spacing: .1 }), { px: 130 }); m.steps(x0 + 8.2, Z, 4.4, 3, { rise: .14, color: SANDSTONE });
    // De la Guerra Plaza: flagpoles at the lawn's edge and a low plaque stone.
    for (let i = 0; i < 3; i++) { const z = 16 + i * 3.2, y = m.ground(-15, z); m.cyl(-15, y, z, .08, .05, 9.5, '#d8d9d6', { n: 6, bucket: 'gloss' }); m.box(-13.9, y + 8, z, 2.1, 1.3, .04, ['#a8322d', '#f2eee4', '#2b3a66'][i], { bucket: 'matte' }); } m.finish();
}

/** U-shaped adobe of 1818-28 around a court open to the street, with a deep porch on three sides. */
function buildCasa(kit) {
    const m = new Model(kit), wing = (x, z, w, d, axis) => { m.block(x, z, w, d, -3, 3.7, 'blank', ADOBE, { cap: null }); m.roof(x, z, w, d, 3.7, 1.7, { axis, color: '#a8643f', o: .5, gable: ADOBE }); m.solid(x, z, w, d, -4, 4); };
    wing(-57.5, 3, 37, 6.4, 'x'); wing(-71, 23, 7.4, 46, 'z'); wing(-56, 43.6, 33, 7.4, 'x');
    m.slope([[-39, 2.9, 9], [-64, 2.9, 9], [-64, 3.7, 6.2], [-39, 3.7, 6.2]], '#a8643f'); m.slope([[-64.4, 2.9, 9], [-64.4, 2.9, 37], [-67.3, 3.7, 37], [-67.3, 3.7, 9]], '#a8643f'); m.slope([[-64, 2.9, 37], [-39.4, 2.9, 37], [-39.4, 3.7, 40], [-64, 3.7, 40]], '#a8643f');
    for (let i = 0; i < 9; i++) for (const z of [9, 37]) m.box(-40 - i * 3, -.2, z, .22, 3.1, .22, DARKWOOD); for (let i = 1; i < 10; i++) m.box(-64.4, -.2, 9 + i * 2.8, .22, 3.1, .22, DARKWOOD);
    const doors = (x, z, rot, n, step) => { for (let i = 0; i < n; i++) { const a = i * step, px = x + a * Math.cos(rot), pz = z - a * Math.sin(rot); m.wall(px, 0, pz, 1.2, 2.3, .06, [{ x: .6, w: .95, h: 2.1, arch: 0, fill: i % 2 ? 'glass' : 'door', color: '#3d5c4c' }], ADOBE, { rot }); } }; doors(-62, 6.25, 0, 7, 3.2); doors(-67.2, 34, Q, 8, 3); doors(-42, 39.85, Math.PI, 7, 3.2); m.box(-52, -.5, 23, 25, .52, 28, '#b49472'); m.deck([[-64, 9], [-39.5, 9], [-39.5, 37], [-64, 37]], .02);
    m.cyl(-52, 0, 23, 1.3, 1.3, .75, '#bda482', { n: 8 }); m.cyl(-52, .6, 23, 1.05, 1.05, .16, '#4a7f84', { n: 8, bucket: 'gloss' }); m.finish();
}

/** Reconstructed chapel of the royal presidio, whitewashed adobe with a stepped gable and three bells. */
function buildPresidio(kit) {
    const m = new Model(kit), g = '#a45f3e'; m.block(0, -17, 10.6, 32.6, -3, 6.6, 'blank', ADOBE, { cap: null }); m.roof(0, -16.8, 10.6, 32.4, 6.6, 3, { axis: 'z', color: g, o: .6, gable: ADOBE }); m.solid(0, -16.5, 10.6, 33, -4, 8);
    m.wall(-5.9, 0, .5, 11.8, 9, 1, [{ x: 5.9, y0: 0, w: 2.5, h: 3.7, arch: .9, fill: 'door', color: '#6b3b26' }, { x: 5.9, y0: 5.2, w: 1.2, h: 1.5, arch: 0 }], ADOBE, { top: [[0, 6.6], [1.1, 6.6], [1.1, 7.6], [2.6, 7.6], [2.6, 8.9], [4, 8.9], [5.9, 10.6], [7.8, 8.9], [9.2, 8.9], [9.2, 7.6], [10.7, 7.6], [10.7, 6.6], [11.8, 6.6]], trim: '#b5674a' });
    m.box(0, 0, .56, 11.9, .9, .08, '#a55a43'); m.bar([0, 10.6, 0], [0, 12, 0], .05, DARKWOOD); m.bar([-.4, 11.5, 0], [.4, 11.5, 0], .05, DARKWOOD); bellWall(m, -8.6, 0, -1, 4.6, 6.4, .8, [[-1.1, 3.4, .95, 1.4], [1.1, 3.4, .95, 1.4], [0, 5, .7, 1]], ADOBE);
    // Low quarters on both sides of the chapel, with a plain post porch facing the parade ground.
    for (const [x, w] of [[-26, 40.4], [13.4, 16]]) { m.block(x, -7.2, w, 8, -3, 3.5, 'blank', ADOBE, { cap: null }); m.roof(x, -7.2, w, 8, 3.5, 2, { axis: 'x', color: g, o: .5, gable: ADOBE }); m.solid(x, -7.2, w, 8, -4, 4); shed(m, x - w / 2, x + w / 2, -3.2, -.8, 2.8, .7, g); for (let i = 0; i <= w / 3.2; i++) m.box(x - w / 2 + .3 + i * 3.2, -.4, -1, .2, 3.2, .2, DARKWOOD); for (let i = 0; i < w / 6.4 - .5; i++) { m.wall(x - w / 2 + 2 + i * 6.4, 0, -3.12, 1.3, 2.3, .06, [{ x: .65, w: 1, h: 2.1, arch: 0, fill: 'door' }], ADOBE); m.wall(x - w / 2 + 4.8 + i * 6.4, .9, -3.12, 1.1, 1.2, .06, [{ x: .55, y0: .1, w: .85, h: 1, arch: 0 }], ADOBE); } }
    m.block(-29, -24, 9, 26, -3, 3.7, 'blank', ADOBE, { cap: null }); m.roof(-29, -24, 9, 26, 3.7, 2, { axis: 'z', color: g, gable: ADOBE }); m.solid(-29, -24, 9, 26, -4, 4); m.finish();
}

/** Southern Pacific station of 1902: Mission Revival, curved gables and deep arcades. */
function buildStation(kit) {
    const m = new Model(kit), Y = '#e9dcc3', T = [[0, 5.6], [2, 5.6], [2.4, 6.6], [3.6, 7.2], [4.4, 8.4], [6, 9.2], [8, 9.5], [10, 9.2], [11.6, 8.4], [12.4, 7.2], [13.6, 6.6], [14, 5.6], [16, 5.6]];
    m.block(0, 0, 29, 11.4, -2, 5.6, 'casaArch', Y, { cap: null }); m.roof(0, 0, 29, 11.4, 5.6, 3.1, { axis: 'x', color: '#a8573c', o: .4, gable: Y }); m.solid(0, 0, 29, 11.4, -3, 7);
    for (const [r, s] of [[0, 1], [Math.PI, -1]]) { const x = s * -8; m.wall(x, 0, s * 6.1, 16, 5.6, .6, [{ x: 8, y0: 0, w: 2.6, h: 3.6, fill: 'door' }, ...[3, 13].map(q => ({ x: q, y0: 1, w: 2, h: 2.7 })), { x: 8, y0: 5.9, w: 1.7, h: 1.7, arch: 1 }], Y, { rot: r, top: T, trim: '#cda780' }); const c = lettering('SANTA BARBARA', { color: '#5a3826', size: .7, spacing: .1 }); m.sign(0, 4.55, s * 6.16, 7, .7, c, { rot: r, px: 100 }); }
    for (const s of [-1, 1]) { const cx = s * 22; m.roof(cx, 0, 15, 13.6, 4.7, 2.5, { axis: 'x', hip: true, color: '#a8573c', o: .9 }); m.wall(cx - 7.5, 0, 6.8, 15, 4.7, .7, arches(15, 4, 2.8, 3.7, { fill: null }), Y); m.wall(cx + 7.5, 0, -6.8, 15, 4.7, .7, arches(15, 4, 2.8, 3.7, { fill: null }), Y, { rot: Math.PI }); m.wall(cx + s * 7.5, 0, s * 6.8, 13.6, 4.7, .7, arches(13.6, 3, 3.1, 3.8, { fill: null }), Y, { rot: s * Q }); m.box(cx, 4.4, 0, 14.6, .2, 13, '#6d543d'); for (let i = 0; i <= 4; i++) for (const z of [-6.5, 6.5]) m.solid(cx - 7.2 + i * 3.6, z, .8, .7, -2, 4); }
    m.box(0, -.7, 0, 62, .75, 19, '#a56a50'); m.finish();
}

export const museumOfArt = { name: 'Santa Barbara Museum of Art', at: [34.4236, -119.7034], heading: 41, y: 23.3, replaces: ['w234948900'], build: buildMuseum };
export const library = { name: 'Public Library', at: [34.4236, -119.7034], heading: 41, y: 24.1, replaces: ['w234948893'], build: buildLibrary };
export const cityHall = { name: 'City Hall', at: [34.42015, -119.69865], heading: 41, y: 11.5, replaces: ['w243609094'], build: buildCityHall };
export const casaDeLaGuerra = { name: 'Casa de la Guerra', at: [34.42015, -119.69865], heading: 41, y: 13.4, replaces: ['w243609086', 'w542687698'], build: buildCasa };
export const presidio = { name: 'El Presidio chapel', at: [34.422633, -119.698728], heading: 304.7, y: 17, radius: 40, type: 'landmark', replaces: ['w243688409'], build: buildPresidio, description: 'Spain founded this fort in April 1782, the last of its four along the coast of California. The chapel is a modern reconstruction in the original style. El Cuartel, across the street, dates from 1788 and is the oldest building in the city.' };
export const station = { name: 'Railroad Station', at: [34.413653, -119.692799], heading: 162, y: 4.95, radius: 44, type: 'landmark', replaces: ['w242894955'], build: buildStation, description: 'A Mission Revival station from the early 1900s, by the local architect Francis W. Wilson. Look for the curved gables and the open arcades at each end. Passenger trains still stop here, a short walk from the beach.' };
