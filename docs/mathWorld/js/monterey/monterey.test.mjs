import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CanneryRow, MONTEREY_CENTER, MONTEREY_SPAWN, LAB_LOCAL, shorelineX } from './canneryRow.js';
import { gpsToLocal, getElevation, SantaCruzTerrain } from '../santaCruz/santaCruz.js';
import { Player } from '../player.js';
import { VRMode } from '../vr/vrMode.js';

const context = new Proxy({ measureText: text => ({ width: String(text).length * 10 }),
    createRadialGradient: () => ({ addColorStop() {} }) }, { get: (o,k) => o[k] || (() => {}) });
const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { getElementById: () => prompt, addEventListener() {},
    createElement: () => ({ getContext: () => context }) };

async function fixture() {
    const scene = new THREE.Scene(), regional = new SantaCruzTerrain(scene);
    // A small regional mesh is enough to verify that local height follows its
    // actual rendered triangles at the boundary, even on coarse terrain.
    regional.resolution = 128; regional.createTerrain();
    const group = new THREE.Group(), p = gpsToLocal(MONTEREY_CENTER.lat, MONTEREY_CENTER.lon);
    group.position.set(p.x, 0, p.z); scene.add(group);
    const area = new CanneryRow(group, (x,z) => regional.getElevationAtLocal(p.x+x,p.z+z), regional);
    await area.generate(); scene.updateMatrixWorld(true);
    return { scene, regional, group, area };
}

test('Cannery Row uses mapped sites, regional elevation, grounded buildings and water', async () => {
    assert(Number.isFinite(getElevation(MONTEREY_CENTER.lat, MONTEREY_CENTER.lon)));
    assert(LAB_LOCAL.x > 20 && LAB_LOCAL.x < 40 && LAB_LOCAL.z > 100 && LAB_LOCAL.z < 125);
    const { regional, group, area } = await fixture();
    const aquarium = group.getObjectByName('Monterey Bay Aquarium'), lab = group.getObjectByName('Pacific Biological Laboratories');
    assert(aquarium?.userData.isInteractable && lab?.userData.isInteractable);
    assert(Math.abs(lab.position.x-LAB_LOCAL.x)<1e-6 && Math.abs(lab.position.z-LAB_LOCAL.z)<1e-6);
    assert(Math.abs(aquarium.position.y-area.getTerrainHeight(0,0)) < .001);
    assert(Math.abs(lab.position.y-area.getTerrainHeight(LAB_LOCAL.x, LAB_LOCAL.z)) < .001);
    for (const building of group.children.filter(object => object.userData?.building)) {
        const { width, depth } = building.userData.building;
        for (const x of [-width/2, width/2]) for (const z of [-depth/2, depth/2]) {
            const point = building.localToWorld(new THREE.Vector3(x, 0, z));
            group.worldToLocal(point);
            assert(Math.abs(point.y - area.getTerrainHeight(point.x, point.z)) < .1,
                `building foundation floats near ${point.x.toFixed(1)}, ${point.z.toFixed(1)}`);
        }
    }
    for (const [x,z] of [[400, 0],[-400, 80],[0,400],[0,-400]]) {
        assert(Math.abs(area.getTerrainHeight(x,z)-area.renderedRegional(x,z)) < .001, `tile seam at ${x}, ${z}`);
    }
    const water = group.getObjectByName('Monterey Bay');
    const hits = x => new THREE.Raycaster(new THREE.Vector3(group.position.x+x, 100, group.position.z+160),new THREE.Vector3(0,-1,0)).intersectObject(water).length;
    assert(hits(shorelineX(160)+100)>0 && hits(shorelineX(160)-100)===0, 'water should be bayward of Cannery Row');
    area.dispose(); regional.dispose();
});

test('spawn walks along the row toward the aquarium without clipping scenery', async () => {
    const { regional, group, area } = await fixture(), camera = new THREE.PerspectiveCamera();
    const player = new Player(camera, {}, {}, group);
    player.setTerrainFunction((x,z)=>area.getTerrainHeight(x,z));
    player.placeOnTerrain(MONTEREY_SPAWN.x, MONTEREY_SPAWN.z); player.yaw=MONTEREY_SPAWN.yaw;
    player.enable(); player.keys.forward=true;
    for(let i=0;i<320;i++) player.update(.05);
    assert(player.localPosition.z < 92, `route blocked at ${player.localPosition.z}`);
    assert(player.localPosition.y-player.eyeHeight >= area.getTerrainHeight(player.localPosition.x,player.localPosition.z)-.01);
    area.dispose(); regional.dispose();
});

test('simulated VR locomotion follows the same grounded route', async () => {
    const { scene, regional, group, area } = await fixture(), camera = new THREE.PerspectiveCamera();
    const world = { scene, camera, renderer: {}, locationGroup: group, locationContent: area };
    world.player = new Player(camera, {}, world, group);
    world.player.setTerrainFunction((x,z)=>area.getTerrainHeight(x,z));
    const vr = new VRMode(world), { x, z } = MONTEREY_SPAWN;
    vr.rig.position.copy(group.localToWorld(new THREE.Vector3(x,area.getTerrainHeight(x,z),z))); scene.add(vr.rig);
    vr.lastHeadWorld.copy(vr.rig.position).add(new THREE.Vector3(0,world.player.eyeHeight,0));
    vr.lastHeadDirection.set(-.6,0,-.8); vr.hasHeadPose=true;
    for(let i=0;i<900;i++){vr._alignFloor();vr._move(.05,{x:0,y:-1});}
    const local = vr._localHead();
    assert(local.z < 92, `VR route blocked at ${local.z}`);
    assert(Math.abs((vr.rig.position.y-group.position.y)-area.getTerrainHeight(local.x,local.z)) < .15);
    area.dispose(); regional.dispose();
});
