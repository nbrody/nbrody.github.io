// Run after rebuilding a city tree inventory, from docs/mathWorld:
// node devTools/geodata/splitRegions.mjs [city ...]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import * as districts from '../../js/cities/districts.js';
import { regions as santaCruz } from '../../js/cities/santaCruz/regions.js';
import { regionAt } from '../../js/city/regions.js';

const cities = { santaCruz, ...districts };
const args = process.argv.slice(2);
for (const id of args.length ? args : Object.keys(cities)) {
    if (!Object.hasOwn(cities, id)) throw Error('Unknown city ' + id);
    split(new URL('../../assets/cities/' + id + '/', import.meta.url), cities[id]);
}

function split(base, regions) {
    const meta = JSON.parse(readFileSync(new URL('meta.json', base)));
    const raw = gunzipSync(readFileSync(new URL('trees.bin', base)));
    const { bounds, trees: n, treeScale = 8 } = meta;
    if (raw.length !== 8 * n) throw Error('Unexpected tree inventory length');
    const groups = new Map(regions.map(r => [r.id, []]));
    for (let i = 0; i < n; i++) {
        const x = bounds.x0 + (raw[i] + 256 * raw[n + i]) / treeScale;
        const z = bounds.z0 + (raw[2*n + i] + 256 * raw[3*n + i]) / treeScale;
        groups.get(regionAt(regions, x, z).id).push(i);
    }
    mkdirSync(new URL('regions/', base), { recursive: true });
    for (const [id, indices] of groups) {
        const chunk = Buffer.alloc(8 * indices.length);
        for (let k = 0; k < 8; k++) indices.forEach((i, j) => { chunk[k * indices.length + j] = raw[k * n + i]; });
        writeFileSync(new URL('regions/' + id + '.bin', base), gzipSync(chunk, { level: 9 }));
        console.log(id, indices.length);
    }
}
