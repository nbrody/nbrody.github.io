/** Santa Barbara County Courthouse (William Mooser Company, 1929): white stucco, great arch, El Mirador tower and Sunken Garden. */
import * as THREE from 'three';
import { Model, CLAY, SANDSTONE, DARKWOOD, IRON, lettering, openingPath } from '../kit.js';

const W = '#ece6d9', S = '#d8c19c', R = '#b0603f';

function clock(g, w) { const c = w / 2; g.fillStyle = '#f3ead4'; g.beginPath(); g.arc(c, c, c * .98, 0, 7); g.fill(); g.strokeStyle = '#3a2a1e'; g.lineWidth = w * .035; g.beginPath(); g.arc(c, c, c * .95, 0, 7); g.stroke(); g.lineWidth = w * .008; g.beginPath(); g.arc(c, c, c * .62, 0, 7); g.stroke(); g.fillStyle = '#2a1d14'; g.font = `bold ${w * .1}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { g.save(); g.translate(c, c); g.rotate(i * Math.PI / 6); g.fillText(t, 0, -c * .78); g.restore(); }); for (const [a, l, q] of [[5.35, .46, .045], [1.05, .7, .03]]) { g.save(); g.translate(c, c); g.rotate(a); g.fillRect(-w * q / 2, -c * l, w * q, c * (l + .1)); g.restore(); } }

function mirador(m) {
    const x = 2.85, z = 61, w = 10.4; m.box(x, -4, z, w + .5, 5.2, w + .5, S, { style: 'sandstone' }); m.box(x, -1, z, w, 26.2, w, W); m.box(x, 16.2, z, w + .3, .28, w + .3, S);
    for (let k = 0; k < 4; k++) {
        const r = k * Math.PI / 2, c = Math.cos(r), s = Math.sin(r), at = (a, d) => [x + a * c + d * s, z - a * s + d * c], q = w / 2;
        const [cx, cz] = at(0, q + .16); m.sign(cx, 18.1, cz, 3.1, 3.1, clock, { rot: r, px: 110 }); const ring = new THREE.TorusGeometry(1.62, .16, 8, 32); ring.rotateY(r); const [rx, rz] = at(0, q + .08); ring.translate(rx, 19.65, rz); m.geo(ring, S);
        // Deep slit windows, one carved balcony window.
        for (const [a, y, ww, h] of [[0, 10.6, 1.1, 2.6], [-2.6, 6.6, .7, 1.5], [2.6, 13.4, .7, 1.5]]) { const [px, pz] = at(a, q + .02), g = new THREE.ShapeGeometry(openingPath(new THREE.Shape(), { x: 0, w: ww, h, arch: 1 }), 8); g.rotateY(r); g.translate(px, y, pz); m.geo(g, '#231d19'); const [bx, bz] = at(a, q + .1); m.box(bx, y - .16, bz, ww + .5, .16, .4, S, { rot: r }); for (let i = -1; i < 2; i++) m.box(bx + i * ww * .28 * c, y, bz - i * ww * .28 * s, .04, h * .9, .04, IRON, { rot: r }); }
        // Corbel table, parapet with cut-outs, corner posts.
        for (let i = 0; i < 9; i++) { const [px, pz] = at(-w / 2 + .6 + i * (w - 1.2) / 8, q + .22); m.box(px, 24.2, pz, .42, .75, .5, S, { rot: r }); }
        const [ax, az] = at(-w / 2 - .45, q + .45); m.wall(ax, 25.7, az, w + .9, 1.15, .4, Array.from({ length: 7 }, (_, i) => ({ x: 1.35 + i * 1.44, y0: .22, w: .62, h: .62, arch: 1, fill: null })), W, { rot: r }); const [ex, ez] = at(q + .25, q + .25); m.box(ex, 25.6, ez, .9, 1.6, .9, W); m.spire(ex, 27.2, ez, .7, .6, R);
        // Pavilion above the deck: three arches a side.
        const p = 3.35, [vx, vz] = at(-p, p); m.wall(vx, 25.7, vz, 2 * p, 4.7, .45, [-1, 0, 1].map(i => ({ x: p + i * 2, y0: .9, w: 1.35, h: 2.9, arch: 1, fill: null })), W, { rot: r }); for (const i of [-1.5, -.5, .5, 1.5]) { const [bx, bz] = at(i * 2, p + .1); m.cyl(bx, 26.6, bz, .16, .14, 1.9, S, { n: 8 }); }
    }
    m.box(x, 24.9, z, w + 1.1, .8, w + 1.1, W); m.roof(x, z, 6.7, 6.7, 30.4, 2.5, { hip: true, o: .8, color: R }); m.ball(x, 33.2, z, .3, '#8a6a3a', { bucket: 'gloss', n: 10 }); m.bar([x, 33.2, z], [x, 35, z], .04, IRON); m.bar([x - .6, 34.5, z], [x + .6, 34.5, z], .03, IRON); m.solid(x, z, w + .6, w + .6, -5, 25.7, true);
}

function greatArch(m) {
    // Passage from Anacapa Street to the garden, dressed in sandstone on the street side.
    const x0 = -13.2, x1 = -2.4, w = x1 - x0, c = -7.4, a = 7.2, h = 10.2;
    m.wall(x0, 0, 67.4, w, 13.6, 1.6, [{ x: c - x0, y0: 0, w: a, h, fill: null }], S, { style: 'sandstone' }); m.box((x0 + x1) / 2, -4, 66.6, w, 4, 1.6, S, { style: 'sandstone' });
    for (const [y, e, hh] of [[13.2, .5, .35], [13.55, .9, .3]]) m.box((x0 + x1) / 2, y, 66.7, w + e, hh, 1.8 + e * .6, S);
    const ring = (r0, r1, d, z, col) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, Math.PI, false); s.absarc(0, 0, r0, Math.PI, 0, true); m.plate(s, c, h - a / 2, z, d, col, { seg: 20 }); }; ring(a / 2 + .02, a / 2 + .5, .22, 67.4, '#e4d2b2'); ring(a / 2 + .7, a / 2 + .95, .3, 67.4, '#cbb28b');
    for (const s of [-1, 1]) { m.column(c + s * (a / 2 + .75), 0, 67.85, .33, 6.6, '#e2cfae'); m.box(c + s * (a / 2 + .75), 6.6, 67.7, 1.1, .5, 1, S); }
    m.sign(c, 11.35, 67.44, 9.6, 1.15, lettering('DIOS NOS DIO LOS CAMPOS\nEL ARTE HUMANA EDIFICO CIUDADES', { color: '#6a4d33', size: .74 }), { px: 90 });
    m.wall(x1, 0, 45.2, w, 12.4, 1.2, [{ x: x1 - c, y0: 0, w: a, h, fill: null }], W, { rot: Math.PI, trim: S });
    for (const s of [-1, 1]) m.box(c + s * (a / 2 + .5), -3, 56, 1, h - a / 2 + 3, 21, W);
    const v = new THREE.CylinderGeometry(a / 2, a / 2, 20.6, 24, 1, true, -Math.PI / 2, Math.PI); v.rotateX(Math.PI / 2); v.scale(1, -1, 1); v.translate(c, h - a / 2, 56); m.geo(v, '#efe6d6'); for (let i = 0; i < 5; i++) { const g = new THREE.TorusGeometry(a / 2 - .1, .22, 6, 20, Math.PI); g.translate(c, h - a / 2, 48 + i * 4); m.geo(g, S); }
    m.box(c, -.6, 56.4, a + 1, .62, 23, '#a8674f'); m.deck([[c - 4, 45], [c + 4, 45], [c + 4, 68.5], [c - 4, 68.5]], .03); m.steps(c, 68, 12, 3, { rise: .13, run: .5, y: -.36, color: S });
    for (const s of [-1, 1]) m.solid(c + s * (a / 2 + .6), 56, 1.2, 22, -4, 8); m.box((x0 + x1) / 2, 12.4, 56, w, 1.2, 21.6, W); m.roof((x0 + x1) / 2, 56, w + .4, 20.6, 13.4, 2.2, { axis: 'z', color: R });
    for (const s of [-1, 1]) { const q = c + s * 2.9; m.bar([q, 6.2, 50], [q, 7.4, 50], .03, IRON); m.cyl(q, 5.6, 50, .22, .3, .6, '#f4dfae', { n: 6 }); }
    // Spirit of the Ocean, the sandstone fountain left of the arch.
    const fx = -17.6, fz = 69; m.box(fx, -1.4, fz, 7.4, 1.6, 3, S, { style: 'sandstone' }); m.box(fx, .16, fz + .1, 6.8, .12, 2.4, '#4f8d90', { bucket: 'gloss' }); m.box(fx, 0, fz - 1.2, 5, 1.5, .9, S); for (const s of [-1, 1]) { m.ball(fx + s * 1.1, 1.9, fz - .7, .5, '#ceb68f', { sx: 1.5, n: 10 }); m.ball(fx + s * 1.1 - s * .75, 2.55, fz - .7, .27, '#ceb68f', { n: 8 }); m.bar([fx + s * 1.6, 1.8, fz - .6], [fx + s * 2.7, 1.45, fz - .2], .2, '#ceb68f'); }
}

/** Anacapa Street front, from the Hall of Records to the Figueroa corner. */
function front(m) {
    const f = 66.6;
    // Hall of Records: low, blind walls, copper door under a carved surround, round skylight.
    m.block(-44.9, 56.6, 21.4, 20, -4, 8.6, 'blank', W, { cap: null, sides: '' }); m.roof(-44.9, 56.6, 21.4, 20, 8.6, 3.1, { hip: true, color: R, o: .7 });
    const px = -44.9; m.wall(px - 3.4, 0, f + .55, 6.8, 7.2, .7, [{ x: 3.4, y0: 0, w: 2.8, h: 4.9, fill: 'door', color: '#6f7f6a', trim: '#e6d5b4', trimW: .35 }], S, { style: 'sandstone' }); m.box(px, 7.2, f + .3, 7.4, .4, 1.3, S); m.box(px, -3, f + .4, 7, 3, 1.4, S); for (const s of [-1, 1]) m.column(px + s * 2.6, 0, f + .85, .28, 6.1, '#e6d5b4'); m.steps(px, f + 1, 7, 4, { rise: -.0001, run: .4, y: 0, color: S });
    const dome = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * 1.5; dome.push([5.6 * Math.cos(a), 2 * Math.sin(a)]); } m.cyl(-43.8, 9.6, 56, 5.9, 5.9, 1.2, W, { n: 28 }); m.lathe(-43.8, 10.8, 56, dome, '#9fb9b4', { n: 28, bucket: 'gloss' }); for (const x of [-52, -38]) m.wall(x - 1.2, 2.2, f + .02, 2.4, 3.4, .3, [{ x: 1.2, y0: .4, w: 1.2, h: 2.4, fill: 'glass' }], W);
    // Between the Hall of Records and the arch: three floors, second-floor gallery of small arches.
    m.wall(-34.2, 0, f, 21, 12.6, .9, [...[-1, 0, 1].map(i => ({ x: 10.5 + i * 6, y0: .9, w: 1.5, h: 2.6, arch: .9 })), ...Array.from({ length: 7 }, (_, i) => ({ x: 4.5 + i * 2, y0: 4.9, w: 1.35, h: 2.7, arch: 1, fill: i % 2 ? 'dark' : 'glass' })), ...[-1, 0, 1].map(i => ({ x: 10.5 + i * 6, y0: 9.4, w: 1.05, h: 1.7, arch: 0 }))], W); m.box(-23.7, 4.6, f + .15, 15.4, .28, .6, S); for (let i = 0; i < 8; i++) m.cyl(-30.7 + i * 2, 4.9, f + .1, .13, .11, 1.95, S, { n: 8 });
    m.box(-23.7, -4, 56.1, 21, 4, 21, W); m.facade([-13.2, 45.2], [-34.2, 45.2], 0, 12.6, 'casaArch', W, { flag: -1 }); m.facade([-34.2, 45.2], [-34.2, 66.6], 8, 12.6, 'blank', W); m.roof(-23.7, 55.9, 21, 21.4, 12.6, 3.6, { axis: 'z', color: R, o: .7 }); m.solid(-34.4, 56, 42, 20.8, -4, 12);
    // Right of the tower: grand stair to an upper loggia, tall courtroom windows, ending at the Figueroa corner.
    m.wall(8, 0, f, 32.4, 13.2, 1.1, [{ x: 4, y0: 0, w: 2.6, h: 4.2, fill: 'door', trim: S }, ...[9.4, 14, 18.6].map(x => ({ x, y0: 1, w: 1.5, h: 2.5, arch: 0 })), ...[8.2, 11.6, 15, 18.4].map(x => ({ x, y0: 5.2, w: 2.5, h: 4.1, arch: 1, fill: 'dark' })), ...[23.4, 26.4, 29.4].map(x => ({ x, y0: 4.9, w: 1.7, h: 5.2, arch: 1, trim: S })), ...[23.4, 26.4, 29.4].map(x => ({ x, y0: 1, w: 1.2, h: 2, arch: 0 })), ...[3.4, 9.9, 13.3, 16.7].map(x => ({ x, y0: 10.6, w: .9, h: 1.5, arch: 0 }))], W); m.box(24.2, -4, 56, 32.4, 4, 21, W);
    m.box(21.3, 4.8, f + .5, 14.4, .35, 1.6, S); for (let i = 0; i < 5; i++) { m.column(14.5 + i * 3.4, 5.15, f - .1, .2, 2.7, S); } m.railing([[14.2, 5.15, f + 1.2], [28.4, 5.15, f + 1.2]], .95, IRON); for (let i = 0; i < 8; i++) m.box(14.8 + i * 1.9, 4.4, f + .5, .25, .45, 1.4, DARKWOOD);
    m.roof(24.2, 56, 32.4, 21.4, 13.2, 3.9, { axis: 'x', color: R, o: .8 }); m.solid(24.2, 56, 33, 21, -4, 13);
    m.block(49.7, 56, 18.9, 21.6, -4, 14.6, 'blank', W, { cap: null, sides: '' }); m.roof(49.7, 56, 18.9, 21.6, 14.6, 3.6, { hip: true, color: R, o: .8 }); m.solid(49.7, 56, 19, 21.8, -4, 14);
    m.wall(41.6, 0, 66.9, 16.2, 14, .5, [{ x: 8.1, y0: 5, w: 3.2, h: 5.4, trim: S, trimW: .4 }, ...[3, 13.2].map(x => ({ x, y0: 5.4, w: 1.2, h: 2.6 })), ...[3, 8.1, 13.2].map(x => ({ x, y0: 1.2, w: 1.3, h: 2.2, arch: 0 })), ...[4.2, 8.1, 12].map(x => ({ x, y0: 11.5, w: .8, h: 1.3, arch: 0 }))], W); m.box(49.7, 4.7, 67.4, 4.4, .3, 1.2, S); m.railing([[47.6, 5, 67.9], [51.8, 5, 67.9]], .95, IRON);
}

function wings(m) {
    // Figueroa Street wing, with its own arched entrance, and the taller old jail wing on Santa Barbara Street.
    const E = 59.1; m.block(49.6, 7.8, 18.9, 74.6, -4, 11.8, 'casa', W, { cap: null, sides: '', flag: -1 }); m.roof(49.6, 7.8, 18.9, 76, 11.8, 3.8, { axis: 'z', color: R, o: .8 }); m.solid(49.6, 8, 19, 75, -4, 11.8);
    const holes = []; for (let i = 0; i < 17; i++) { const x = 3 + i * 4.25; if (Math.abs(x - 37.3) > 4) holes.push({ x, y0: -.2, w: 1.3, h: 2.2, arch: 0 }); holes.push({ x, y0: 4.2, w: 1.5, h: 2.9, arch: .95 }, { x, y0: 8.8, w: .95, h: 1.5, arch: 0 }); } holes.forEach(o => { o.y0 += 1.6; }); m.wall(E + .3, -1.6, 45, 74, 13.4, .7, [...holes, { x: 37.3, y0: 0, w: 3, h: 5.2, fill: 'door', trim: S, trimW: .6 }], W, { rot: Math.PI / 2 }); m.box(E + .5, 5.6, 7.8, .9, .3, 24, S); m.railing([[E + .9, 5.9, -4], [E + .9, 5.9, 19.6]], .9, IRON);
    // Garden side: two tiers of open arcades.
    const n = 13, u = 69 / n, g = []; for (let i = 0; i < n; i++) g.push({ x: (i + .5) * u, y0: 0, w: 3.5, h: 3.7, fill: i % 3 === 1 ? 'dark' : 'glass' }, { x: (i + .5) * u - 1.05, y0: 5.3, w: 1.6, h: 2.8 }, { x: (i + .5) * u + 1.05, y0: 5.3, w: 1.6, h: 2.8 }); m.wall(40, -.8, -24.4, 69, 12.6, .9, g, W, { rot: -Math.PI / 2 }); m.box(39.9, 4.1, 10, .7, .25, 69, S);
    m.block(24.4, -28.9, 33, 15.4, -4, 15.4, 'casa', W, { cap: null, flag: -1 }); m.roof(24.4, -28.9, 33, 15.4, 15.4, 3.1, { axis: 'x', color: R, o: .7 }); m.solid(24.4, -28.9, 33, 15.6, -4, 15);
    // Round stair turret in the corner of the garden, and the garden front with its balconies.
    m.cyl(36.6, -4, 41, 5.3, 5.3, 19, W, { n: 28 }); m.spire(36.6, 15, 41, 5.9, 3.4, R, { n: 20 }); for (let i = 0; i < 6; i++) { const a = Math.PI + .1 + i * .28, h = 2 + i * 1.7; const o = new THREE.ShapeGeometry(openingPath(new THREE.Shape(), { x: 0, w: .8, h: 1.7 }), 6); o.rotateY(Math.PI / 2 - a); o.translate(36.6 + 5.33 * Math.cos(a), h, 41 + 5.33 * Math.sin(a)); m.geo(o, '#2c2723'); } m.solid(36.6, 41, 9, 9, -4, 14);
    const b = []; for (let i = 0; i < 8; i++) b.push({ x: 2.6 + i * 3.9, y0: .2, w: 2.5, h: 3.6, fill: i % 2 ? 'dark' : 'glass' }, { x: 2.6 + i * 3.9, y0: 5, w: 1.6, h: 3.4 }, { x: 2.6 + i * 3.9, y0: 10, w: 1, h: 1.6, arch: 0 }); m.wall(31.4, 0, 45, 33.6, 13.2, .7, b, W, { rot: Math.PI, trim: null }); m.box(14.6, 4.6, 44.6, 30, .28, 1.3, S); m.railing([[30, 4.9, 44], [-.5, 4.9, 44]], .95, IRON);
}

export const courthouse = {
    name: 'Santa Barbara County Courthouse', at: [34.42466, -119.70205], heading: 41.5, y: 25.35, radius: 70, type: 'landmark', replaces: ['w54676103', 'w935703175'],
    description: 'Built after the 1925 earthquake and finished in 1929 by the firm of William Mooser. The great arch opens from Anacapa Street onto the Sunken Garden, where the previous courthouse stood. The clock tower, El Mirador, has a public deck about 85 feet up with a view over the red roofs to the sea and the mountains. Murals of county history cover the walls of the Mural Room inside.',
    build(kit) { const m = new Model(kit); mirador(m); greatArch(m); front(m); wings(m); m.finish(); },
};
