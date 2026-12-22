import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { UCSCCampus } from '../js/santaCruz/ucscCampus.js';

const context = { fillRect() {}, strokeRect() {}, fillText() {}, measureText(text) { return { width: text.length * 12 }; } };
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };

test('flower batches retain seeded placement, colors, and terrain alignment', () => {
    const make = () => {
        const group = new THREE.Group();
        const campus = new UCSCCampus(group, (x, z) => .01*x + .02*z);
        campus.createMeadowFlowers();
        return { group, campus };
    };
    const first = make(), second = make();
    assert.equal(first.group.children.length, 3);
    const [stems, petals, centers] = first.group.children;
    assert(stems.count > 0);
    assert.equal(petals.count, stems.count * 5);
    assert.equal(centers.count, stems.count);
    for (let i = 0; i < 3; i++) {
        const a = first.group.children[i], b = second.group.children[i];
        assert(a.isInstancedMesh && a.userData.noCollision);
        assert.deepEqual(Array.from(a.instanceMatrix.array), Array.from(b.instanceMatrix.array));
    }
    assert.deepEqual(Array.from(petals.instanceColor.array), Array.from(second.group.children[1].instanceColor.array));
    const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3();
    for (let i = 0; i < stems.count; i++) {
        stems.getMatrixAt(i, matrix); matrix.decompose(position, rotation, scale);
        assert(Math.abs(position.y - .2 * scale.y - first.campus.getTerrainHeight(position.x, position.z)) < .0001);
    }
    first.campus.dispose(); second.campus.dispose();
});

test('instanced facade detail leaves the solid library wings collision-ready', () => {
    const group = new THREE.Group(), campus = new UCSCCampus(group, () => 0);
    campus.createMcHenryLibrary(); group.updateMatrixWorld(true);
    const lib = group.children.find(child => child.userData.name === 'McHenry Library');
    const batches = [];
    lib.traverse(object => { if (object.name === 'Facade mullions') batches.push(object); });
    assert.equal(batches.length, 26);
    assert(batches.every(batch => batch.isInstancedMesh && batch.userData.noCollision && batch.count > 0));
    // The central north wing must still block a player approaching from the courtyard.
    const wing = lib.children.find(child => child.isGroup && child.children.some(part => part.name === 'Facade mullions'));
    const core = wing.children.find(child => child.isMesh && !child.isInstancedMesh && child.material.transparent);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 1.7, -35), new THREE.Vector3(0, 0, -1), 0, 10);
    assert(ray.intersectObject(core).length > 0, 'wing glass core no longer blocks the facade');
    assert(!core.userData.noCollision);
    campus.dispose();
});
