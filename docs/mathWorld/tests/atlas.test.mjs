import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Atlas } from '../js/atlas.js';

const atlas = () => Object.assign(Object.create(Atlas.prototype), { radius: 6371000 });

test('opening and closing atlas restores mobile controls at the current region', () => {
    globalThis.document = { pointerLockElement: null };
    const map = atlas();
    const player = { enabled: true, disable() { this.enabled = false; }, enable() { this.enabled = true; } };
    const mobile = { enabled: true, isTouch: () => true,
        disable() { this.enabled = false; }, enable() { this.enabled = true; } };
    map.mathWorld = {
        introPhase: 'ready', currentLocationId: 'sedona', currentRegion: 'sedona',
        player, mobileControls: mobile, camera: new THREE.PerspectiveCamera(),
        scene: { fog: { near: 1, far: 2 }, children: [] },
        clickToLook: { classList: { add() {} } }, canvas: { style: {} },
        _applyRegionAtmosphere() {}
    };
    map.markerGroup = { visible: false };
    map.globe = { visible: false };
    map.showOverlay = () => {};
    map.hideOverlay = () => {};
    map.showCurrentLevel = () => {};
    map.animateCameraTo = () => {};
    map.open();
    assert.equal(map.currentNode, 'arizona');
    assert.equal(map.navStack[0], 'world');
    assert.equal(player.enabled, false);
    assert.equal(mobile.enabled, false);
    map.close();
    assert.equal(map.isActive, false);
    assert.equal(player.enabled, true);
    assert.equal(mobile.enabled, true);
});

test('each playable destination has a route in the atlas tree', async () => {
    const { DESTINATIONS } = await import('../js/destinations.js');
    const map = atlas();
    for (const id of Object.keys(DESTINATIONS)) {
        const path = map.pathTo(id);
        assert(path, `no atlas route to ${id}`);
        assert.equal(path[0], 'world');
        assert.equal(path.at(-1), id);
    }
});

test('new destinations retain their geographic hierarchy through atlas flights', () => {
    const map = atlas();
    assert.deepEqual(map.pathTo('barbuda'), ['world', 'northAmerica', 'caribbean', 'barbuda']);
    assert.deepEqual(map.pathTo('chillicothe'), ['world', 'northAmerica', 'illinois', 'chillicothe']);
    assert.deepEqual(map.pathTo('russianRiver'), ['world', 'northAmerica', 'western', 'norcal', 'russianRiver']);
    assert.deepEqual(map.pathTo('santaMonica'), ['world', 'northAmerica', 'western', 'socal', 'la', 'santaMonica']);
    assert.deepEqual(map.pathTo('malibu'), ['world', 'northAmerica', 'western', 'socal', 'la', 'malibu']);
    assert.deepEqual(map.pathTo('boise'), ['world', 'northAmerica', 'idaho', 'boise']);
    assert.deepEqual(map.pathTo('singapore'), ['world', 'eurasia', 'asia', 'singapore']);
});

test('globe projection preserves altitude at distant longitudes', () => {
    const map = atlas();
    const center = new THREE.Vector3(0, -map.radius, 0);
    for (const [lat, lon] of [[36.97, -122.03], [50, 5], [30, 100], [-20, -60]]) {
        const altitude = 2500000;
        const position = map.gpsToGlobePosition(lat, lon, altitude);
        assert(Math.abs(position.distanceTo(center) - map.radius - altitude) < 1e-6);
    }
});

test('geographic anchoring maps the active destination to scene origin with north aligned', () => {
    for (const [id, lat, lon] of [['vegas',36.1182,-115.1714],['montreal',45.50472,-73.55722],['sedona',34.8244629,-111.8062666],['barbuda',17.549845,-61.766146],['chillicothe',40.893847,-89.503581],['santaMonica',34.01003016,-118.49630429],['malibu',34.0023179,-118.8062573],['russianRiver',38.50000,-122.99417]]) {
        const map = atlas(); map.mapFrame = new THREE.Group();
        const origin = new THREE.Vector3(122, 18, -55);
        map.mathWorld = {currentLocationId:id, locationGroup:{position:origin}};
        map.anchorMapToCurrentLocation();
        assert(map.gpsToGlobePosition(lat, lon, 0).distanceTo(origin) < .1, `${id} position`);
        const north = map.gpsToGlobePosition(lat + .001, lon, 0).sub(origin).normalize();
        assert(north.z < -.99 && Math.abs(north.x) < .02, `${id} north alignment`);
        const up = map.gpsToGlobePosition(lat, lon, 1000).sub(origin).normalize();
        assert(up.y > .999, `${id} up alignment`);
    }
});

