import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RedRockCrossing } from './redRockCrossing.js';
import { gpsToLocal, localToGps, getElevation } from './sedona.js';

function createScene() {
    const origin = gpsToLocal(34.8244629, -111.8062666);
    const anchor = getElevation(34.8244629, -111.8062666);
    const measured = (x, z) => {
        const point = localToGps(origin.x + x, origin.z + z);
        return getElevation(point.lat, point.lon) - anchor;
    };
    const group = new THREE.Group();
    return { level: new RedRockCrossing(group, measured), group, measured };
}

test('local Sedona follows measured regional heights away from explicitly graded features', () => {
    const { level, measured } = createScene();
    for (const [x, z] of [[200,-100],[-250,200],[400,300],[-599,599]]) {
        assert(Math.abs(level.localHeight(x,z) - measured(x,z)) < .05, `${x},${z}`);
    }
    // The creek and compact sinkhole are authored modifications, not DEM data.
    assert(level.localHeight(-38,0) < measured(-38,0) - 2.5);
    assert(level.localHeight(56,-320) < measured(56,-320) - 11);
    assert.equal(level.localHeight(-600,0), measured(-600,0));
});

test('player and placement heights match the actual rendered triangles', () => {
    const { level, group } = createScene();
    level.createMaterials(); level.createTerrain(); group.updateMatrixWorld(true);
    const terrain = group.children[0], ray = new THREE.Raycaster();
    for (const [x,z] of [[0,0],[56,-268],[-345,-470],[238,95],[-100,100],[599,599]]) {
        ray.set(new THREE.Vector3(x, 500, z), new THREE.Vector3(0,-1,0));
        const hit = ray.intersectObject(terrain)[0];
        assert(hit, `terrain missing at ${x},${z}`);
        assert(Math.abs(hit.point.y - level.getTerrainHeight(x,z)) < .001);
    }
    assert(terrain.userData.noCollision);
});

test('spawn approach and cave paths remain continuous and creek follows terrain', () => {
    const { level } = createScene();
    const segments = [[[56,-268],[84,-296]], [[84,-296],[-70,-350]], [[-70,-350],[-190,-395]], [[-190,-395],[-313,-424]]];
    for (const [[x0,z0],[x1,z1]] of segments) {
        const length = Math.hypot(x1-x0,z1-z0), count = Math.ceil(length);
        let prior = level.getTerrainHeight(x0,z0);
        for (let i=1;i<=count;i++) {
            const t=i/count, current=level.getTerrainHeight(x0+(x1-x0)*t,z0+(z1-z0)*t);
            assert(Math.abs(current-prior) < .5, 'a metre step rises more than 0.5 m');
            prior = current;
        }
    }
    level.createMaterials(); level.createCreek();
    assert.equal(level._waterMeshes.length,70);
    for (const mesh of level._waterMeshes) {
        const p=mesh.geometry.attributes.position;
        assert(Number.isFinite(p.getY(0)) && Number.isFinite(p.getY(2)));
        assert(p.getY(0) === p.getY(1) && p.getY(2) === p.getY(3));
        assert(mesh.userData.noCollision);
    }
});

test('the regional detail mask is reversible and does not alter measured elevations', async () => {
    const { SedonaTerrain } = await import('./sedona.js');
    const scene = new THREE.Scene(), terrain = new SedonaTerrain(scene);
    const origin = gpsToLocal(34.8244629, -111.8062666);
    const mask = { x: origin.x, z: origin.z, halfSize: 600, blend: 120 };
    terrain.setDetailMask(mask); // can be set before terrain exists
    terrain.createTerrain();
    const p = terrain.terrainMesh.geometry.attributes.position;
    const c = terrain.terrainMesh.geometry.attributes.color;
    const beforeHeight = terrain.getElevationAtLocal(origin.x, origin.z);
    let hidden = 0, feather = 0, visible = 0;
    for (let i=0;i<p.count;i++) {
        const distance = Math.max(Math.abs(p.getX(i)-origin.x),Math.abs(-p.getY(i)-origin.z));
        if (distance < 475) { assert.equal(c.getW(i), 0); hidden++; }
        else if (distance > 605) { assert.equal(c.getW(i), 1); visible++; }
        else if (c.getW(i)>0 && c.getW(i)<1) feather++;
    }
    assert(hidden>0 && feather>0 && visible>0);
    assert.equal(terrain.getElevationAtLocal(origin.x,origin.z),beforeHeight);
    terrain.setDetailMask(null);
    for (let i=0;i<p.count;i++) assert.equal(c.getW(i),1);
    assert.throws(() => terrain.setDetailMask({x:0,z:0,halfSize:-1,blend:10}));
    terrain.dispose();
});

test('sinkhole rim follows steep measured ground without floating geometry', () => {
    const { level, group } = createScene();
    level.createMaterials();
    level.createDevilsKitchen();
    const sinkhole = group.children.find(item => item.userData.name === "Devil's Kitchen Sinkhole");
    const rim = sinkhole.getObjectByName('Grounded sinkhole rim');
    const p = rim.geometry.attributes.position;
    for (let i=0; i<p.count; i++) {
        const x = sinkhole.position.x + p.getX(i), z = sinkhole.position.z + p.getZ(i);
        const actual = sinkhole.position.y + p.getY(i);
        assert(Math.abs(actual - level.getTerrainHeight(x,z) - .08) < .001, `rim floats at ${x},${z}`);
    }
    assert(rim.userData.noCollision);
    assert.equal(sinkhole.children.length, 15); // ground strip and small rocks; no floating black disk
    assert(sinkhole.children.slice(1).every(rock => rock.userData.noCollision));
});
