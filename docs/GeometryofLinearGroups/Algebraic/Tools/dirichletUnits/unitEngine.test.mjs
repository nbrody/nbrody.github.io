import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const NR = require('../numberRings/ringEngine.js');
const E = require('./unitEngine.js');

function approx(actual, expected, tol = 1e-6, label = '') {
    const err = Math.abs(actual - expected);
    assert.ok(err <= tol, `${label}: expected ${expected} ± ${tol}, got ${actual} (err ${err})`);
}

function checkRegulatorIdentity(res, label = '') {
    if (res.S.length === 0) {
        approx(res.RKS, res.RK, 1e-9, `${label} RKS == RK`);
        return;
    }
    const logProd = res.S.reduce((acc, pr) => acc * Math.log(Number(pr.norm)), 1);
    const expected = res.RK * Number(res.hS) * logProd;
    approx(res.RKS, expected, Math.max(1e-7, expected * 1e-9), `${label} R_{K,S} identity`);
    approx(res.directRKS, expected, Math.max(1e-6, expected * 1e-7), `${label} direct R_{K,S} minor`);
}

test('Q and Q_S^x', () => {
    const q0 = E.analyze('x', []);
    assert.equal(q0.torsion.w, 2);
    assert.equal(q0.rank, 0);
    assert.equal(q0.rankS, 0);
    assert.equal(q0.classNumber, '1');
    checkRegulatorIdentity(q0, 'Q');

    const qS = E.analyze('x', ['2', '3', '5']);
    assert.equal(qS.torsion.w, 2);
    assert.equal(qS.rankS, 3);
    assert.equal(qS.sunits.length, 3);
    checkRegulatorIdentity(qS, 'Q(2,3,5)');

    const d1 = E.decomposeElement('x', ['2', '3', '5'], '-36/25');
    assert.equal(d1.isSUnit, true);
    assert.equal(d1.verified, true);
    assert.equal(d1.k, 1);
    assert.deepEqual(d1.n, [2, 2, -2]);

    const d2 = E.decomposeElement('x', ['2', '3', '5'], '14/3');
    assert.equal(d2.isSUnit, false);
    assert.equal(d2.offending.length, 1);
    assert.equal(d2.offending[0].p, '7');
});

test('Imaginary quadratic fields: Q(i), Q(sqrt(-3)), Q(sqrt(-5)), Q(sqrt(-23))', () => {
    // Q(i)
    const qi = E.analyze('x^2 + 1', []);
    assert.equal(qi.torsion.w, 4);
    assert.equal(qi.rank, 0);
    assert.equal(qi.classNumber, '1');
    assert.equal(qi.verification.unitsCertified, true);

    // Split prime 5 in Q(i): pick one prime above 5
    const p5 = E.primesForField('x^2 + 1', '5');
    assert.equal(p5.fibres[0].primes.length, 2);
    const qi5 = E.analyze('x^2 + 1', [p5.fibres[0].primes[0].key]);
    assert.equal(qi5.rankS, 1);
    assert.equal(qi5.hS, '1');
    checkRegulatorIdentity(qi5, 'Q(i) at 1 prime above 5');
    const dec = E.decomposeElement('x^2 + 1', [p5.fibres[0].primes[0].key], p5.fibres[0].primes[0].tex.includes('2') ? 'a*(2+a)^2' : 'a*(2-a)^2');
    // Regardless of which prime above 5 was chosen, check the generator itself decomposes to n=[1] and -1*eta^3 decomposes cleanly
    const genExpr = qi5.sunits[0].tex.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)');
    const dGen = E.decomposeElement('x^2 + 1', [p5.fibres[0].primes[0].key], `-(${genExpr})^3`);
    assert.equal(dGen.isSUnit, true);
    assert.equal(dGen.verified, true);
    assert.equal(dGen.k, 2); // -1 = zeta_4^2
    assert.deepEqual(dGen.n, [3]);

    // Q(sqrt(-3))
    const q3 = E.analyze('x^2 + 3', []);
    assert.equal(q3.torsion.w, 6);
    assert.equal(q3.classNumber, '1');

    // Q(sqrt(-5)): h_K = 2, p_2 has order 2!
    const qm5primes = E.primesForField('x^2 + 5', '2, 3');
    assert.equal(qm5primes.fibres[0].primes.length, 1); // 2 ramifies
    assert.equal(qm5primes.fibres[1].primes.length, 2); // 3 splits
    const p2Key = qm5primes.fibres[0].primes[0].key;
    const p3Key = qm5primes.fibres[1].primes[0].key;

    const qm5_single = E.analyze('x^2 + 5', [p2Key]);
    assert.equal(qm5_single.classNumber, '2');
    assert.equal(qm5_single.hS, '2');
    assert.equal(qm5_single.hKS, '1');
    assert.deepEqual(qm5_single.valuationMatrix, [[2]]); // p_2^2 = (2)
    checkRegulatorIdentity(qm5_single, 'Q(sqrt(-5)) S={p_2}');

    const qm5_both = E.analyze('x^2 + 5', [p2Key, p3Key]);
    assert.equal(qm5_both.classNumber, '2');
    assert.equal(qm5_both.hS, '2');
    assert.equal(qm5_both.hKS, '1');
    checkRegulatorIdentity(qm5_both, 'Q(sqrt(-5)) S={p_2, p_3}');
    // 1 + sqrt(-5) has valuation 1 at p_2 and 1 at one of the primes above 3
    const d1m5 = E.decomposeElement('x^2 + 5', [p2Key, p3Key], '1 + a');
    const d1m5b = E.decomposeElement('x^2 + 5', [p2Key, p3Key], '1 - a');
    assert.ok(d1m5.isSUnit || d1m5b.isSUnit, 'Either 1+sqrt(-5) or 1-sqrt(-5) must be an S-unit for {p_2, p_3}');

    // Q(sqrt(-23)): h_K = 3
    const qm23p = E.primesForField('x^2 + 23', '2');
    assert.equal(qm23p.fibres[0].primes.length, 2);
    const qm23 = E.analyze('x^2 + 23', [qm23p.fibres[0].primes[0].key]);
    assert.equal(qm23.classNumber, '3');
    assert.deepEqual(qm23.clInvariants, ['3']);
    assert.equal(qm23.hS, '3');
    assert.equal(qm23.hKS, '1');
    checkRegulatorIdentity(qm23, 'Q(sqrt(-23)) S={p_2}');
});

