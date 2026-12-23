import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBuildingStudio } from './buildings.js';
import { createUcscLandmarkStudio } from './ucscLandmarks.js';

test('photo-informed landmarks preserve grounded solid footprints and distinctive silhouettes', () => {
    const studio = createBuildingStudio();
    const landmarks = createUcscLandmarkStudio(studio);
    const features = {
        arc: 'ARC gabled roof', darc: 'DARC upper gallery',
        hahn: 'Hahn broad roof', baskin: 'Baskin sawtooth roof'
    };
    for (const [profile, feature] of Object.entries(features)) {
        const building = landmarks.createBuilding({ profile, style: 'campusConcrete', width: 20, depth: 12, height: 10, floors: 2 });
        assert.equal(building.userData.building.referenceProfile, profile);
        const shell = building.children[0];
        assert(!shell.userData.noCollision, 'main footprint must remain solid');
        assert.equal(shell.position.y - shell.scale.y / 2, 0, 'the foundation sits at ground level');
        assert(building.getObjectByName(feature), `${profile} lacks its reference-inspired feature`);
        assert(building.children.slice(1).every(child => child.userData.noCollision), 'decorative facade should not snag walking');
        const ray = new THREE.Raycaster(new THREE.Vector3(0, 1.7, 10), new THREE.Vector3(0, 0, -1), 0, 10);
        building.updateMatrixWorld(true);
        assert(ray.intersectObject(shell).length > 0, `${profile} should block a walk through its solid shell`);
    }
    assert.throws(() => landmarks.createBuilding({ profile: 'unknown' }), /Unknown UCSC landmark/);
    landmarks.dispose(); studio.dispose();
    assert.throws(() => landmarks.createBuilding({ profile: 'arc' }), /disposed/);
});
