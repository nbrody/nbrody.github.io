import test from 'node:test';
import assert from 'node:assert/strict';
import { localizedIndex } from '../js/localized.js';
import { localizedReport } from '../js/localizedPresentation.js';
import { schreierGAP } from '../js/schreierGAP.js';
import { kernelsReady } from '../wasm/kernels.js';

await kernelsReady;
const K = 'w^2-2';
const example = [
    ['0', 'w', '-1', '0'],
    ['-1', '1', '0', '-1'],
];
const budget = { seconds: 25 };
test('ramified prime, index 24, on the original matrices', () => {
    const P = localizedReport(K, example, [2], budget).pres;
    assert.equal(P.index, 24, P.error);
    assert.ok(P.onGiven);
    assert.deepEqual(P.abelian, { rank: 0, torsion: ['2'] });
});
test('distinguish two primes over 7 and include the first inversion in the second stabilizer', () => {
    const rows = [
        ['1', '1', '0', '1'],
        ['1', 'w', '0', '1'],
        ['0', '-1', '1', '0'],
        ['1+w', '0', '0', '1'],
        ['-1', '0', '0', '1'],
        ['3+w', '0', '0', '1'],
        ['3-w', '0', '0', '1'],
    ];
    const x = localizedIndex(K, rows, [7, 7], budget);
    assert.equal(x.index, 1, x.error);
    assert.deepEqual(x.norms, [7, 7]);
    assert.notEqual(x.generators[0], x.generators[1]);
    assert.match(localizedIndex(K, rows, [7]).error, /match/);
    assert.match(localizedIndex(K, rows, [7, 3]).error, /match/);
});
test('invalid primes, singular matrices and incomplete tables give no index', () => {
    for (const S of [[], [4], [3], [2, 2]]) assert.equal(localizedIndex(K, example, S).index, null);
    assert.match(localizedIndex(K, [['1', '0', '0', '0']], [2]).error, /Singular/);
    assert.equal(localizedIndex(K, example, [2], { maxCosets: 1 }).index, null);
});
test('a cubic group with long edge labels has H1 = C2 + C84', () => {
    const R = localizedReport(
        'w^3-2',
        [
            ['0', 'w-1', '-1', '0'],
            ['-1', '0', '1', 'w'],
        ],
        [2],
        budget,
    );
    const P = R.pres;
    assert.equal(P.index, 300, P.error);
    assert.equal(P.route, 'program');
    assert.deepEqual(P.abelian, { rank: 0, torsion: ['2', '84'] });
    for (let i = 0; i < P.definitions; i++) {
        const j = i + 3;
        assert.deepEqual(P.relators[i], [-j, ...P.gens[j - 1].product]);
        assert.ok(P.gens[j - 1].product.every((k) => k && Math.abs(k) < j));
    }
});
test('inert and split primes in a cubic field', () => {
    const x = localizedIndex(
        'w^3-w-1',
        [
            ['-w^2', '1', '-1+w^2', '-w'],
            ['1', 'w', '1', '-w'],
        ],
        [2, 5],
        budget,
    );
    assert.equal(x.index, 440, x.error);
    assert.deepEqual(x.norms, [5, 8]);
    assert.deepEqual(x.description.sizes, [110, 220, 440]);
    assert.equal(x.description.rules[0].kind, 'commute');
});
test('large presentations can be exported from the verified table', () => {
    const R = localizedReport(
        K,
        [
            ['0', '1', '-1-w', '-1'],
            ['0', 'w', '1', '0'],
        ],
        [2],
        budget,
    );
    assert.equal(R.pres.index, 14112, R.pres.error);
    assert.equal(R.pres.route, 'table');
    assert.equal(R.pres.table.length, 14112);
    assert.match(schreierGAP(R.lambda, R.pres), /pcGroup := pcResult.group/);
});
test('the field reader can choose the negative real cube root', () => {
    const x = localizedIndex(
        'w^3+2',
        [
            ['0', '-w-1', '-1', '0'],
            ['-1', '0', '1', '-w'],
        ],
        [2],
        budget,
    );
    assert.equal(x.index, 300, x.error);
    assert.deepEqual(x.generators, ['-w']);
    assert.deepEqual(x.description.sizes, [5, 150, 300]);
    const [pairs, point, sign] = x.description.rules;
    assert.deepEqual(pairs.start, [[0, 1], [2, 4], [3, 5]]);
    assert.deepEqual([pairs.p, pairs.r, point.p, point.r], [5, 2, 29, 3]);
    assert.deepEqual(sign.factors, [{ kind: 'normSign' }, { kind: 'square', p: 29, r: 3 }]);
});