test('Real quadratic fields including large CF Q(sqrt(94)) and Cl != 1 Q(sqrt(10))', () => {
    const q2 = E.analyze('x^2 - 2', []);
    assert.equal(q2.torsion.w, 2);
    assert.equal(q2.rank, 1);
    assert.equal(q2.classNumber, '1');
    assert.equal(q2.verification.unitsCertified, true);
    approx(q2.RK, Math.log(1 + Math.SQRT2), 1e-10, 'Q(sqrt(2)) RK');

    const q5 = E.analyze('x^2 - 5', []);
    approx(q5.RK, Math.log((1 + Math.sqrt(5)) / 2), 1e-10, 'Q(sqrt(5)) RK');

    const q94 = E.analyze('x^2 - 94', []);
    assert.equal(q94.verification.unitsCertified, true);
    approx(q94.RK, Math.log(2143295 + 221064 * Math.sqrt(94)), 1e-8, 'Q(sqrt(94)) RK');
    const dec94 = E.decomposeElement('x^2 - 94', [], '-(2143295 + 221064*a)^2');
    assert.equal(dec94.isSUnit, true);
    assert.equal(dec94.verified, true);
    assert.equal(dec94.k, 1);
    assert.deepEqual(dec94.m, [2]);

    // Q(sqrt(10)): h_K = 2, norm(3 + sqrt(10)) = -1, p_2 is non-principal of order 2
    const q10p = E.primesForField('x^2 - 10', '2');
    const q10 = E.analyze('x^2 - 10', [q10p.fibres[0].primes[0].key]);
    assert.equal(q10.classNumber, '2');
    assert.equal(q10.hS, '2');
    approx(q10.RK, Math.log(3 + Math.sqrt(10)), 1e-10, 'Q(sqrt(10)) RK');
    checkRegulatorIdentity(q10, 'Q(sqrt(10)) S={p_2}');

    // Q(sqrt(2)) with S = {p_2, p_7} (2 ramified, 7 split -> pick one above 7)
    const q2p = E.primesForField('x^2 - 2', '2, 7');
    const s27 = [q2p.fibres[0].primes[0].key, q2p.fibres[1].primes[0].key];
    const q2_27 = E.analyze('x^2 - 2', s27);
    assert.equal(q2_27.rankS, 3);
    checkRegulatorIdentity(q2_27, 'Q(sqrt(2)) S={p_2, p_7}');
});

