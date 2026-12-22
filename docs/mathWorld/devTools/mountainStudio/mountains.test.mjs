import test from 'node:test';
import assert from 'node:assert/strict';
import { createMountain, MOUNTAIN_PRESETS } from './mountains.js';

function arrays(mountain) { const g = mountain.children[0].geometry; return [Array.from(g.attributes.position.array), Array.from(g.attributes.color.array)]; }
test('all presets generate a finite, grounded mountain with upward height', () => {
    for (const preset of Object.keys(MOUNTAIN_PRESETS)) {
        const mountain = createMountain({ preset, width: 110, height: 70, depth: 80 });
        const mesh = mountain.children[0], geometry = mesh.geometry;
        assert(geometry.attributes.position.count > 100);
        assert([...geometry.attributes.position.array, ...geometry.attributes.normal.array].every(Number.isFinite));
        assert.equal(geometry.boundingBox.min.y, 0);
        assert(Math.abs(geometry.boundingBox.max.y - 70) < 0.001);
        assert(geometry.boundingSphere.radius > 30);
        assert.equal(mountain.userData.mountain.preset, preset);
    }
});
test('same seed and settings reproduce geometry; changes alter silhouette', () => {
    const settings = {preset: 'redRock', seed: 'alpha', width: 70, height: 90, depth: 60};
    assert.deepEqual(arrays(createMountain(settings)), arrays(createMountain(settings)));
    assert.notDeepEqual(arrays(createMountain(settings))[0], arrays(createMountain({...settings, seed: 'beta'}))[0]);
    assert.notDeepEqual(arrays(createMountain(settings))[0], arrays(createMountain({...settings, roughness: 0}))[0]);
});
test('bad presets, dimensions and silhouette settings fail clearly', () => {
    assert.throws(() => createMountain({preset:'bad'}), /Unknown mountain/);
    for (const dimension of ['width', 'height', 'depth']) assert.throws(() => createMountain({[dimension]:0}), /positive/);
    assert.throws(() => createMountain({roughness:1.2}), /roughness/);
});

test('side faces wind outward so peaks render from outside and remain raycastable', async () => {
    const THREE = await import('three');
    for (const preset of Object.keys(MOUNTAIN_PRESETS)) {
        const mountain = createMountain({ preset });
        mountain.updateMatrixWorld(true);
        const mesh = mountain.children[0], positions = mesh.geometry.attributes.position;
        const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
        // Last 32 triangles form the summit cap; inspect all side triangles.
        for (let i = 0; i < positions.count - 96; i += 3) {
            a.fromBufferAttribute(positions, i); b.fromBufferAttribute(positions, i + 1); c.fromBufferAttribute(positions, i + 2);
            const normal = b.clone().sub(a).cross(c.clone().sub(a));
            const center = a.clone().add(b).add(c).multiplyScalar(1 / 3);
            assert(normal.x * center.x + normal.z * center.z > 0, `${preset}: inward side face ${i / 3}`);
        }
        const ray = new THREE.Raycaster(new THREE.Vector3(0, MOUNTAIN_PRESETS[preset].height + 10, 0), new THREE.Vector3(0, -1, 0));
        assert(ray.intersectObject(mesh).length > 0, `${preset}: no visible top surface`);
    }
});

test('Sedona uses nursery formations under its landmark, clear of the starting route', async () => {
    const THREE = await import('three');
    const { RedRockCrossing } = await import('../../js/sedona/redRockCrossing.js');
    const group = new THREE.Group();
    const level = new RedRockCrossing(group);
    level.createCathedralRock();
    group.updateMatrixWorld(true);
    assert.equal(group.children.length, 1);
    const landmark = group.children[0];
    assert.equal(landmark.userData.name, 'Cathedral Rock');
    assert(landmark.userData.isInteractable);
    assert.equal(landmark.children.length, 5);
    for (const child of landmark.children) assert.equal(child.userData.mountain.preset, 'redRock');
    for (const spire of landmark.children.slice(0, 4)) {
        assert(Math.abs(spire.position.y + landmark.position.y - level.localHeight(landmark.position.x + spire.position.x, landmark.position.z + spire.position.z)) < .001);
    }
    const ray = new THREE.Raycaster(new THREE.Vector3(56, level.localHeight(56, -268) + 1.7, -268), new THREE.Vector3(0, 0, -1), 0, 60);
    assert.equal(ray.intersectObject(landmark, true).length, 0);
});
