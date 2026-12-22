import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BayAreaTerrain } from '../js/bayArea/bayArea.js';

test('Bay Area detail masks restore original alpha and expose rendered triangle heights', () => {
    const scene = new THREE.Scene(), terrain = new BayAreaTerrain(scene);
    terrain.resolution = 32; terrain.createTerrain();
    const mesh = terrain.terrainMesh, colors = mesh.geometry.getAttribute('color');
    const original = Array.from({ length: colors.count }, (_, i) => colors.getW(i));
    terrain.setDetailMask({ x: 0, z: 0, halfSize: 5000, blend: 1000 });
    assert(Array.from({ length: colors.count }, (_, i) => colors.getW(i)).some((a, i) => a < original[i]));
    terrain.setDetailMask(null);
    assert.deepEqual(Array.from({ length: colors.count }, (_, i) => colors.getW(i)), original);
    scene.updateMatrixWorld(true);
    for (const [x, z] of [[-12000, 4000], [3000, -6000], [9000, 9000]]) {
        const hit = new THREE.Raycaster(new THREE.Vector3(x, 3000, z), new THREE.Vector3(0, -1, 0)).intersectObject(mesh)[0];
        assert(hit && Math.abs(hit.point.y - terrain.getRenderedElevationAtLocal(x, z)) < .001);
    }
    terrain.dispose();
});
