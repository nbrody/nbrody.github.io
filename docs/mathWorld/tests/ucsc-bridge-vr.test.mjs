import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { UCSCCampus } from '../js/santaCruz/ucscCampus.js';
import { BRIDGE_START as A, BRIDGE_END as B } from '../js/santaCruz/mchenryBridge.js';
import { Player } from '../js/player.js';
import { VRMode } from '../js/vr/vrMode.js';

const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { getElementById: () => prompt, addEventListener() {} };
const dx = B.x - A.x, dz = B.z - A.z, length = Math.hypot(dx, dz), ux = dx / length, uz = dz / length;

for (const direction of [1, -1]) {
    test(`VR walks across the mapped bridge ${direction === 1 ? 'towards Hahn' : 'towards McHenry'}`, () => {
        const scene = new THREE.Scene(), group = new THREE.Group(), camera = new THREE.PerspectiveCamera();
        scene.add(group, camera);
        const campus = new UCSCCampus(group, (x, z) => .012 * x - .013 * z);
        campus.createTerrain(); campus.createMcHenryBridge(); scene.updateMatrixWorld(true);
        const world = { scene, camera, renderer: {}, locationGroup: group, locationContent: campus };
        const player = new Player(camera, {}, world, group); world.player = player;
        player.setTerrainFunction((x, z) => campus.getTerrainHeight(x, z));
        const start = direction === 1 ? A : B;
        const x = start.x - direction * ux, z = start.z - direction * uz;
        const vr = new VRMode(world);
        vr.rig.position.set(x, campus.getTerrainHeight(x, z), z); scene.add(vr.rig);
        vr.lastHeadWorld.set(x, vr.rig.position.y + player.eyeHeight, z);
        vr.lastHeadDirection.set(direction * ux, 0, direction * uz);
        vr.hasHeadPose = true;
        let crossedMidpoint = false;
        for (let i = 0; i < 410; i++) {
            vr._alignFloor(); vr._move(.05, { x: 0, y: -1 });
            const along = (vr.lastHeadWorld.x - A.x) * ux + (vr.lastHeadWorld.z - A.z) * uz;
            if (along > length * .4 && along < length * .6) {
                const deck = campus.getBridgeSurfaceHeight(vr.lastHeadWorld.x, vr.lastHeadWorld.z);
                assert(deck !== null && Math.abs(vr.rig.position.y - deck) < .12, 'headset floor left the deck');
                crossedMidpoint = true;
            }
        }
        const along = (vr.lastHeadWorld.x - A.x) * ux + (vr.lastHeadWorld.z - A.z) * uz;
        assert(crossedMidpoint && (direction === 1 ? along > length : along < 0), `VR failed to cross: ${along}`);
        campus.dispose();
    });
}
