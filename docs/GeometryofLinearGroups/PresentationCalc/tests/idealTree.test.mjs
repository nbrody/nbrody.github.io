import assert from 'node:assert/strict';
import test from 'node:test';
import { kernelsReady } from '../wasm/kernels.js';
import { prepareLocalized, localizedIndex } from '../js/localized.js';
import { localizedReport } from '../js/localizedPresentation.js';
import { ambientGAP } from '../js/schreierGAP.js';

await kernelsReady;
const S = ['0', '-1', '1', '0'],
    U = (x) => ['1', x, '0', '1'],
    D = (x) => [x, '0', '0', '1'];
const sqrt5 = [S, U('1'), D('2'), U('w')];
test('ramified class of order two: two vertex orbits and an index-two subgroup', () => {
    const result = localizedIndex('w^2+5', sqrt5, [2]);
    assert.equal(result.index, 2, result.error);
    assert.deepEqual(
        result.idealSteps.map((s) => [s.power, s.vertexOrbits]),
        [[2, 2]],
    );
    assert.deepEqual(result.generators, ['2, 1 + w']);
    assert.deepEqual(result.description.rules[0].factors, [{ kind: 'square', p: 7, r: 3 }]);
    assert.equal(localizedIndex('w^2+5', sqrt5.concat([D('-1')]), [2]).index, 1);
    const P = localizedReport('w^2+5', [S, U('1'), D('2'), U('(1+w)/2')], [2]).pres;
    assert.equal(P.index, 2, P.error);
    assert.deepEqual(P.abelian, { rank: 0, torsion: ['2'] });
});
test('a split prime of order three allows edge reversal', () => {
    const r = localizedIndex(
        'w^2+23',
        [
            S,
            U('1'),
            U('(1+w)/2'),
            D('-1'),
            D('(3+w)/2'),
            ['3', '(3-w)/2', '(-3-w)/2', '-3'],
            ['3', '3-w', '(-3-w)/2', '-5'],
            ['w', '5+w', '(5-w)/2', '-w'],
        ],
        [2],
    );
    assert.equal(r.index, 1, r.error);
    assert.equal(r.idealSteps[0].power, 3);
    assert.equal(r.idealSteps[0].vertexOrbits, 1);
});
test('different primes over 2 become principal relative to one another', () => {
    const G = prepareLocalized('w^2+23', [S, D('2')], [2, 2]);
    assert.deepEqual(
        G.meta.idealSteps.map((s) => s.power),
        [3, 1],
    );
    assert.notEqual(...G.meta.generators);
});
test('the prime above 5 becomes principal after inverting the prime over 2', () => {
    const r = localizedIndex('w^2+10', [S, U('1'), U('w'), D('w'), D('2'), D('-1')], [2, 5]);
    assert.equal(r.index, 1, r.error);
    assert.deepEqual(
        r.idealSteps.map((s) => s.power),
        [2, 1],
    );
});
test('an ideal of order four still requires the extended vertex group', () => {
    const G = prepareLocalized('w^2+14', [S, U('1'), D('5+2w')], [3]);
    assert.deepEqual(
        G.meta.idealSteps.map((s) => [s.power, s.vertexOrbits]),
        [[4, 2]],
    );
});
test('a real quadratic unit bounds the search for a generator', () => {
    const r = localizedIndex('w^2-10', [S, U('1'), U('w'), D('2'), D('-1'), D('3+w')], [2]);
    assert.equal(r.index, 1, r.error);
    assert.equal(r.idealSteps[0].vertexOrbits, 2);
});
test('a stopped enumeration still supplies the ambient group and checked input words', () => {
    const r = localizedIndex('w^2+5', sqrt5, [2], { maxCosets: 1, seconds: 1, ambient: true });
    assert.equal(r.index, null);
    assert.equal(r.ambient.inputWords.length, 4);
    assert.match(ambientGAP(r.ambient), /pcSubgroup := Subgroup/);
});
