import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { UCSCCampus } from '../js/santaCruz/ucscCampus.js';
import { Player } from '../js/player.js';
import { BRIDGE_START as A, BRIDGE_END as B, bridgeRavineDepth } from '../js/santaCruz/mchenryBridge.js';
import { gpsToLocal, getElevation, SantaCruzTerrain } from '../js/santaCruz/santaCruz.js';

const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
const context = new Proxy({
    measureText(text) { return { width: text.length * 10 }; },
    createRadialGradient() { return { addColorStop() {} }; }
}, { get: (object, key) => object[key] ?? (() => {}) });
globalThis.document = { getElementById: () => prompt, addEventListener() {},
    createElement: () => ({ getContext: () => context }) };
const dx = B.x - A.x, dz = B.z - A.z, length = Math.hypot(dx, dz), ux = dx / length, uz = dz / length;

function fixture() {
    const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
    const campus = new UCSCCampus(group, (x, z) => .012 * x - .013 * z);
    campus.createTerrain(); campus.createMcHenryBridge(); group.updateMatrixWorld(true);
    const player = new Player(new THREE.PerspectiveCamera(), {}, {}, group);
    player.setTerrainFunction((x, z) => campus.getTerrainHeight(x, z));
    return { scene, group, campus, player };
}

test('the complete mapped campus permits bridge crossings in both directions', async () => {
    const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
    const lat = 36.9954384, lon = -122.0588675, position = gpsToLocal(lat, lon);
    const base = getElevation(lat, lon), regional = new SantaCruzTerrain(scene);
    group.position.set(position.x, base, position.z);
    const campus = new UCSCCampus(group, (x, z) => regional.getElevationAtLocal(position.x + x, position.z + z) - base);
    await campus.generate(); scene.updateMatrixWorld(true);
    for (const sign of [1, -1]) {
        const player = new Player(new THREE.PerspectiveCamera(), {}, {}, group);
        player.setTerrainFunction((x, z) => campus.getTerrainHeight(x, z));
        const start = sign === 1 ? A : B;
        player.placeOnTerrain(start.x - sign * ux, start.z - sign * uz);
        player.yaw = Math.atan2(-sign * ux, -sign * uz); player.enable(); player.keys.forward = true;
        let crossedMiddle = false;
        for (let i = 0; i < 450; i++) {
            player.update(.02);
            const along = (player.localPosition.x - A.x) * ux + (player.localPosition.z - A.z) * uz;
            if (along > length * .45 && along < length * .55) {
                const deck = campus.getBridgeSurfaceHeight(player.localPosition.x, player.localPosition.z);
                assert(deck !== null && player.localPosition.y - player.eyeHeight >= deck - .08);
                crossedMiddle = true;
            }
        }
        const along = (player.localPosition.x - A.x) * ux + (player.localPosition.z - A.z) * uz;
        assert(crossedMiddle && (sign === 1 ? along > length : along < 0), 'full campus blocked bridge crossing');
    }
    campus.dispose();
});

test('bridge lies at its mapped endpoints and meets the ground at both ends', () => {
    const { campus, group } = fixture();
    assert(group.children.some(child => child.name === 'McHenry–Hahn bridge'));
    for (const p of [A, B]) assert(Math.abs(campus.getBridgeSurfaceHeight(p.x, p.z) - campus.getTerrainHeight(p.x, p.z) - .06) < .001);
    assert.equal(campus.getBridgeSurfaceHeight(A.x - 10 * ux, A.z - 10 * uz), null);
    assert.equal(campus.getBridgeSurfaceHeight((A.x + B.x) / 2 + 5 * uz, (A.z + B.z) / 2 - 5 * ux), null);
    assert(bridgeRavineDepth((A.x + B.x) / 2, (A.z + B.z) / 2) > 3);
    campus.dispose();
});

for (const [label, direction] of [['library to Hahn', 1], ['Hahn to library', -1]]) {
    test(`walk across the bridge from ${label}`, () => {
        const { campus, player } = fixture();
        const start = direction === 1 ? A : B, sign = direction;
        player.placeOnTerrain(start.x - sign * ux, start.z - sign * uz);
        player.yaw = Math.atan2(-sign * ux, -sign * uz); player.enable(); player.keys.forward = true;
        let midDeck = false;
        for (let i = 0; i < 520; i++) {
            player.update(.02);
            const along = ((player.localPosition.x - A.x) * ux + (player.localPosition.z - A.z) * uz);
            if (along > length * .4 && along < length * .6) {
                const deck = campus.getBridgeSurfaceHeight(player.localPosition.x, player.localPosition.z);
                assert(deck !== null && player.localPosition.y - player.eyeHeight >= deck - .08,
                    `fell below bridge surface while crossing ${label}`);
                midDeck = true;
            }
        }
        const along = ((player.localPosition.x - A.x) * ux + (player.localPosition.z - A.z) * uz);
        assert(midDeck && (direction === 1 ? along > length : along < 0), `could not cross bridge ${label}; along=${along}`);
        campus.dispose();
    });
}
