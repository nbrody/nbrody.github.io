/** Outdoor chalkboards and two walk-around models with a bit of mathematics tied to the city. */
import * as THREE from 'three';
import { chalkTexture, chalkDescription } from '../../../shared/chalkboards.js';
import { landmark, gps } from './model.js';

const WOOD = '#8a6f52', STEEL = '#8d979b', GOLD = '#e0a63a', IRON = '#2c3230';

/** An easel with the shared chalk drawing for a topic. */
function board(topic) {
    return m => {
        for (const x of [-1.25, 1.25]) { m.bar([x, -.2, .3], [x * .92, 2.35, 0], .045, WOOD); m.bar([x, -.2, -.55], [x * .92, 2.1, 0], .04, WOOD); }
        m.block3(0, .78, .12, 2.6, .07, .16, WOOD); m.in(0, 1.58, .13, 0, () => m.block3(0, -.76, -.05, 2.5, 1.52, .05, WOOD));
        const face = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 1.4), new THREE.MeshStandardMaterial({ map: chalkTexture(topic), roughness: .95 })); face.position.set(0, 1.58, .14); m.kit.group.add(face);
        const [x, z] = m.world2(0, 0); m.kit.solids.box(x, z, 2.7, .8, m.rot, m.kit.origin.y - .5, m.kit.origin.y + 2.3);
    };
}

/** Icosahedron divided twice and pushed out to a sphere; the twelve corners with five neighbors are gold. */
function geodesic(m) {
    const R = 2.6, y = 2.5, g = new THREE.IcosahedronGeometry(R, 3), P = g.attributes.position, V = new Map(), E = new Map(), key = i => [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v * 200)).join();
    for (let t = 0; t < P.count; t += 3) for (let k = 0; k < 3; k++) {
        const a = t + k, b = t + (k + 1) % 3, A = key(a), B = key(b); for (const [K, i] of [[A, a], [B, b]]) if (!V.has(K)) V.set(K, { p: [P.getX(i), P.getY(i) + y, P.getZ(i)], next: new Set() });
        V.get(A).next.add(B); V.get(B).next.add(A); E.set(A < B ? A + '|' + B : B + '|' + A, [A, B]);
    }
    for (const [A, B] of E.values()) m.bar(V.get(A).p, V.get(B).p, .028, STEEL, 'metal', 4);
    for (const v of V.values()) v.next.size === 5 ? m.ball(...v.p, .13, GOLD, 'metal') : m.ball(...v.p, .05, STEEL, 'metal');
    m.lathe(0, 0, 0, [[1.9, -.3], [1.9, .18], [0, .18]], '#a7a297', 'matte', 32); const [x, z] = m.world2(0, 0); m.kit.solids.cylinder(x, z, 2.2, m.kit.origin.y - 1, m.kit.origin.y + 5);
}

/** A spiral staircase beside the same staircase unrolled flat: one full turn becomes one straight slope. */
function helix(m) {
    const R = 1.1, H = 3.2, n = 18, W = 2 * Math.PI * R, x0 = -5.2, yr = .95;
    m.cyl(x0, 0, 0, .07, .07, H + 1, IRON, 'metal', 8); const at = t => [x0 + R * Math.sin(t * 2 * Math.PI), t * H, R * Math.cos(t * 2 * Math.PI)];
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = (i + 1) / n * H; m.in(x0, y, 0, t * 2 * Math.PI, () => m.block3(0, -.04, R / 2, .3, .04, R, IRON, 'metal')); const a = at(i / n), b = at((i + 1) / n); m.bar([a[0], a[1] + yr, a[2]], [b[0], b[1] + yr, b[2]], .035, GOLD, 'metal'); m.bar([b[0], b[1], b[2]], [b[0], b[1] + yr, b[2]], .014, IRON, 'metal', 4); }
    const s0 = -2.4; m.block3(s0 + W / 2, 0, -.06, W + .2, H + 1.15, .06, '#d9d4c6');
    for (let i = 0; i < n; i++) { const x = s0 + (i + .5) / n * W, y = (i + 1) / n * H; m.block3(x, y - .04, .02, W / n, .05, .1, IRON); m.block3(x + W / n / 2, y, .01, .025, yr, .04, IRON); }
    m.bar([s0, yr, .04], [s0 + W, H + yr, .04], .035, GOLD, 'metal');
    let [x, z] = m.world2(s0 + W / 2, 0); m.kit.solids.box(x, z, W + .2, .3, m.rot, m.kit.origin.y - .5, m.kit.origin.y + 4.3); [x, z] = m.world2(x0, 0); m.kit.solids.cylinder(x, z, R + .1, m.kit.origin.y - .5, m.kit.origin.y + 4.2);
}

const chalk = (topic, x, z, heading, extra = '') => landmark(topic, gps(x, z), heading, [], board(topic), { radius: 7, type: 'chalkboard', description: chalkDescription(topic) + extra });
export default [
    landmark('Twelve special corners', gps(-1471, 62), 304, [], geodesic, { radius: 10, description: 'A small cousin of the Biosphère. Nearly every joint here meets six bars, but the gold ones meet only five. However finely you divide the triangles, a ball built this way always has exactly twelve such joints. Count them.' }),
    landmark('A staircase unrolled', gps(-987, -1385), 345, [], helix, { radius: 10, description: 'Take one turn of a Montréal spiral staircase and unroll it onto a flat wall. The gold handrail becomes a straight line. That is why a spiral handrail is the shortest way around the column between its two ends, for the same number of turns.' }),
    chalk('Dynamical Systems', 603, -321, 60, ' The big wheel nearby is the simplest example: every cabin repeats the same trip forever.'),
    chalk('Number Theory', -2346, 112, 304),
    chalk('Geometry', -740, -400, 304)
];
