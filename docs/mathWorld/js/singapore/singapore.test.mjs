import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SingaporeTerrain, SINGAPORE_CENTER, SINGAPORE_SPAWN, IMSCampus, getElevation, gpsToLocal, localToGps } from './index.js';
import { Player } from '../player.js';
import { VRMode } from '../vr/vrMode.js';
import { INTERIORS } from '../interiors/index.js';
const context=new Proxy({measureText:t=>({width:String(t).length*10})},{get:(o,k)=>o[k]||(()=>{})});
const prompt={classList:{add(){},remove(){}},querySelector(){return null;}};
globalThis.document={createElement:()=>({getContext:()=>context}),getElementById:()=>prompt,addEventListener(){}};

test('Kent Ridge is covered by offline sampled terrain and the public campus origin',()=>{
    const h=getElevation(SINGAPORE_CENTER.lat,SINGAPORE_CENTER.lon);assert(Number.isFinite(h)&&h>=0&&h<150);
    const p=gpsToLocal(1.293,103.78),g=localToGps(p.x,p.z);assert(Math.abs(g.lat-1.293)<1e-9&&Math.abs(g.lon-103.78)<1e-9);
});
test('historic campus foundations are grounded and local terrain meets its region',async()=>{
    const scene=new THREE.Scene(),terrain=new SingaporeTerrain(scene);await terrain.generate();const datum=getElevation(SINGAPORE_CENTER.lat,SINGAPORE_CENTER.lon),group=new THREE.Group();group.position.y=datum;scene.add(group);
    const campus=new IMSCampus(group,(x,z)=>terrain.getElevationAtLocal(x,z)-datum,terrain);await campus.generate();scene.updateMatrixWorld(true);
    for(const [x,z] of [[500,0],[-500,100],[100,500],[0,-500]])assert(Math.abs(campus.getTerrainHeight(x,z)+datum-terrain.getRenderedElevationAtLocal(x,z))<.001);
    for(const name of ['IMS House 3','IMS Auditorium']){const building=group.getObjectByName(name);assert(building?.userData.isInteractable);for(const [dx,dz] of [[-7,-6],[-7,6],[7,-6],[7,6]])assert(Math.abs(campus.getTerrainHeight(building.position.x+dx,building.position.z+dz)-building.position.y)<.05);}
    const forest=group.getObjectByName('Nursery forest');assert(forest?.userData.plantings.length>100);for(const t of forest.userData.plantings)assert(Math.abs(campus.getTerrainHeight(t.x,t.z)-t.y)<.001);
    const entry=group.getObjectByName('IMS Auditorium entrance');assert.equal(entry?.userData.interiorId,'imsAuditorium');assert(campus.getInteractables().includes(entry));
    campus.dispose();terrain.dispose();
});
test('desktop and simulated VR can approach the former institute',async()=>{
    const scene=new THREE.Scene(),terrain=new SingaporeTerrain(scene);await terrain.generate();const datum=getElevation(SINGAPORE_CENTER.lat,SINGAPORE_CENTER.lon),group=new THREE.Group();group.position.y=datum;scene.add(group);const campus=new IMSCampus(group,(x,z)=>terrain.getElevationAtLocal(x,z)-datum,terrain);await campus.generate();scene.updateMatrixWorld(true);
    const camera=new THREE.PerspectiveCamera(),world={scene,camera,renderer:{},locationGroup:group,locationContent:campus};world.player=new Player(camera,{},world,group);world.player.setTerrainFunction((x,z)=>campus.getTerrainHeight(x,z));const p=world.player;p.placeOnTerrain(SINGAPORE_SPAWN.x,SINGAPORE_SPAWN.z);p.yaw=0;p.enable();p.keys.forward=true;for(let i=0;i<180;i++)p.update(.05);assert(p.localPosition.z<22,`arrival blocked at ${p.localPosition.z}`);
    const vr=new VRMode(world);vr.rig.position.set(0,datum+campus.getTerrainHeight(0,SINGAPORE_SPAWN.z),SINGAPORE_SPAWN.z);scene.add(vr.rig);vr.lastHeadWorld.set(0,vr.rig.position.y+p.eyeHeight,SINGAPORE_SPAWN.z);vr.lastHeadDirection.set(0,0,-1);vr.hasHeadPose=true;for(let i=0;i<400;i++){vr._alignFloor();vr._move(.05,{x:0,y:-1});}assert(vr.lastHeadWorld.z<22,`VR approach blocked at ${vr.lastHeadWorld.z}`);
    p.keys.forward=false;p.placeOnTerrain(12,10);p.yaw=0;p.keys.forward=true;for(let i=0;i<26;i++)p.update(.05);assert(p.localPosition.z<5,`auditorium entrance approach blocked at ${p.localPosition.z}`);
    p.keys.forward=false;p.updateCamera();scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);p.checkInteraction();
    assert.equal(p.currentInteractable?.userData.interiorId,'imsAuditorium',`entrance must be reachable by the interaction ray from z=${p.localPosition.z}`);
    assert.equal(typeof INTERIORS.imsAuditorium,'function','entrance must lead to a registered interior');
    campus.dispose();terrain.dispose();
});
