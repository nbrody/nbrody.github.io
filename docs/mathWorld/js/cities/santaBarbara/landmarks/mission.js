/** Old Mission Santa Barbara: church of 1820 (front rebuilt 1950-53 to the same design), convento arcade, fountain and lavadero. */
import * as THREE from 'three';
import { Model, CLAY, openingPath } from '../kit.js';

const WALL = '#eadcc3', STONE = '#d6c2a4', PINK = '#cf9680', ROSE = '#c07f6c', DOME = '#c9836e', OLD = '#cdb796', TILE_RED = '#b3664a';

/** One twin tower, centered on its base. Three stages, stepped, with open arches and a ribbed dome. */
function tower(m, x, z) {
    const B = 6.2; m.box(x, -3, z, B, 13.6, B, WALL); m.box(x, -3, z, B + .3, 3.8, B + .3, STONE);
    for (const [y, w, h, c] of [[.8, B + .36, .2, PINK], [8.9, B + .3, .22, PINK], [10.5, B + .5, .3, STONE], [10.8, B + .9, .26, PINK], [11.06, B + .5, .24, STONE]]) m.box(x, y, z, w, h, w, c);
    // Small oval windows in the solid stage.
    for (const [dx, dz, r] of [[0, B / 2, 0], [B / 2, 0, Math.PI / 2], [-B / 2, 0, -Math.PI / 2]]) for (const y of [4.6, 7.6]) { const ring = new THREE.TorusGeometry(.42, .12, 6, 18); ring.scale(1, 1.25, 1); ring.rotateY(r); ring.translate(x + dx * 1.01, y, z + dz * 1.01); m.geo(ring, PINK); const pane = new THREE.CircleGeometry(.42, 16); pane.scale(1, 1.25, 1); pane.rotateY(r); pane.translate(x + dx * 1.012, y, z + dz * 1.012); m.geo(pane, '#2a2320'); }
    const stage = (y, w, h, ow, oh) => {
        const t = .75, c = w * .16, q = w / 2; m.box(x, y - .02, z, w - .3, .1, w - .3, '#8b7a66');
        for (let k = 0; k < 4; k++) { const r = k * Math.PI / 2, co = Math.cos(r), s = Math.sin(r), L = w - 2 * c, at = (a, d) => [x + a * co + d * s, z - a * s + d * co], [wx, wz] = at(-L / 2, q); m.wall(wx, y, wz, L, h, t, [{ x: L / 2, y0: .55, w: ow, h: oh, fill: null }], WALL, { rot: r, trim: PINK });
            const [cx, cz] = at(q - c * .72, q - c * .72); m.box(cx, y, cz, c * 1.42, h, .8, WALL, { rot: r + Math.PI / 4 }); const [px, pz] = at(q - c * .5, q - c * .5); m.cyl(px, y, pz, .16, .15, h - .3, PINK, { n: 8 }); const [bx, bz] = at(0, q - .3); m.box(bx, y, bz, L * .9, .5, .5, WALL, { rot: r }); }
        for (const [dy, e, hh, col] of [[h - .1, .3, .22, STONE], [h + .12, .7, .24, PINK], [h + .36, .3, .2, STONE]]) m.box(x, y + dy, z, w + e, hh, w + e, col);
    };
    stage(11.3, 5.5, 4.5, 1.75, 3.1); stage(16.35, 4.4, 3.8, 1.35, 2.6);
    for (const [y, q] of [[11.3, 2.75], [16.35, 2.35]]) for (const a of [-1, 1]) for (const b of [-1, 1]) { m.cyl(x + a * q, y, z + b * q, .3, .2, .55, STONE, { n: 8 }); m.ball(x + a * q, y + .75, z + b * q, .24, PINK, { n: 8 }); }
    // Bells hang in both open stages.
    for (const [y, r] of [[13.2, .55], [17.9, .42]]) m.lathe(x, y, z, [[r * 1.15, 0], [r, .12], [r * .75, r], [r * .55, r * 1.6], [.05, r * 1.75]], '#5d5a44', { bucket: 'gloss', n: 12 }).bar([x - 1.6, y + r * 1.8, z], [x + 1.6, y + r * 1.8, z], .07, '#4a3424');
    m.cyl(x, 20.7, z, 2.05, 2.05, .8, WALL, { n: 8, rot: Math.PI / 8 }); m.cyl(x, 21.5, z, 2.3, 2.3, .2, PINK, { n: 8, rot: Math.PI / 8 });
    const dome = []; for (let i = 0; i <= 9; i++) { const a = i / 9 * 1.45; dome.push([1.98 * Math.cos(a), 1.95 * Math.sin(a)]); } m.lathe(x, 21.7, z, dome, DOME, { n: 24 });
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .39; for (let k = 0; k < 5; k++) { const p = t => { const e = t / 5 * 1.42; return [x + 2.0 * Math.cos(e) * Math.cos(a), 21.7 + 1.98 * Math.sin(e), z + 2.0 * Math.cos(e) * Math.sin(a)]; }; m.bar(p(k), p(k + 1), .07, STONE, { n: 5 }); } }
    m.cyl(x, 23.55, z, .55, .5, .9, WALL, { n: 8 }); m.cyl(x, 24.45, z, .66, .62, .14, PINK, { n: 8 }); m.ball(x, 24.6, z, .5, DOME, { n: 12 }); m.bar([x, 25, z], [x, 26.5, z], .05, '#2b2b2b', { n: 4 }); m.bar([x - .38, 26, z], [x + .38, 26, z], .05, '#2b2b2b', { n: 4 });
}

