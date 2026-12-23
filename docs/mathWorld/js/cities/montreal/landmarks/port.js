/** Old Port: clock tower, big wheel, silo no. 5, the spa ship, Pointe-à-Callière, and the Five Roses sign farther up the canal. */
import * as THREE from 'three';
import { Model, gps, landmark, ngon, rect } from './model.js';

const CREAM = '#cfc9ba', PALE = '#ddd8ca', CONCRETE = '#a59f92', STEEL = '#7d8385', WHITE = '#e4e6e6';

/** Sailors' memorial clock tower, Paul Leclaire, 1919-22: pale concrete, four faces, a tall arched belfry. */
function clockTower(m) {
    const cz = 4.6, h = 3.5;
    m.prism(rect(-5, cz - 5, 5, cz + 5), -4, 3.2, { color: CREAM, solid: true }); m.block3(0, 3, cz, 10.6, .5, 10.6, PALE);
    m.prism(rect(-h, cz - h, h, cz + h), 3, 27.5, { style: 'ashlar', color: CREAM });
    m.sides(0, cz, h, () => { for (const x of [-2.9, 2.9]) m.block3(x, 3.2, .05, 1.1, 24.4, .4, PALE); for (const y of [6, 11.4, 16.8]) m.window(0, y, .02, 1.1, 3.4, { arch: 1, lights: 2, trim: .2, trimColor: PALE }); m.block3(0, 22, .1, 5, .35, .3, PALE); m.clock(0, 24.9, .1, 1.95, { rim: '#6d6a60' }); });
    m.block3(0, 27.4, cz, 8.4, .8, 8.4, PALE); m.block3(0, 28.2, cz, 7.6, .5, 7.6, CREAM);
    // Open belfry of paired columns, then a stepped cap
    for (const x of [-1, 1]) for (const z of [-1, 1]) m.block3(x * 2.55, 28.6, cz + z * 2.55, 1.5, 7, 1.5, CREAM); m.sides(0, cz, 2.6, () => { for (const x of [-.85, .85]) m.column(x, 28.6, .1, .27, 5.6, PALE); m.block3(0, 34.2, 0, 3.8, 1.4, 1.1, CREAM); }); m.block3(0, 28.6, cz, 2.2, 7, 2.2, '#57564f');
    m.block3(0, 35.6, cz, 7.2, .8, 7.2, PALE); m.block3(0, 36.4, cz, 5.4, 1.2, 5.4, CREAM); m.lathe(0, 37.6, cz, [[2.7, 0], [2.4, 1.1], [1.6, 2.1], [.6, 2.7], [.5, 3.4], [.05, 4.4]], '#7f9a8d', 'metal', 16);
    // Curtain wall and the lower service tower behind
    m.prism(rect(-1.3, -14.5, 1.2, cz - 4), -4, 6.5, { color: CREAM, solid: true }); m.prism(rect(-2.4, -19, 2.4, -14.2), -4, 12.5, { color: CREAM, solid: true }); m.block3(0, 12.4, -16.6, 5.6, .6, 5.6, PALE); m.lathe(0, 13, -16.6, [[2.3, 0], [2, .9], [.06, 2.6]], '#7f9a8d', 'metal', 8);
}

/** The Montréal observation wheel, 60 m high, opened in 2017; it turns slowly. */
function wheel(m, kit) {
    const R = 27, Y = 31.5, N = 42;
    for (const z of [-4.6, 4.6]) for (const x of [-13, 13]) m.bar([x, -1, z * 1.6], [0, Y, z * .5], .55, WHITE, 'metal', 10); m.bar([0, Y, -4], [0, Y, 4], 1.1, '#c9cdcf', 'metal', 14);
    for (const x of [-13, 13]) m.block3(x, -1.5, 0, 3.2, 2.2, 18, '#9a968e'); m.block3(0, -.6, 0, 24, 1, 9, '#8d8478'); m.box(-9.5, .3, 9, 11, 4, 5, { style: 'greenGlass', color: '#8fa0a5', roof: { color: '#55595b', cover: 'membrane' } }); m.block(rect(-15, -8, 15, 8), -2, 3);
    const spin = new THREE.Group(); spin.position.set(0, Y, 0); kit.group.add(spin);
    const w = new Model({ ...kit, group: spin }); w.rot = kit.group.rotation.y;
    for (const z of [-1.5, 1.5]) for (const [r, t] of [[R, .3], [R - 3, .2]]) { const g = new THREE.TorusGeometry(r, t, 5, 84); g.translate(0, 0, z); w.add(g, WHITE, 'metal'); }
    for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); for (const z of [-1.5, 1.5]) { w.bar([0, 0, z * 1.8], [c * R, s * R, z], .055, WHITE, 'metal', 3); const b = a + Math.PI / N; w.bar([c * (R - 3), s * (R - 3), z], [Math.cos(b) * R, Math.sin(b) * R, z], .09, WHITE, 'metal', 3); } w.bar([c * R, s * R, -1.5], [c * R, s * R, 1.5], .12, WHITE, 'metal', 4); }
    w.finish();
    const shell = new THREE.BoxGeometry(1.7, 2, 1.9), glass = new THREE.InstancedMesh(shell, new THREE.MeshStandardMaterial({ color: '#3b4a55', roughness: .12, metalness: .3, envMapIntensity: 1.5 }), N), cap = new THREE.InstancedMesh(new THREE.BoxGeometry(1.95, .5, 2.15), new THREE.MeshStandardMaterial({ color: '#eef0f0', roughness: .4 }), N * 2);
    glass.frustumCulled = cap.frustumCulled = false; kit.group.add(glass, cap); const M = new THREE.Matrix4(), place = t => { spin.rotation.z = t; for (let i = 0; i < N; i++) { const a = t + i / N * 2 * Math.PI, x = Math.cos(a) * R, y = Y + Math.sin(a) * R - 1.4; glass.setMatrixAt(i, M.setPosition(x, y, 0)); cap.setMatrixAt(2 * i, M.setPosition(x, y + 1.05, 0)); cap.setMatrixAt(2 * i + 1, M.setPosition(x, y - 1.1, 0)); } glass.instanceMatrix.needsUpdate = cap.instanceMatrix.needsUpdate = true; }; place(0);
    return { update(dt, time, eye) { if (Math.hypot(eye.x - kit.origin.x, eye.z - kit.origin.z) < 1500) place(time * .008); } };
}

