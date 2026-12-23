import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { StanfordQuad, STANFORD_CENTER, STANFORD_SPAWN, STANFORD_AXIS, HOOVER_LOCAL } from '../js/paloAlto/stanfordQuad.js';
import { BayAreaTerrain, gpsToLocal, getElevation } from '../js/bayArea/bayArea.js';
import { Player } from '../js/player.js';

const context = new Proxy({ measureText: text => ({width:String(text).length*12}), createRadialGradient:()=>({addColorStop(){}}) }, {get:(o,k)=>o[k] || (()=>{})});
const prompt = {classList:{add(){},remove(){}},querySelector(){return null;}};
globalThis.document = {createElement:()=>({getContext:()=>context}),getElementById:()=>prompt,addEventListener(){}};

test('Stanford quad uses mapped church and tower positions on grounded regional terrain', async () => {
    const scene = new THREE.Scene(), regional = new BayAreaTerrain(scene); await regional.generate();
    const group = new THREE.Group(), center = gpsToLocal(STANFORD_CENTER.lat,STANFORD_CENTER.lon), base=getElevation(STANFORD_CENTER.lat,STANFORD_CENTER.lon);
    group.position.set(center.x,base,center.z);scene.add(group);
    const campus = new StanfordQuad(group,(x,z)=>regional.getElevationAtLocal(center.x+x,center.z+z)-base,regional);
    await campus.generate();scene.updateMatrixWorld(true);
    const church=group.getObjectByName('Stanford Memorial Church');
    assert(church?.userData.isInteractable);
    const portals=[]; church.traverse(object => {if(object.name==='Memorial Church arched portal') portals.push(object);});
    assert.equal(portals.length,3,'the church should have three arched entrances');
    assert(church.getObjectByName('Memorial Church mosaic')?.material.map?.isCanvasTexture);
    assert(church.getObjectByName('Memorial Church stained glass'));
    const tower=group.getObjectByName('Hoover Tower');assert(tower?.userData.isInteractable);
    assert(Math.abs(tower.position.x-HOOVER_LOCAL.x)<1e-7 && Math.abs(tower.position.z-HOOVER_LOCAL.z)<1e-7);
    assert(Math.abs(tower.position.y-campus.getTerrainHeight(HOOVER_LOCAL.x,HOOVER_LOCAL.z))<.05);
    assert(group.getObjectByName('Stanford sandstone arches')?.isInstancedMesh);
    assert(group.getObjectByName('Nursery forest'));
    assert(group.getObjectByName('Nursery forest').userData.plantings.some(tree => tree.species==='coastLiveOak'));
    for(const [x,z] of [[0,0],[STANFORD_SPAWN.x,STANFORD_SPAWN.z],[HOOVER_LOCAL.x,HOOVER_LOCAL.z],[350,0]]) {
        const terrain=group.getObjectByName('Stanford campus terrain');
        const world=group.localToWorld(new THREE.Vector3(x,200,z));
        const hit=new THREE.Raycaster(world,new THREE.Vector3(0,-1,0)).intersectObject(terrain)[0];
        assert(hit,`ground missing at ${x},${z}`);
        assert(Math.abs((hit.point.y-base)-campus.getTerrainHeight(x,z))<.002);
    }
    campus.dispose();regional.dispose();
});

test('Stanford arrival walks into the open quad without collision', async () => {
    const scene=new THREE.Scene(), group=new THREE.Group(), camera=new THREE.PerspectiveCamera();scene.add(group);
    const campus=new StanfordQuad(group,(x,z)=>.002*x-.003*z);await campus.generate();scene.updateMatrixWorld(true);
    const player=new Player(camera,{}, {hideInfoCard(){}},group);player.setTerrainFunction((x,z)=>campus.getTerrainHeight(x,z));
    player.placeOnTerrain(STANFORD_SPAWN.x,STANFORD_SPAWN.z);player.yaw=STANFORD_SPAWN.yaw;player.enable();player.keys.forward=true;
    for(let i=0;i<160;i++)player.update(.02);
    const localZ=Math.sin(STANFORD_AXIS)*player.localPosition.x+Math.cos(STANFORD_AXIS)*player.localPosition.z;
    assert(localZ<92,`arrival is blocked, projected quad coordinate ${localZ}`);
    assert(Math.abs(player.localPosition.y-player.eyeHeight-campus.getTerrainHeight(player.localPosition.x,player.localPosition.z))<.01);
    campus.dispose();
});

test('the signed route from the Main Quad toward Hoover Tower is clear of solid objects', async () => {
    const scene=new THREE.Scene(), group=new THREE.Group();scene.add(group);
    const campus=new StanfordQuad(group,(x,z)=>.002*x-.003*z);await campus.generate();scene.updateMatrixWorld(true);
    const player=new Player(new THREE.PerspectiveCamera(),{}, {},group);player.setTerrainFunction((x,z)=>campus.getTerrainHeight(x,z));
    const points=[{x:Math.sin(STANFORD_AXIS)*112,z:Math.cos(STANFORD_AXIS)*112},{x:120,z:-105},{x:230,z:-100},{x:HOOVER_LOCAL.x-12,z:HOOVER_LOCAL.z+12}];
    for(let i=0;i<points.length-1;i++) {const a=points[i],b=points[i+1], n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/2);
        for(let j=0;j<n;j++){const t=j/n, u=(j+1)/n, x=THREE.MathUtils.lerp(a.x,b.x,t),z=THREE.MathUtils.lerp(a.z,b.z,t);
            player.localPosition.set(x,campus.getTerrainHeight(x,z)+player.eyeHeight,z);
            const hit=player.checkObjectCollision(THREE.MathUtils.lerp(a.x,b.x,u),THREE.MathUtils.lerp(a.z,b.z,u));
            assert(!hit.blocked,`tower route blocked near ${x.toFixed(1)},${z.toFixed(1)} by ${hit.hitObject?.name}`);
        }}
    campus.dispose();
});
