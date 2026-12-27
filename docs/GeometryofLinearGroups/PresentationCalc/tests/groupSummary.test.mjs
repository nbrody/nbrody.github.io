import test from 'node:test';
import assert from 'node:assert/strict';
import { integralPresentation } from '../js/integralPresentation.js';
import { arithmeticPresentation } from '../js/indexedArithmetic.js';
import { exactIndexCheck } from '../js/sarithIndex.js';
import { finiteDescription } from '../js/finiteDescription.js';
import { arithmeticSummary, compactSummary, summaryLatex } from '../js/groupSummary.js';
import { kernelsReady } from '../wasm/kernels.js';
await kernelsReady;
const U = (n) => [1n, n, 0n, 1n],
    V = (n) => [1n, 0n, n, 1n],
    D = (n) => [n, 0n, 0n, 1n];

test('recognizes projective modular groups by inclusion and the actual index', () => {
    for (const [rows, name] of [
        [[U(1n), V(1n)], '\\mathrm{PSL}'],
        [[U(1n), V(1n), D(-1n)], '\\mathrm{PGL}'],
        [[U(1n), V(3n)], '\\Gamma_0(3)'],
        [[U(3n), V(1n)], '\\Gamma^0(3)'],
        [[U(2n), V(2n)], '\\Gamma(2)'],
        [[U(3n), V(3n)], null],
    ]) {
        const P = integralPresentation(rows).presentation;
        const s = compactSummary(P, rows);
        if (!name) {
            assert.equal(s.index, 'infinite');
            assert.match(s.title, /F_\{2\}/);
            assert.match(s.h1, /Z\^\{2\}/);
        }
        else assert.ok(s.title.includes(name), s.title);
    }
});
test('square classes and change of basis survive the summary', () => {
    const rows = [[60n, 1n, 0n, 60n], V(1n), D(-5n)];
    const s = compactSummary(arithmeticPresentation(rows), rows);
    assert.equal(s.index, '8');
    assert.match(summaryLatex(s), /1\/30/);
    assert.match(summaryLatex(s), /-5/);
    assert.doesNotMatch(s.title, /C/);
    const other = [
        [3n, 2n, 0n, 3n],
        [2n, 0n, 1n, 2n],
    ];
    const t = compactSummary(arithmeticPresentation(other), other);
    assert.match(t.title, /C\^\{-1\}/);
    assert.match(summaryLatex(t), /pmatrix/);
});
test('joint orbit, sign and reduction in a rational localization', () => {
    const rows = [U(1n), V(3n), D(2n)];
    const E = exactIndexCheck(
        rows.map((m) => m.map(String)),
        [2],
    );
    assert.equal(E.index, 8);
    assert.deepEqual(E.description.sizes, [2, 8]);
    assert.match(summaryLatex(arithmeticSummary(E)), /fixes .*infty/);
    const mod2 = exactIndexCheck(
        [U(2n), V(2n), D(3n)].map((m) => m.map(String)),
        [3],
    );
    assert.equal(mod2.description.rules[1].kind, 'identity');
    assert.equal(mod2.index, 12);
});
test('no equality from a partial orbit or a proper subgroup alone', () => {
    const basis = [U(1n), V(1n), D(-1n)],
        inputs = [U(1n), V(1n)];
    for (const index of [null, 4, 100000]) assert.equal(finiteDescription({ inputs, basis, index }), null);
    const E = { S: [2], index: 3, kernelIndex: 2, bad: [5] };
    const s = arithmeticSummary(E);
    assert.match(s.title, /^K /);
    assert.match(summaryLatex(s), /Gamma:K/);
    assert.equal(s.rules.length, 0);
    assert.equal(arithmeticSummary({ ...E, skipped: 1 }), null);
    assert.equal(arithmeticSummary({ ...E, index: null }), null);
});

test('change of sign back to the input field affects ideals, points and determinant tests together', () => {
    const E = {
        index: 60,
        localized: true,
        generators: ['-w'],
        description: {
            sizes: [30, 60],
            rules: [
                { kind: 'point', start: [2], p: 29, r: 3 },
                { kind: 'character', factors: [{ kind: 'normSign' }, { kind: 'square', p: 29, r: 3 }] },
            ],
        },
    };
    const s = arithmeticSummary(E, 'w^3+2', null, { reflected: 'w^3-2' });
    assert.equal(s.rules.length, 2);
    assert.ok(s.rules.every((r) => r.includes('w=-3')));
    assert.match(summaryLatex(s), /w\^3-2/);
    assert.match(summaryLatex(s), /\(w\)/);
    assert.equal(E.description.rules[0].r, 3);
});

test('integral H1 uses the word circuit, including powers and inverses', () => {
    const n = 1n << 140n;
    for (const [rows, rank, torsion] of [
        [[U(1n), V(1n)], 0, ['6']],
        [[U(1n), V(1n), D(-1n)], 0, ['2', '2']],
        [[U(n), U(-3n * n)], 1, []],
        [[D(-1n)], 0, ['2']],
    ]) {
        const P = integralPresentation(rows).presentation;
        assert.deepEqual(P.abelian, { rank, torsion });
        assert.match(summaryLatex(compactSummary(P, rows)), /H_1/);
    }
});