test('Cubic fields: Q(cbrt(2)), totally real Q(cos(2pi/7)), Dedekind cubic', () => {
    // Q(cbrt(2)): signature (1,1), r=1, h=1, eps = 1 + a + a^2 = 1/(a - 1), R = log(1 + cbrt(2) + cbrt(4)) = 1.347377346...
    const c2 = E.analyze('x^3 - 2', []);
    assert.equal(c2.field.r1, 1);
    assert.equal(c2.field.r2, 1);
    assert.equal(c2.rank, 1);
    assert.equal(c2.classNumber, '1');
    assert.equal(c2.verification.unitsCertified, true);
    const cbrt2 = Math.cbrt(2);
    approx(c2.RK, Math.log(1 + cbrt2 + cbrt2 * cbrt2), 1e-8, 'Q(cbrt(2)) RK');

    // Q(cos(2pi/7)): x^3 + x^2 - 2x - 1, disc = 49, signature (3,0), r=2, h=1, R ~ 0.5254546
    const c7 = E.analyze('x^3 + x^2 - 2*x - 1', []);
    assert.equal(c7.field.r1, 3);
    assert.equal(c7.rank, 2);
    assert.equal(c7.classNumber, '1');
    assert.equal(c7.verification.unitsCertified, true);
    approx(c7.RK, 0.5254546, 1e-5, 'Q(cos(2pi/7)) RK');
    const decC7 = E.decomposeElement('x^3 + x^2 - 2*x - 1', [], '-a*(a+1)^2');
    assert.equal(decC7.isSUnit, true);
    assert.equal(decC7.verified, true);

    // Dedekind's cubic x^3 + x^2 - 2x + 8: disc_K = -503, O_K != Z[a], signature (1,1), r=1
    const ded = E.analyze('x^3 + x^2 - 2*x + 8', []);
    assert.equal(ded.field.disc, '-503');
    assert.equal(ded.rank, 1);
    assert.equal(ded.classNumber, '1');
    assert.equal(ded.verification.unitsCertified, true);
});

test('Quartics & Sextics: Q(zeta_5), Q(zeta_8), Q(zeta_12), Q(sqrt(2),sqrt(3)), Q(zeta_7)', () => {
    // Q(zeta_5): x^4+x^3+x^2+x+1, w=10, r=1, R = 2*log((1+sqrt(5))/2) ~ 0.96242365
    const z5 = E.analyze('x^4 + x^3 + x^2 + x + 1', []);
    assert.equal(z5.torsion.w, 10);
    assert.equal(z5.rank, 1);
    assert.equal(z5.classNumber, '1');
    assert.equal(z5.verification.unitsCertified, true);
    approx(z5.RK, 2 * Math.log((1 + Math.sqrt(5)) / 2), 1e-7, 'Q(zeta_5) RK');

    // Q(zeta_8): x^4 + 1, w=8, r=1, R = 2*log(1+sqrt(2)) ~ 1.76274717
    const z8 = E.analyze('x^4 + 1', []);
    assert.equal(z8.torsion.w, 8);
    assert.equal(z8.rank, 1);
    assert.equal(z8.classNumber, '1');
    assert.equal(z8.verification.unitsCertified, true);
    approx(z8.RK, 2 * Math.log(1 + Math.SQRT2), 1e-7, 'Q(zeta_8) RK');

    // Q(zeta_12): x^4 - x^2 + 1, w=12, r=1, Hasse unit index Q=2 (since 12 has 2 prime factors),
    // fundamental unit u = (1+sqrt(3))/(1+i) satisfies u^2 = -i*(2+sqrt(3)), so R_K = log(2+sqrt(3)) ~ 1.31695790
    const z12 = E.analyze('x^4 - x^2 + 1', []);
    assert.equal(z12.torsion.w, 12);
    assert.equal(z12.rank, 1);
    assert.equal(z12.classNumber, '1');
    assert.equal(z12.verification.unitsCertified, true);
    approx(z12.RK, Math.log(2 + Math.sqrt(3)), 1e-7, 'Q(zeta_12) RK');

    // Q(sqrt(2), sqrt(3)): x^4 - 10x^2 + 1 (a = sqrt(2)+sqrt(3)), r=3, disc=2304, h=1
    // Both 2+sqrt(3) = ((sqrt(2)+sqrt(6))/2)^2 and 5+2*sqrt(6) = (sqrt(2)+sqrt(3))^2 are squares in O_K^*!
    // Hence Kuroda unit index Q_K = 4, and R_K = (4/4)*R_1*R_2*R_3 = log(1+sqrt(2))*log(2+sqrt(3))*log(5+2*sqrt(6)) ~ 2.66089858!
    const bq = E.analyze('x^4 - 10*x^2 + 1', []);
    assert.equal(bq.field.r1, 4);
    assert.equal(bq.rank, 3);
    assert.equal(bq.classNumber, '1');
    assert.equal(bq.verification.unitsCertified, true);
    const rExactBq = Math.log(1 + Math.SQRT2) * Math.log(2 + Math.sqrt(3)) * Math.log(5 + 2 * Math.sqrt(6));
    approx(bq.RK, rExactBq, 1e-5, 'Q(sqrt(2),sqrt(3)) RK');

    // Decompose a nontrivial unit in Q(sqrt(2), sqrt(3)) and an S-unit
    const bqp = E.primesForField('x^4 - 10*x^2 + 1', '2, 3');
    const bqS = E.analyze('x^4 - 10*x^2 + 1', [bqp.fibres[0].primes[0].key, bqp.fibres[1].primes[0].key]);
    checkRegulatorIdentity(bqS, 'Q(sqrt(2),sqrt(3)) S={p_2,p_3}');
    const decBq = E.decomposeElement('x^4 - 10*x^2 + 1', [bqp.fibres[0].primes[0].key, bqp.fibres[1].primes[0].key], '-(a)');
    assert.equal(decBq.isSUnit, true);
    assert.equal(decBq.verified, true);

    // Q(zeta_7): x^6+x^5+x^4+x^3+x^2+x+1, w=14, r=2, h=1, R = 4 * R_{Q(cos 2pi/7)} ~ 2.1018187
    const z7 = E.analyze('x^6 + x^5 + x^4 + x^3 + x^2 + x + 1', []);
    assert.equal(z7.torsion.w, 14);
    assert.equal(z7.rank, 2);
    assert.equal(z7.classNumber, '1');
    assert.equal(z7.verification.unitsCertified, true);
    approx(z7.RK, 4 * 0.5254546, 1e-4, 'Q(zeta_7) RK');
});

