import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { UCSCCampus } from '../js/santaCruz/ucscCampus.js';
import { CAMPUS_PATHS } from '../js/santaCruz/campusPaths.js';
import { Player } from '../js/player.js';
import { gpsToLocal, getElevation, SantaCruzTerrain } from '../js/santaCruz/santaCruz.js';

const context = new Proxy({ measureText: text => ({ width: String(text).length * 12 }),
    createRadialGradient: () => ({ addColorStop() {} }) }, { get: (o, k) => o[k] || (() => {}) });
const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { getElementById: () => prompt, addEventListener() {},
    createElement: () => ({ getContext: () => context }) };

test('mapped path graph connects the arrival court, bridge, arts and Kerr', () => {
    const edges = new Map(), key = p => `${p.x},${p.z}`;
    for (const { a, b } of CAMPUS_PATHS) {
        for (const [u, v] of [[key(a), key(b)], [key(b), key(a)]]) {
            if (!edges.has(u)) edges.set(u, []);
            edges.get(u).push(v);
        }
    }
    const visited = new Set(), pending = ['0,35'];
    while (pending.length) {
        const next = pending.pop();
        if (visited.has(next)) continue;
        visited.add(next); pending.push(...(edges.get(next) || []));
    }
    for (const goal of ['89.8,-77.5', '113.3,-63.6', '137,-43', '-150,190', '-252,-128', '282,-280'])
        assert(visited.has(goal), `disconnected destination ${goal}`);
    assert.equal(visited.size, edges.size, 'orphaned path');
});

test('bridge to Bay Tree has a clear route over sampled campus elevations', async () => {
    const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
    const lat = 36.9954384, lon = -122.0588675, position = gpsToLocal(lat, lon);
    const base = getElevation(lat, lon), regional = new SantaCruzTerrain(scene);
    group.position.set(position.x, base, position.z);
    const campus = new UCSCCampus(group, (x, z) => regional.getElevationAtLocal(position.x + x, position.z + z) - base);
    await campus.generate(); scene.updateMatrixWorld(true);
    const player = new Player(new THREE.PerspectiveCamera(), {}, {}, group);
    player.setTerrainFunction((x, z) => campus.getTerrainHeight(x, z));
    const shared = [[182, -144], [204, -147], [218, -160], [247, -166], [263, -182], [266, -190],
        [265, -205], [274, -208], [270, -221], [266, -239], [279, -245], [278, -250], [275, -258], [276, -278], [282, -280]];
    const routes = [
        [[135.7, -52.4], [135, -105], [167, -105], [173, -142], ...shared],
        [[80.6, -82.5], [83, -110], [93, -124], [97, -128], [114, -136], [141, -135], [162, -138], ...shared]
    ];
    for (const points of routes) for (const route of [points, [...points].reverse()]) for (let i = 0; i < route.length - 1; i++) {
        const [ax, az] = route[i], [bx, bz] = route[i + 1];
        const count = Math.ceil(Math.hypot(bx - ax, bz - az) / 2);
        for (let j = 0; j < count; j++) {
            const t = j / count, next = (j + 1) / count;
            const x = THREE.MathUtils.lerp(ax, bx, t), z = THREE.MathUtils.lerp(az, bz, t);
            player.localPosition.set(x, campus.getTerrainHeight(x, z) + player.eyeHeight, z);
            const hit = player.checkObjectCollision(THREE.MathUtils.lerp(ax, bx, next), THREE.MathUtils.lerp(az, bz, next));
            assert(!hit.blocked, `route blocked at ${x.toFixed(1)}, ${z.toFixed(1)} by ${hit.hitObject?.name || hit.hitObject?.type}`);
        }
    }
    campus.dispose();
});

test('full campus stays clear along the court-to-bridge route', async () => {
    const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
    const lat = 36.9954384, lon = -122.0588675, position = gpsToLocal(lat, lon);
    const base = getElevation(lat, lon), regional = new SantaCruzTerrain(scene);
    group.position.set(position.x, base, position.z);
    const campus = new UCSCCampus(group, (x, z) => regional.getElevationAtLocal(position.x + x, position.z + z) - base);
    await campus.generate(); scene.updateMatrixWorld(true);
    const player = new Player(new THREE.PerspectiveCamera(), {}, {}, group);
    player.setTerrainFunction((x, z) => campus.getTerrainHeight(x, z));
    const points = [[-1.5, 17], [0, 35], [52, 35], [52, -25], [60, -43], [80.6, -82.5], [89.8, -77.5]];
    for (let i = 0; i < points.length - 1; i++) {
        const [ax, az] = points[i], [bx, bz] = points[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2);
        for (let j = 0; j < n; j++) {
            const t = j / n, next = (j + 1) / n;
            const x = THREE.MathUtils.lerp(ax, bx, t), z = THREE.MathUtils.lerp(az, bz, t);
            player.localPosition.set(x, campus.getTerrainHeight(x, z) + player.eyeHeight, z);
            const hit = player.checkObjectCollision(THREE.MathUtils.lerp(ax, bx, next), THREE.MathUtils.lerp(az, bz, next));
            assert(!hit.blocked, `blocked at ${x.toFixed(1)}, ${z.toFixed(1)} by ${hit.hitObject?.name || hit.hitObject?.type}`);
        }
    }
    campus.dispose();
});
