/**
 * UC Santa Barbara landmarks. The campus grid is aligned with the compass, so every model here uses heading 0
 * and an origin on the map: x east, z south, y above the local ground.
 */
import * as THREE from 'three';
import { chalkTexture, chalkDescription } from '../../../shared/chalkboards.js';
import { Model, DARKWOOD, IRON, lettering } from '../../santaBarbara/kit.js';

const Q = Math.PI / 2, TAN = '#d9ccb4', PALE = '#e6dcc9', STONE = '#d3b996';

/** Storke Tower: 53 m, four corner piers with ribbed panels between them and an open bell chamber near the top. */
function buildStorke(kit) {
    const m = new Model(kit), H = 53.4, s = 3.45, bell = 40.5;
    m.box(0, -2, 0, 5.5, bell + 2, 5.5, '#c6b89e'); for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * (s - .75), -2, b * (s - .75), 1.5, H, 1.5, TAN);
    for (let k = 0; k < 4; k++) {
        const r = k * Q, c = Math.cos(r), q = Math.sin(r), at = (a, d) => [a * c + d * q, -a * q + d * c]; for (const a of [-1.25, 0, 1.25]) { const [x, z] = at(a, 2.95); m.box(x, 3.6, z, .5, H - 6.4, .55, TAN, { rot: r }); }
        for (let i = 0; i < 12; i++) for (const a of [-.62, .62]) { const [x, z] = at(a, 2.78); m.box(x, 5 + i * 2.9, z, .34, 1.5, .05, '#2a2823', { rot: r }); } for (const y of [3.2, bell - .3, H - 3]) { const [x, z] = at(0, 2.95); m.box(x, y, z, 5.6, .7, .8, PALE, { rot: r }); } for (let i = 0; i < 7; i++) { const [x, z] = at(0, 2.6); m.box(x, bell + 1 + i * 1.3, z, 4.6, .16, .5, '#a99c84', { rot: r }); }
        const [dx, dz] = at(0, 2.8); m.box(dx, 0, dz, 1.3, 2.5, .1, '#4b4035', { rot: r });
    }
    m.box(0, H - 2.4, 0, 7.4, .9, 7.4, PALE); m.box(0, H - 1.5, 0, 6.2, 1.1, 6.2, TAN); m.box(0, bell, 0, 5, .3, 5, '#6d6252');
    for (let i = 0; i < 9; i++) { const y = bell + 1.8 + (i / 3 | 0) * 3, x = -1.4 + i % 3 * 1.4, w = .75 - (i / 3 | 0) * .17; m.lathe(x, y, 0, [[w, 0], [w * .82, w * .5], [w * .6, w * 1.3], [.04, w * 1.55]], '#7c7a55', { n: 12, bucket: 'gloss' }); } m.solid(0, 0, 7, 7, -4, H); m.finish();
}

/** Campbell Hall: a drum ringed with tall slim arches under a shallow conical roof. */
function buildCampbell(kit) {
    const m = new Model(kit), R = 23.6, n = 28, H = 8.6; m.cyl(0, -2, 0, R - 2.4, R - 2.4, H + 2, '#c9b18f', { n: 48 });
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, w = 2 * R * Math.sin(Math.PI / n), x = R * Math.sin(a) - w / 2 * Math.cos(a), z = R * Math.cos(a) + w / 2 * Math.sin(a); m.wall(x, 0, z, w + .02, H, .55, [{ x: w / 2, y0: .01, w: w - 1, h: H - 1.3, arch: 1, fill: null }], PALE, { rot: a }); if (i % 7 === 0) { const q = R - 2.36; m.box(q * Math.sin(a), 0, q * Math.cos(a), 3.4, 3, .12, '#5a4433', { rot: a }); } else if (i % 7 !== 3) { const q = R - 2.36; m.box(q * Math.sin(a), 1, q * Math.cos(a), .9, 5, .1, '#3b4142', { rot: a }); } }
    m.lathe(0, H, 0, [[R + .5, -.1], [R + .5, .75], [R - .4, .8], [R * .6, 1.9], [4.5, 2.7], [4.4, 3.4], [.01, 3.8]], '#cfc6b3', { n: 56 }); const ring = []; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832; ring.push([(R - .2) * Math.cos(a), (R - .2) * Math.sin(a)]); } m.solidRing(ring, -4, 9); m.finish();
}