test('decompose presets are parser input, including units whose TeX uses a^{n} and \\frac', () => {
    // Q(sqrt(2), sqrt(3)): the first fundamental unit is (5 - 9a - a^2 + a^3)/4.
    // The page button submits -(expr)^2. TeX for that element is not parser input.
    const bq = E.analyze('x^4 - 10*x^2 + 1', []);
    const expr = bq.units[0].expr;
    assert.equal(expr.includes('\\'), false);
    assert.equal(expr.includes('{'), false);
    const squared = E.decomposeElement('x^4 - 10*x^2 + 1', [], `-(${expr})^2`);
    assert.equal(squared.isSUnit, true);
    assert.equal(squared.verified, true);
    assert.equal(squared.k, 1);
    assert.deepEqual(squared.m, [2, 0, 0]);

    const z8 = E.analyze('x^4 + 1', []);
    const z8sq = E.decomposeElement('x^4 + 1', [], `-(${z8.units[0].expr})^2`);
    assert.equal(z8sq.isSUnit, true);
    assert.equal(z8sq.verified, true);
    assert.ok(z8sq.m.some((e) => Math.abs(e) === 2));

    const bqp = E.primesForField('x^4 - 10*x^2 + 1', '2, 3');
    const S = [bqp.fibres[0].primes[0].key, bqp.fibres[1].primes[0].key];
    const bqS = E.analyze('x^4 - 10*x^2 + 1', S);
    const eta = E.decomposeElement('x^4 - 10*x^2 + 1', S, bqS.sunits[0].expr);
    assert.equal(eta.isSUnit, true);
    assert.equal(eta.verified, true);
    assert.equal(eta.n.filter((e) => e !== 0).length, 1);

    // A leftover decompose box must not blank a finished unit group.
    const poisoned = E.analyze('x^4 - 10*x^2 + 1', [], { elem: '\\frac{5 - 9a - a^{2} + a^{3}}{4}' });
    assert.equal(poisoned.ok, true);
    assert.equal(poisoned.classNumber, '1');
    assert.equal(poisoned.units.length, 3);
    assert.equal(poisoned.decomposition.ok, false);
    assert.match(poisoned.decomposition.error, /unexpected character/);
});