function statue(m, x, y, z, s = 1) { m.lathe(x, y, z, [[.34 * s, 0], [.3 * s, .5 * s], [.2 * s, 1.05 * s], [.24 * s, 1.25 * s], [.08 * s, 1.45 * s]], '#e9dcc4', { n: 9 }); m.ball(x, y + 1.6 * s, z, .15 * s, '#e9dcc4', { n: 8 }); m.bar([x, y + 1.15 * s, z], [x + .42 * s, y + 1.35 * s, z + .1], .06 * s, '#e9dcc4', { n: 5 }); }

function church(m) {
    const W = 13.5, z = 0;
    m.wall(-W / 2, 0, z, W, 10.7, 1.4, [{ x: W / 2, y0: 0, w: 2.7, h: 4.7, arch: 1, fill: 'door', color: '#5a3a26', trim: STONE, trimW: .4 }, { x: W / 2, y0: 6.1, w: 1.5, h: 1.5, arch: 1, fill: 'glass', trim: PINK, mull: [1, 1] }], WALL); m.box(0, -3, -.7, W, 3, 1.4, STONE);
    // Lower half of the round window: the opening above gives the upper arch, this ring completes it.
    const ring = new THREE.TorusGeometry(.98, .17, 8, 28); ring.translate(0, 6.85, .06); m.geo(ring, PINK); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; m.bar([Math.cos(a) * 1.05, 6.85 + Math.sin(a) * 1.05, .1], [Math.cos(a) * 1.42, 6.85 + Math.sin(a) * 1.42, .1], .1, STONE, { n: 5 }); }
    // Six engaged Ionic columns after Vitruvius, on tall pedestals.
    m.box(0, 0, .18, W, .35, .5, STONE);
    for (const x of [-6.05, -4.1, -2.35, 2.35, 4.1, 6.05]) {
        m.box(x, 0, .25, 1.12, 1.5, .85, STONE); m.box(x, 1.5, .25, 1.24, .16, .98, PINK); m.cyl(x, 1.66, .28, .52, .46, .22, STONE); m.cyl(x, 1.88, .28, .43, .37, 6.35, PINK, { n: 18 });
        m.cyl(x, 8.2, .28, .4, .52, .22, STONE); for (const s of [-1, 1]) { const v = new THREE.CylinderGeometry(.23, .23, .95, 12); v.rotateX(Math.PI / 2); v.translate(x + s * .43, 8.42, .3); m.geo(v, STONE); } m.box(x, 8.55, .28, 1.16, .16, 1, STONE);
    }
    m.box(0, 8.7, .22, W + .1, .5, .9, STONE); m.box(0, 9.2, .15, W, .75, .75, WALL);
    // Greek fret along the frieze.
    const n = 15, u = W / n; for (let i = 0; i < n; i++) { const x = -W / 2 + (i + .5) * u, k = .07; for (const [a, b, w, h] of [[-.0, .1, .78, k], [-.34, .1, k, .5], [0, .55, .74, k], [.3, .27, k, .33], [.08, .26, .46, k]]) m.box(x + a * u, 9.2 + b, .54, w === k ? k : w * u, h, .05, ROSE); }
    m.box(0, 9.95, .3, W + .5, .2, 1.1, STONE); m.box(0, 10.15, .38, W + .9, .22, 1.35, PINK); m.box(0, 10.37, .3, W + .6, .12, 1.2, STONE);
    // Pediment with St. Barbara in the niche, and the stepped gable behind it.
    const tri = new THREE.Shape(); tri.moveTo(-6.9, 0); tri.lineTo(6.9, 0); tri.lineTo(0, 2.75); tri.closePath(); tri.holes.push(openingPath(new THREE.Path(), { x: 0, y0: .35, w: .95, h: 1.55 })); m.plate(tri, 0, 10.45, -.35, .8, WALL); m.box(0, 10.6, -.4, 1.4, 2, .2, '#bfa88c'); statue(m, 0, 10.8, -.05, .78);
    for (const s of [-1, 1]) { const L = Math.hypot(7.2, 2.88), g = new THREE.BoxGeometry(L, .34, 1.25); g.rotateZ(-s * Math.atan2(2.88, 7.2)); g.translate(s * 3.55, 12.02, .22); m.geo(g, PINK); }
    const gable = new THREE.Shape(); [[-7, 0], [7, 0], [7, 1.1], [4.6, 1.6], [4.4, 2.3], [2.6, 2.7], [2.4, 3.6], [-2.4, 3.6], [-2.6, 2.7], [-4.4, 2.3], [-4.6, 1.6], [-7, 1.1]].forEach((p, i) => gable[i ? 'lineTo' : 'moveTo'](...p)); m.plate(gable, 0, 10.4, -1.35, .9, WALL); m.box(0, 14, -.9, 5, .22, 1.2, PINK);
    m.box(0, 14.2, -.9, 1.2, .55, 1, STONE); statue(m, 0, 14.75, -.9, 1.15); for (const s of [-1, 1]) { m.box(s * 5.7, 11.85, -.75, 1, .5, .9, STONE); statue(m, s * 5.7, 12.35, -.75, 1); }
    m.box(0, 16.4, -.9, .08, 1.1, .08, '#2b2b2b').box(0, 17, -.9, .6, .08, .08, '#2b2b2b');
    // Nave of sandstone, buttressed, under clay tile.
    m.block(-.35, -27.6, 14.4, 53.2, -4, 9.4, 'blank', '#efe0c6', { cap: null }); m.roof(-.35, -27.9, 14.4, 53.8, 9.4, 3, { axis: 'z', color: TILE_RED, gable: '#efe0c6', o: .5 });
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const bz = -8 - i * 7; if (s < 0 && bz > -21) continue; m.box(-.35 + s * 7.6, -4, bz, 1.6, 11, 1.8, OLD); const g = new THREE.CircleGeometry(.6, 12); g.rotateY(s * Math.PI / 2); g.translate(-.35 + s * 7.23, 7.6, bz - 3.5); m.geo(g, '#2a2320'); }
    m.block(-12, -46.6, 9.6, 15.2, -4, 7.2, 'casa', WALL, { cap: null, flag: -1 }); m.roof(-12, -46.6, 9.6, 15.2, 7.2, 2, { axis: 'z', color: TILE_RED });
}

