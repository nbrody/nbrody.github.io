/**
 * Cities use ordinary depth instead of the renderer's logarithmic depth buffer. Logarithmic depth writes
 * gl_FragDepth, which turns off early depth rejection, so every hidden facade would be shaded in full.
 * Everything drawn together with a city must agree, hence plainDepth(root) for all of its materials,
 * and cityCamera() to keep near/far in a range where 24 bits are enough.
 */
import * as THREE from 'three';

for (const k of ['logdepthbuf_fragment', 'logdepthbuf_pars_fragment', 'logdepthbuf_pars_vertex', 'logdepthbuf_vertex'])
    THREE.ShaderChunk[k] = THREE.ShaderChunk[k].replace(/#ifdef USE_LOGDEPTHBUF\b/g, '#if defined( USE_LOGDEPTHBUF ) && !defined( PLAIN_DEPTH )')
        .replace(/#if defined\( USE_LOGDEPTHBUF \) && defined/g, '#if defined( USE_LOGDEPTHBUF ) && !defined( PLAIN_DEPTH ) && defined');

export function plainMaterial(m) { if (m && m.defines?.PLAIN_DEPTH === undefined) { m.defines = { ...m.defines, PLAIN_DEPTH: '' }; m.needsUpdate = true; } return m; }
export function plainDepth(root) { root.traverse(o => { for (const m of [].concat(o.material || [])) plainMaterial(m); }); return root; }

/** Fit the clip range to how high the camera is above what is under it: ground, bridge, roof or the floor of a room. */
export function cityCamera(camera, height) {
    const near = Math.min(400, Math.max(.15, height * .03)), far = Math.max(130000, height * 60);
    if (Math.abs(camera.near / near - 1) > .2 || Math.abs(camera.far / far - 1) > .2) { camera.near = near; camera.far = far; camera.updateProjectionMatrix(); }
}