/** Davidson Library's eight-story tower (1967): deep vertical fins the full height of the shaft. */
function buildLibraryTower(kit) {
    const m = new Model(kit), x0 = -32, x1 = 32, z0 = -11.2, z1 = 11.2, H = 28; m.block(0, 0, 64, 22.4, -2, H - 2.2, 'campusBands', '#cfc3ad', { cap: '#c7c2b6', floor: 3.4 });
    for (const s of [-1, 1]) for (let i = 0; i <= 30; i++) m.box(x0 + .5 + i * 2.1, 4.2, s * (z1 + .45), .42, H - 6.6, 1.1, PALE); for (const s of [-1, 1]) for (let i = 0; i <= 10; i++) m.box(s * (x1 + .45), 4.2, z0 + .7 + i * 2.1, 1.1, H - 6.6, .42, PALE);
    for (const [y, h, e] of [[3.4, .9, 2.4], [H - 2.6, 2.3, 2.6]]) m.box(0, y, 0, 64 + e, h, 22.4 + e, PALE); m.block(4, 0, 26, 11, H - .5, H + 2.8, 'blank', TAN); for (let i = 0; i < 16; i++) for (const s of [-1, 1]) m.box(x0 + 2 + i * 4, -1, s * (z1 + .5), .8, 4.6, .9, PALE); m.solid(0, 0, 65, 24, -4, H); m.sign(0, 26, 12.55, 24, 1.3, lettering('DAVIDSON LIBRARY', { color: '#6b5a45', size: .75, spacing: .2, font: 'Helvetica, Arial, sans-serif' }), { px: 42 }); m.finish();
}

/** Kohn Hall, home of the Kavli Institute for Theoretical Physics: warm stucco, square windows, round tower at the bluff. */
function buildKohn(kit) {
    const m = new Model(kit), ring = m.footprint('w221242056'), C = '#d9ab82', D = '#b8674a'; m.prism(ring, -2, 7.4, 'casa', C, { cap: '#a85f42', cover: -2, floor: 3.6 }); m.solidRing(ring, -4, 8);
    const r = ring; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 3.4) continue; const rot = -Math.atan2(b[1] - a[1], b[0] - a[0]); m.box((a[0] + b[0]) / 2, 7.1, (a[1] + b[1]) / 2, L + .5, .55, .8, '#efe0c8', { rot }); m.box((a[0] + b[0]) / 2, -1, (a[1] + b[1]) / 2, L + .1, 2, .24, D, { rot }); }
    const x = 33, z = -12, n = 16; m.cyl(x, -2, z, 5.3, 5.3, 13.4, C, { n: 28 }); m.cyl(x, 6.9, z, 5.55, 5.55, .5, '#efe0c8', { n: 28 }); m.cyl(x, 11.2, z, 5.7, 5.7, .5, '#efe0c8', { n: 28 }); m.spire(x, 11.7, z, 6.1, 3.1, D, { n: 24, rot: 0 }); for (let i = 0; i < n; i++) { const a = i / n * 6.283; for (const y of [1.2, 4.2, 8.2]) m.box(x + 5.3 * Math.sin(a), y, z + 5.3 * Math.cos(a), 1.05, 1.5, .1, '#33424a', { rot: a }); } m.finish();
}

