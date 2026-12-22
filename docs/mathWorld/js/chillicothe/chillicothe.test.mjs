import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ChillicotheTerrain, CHILLICOTHE_CENTER, gpsToLocal, localToGps, getElevation, riverCenterX, RIVER_LEVEL } from './chillicotheTerrain.js';
import { ThreeSistersPark, CHILLICOTHE_SPAWN, BARN_LOCAL } from './threeSistersPark.js';
import { Player } from '../player.js';
import { VRMode } from '../vr/vrMode.js';
const context = new Proxy({ measureText: text => ({ width: String(text).length * 12 }) }, { get: (o, k) => o[k] || (() => {}) });
const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { createElement: () => ({ getContext: () => context }), getElementById: () => prompt, addEventListener() {} };

test('offline terrain and mapped park coordinate are geographically consistent', () => {
    const h = getElevation(CHILLICOTHE_CENTER.lat, CHILLICOTHE_CENTER.lon);
    assert(h > 150 && h < 170, `unexpected park elevation ${h}`);
    const gps = localToGps(BARN_LOCAL.x, BARN_LOCAL.z), local = gpsToLocal(gps.lat, gps.lon);
    assert(Math.abs(local.x - BARN_LOCAL.x) < 1e-7 && Math.abs(local.z - BARN_LOCAL.z) < 1e-7);
    assert(BARN_LOCAL.x < 0 && BARN_LOCAL.z < 0);
});

test('Illinois River is east of the park and terrain returns to measured elevations', async () => {
    const scene = new THREE.Scene(), terrain = new ChillicotheTerrain(scene); await terrain.generate();
    const water = scene.getObjectByName('Illinois River'); water.updateMatrixWorld(true);
    const hit = x => new THREE.Raycaster(new THREE.Vector3(x, 300, 0), new THREE.Vector3(0, -1, 0)).intersectObject(water).length > 0;
    assert(!hit(0) && hit(riverCenterX(0)) && !hit(riverCenterX(0) + 300));
    assert(terrain.getElevationAtLocal(riverCenterX(0), 0) < RIVER_LEVEL);
    assert(Math.abs(terrain.getElevationAtLocal(0, 0) - getElevation(CHILLICOTHE_CENTER.lat, CHILLICOTHE_CENTER.lon)) < .001);
    terrain.dispose();
});

test('park tiles meet regional terrain and the meadow is walkable in desktop and VR', async () => {
    const scene = new THREE.Scene(), terrain = new ChillicotheTerrain(scene); await terrain.generate();
    const datum = getElevation(CHILLICOTHE_CENTER.lat, CHILLICOTHE_CENTER.lon), group = new THREE.Group(); group.position.y = datum; scene.add(group);
    const park = new ThreeSistersPark(group, (x, z) => terrain.getElevationAtLocal(x, z) - datum, terrain); await park.generate(); scene.updateMatrixWorld(true);
    for (const [x, z] of [[400,-100], [-400,100], [100,400], [0,-400]]) {
        assert(Math.abs(park.getTerrainHeight(x,z) + datum - terrain.getRenderedElevationAtLocal(x,z)) < .001);
    }
    for (const [x,z] of [[0,70], [0,-25], [BARN_LOCAL.x,BARN_LOCAL.z], [90,100]]) {
        const hit = new THREE.Raycaster(new THREE.Vector3(x,400,z), new THREE.Vector3(0,-1,0)).intersectObject(park.ground)[0];
        assert(hit && Math.abs(hit.point.y - datum - park.getTerrainHeight(x,z)) < .001);
    }
    const barn = group.getObjectByName('Three Sisters red barn');
    for (const x of [-9,0,9]) for (const z of [-13,0,13]) assert(Math.abs(park.getTerrainHeight(BARN_LOCAL.x+x,BARN_LOCAL.z+z) - barn.position.y) < .08);
    const stage = group.getObjectByName('Festival meadow stage');
    assert(stage?.userData.isInteractable);
    assert(stage.getObjectByName('Sun and river stage backdrop'));
    assert(stage.getObjectByName('Sign: MEADOW STAGE'));
    const meadow = group.getObjectByName('Festival meadow details');
    assert(meadow?.userData.noCollision);
    for (const detail of meadow.children) assert(Math.abs(detail.position.y - park.getTerrainHeight(detail.position.x, detail.position.z)) < 1e-6);
    assert(group.getObjectByName('Turquoise festival bus')?.userData.isInteractable);
    const player = new Player(new THREE.PerspectiveCamera(), {}, {}, group); player.setTerrainFunction((x,z) => park.getTerrainHeight(x,z));
    player.placeOnTerrain(CHILLICOTHE_SPAWN.x, CHILLICOTHE_SPAWN.z); player.yaw = CHILLICOTHE_SPAWN.yaw; player.enable(); player.keys.forward = true;
    for (let i = 0; i < 250; i++) player.update(.05);
    assert(player.localPosition.z < 10, `desktop approach blocked at ${player.localPosition.z}`);
    const world = { scene, camera: new THREE.PerspectiveCamera(), renderer: {}, locationGroup: group, locationContent: park };
    world.player = new Player(world.camera, {}, world, group); world.player.setTerrainFunction((x,z) => park.getTerrainHeight(x,z));
    const vr = new VRMode(world); vr.rig.position.set(0, datum + park.getTerrainHeight(0,72), 72); scene.add(vr.rig);
    vr.lastHeadWorld.set(0, vr.rig.position.y + world.player.eyeHeight, 72); vr.lastHeadDirection.set(0,0,-1); vr.hasHeadPose = true;
    for (let i = 0; i < 1000; i++) { vr._alignFloor(); vr._move(.05, {x:0,y:-1}); }
    assert(vr.lastHeadWorld.z < 10, `VR approach blocked at ${vr.lastHeadWorld.z}`);
    park.dispose(); terrain.dispose();
});
