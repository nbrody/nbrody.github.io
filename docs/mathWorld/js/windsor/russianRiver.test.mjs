import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WindsorTerrain, WINDSOR_CENTER, getElevation, riverCenterZ, RIVER_LEVEL } from './windsorTerrain.js';
import { RussianRiverPark, RUSSIAN_RIVER_SPAWN, BRIDGE_LOCAL } from './russianRiverPark.js';
import { Player } from '../player.js';
import { VRMode } from '../vr/vrMode.js';
const context = new Proxy({measureText: text => ({width: String(text).length * 10})}, {get: (o,k) => o[k] || (() => {})});
const prompt = {classList:{add(){},remove(){}},querySelector(){return null;}};
globalThis.document = {createElement:() => ({getContext:() => context}), getElementById:() => prompt, addEventListener(){}};

async function fixture() {
    const scene = new THREE.Scene(), terrain = new WindsorTerrain(scene); await terrain.generate();
    const datum = getElevation(WINDSOR_CENTER.lat, WINDSOR_CENTER.lon), group = new THREE.Group(); group.position.y = datum; scene.add(group);
    const park = new RussianRiverPark(group,(x,z) => terrain.getElevationAtLocal(x,z)-datum,terrain); await park.generate(); scene.updateMatrixWorld(true);
    return {scene,terrain,park,group,datum};
}
test('offline Sonoma terrain and mapped bridge are geographically anchored', () => {
    const h = getElevation(WINDSOR_CENTER.lat,WINDSOR_CENTER.lon);
    assert(h > 5 && h < 60); assert(BRIDGE_LOCAL.x < 0 && BRIDGE_LOCAL.z < -100);
});
test('river is north of the park and detail edges meet the regional terrain', async () => {
    const {terrain,park,group,datum} = await fixture();
    assert(terrain.getElevationAtLocal(0,riverCenterZ(0)) < RIVER_LEVEL);
    assert.equal(terrain.getElevationAtLocal(0,0),getElevation(WINDSOR_CENTER.lat,WINDSOR_CENTER.lon));
    for (const [x,z] of [[500,0],[-500,120],[0,500],[100,-500]])
        assert(Math.abs(park.getTerrainHeight(x,z)+datum-terrain.getRenderedElevationAtLocal(x,z)) < .001);
    const forest=group.getObjectByName('Nursery forest'); assert(forest && forest.userData.plantings.length > 100);
    for (const tree of forest.userData.plantings) assert(Math.abs(tree.y-park.getTerrainHeight(tree.x,tree.z)) < .001);
    const bridge = group.getObjectByName('Historic Guerneville Bridge'); assert(bridge);
    // The two ends have supports that reach the locally rendered terrain.
    const supports = bridge.children.filter(o => o.isMesh && o.geometry?.type === 'CylinderGeometry' && Math.abs(o.geometry.parameters.radiusTop - .42) < .001);
    assert.equal(supports.length, 4);
    for (const support of supports) {
        const low = support.position.y - support.geometry.parameters.height / 2;
        assert(Math.abs(low + bridge.position.y - park.getTerrainHeight(bridge.position.x + support.position.x, bridge.position.z + support.position.z)) < .001);
    }
    park.dispose(); terrain.dispose();
});
test('desktop and simulated VR can walk from the grove toward the riverside', async () => {
    const {scene,terrain,park,group,datum} = await fixture();
    const player = new Player(new THREE.PerspectiveCamera(),{}, {},group); player.setTerrainFunction((x,z)=>park.getTerrainHeight(x,z));
    player.placeOnTerrain(RUSSIAN_RIVER_SPAWN.x,RUSSIAN_RIVER_SPAWN.z); player.yaw=0; player.enable(); player.keys.forward=true;
    for (let i=0;i<220;i++) player.update(.05);
    assert(player.localPosition.z < -55, `desktop route blocked at ${player.localPosition.z}`);
    const world={scene,camera:new THREE.PerspectiveCamera(),renderer:{},locationGroup:group,locationContent:park};
    world.player=new Player(world.camera,{},world,group); world.player.setTerrainFunction((x,z)=>park.getTerrainHeight(x,z));
    const vr=new VRMode(world); vr.rig.position.set(RUSSIAN_RIVER_SPAWN.x,datum+park.getTerrainHeight(RUSSIAN_RIVER_SPAWN.x,RUSSIAN_RIVER_SPAWN.z),RUSSIAN_RIVER_SPAWN.z); scene.add(vr.rig);
    vr.lastHeadWorld.copy(vr.rig.position).add(new THREE.Vector3(0,world.player.eyeHeight,0)); vr.lastHeadDirection.set(0,0,-1); vr.hasHeadPose=true;
    for(let i=0;i<700;i++){vr._alignFloor();vr._move(.05,{x:0,y:-1});}
    assert(vr.lastHeadWorld.z < -55, `VR route blocked at ${vr.lastHeadWorld.z}`);
    park.dispose(); terrain.dispose();
});
