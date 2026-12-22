import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SanFranciscoWaterfront, SF_FERRY_CENTER, SF_SPAWN } from '../js/sanFrancisco/index.js';
import { BayAreaTerrain, gpsToLocal, getElevation } from '../js/bayArea/bayArea.js';
import { Player } from '../js/player.js';

const context = new Proxy({ measureText: text => ({ width: String(text).length*12 }) },
    { get: (o,k) => o[k] || (() => {}) });
const prompt={classList:{add(){},remove(){}},querySelector(){return null;}};
globalThis.document={createElement:()=>({getContext:()=>context}),getElementById:()=>prompt,addEventListener(){}};

async function setup() {
    const scene=new THREE.Scene(), regional=new BayAreaTerrain(scene);regional.createTerrain();
    const group=new THREE.Group(), p=gpsToLocal(SF_FERRY_CENTER.lat,SF_FERRY_CENTER.lon);
    const base=getElevation(SF_FERRY_CENTER.lat,SF_FERRY_CENTER.lon);
    group.position.set(p.x,base,p.z);scene.add(group);
    const content=new SanFranciscoWaterfront(group,(x,z)=>regional.getElevationAtLocal(p.x+x,p.z+z)-base,regional);
    await content.generate();scene.updateMatrixWorld(true);return {scene,regional,group,content};
}

test('Ferry Building retains mapped dimensions, arcade and clock tower',async()=>{
    const {scene,group,content,regional}=await setup();
    const ferry=group.getObjectByName('Ferry Building');assert(ferry?.userData.isInteractable);
    const tower=ferry.getObjectByName('Ferry clock tower');assert(tower&&tower.geometry.parameters.height===51);
    let clocks=0;ferry.traverse(object=>{if(object.name==='Ferry Building clock')clocks++;});assert.equal(clocks,4);
    assert(Math.abs(ferry.position.y-content.getTerrainHeight(0,0))<.01,'building must rest on ground');
    assert(content.getInteractables().some(object=>object.name==='Historic streetcar'));
    content.dispose();regional.dispose();scene.remove(group);
});

test('water is on the bay side and the arrival approach is walkable',async()=>{
    const {scene,group,content,regional}=await setup();
    const sea=group.getObjectByName('San Francisco Bay'),ground=group.getObjectByName('Embarcadero ground');
    assert(Math.abs(sea.getWorldPosition(new THREE.Vector3()).y-.25)<1e-8, 'bay surface should stay near sea level');
    // 100 metres beyond the seawall, normal to the mapped building axis.
    const waterLocal=new THREE.Vector3(80.8,100,-59),waterWorld=group.localToWorld(waterLocal.clone());
    const ray=new THREE.Raycaster(waterWorld,new THREE.Vector3(0,-1,0));
    assert(ray.intersectObject(sea).length>0,'bay mesh missing on water side');
    assert.equal(ray.intersectObject(ground).length,0,'land patch covers the bay');
    const camera=new THREE.PerspectiveCamera(),world={hideInfoCard(){}};
    const player=new Player(camera,{},world,group);player.setTerrainFunction((x,z)=>content.getTerrainHeight(x,z));
    player.placeOnTerrain(SF_SPAWN.x,SF_SPAWN.z);player.yaw=SF_SPAWN.yaw;player.enable();player.keys.forward=true;
    for(let i=0;i<180;i++)player.update(.02);
    assert(player.localPosition.x>SF_SPAWN.x+10 && player.localPosition.z<SF_SPAWN.z-5,'arrival approach blocked');
    assert(Math.abs(player.localPosition.y-player.eyeHeight-content.getTerrainHeight(player.localPosition.x,player.localPosition.z))<.1);
    content.dispose();regional.dispose();scene.remove(group);
});
