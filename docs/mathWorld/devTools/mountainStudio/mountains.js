/** Seeded, low-poly landforms for MathWorld. Dimensions are in world units. */
import * as THREE from 'three';
import { STYLE } from '../style.js';

export const MOUNTAIN_PRESETS = Object.freeze({
    coastal: { name: 'Coastal ridge', description: 'Broad, weathered coastal hills', width: 150, height: 48, depth: 120, color: STYLE.foliage, strata: 0.05, profile: 1.2 },
    granite: { name: 'Granite peak', description: 'A cool, steep rocky summit', width: 130, height: 105, depth: 115, color: STYLE.stone, strata: 0.08, profile: 0.72 },
    redRock: { name: 'Red-rock butte', description: 'Layered sandstone mesas and cliffs', width: 130, height: 85, depth: 115, color: STYLE.sand, strata: 0.22, profile: 0.3 }
});

function generator(seed) {
    let state = 2166136261;
    for (const char of String(seed)) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
    return () => { state = (state + 0x6d2b79f5) | 0; let n = state; n = Math.imul(n ^ n >>> 15, n | 1); n ^= n + Math.imul(n ^ n >>> 7, n | 61); return ((n ^ n >>> 14) >>> 0) / 4294967296; };
}
const positive = (name, n) => {
    if (!Number.isFinite(n) || n <= 0) throw new Error(`${name} must be a positive finite number`);
    return n;
};

/**
 * Create a standalone, deterministic landform. Its origin is at the middle of
 * its base, y=0. Each call owns its geometry/material; dispose after removal.
 * `roughness` controls the silhouette, not the material. `castShadow` defaults
 * to false to keep large background landscapes affordable.
 */
export function createMountain({ preset = 'coastal', seed = 'ridge-01', width, height, depth, roughness = 0.45, castShadow = false } = {}) {
    const type = MOUNTAIN_PRESETS[preset];
    if (!type) throw new Error(`Unknown mountain preset: ${preset}`);
    width = positive('width', width ?? type.width);
    height = positive('height', height ?? type.height);
    depth = positive('depth', depth ?? type.depth);
    if (!Number.isFinite(roughness) || roughness < 0 || roughness > 1) throw new Error('roughness must be between 0 and 1');
    const rand = generator(seed), sides = 32, levels = 12;
    const phase = rand() * Math.PI * 2;
    const harmonics = Array.from({length: 4}, () => rand() * Math.PI * 2);
    const corner = Array.from({length: sides}, () => rand() * 2 - 1);
    const baseColor = new THREE.Color(type.color);
    // The shared sand hue is tinted with iron oxide for Sedona's sandstone.
    if (preset === 'redRock') baseColor.lerp(new THREE.Color(0x98432f), .6);
    const positions = [], colors = [];
    const points = [];
    for (let j = 0; j <= levels; j++) {
        const t = j / levels;
        // A mesa retains a broad cap; other peaks taper toward the summit.
        let envelope = preset === 'redRock' ? (t < .08 ? 1 - .16 * t / .08 : .84 * Math.pow(1 - (t - .08) / .92, .30)) : Math.pow(1 - t, type.profile);
        if (j === levels) envelope = preset === 'redRock' ? .13 : .035;
        const ridgeShift = Math.sin(t * 2.6 + phase) * roughness * .035;
        points[j] = [];
        for (let i = 0; i < sides; i++) {
            const a = i / sides * Math.PI * 2;
            const ridge = 1 + roughness * (.14 * Math.sin(a * 3 + harmonics[0]) + .11 * Math.sin(a * 5 + harmonics[1]) + .07 * corner[i]);
            const strata = preset === 'redRock' ? (j % 3 === 0 ? .96 : 1.02) : 1;
            const x = Math.cos(a) * width * .5 * envelope * ridge * strata + ridgeShift * width;
            const z = Math.sin(a) * depth * .5 * envelope * ridge * strata + Math.cos(t * 2.4 + phase) * roughness * .025 * depth;
            const y = Math.max(0, height * (t + (j && j < levels ? roughness * .009 * Math.sin(a * 4 + harmonics[2] + t * 7) : 0)));
            points[j].push([x, y, z]);
        }
    }
    const emit = (v, color) => { positions.push(...v); colors.push(color.r, color.g, color.b); };
    for (let j = 0; j < levels; j++) {
        const t = j / levels;
        const band = preset === 'redRock' ? Math.sin(j * 2.5 + harmonics[3]) * type.strata : Math.sin(j * 1.3 + harmonics[3]) * type.strata;
        for (let i = 0; i < sides; i++) {
            const next = (i + 1) % sides;
            const c = baseColor.clone().multiplyScalar(THREE.MathUtils.clamp(.85 + t * .13 + band + corner[i] * .05, .45, 1.28));
            // Counter-clockwise from outside.
            emit(points[j][i], c); emit(points[j + 1][next], c); emit(points[j][next], c);
            emit(points[j][i], c); emit(points[j + 1][i], c); emit(points[j + 1][next], c);
        }
    }
    // Cap the summit; the fan avoids a tiny dark hole when viewed from above.
    const summit = [0, height, 0], top = points[levels];
    for (let i = 0; i < sides; i++) {
        const c = baseColor.clone().multiplyScalar(1.02);
        emit(summit, c); emit(top[(i + 1) % sides], c); emit(top[i], c);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
    const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = !!castShadow; mesh.receiveShadow = true;
    const group = new THREE.Group(); group.name = `Mountain: ${type.name}`;
    group.userData.mountain = { preset, seed: String(seed), width, height, depth, roughness };
    group.add(mesh); return group;
}
