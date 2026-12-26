import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { sectors, owner, stitch } from '../js/cities/santaBarbara/sectors.js';
import { sectors as central } from '../js/cities/centralCoast/sectors.js';
import { sectors as chicago } from '../js/cities/chicago/sectors.js';
import { decodeHeights, decodeLine, HeightField, Frame } from '../js/city/data.js';
import { CoastWorld } from '../js/cities/santaBarbara/CoastWorld.js';
import { cityChildren } from '../js/cities/index.js';
import { destinationFor } from '../js/destinations.js';

const read = file => readFileSync(new URL('../assets/cities/' + file, import.meta.url));

for (const [root, sections, groups, count] of [
    ['santaBarbara', sectors, ['santaBarbara'], 7],
    ['carmel', central, ['carmelArea','bigSurCoast'], 12],
    ['chicago', chicago, ['chicago'], 6]
]) {
    const { frames, edges } = JSON.parse(gunzipSync(read(root+'/coastEdges.bin')));

    test(root+' every shared coast edge has matching heights from either side, including junctions', () => {
        const fields = new Map();
        for (const s of sections) {
            const { height: h, bounds: b } = JSON.parse(read(s.id + '/meta.json'));
            const data = decodeHeights(gunzipSync(read(s.id + '/height.bin')), h.cols, h.rows, h.scale, h.offset);
            const field = new HeightField(data, h.cols,h.rows,h.cell,b.x0,b.z0);
            stitch(field,s,edges);
            fields.set(s.id, (x,z) => field.at(x-s.x,z-s.z));
        }
        assert.equal(edges.length, count);
        for (const edge of edges) {
            const [left,right] = edge.ids.map(id => fields.get(id));
            for (let i = 0; i < edge.heights.length-1; i += .5) {
                const x = edge.x+i*edge.dx, z = edge.z+i*edge.dz;
                assert(Math.abs(left(x,z)-right(x,z)) < .01, edge.ids.join('/') + ' at ' + x + ',' + z);
            }
        }
    });

    test(root+' all Atlas stops use their original local coordinates within one coastal world', () => {
        const world = new CoastWorld(undefined, undefined, undefined, sections, root);
        world.frames = new Map(sections.map(s => [s, new Frame(frames[s.id])]));
        for (const id of groups.flatMap(id => cityChildren(id))) {
            const { location: p, region } = destinationFor(id);
            assert(world.covers(region));
            const {x,z} = world.gpsToLocal(p.lat,p.lon);
            const s = owner(x,z,sections);
            assert.equal(region, 'city:' + s.id, id);
            const local = world.frames.get(s).toLocal(p.lat,p.lon);
            assert(Math.hypot(x-s.x-local.x,z-s.z-local.z) < .001);
        }
        assert(!world.covers('city:santaCruz'));
    });
}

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

test('Central Coast through roads reach both sides of the terrain joins', () => {
    const roads = new Map(central.map(s => [s, JSON.parse(gunzipSync(read(s.id+'/features.json'))).roads]));
    for (const [x,z,road] of [
        [6300,1771.95,'Carmel Valley Road'],
        [6013.88,7500,'Rancho San Carlos Road'],
        [9456.99,10080,'Rancho San Carlos Road'],
        [-1532.54,7500,'Cabrillo Highway'],
        [1811.31,20400,'Cabrillo Highway'],
        [6900,29093.13,'Cabrillo Highway'],
        [13679.98,35100,'Cabrillo Highway']
    ]) {
        const sides = central.filter(s => s.boxes.some(([a,b,c,d]) => a<=x && x<=c && b<=z && z<=d));
        assert.equal(sides.length,2);
        for (const s of sides) {
            const present = roads.get(s).some(r => {
                if (r.n !== road) return false;
                const p = decodeLine(r.p);
                for (let i=2; i<p.length; i+=2) {
                    const u=x-s.x-p[i-2], v=z-s.z-p[i-1];
                    const dx=p[i]-p[i-2], dz=p[i+1]-p[i-1];
                    const t=Math.min(1,Math.max(0,(u*dx+v*dz)/(dx*dx+dz*dz)));
                    if (Math.hypot(u-t*dx,v-t*dz)<.75) return true;
                }
                return false;
            });
            assert(present, s.id+' missing '+road);
        }
    }
});