/** The bicycle tunnel under Ocean Road that joins campus to Pardall Road. */
function buildTunnel(kit) {
    const m = new Model(kit), len = 34, C = '#cbbfa8', y = 3.1, w = 9.4; m.box(0, y, 0, len, .7, w + 1.4, C); for (const s of [-1, 1]) { m.box(0, -1.4, s * w / 2, len, y + 1.6, .6, C); m.solid(0, s * w / 2, len, .8, -4, y); m.box(0, y + .7, 0, .01, .01, .01, C); }
    for (const s of [-1, 1]) { m.wall(s * len / 2, 0, s * (w / 2 + 2.2), w + 4.4, 4.7, .5, [{ x: w / 2 + 2.2, y0: 0, w: w - .4, h: 3.1, arch: .16, fill: null }], C, { rot: s * Q }); m.sign(s * (len / 2 + .03), 3.4, 0, 7, .9, lettering('PARDALL TUNNEL', { color: '#27496b', size: .72, spacing: .1, font: 'Helvetica, Arial, sans-serif' }), { rot: s * Q, px: 80 }); m.railing([[s * (len / 2 - .2), 4.7, -w / 2 - 2], [s * (len / 2 - .2), 4.7, w / 2 + 2]], 1.05, IRON); }
    m.deck([[-len / 2, -w / 2 - .7], [len / 2, -w / 2 - .7], [len / 2, w / 2 + .7], [-len / 2, w / 2 + .7]], y + .7);
    // Student mural panels along both walls.
    const paint = seed => (g, W, H) => { let s = seed; const r = () => (s = s * 16807 % 2147483647) / 2147483647, col = ['#2d6f8f', '#e0a03a', '#c4513a', '#3f8a63', '#f0e3c4', '#5b4a7d']; g.fillStyle = col[seed % 6]; g.fillRect(0, 0, W, H); for (let i = 0; i < 14; i++) { g.fillStyle = col[r() * 6 | 0]; g.beginPath(); const x = r() * W; g.moveTo(x - 90 * r(), H); g.bezierCurveTo(x - 60, H * r(), x + 40, H * r(), x + 160 * r(), H * r()); g.lineTo(x + 120, H); g.fill(); g.beginPath(); g.arc(r() * W, r() * H * .7, 8 + r() * 34, 0, 7); g.fill(); } };
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.sign(-12 + i * 8, .35, s * (w / 2 - .33), 7.6, 2.3, paint(11 + i * 7 + (s > 0 ? 3 : 0)), { rot: s > 0 ? Math.PI : 0, px: 40 }); for (let i = 0; i < 4; i++) m.box(-12 + i * 8, y - .08, 0, 2.4, .08, .4, '#fff4d6'); m.finish();
}

/** Henley Gate: a low curved wall of sandstone lettering beside the east entrance roundabout, with a stone pier at each end. */
function buildHenley(kit) {
    const m = new Model(kit), R = 17, n = 12, a0 = -.42, a1 = .42; for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + .5) / n, L = R * (a1 - a0) / n; m.box(R * Math.sin(a), -1, R * (Math.cos(a) - 1), L + .06, 4, 1, STONE, { style: 'sandstone', rot: a }); m.box(R * Math.sin(a), 3, R * (Math.cos(a) - 1), L + .1, .3, 1.35, PALE, { rot: a }); }
    const t = 'UC SANTA BARBARA'.split(''); t.forEach((c, i) => { if (c === ' ') return; const a = a0 * .86 + (a1 - a0) * .86 * (i + .5) / t.length, r = R + .53; m.sign(r * Math.sin(a), 1.2, r * Math.cos(a) - R, .8, 1.1, lettering(c, { color: '#2e4a63', size: .95 }), { rot: a, px: 80 }); });
    for (const a of [a0 - .06, a1 + .06]) { const x = R * Math.sin(a), z = R * (Math.cos(a) - 1); m.box(x, -1, z, 2.1, 6.4, 2.1, STONE, { style: 'sandstone', rot: a }); m.box(x, 5.4, z, 2.6, .4, 2.6, PALE, { rot: a }); m.spire(x, 5.8, z, 1.5, .8, '#b0603f', { rot: Math.PI / 4 - a }); m.solid(x, z, 2.2, 2.2, -2, 6); } m.solid(0, -.4, 14, 1.6, -2, 3.4); m.finish();
}

