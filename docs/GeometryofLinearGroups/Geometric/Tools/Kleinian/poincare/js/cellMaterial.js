import * as THREE from 'three';
import { wallF } from './math.js';
import { vertexShader, fragmentShader, MAX_FACES } from './shaders.js';
import { mirrorDefaults } from './mirror.js';

export const EMPTY = new THREE.Vector4(0, 0, 100, 99.995);
export function cellMaterial(palette = {}) {
    return new THREE.ShaderMaterial({
        uniforms: {
            u_cameraPos: { value: new THREE.Vector3() },
            u_faces: { value: Array.from({ length: MAX_FACES }, () => EMPTY.clone()) },
            u_faceColor: { value: Array.from({ length: MAX_FACES }, () => new THREE.Vector4(0.6, 0.6, 0.7, 0)) },
            u_focus: { value: false },
            u_faceCount: { value: 0 },
            u_time: { value: 0 },
            u_opacity: { value: 1.0 },
            u_edgeLines: { value: 0 },
            // cosine-palette settings; a palette of hex colors has none (faces take u_faceColor)
            u_colorMode: { value: palette.mode ?? 2 },
            u_colorOffset: { value: palette.offset ? palette.offset.clone() : new THREE.Vector3() },
            u_colorFreq: { value: palette.freq ?? 0 },
            u_uhs: { value: false },
            u_ceiling: { value: 0 },           // UHS cutaway height (0 = off)
            u_lightMode: { value: 0 },
            u_bgColor: { value: new THREE.Color(0x05070f) },
            u_tieDye: { value: false },
            u_maxBounces: { value: mirrorDefaults.maxBounces },
            u_edgeLightWidth: { value: mirrorDefaults.edgeLightWidth },
            u_lightIntensity: { value: mirrorDefaults.lightIntensity }
        },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: true,
        depthTest: true,
        side: THREE.BackSide
    });
}

// In the spare component of each colour keep the selection (1–3) and
// certificate (4) independently. Both follow the exact ray hit, including
// a back wall seen through an open face. No extra per-wall uniforms.
export function focusFaces(material, marks, certificate = false) {
    const { u_faceColor, u_focus } = material.uniforms;
    let active = false;
    u_faceColor.value.forEach((c,i) => {
        const pick = certificate ? c.w % 4 : (marks.get(i) || 0);
        const proof = certificate ? marks.has(i) : c.w >= 4;
        c.w = pick + (proof ? 4 : 0);
        if (c.w) active = true;
    });
    u_focus.value = active;
}

// Intersect the ray with the same implicit walls used for shading.
// Check both roots. A ray entering through a free face can hit a far
// wall, and solving via q avoids cancellation at nearly planar walls.
export function pickBallFace(ray, covectors) {
    const { origin:o, direction:d } = ray;
    let nearest = Infinity, index = -1, point;
    for (const [i,w] of covectors.entries()) {
        const a = -w.w, b = d.dot(w) - w.w*o.dot(d), c = wallF(o,w);
        const disc = b*b - a*c;
        if (disc < 0) continue;
        const q = -b - (b < 0 ? -1 : 1)*Math.sqrt(disc);
        for (const t of [q/a, c/q]) {
            if (!(t > 1e-6 && t < nearest)) continue;
            const p = ray.at(t, new THREE.Vector3());
            if (p.lengthSq() > 1 + 1e-8 || covectors.some(v => wallF(p,v) > 1e-7)) continue;
            nearest = t; index = i; point = p;
        }
    }
    return { index, point };
}