/** Grain silo no. 5, 1903-58, seen from the city side: rows of concrete cylinders under conveyor galleries. */
function silo(m) {
    const L = 78, dark = '#8b857a';
    // Concrete annex to the left (south), older steel elevator to the right
    for (let i = 0; i < 12; i++) for (const z of [-5.6, 5.6]) m.cyl(-L + 5 + i * 7.4, -2, z, 3.75, 3.75, 38, i % 3 ? CONCRETE : '#9c968a', 'matte', 16, true);
    m.block3(-L + 45.6, -2, 0, 90, 38, 9, CONCRETE); m.box(-L + 45.6, 36, 0, 90, 5.5, 15, { style: 'loft', color: CONCRETE, floor: 5.5, bay: 6, roof: { color: '#77736b' } }); m.box(-L + 12, 41.5, 0, 22, 21, 14, { style: 'loft', color: '#a19b8e', floor: 5.2, bay: 5, roof: { color: '#77736b' } }); m.box(-L + 12, 62.5, 0, 14, 12, 11, { style: 'loft', color: '#a19b8e', floor: 6, bay: 5, roof: { color: '#77736b' } });
    m.box(-L + 58, 41.5, 0, 26, 8, 12, { style: 'loft', color: CONCRETE, floor: 4, bay: 4.4, roof: { color: '#77736b' } });
    m.box(L - 32, -2, 0, 62, 46, 17, { style: 'blank', color: '#8d9190', roof: { color: '#6b6e6e' } }); for (let i = 0; i < 16; i++) for (const z of [-8.7, 8.7]) m.block3(L - 61 + i * 3.9, 4, z, .4, 38, .4, '#7b807f'); m.gable(L - 58, -6, L - 8, 6, 44, 7, 'x', { color: STEEL, cover: 'metal', wall: { color: '#8d9190' } }); m.box(L - 36, 48, 0, 17, 14, 10, { style: 'loft', color: '#8d9190', floor: 4.6, bay: 4, roof: { color: '#6b6e6e' } });
    // Conveyor galleries on trestles along the quay
    for (const [y, z] of [[17, 15.5]]) { m.block3(-4, y, z, 150, 3.4, 3.6, '#7a7f7e'); for (let i = 0; i < 13; i++) { const x = -76 + i * 12; for (const s of [-1.5, 1.5]) m.bar([x + s * 1.4, -2, z + s], [x, y, z + s], .2, dark, 'metal', 4); m.bar([x - 2, -2, z - 1.5], [x, y, z + 1.5], .1, dark, 'metal', 4); } }
    for (const x of [-40, 2, 44]) { m.bar([x, 19, 15.5], [x + 13, 41, 5], 1.3, '#7a7f7e', 'metal', 6); } m.block(rect(-L, -10, L, 10), -3, 40);
}