function transitionHarness() {
    const map = atlas(); map.isActive = true; map.cameraAnimation = 0;
    map.overlay = {querySelector: () => ({style:{}})};
    map.showTravelStatus = () => ({layer:{style:{},remove(){}},detail:{},button:{}});
    map.updateOverlay = () => {}; map.animateCameraTo = async () => true;
    map.descendToPlayer = async () => {};
    map.close = () => {map.isActive = false};
    map.open = () => {map.isActive = true; map.reopened = true};
    map.hoverHint = {textContent:'',classList:{add(){}}};
    map.mathWorld = {currentLocationId:'mchenryLibrary', mobileControls:null,
        player:{disable(){},enable(){}}, requestPointerLock(){}, showLocation(){} };
    return map;
}

test('travel is guarded against double selection and restores the atlas on failure', async () => {
    const map = transitionHarness(); let resolveTravel; const trips=[];
    map.mathWorld.teleportTo = (id, options) => { trips.push([id,options]); return new Promise(resolve => {resolveTravel=resolve}); };
    const savedTimer=globalThis.setTimeout, savedRaf=globalThis.requestAnimationFrame;
    globalThis.setTimeout = callback => {callback();return 1}; globalThis.requestAnimationFrame = callback => {callback();return 1};
    try {
        const first=map.selectLocation('boardwalk');
        await map.selectLocation('steamerLane');
        for(let i=0;i<10 && !resolveTravel;i++) await Promise.resolve();
        assert.deepEqual(trips,[['boardwalk',{holdControls:true}]]);
        resolveTravel(); await first; assert.equal(map.traveling,false);
        map.isActive=true; map.mathWorld.teleportTo=async()=>{throw new Error('offline')};
        const log=console.error; console.error=()=>{};
        try {await map.selectLocation('steamerLane')} finally {console.error=log}
        assert.equal(map.reopened,true); assert.equal(map.traveling,false);
        assert.match(map.hoverHint.textContent,/Could not travel/);
    } finally { globalThis.setTimeout=savedTimer; globalThis.requestAnimationFrame=savedRaf; }
});

test('cancelling geographic flight leaves the current destination and map intact', async () => {
    const map=transitionHarness(); let completeFlight, trips=0;
    map.animateCameraTo=()=>new Promise(resolve=>{completeFlight=resolve});
    map.mathWorld.teleportTo=async()=>{trips++};
    const flight=map.selectLocation('boardwalk');
    map.cancelTravel(); completeFlight(false); await flight;
    assert.equal(trips,0); assert.equal(map.isActive,true); assert.equal(map.traveling,false);
});

test('new camera flights cancel old flights and reduced motion reaches the target immediately', async () => {
    const map=atlas(); map.isActive=true; map.cameraAnimation=0;
    map.mathWorld={camera:new THREE.PerspectiveCamera()};
    map.mathWorld.camera.position.set(0,100,0);
    const savedRaf=globalThis.requestAnimationFrame, savedMatch=globalThis.matchMedia;
    const queue=[];
    globalThis.matchMedia=()=>({matches:false});
    globalThis.requestAnimationFrame=callback=>{queue.push(callback);return queue.length};
    try {
        const first=map.animateCameraTo(new THREE.Vector3(1000,90000,0),1);
        const second=map.animateCameraTo(new THREE.Vector3(-1000,90000,0),1);
        queue.shift()(); assert.equal(await first,false);
        map.cameraAnimation++; queue.shift()(); assert.equal(await second,false);
        globalThis.matchMedia=()=>({matches:true});
        const target=new THREE.Vector3(500,80000,-1000);
        assert.equal(await map.animateCameraTo(target,1),true);
        assert(map.mathWorld.camera.position.distanceTo(target)<1e-6);
    } finally {globalThis.requestAnimationFrame=savedRaf;globalThis.matchMedia=savedMatch}
});
