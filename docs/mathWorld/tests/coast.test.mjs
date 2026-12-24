import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { sectors, owner, stitch } from '../js/cities/santaBarbara/sectors.js';
import { decodeHeights, HeightField, Frame } from '../js/city/data.js';
import { CoastWorld } from '../js/cities/santaBarbara/CoastWorld.js';
import { cityChildren } from '../js/cities/index.js';
import { destinationFor } from '../js/destinations.js';

const read = file => readFileSync(new URL('../assets/cities/' + file, import.meta.url));
const { frames, edges } = JSON.parse(gunzipSync(read('santaBarbara/coastEdges.bin')));

test('every shared coast edge has matching heights from either side, including junctions', () => {
    const fields = new Map();
    for (const s of sectors) {
        const { height: h, bounds: b } = JSON.parse(read(s.id + '/meta.json'));
        const data = decodeHeights(gunzipSync(read(s.id + '/height.bin')), h.cols, h.rows, h.scale, h.offset);
        const field = new HeightField(data, h.cols,h.rows,h.cell,b.x0,b.z0);
        stitch(field,s,edges);
        fields.set(s.id, (x,z) => field.at(x-s.x,z-s.z));
    }
    assert.equal(edges.length, 7);
    for (const edge of edges) {
        const [left,right] = edge.ids.map(id => fields.get(id));
        for (let i = 0; i < edge.heights.length-1; i += .5) {
            const x = edge.x+i*edge.dx, z = edge.z+i*edge.dz;
            assert(Math.abs(left(x,z)-right(x,z)) < .01, edge.ids.join('/') + ' at ' + x + ',' + z);
        }
    }
});

test('all Atlas stops use their original local coordinates within one coastal world', () => {
    const world = new CoastWorld();
    world.frames = new Map(sectors.map(s => [s, new Frame(frames[s.id])]));
    for (const id of cityChildren('santaBarbara')) {
        const { location: p, region } = destinationFor(id);
        assert(world.covers(region));
        const {x,z} = world.gpsToLocal(p.lat,p.lon);
        const s = owner(x,z);
        assert.equal(region, 'city:' + s.id, id);
        const local = world.frames.get(s).toLocal(p.lat,p.lon);
        assert(Math.hypot(x-s.x-local.x,z-s.z-local.z) < .001);
    }
    assert(!world.covers('city:santaCruz'));
});

test('walking across the four main joins triggers the next grid before crossing', () => {
    for (const [x,z,dx,dz,from,to] of [
        [-14842,-510,0,-1,'islaVista','goleta'],
        [-9165,-1581,1,0,'goleta','hopeRanch'],
        [-3570,-624,1,0,'hopeRanch','santaBarbara'],
        [3990,-278,1,0,'santaBarbara','montecito']
    ]) {
        const w = new CoastWorld(), requests = [];
        w.active = owner(x-dx,z-dz);
        assert.equal(w.active.id,from);
        w.request = async s => { requests.push(s.id); };
        w.update(0,0,{ x:x-600*dx, z:z-600*dz });
        assert(requests.includes(to));
        const a = x-dx*.1, b = z-dz*.1;
        assert.deepEqual(w.move(a,b,x,z,0),[a,b]);
        const next = owner(x+dx,z+dz);
        assert.equal(next.id,to);
        w.loaded.set(next,{ ground:{visible:new Set([1])}, move:(_x,_z,nx,nz) => [nx,nz] });
        assert.deepEqual(w.move(a,b,x+dx,z+dz,0),[x+dx,z+dz]);
    }
});
