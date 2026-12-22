import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BarbudaTerrain, CocoPointBeach, BARBUDA_CENTER, BARBUDA_SPAWN, coastInfo, getElevation, gpsToLocal, localToGps } from './index.js';
import { Player } from '../player.js';
import { VRMode } from '../vr/vrMode.js';

const context = new Proxy({ measureText: text => ({ width: String(text).length * 10 }) }, { get: (o, k) => o[k] || (() => {}) });
const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { createElement: () => ({ getContext: () => context }), getElementById: () => prompt, addEventListener() {} };

async function fixture() {
    const scene = new THREE.Scene(), regional = new BarbudaTerrain(scene); await regional.generate();
    const group = new THREE.Group(); scene.add(group);
    const beach = new CocoPointBeach(group, (x, z) => regional.getElevationAtLocal(x, z), regional);
    await beach.generate(); scene.updateMatrixWorld(true); return { scene, regional, group, beach };
}

test('Barbuda uses sampled elevation and mapped island coastline', () => {
    assert(Number.isFinite(getElevation(BARBUDA_CENTER.lat, BARBUDA_CENTER.lon)));
    const p = gpsToLocal(17.55, -61.76), roundTrip = localToGps(p.x, p.z);
    assert(Math.abs(roundTrip.lat - 17.55) < 1e-9 && Math.abs(roundTrip.lon + 61.76) < 1e-9);
    assert(coastInfo(BARBUDA_SPAWN.x, BARBUDA_SPAWN.z).inside, 'arrival should be on the island');
    assert(!coastInfo(-100, 0).inside && coastInfo(100, 0).inside, 'Caribbean lies west of Cocoa Point beach');
});

test('beach, trees and boats are grounded and the local tile joins its region', async () => {
    const { regional, group, beach } = await fixture();
    for (const [x, z] of [[800, 0], [-800, 100], [0, 800], [0, -800]]) {
        assert(Math.abs(beach.getTerrainHeight(x, z) - regional.getRenderedElevationAtLocal(x, z)) < .001);
    }
    const ray = new THREE.Raycaster(new THREE.Vector3(BARBUDA_SPAWN.x, 100, BARBUDA_SPAWN.z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(beach.ground)[0]; assert(hit);
    assert(Math.abs(hit.point.y - beach.getTerrainHeight(BARBUDA_SPAWN.x, BARBUDA_SPAWN.z)) < .001);
    const vegetation = group.getObjectByName('Nursery forest');
    assert(vegetation && vegetation.userData.plantings.length > 25);
    for (const tree of vegetation.userData.plantings) {
        assert(coastInfo(tree.x, tree.z).inside);
        assert(Math.abs(tree.y - beach.getTerrainHeight(tree.x, tree.z)) < .001);
    }
    assert(group.getObjectByName('Sailboat') && group.getObjectByName('Sailing catamaran'));
    beach.dispose(); regional.dispose();
});

test('desktop and simulated VR can walk along the beach from arrival', async () => {
    const { scene, regional, group, beach } = await fixture();
    const player = new Player(new THREE.PerspectiveCamera(), {}, {}, group);
    player.setTerrainFunction((x, z) => beach.getTerrainHeight(x, z));
    player.placeOnTerrain(BARBUDA_SPAWN.x, BARBUDA_SPAWN.z); player.yaw = 0; player.enable(); player.keys.forward = true;
    for (let i = 0; i < 180; i++) player.update(.05);
    assert(player.localPosition.z < 40, `beach path blocked at ${player.localPosition.z}`);
    const world = { scene, camera: new THREE.PerspectiveCamera(), renderer: {}, locationGroup: group, locationContent: beach };
    world.player = new Player(world.camera, {}, world, group); world.player.setTerrainFunction((x, z) => beach.getTerrainHeight(x, z));
    const vr = new VRMode(world); vr.rig.position.set(BARBUDA_SPAWN.x, beach.getTerrainHeight(BARBUDA_SPAWN.x, BARBUDA_SPAWN.z), BARBUDA_SPAWN.z);
    scene.add(vr.rig); vr.lastHeadWorld.copy(vr.rig.position).add(new THREE.Vector3(0, world.player.eyeHeight, 0));
    vr.lastHeadDirection.set(0, 0, -1); vr.hasHeadPose = true;
    for (let i = 0; i < 400; i++) { vr._alignFloor(); vr._move(.05, { x: 0, y: -1 }); }
    assert(vr.lastHeadWorld.z < 40, `VR beach path blocked at ${vr.lastHeadWorld.z}`);
    beach.dispose(); regional.dispose();
});