function convento(m) {
    // Front arcade: square piers and round arches, falling with the ground toward the west end.
    const x1 = -12.9, x0 = -96.4, n = 19, u = (x1 - x0) / n, z = -2.6, f = -1.35, A = WALL; const holes = []; for (let i = 0; i < n; i++) holes.push({ x: (i + .5) * u, y0: 0, w: u - 1.15, h: 3.75, arch: .92, fill: null });
    m.wall(x0, f, z, x1 - x0, 4.5, .85, holes, A, { trim: null }); m.box((x0 + x1) / 2, f - 5, z - 2.4, x1 - x0, 5, 5.2, STONE); m.box((x0 + x1) / 2, f + 4.05, z + .12, x1 - x0, .22, .3, PINK);
    for (let i = 0; i <= n; i++) { const x = Math.min(x1 - .5, Math.max(x0 + .5, x0 + i * u)); m.box(x, f, z - .42, 1.25, .5, 1.05, STONE); m.box(x, f + 2.05, z - .42, 1.22, .16, 1, PINK); m.solid(x, z - .42, 1.2, .9, f - 5, f + 4); }
    const back = []; for (let i = 1; i < n; i += 2) back.push(i % 4 === 1 ? { x: (i + .5) * u, y0: 0, w: 1.3, h: 2.5, arch: 0, fill: 'door' } : { x: (i + .5) * u, y0: .9, w: 1, h: 1.5, arch: 0 }); m.wall(x0, f, z - 4.6, x1 - x0, 7.9, .5, back, A); m.box((x0 + x1) / 2, f + .02, z - 4.52, x1 - x0, 4.6, .06, '#a8977d'); for (const o of back) m.box(x0 + o.x, f + (o.y0 || .02), z - 4.44, o.w, o.h, .05, o.fill ? '#4a3020' : '#2b2f33'); m.box((x0 + x1) / 2, f + 4.05, z - 2.4, x1 - x0, .1, 4.4, '#6f5a43');
    m.slope([[x0 - .3, f + 4.3, z + .5], [x1 + .2, f + 4.3, z + .5], [x1 + .2, f + 6, z - 4.6], [x0 - .3, f + 6, z - 4.6]], TILE_RED); m.box((x0 + x1) / 2, f + 4.12, z + .42, x1 - x0 + .4, .16, .12, '#6b4a34');
    for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * u; if (i % 2) { m.box(x, f + 6.35, z - 4.58, .95, 1.05, .1, '#4a3424'); const g = new THREE.PlaneGeometry(.75, .85); g.translate(x, f + 6.87, z - 4.5); m.geo(g, null, { bucket: 'glass' }); } }
    m.block((x0 + x1) / 2, z - 11.8, x1 - x0, 14, f - 5, f + 7.9, 'casa', A, { sides: 'blr', cap: null, flag: -1, v0: -5 }); m.roof((x0 + x1) / 2, z - 11.65, x1 - x0, 14.3, f + 7.9, 2.9, { axis: 'x', color: TILE_RED });
    m.solid((x0 + x1) / 2, z - 11.8, x1 - x0, 14.4, -8, 9); m.deck([[x0, z + .4], [x1, z + .4], [x1, z - 4.6], [x0, z - 4.6]], f);
    m.steps((x0 + x1) / 2 + 12, z + .3, 40, 5, { rise: .2, y: f - 1, run: .4, color: STONE });
    // Quadrangle, friary and the old seminary behind.
    const wing = (x, zc, w, d, y0, eave, axis, style = 'casa') => { m.block(x, zc, w, d, y0, eave, style, A, { cap: null, flag: -1 }); m.roof(x, zc, w, d, eave, Math.min(w, d) * .2, { axis, color: TILE_RED }); m.solid(x, zc, w, d, -6, eave); };
    wing(-63.4, -40.2, 12.2, 38, -5, 7.4, 'z'); wing(-43.8, -64.3, 51.4, 10.8, -4, 7.6, 'x'); wing(-61, -94, 13.2, 41, -4, 9.8, 'z'); wing(-7.6, -91, 13.4, 47, -3, 9.8, 'z'); wing(-34.3, -107.4, 41, 14, -3, 10, 'x', 'casaArch'); wing(-92.2, -26.2, 22.8, 27.8, -7, 5.4, 'z');
}

