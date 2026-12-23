/** Still visitors: a few baked figures, instanced. Pose 'stand', 'lean' (elbows on a rail) or 'sit' (on ground or bench). */
import * as THREE from 'three';
import { Batch } from './kit.js';

const SHIRT = ['#d8573f', '#2f5f8c', '#e8e2d2', '#e0ab3c', '#4c7a5a', '#26292e', '#8a5a7c', '#7fb0c4'], LEGS = ['#2c3a52', '#6e6350', '#20242a', '#8d8270', '#33507a'], SKIN = ['#eec4a2', '#c48f68', '#8a5c3e', '#dba87f'], HAIR = ['#2a1b12', '#6a4628', '#b08b52', '#151312'];
function figure(pose, k) {
    const b = new Batch(), shirt = SHIRT[k % 8], legs = LEGS[k % 5], skin = SKIN[k % 4], hair = HAIR[(k * 3 + 1) % 4], y = pose === 'sit' ? -.42 : 0, up = pose === 'sit' ? -.74 : 0, lean = pose === 'lean' ? .18 : 0;
    for (const s of [-1, 1]) { if (pose === 'sit') { b.beam([s * .1, .5 + y, 0], [s * .12, .5 + y, -.42], .13, .14, legs); b.beam([s * .12, .5 + y, -.42], [s * .12, .1 + y, -.5], .11, .11, k % 2 ? skin : legs); } else { b.beam([s * .1, .04, 0], [s * .09, .88, 0], .13, .14, legs); b.box(s * .1, 0, -.04, .1, .08, .26, '#1c1c1e'); } b.beam([s * .24, 1.38 + up, -lean], [s * .27, 1.08 + up, -lean - (pose === 'lean' ? .16 : 0)], .09, .1, shirt); b.beam([s * .27, 1.08 + up, -lean - (pose === 'lean' ? .16 : 0)], [s * (pose === 'lean' ? .12 : .26), (pose === 'lean' ? 1.12 : .84) + up, -lean - (pose === 'lean' ? .42 : .06)], .07, .08, skin); }
    b.at(0, .84 + up, -lean * .5, 0, q => { q.cyl(0, 0, 0, .17, .2, .58, shirt, 8); q.cyl(0, .56, -lean * .4, .06, .06, .12, skin, 6); q.sphere(0, .78, -lean * .5, .115, skin, 8, 1.15); q.sphere(0, .82, -lean * .5 + .02, .122, hair, 8, 1); }); return b.geometry();
}
/** list: [x, z, heading in degrees, pose?, y?]. Heights default to the ground or the deck above it. */
export function crowd(kit, M, list, range = 260) {
    const groups = new Map(), O = new THREE.Object3D(), out = []; list.forEach((p, i) => { const pose = p[3] || 'stand', k = (i * 7 + Math.round(p[0])) % 8, key = pose + k; if (!groups.has(key)) groups.set(key, { pose, k, at: [] }); groups.get(key).at.push(p); });
    for (const { pose, k, at } of groups.values()) { const m = new THREE.InstancedMesh(figure(pose, k), M.matte, at.length); at.forEach((p, i) => { O.position.set(p[0], p[4] ?? Math.max(kit.field.at(p[0], p[1]), kit.decks.at(p[0], p[1], 40)), p[1]); O.rotation.y = -p[2] * Math.PI / 180; O.scale.setScalar(.93 + (i * 13 % 7) * .02); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.castShadow = m.receiveShadow = true; m.userData.noCollision = true; m.computeBoundingSphere(); kit.group.add(m); out.push(m); }
    const [cx, cz] = [list.reduce((s, p) => s + p[0], 0) / list.length, list.reduce((s, p) => s + p[1], 0) / list.length], R = Math.max(...list.map(p => Math.hypot(p[0] - cx, p[1] - cz))) + range; return (dt, t, eye) => { const v = !eye || Math.hypot(eye.x - cx, eye.z - cz) < R; for (const m of out) m.visible = v; };
}
