import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { UCSCCampus } from '../js/santaCruz/ucscCampus.js';
import { BAY_TREE, QUARRY_PADS } from '../js/santaCruz/quarryPlaza.js';

const context = new Proxy({ measureText: text => ({ width: String(text).length * 12 }),
    createRadialGradient: () => ({ addColorStop() {} }) }, { get: (o,k) => o[k] || (() => {}) });
globalThis.document = { createElement: () => ({ getContext: () => context }),
    getElementById: () => ({ classList: { add() {}, remove() {} }, querySelector() { return null; } }), addEventListener() {} };

test('Quarry landmarks are mapped, grounded and face their shared plaza', async () => {
    const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
    const campus = new UCSCCampus(group, (x,z) => .03*x - .04*z + Math.sin(x*.1));
    await campus.generate(); scene.updateMatrixWorld(true);
    const site = group.getObjectByName('Quarry Plaza'), bookstore = site.getObjectByName('Bay Tree Bookstore');
    const union = site.getObjectByName('Student Union');
    assert.deepEqual({ x: bookstore.position.x, z: bookstore.position.z }, BAY_TREE);
    assert.equal(bookstore.children.filter(wing => wing.name.startsWith('Bay Tree wing')).length, 3);
    assert(site.getObjectByName('Quarry Plaza paving').userData.noCollision);
    assert(site.getObjectByName('Sign: QUARRY PLAZA').userData.isInteractable);
    assert.equal(QUARRY_PADS.length, 2);
    for (const building of [...bookstore.children, union]) {
        const shell = building.children[0];
        const w = shell.scale.x, d = shell.scale.z;
        for (const x of [-w/2,0,w/2]) for (const z of [-d/2,0,d/2]) {
            const pt = shell.localToWorld(new THREE.Vector3(x/w,-.5,z/d));
            const local = group.worldToLocal(pt);
            assert(Math.abs(local.x) < campus.worldSize/2 && Math.abs(local.z) < campus.worldSize/2);
            assert(Math.abs(local.y - campus.getTerrainHeight(local.x,local.z)) < .001,
                `${building.name} does not meet ground at ${local.x}, ${local.z}`);
        }
    }
    const direction = object => new THREE.Vector3(0,0,1).applyQuaternion(object.getWorldQuaternion(new THREE.Quaternion()));
    assert(direction(bookstore.getObjectByName('Sign: BAY TREE BOOKSTORE')).x < -.99);
    assert(direction(union.getObjectByName('Sign: STUDENT UNION')).x > .99);
    assert(bookstore.getObjectByName('Bay Tree yellow awning').isInstancedMesh);
    assert.equal(bookstore.getObjectByName('Bookstore glazed door').count, 2);
    const apronRay = new THREE.Raycaster(new THREE.Vector3(284,campus.getTerrainHeight(284,-280)+2,-280), new THREE.Vector3(0,-1,0));
    assert(apronRay.intersectObject(site.getObjectByName('Quarry Plaza paving')).length, 'the plaza paving should meet the bookstore entrance');
    let facadeMeshes = 0; bookstore.traverse(object => { if (object.isMesh) facadeMeshes++; });
    assert(facadeMeshes < 50, `too many bookstore drawables: ${facadeMeshes}`);
    assert(campus.isNearBuilding(276,-278), 'plaza must remain clear of random forest trunks');
    campus.dispose();
});
