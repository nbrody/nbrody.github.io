import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { RegionStream, regionAt } from '../js/city/regions.js';
import { regions } from '../js/cities/santaCruz/regions.js';
import * as districts from '../js/cities/districts.js';
import { decodeTrees } from '../js/city/data.js';

const cities = { santaCruz: regions, ...districts };
for (const [city, manifest] of Object.entries(cities)) test(city + ' tree files partition the source without changing any records', () => {
    const read = name => readFileSync(new URL('../assets/cities/' + city + '/' + name, import.meta.url));
    const meta = JSON.parse(read('meta.json'));
    const source = gunzipSync(read('trees.bin'));
    const trees = decodeTrees(source, meta);
    const chunks = new Map(manifest.map(({ id }) => {
        const bytes = gunzipSync(read('regions/' + id + '.bin'));
        return [id, { bytes, count: bytes.length / 8, next: 0 }];
    }));
    assert.equal(chunks.size, manifest.length);
    assert.ok([...chunks.values()].every(chunk => chunk.count > 0 && chunk.count < meta.trees));
    for (let i = 0; i < trees.n; i++) {
        const chunk = chunks.get(regionAt(manifest, trees.x[i], trees.z[i]).id);
        for (let k = 0; k < 8; k++)
            assert.equal(chunk.bytes[k * chunk.count + chunk.next], source[k * trees.n + i]);
        chunk.next++;
    }
    for (const { next, count } of chunks.values()) assert.equal(next, count);
});

test('walks preload the neighbor and share the request with jumps and return visits', async () => {
    const requests = [];
    const stream = new RegionStream(regions, async r => { requests.push(r.id); });
    await stream.ensure(-2500, -2400);
    stream.approach(-1400, -800);
    assert.deepEqual(requests, ['campus', 'downtown']);
    await stream.ensure(-1050, -800);
    await stream.ensure(6900, 300);
    await stream.ensure(-2500, -2400);
    assert.deepEqual(requests, ['campus', 'downtown', 'capitola']);
});

test('a failed region can be retried without losing the previous one', async () => {
    let fail = true;
    const stream = new RegionStream(regions, async r => {
        if (r.id === 'boardwalk' && fail) throw Error('offline');
    });
    await stream.ensure(0, 0);
    await assert.rejects(stream.ensure(1400, 1000), /offline/);
    assert.deepEqual([...stream.loaded], ['downtown']);
    fail = false;
    await stream.ensure(1400, 1000);
    assert.deepEqual([...stream.loaded], ['downtown', 'boardwalk']);
});
