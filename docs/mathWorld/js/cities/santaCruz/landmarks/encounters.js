/** Mathematics out of doors: chalkboards where the subject is in sight, and a racing-ramp exhibit beside the Boardwalk. */
import * as THREE from 'three';
import { Batch } from '../kit.js';
import { plainMaterial } from '../../../city/depth.js';
import { chalkTexture } from '../../../shared/chalkboards.js';

/** topic, x, z, compass heading the board faces, and what it says about the place. */
export const BOARDS = [
    ['Number Theory', 355, -334, 150, 'Clock arithmetic', 'A clock face is a number system that wraps around: five hours after ten is three. Arithmetic with wrap-around is called modular arithmetic, and it is where the study of prime numbers and modern secret codes begins.'],
    ['Partial Differential Equations', 411, 2502, 300, 'The mathematics of waves', 'Swell reaches this point after crossing the open Pacific. Long waves travel faster than short ones, so a distant storm announces itself with slow, widely spaced sets, followed by shorter ones. In shallow water waves slow down, bend toward the point and steepen until they break.'],
    ['Geometric Topology', -2030, -368, 200, 'Surfaces, knots and spaces', 'Mathematicians on the hill above study shapes that can be bent and stretched but not torn. A question they ask: if you lived inside a space, how could you tell its overall shape without ever leaving it?'],
    ['Dynamical Systems', -2292, 2726, 60, 'Slow change, sudden change', 'Three arches stood here once. Waves remove a little rock each year, and nothing much seems to happen until a span is too thin to hold itself up. Many systems behave this way: smooth causes, abrupt effects.'],
    ['Geometry', 6883.5, 95, 240, 'Why bridges are made of triangles', 'Look up at the iron truss over the creek. Four bars joined at their corners can lean over without any bar changing length. Three bars cannot: the lengths of its sides fix a triangle completely. A frame divided into triangles therefore holds its shape.']
];
export const RAMPS = { x: 1082, z: 1122, heading: 350 };

function board(b, group, kit, [topic, x, z, heading]) {
    const y = kit.field.at(x, z), rot = Math.PI - heading * Math.PI / 180, W = '#6a4a33'; b.at(x, y, z, rot, q => { for (const s of [-1.35, 1.35]) q.box(s, -.3, 0, .12, 2.55, .12, W); q.box(0, 2.15, 0, 2.95, .1, .16, W).box(0, .68, 0, 2.6, .08, .2, W).box(0, .76, -.04, 2.6, 1.42, .05, '#3f2d20'); q.box(-.4, .76, .06, .12, .03, .03, '#f4f1e6').box(.3, .76, .06, .09, .03, .03, '#f0d98a'); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.46, 1.36), plainMaterial(new THREE.MeshStandardMaterial({ map: chalkTexture(topic), roughness: .95 }))); m.position.set(x + Math.sin(rot) * .02, y + 1.45, z + Math.cos(rot) * .02); m.rotation.y = rot; m.userData = { noCollision: true, near: [x, z, 160] }; group.add(m); kit.solids.box(x, z, 2.9, .3, -rot, y - 1, y + 2.2);
}

/** Three slides from the same start to the same finish: straight, circular, and a cycloid. The cycloid always wins. */
function ramps(b, group, kit, M) {
    const { x, z } = RAMPS, y = kit.field.at(x, z), rot = Math.PI - RAMPS.heading * Math.PI / 180, L = 4.6, H = 1.9, G = 9.81 * .28, TOP = 2.25; let t0 = .1, t1 = 6.28; for (let i = 0; i < 60; i++) { const t = (t0 + t1) / 2; (t - Math.sin(t)) / (1 - Math.cos(t)) < L / H ? t0 = t : t1 = t; } const R = H / (1 - Math.cos(t0));
    const r = L * 1.25, mid = [L / 2, -H / 2], d = Math.hypot(L, H), off = Math.sqrt(r * r - d * d / 4), c = [mid[0] + H / d * off, mid[1] + L / d * off], a0 = Math.atan2(-c[1], -c[0]), a1 = Math.atan2(-H - c[1], L - c[0]);
    const N = 60, curves = [k => [k * L, -k * H], k => { const a = a0 + (a1 - a0) * k; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; }, k => [R * (k * t0 - Math.sin(k * t0)), -R * (1 - Math.cos(k * t0))]], colors = ['#3c7ca8', '#d9a53a', '#c8463a'];
    const tracks = curves.map((f, j) => { const P = Array.from({ length: N + 1 }, (_, i) => f(i / N)), T = [0]; for (let i = 0; i < N; i++) { const s = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), v0 = Math.sqrt(2 * G * Math.max(0, -P[i][1])), v1 = Math.sqrt(2 * G * Math.max(0, -P[i + 1][1])); T.push(T[i] + 2 * s / Math.max(1e-4, v0 + v1)); } return { P, T, z: (j - 1) * .55 }; });
    b.at(x, y, z, rot, q => { q.box(0, -.3, 0, L + 1.4, .45, 2.5, '#a59d8e'); tracks.forEach(({ P, z: Z }, j) => { for (let i = 0; i < N; i += 2) { const A = P[i], B = P[i + 2]; for (const s of [-.07, .07]) q.beam([A[0] - L / 2, A[1] + TOP, Z + s], [B[0] - L / 2, B[1] + TOP, Z + s], .035, .05, colors[j]); if (i % 12 === 0) q.box(A[0] - L / 2, .15, Z, .05, A[1] + TOP - .2, .05, '#8d8f8c'); } }); q.box(-L / 2 - .12, .15, 0, .1, TOP + .25, 1.6, '#54606a').box(L / 2 + .12, .15, 0, .1, .75, 1.6, '#54606a'); }); kit.solids.box(x, z, L + 1.4, 2.5, -rot, y - 1, y + 2.4);
    const balls = new THREE.InstancedMesh(new Batch().sphere(0, 0, 0, .1, '#e9e9e6', 14).geometry(), M.gloss, 3), O = new THREE.Object3D(), cs = Math.cos(rot), sn = Math.sin(rot); balls.userData = { noCollision: true, near: [x, z, 220] }; balls.castShadow = true; balls.frustumCulled = false; group.add(balls);
    return time => { const t = Math.max(0, time % 6 - 1); tracks.forEach(({ P, T, z: Z }, j) => { let i = 0; while (i < N - 1 && T[i + 1] < t) i++; const k = Math.min(1, Math.max(0, (t - T[i]) / (T[i + 1] - T[i]))), X = P[i][0] + (P[i + 1][0] - P[i][0]) * k - L / 2, Y = P[i][1] + (P[i + 1][1] - P[i][1]) * k + TOP + .11; O.position.set(x + X * cs + Z * sn, y + Y, z - X * sn + Z * cs); O.updateMatrix(); balls.setMatrixAt(j, O.matrix); }); balls.instanceMatrix.needsUpdate = true; };
}

export function buildEncounters(kit, M) { const b = new Batch(); for (const q of BOARDS) board(b, kit.group, kit, q); const run = ramps(b, kit.group, kit, M); kit.group.add(b.mesh(M.matte)); return { update(dt, time, eye) { if (Math.hypot(eye.x - RAMPS.x, eye.z - RAMPS.z) < 220) run(time); } }; }
