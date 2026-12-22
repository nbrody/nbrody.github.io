import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { UCBerkeleyCampus } from '../js/berkeley/ucbCampus.js';
import { UCSBCampus } from '../js/santaBarbara/ucsbCampus.js';
import { DowntownSB } from '../js/santaBarbara/downtownSB.js';
import { TopangaCanyon } from '../js/laBasin/topangaCanyon.js';
import { gradedHeight, heightOnGrid } from '../js/shared/gradedTerrain.js';

const cases = [
    { name: 'Berkeley', Class: UCBerkeleyCampus, inner: [0, 0], outer: [-300, -280] },
    { name: 'UCSB', Class: UCSBCampus, inner: [0, 0], outer: [250, -240] },
    { name: 'Downtown Santa Barbara', Class: DowntownSB, inner: [0, 0], outer: [-600, -500] },
    { name: 'Topanga Canyon', Class: TopangaCanyon, inner: [0, 0], outer: [300, 240] }
];
const elevation = (x, z) => 25 + .032 * x - .014 * z + 12 * Math.sin(x / 160);

test('regional data feeds the surroundings while authored gameplay grades and no-data fallback are preserved', () => {
    for (const { name, Class, inner, outer } of cases) {
        const terrain = new Class(new THREE.Group(), elevation);
        assert(Math.abs(terrain.localHeight(...inner) - terrain.authoredHeight(...inner)) < 1e-8, `${name} protected core`);
        assert(Math.abs(terrain.localHeight(...outer) - terrain.authoredHeight(...outer)) > .1, `${name} regional data`);
        const noData = new Class(new THREE.Group(), () => null);
        assert.equal(noData.localHeight(...outer), noData.authoredHeight(...outer), `${name} no-data fallback`);
        const noCallback = new Class(new THREE.Group());
        assert.equal(noCallback.localHeight(...outer), noCallback.authoredHeight(...outer), `${name} no-callback fallback`);
    }
});

test('terrain queries match the rendered triangles and terrain is not a wall collider', () => {
    for (const { name, Class } of cases) {
        const group = new THREE.Group(), terrain = new Class(group, elevation);
        terrain.createTerrain(); group.updateMatrixWorld(true);
        const mesh = group.children.find(child => child.isMesh);
        assert(mesh.userData.noCollision, `${name} terrain collider`);
        // Sample off-grid and on opposite sides of the triangle diagonal.
        for (const [x, z] of [[-17.2, 16.1], [42.8, -31.3], [161.7, -119.9], [-241.4, 211.8]]) {
            const ray = new THREE.Raycaster(new THREE.Vector3(x, 10000, z), new THREE.Vector3(0, -1, 0));
            const hit = ray.intersectObject(mesh, false)[0];
            assert(hit, `${name} visible mesh hit`);
            assert(Math.abs(terrain.getTerrainHeight(x, z) - hit.point.y) < .002, `${name} query vs mesh at ${x},${z}`);
        }
    }
});

test('grade blending meets regional data at the edge, rejects invalid samples, and uses triangle interpolation', () => {
    assert.equal(gradedHeight(5, () => 45, 50, 0, 0, 100, 20),45);
    assert.equal(gradedHeight(5, () => null, 50, 0, 1, 100, 20),5);
    const attr = new THREE.Float32BufferAttribute([0,0,0, 1,0,0, 0,1,0, 1,1,10],3);
    assert.equal(heightOnGrid(attr,2,1,-.5,-.5),0);
    assert.equal(heightOnGrid(attr,2,1,.5,.5),5);
});

test('the authored lagoon, fixed beach datum and main walking corridors stay graded', () => {
    const ucsb = new UCSBCampus(new THREE.Group(), elevation);
    for (const point of [[0,-95],[0,0],[20,80],[0,150],[0,280]]) {
        assert(Math.abs(ucsb.localHeight(...point) - ucsb.authoredHeight(...point)) < 1e-8, `UCSB ${point}`);
    }
    const berkeley = new UCBerkeleyCampus(new THREE.Group(), elevation);
    for (const point of [[0,0],[0,170],[0,320],[150,-165],[100,-100]]) {
        assert(Math.abs(berkeley.localHeight(...point) - berkeley.authoredHeight(...point)) < 1e-8, `Berkeley ${point}`);
    }
    const topanga = new TopangaCanyon(new THREE.Group(), elevation);
    for (const point of [[0,0],[0,-80],[-22,15],[60,-110]]) {
        assert(Math.abs(topanga.localHeight(...point) - topanga.authoredHeight(...point)) < 1e-8, `Topanga ${point}`);
    }
    const downtown = new DowntownSB(new THREE.Group(), elevation);
    for (const point of [[0,0],[80,0],[0,150],[0,750],[0,800]]) {
        assert(Math.abs(downtown.localHeight(...point) - downtown.authoredHeight(...point)) < 1e-8, `Downtown SB ${point}`);
    }
});

test('real region elevation grids inform the local terrain beyond protected cores', async () => {
    const bay = await import('../js/bayArea/bayArea.js');
    const sb = await import('../js/santaBarbara/santaBarbara.js');
    const la = await import('../js/laBasin/laBasin.js');
    const { sampleElevation } = await import('../js/geography/elevation.js');
    const locations = [
        [UCBerkeleyCampus, bay, bay.BayAreaTerrain, 'bayArea', 37.8719, -122.2578, -300, -280],
        [UCSBCampus, sb, sb.SantaBarbaraTerrain, 'santaBarbara', 34.414, -119.8489, 250, -240],
        [DowntownSB, sb, sb.SantaBarbaraTerrain, 'santaBarbara', 34.4208, -119.6982, -600, -500],
        [TopangaCanyon, la, la.LABasinTerrain, 'laBasin', 34.0934, -118.602, 300, 240]
    ];
    for (const [Level, region, RegionalTerrain, key, lat, lon, x, z] of locations) {
        const origin = region.gpsToLocal(lat, lon), base = region.getElevation(lat, lon);
        const regional = new RegionalTerrain(new THREE.Scene());
        const coordinate = region.localToGps(origin.x + x, origin.z + z);
        assert(Number.isFinite(sampleElevation(key, coordinate.lat, coordinate.lon)), `${key} sample coverage`);
        const callback = (dx, dz) => regional.getElevationAtLocal(origin.x + dx, origin.z + dz) - base;
        const level = new Level(new THREE.Group(), callback);
        const measured = callback(x, z), authored = level.authoredHeight(x, z), actual = level.localHeight(x, z);
        assert(Math.abs(actual - measured) < Math.abs(authored - measured), `${Level.name} should use the measured sample`);
    }
});
