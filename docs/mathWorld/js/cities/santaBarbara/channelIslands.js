/**
 * The Channel Islands as faint silhouettes on the southern horizon. Bearings and angular heights are computed from
 * the real positions and summit elevations, lowered by earth curvature with ordinary refraction.
 */
import * as THREE from 'three';

/** [lat, lon, elevation in meters] along each island's skyline, west to east. */
const ISLANDS = [
    [[34.035, -120.44, 10], [34.04, -120.40, 150], [34.03, -120.36, 253], [34.03, -120.32, 120], [34.02, -120.29, 8]],
    [[34.00, -120.24, 10], [33.99, -120.18, 180], [33.96, -120.12, 420], [33.95, -120.08, 484], [33.96, -120.03, 300], [33.98, -119.97, 60]],
    [[34.07, -119.92, 20], [34.05, -119.88, 280], [34.035, -119.83, 460], [34.03, -119.785, 747], [34.03, -119.75, 540], [34.02, -119.71, 330], [34.01, -119.68, 400], [34.01, -119.63, 551], [34.02, -119.58, 330], [34.04, -119.53, 90]],
    [[34.015, -119.445, 20], [34.015, -119.435, 283], [34.01, -119.415, 120], [34.01, -119.40, 40], [34.01, -119.395, 90], [34.015, -119.365, 65], [34.015, -119.355, 5]],
];
const FAR = 43500;

export function channelIslands(world) {
    const p = [], idx = [], o = world.frame;
    for (const line of ISLANDS) {
        const fine = []; line.forEach((a, i) => { const b = line[i + 1]; if (!b) return fine.push(a); for (let k = 0; k < 6; k++) { const t = k / 6, w = Math.sin((i * 6 + k) * 2.7) * .07 + Math.sin((i * 6 + k) * 5.3) * .05; fine.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (a[2] + (b[2] - a[2]) * t) * (1 + (k ? w : 0))]); } });
        fine.forEach(([lat, lon, h], i) => {
            const q = o.toLocal(lat, lon), d = Math.hypot(q.x, q.z), s = FAR / d, y = Math.max(-40, (h - .0000000675 * d * d) * s), v = p.length / 3; p.push(q.x * s, -60, q.z * s, q.x * s, y, q.z * s); if (i) idx.push(v - 2, v, v + 1, v - 2, v + 1, v - 1);
        });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#8fa9bf', side: THREE.DoubleSide, transparent: true, opacity: .62, fog: false, depthWrite: false })); m.name = 'Channel Islands'; m.frustumCulled = false; m.renderOrder = 1; m.userData.noCollision = true; world.landmarks.add(m); return m;
}
