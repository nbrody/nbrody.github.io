import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MalibuTerrain, PointDume, MALIBU_CENTER, MALIBU_SPAWN, coastInfo, getElevation, gpsToLocal, localToGps } from './index.js';
import { Player } from '../player.js';
import { VRMode } from '../vr/vrMode.js';
const context = new Proxy({measureText: text=>({width:String(text).length*10})},{get:(o,k)=>o[k]||(()=>{})});
const prompt={classList:{add(){},remove(){}},querySelector(){return null}};
globalThis.document={createElement:()=>({getContext:()=>context}),getElementById:()=>prompt,addEventListener(){}};
async function fixture(){const scene=new THREE.Scene(),regional=new MalibuTerrain(scene);await regional.generate();const group=new THREE.Group();scene.add(group);const dume=new PointDume(group,(x,z)=>regional.getElevationAtLocal(x,z),regional);await dume.generate();scene.updateMatrixWorld(true);return {scene,regional,group,dume};}
test('Point Dume uses public measured heights and mapped headland coastline',()=>{
 assert(getElevation(MALIBU_CENTER.lat,MALIBU_CENTER.lon)>25);
 const x=82,z=-125,p=localToGps(x,z),q=gpsToLocal(p.lat,p.lon);assert(Math.abs(q.x-x)<1e-7&&Math.abs(q.z-z)<1e-7);
 assert(coastInfo(MALIBU_SPAWN.x,MALIBU_SPAWN.z).inside);assert(!coastInfo(-300,100).inside);assert(!coastInfo(0,300).inside);assert(coastInfo(0,0).inside);
});
test('local shore joins regional mesh, has mapped paths and grounded plants',async()=>{
 const {regional,group,dume}=await fixture();
 for(const [x,z] of [[600,0],[-600,50],[0,600],[100,-600]])assert(Math.abs(dume.getTerrainHeight(x,z)-regional.getRenderedElevationAtLocal(x,z))<.08);
 const ray=new THREE.Raycaster(new THREE.Vector3(MALIBU_SPAWN.x,500,MALIBU_SPAWN.z),new THREE.Vector3(0,-1,0));const hit=ray.intersectObject(dume.ground)[0];assert(hit&&Math.abs(hit.point.y-dume.getTerrainHeight(MALIBU_SPAWN.x,MALIBU_SPAWN.z))<.001);
 assert(group.getObjectByName('Coreopsis Trail'));assert(group.getObjectByName('Poppy Trail'));assert(group.getObjectByName('Coastal sage and coreopsis'));
 dume.dispose();regional.dispose();
});
test('arrival permits a desktop and simulated VR walk toward the headland',async()=>{
 const {scene,regional,group,dume}=await fixture();const player=new Player(new THREE.PerspectiveCamera(),{},{},group);player.setTerrainFunction((x,z)=>dume.getTerrainHeight(x,z));player.placeOnTerrain(MALIBU_SPAWN.x,MALIBU_SPAWN.z);player.yaw=MALIBU_SPAWN.yaw;player.enable();player.keys.forward=true;for(let i=0;i<150;i++)player.update(.05);assert(player.localPosition.z>-15,`desktop walk blocked at ${player.localPosition.z}`);
 const world={scene,camera:new THREE.PerspectiveCamera(),renderer:{},locationGroup:group,locationContent:dume};world.player=new Player(world.camera,{},world,group);world.player.setTerrainFunction((x,z)=>dume.getTerrainHeight(x,z));const vr=new VRMode(world);vr.rig.position.set(MALIBU_SPAWN.x,dume.getTerrainHeight(MALIBU_SPAWN.x,MALIBU_SPAWN.z),MALIBU_SPAWN.z);scene.add(vr.rig);vr.lastHeadWorld.copy(vr.rig.position).add(new THREE.Vector3(0,world.player.eyeHeight,0));vr.lastHeadDirection.set(.45,0,.89);vr.hasHeadPose=true;for(let i=0;i<600;i++){vr._alignFloor();vr._move(.05,{x:0,y:-1})}assert(vr.lastHeadWorld.z>-15,`VR walk blocked at ${vr.lastHeadWorld.z}`);dume.dispose();regional.dispose();
});
