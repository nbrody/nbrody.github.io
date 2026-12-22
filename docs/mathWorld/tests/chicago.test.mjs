import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ChicagoTerrain, CHICAGO_CENTER, gpsToLocal, localToGps, getElevation, lakeShoreX, LAKE_LEVEL } from '../js/chicago/chicagoTerrain.js';
import { MillenniumPark, PARK_FEATURES } from '../js/chicago/millenniumPark.js';
import { Player } from '../js/player.js';
import { destinationFor } from '../js/destinations.js';

const context = new Proxy({ measureText: text => ({ width: String(text).length * 12 }) },
    { get: (object, key) => object[key] || (() => {}) });
const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { createElement: () => ({ getContext: () => context }),
    getElementById: () => prompt, addEventListener() {} };

test('Chicago is playable at Cloud Gate and uses the offline terrain grid', async () => {
    const destination = destinationFor('chicago');
    assert.equal(destination.Content, MillenniumPark);
    assert.equal(destination.location.lat, CHICAGO_CENTER.lat);
    assert.equal(destination.location.lon, CHICAGO_CENTER.lon);
    const elevation = getElevation(CHICAGO_CENTER.lat, CHICAGO_CENTER.lon);
    assert(elevation > 170 && elevation < 200);
    const position = gpsToLocal(41.8835322, -87.6218916);
    assert(position.x > 110 && position.x < 130 && position.z < -90);
    const roundTrip = localToGps(position.x, position.z);
    assert(Math.abs(roundTrip.lat - 41.8835322) < 1e-8 && Math.abs(roundTrip.lon + 87.6218916) < 1e-8);
    const scene = new THREE.Scene(), terrain = new ChicagoTerrain(scene);
    await terrain.generate();
    assert.equal(terrain.getElevationAtLocal(0, 0), elevation);
    assert(Math.abs(terrain.terrainMesh.geometry.attributes.position.getZ(64 * 129 + 64) - elevation) < .001);
    assert(terrain.lakeMesh && terrain.lakeMesh.position.y === LAKE_LEVEL);
    assert(lakeShoreX(100) > 500 && lakeShoreX(100) < 650, 'Monroe Harbor shoreline is mapped east of the park');
    assert.equal(terrain.getElevationAtLocal(lakeShoreX(100) + 50, 100), LAKE_LEVEL - 2);
    terrain.lakeMesh.updateMatrixWorld(true);
    for (const z of [-1000, 100, 2000]) {
        const hit = x => new THREE.Raycaster(new THREE.Vector3(x, LAKE_LEVEL + 50, z), new THREE.Vector3(0, -1, 0)).intersectObject(terrain.lakeMesh).length > 0;
        assert(hit(lakeShoreX(z) + 200), 'lake should appear east of its shoreline');
        assert(!hit(lakeShoreX(z) - 200), 'lake should not cover land west of its shoreline');
    }
    assert(getElevation(42.2, -88) > 150, 'edge fallback must not fall to sea level');
    terrain.dispose();
});

test('landmarks retain mapped positions and arrival has a clear walking approach', async () => {
    const scene = new THREE.Scene(), group = new THREE.Group(), camera = new THREE.PerspectiveCamera();
    scene.add(group); const park = new MillenniumPark(group); await park.generate(); scene.updateMatrixWorld(true);
    for (const [name, key] of [['Crown Fountain', 'crownFountain'], ['Jay Pritzker Pavilion', 'pavilion'], ['Wrigley Square', 'wrigleySquare']]) {
        const object = group.getObjectByName(name), expected = gpsToLocal(PARK_FEATURES[key].lat, PARK_FEATURES[key].lon);
        assert(object?.userData.isInteractable);
        assert(Math.abs(object.position.x - expected.x) < .001 && Math.abs(object.position.z - expected.z) < .001);
    }
    assert(group.getObjectByName('Cloud Gate sculpture'));
    const world = { hideInfoCard() {} }, player = new Player(camera, {}, world, group);
    player.setTerrainFunction(() => park.getTerrainHeight());
    player.placeOnTerrain(0, 27); player.yaw = 0; player.enable(); player.keys.forward = true;
    for (let i = 0; i < 80; i++) player.update(.02);
    assert(player.localPosition.z < 21, `arrival path is blocked at ${player.localPosition.z}`);
    assert(player.localPosition.y - player.eyeHeight >= -.01);
    park.dispose();
});

test('ground queries beyond the constructed park follow regional terrain', () => {
    const terrain = (x, z) => x > 600 ? 7 + z / 100 : 0;
    const park = new MillenniumPark(new THREE.Group(), terrain);
    assert.equal(park.getTerrainHeight(0, 27), 0);
    assert.equal(park.getTerrainHeight(800, 100), 8);
    park.dispose();
});

test('routes from the arrival area reach the fountain and pavilion without wall collisions', async () => {
    const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
    const park = new MillenniumPark(group); await park.generate(); scene.updateMatrixWorld(true);
    const player = new Player(new THREE.PerspectiveCamera(), {}, {}, group);
    player.setTerrainFunction((x, z) => park.getTerrainHeight(x, z));
    // End outside each landmark's solid sculpture or stage footprint.
    for (const route of [[[0, 27], [-34, 60], [-34, 82]], [[0, 27], [20, 27], [20, -70], [100, -70]]]) {
        for (let i = 0; i < route.length - 1; i++) {
            const [ax, az] = route[i], [bx, bz] = route[i + 1];
            const steps = Math.ceil(Math.hypot(bx - ax, bz - az));
            for (let j = 0; j < steps; j++) {
                const t = j / steps, next = (j + 1) / steps;
                const x = THREE.MathUtils.lerp(ax, bx, t), z = THREE.MathUtils.lerp(az, bz, t);
                player.localPosition.set(x, park.getTerrainHeight(x, z) + player.eyeHeight, z);
                const hit = player.checkObjectCollision(THREE.MathUtils.lerp(ax, bx, next), THREE.MathUtils.lerp(az, bz, next));
                assert(!hit.blocked, `blocked at ${x}, ${z} by ${hit.hitObject?.name}`);
            }
        }
    }
    park.dispose();
});
