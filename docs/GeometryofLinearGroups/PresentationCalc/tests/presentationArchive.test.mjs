import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { indexValue, verifiedPresentation } from '../database/indices.js';
import { complete, gapFile, readArchive } from '../database/archive.js';

test('an exact closure gives a bound, including when an enumeration timed out', () => {
    const r = { verdict: 'open', congruenceClosure: { status: 'exact', index: 16 } };
    const p = { pres: { index: 16, tableFrom: 'congruence' } };
    assert.equal(indexValue(r, p), null);
    assert.equal(indexValue(r, p, 'closure'), 16);
    assert.equal(indexValue(r, p, 'bound'), 16);
    assert.equal(verifiedPresentation(r, p), false);
    r.congruenceClosure.status = 'lower';
    assert.equal(indexValue(r, p, 'closure'), null);
    assert.equal(indexValue(r, p, 'bound'), 16);
    r.verdict = 'sarith';
    assert.equal(indexValue(r, { pres: { error: 'limit', index: 16 } }), null);
    r.sarith = { index: 16 };
    assert.equal(verifiedPresentation(r, p), true);
    r.sarith.kernelIndex = 2;
    assert.equal(indexValue(r, p), null);
    assert.equal(indexValue(r, p, 'intersection'), 16);
    assert.equal(verifiedPresentation(r, p), false);
});

test('archive accepts gzip and already decoded responses, rejects incomplete previews', async () => {
    const a = { key: 'A', pres: { gens: [{ name: 'g1' }], relators: [[1,1]], nRelators: 1, gamma: [[1]] } };
    const partial = { key: 'B', pres: { ...a.pres, nRelators: 2 } };
    const json = JSON.stringify([a, partial]);
    for (const bytes of [json, gzipSync(json)]) {
        const data = await readArchive(new Response(bytes), 'A');
        assert.deepEqual(data, a);
        assert.match(gapFile(data), /pcGroup/);
        await assert.rejects(readArchive(new Response(bytes), 'B'));
    }
    const t = { pres: { route: 'table', index: 1, table: [[0,0]], inputWords: [[1]], nGenerators: 1, nRelators: 1 } };
    assert.equal(complete(t), false);
    t.lambda = { gens: [{}], relators: [[1,1]] };
    assert.equal(complete(t), true);
    assert.match(gapFile(t), /pcBuild/);
});

test('a rational cusp proof and exact joint closure suffice together', () => {
    const r = { degree: 1, verdict: 'sarith', sarith: { status: 'cusp', S: [3, 7] },
        congruenceClosure: { status: 'exact', index: 960 } };
    const p = { pres: { tableFrom: 'congruence', index: 960 } };
    assert.equal(indexValue(r, p), 960);
    assert.ok(verifiedPresentation(r, p));
    for (const patch of [
        { degree: 2 }, { verdict: 'open' }, { sarith: { status: 'cusp', S: [] } },
        { congruenceClosure: { status: 'lower', index: 960 } },
    ]) assert.equal(verifiedPresentation({ ...r, ...patch }, p), false);
});

test('a timeout on rerun preserves the archived presentation', async () => {
    const { preferred } = await import('../database/archive.js');
    const a = { pres: { gens: [], relators: [], nRelators: 0 } };
    const b = { pres: { error: 'timeout' } };
    assert.equal(preferred(a, b), a);
    assert.equal(preferred(b, a), a);
});
