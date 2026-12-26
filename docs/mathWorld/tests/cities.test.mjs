/** The real-data cities: published data, arrival points and walking, without a renderer. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { DESTINATIONS, destinationFor } from '../js/destinations.js';
import { cityChildren, cityOf } from '../js/cities/index.js';
import { Frame, HeightField, decodeHeights, decodeLine, pointInRing } from '../js/city/data.js';
import { Solids } from '../js/city/collision.js';
import { cityCamera, plainMaterial } from '../js/city/depth.js';

const root = new URL('../assets/cities/', import.meta.url), cache = new Map();
function city(id) {
    if (cache.has(id)) return cache.get(id);
    const at = f => new URL(`${id}/${f}`, root), gz = f => { const b = gunzipSync(readFileSync(at(f))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
    const meta = JSON.parse(readFileSync(at('meta.json'), 'utf8')), H = meta.height, doc = JSON.parse(new TextDecoder().decode(gz('features.json')));
    const c = { meta, doc, frame: new Frame(meta), field: new HeightField(decodeHeights(gz('height.bin'), H.cols, H.rows, H.scale, H.offset), H.cols, H.rows, H.cell, meta.bounds.x0, meta.bounds.z0), at };
    cache.set(id, c); return c;
}
const ids = Object.keys(DESTINATIONS).filter(id => cityOf(DESTINATIONS[id].region)), cities = [...new Set(ids.map(id => cityOf(DESTINATIONS[id].region)))];

test('every city ships complete map data', () => {
    assert.deepEqual([...cities].sort(), [
        'bigSur','bixby','carmel','carmelValley','chicago','eastBay','evanston','felton','goleta',
        'hopeRanch','hydePark','islaVista','lagunaBeach','lincolnPark','mcWay','montecito','montreal','nearSouth',
        'pointSur','rogersPark','santaBarbara','santaCruz','santaLucia','santaMonica','uptown'
    ]);
    for (const id of cities) {
        const { meta, doc, at } = city(id), g = meta.ground;
        for (let i = 0; i < g.nx; i++) for (let j = 0; j < g.nz; j++) assert(existsSync(at(`ground/${i}_${j}.webp`)), `${id} is missing ground tile ${i}_${j}`);
        const [buildings,roads] = ({
            chicago:[11000,20000], felton:[1500,600], montecito:[3000,1800], lagunaBeach:[3000,3500],
            carmel:[12000,4000], carmelValley:[7500,2500], santaLucia:[450,250],
            bixby:[350,300], pointSur:[90,150], bigSur:[450,350], mcWay:[400,300]
        })[id] || [3000,5000];
        assert(doc.buildings.length > buildings && doc.roads.length > roads, `${id} looks empty`);
        for (const b of doc.buildings) assert(b.t > b.y && b.t - b.y < (id === 'chicago' ? 530 : 260), `${id} building ${b.i} has height ${b.t - b.y}`);
        for (const e of ['height.bin', 'features.json', 'trees.bin', 'far.bin', 'far.webp', 'overview.webp']) assert(existsSync(at(e)), `${id}/${e}`);
    }
});

test('arrival points stand on dry open ground inside the mapped area', () => {
    for (const id of ids) {
        const { location, spawn, region } = destinationFor(id), { frame, field, doc } = city(cityOf(region)), p = frame.toLocal(location.lat, location.lon);
        assert(field.inside(p.x, p.z, 100), `${id} is off the map`);
        assert(spawn.x === 0 && spawn.z === 0 && Number.isFinite(spawn.yaw));
        const wharf = doc.areas.some(a => a.k === 'pier' && pointInRing(decodeLine(a.p), p.x, p.z)) || doc.lines.some(l => l.k === 'pier');
        assert(field.at(p.x, p.z) > .5 || wharf, `${id} arrives in the water`);
        for (const b of doc.buildings) if (Math.abs(b.p[0] / 10 - p.x) < 300 && Math.abs(b.p[1] / 10 - p.z) < 300 && b.k !== 'roof' && b.m === undefined) assert(!pointInRing(decodeLine(b.p), p.x, p.z), `${id} arrives inside building ${b.i} ${b.n || ''}`);
    }
});

test('walls stop a walker and let them slide', () => {
    const s = new Solids(); s.ring(new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]), 0, 5);
    const [x, z] = s.push(5, -.1, .38, .5, 1.8, 5, -1); assert(z <= -.37 && Math.abs(x - 5) < .01);
    const over = s.push(5, 5, .38, 6, 7.8, 5, 4); assert.deepEqual([...over], [5, 5]);
});

test('city materials opt out of logarithmic depth and the camera range follows height', () => {
    const m = plainMaterial(new THREE.MeshStandardMaterial()); assert.equal(m.defines.PLAIN_DEPTH, ''); assert.equal(m.defines.STANDARD, '');
    assert.match(THREE.ShaderChunk.logdepthbuf_fragment, /!defined\( PLAIN_DEPTH \)/);
    const c = new THREE.PerspectiveCamera(60, 1, .1, 1e8); cityCamera(c, 2); assert(c.near < .2 && c.far < 2e5); cityCamera(c, 3000); assert(c.near > 50);
});

test('arrivals stand on a pier deck over water and on the ground under a bridge', async () => {
    const { CityLocation } = await import('../js/city/CityLocation.js'), { CityWorld } = await import('../js/city/CityWorld.js'), { Player } = await import('../js/player.js');
    for (const [ground, deck, expected] of [[-14, 7, 7], [12, 20, 12]]) {
        const world = { field: { at: () => ground }, surfaceAt: () => Math.max(ground, deck), arrivalAt: CityWorld.prototype.arrivalAt }, group = new THREE.Group(); group.position.set(100, ground, 50);
        const player = Object.create(Player.prototype), place = new CityLocation(group, null, world); let y; Object.assign(player, { mathWorld: { locationContent: place }, eyeHeight: 1.7, getTerrainHeight: () => 0, setPositionOnGround: (_x, h) => { y = h; } });
        player.placeOnTerrain(0, 0); assert(Math.abs(y + ground - 1.7 - expected) < 1e-9);
    }
});

test('the Santa Barbara Atlas covers the coastal destinations', () => {
    assert(city('montecito').doc.sea, 'the coastline must continue past Butterfly Beach');
    const stops = cityChildren('santaBarbara');
    for (const id of ['goleta', 'obernTrail', 'ucsb', 'islaVista', 'downtownSB', 'montecito']) {
        assert(stops.includes(id));
        assert.equal(destinationFor(id).location.hasContent, true);
    }
});

test('all 23 address stops face an active entrance with a working room and exit', async () => {
    const { INTERIORS } = await import('../js/interiors/index.js');
    const { CityWorld } = await import('../js/city/CityWorld.js');
    const { regionAt } = await import('../js/city/regions.js');
    const { addresses: santaCruz } = await import('../js/cities/santaCruz/addresses.js');
    const { eastBay, islaVista, santaBarbara, carmelValley, lagunaBeach } = await import('../js/cities/addresses.js');
    const ctx = new Proxy({ measureText: s => ({ width: s.length*15 }) }, { get: (o,k) => o[k] || (()=>{}) });
    const previous = globalThis.document;
    globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
    try {
        const ids = new Set();
        for (const [name,list] of Object.entries({santaCruz,eastBay,islaVista,santaBarbara,carmelValley,lagunaBeach})) {
            const config = name==='carmelValley'
                ? (await import('../js/cities/centralCoast/index.js')).config(name)
                : (await import('../js/cities/'+name+'/index.js')).default;
            const { field,frame,doc } = city(name);
            const world = Object.assign(Object.create(CityWorld.prototype),{ places:[],field,frame });
            for (const a of list) {
                ids.add(a.id);
                const { location,spawn,region } = destinationFor(a.id);
                assert.equal(cityOf(region),name);
                const { x,z } = frame.toLocal(location.lat,location.lon);
                const mark = config.landmarks.find(m=>m.replaces?.includes(a.building));
                assert.equal(mark.region,regionAt(config.regions,x,z).id,a.id);
                const group = new THREE.Group();
                mark.build({world,field,group,solids:new Solids(),footprint:id=>{
                    const f=doc.buildings.find(b=>b.i===id);
                    return {...f,p:decodeLine(f.p)};
                }});
                group.traverse(m=>{
                    if(m.isMesh) assert(m.geometry.attributes.position.array.every(Number.isFinite),a.id);
                });
                const place=world.findPlace(x,field.at(x,z)+1.7,z,spawn.yaw);
                assert.equal(place?.userData.interiorId,a.id);
                const room = new INTERIORS[a.id](new THREE.Group());
                await room.generate();
                assert.equal(room.getInteractables().filter(p=>p.userData.exitInterior).length,1);
            }
        }
        assert.equal(ids.size,23);
    } finally { globalThis.document = previous; }
});

test('the beach routes cross streaming regions without switching worlds', async () => {
    const { regionAt } = await import('../js/city/regions.js');
    for(const [id,route] of [
        ['santaMonica',['santaMonica','oceanPark','venice','venicePier']],
        ['lagunaBeach',['northLaguna','laguna','victoriaBeach','treasureIsland','southLaguna']]
    ]) {
        const { default: config } = await import('../js/cities/'+id+'/index.js');
        const { frame,field,doc } = city(id);
        assert(doc.sea);
        const regions = new Set();
        for(const stop of route) {
            const {region,location}=destinationFor(stop);
            assert.equal(region,'city:'+id);
            const {x,z}=frame.toLocal(location.lat,location.lon);
            assert(field.at(x,z)>.5,stop);
            regions.add(regionAt(config.regions,x,z).id);
        }
        assert(regions.size>=3);
        for(const mark of config.landmarks) {
            // Address models use the local footprint instead of a GPS anchor.
            if (!mark.at) {
                const building=doc.buildings.find(b=>mark.replaces.includes(b.i));
                assert(building && field.inside(building.p[0]/10,building.p[1]/10),mark.name);
                continue;
            }
            const p=frame.toLocal(...mark.at);
            assert(field.inside(p.x,p.z),mark.name);
        }
    }
    assert(city('santaMonica').doc.roads.some(r=>r.n==='Ocean Front Walk'));
    assert(city('lagunaBeach').doc.roads.some(r=>r.n==='The Thousand Steps'));
});

test('both spa arrivals load their baths and leave the path open', async () => {
    const { config } = await import('../js/cities/centralCoast/index.js');
    const { regionAt } = await import('../js/city/regions.js');
    const { esalen, refuge } = await import('../js/cities/centralCoast/springs.js');
    const { Batch } = await import('../js/cities/santaCruz/kit.js');
    for (const [stop,name,draw] of [['esalen','Esalen Baths',esalen],['refuge','Refuge',refuge]]) {
        const { location,region } = destinationFor(stop);
        const id=cityOf(region), cfg=config(id);
        const { frame,field:source,doc }=city(id);
        const field=new HeightField(source.h.slice(),source.cols,source.rows,source.cell,source.x0,source.z0);
        cfg.prepare({field},{...doc});
        const { x,z }=frame.toLocal(location.lat,location.lon);
        const mark=cfg.landmarks.find(m=>m.name===name);
        assert.equal(mark.region,regionAt(cfg.regions,x,z).id);
        const solids=new Solids(), batch=new Batch();
        draw(batch,{field,solids,world:{doc}},{board(){}});
        assert(batch.p.length>0 && batch.p.every(Number.isFinite));
        const y=field.at(x,z);
        if(stop==='esalen') assert(Math.abs(y-23)<.1);
        assert.deepEqual(solids.push(x,z,.38,y+.15,y+1.8,x,z),[x,z]);
    }
});
