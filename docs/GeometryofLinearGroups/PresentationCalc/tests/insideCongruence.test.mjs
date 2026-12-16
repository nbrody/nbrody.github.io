import test from 'node:test';
import assert from 'node:assert/strict';
import { insideCongruence } from '../js/sarithIndex.js';

const mats = [[1n, -1n, -1n, -2n], [3n, -2n, -1n, -3n]];
const proposal = { levels: [8], index: 16 };

test('A finite image alone never decides the index', () => {
    assert.equal(insideCongruence(mats, [3, 11], { levels: [8], index: 8 }), null);
    assert.equal(insideCongruence(mats, [3, 11], proposal, { maxCosets: 5 }), null);
    assert.equal(insideCongruence(mats, [3, 11], { levels: [], index: 2 }, { maxCosets: 10 }), null);
});

test('Index 16 in PGL2(Z[1/33]) by enumerating inside the congruence preimage', () => {
    const r = insideCongruence(mats, [3, 11], proposal, { seconds: 30, maxCosets: 750000 });
    assert.equal(r?.index, 16);
    assert.equal(r?.innerIndex, 1);
});
