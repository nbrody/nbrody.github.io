import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTreeNursery, pickSpecies, REGIONS, SPECIES } from '../devTools/treeNursery/trees.js';

function transforms(tree) {
    return tree.children.map(child => child.isInstancedMesh
        ? [...child.instanceMatrix.array, ...(child.instanceColor?.array || [])]
        : [...child.position.toArray(), ...child.quaternion.toArray(), ...child.scale.toArray()]);
}

test('regional choices are seeded, repeatable, and belong to the palette', () => {
    for (const [region, preset] of Object.entries(REGIONS)) {
        const allowed = new Set(preset.choices.map(([key]) => key));
        for (let i = 0; i < 30; i++) {
            const seed = `tree-${i}`;
            const result = pickSpecies(region, seed);
            assert.equal(result, pickSpecies(region, seed));
            assert(allowed.has(result));
            assert(SPECIES[result], `${region} refers to missing species ${result}`);
        }
    }
    assert.throws(() => pickSpecies('unknown'), /Unknown tree region/);
});

test('tree form, dimensions and colors repeat for a seed and vary across seeds', () => {
    const nursery = createTreeNursery();
    for (const species of Object.keys(SPECIES)) {
        const options = { species, seed: 'specimen', height: 12, season: 'autumn' };
        const first = nursery.createTree(options), duplicate = nursery.createTree(options);
        const variation = nursery.createTree({ ...options, seed: 'different' });
        assert.deepEqual(transforms(first), transforms(duplicate), species);
        assert.notDeepEqual(transforms(first), transforms(variation), species);
        assert(first.userData.tree.height >= 10.8 && first.userData.tree.height <= 13.2);
        assert.equal(first.position.y, 0, 'root is positioned at terrain level');
        const bounds = new THREE.Box3().setFromObject(first);
        const size = bounds.getSize(new THREE.Vector3());
        assert(size.y > 6 && size.y < 17, `${species} has an unexpected world height ${size.y}`);
        assert(size.x > 0 && size.z > 0, `${species} has no canopy width`);
        assert(first.children.some(child => child.name === 'Canopy' && child.userData.noCollision));
        assert(first.children.every(child => child.scale.toArray().every(Number.isFinite)));
    }
    nursery.dispose();
});

test('nursery shares resources, disposes them once and rejects further use', () => {
    const nursery = createTreeNursery();
    const first = nursery.createTree({ species: 'coastRedwood', seed: 1 });
    const second = nursery.createTree({ species: 'coastRedwood', seed: 2 });
    const trunk = first.children[0];
    assert.equal(trunk.geometry, second.children[0].geometry);
    assert.equal(trunk.material, second.children[0].material);
    let geometryDisposals = 0, materialDisposals = 0;
    trunk.geometry.addEventListener('dispose', () => geometryDisposals++);
    trunk.material.addEventListener('dispose', () => materialDisposals++);
    nursery.dispose();
    nursery.dispose();
    assert.equal(geometryDisposals, 1);
    assert.equal(materialDisposals, 1);
    assert.throws(() => nursery.createTree({ species: 'coastRedwood' }), /disposed/);
});

test('invalid tree configuration fails clearly', () => {
    const nursery = createTreeNursery();
    assert.throws(() => nursery.createTree({ species: 'nonexistent' }), /Unknown tree species/);
    assert.throws(() => nursery.createTree({ species: 'redOak', height: -1 }), /positive finite/);
    assert.throws(() => nursery.createTree({ species: 'redOak', season: 'winter' }), /Unknown season/);
    nursery.dispose();
});

test('forest batching preserves planting transforms, trunk collision and seed variation', () => {
    const nursery = createTreeNursery();
    const plantings = [
        { species: 'coastRedwood', seed: 1, x: 0, y: 0, z: 0, height: 20 },
        { species: 'coastRedwood', seed: 2, x: 8, y: 1, z: 0, height: 25 },
        { species: 'pacificMadrone', seed: 3, x: 4, y: 0, z: 5 }
    ];
    const forest = nursery.createForest(plantings, { cellSize: 40 });
    forest.updateMatrixWorld(true);
    assert.equal(forest.userData.plantings.length, 3);
    const trunks = forest.children.filter(child => !child.userData.noCollision);
    assert(trunks.every(child => child.isInstancedMesh));
    assert.equal(trunks.reduce((total, child) => total + child.count, 0), 3);
    const ray = new THREE.Raycaster(new THREE.Vector3(-4, 1.5, 0), new THREE.Vector3(1, 0, 0), 0, 5);
    assert(ray.intersectObjects(trunks).length, 'batched trunks must still block walking');
    assert(forest.children.some(child => child.userData.noCollision && child.instanceColor));
    assert.throws(() => nursery.createForest([{ ...plantings[0], x: NaN }]), /Invalid forest planting/);
    nursery.dispose();
});
