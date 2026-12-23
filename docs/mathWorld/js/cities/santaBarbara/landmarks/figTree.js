/** The Moreton Bay Fig at Chapala and Montecito streets: one enormous tree, buttress roots and all. */
import * as THREE from 'three';
import { Model } from '../kit.js';

export const figTree = {
    name: 'Moreton Bay Fig Tree', at: [34.4136443, -119.6940334], heading: 0, radius: 40, type: 'nature',
    description: 'An Australian fig planted as a seedling in 1876 and moved to this corner a year later. In 1997 its crown measured 176 feet across, among the widest of any tree of its kind in the country. The tall fins at the base are roots that brace the trunk.',
    build(kit) {
        const m = new Model(kit), B = '#8f8778', D = '#7d7567'; m.lathe(0, -.4, 0, [[2.9, 0], [2.5, .8], [2.05, 2], [1.9, 3.4], [2.2, 5]], B, { n: 14 });
        // Buttress roots: thin curved fins that sink into the lawn.
        for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283 + Math.sin(i * 3.1) * .12, L = 5.5 + 4 * Math.abs(Math.sin(i * 2.3)), n = 7; let p = null; for (let k = 0; k <= n; k++) { const t = k / n, r = 1.6 + L * t, b = a + .35 * Math.sin(i * 1.7 + t * 3) * t, h = 2.5 * (1 - t) ** 1.7, q = [r * Math.cos(b), m.ground(r * Math.cos(b), r * Math.sin(b)) - .15, r * Math.sin(b)]; if (p) { const w = .2 * (1 - t) + .1, sx = -Math.sin(b) * w, sz = Math.cos(b) * w, hp = p.h; for (const s of [-1, 1]) m.quad([p.q[0] + s * sx, p.q[1], p.q[2] + s * sz], [q[0] + s * sx, q[1], q[2] + s * sz], [q[0], q[1] + h + .22, q[2]], [p.q[0], p.q[1] + hp + .22, p.q[2]], i % 2 ? B : D); } p = { q, h }; } }
        // Limbs reach out nearly level, then turn up into the canopy.
        const tips = []; for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + .25 * Math.sin(i * 5), R = 13 + 5 * Math.abs(Math.cos(i * 1.9)); let p = [1.4 * Math.cos(a), 3.6, 1.4 * Math.sin(a)], r = .85; for (let k = 1; k <= 5; k++) { const t = k / 5, b = a + .22 * Math.sin(i + k), q = [R * t * Math.cos(b), 4 + 6.4 * t ** .75 + (i % 3) * t * 1.4, R * t * Math.sin(b)]; m.bar(p, q, r, B, { n: 8 }); m.ball(...q, r * .98, B, { n: 7 }); p = q; r *= .74; } tips.push(p); } m.solid(0, 0, 4.4, 4.4, -2, 8);
        m.finish(); canopy(kit, tips);
    },
};

/** Overlapping leaf domes on an ellipsoid 53 m across and 23 m high. */
function canopy(kit, tips) {
    const N = 5200, card = new THREE.BufferGeometry(), v = [], c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 8 + 5.6 * Math.sqrt(i) * 1.15; g.save(); g.translate(64 + r * Math.cos(a), 64 + r * Math.sin(a)); g.rotate(a + i); g.fillStyle = ['#5e7f3f', '#4d6c34', '#3c5829', '#6f8f4c'][i % 4]; g.beginPath(); g.ellipse(0, 0, 13, 5.4, 0, 0, 7); g.fill(); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; for (const s of [0, 1]) { const w = 1.15; if (s) v.push(-w, 0, -w, w, .3, -w, w, 0, w, -w, 0, -w, w, 0, w, -w, .3, w); else v.push(-w, -w, 0, w, -w, 0, w, w, .3, -w, -w, 0, w, w, .3, -w, w, 0); } card.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); card.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); card.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 12 }, () => [0, 1, 0]).flat(), 3));
    const mesh = new THREE.InstancedMesh(card, new THREE.MeshStandardMaterial({ map: t, alphaTest: .45, side: THREE.DoubleSide, roughness: .9, envMapIntensity: .5 }), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color(); let s = 1876; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < N; i++) { const q = tips[r() * tips.length | 0], mid = r() < .34, a = r() * 6.283, k = Math.sqrt(r()), R = mid ? 13 : 9.5, x = (mid ? 0 : q[0]) + R * k * Math.cos(a), z = (mid ? 0 : q[2]) + R * k * Math.sin(a), top = 21.5 * Math.sqrt(Math.max(.05, 1 - (x * x + z * z) / 760)), lump = 1.3 * Math.sin(x * .55) * Math.cos(z * .6), y = Math.max(5.6, r() < .8 ? top + lump - r() * r() * 5 : 6 + r() * (top - 6)); M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set((r() - .5) * 1.4, r() * 6.28, (r() - .5) * 1.4)), new THREE.Vector3(1, 1, 1).multiplyScalar(.75 + r() * .7)); mesh.setMatrixAt(i, M); mesh.setColorAt(i, C.setScalar((.42 + .68 * Math.min(1, y / (top + .1)) ** 2) * (.85 + r() * .3))); }
    mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); kit.group.add(mesh);
}
