import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { interpolateElevation, sampleElevation, elevationCoverage } from './elevation.js';
import { VegasTerrain, getElevation as vegasElevation, VEGAS_CENTER } from '../vegas/vegasTerrain.js';
import { MontrealTerrain, getElevation as montrealElevation, MONTREAL_CENTER } from '../montreal/montrealTerrain.js';

const reference = [
    // Independently sampled from the source Terrarium tiles at z11 before grid resampling.
    ['santaCruz',36.9958,-122.0595,222.48,12], ['santaCruz',36.9515,-122.0256,.3,5],
    ['bayArea',37.8719,-122.2578,95.78,12], ['santaBarbara',34.414,-119.8489,14.6,6],
    ['laBasin',34.0934,-118.602,243.52,25], ['sedona',34.8244629,-111.8062666,1210.02,12],
    ['vegas',36.1182,-115.1714,640.83,3], ['montreal',45.50472,-73.55722,20.42,3]
];

test('north/west orientation and bilinear interpolation', () => {
    const grid = { north: 10, south: 0, west: 0, east: 10, rows: 2, cols: 2, units: .5 };
    const samples = [2, 4, 6, 8];
    assert.equal(interpolateElevation(grid, samples, 10, 0), 1);
    assert.equal(interpolateElevation(grid, samples, 0, 10), 4);
    assert.equal(interpolateElevation(grid, samples, 5, 5), 2.5);
    assert.equal(interpolateElevation(grid, samples, -1, 5), null);
    assert.equal(interpolateElevation(grid, samples, NaN, 5), null);
});

test('every destination region has sampled values near independently decoded source pixels', () => {
    for (const [region,lat,lon,expected,tolerance] of reference) {
        const actual = sampleElevation(region, lat, lon);
        assert.notEqual(actual, null, region);
        assert(Math.abs(actual - expected) < tolerance, `${region}: ${actual} vs ${expected}`);
        assert.equal(elevationCoverage(region).rows, 257);
    }
    assert.equal(sampleElevation('vegas', 0, 0), null);
    assert.throws(() => sampleElevation('unknown', 0, 0));
});

test('city terrain uses the measured origin and matches rendered ground vertices', async () => {
    for (const [Terrain, center, getElevation] of [[VegasTerrain, VEGAS_CENTER, vegasElevation], [MontrealTerrain, MONTREAL_CENTER, montrealElevation]]) {
        const scene = new THREE.Scene(), terrain = new Terrain(scene);
        await terrain.generate();
        const base = getElevation(center.lat, center.lon);
        assert(base > 5);
        assert.equal(terrain.getElevationAtLocal(0, 0), base);
        const attr = terrain.terrainMesh.geometry.attributes.position;
        // The center vertex of the symmetric 128×128 grid is (0,0).
        const vertex = 64 * 129 + 64;
        assert(Math.abs(attr.getZ(vertex) - base) < .001);
        terrain.dispose();
    }
});

test('all playable destination origins are covered and route regional queries to data', async () => {
    const { DESTINATIONS, destinationFor } = await import('../destinations.js');
    const getters = {
        santaCruz: (await import('../santaCruz/santaCruz.js')).getElevation,
        bayArea: (await import('../bayArea/bayArea.js')).getElevation,
        santaBarbara: (await import('../santaBarbara/santaBarbara.js')).getElevation,
        laBasin: (await import('../laBasin/laBasin.js')).getElevation,
        sedona: (await import('../sedona/sedona.js')).getElevation,
        vegas: vegasElevation, montreal: montrealElevation,
        chicago: (await import('../chicago/chicagoTerrain.js')).getElevation,
        laguna: (await import('../laguna/lagunaTerrain.js')).getElevation,
        barbuda: (await import('../barbuda/barbudaTerrain.js')).getElevation,
        chillicothe: (await import('../chillicothe/chillicotheTerrain.js')).getElevation,
        santaMonica: (await import('../santaMonica/santaMonicaTerrain.js')).getElevation,
        russianRiver: (await import('../windsor/windsorTerrain.js')).getElevation,
        malibu: (await import('../malibu/malibuTerrain.js')).getElevation,
        boise: (await import('../boise/boiseTerrain.js')).getElevation,
        singapore: (await import('../singapore/singaporeTerrain.js')).getElevation
    };
    for (const id of Object.keys(DESTINATIONS)) {
        const { location, region } = destinationFor(id);
        if (region.startsWith('city:')) continue; // measured by tests/cities.test.mjs against the city's own lidar grid
        const measured = sampleElevation(region, location.lat, location.lon);
        assert(Number.isFinite(measured) && measured >= 0 && measured < 2500, `${id} has no sensible data: ${measured}`);
        assert.equal(getters[region](location.lat, location.lon), measured, `${id} did not use the sampled grid`);
    }
});

test('regional mesh vertices use the sampled elevations outside authored cutouts and water', async () => {
    for (const [modulePath, className] of [
        ['../santaCruz/santaCruz.js', 'SantaCruzTerrain'], ['../bayArea/bayArea.js', 'BayAreaTerrain'],
        ['../santaBarbara/santaBarbara.js', 'SantaBarbaraTerrain'], ['../laBasin/laBasin.js', 'LABasinTerrain'],
        ['../sedona/sedona.js', 'SedonaTerrain']
    ]) {
        const mod = await import(modulePath), scene = new THREE.Scene();
        const terrain = new mod[className](scene);
        terrain.resolution = 16;
        terrain.createTerrain();
        const mesh = terrain.terrainMesh || scene.children.find(item => item.isMesh);
        const vertices = mesh.geometry.attributes.position;
        let matches = 0;
        for (let i = 0; i < vertices.count; i++) {
            const gps = mod.localToGps(vertices.getX(i), -vertices.getY(i));
            const h = mod.getElevation(gps.lat, gps.lon);
            if (Math.abs(vertices.getZ(i) - h) < .001) matches++;
        }
        // Regional water and deliberately sunk regions under local detail tiles
        // are explicit render cutouts. The other vertices follow the source grid.
        assert(matches > vertices.count * .25, `${className} rendered only ${matches} measured vertices`);
        terrain.dispose();
    }
});