/** Cloister bay and nameplate at South Hall, with two outdoor chalkboards beside the Mathematics Department's building. */
function buildSouthHall(kit) {
    const m = new Model(kit), board = (x, z, rot, topic) => {
        const y = m.ground(x, z), c = Math.cos(rot), s = Math.sin(rot); for (const a of [-1.45, 1.45]) m.box(x + a * c, y - .3, z - a * s, .12, 3.05, .12, DARKWOOD, { rot }); m.box(x, y + .95, z, 2.95, 1.8, .1, DARKWOOD, { rot }); m.box(x + .1 * s, y + .86, z + .1 * c, 2.8, .07, .22, DARKWOOD, { rot });
        const f = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.6), new THREE.MeshStandardMaterial({ map: chalkTexture(topic), roughness: .95 })); f.position.set(x + .065 * s, y + 1.86, z + .065 * c); f.rotation.y = rot; kit.group.add(f); m.solid(x, z, 3, .3, y - 1, y + 3, false, rot);
        const [wx, wz] = m.world(x + 2 * s, z + 2 * c); kit.world.addPlace({ name: `Chalkboard: ${topic}`, x: wx, z: wz, y: kit.origin.y + y, radius: 5, type: 'math', description: chalkDescription(topic) });
    };
    board(-6, 60, 0, 'Geometry'); board(2, 60, 0, 'Algebra'); m.box(-2, -.4, 62, 4.6, 1.5, .5, STONE, { style: 'sandstone' }); m.sign(-2, .62, 62.27, 4.2, .7, lettering('SOUTH HALL', { color: '#4a3c2e', size: .7, spacing: .15, font: 'Helvetica, Arial, sans-serif' }), { px: 110 }); m.finish();
}

const at = [34.414, -119.8489], here = (x, z) => [at[0] - z / 110929.8952, at[1] + x / 91934.2727];
export const storke = { name: 'Storke Tower', at: here(46.5, 150.5), heading: 0, y: 12.7, radius: 42, type: 'landmark', replaces: ['w221236165'], build: buildStorke, description: 'At 175 feet, the tallest building on campus and the tallest in the Santa Barbara area. It was dedicated in September 1969. The bell chamber near the top holds a carillon of 61 bells, played by hand from a wooden keyboard. The pond at its foot was once a plain reflecting pool.' };
export const campbell = { name: 'Campbell Hall', at: here(334, -252.5), heading: 0, y: 16.1, radius: 34, type: 'landmark', replaces: ['w221241233'], build: buildCampbell, description: 'A round lecture hall with 860 seats on a single level. The stage inside is an ordinary one, in spite of the building\'s shape. Classes meet here by day, and films, concerts, and talks fill it in the evening.' };
export const davidson = { name: 'Davidson Library', at: here(315, 52.2), heading: 0, y: 15.5, radius: 48, type: 'landmark', replaces: ['w221409865'], build: buildLibraryTower, description: 'The university\'s main library. The tall block with vertical fins holds floor after floor of open shelves. Lower wings spread out to the north and south.' };
export const kohn = { name: 'Kohn Hall', at: here(773, -38), heading: 0, y: 15.7, radius: 40, type: 'landmark', replaces: ['w221242056'], build: buildKohn, description: 'The home of the Kavli Institute for Theoretical Physics, designed by Michael Graves in 1994 and enlarged ten years later. The institute itself began in 1979. The building is named for its founding director, Walter Kohn, who won the Nobel Prize in Chemistry in 1998.' };
export const tunnel = { name: 'Pardall Tunnel', at: here(-404, 99), heading: 0, y: 13.75, radius: 26, type: 'landmark', build: buildTunnel, description: 'The main bicycle route between campus and Isla Vista passes under Ocean Road here. Between classes it carries a steady stream of riders. Keep to the right.' };
export const henleyGate = { name: 'Henley Gate', at: here(951, -163), heading: 235, radius: 30, type: 'landmark', build: buildHenley, description: 'The east entrance to the university. It is named for Jeff Henley, who graduated in 1966, and Judy Henley, who gave the gate its original design idea.' };
export const southHall = { name: 'South Hall', at: here(126, 26), heading: 0, y: 15.2, build: buildSouthHall };
