import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { UCSCCampus } from '../js/santaCruz/ucscCampus.js';
import { gpsToLocal, getElevation, SantaCruzTerrain } from '../js/santaCruz/santaCruz.js';
import { Player } from '../js/player.js';
import { VRMode, VR_WALK_SPEED } from '../js/vr/vrMode.js';

const context = new Proxy({ measureText: text => ({ width: String(text).length * 12 }),
    createRadialGradient: () => ({ addColorStop() {} }) }, { get: (o, k) => o[k] || (() => {}) });
const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { getElementById: () => prompt, addEventListener() {},
    createElement: () => ({ getContext: () => context }) };

test('VR walks from Hahn and McHenry to Bay Tree over actual terrain', async () => {
    const scene = new THREE.Scene(), group = new THREE.Group(), camera = new THREE.PerspectiveCamera();
    scene.add(group, camera);
    const lat = 36.9954384, lon = -122.0588675, position = gpsToLocal(lat, lon);
    const base = getElevation(lat, lon), regional = new SantaCruzTerrain(scene);
    group.position.set(position.x, base, position.z);
    const campus = new UCSCCampus(group, (x, z) => regional.getElevationAtLocal(position.x + x, position.z + z) - base);
    await campus.generate(); scene.updateMatrixWorld(true);
    const world = { scene, camera, renderer: {}, locationGroup: group, locationContent: campus };
    const player = new Player(camera, {}, world, group); world.player = player;
    player.setTerrainFunction((x, z) => campus.getTerrainHeight(x, z));
    const shared = [[182, -144], [204, -147], [218, -160], [247, -166], [263, -182], [266, -190],
        [265, -205], [274, -208], [270, -221], [266, -239], [279, -245], [278, -250], [275, -258], [276, -278], [282, -280]];
    const routes = [
        [[135.7, -52.4], [135, -105], [167, -105], [173, -142], ...shared],
        [[80.6, -82.5], [83, -110], [93, -124], [97, -128], [114, -136], [141, -135], [162, -138], ...shared]
    ];
    for (const points of routes) {
        const vr = new VRMode(world), [x, z] = points[0];
        vr.rig.position.copy(group.localToWorld(new THREE.Vector3(x, campus.getTerrainHeight(x, z), z)));
        scene.add(vr.rig); vr.rig.updateMatrixWorld(true);
        vr.lastHeadWorld.copy(vr.rig.position).add(new THREE.Vector3(0, player.eyeHeight, 0));
        vr.hasHeadPose = true;
        for (const [targetX, targetZ] of points.slice(1)) {
            let arrived = false;
            for (let step = 0; step < 2000; step++) {
                const local = vr._localHead(), dx = targetX - local.x, dz = targetZ - local.z, distance = Math.hypot(dx, dz);
                if (distance < .04) { arrived = true; break; }
                vr.lastHeadDirection.set(dx / distance, 0, dz / distance);
                const old = vr.lastHeadWorld.clone();
                vr._alignFloor();
                vr._move(.05, { x: 0, y: -Math.min(1, distance / (.05 * VR_WALK_SPEED)) });
                assert(vr.lastHeadWorld.distanceTo(old) > 1e-5,
                    `VR route blocked near (${local.x.toFixed(1)}, ${local.z.toFixed(1)})`);
            }
            assert(arrived, `VR did not reach (${targetX}, ${targetZ})`);
        }
        scene.remove(vr.rig);
    }
    campus.dispose();
});
