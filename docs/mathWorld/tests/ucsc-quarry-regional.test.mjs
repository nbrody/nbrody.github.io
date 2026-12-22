import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { UCSCCampus } from '../js/santaCruz/ucscCampus.js';
import { CAMPUS_PATHS } from '../js/santaCruz/campusPaths.js';
import { gpsToLocal, getElevation, SantaCruzTerrain } from '../js/santaCruz/santaCruz.js';
import { Player } from '../js/player.js';

const context = new Proxy({ measureText: text => ({ width: String(text).length * 12 }),
    createRadialGradient: () => ({ addColorStop() {} }) }, { get: (object, key) => object[key] || (() => {}) });
const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { getElementById: () => prompt, addEventListener() {},
    createElement: () => ({ getContext: () => context }) };

test('expanded campus meets the rendered regional terrain and keeps Quarry paths clear', async () => {
    const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
    const lat = 36.9954384, lon = -122.0588675, origin = gpsToLocal(lat, lon), base = getElevation(lat, lon);
    const regional = new SantaCruzTerrain(scene);
    regional.createShorelinePatch();
    group.position.set(origin.x, base, origin.z);
    const campus = new UCSCCampus(group,
        (x, z) => regional.getElevationAtLocal(origin.x + x, origin.z + z) - base, regional);
    await campus.generate(); scene.updateMatrixWorld(true);
    const edge = campus.worldSize / 2;
    for (const [x, z] of [[edge, -300], [edge, 0], [-edge, 100], [0, -edge], [200, edge]]) {
        const expected = regional.getRenderedElevationAtLocal(origin.x + x, origin.z + z) - base;
        assert(Math.abs(campus.getTerrainHeight(x, z) - expected) < .001, `terrain seam at ${x}, ${z}`);
    }
    const player = new Player(new THREE.PerspectiveCamera(), {}, {}, group);
    player.setTerrainFunction((x, z) => campus.getTerrainHeight(x, z));
    const paths = CAMPUS_PATHS.filter(path => /Hahn to Quarry|Quarry approach|Quarry Plaza|Bay Tree approach|McHenry woodland walk/.test(path.name));
    for (const { name, a, b } of paths) for (const [start, end] of [[a, b], [b, a]]) {
        const steps = Math.ceil(Math.hypot(end.x - start.x, end.z - start.z) / 2);
        for (let i = 0; i < steps; i++) {
            const t = i / steps, next = (i + 1) / steps;
            const x = THREE.MathUtils.lerp(start.x, end.x, t), z = THREE.MathUtils.lerp(start.z, end.z, t);
            player.localPosition.set(x, campus.getTerrainHeight(x, z) + player.eyeHeight, z);
            const result = player.checkObjectCollision(THREE.MathUtils.lerp(start.x, end.x, next),
                THREE.MathUtils.lerp(start.z, end.z, next));
            assert(!result.blocked, `${name} blocked near ${x.toFixed(1)}, ${z.toFixed(1)}`);
        }
    }
    campus.dispose(); regional.dispose();
});