/** Bota Bota, a 1951 river ferry turned into a floating spa. */
function ship(m) {
    const hull = [[-21.5, 0], [-18, -5.2], [15, -5.6], [21, -2.2], [22.6, 0], [21, 2.2], [15, 5.6], [-18, 5.2]]; m.prism(hull, -.6, 3.6, { color: '#26292b', style: 'blank', roof: { color: '#8a7a64', cover: 'membrane' } }); m.prism(hull.map(([x, z]) => [x * .93, z * .92]), 3.6, 6.4, { style: 'bronze', color: '#d8d7d2', floor: 2.8, bay: 2, roof: { color: '#8a7a64', cover: 'membrane' } }); m.prism(rect(-16, -4.2, 13, 4.2), 6.4, 9.2, { style: 'bronze', color: '#25282a', floor: 2.8, bay: 2, roof: { color: '#8a7a64', cover: 'membrane' } }); m.box(8, 9.2, 0, 7, 2.5, 6, { style: 'bronze', color: '#2a2d2f', floor: 2.5, bay: 1.4, roof: { color: '#d8d7d2' } }); m.cyl(-3, 9.2, 0, 1.5, 1.4, 4, '#26292b', 'matte', 14);
    for (const z of [-5.5, 5.5]) for (let i = 0; i < 11; i++) { m.in(-15 + i * 3, 1.6, z, z > 0 ? 0 : Math.PI, () => m.disc(0, 0, .06, .42, '#d7d5ca')); } for (const z of [-4.7, 4.7]) m.bar([-18, 7.4, z], [18, 7.4, z], .05, '#d8d7d2', 'metal'); m.block(hull, -2, 9);
}

/** Pointe-à-Callière, Dan Hanganu, 1992: gray limestone wedge and a round lookout tower on the city's founding site. */
function callieres(m) {
    const p = m.footprint('w87411702'), S = '#a8a59b'; m.prism(p, -2, 15.5, { style: 'ashlar', color: S, solid: true, roof: { color: '#8a877e' } }); m.prism(p.map(([x, z]) => [x * .93 - .6, z * .86 + .6]), 15.5, 18.6, { style: 'greenGlass', color: '#7d8b8c', floor: 3, bay: 2.4, roof: { color: '#8a877e' } });
    const [tx, tz] = m.local(245.5, 211.5); m.prism(ngon(20, 4.7, tx, tz), -2, 26, { style: 'ashlar', color: S, solid: true, roof: false }); m.prism(ngon(20, 4.3, tx, tz), 26, 31, { style: 'greenGlass', color: '#8fa0a2', floor: 5, bay: 1.4, roof: false }); m.lathe(tx, 31, tz, [[5.2, 0], [5.2, .8], [.1, 1.4]], '#8b8f90', 'metal', 20); m.bar([tx, 32, tz], [tx, 38, tz], .09, '#c9c9c4', 'metal');
    for (let i = 0; i < 6; i++) m.window(-6 - i * 6.2, 4 + (i % 2) * 4.6, .8 - 6.35, 2.2, 3.2, { trim: .1 });
}

/** The red neon FARINE FIVE ROSES on the roof of the flour mill, up since 1948. */
function roses(m) {
    const y = 74.4, W = 42; for (let i = 0; i <= 12; i++) { const x = -W / 2 + i * W / 12; m.bar([x, y - 3.4, 0], [x, y + 14.8, 0], .14, '#4d5052', 'metal', 4); m.bar([x, y - 3.4, -4], [x, y + 9, 0], .1, '#4d5052', 'metal', 4); } for (const h of [.4, 5.8, 7.6, 14.6]) m.bar([-W / 2, y + h, 0], [W / 2, y + h, 0], .12, '#4d5052', 'metal', 4);
    for (const s of [0, Math.PI]) m.in(0, 0, 0, s, () => { m.sign('FARINE', 0, y + 11, .3, 26, 6.2, { color: '#d22a22', font: 'Arial, Helvetica, sans-serif', weight: 800 }); m.sign('FIVE ROSES', 0, y + 3.2, .3, W, 6.4, { color: '#d22a22', font: 'Arial, Helvetica, sans-serif', weight: 800 }); });
}

export default [
    landmark('Tour de l’Horloge', gps(895, -836), 281.7, ['w161206731'], clockTower, { y: 13.6, radius: 26, description: 'This clock tower of 1922 stands at the entrance to the old harbor in memory of the sailors of the merchant marine lost in the First World War. Its mechanism came from Gillett and Johnston in England, and captains set their watches by it.' }),
    landmark('La Grande Roue de Montréal', gps(669, -420), 268, [], wheel, { y: 10.6, radius: 32, description: 'The observation wheel opened in 2017, for the city’s 375th anniversary. It is 60 meters high and carries 42 closed cabins, so it runs in winter too.' }),
    landmark('Silo no. 5', gps(555, 701), 275, ['w47175253'], silo, { y: 12.8, radius: 60, description: 'A chain of grain elevators built in stages between 1903 and 1958, when Montréal was one of the great grain ports of the world. The last grain left in the 1990s and the silos have stood empty since.' }),
    landmark('Bota Bota', gps(479, 538), 6, ['w264794457'], ship, { y: 6 }),
    landmark('Pointe-à-Callière', gps(241, 219), 304, ['w87411702'], callieres, { y: 13.3, radius: 30, description: 'Montréal’s museum of archaeology and history stands where the settlement of Ville-Marie was founded on May 17, 1642. The remains of the first fort, of the first Catholic cemetery and of the city’s earliest sewer lie underneath.' }),
    landmark('Farine Five Roses', gps(511, 1419), 97, [], m => m.in(0, -13.3, 0, 0, () => roses(m)), { y: 13.3 })
];
