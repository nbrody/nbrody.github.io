// Run after rebuilding any elevation grid of a joined region:
// node devTools/geodata/coastEdges.mjs [centralCoast | chicago]
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { sectors as south } from '../../js/cities/santaBarbara/sectors.js';
import { sectors as central } from '../../js/cities/centralCoast/sectors.js';
import { sectors as chicago } from '../../js/cities/chicago/sectors.js';

const [sectors, folder] = { centralCoast: [central, 'carmel'], chicago: [chicago, 'chicago'] }[process.argv[2]] || [south, 'santaBarbara'];
import { decodeHeights, HeightField } from '../../js/city/data.js';

const base = new URL('../../assets/cities/', import.meta.url);
const samples = new Map(), edges = [], frames = {};
for (const s of sectors) {
    const read = file => readFileSync(new URL(s.id + '/' + file, base));
    const { origin, mPerLat, mPerLon, height: h, bounds: b } = JSON.parse(read('meta.json'));
    frames[s.id] = { origin, mPerLat, mPerLon };
    const raw = decodeHeights(gunzipSync(read('height.bin')), h.cols, h.rows, h.scale, h.offset);
    const field = new HeightField(raw, h.cols, h.rows, h.cell, b.x0, b.z0);
    for (const [a,b,c,d] of s.boxes) {
        if (!field.inside(a-s.x,b-s.z) || !field.inside(c-s.x,d-s.z)) throw Error('Grid mismatch: ' + s.id);
        for (const t of sectors) if (t !== s) for (const [u,v,w,r] of t.boxes) {
            const x = Math.max(a,u), z = Math.max(b,v);
            const width = Math.min(c,w)-x, depth = Math.min(d,r)-z;
            if (width < 0 || depth < 0 || width+depth === 0) continue;
            if (width && depth) throw Error('Overlapping sections');
            const dx = width ? h.cell : 0, dz = depth ? h.cell : 0, keys = [];
            for (let i = 0; i <= (width+depth)/h.cell; i++) {
                const X = x+i*dx, Z = z+i*dz, key = X + ',' + Z;
                if (!samples.has(key)) samples.set(key, new Map());
                samples.get(key).set(s.id, field.at(X-s.x, Z-s.z));
                keys.push(key);
            }
            if (s.id < t.id) edges.push({ ids: [s.id,t.id], x,z,dx,dz,keys });
        }
    }
}
for (const edge of edges) {
    edge.heights = edge.keys.map(key => {
        const values = [...samples.get(key).values()];
        return Math.round(100 * values.reduce((a,b) => a+b) / values.length);
    });
    delete edge.keys;
}
writeFileSync(new URL(folder + '/coastEdges.bin', base), gzipSync(JSON.stringify({ frames, edges })));