function grounds(m, kit) {
    const g = (x, z) => m.ground(x, z);
    // Eight-sided Moorish fountain of 1808.
    const fx = -56, fz = 17, fy = g(fx, fz) - .1; m.lathe(fx, fy, fz, [[3.55, 0], [3.5, .75], [3.75, .8], [3.75, .95], [3.1, .95], [3.05, .3]], OLD, { n: 8 }); m.cyl(fx, fy + .2, fz, 3.1, 3.1, .45, '#51685c', { n: 8, bucket: 'gloss' }); m.lathe(fx, fy + .2, fz, [[.75, 0], [.6, .3], [.42, 1.1], [.55, 1.3], [1.5, 1.6], [1.55, 1.75], [.3, 1.7], [.24, 2.3], [.7, 2.55], [.72, 2.65], [.1, 2.7], [.1, 3.1]], OLD, { n: 12 }); m.solid(fx, fz, 6.6, 6.6, -6, fy + .9);
    // Lavadero: the long stone basin where laundry was washed, fed through a carved bear's head.
    const lx = -51.8, lz = 38.2, r = .1, ly = g(lx, lz - 8), c = Math.cos(r), s = Math.sin(r), P = (a, b) => [lx + a * c + b * s, lz - a * s + b * c]; const side = (a, b, w, d, h, col) => { const [px, pz] = P(a, b); m.box(px, ly - 1.6, pz, w, h + 1.6, d, col, { rot: r, style: 'sandstone' }); };
    side(-3.9, 0, .7, 23.6, .75, OLD); side(3.9, 0, .7, 23.6, .75, OLD); side(0, -11.6, 8.4, .7, .95, OLD); side(0, 11.6, 8.4, .7, .75, OLD); const [wx, wz] = P(0, 0); m.box(wx, ly - .4, wz, 7.2, .72, 22.8, '#4d655c', { rot: r, bucket: 'gloss' }); const [bx, bz] = P(0, -11.1); m.ball(bx, ly + .75, bz, .42, OLD, { sz: 1.5, n: 10 }); m.solid(lx, lz, 8.4, 23.8, -8, ly + .7, false, r);
    // Forecourt steps and the white cemetery wall.
    m.steps(0, .9, 21, 7, { rise: .165, run: .42, y: -1.155, color: STONE }); m.box(0, -3, .5, 19.6, 3, 1.4, STONE); m.deck([[-9.8, -.2], [9.8, -.2], [9.8, 1.3], [-9.8, 1.3]], 0); m.ramp([0, 1.2], [0, 4.0], 0, -1.15, 21);
    const line = [[13, -3.2], [17, -11], [43, -54], [36, -73], [28, -79], [12, -79]]; for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.ceil(L / 9), rot = -Math.atan2(b[1] - a[1], b[0] - a[0]); for (let j = 0; j < k; j++) { const x = a[0] + (b[0] - a[0]) * (j + .5) / k, z = a[1] + (b[1] - a[1]) * (j + .5) / k, y = g(x, z); m.box(x, y - 1.5, z, L / k + .1, 4.1, .55, WALL, { rot }); m.box(x, y + 2.6, z, L / k + .1, .14, .85, CLAY, { rot }); m.solid(x, z, L / k, .6, y - 1.5, y + 2.7, false, rot); } }
    // Cross in the lawn before the church.
    const cx = -38, cz = 61, cy = g(cx, cz); m.box(cx, cy - .3, cz, 1.6, .8, 1.6, OLD); m.box(cx, cy + .5, cz, .28, 4.4, .28, '#5b4433'); m.box(cx, cy + 3.5, cz, 2, .28, .26, '#5b4433');
}

export const mission = {
    name: 'Old Mission Santa Barbara', at: [34.43838, -119.713071], heading: 309.3, y: 101.1, radius: 42, type: 'landmark',
    replaces: ['w389994752', 'w99885460', 'w275513303', 'w389994742', 'w389994740', 'w389994743', 'w377462599'],
    description: 'Founded in 1786, the tenth of the California missions. This stone church was finished in 1820 and is the only mission church with two matching bell towers. Its temple front follows a plate in a book on architecture by the Roman engineer Vitruvius that the friars kept in their library. The 1925 earthquake cracked the towers, and the front was rebuilt to the same design in the early 1950s.',
    build(kit) { const m = new Model(kit); tower(m, -9.85, -3); tower(m, 9.95, -3); church(m); convento(m); grounds(m, kit); for (const x of [-9.85, 9.95]) m.solid(x, -3, 6.4, 6.4, -4, 11); m.solid(0, -28, 14, 54, -4, 10); m.finish(); },
};
