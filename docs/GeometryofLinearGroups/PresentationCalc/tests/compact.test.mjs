import test from 'node:test';
import assert from 'node:assert/strict';
import { ONE, J, inv, mul, pow, projEq, isScalar } from '../js/mat2.js';
import { integralPresentation } from '../js/integralPresentation.js';
import { arithmeticPresentation, indexedPSL } from '../js/indexedArithmetic.js';
import { indexedRules } from '../js/indexedRules.js';
import { integralGAP } from '../js/compactView.js';
import { S, foldPGL2Z } from '../js/stallings.js';

const U = (n) => [1n, n, 0n, 1n],
    V = (n) => [1n, 0n, n, 1n];
const X = (n) => [n, 1n, 0n, n];
const at = (m, i) => (i === 0 ? ONE : i > 0 ? m[i - 1] : inv(m[-i - 1]));
const product = (m, w) => w.reduce((a, i) => mul(a, at(m, i)), ONE);
function circuit(m, nodes) {
    const r = [];
    for (const x of nodes.slice(1)) {
        r.push(x.letter ? m[x.letter - 1] : x.args ? product(r, x.args) : pow(at(r, x.base), BigInt(x.exp)));
    }
    return (i) => at(r, i);
}
function verify(mats, legacy = false) {
    const { presentation: p, normalForm } = integralPresentation(mats);
    const old = circuit(mats, p.inputNodes);
    for (const rel of p.relators) assert(isScalar(old(rel)));
    const basis = p.basis.map(old),
        word = circuit(basis, p.freeNodes);
    const reps = p.states.map((w) => product(mats, w));
    for (const { q, i, r, word: j } of p.transitions) assert(projEq(mul(reps[q], mats[i]), mul(word(j), reps[r])));
    const H = legacy && foldPGL2Z(mats);
    if (H) {
        const s = H.stats();
        assert.equal(p.index, s.finiteIndex ? s.vertices * (H.h0 ? 1 : 2) : null);
    }
    for (const g of [S, J, U(1n), V(1n), ...mats, ...basis]) {
        const n = normalForm(g);
        if (H) assert.equal(!!n, H.isMember(g));
        if (mats.includes(g) || basis.includes(g)) assert(n);
        if (n) assert(projEq(g, mul(circuit(basis, n.nodes)(n.word), reps[n.q])));
    }
    return p;
}
test('integral groups, torsion, orientation, redundant generators and free rank', () => {
    for (const [mats, rank, order, index] of [
        [[ONE], 0, 1, null],
        [[S], 0, 2, null],
        [[S, J], 0, 4, null],
        [[U(1n), V(1n)], 2, 6, 2],
        [[S, U(1n), J], 2, 12, 1],
        [[U(1n), J], 1, 4, null],
        [[U(2n), V(2n)], 2, 1, 12],
        [[U(3n), V(3n)], 7, 6, null],
    ]) {
        const p = verify(mats, true);
        assert.deepEqual([p.rank, p.order, p.index], [rank, order, index]);
        if (mats[0][1] === 3n) assert(p.free && p.count === 0);
    }
    assert.throws(() => integralPresentation([X(3n)]));
});
test('a gcd of 400-digit translations, conjugate cusps and nonmembers', () => {
    const n = 10n ** 400n;
    const p = verify([U(n), U(n + 2n), V(2n)]);
    assert.equal(p.index, 12);
    assert(p.stats.edges < 100 && integralGAP(p).length < 200000);
    const h = V(1n);
    const g = (t) => mul(mul(h, U(t)), inv(h));
    const H = integralPresentation([g(n), g(n + 6n)]);
    assert(H.normalForm(g(2n)));
    assert.equal(H.normalForm(g(1n)), null);
    assert.equal(H.normalForm(X(2n)), null);
    verify([g(n), g(n + 6n), g(-2n)]);
});
test('folding agrees with ordinary expanded graphs on seeded examples', () => {
    let seed = 1234;
    const r = (n) => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 6) % n;
    for (let i = 0; i < 60; i++) {
        const ms = Array.from({ length: 1 + r(4) }, () =>
            Array.from({ length: 1 + r(5) }, () => [U(BigInt(r(85) - 42)), J, S, V(BigInt(r(70) - 35))][r(4)]).reduce(mul, ONE),
        );
        verify(ms, true);
    }
});
function checkRules(mats, G) {
    const { relator, ...data } = G;
    const saved = indexedRules(JSON.parse(JSON.stringify(data, (_, v) => (typeof v === 'bigint' ? String(v) : v))));
    assert.equal(saved.count, G.count);
    for (let j = 0n; j < G.count; j++) {
        if (j === 1000n && G.count > 2000n) j = G.count - 100n;
        const w = G.relator(j);
        assert.deepEqual(saved.relator(j), w);
        assert(isScalar(w.reduce((m, [i, n]) => mul(m, pow(mats[i - 1], n)), ONE)));
    }
    assert.throws(() => relator(-1n));
    assert.throws(() => relator(G.count));
}
test('several inverted primes, prime powers, reciprocal signs and conjugates', () => {
    const a = [7n, 1n, -2n, 3n];
    for (const n of [2n, 4n, 7n, 12n, 18n, 60n, 210n, 2310n])
        for (const sign of [1n, -1n]) {
            const ms = [X(n), V(sign)].map((m) => mul(mul(a, m), inv(a)));
            const G = arithmeticPresentation(ms);
            assert.equal(G.N, n);
            assert.equal(G.orientation, sign);
            checkRules(ms, G);
        }
    assert.equal(arithmeticPresentation([U(1n), U(2n)]), null);
    assert.equal(arithmeticPresentation([X(5n), V(2n)]), null);
    assert.equal(arithmeticPresentation([X(5n), V(1n), [3n, 0n, 0n, 1n]]), null);
    assert.throws(() => indexedPSL(15n, [3n]));
});
test('independent, dependent and negative determinant classes', () => {
    const ms = [J, X(60n), V(1n), ...[6n, 10n, 15n, 5n, 30n, 4n].map((d) => mul(V(2n), [d, 0n, 0n, 1n]))];
    const G = arithmeticPresentation(ms);
    assert.equal(G.index, 1n);
    assert.deepEqual(G.pair, [2, 3]);
    checkRules(ms, G);
});
test('direct access to billion-scale slots, no residue table', () => {
    const p = 1000000007n,
        ms = [X(p), V(1n)];
    const G = arithmeticPresentation(ms);
    assert.equal(G.count, 1000000011n);
    checkRules(ms, G);
    assert(G.relator(199999999n).length < 300);
});
