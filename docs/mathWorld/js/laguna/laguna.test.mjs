import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LagunaTerrain, LAGUNA_CENTER, gpsToLocal, localToGps, getElevation, coastX } from './lagunaTerrain.js';
import { MainBeach, TOWER_GPS, TOWER_LOCAL, boardwalkX } from './mainBeach.js';
import { Player } from '../player.js';
import { VRMode } from '../vr/vrMode.js';

const context = new Proxy({ measureText: text => ({ width: String(text).length * 12 }) }, { get: (o, k) => o[k] || (() => {}) });
const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { createElement: () => ({ getContext: () => context }), getElementById: () => prompt, addEventListener() {} };

test('Laguna uses a real offline elevation grid and places its tower geographically', () => {
    const hills = getElevation(33.56, -117.76);
    assert(Number.isFinite(hills) && hills > 30, `measured inland hills missing: ${hills}`);
    const tower = gpsToLocal(TOWER_GPS.lat, TOWER_GPS.lon), gps = localToGps(tower.x, tower.z);
    assert(Math.abs(gps.lat - TOWER_GPS.lat) < 1e-9 && Math.abs(gps.lon - TOWER_GPS.lon) < 1e-9);
    assert(Math.abs(tower.x - TOWER_LOCAL.x) < 1e-9);
    assert.equal(gpsToLocal(LAGUNA_CENTER.lat, LAGUNA_CENTER.lon).x, 0);
});

test('ocean occupies the southwest side and terrain returns to sampled hills', async () => {
    const scene = new THREE.Scene(), terrain = new LagunaTerrain(scene); await terrain.generate();
    const z = 90, water = scene.getObjectByName('Pacific Ocean'); water.updateMatrixWorld(true);
    const hit = x => new THREE.Raycaster(new THREE.Vector3(x, 40, z), new THREE.Vector3(0, -1, 0)).intersectObject(water).length > 0;
    assert(hit(coastX(z) - 100) && !hit(coastX(z) + 100));
    assert(terrain.getElevationAtLocal(coastX(z) - 100, z) < 0);
    assert(terrain.getElevationAtLocal(coastX(z) + 100, z) > 0);
    const out = localToGps(1800, -1900);
    assert(Math.abs(terrain.getElevationAtLocal(1800, -1900) - getElevation(out.lat, out.lon)) < 1e-5);
    terrain.dispose();
});

test('Main Beach ground matches rendered triangles and its boardwalk stays walkable past the tower', async () => {
    const scene = new THREE.Scene(), terrain = new LagunaTerrain(scene); await terrain.generate();
    const group = new THREE.Group(); scene.add(group);
    const beach = new MainBeach(group, (x, z) => terrain.getElevationAtLocal(x, z), terrain); await beach.generate();
    scene.updateMatrixWorld(true);
    for (const [x, z] of [[400, -100], [-400, 100], [100, 400], [0, -400]]) {
        assert(Math.abs(beach.getTerrainHeight(x, z) - terrain.getRenderedElevationAtLocal(x, z)) < .001,
            `detail tile does not meet regional ground at ${x}, ${z}`);
    }
    const tower = group.getObjectByName('Main Beach Lifeguard Tower');
    assert(tower?.userData.isInteractable);
    assert(Math.abs(tower.position.y - beach.getTerrainHeight(tower.position.x, tower.position.z)) < 1e-6);
    const buildings = group.children.filter(object => object.userData.building);
    assert.equal(buildings.length, 8);
    for (const building of buildings) {
        const { width, depth } = building.userData.building;
        for (const x of [-width / 2, 0, width / 2]) for (const z of [-depth / 2, 0, depth / 2]) {
            const point = building.localToWorld(new THREE.Vector3(x, 0, z));
            assert(Math.abs(point.y - beach.getTerrainHeight(point.x, point.z)) < .1,
                `village foundation is not grounded at ${point.x}, ${point.z}`);
        }
    }
    for (const [x, z] of [[20, 20], [140.7, -112.3], [TOWER_LOCAL.x, TOWER_LOCAL.z]]) {
        const hit = new THREE.Raycaster(new THREE.Vector3(x, 300, z), new THREE.Vector3(0, -1, 0)).intersectObject(beach.ground)[0];
        assert(hit && Math.abs(hit.point.y - beach.getTerrainHeight(x, z)) < .001);
    }
    const player = new Player(new THREE.PerspectiveCamera(), {}, {}, group);
    player.setTerrainFunction((x, z) => beach.getTerrainHeight(x, z));
    player.placeOnTerrain(boardwalkX(160), 160); player.yaw = Math.atan(.67); player.enable(); player.keys.forward = true;
    for (let i = 0; i < 420; i++) player.update(.05);
    assert(player.localPosition.z < 90, `boardwalk blocked before tower: ${player.localPosition.z}`);
    const world = { scene, camera: new THREE.PerspectiveCamera(), renderer: {}, locationGroup: group, locationContent: beach };
    world.player = new Player(world.camera, {}, world, group); world.player.setTerrainFunction((x, z) => beach.getTerrainHeight(x, z));
    const vr = new VRMode(world), x = boardwalkX(160), z = 160;
    vr.rig.position.set(x, beach.getTerrainHeight(x, z), z); scene.add(vr.rig);
    vr.lastHeadWorld.set(x, vr.rig.position.y + world.player.eyeHeight, z);
    vr.lastHeadDirection.set(-.67, 0, -1).normalize(); vr.hasHeadPose = true;
    for (let i = 0; i < 1200; i++) { vr._alignFloor(); vr._move(.05, { x: 0, y: -1 }); }
    assert(vr.lastHeadWorld.z < 90, `VR boardwalk blocked before tower: ${vr.lastHeadWorld.z}`);
    beach.dispose(); terrain.dispose();
});
