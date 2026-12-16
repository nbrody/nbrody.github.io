import * as THREE from 'three';
import { vertexShader, fragmentShader, MAX_FACES } from './shaders.js';
import { mirrorDefaults } from './mirror.js';

export const EMPTY = new THREE.Vector4(0, 0, 100, 99.995);
export function cellMaterial(palette = {}) {
    return new THREE.ShaderMaterial({
        uniforms: {
            u_cameraPos: { value: new THREE.Vector3() },
            u_faces: { value: Array.from({ length: MAX_FACES }, () => EMPTY.clone()) },
            u_faceColor: { value: Array.from({ length: MAX_FACES }, () => new THREE.Vector3(0.6, 0.6, 0.7)) },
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
