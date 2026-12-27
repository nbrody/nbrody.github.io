import test from 'node:test';
import assert from 'node:assert/strict';
import { discreteLattice } from '../js/discreteLattice.js';
import { indexValue } from '../database/indices.js';

const rec = (g, S = [], place = {}) => ({
    degree: 1, verdict: 'discrete', closure: { kind: 'dense' }, g, arith: { S },
    places: [{ kind: 'real', status: 'discrete', headline: 'Discrete in PGL₂(ℝ)', ...place }],
});
const T = [1, 1, 0, 1], W = [0, -1, 1, 0];

test('S = ∅: the index in PGL₂(ℤ) by folding', () => {
    const cases = [
        [[T, W, [-1, 0, 0, 1]], 1],                  // PGL₂(ℤ)
        [[T, W], 2],                                 // PSL₂(ℤ)
        [[T, [1, 0, 2, 1]], 6],                      // Γ₀(2), index 3 in PSL₂(ℤ)
        [[[1, 2, 0, 1], [1, 0, 2, 1]], 12],          // Γ(2), index 6
    ];
    for (const [g, index] of cases) assert.deepEqual(discreteLattice(rec(g)), { kind: 'arith', index, kernelIndex: 1 });
});

test('S = ∅: conjugates, and a group that inverts an edge', () => {
    // PSL₂(ℤ) conjugated by diag(5, 1)
    assert.deepEqual(discreteLattice(rec([['1', '5', '0', '1'], ['0', '-5', '1/5', '0']])), { kind: 'arith', index: 2, kernelIndex: 1 });
    // Γ₀(2) with its Fricke involution: Γ₀(2) is the kernel, of index 2
    assert.deepEqual(discreteLattice(rec([T, [1, 0, 2, 1], [0, -1, 2, 0]])), { kind: 'arith', index: 6, kernelIndex: 2 });
});

test('S = ∅: infinite index', () => {
    assert.equal(discreteLattice(rec([[1, 3, 0, 1], [1, 0, 3, 1]])).kind, 'infinite');
});

test('S ≠ ∅: infinite index, and a non-arithmetic lattice only with verified finite area', () => {
    const g = [[0, 1, -1, -1], [1, -1, 0, -2]];
    assert.equal(discreteLattice(rec(g, ['2'], { finiteArea: true, headline: 'Discrete in PGL₂(ℝ) — Fuchsian, finite area' })).lattice, true);
    assert.equal(discreteLattice(rec(g, ['2'], { finiteArea: false, headline: 'Discrete in PGL₂(ℝ) — Fuchsian, infinite area' })).lattice, false);
    assert.equal(discreteLattice(rec(g, ['2'], { finiteArea: true })).lattice, false);
});

test('no answer without a dense, discrete Γ over ℚ', () => {
    const r = rec([T, W]);
    assert.equal(discreteLattice({ ...r, verdict: 'sarith' }), null);
    assert.equal(discreteLattice({ ...r, degree: 2 }), null);
    assert.equal(discreteLattice({ ...r, closure: { kind: 'finite' } }), null);
});

test('the index filters read the label', () => {
    const r = { verdict: 'discrete', lattice: { kind: 'arith', index: 6, kernelIndex: 2 } };
    assert.equal(indexValue(r, null), null);
    assert.equal(indexValue(r, null, 'intersection'), 6);
    assert.equal(indexValue({ ...r, lattice: { kind: 'arith', index: 6, kernelIndex: 1 } }, null), 6);
    assert.equal(indexValue({ verdict: 'discrete', lattice: { kind: 'infinite' } }, null), null);
});
