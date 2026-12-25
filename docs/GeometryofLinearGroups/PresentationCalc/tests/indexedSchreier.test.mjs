import test from 'node:test';
import assert from 'node:assert/strict';
import { reduceToLambda } from '../js/sarithIndex.js';
import { kernelZero, _index } from '../js/congruence.js';
import { jointIndex, certifyLevels } from '../js/congruenceChain.js';
import { rationalSchreier } from '../js/rationalSchreier.js';
import { indexedSchreier, verifyAction } from '../js/indexedSchreier.js';
import { complete } from '../database/archive.js';

const mul = ([a, b, c, d], [e, f, g, h]) => [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
const adj = ([a, b, c, d]) => [d, -b, -c, a];
const id = [1n, 0n, 0n, 1n];
const example = [
    [1, -3, 3, -1],
    [1, 0, -2, 3],
];
const S = [3];

test('a parity extension in a nonstandard frame presents the original generators', () => {
    const rows = example.map((m) => m.map(BigInt));
    const data = rationalSchreier(rows, S, [[2, 3]], 48);
    assert.ok(complete(data));
    assert.equal(data.pres.kernelIndex, 2);
    verifyAction(data);
    const { nRelators, nGenerators, gamma, relator, generatorMatrix } = indexedSchreier(data);
    function evaluate(word) {
        return word.reduce((a, x) => {
            const b = generatorMatrix(Math.abs(x));
            return mul(a, x > 0 ? b : adj(b));
        }, id);
    }
    function scalar([a, b, c, d]) {
        return a === d && a !== 0n && !b && !c;
    }
    for (let i = 0; i < nRelators; i++) assert.ok(scalar(evaluate(relator(i))));
    gamma.forEach((w, i) => assert.ok(scalar(mul(evaluate(w), adj(rows[i])))));
    assert.throws(() => relator(nRelators));
    assert.throws(() => generatorMatrix(0));
    assert.throws(() => generatorMatrix(nGenerators + 1));
    const damaged = structuredClone(data);
    damaged.lambda.relators[0] = [1];
    assert.throws(() => verifyAction(damaged));
    assert.throws(() => rationalSchreier(rows, S, [[2, 3]], 24));
});

test('joint stabilizer chain agrees with explicit small finite images', () => {
    const rows = [
        [1, 3, 0, 1],
        [1, 0, 3, 1],
        [3, 0, 0, 1],
    ];
    const R = reduceToLambda(rows, S);
    const K = kernelZero(R.kernelGens, S);
    for (const powers of [
        [[2, 3]],
        [
            [2, 3],
            [5, 1],
        ],
        [
            [5, 2],
            [2, 2],
        ],
        [
            [7, 1],
            [5, 1],
            [2, 2],
        ],
    ]) {
        const levels = powers.map(([p, e]) => p ** e);
        assert.equal(jointIndex(K, S, powers), _index(rows, S, levels).index);
    }
    const E = reduceToLambda(example, S);
    assert.deepEqual(
        certifyLevels(E.kernelGens, S, [
            [2, 2],
            [5, 1],
        ]),
        { index: 48, powers: [[2, 3]] },
    );
});

test('a trivial modulus still tracks determinant classes', () => {
    const rows = [
        [1, 1, 0, 1],
        [1, 0, 1, 1],
        [3, 0, 0, 1],
    ];
    const data = rationalSchreier(rows, S, [], 2);
    verifyAction(data);
    assert.equal(data.pres.action.modulus, 1);
    assert.equal(data.pres.action.moves.length, 2);
});
