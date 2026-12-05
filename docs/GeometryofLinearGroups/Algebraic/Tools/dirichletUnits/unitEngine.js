/**
 * unitEngine.js — Exact Dirichlet (S-)Unit Calculator for number fields.
 *
 * Given K = Q[x]/(f) and a finite set S of prime ideals of O_K, computes:
 *   - Torsion subgroup mu(K) = <zeta_w> (exact Fincke-Pohst enumeration on L^2 Minkowski lattice)
 *   - Fundamental units eps_1, ..., eps_r of O_K^x (exact continued fraction for real quadratic;
 *     Buchmann factor-base relation collection + MLLL + Pohst-Zassenhaus q-th root saturation for general K)
 *   - Fundamental S-units eta_1, ..., eta_s of O_{K,S}^x (S-last augmented HNF + exact valuation certification)
 *   - Class group Cl(K) via Smith Normal Form, subgroup order h_S, S-class number h_{K,S}
 *   - Regulators R_K and R_{K,S}, plus analytic Euler-product cross-check of Res_{s=1} zeta_K(s)
 *   - Exact element membership test and decomposition in O_{K,S}^x
 *
 * Depends on ../numberRings/ringEngine.js (NumberRingEngine).
 */
(function (root) {
'use strict';

const isNode = typeof module !== 'undefined' && module.exports;
const NR = isNode ? require('../numberRings/ringEngine.js') : root.NumberRingEngine;
if (!NR) throw new Error('unitEngine.js requires NumberRingEngine (ringEngine.js)');
const X = NR._internal;
const {
    Rat, R0, R1, factorInt, primeDivisors, isProbablePrime,
    primesAbove, valuationInt, valuationSV, toSV,
    hnf, hnfIndex, hnfContains, hnfEq, idealMul,
    identityHNF, unitVec, ratVecMat, ratInverse, ratSolveRows,
    evalAst, fieldDomain, elemTex, polyTex, numTex, ratTex,
    leftKernelModP, twoElement, toA,
    bgcd, blcm, bmod, modInv, modPow, vpInt, floorDiv, pw, babs, makeRng,
} = X;

function egcd(a, b) {
    let r0 = a, r1 = b, s0 = 1n, s1 = 0n, t0 = 0n, t1 = 1n;
    while (r1 !== 0n) {
        const q = r0 / r1;
        [r0, r1] = [r1, r0 - q * r1];
        [s0, s1] = [s1, s0 - q * s1];
        [t0, t1] = [t1, t0 - q * t1];
    }
    return r0 < 0n ? [-r0, -s0, -t0] : [r0, s0, t0];
}

// ───────────────────────────── small BigInt helpers ─────────────────────────────

function isqrt(n) {
    if (n < 2n) return n;
    let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
    for (;;) {
        const y = (x + n / x) >> 1n;
        if (y >= x) return x;
        x = y;
    }
}

function bigIntToDoubleScaled(n, shiftBits) {
    if (n === 0n) return 0;
    const neg = n < 0n;
    const a = neg ? -n : n;
    const s = shiftBits > 0 ? Number(a >> BigInt(shiftBits)) : Number(a);
    return neg ? -s : s;
}

function svMaxBitLen(sv) {
    let m = sv.den.toString(2).length;
    for (const c of sv.v) {
        if (c !== 0n) {
            const b = babs(c).toString(2).length;
            if (b > m) m = b;
        }
    }
    return m;
}

function vecKey(v) {
    return v.map((x) => x.toString()).join(',');
}

function canonSignCoords(v) {
    for (let i = 0; i < v.length; i++) {
        if (v[i] !== 0n) return v[i] < 0n ? v.map((x) => -x) : v.slice();
    }
    return v.slice();
}

function eqCoords(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
}

function powO(O, x, e) {
    let k = BigInt(e);
    if (k < 0n) throw new Error('internal: negative exponent in powO');
    let r = O.one.slice();
    let b = x.slice();
    while (k > 0n) {
        if (k & 1n) r = O.mul(r, b);
        b = O.mul(b, b);
        k >>= 1n;
    }
    return r;
}

function traceO(O, x) {
    const n = O.n;
    let tr = 0n;
    for (let i = 0; i < n; i++) {
        tr += O.mul(x, unitVec(n, i))[i];
    }
    return tr;
}

// ───────────────────────────── floating-point & 256-bit complex embeddings ─────────────────────────────

function cAdd(a, b) { return { re: a.re + b.re, im: a.im + b.im }; }
function cSub(a, b) { return { re: a.re - b.re, im: a.im - b.im }; }
function cMul(a, b) { return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }; }
function cDiv(a, b) {
    const d = b.re * b.re + b.im * b.im;
    return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
}
function cAbs(a) { return Math.hypot(a.re, a.im); }

function polyEvalC(c, z) {
    let re = 0, im = 0;
    for (let k = c.length - 1; k >= 0; k--) {
        const nr = re * z.re - im * z.im + c[k];
        const ni = re * z.im + im * z.re;
        re = nr;
        im = ni;
    }
    return { re, im };
}

function polyEvalDerivC(c, z) {
    let vr = 0, vi = 0, dr = 0, di = 0;
    for (let k = c.length - 1; k >= 0; k--) {
        const ndr = dr * z.re - di * z.im + vr;
        const ndi = dr * z.im + di * z.re + vi;
        dr = ndr;
        di = ndi;
        const nvr = vr * z.re - vi * z.im + c[k];
        const nvi = vr * z.im + vi * z.re;
        vr = nvr;
        vi = nvi;
    }
    return { v: { re: vr, im: vi }, d: { re: dr, im: di } };
}

function polyRootsMonic(g) {
    const n = g.length - 1;
    if (n === 1) return [{ re: -Number(g[0]), im: 0 }];
    const c = g.map(Number);
    let R = 1;
    for (let k = 0; k < n; k++) {
        const mag = Math.abs(c[k]);
        if (mag > 0) {
            const b = 2 * Math.pow(mag, 1 / (n - k));
            if (b > R) R = b;
        }
    }
    let z = Array.from({ length: n }, (_, k) => {
        const ang = (2 * Math.PI * k) / n + 0.3719;
        return { re: R * 0.65 * Math.cos(ang), im: R * 0.65 * Math.sin(ang) };
    });
    for (let it = 0; it < 2000; it++) {
        let moved = 0;
        const next = new Array(n);
        for (let k = 0; k < n; k++) {
            const zk = z[k];
            let den = { re: 1, im: 0 };
            for (let j = 0; j < n; j++) {
                if (j !== k) den = cMul(den, cSub(zk, z[j]));
            }
            const step = cAbs(den) > 0 ? cDiv(polyEvalC(c, zk), den) : { re: 0, im: 0 };
            moved = Math.max(moved, cAbs(step));
            next[k] = cSub(zk, step);
        }
        z = next;
        if (moved < 1e-14 * R) break;
    }
    // Newton-Raphson polish
    for (let k = 0; k < n; k++) {
        let zk = z[k];
        for (let it = 0; it < 30; it++) {
            const { v, d } = polyEvalDerivC(c, zk);
            const ad = cAbs(d);
            if (ad === 0) break;
            const step = cDiv(v, d);
            zk = cSub(zk, step);
            if (cAbs(step) <= 1e-15 * Math.max(1, cAbs(zk))) break;
        }
        z[k] = zk;
    }
    return z;
}

function classifyPlaces(g, r1) {
    const n = g.length - 1;
    const roots = polyRootsMonic(g);
    const c = g.map(Number);
    const indexed = roots.map((z, idx) => ({ z, idx, aim: Math.abs(z.im) }));
    indexed.sort((a, b) => a.aim - b.aim);
    const real = [];
    for (let i = 0; i < r1; i++) {
        let x = indexed[i].z.re;
        for (let it = 0; it < 25; it++) {
            let v = 0, d = 0;
            for (let k = n; k >= 0; k--) {
                d = d * x + v;
                v = v * x + c[k];
            }
            if (d === 0) break;
            const step = v / d;
            x -= step;
            if (Math.abs(step) <= 1e-15 * Math.max(1, Math.abs(x))) break;
        }
        real.push({ real: true, nv: 1, z: { re: x, im: 0 } });
    }
    real.sort((a, b) => a.z.re - b.z.re);

    const rem = indexed.slice(r1).map((o) => o.z);
    // Pair conjugates and keep im > 0
    const used = new Array(rem.length).fill(false);
    const cpx = [];
    rem.sort((a, b) => b.im - a.im);
    for (let i = 0; i < rem.length; i++) {
        if (used[i]) continue;
        used[i] = true;
        const zi = rem[i];
        let bestJ = -1, bestDist = Infinity;
        for (let j = i + 1; j < rem.length; j++) {
            if (used[j]) continue;
            const d = Math.hypot(zi.re - rem[j].re, zi.im + rem[j].im);
            if (d < bestDist) { bestDist = d; bestJ = j; }
        }
        if (bestJ >= 0) used[bestJ] = true;
        const pos = zi.im >= 0 ? zi : { re: zi.re, im: -zi.im };
        cpx.push({ real: false, nv: 2, z: pos });
    }
    cpx.sort((a, b) => (a.z.re - b.z.re) || (a.z.im - b.z.im));
    return real.concat(cpx);
}

// 256-bit fixed-point complex Newton polisher + evaluator for cancellation fallback
const FP_BITS = 256;
const FP_SCALE = 1n << BigInt(FP_BITS);

function doubleToFp(x) {
    if (!Number.isFinite(x) || x === 0) return 0n;
    const neg = x < 0;
    let m = neg ? -x : x;
    let e = 0;
    while (m >= 2) { m *= 0.5; e++; }
    while (m < 1) { m *= 2; e--; }
    // m is in [1, 2)
    const int53 = BigInt(Math.round(m * (2 ** 52)));
    const shift = FP_BITS - 52 + e;
    const val = shift >= 0 ? (int53 << BigInt(shift)) : (int53 >> BigInt(-shift));
    return neg ? -val : val;
}

function fpMulC(a, b) {
    return {
        re: ((a.re * b.re - a.im * b.im) >> BigInt(FP_BITS)),
        im: ((a.re * b.im + a.im * b.re) >> BigInt(FP_BITS)),
    };
}
function fpDivC(a, b) {
    const den = (b.re * b.re + b.im * b.im) >> BigInt(FP_BITS);
    if (den === 0n) return { re: 0n, im: 0n };
    return {
        re: (((a.re * b.re + a.im * b.im)) / den),
        im: (((a.im * b.re - a.re * b.im)) / den),
    };
}

function fpPolishRoot(g, z0) {
    const n = g.length - 1;
    let z = { re: doubleToFp(z0.re), im: doubleToFp(z0.im) };
    const gScaled = g.map((c) => c << BigInt(FP_BITS));
    for (let it = 0; it < 6; it++) {
        let vr = 0n, vi = 0n, dr = 0n, di = 0n;
        for (let k = n; k >= 0; k--) {
            const ndr = ((dr * z.re - di * z.im) >> BigInt(FP_BITS)) + vr;
            const ndi = ((dr * z.im + di * z.re) >> BigInt(FP_BITS)) + vi;
            dr = ndr; di = ndi;
            const nvr = ((vr * z.re - vi * z.im) >> BigInt(FP_BITS)) + gScaled[k];
            const nvi = ((vr * z.im + vi * z.re) >> BigInt(FP_BITS));
            vr = nvr; vi = nvi;
        }
        const step = fpDivC({ re: vr, im: vi }, { re: dr, im: di });
        z = { re: z.re - step.re, im: z.im - step.im };
    }
    return z;
}

function fpLogAbs(cInt, zFp) {
    // Evaluate sum cInt[k] * z^k in 256-bit fixed point
    let re = 0n, im = 0n;
    for (let k = cInt.length - 1; k >= 0; k--) {
        const nr = ((re * zFp.re - im * zFp.im) >> BigInt(FP_BITS)) + (cInt[k] << BigInt(FP_BITS));
        const ni = ((re * zFp.im + im * zFp.re) >> BigInt(FP_BITS));
        re = nr; im = ni;
    }
    const norm2 = re * re + im * im; // scaled by 2^(2*FP_BITS)
    if (norm2 === 0n) return -Infinity;
    const bitLen = norm2.toString(2).length;
    const targetShift = bitLen - 52;
    const top = targetShift >= 0 ? Number(norm2 >> BigInt(targetShift)) : Number(norm2) * Math.pow(2, -targetShift);
    const logNorm2 = Math.log(top) + (targetShift - 2 * FP_BITS) * Math.LN2;
    return 0.5 * logNorm2;
}

function buildEmbedder(sub, r1) {
    const g = sub.g;
    const n = g.length - 1;
    const pls = classifyPlaces(g, r1);
    const O = sub.O;
    const fpRootsCache = new Map();
    const getFpRoot = (idx) => {
        if (!fpRootsCache.has(idx)) fpRootsCache.set(idx, fpPolishRoot(g, pls[idx].z));
        return fpRootsCache.get(idx);
    };

    // Precompute Minkowski L^2 embedding matrix for O's Z-basis (n x n)
    const omegaInTheta = Array.from({ length: n }, (_, i) => O.fromCoords(unitVec(n, i).map((x) => new Rat(x))));
    const evalComplexTheta = (vRat, z) => {
        let re = 0, im = 0;
        for (let k = n - 1; k >= 0; k--) {
            const x = Number(vRat[k].n) / Number(vRat[k].d);
            const nr = re * z.re - im * z.im + x;
            const ni = re * z.im + im * z.re;
            re = nr; im = ni;
        }
        return { re, im };
    };
    const omegaEmbeds = omegaInTheta.map((w) => pls.map((pl) => evalComplexTheta(w, pl.z)));

    // Precompute inverse of unweighted Minkowski basis matrix M_Phi (row i = Phi_1(omega_i))
    const minkBasis = omegaEmbeds.map((row) => {
        const vec = [];
        for (let j = 0; j < pls.length; j++) {
            if (pls[j].real) vec.push(row[j].re);
            else {
                vec.push(Math.SQRT2 * row[j].re);
                vec.push(Math.SQRT2 * row[j].im);
            }
        }
        return vec;
    });
    const minkBasisInv = realMatInverse(minkBasis);

    /** Weighted Minkowski vectors of O's Z-basis (each row length n). */
    function minkowskiBasisRows(weights) {
        return omegaEmbeds.map((row) => {
            const vec = [];
            for (let j = 0; j < pls.length; j++) {
                const w = weights[j];
                if (pls[j].real) vec.push(w * row[j].re);
                else {
                    vec.push(Math.SQRT2 * w * row[j].re);
                    vec.push(Math.SQRT2 * w * row[j].im);
                }
            }
            return vec;
        });
    }

    /** Convert weighted Minkowski vector Phi_w(x) back to O-coords (floating point). */
    function minkowskiToOCoords(vec) {
        const out = new Array(n).fill(0);
        for (let j = 0; j < n; j++) {
            let s = 0;
            for (let i = 0; i < n; i++) s += vec[i] * minkBasisInv[i][j];
            out[j] = s;
        }
        return out;
    }

    /** Cancellation-safe Log_infty(u) for u in K (or O-coords).
     * Returns float[] of length r1 + r2: n_v * log|sigma_v(u)|. */
    function embedLogThetaSV(sv, knownNormAbs = null) {
        const shift = Math.max(0, svMaxBitLen(sv) - 480);
        const vTheta = toSV(O.fromCoords(sv.v.map((x) => new Rat(x))));
        const totalDen = sv.den * vTheta.den;
        const denDouble = bigIntToDoubleScaled(totalDen, shift);
        const logDen = shift * Math.LN2 + Math.log(denDouble);
        const cShift = Math.max(0, svMaxBitLen(vTheta) - 480);
        const cDbl = vTheta.v.map((x) => bigIntToDoubleScaled(x, cShift));

        const out = new Array(pls.length);
        const cancelled = [];
        for (let j = 0; j < pls.length; j++) {
            const pl = pls[j];
            const z = pl.z;
            const zAbs = cAbs(z);
            let absSum = 0, zp = 1;
            for (let k = 0; k < cDbl.length; k++) {
                absSum += Math.abs(cDbl[k]) * zp;
                zp *= zAbs;
            }
            const val = polyEvalC(cDbl, z);
            const av = cAbs(val);
            if (absSum > 0 && av <= 1e-7 * absSum) {
                cancelled.push(j);
            } else {
                const logVal = av === 0 ? -Infinity : Math.log(av) + cShift * Math.LN2 - logDen;
                out[j] = pl.nv * logVal;
            }
        }
        if (cancelled.length === 1 && knownNormAbs !== null && knownNormAbs > 0n) {
            const j0 = cancelled[0];
            const nShift = Math.max(0, knownNormAbs.toString(2).length - 480);
            const logN = Math.log(bigIntToDoubleScaled(knownNormAbs, nShift)) + nShift * Math.LN2;
            let rest = 0;
            for (let j = 0; j < pls.length; j++) if (j !== j0) rest += out[j];
            out[j0] = logN - rest;
        } else if (cancelled.length >= 1) {
            const totalLogDen = Math.log(bigIntToDoubleScaled(totalDen, Math.max(0, totalDen.toString(2).length - 480)))
                + Math.max(0, totalDen.toString(2).length - 480) * Math.LN2;
            for (const j of cancelled) {
                const zFp = getFpRoot(j);
                out[j] = pls[j].nv * (fpLogAbs(vTheta.v, zFp) - totalLogDen);
            }
        }
        return out;
    }

    function embedLogO(oCoords, knownNormAbs = null) {
        return embedLogThetaSV({ v: oCoords, den: 1n }, knownNormAbs);
    }

    function embedLogK(kCoords, knownNormAbs = null) {
        const toL = ratSolveRows(sub.P, kCoords);
        const sv = toSV(O.toCoords(toL));
        return embedLogThetaSV(sv, knownNormAbs);
    }

    function embedKValues(kCoords) {
        const toL = ratSolveRows(sub.P, kCoords);
        return pls.map((pl) => evalComplexTheta(toL, pl.z));
    }

    function embedOValues(oCoords) {
        const vTheta = O.fromCoords(oCoords.map((x) => new Rat(x)));
        return pls.map((pl) => evalComplexTheta(vTheta, pl.z));
    }

    return {
        pls,
        minkBasis,
        minkBasisInv,
        minkowskiBasisRows,
        minkowskiToOCoords,
        embedLogO,
        embedLogK,
        embedLogThetaSV,
        embedKValues,
        embedOValues,
    };
}

// ───────────────────────────── floating-point linear algebra & LLL ─────────────────────────────

function realMatInverse(M) {
    const n = M.length;
    const A = M.map((r, i) => r.concat(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))));
    for (let c = 0; c < n; c++) {
        let piv = c;
        for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
        [A[c], A[piv]] = [A[piv], A[c]];
        const d = A[c][c];
        if (Math.abs(d) < 1e-18) throw new Error('internal: singular real matrix');
        for (let j = 0; j < 2 * n; j++) A[c][j] /= d;
        for (let i = 0; i < n; i++) {
            if (i === c || A[i][c] === 0) continue;
            const f = A[i][c];
            for (let j = 0; j < 2 * n; j++) A[i][j] -= f * A[c][j];
        }
    }
    return A.map((r) => r.slice(n));
}

function realDet(M) {
    const n = M.length;
    if (n === 0) return 1;
    const A = M.map((r) => r.slice());
    let det = 1;
    for (let c = 0; c < n; c++) {
        let piv = c;
        for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
        if (Math.abs(A[piv][c]) < 1e-14) return 0;
        if (piv !== c) { [A[c], A[piv]] = [A[piv], A[c]]; det = -det; }
        det *= A[c][c];
        for (let i = c + 1; i < n; i++) {
            const f = A[i][c] / A[c][c];
            if (f !== 0) for (let j = c; j < n; j++) A[i][j] -= f * A[c][j];
        }
    }
    return det;
}

/** Max |det| over r x r submatrices / Gram determinant sqrt(det(L L^T)) */
function regulatorFromLogs(logRows) {
    const r = logRows.length;
    if (r === 0) return 1;
    const d = logRows[0].length;
    // Note: rows sum to 0 (with weight 1, since n_v is already absorbed into each coordinate).
    // Deleting ANY single column gives an r x r matrix whose |det| is the regulator R!
    let best = 0;
    for (let drop = 0; drop < d; drop++) {
        const sq = logRows.map((row) => row.filter((_, j) => j !== drop));
        if (sq[0].length === r) {
            const det = Math.abs(realDet(sq));
            if (det > best) best = det;
        }
    }
    return best;
}

function dotR(a, b) {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
}

/** LLL-reduce exact BigInt rows `basis` (in O-coords) using float vectors `vecs` (via linear map Phi). */
function lllExactBasis(basisRows, phiOfBasisRows, delta = 0.99) {
    const k = basisRows.length;
    if (k <= 1) return { basis: basisRows.map((r) => r.slice()), vecs: phiOfBasisRows.map((r) => r.slice()) };
    const b = basisRows.map((r) => r.slice());
    const v = phiOfBasisRows.map((r) => r.slice());
    const dim = v[0].length;
    const gs = () => {
        const bs = new Array(k);
        const B = new Array(k);
        const mu = Array.from({ length: k }, () => new Array(k).fill(0));
        for (let i = 0; i < k; i++) {
            const w = v[i].slice();
            for (let j = 0; j < i; j++) {
                if (B[j] > 1e-18) {
                    mu[i][j] = dotR(v[i], bs[j]) / B[j];
                    const mij = mu[i][j];
                    for (let t = 0; t < dim; t++) w[t] -= mij * bs[j][t];
                }
            }
            bs[i] = w;
            B[i] = dotR(w, w);
        }
        return { B, mu };
    };
    let { B, mu } = gs();
    let i = 1, guard = 0;
    while (i < k && guard++ < 4000) {
        for (let j = i - 1; j >= 0; j--) {
            const q = Math.round(mu[i][j]);
            if (q !== 0) {
                const qb = BigInt(q);
                for (let t = 0; t < b[i].length; t++) b[i][t] -= qb * b[j][t];
                for (let t = 0; t < dim; t++) v[i][t] -= q * v[j][t];
                ({ B, mu } = gs());
            }
        }
        if (B[i] >= (delta - mu[i][i - 1] * mu[i][i - 1]) * B[i - 1]) {
            i++;
        } else {
            [b[i], b[i - 1]] = [b[i - 1], b[i]];
            [v[i], v[i - 1]] = [v[i - 1], v[i]];
            ({ B, mu } = gs());
            i = Math.max(i - 1, 1);
        }
    }
    return { basis: b, vecs: v };
}

/** LLL-reduce exact BigInt lattice rows in Z^N under standard Euclidean norm. */
function lllBigIntRows(rows, delta = 0.9) {
    const k = rows.length;
    if (k <= 1) return rows.map((r) => r.slice());
    const b = rows.map((r) => r.slice());
    const N = b[0].length;
    const toF = (r) => {
        let maxBits = 0;
        for (const x of r) if (x !== 0n) maxBits = Math.max(maxBits, babs(x).toString(2).length);
        const shift = Math.max(0, maxBits - 450);
        return r.map((x) => bigIntToDoubleScaled(x, shift));
    };
    let f = b.map(toF);
    const gs = () => {
        const bs = new Array(k), B = new Array(k), mu = Array.from({ length: k }, () => new Array(k).fill(0));
        for (let i = 0; i < k; i++) {
            const w = f[i].slice();
            for (let j = 0; j < i; j++) {
                if (B[j] > 1e-30) {
                    mu[i][j] = dotR(f[i], bs[j]) / B[j];
                    const mij = mu[i][j];
                    for (let t = 0; t < N; t++) w[t] -= mij * bs[j][t];
                }
            }
            bs[i] = w; B[i] = dotR(w, w);
        }
        return { B, mu };
    };
    let { B, mu } = gs();
    let i = 1, guard = 0;
    while (i < k && guard++ < 4000) {
        for (let j = i - 1; j >= 0; j--) {
            const q = Math.round(mu[i][j]);
            if (q !== 0) {
                const qb = BigInt(q);
                for (let t = 0; t < N; t++) b[i][t] -= qb * b[j][t];
                f[i] = toF(b[i]);
                ({ B, mu } = gs());
            }
        }
        if (B[i] >= (delta - mu[i][i - 1] * mu[i][i - 1]) * B[i - 1]) i++;
        else {
            [b[i], b[i - 1]] = [b[i - 1], b[i]];
            [f[i], f[i - 1]] = [f[i - 1], f[i]];
            ({ B, mu } = gs());
            i = Math.max(i - 1, 1);
        }
    }
    return b;
}

/** Babai nearest-plane reduction of BigInt vector w against Euclidean LLL-reduced BigInt basis Z. */
function babaiReduceBigInt(w, Z) {
    if (!Z.length) return w.slice();
    const res = w.slice();
    const k = Z.length, N = res.length;
    const zF = Z.map((r) => r.map(Number));
    const bs = new Array(k), B = new Array(k);
    for (let i = 0; i < k; i++) {
        const u = zF[i].slice();
        for (let j = 0; j < i; j++) {
            if (B[j] > 1e-30) {
                const m = dotR(zF[i], bs[j]) / B[j];
                for (let t = 0; t < N; t++) u[t] -= m * bs[j][t];
            }
        }
        bs[i] = u; B[i] = dotR(u, u);
    }
    for (let pass = 0; pass < 3; pass++) {
        for (let i = k - 1; i >= 0; i--) {
            if (B[i] < 1e-30) continue;
            const rF = res.map(Number);
            const q = Math.round(dotR(rF, bs[i]) / B[i]);
            if (q !== 0) {
                const qb = BigInt(q);
                for (let t = 0; t < N; t++) res[t] -= qb * Z[i][t];
            }
        }
    }
    return res;
}

/**
 * Pohst MLLL on linearly dependent log vectors `logList` paired with exact BigInt exponent vectors `expList`.
 * Separates vectors with ||log||_2 < zeroEps into `zeroExps` and returns LLL-reduced independent `logs` + `exps`.
 */
function mlllReduce(logList, expList, zeroEps = 1e-4) {
    const dim = logList.length ? logList[0].length : 0;
    const N = expList.length ? expList[0].length : 0;
    let logs = [];
    let exps = [];
    const zeroExps = [];

    for (let i = 0; i < logList.length; i++) {
        if (Math.hypot(...logList[i]) < zeroEps) {
            if (expList[i].some((x) => x !== 0n)) zeroExps.push(expList[i].slice());
        } else {
            logs.push(logList[i].slice());
            exps.push(expList[i].slice());
        }
    }
    if (logs.length <= 1) return { logs, exps, zeroExps };

    const gs = () => {
        const m = logs.length;
        const bs = new Array(m), B = new Array(m);
        const mu = Array.from({ length: m }, () => new Array(m).fill(0));
        for (let i = 0; i < m; i++) {
            const w = logs[i].slice();
            for (let j = 0; j < i; j++) {
                if (B[j] > 1e-14) {
                    mu[i][j] = dotR(logs[i], bs[j]) / B[j];
                    const mij = mu[i][j];
                    for (let t = 0; t < dim; t++) w[t] -= mij * bs[j][t];
                }
            }
            bs[i] = w;
            B[i] = dotR(w, w);
        }
        return { B, mu };
    };

    let i = 1, guard = 0, floatBroke = false;
    let { B, mu } = gs();
    while (i < logs.length && guard++ < 8000 && !floatBroke) {
        for (let j = i - 1; j >= 0; j--) {
            const q = Math.round(mu[i][j]);
            // Kernel coefficients wider than 2^53 make the float Gram matrix NaN.
            // Stop reducing; callers still have the exact exponent vectors.
            if (!Number.isFinite(q)) {
                floatBroke = true;
                break;
            }
            if (q !== 0) {
                const qb = BigInt(q);
                for (let t = 0; t < dim; t++) logs[i][t] -= q * logs[j][t];
                for (let t = 0; t < N; t++) exps[i][t] -= qb * exps[j][t];
                ({ B, mu } = gs());
            }
        }
        if (floatBroke) break;
        if (Math.hypot(...logs[i]) < zeroEps) {
            if (exps[i].some((x) => x !== 0n)) zeroExps.push(exps[i]);
            logs.splice(i, 1);
            exps.splice(i, 1);
            ({ B, mu } = gs());
            i = Math.min(Math.max(i, 1), logs.length);
            continue;
        }
        if (B[i] >= (0.9 - mu[i][i - 1] * mu[i][i - 1]) * B[i - 1]) {
            i++;
        } else {
            [logs[i], logs[i - 1]] = [logs[i - 1], logs[i]];
            [exps[i], exps[i - 1]] = [exps[i - 1], exps[i]];
            ({ B, mu } = gs());
            i = Math.max(i - 1, 1);
        }
    }
    return { logs, exps, zeroExps };
}

// ───────────────────────────── Torsion subgroup mu(K) ─────────────────────────────

function computeTorsion(sub, emb) {
    const O = sub.O, n = O.n;
    if (emb.pls.some((p) => p.real)) {
        const neg1 = O.one.map((x) => -x);
        return {
            w: 2,
            genO: neg1,
            powersO: [O.one.slice(), neg1],
            powersK: [toA(sub, O.one), toA(sub, neg1)],
            allO: [O.one.slice(), neg1],
        };
    }

    // Totally complex: L^2 Minkowski lattice enumeration with exact ||Phi_1(x)||^2 <= n + 0.05
    const basisId = Array.from({ length: n }, (_, i) => unitVec(n, i));
    const phi0 = emb.minkowskiBasisRows(new Array(emb.pls.length).fill(1));
    const { basis: redO, vecs: redPhi } = lllExactBasis(basisId, phi0, 0.99);

    // Cholesky factorization of Gram matrix G = R^T R
    const G = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => dotR(redPhi[i], redPhi[j])));
    const R = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) {
        let s = G[i][i];
        for (let k = 0; k < i; k++) s -= R[k][i] * R[k][i];
        R[i][i] = Math.sqrt(Math.max(s, 1e-12));
        for (let j = i + 1; j < n; j++) {
            let s2 = G[i][j];
            for (let k = 0; k < i; k++) s2 -= R[k][i] * R[k][j];
            R[i][j] = s2 / R[i][i];
        }
    }

    const bound = n + 0.05;
    const x = new Array(n).fill(0);
    const rootsOfUnity = [];
    const seen = new Set();

    function enumLevel(i, partialSum) {
        if (i < 0) {
            if (x.every((c) => c === 0)) return;
            const cand = new Array(n).fill(0n);
            for (let r = 0; r < n; r++) {
                if (x[r] === 0) continue;
                const xr = BigInt(x[r]);
                for (let c = 0; c < n; c++) cand[c] += xr * redO[r][c];
            }
            const key = vecKey(cand);
            if (seen.has(key)) return;
            seen.add(key);
            if (babs(O.norm(cand)) !== 1n) return;
            // Find exact multiplicative order (phi(w) <= n <= 24 => w <= 90)
            let cur = cand.slice(), ord = 0;
            for (let m = 1; m <= 100; m++) {
                if (eqCoords(cur, O.one)) { ord = m; break; }
                cur = O.mul(cur, cand);
            }
            if (ord > 0) rootsOfUnity.push({ o: cand, ord });
            return;
        }
        let u = 0;
        for (let j = i + 1; j < n; j++) u += (R[i][j] / R[i][i]) * x[j];
        const d = Math.sqrt(Math.max(0, bound - partialSum)) / R[i][i];
        const lo = Math.ceil(-u - d - 1e-9);
        const hi = Math.floor(-u + d + 1e-9);
        for (let xi = lo; xi <= hi; xi++) {
            x[i] = xi;
            const term = R[i][i] * (xi + u);
            const nextSum = partialSum + term * term;
            if (nextSum <= bound + 1e-7) enumLevel(i - 1, nextSum);
        }
    }
    enumLevel(n - 1, 0);

    let w = 1;
    for (const r of rootsOfUnity) if (r.ord > w) w = r.ord;
    const primitives = rootsOfUnity.filter((r) => r.ord === w);
    let genO = O.one.slice();
    if (w > 1 && primitives.length) {
        // Choose primitive w-th root with angle closest to 2*pi/w at first place, tie-broken by simple coords
        const targetAng = (2 * Math.PI) / w;
        let bestScore = Infinity;
        for (const r of primitives) {
            const z = emb.embedOValues(r.o)[0];
            let ang = Math.atan2(z.im, z.re);
            if (ang < 0) ang += 2 * Math.PI;
            const angDiff = Math.abs(ang - targetAng);
            const normCoords = r.o.reduce((s, c) => s + Number(babs(c)), 0);
            const score = (angDiff < 1e-4 ? 0 : 100 + angDiff) + normCoords * 0.01;
            if (score < bestScore) { bestScore = score; genO = r.o; }
        }
    }
    const powersO = [];
    const powersK = [];
    let cur = O.one.slice();
    for (let k = 0; k < w; k++) {
        powersO.push(cur);
        powersK.push(toA(sub, cur));
        cur = O.mul(cur, genO);
    }
    return { w, genO, powersO, powersK, allO: powersO };
}

// ───────────────────────────── Real Quadratic Exact Continued Fraction ─────────────────────────────

function realQuadFundamentalUnit(sub, emb) {
    const O = sub.O;
    const D = sub.disc; // D > 0
    // Basis of O_K is {O.one, v} with v = [0n, 1n] (or whichever unitVec is independent)
    const v = unitVec(2, 1);
    const t = traceO(O, v);
    const c = O.norm(v);
    // (2v - t)^2 = t^2 - 4c = D
    let sqrtD = [2n * v[0] - t * O.one[0], 2n * v[1] - t * O.one[1]];
    // Make sigma_1(sqrtD) > 0 (pls[1] is the larger real root)
    const vals = emb.embedOValues(sqrtD);
    if (vals[1].re < 0) sqrtD = sqrtD.map((x) => -x);

    const P0 = D & 1n;
    const s = isqrt(D);
    let P = P0, Q = 2n;
    let pm2 = 0n, pm1 = 1n, qm2 = 1n, qm1 = 0n;
    for (let step = 0; step < 80000; step++) {
        const a = (P + s) / Q;
        const p = a * pm1 + pm2;
        const q = a * qm1 + qm2;
        const Pnext = a * Q - P;
        const Qnext = (D - Pnext * Pnext) / Q;
        pm2 = pm1; pm1 = p;
        qm2 = qm1; qm1 = q;
        P = Pnext; Q = Qnext;
        if (Q === 2n) {
            // eps = p - q * bar(omega) = ((2p - P0*q)*O.one + q*sqrtD) / 2 > 1
            const num0 = (2n * p - P0 * q) * O.one[0] + q * sqrtD[0];
            const num1 = (2n * p - P0 * q) * O.one[1] + q * sqrtD[1];
            const epsO = [num0 / 2n, num1 / 2n];
            if (babs(O.norm(epsO)) !== 1n) throw new Error('internal: quadratic CF norm != +-1');
            return epsO;
        }
    }
    throw new Error('continued fraction did not terminate within 80000 steps');
}

// ───────────────────────────── Augmented HNF & Smith Normal Form ─────────────────────────────

/**
 * Compute row HNF of M (N x m) with unimodular tracking matrix T (N x N) such that T * M = [H; 0].
 * Returns { H, TH, TK } where TH has m rows (H = TH * M) and TK has (N - m) rows (TK * M = 0).
 */
function augmentedHNF(M) {
    const N = M.length;
    const m = N ? M[0].length : 0;
    const piv = new Array(m).fill(null);
    const kernel = [];

    for (let i = 0; i < N; i++) {
        let row = M[i].slice();
        let coeff = new Array(N).fill(0n);
        coeff[i] = 1n;
        let absorbed = false;
        for (let c = 0; c < m; c++) {
            if (row[c] === 0n) continue;
            const h = piv[c];
            if (!h) {
                if (row[c] < 0n) {
                    for (let j = c; j < m; j++) row[j] = -row[j];
                    for (let j = 0; j < N; j++) coeff[j] = -coeff[j];
                }
                piv[c] = { row, coeff };
                absorbed = true;
                break;
            }
            const a = h.row[c], b = row[c];
            if (b % a === 0n) {
                const q = b / a;
                for (let j = c; j < m; j++) row[j] -= q * h.row[j];
                for (let j = 0; j < N; j++) coeff[j] -= q * h.coeff[j];
                continue;
            }
            const [g, x, y] = egcd(a, b);
            const A = a / g, B = b / g;
            const nhRow = new Array(m).fill(0n);
            const nvRow = new Array(m).fill(0n);
            for (let j = c; j < m; j++) {
                nhRow[j] = x * h.row[j] + y * row[j];
                nvRow[j] = A * row[j] - B * h.row[j];
            }
            const nhCoeff = new Array(N).fill(0n);
            const nvCoeff = new Array(N).fill(0n);
            for (let j = 0; j < N; j++) {
                nhCoeff[j] = x * h.coeff[j] + y * coeff[j];
                nvCoeff[j] = A * coeff[j] - B * h.coeff[j];
            }
            piv[c] = { row: nhRow, coeff: nhCoeff };
            row = nvRow;
            coeff = nvCoeff;
        }
        if (!absorbed) kernel.push(coeff);
    }

    const H = [], TH = [], cols = [];
    for (let c = 0; c < m; c++) {
        if (piv[c]) {
            H.push(piv[c].row);
            TH.push(piv[c].coeff);
            cols.push(c);
        }
    }
    for (let i = 0; i < H.length; i++) {
        const r = H[i], rc = TH[i];
        for (let k = i + 1; k < H.length; k++) {
            const c = cols[k];
            const q = floorDiv(r[c], H[k][c]);
            if (q !== 0n) {
                for (let j = c; j < m; j++) r[j] -= q * H[k][j];
                for (let j = 0; j < N; j++) rc[j] -= q * TH[k][j];
            }
        }
    }
    return { H, TH, TK: kernel, rank: H.length };
}

/** Exact Smith Normal Form diagonal of a full-rank m x m integer matrix. Returns invariant factors > 1 (dividing each next). */
function smithInvariantFactors(H) {
    const m = H.length;
    if (m === 0) return [];
    const A = H.map((r) => r.slice());
    // Strip columns/rows where pivot is already 1 and row/col has only that 1?
    // First reduce trivial 1s cleanly to shrink matrix dimension!
    const diag = [];
    let k = 0;
    while (k < m) {
        // Find minimum nonzero |A[i][j]| for i,j >= k
        let minVal = null, pi = -1, pj = -1;
        for (let i = k; i < m; i++) {
            for (let j = k; j < m; j++) {
                const av = babs(A[i][j]);
                if (av > 0n && (minVal === null || av < minVal)) {
                    minVal = av; pi = i; pj = j;
                    if (av === 1n) break;
                }
            }
            if (minVal === 1n) break;
        }
        if (pi < 0) break;
        if (pi !== k) [A[k], A[pi]] = [A[pi], A[k]];
        if (pj !== k) for (let i = 0; i < m; i++) [A[i][k], A[i][pj]] = [A[i][pj], A[i][k]];
        if (A[k][k] < 0n) for (let j = k; j < m; j++) A[k][j] = -A[k][j];

        // Eliminate row k and col k
        let changed = false;
        for (let i = k + 1; i < m; i++) {
            if (A[i][k] === 0n) continue;
            changed = true;
            if (A[i][k] % A[k][k] === 0n) {
                const q = A[i][k] / A[k][k];
                for (let j = k; j < m; j++) A[i][j] -= q * A[k][j];
            } else {
                const [g, x, y] = egcd(A[k][k], A[i][k]);
                const ak = A[k][k] / g, ai = A[i][k] / g;
                for (let j = k; j < m; j++) {
                    const rk = x * A[k][j] + y * A[i][j];
                    const ri = ak * A[i][j] - ai * A[k][j];
                    A[k][j] = rk; A[i][j] = ri;
                }
            }
        }
        for (let j = k + 1; j < m; j++) {
            if (A[k][j] === 0n) continue;
            changed = true;
            if (A[k][j] % A[k][k] === 0n) {
                const q = A[k][j] / A[k][k];
                for (let i = k; i < m; i++) A[i][j] -= q * A[i][k];
            } else {
                const [g, x, y] = egcd(A[k][k], A[k][j]);
                const ak = A[k][k] / g, aj = A[k][j] / g;
                for (let i = k; i < m; i++) {
                    const ck = x * A[i][k] + y * A[i][j];
                    const cj = ak * A[i][j] - aj * A[i][k];
                    A[i][k] = ck; A[i][j] = cj;
                }
            }
        }
        if (changed) continue;
        // Check if A[k][k] divides every A[i][j] for i,j > k
        let badI = -1, badJ = -1;
        const d = A[k][k];
        outer: for (let i = k + 1; i < m; i++) {
            for (let j = k + 1; j < m; j++) {
                if (A[i][j] % d !== 0n) { badI = i; badJ = j; break outer; }
            }
        }
        if (badI >= 0) {
            for (let j = k; j < m; j++) A[k][j] += A[badI][j];
            continue;
        }
        diag.push(d);
        k++;
    }
    return diag.filter((d) => d > 1n);
}

// ───────────────────────────── Fast 32-bit F_p DDF for Euler product ─────────────────────────────

function fpDDF32(f, p) {
    // f is monic int[] mod p (low -> high)
    const mod = (x) => { const r = x % p; return r < 0 ? r + p : r; };
    const trim = (a) => { let k = a.length; while (k > 0 && a[k - 1] === 0) k--; return k === a.length ? a : a.slice(0, k); };
    const mul = (a, b) => {
        if (!a.length || !b.length) return [];
        const r = new Array(a.length + b.length - 1).fill(0);
        for (let i = 0; i < a.length; i++) {
            if (!a[i]) continue;
            for (let j = 0; j < b.length; j++) r[i + j] = (r[i + j] + a[i] * b[j]) % p;
        }
        return trim(r);
    };
    const invMod = (a) => {
        let r0 = mod(a), r1 = p, s0 = 1, s1 = 0;
        while (r1) {
            const q = (r0 / r1) | 0;
            [r0, r1] = [r1, r0 - q * r1];
            [s0, s1] = [s1, s0 - q * s1];
        }
        return mod(s0);
    };
    const rem = (a, m) => {
        const dm = m.length - 1, iv = invMod(m[dm]);
        const r = a.slice();
        while (r.length - 1 >= dm) {
            const k = r.length - 1 - dm;
            const c = (r[r.length - 1] * iv) % p;
            for (let i = 0; i <= dm; i++) r[i + k] = mod(r[i + k] - c * m[i]);
            while (r.length && r[r.length - 1] === 0) r.pop();
        }
        return r;
    };
    const gcd = (a, b) => {
        while (b.length) [a, b] = [b, rem(a, b)];
        if (!a.length) return a;
        const iv = invMod(a[a.length - 1]);
        return a.map((x) => (x * iv) % p);
    };
    const sub = (a, b) => {
        const r = [];
        for (let i = 0; i < Math.max(a.length, b.length); i++) r.push(mod((a[i] || 0) - (b[i] || 0)));
        return trim(r);
    };
    const powMod = (base, e, m) => {
        let r = [1], b = rem(base, m);
        while (e > 0) {
            if (e & 1) r = rem(mul(r, b), m);
            b = rem(mul(b, b), m);
            e >>= 1;
        }
        return r;
    };

    const res = [];
    const Xpoly = [0, 1];
    let cur = trim(f.map(mod));
    let h = Xpoly, d = 0;
    while (cur.length - 1 >= 2 * (d + 1)) {
        d++;
        h = powMod(h, p, cur);
        const g = gcd(cur, sub(h, Xpoly));
        if (g.length > 1) {
            const degG = g.length - 1;
            res.push([d, degG / d]);
            cur = (() => {
                // exact div
                const dg = g.length - 1, iv = invMod(g[dg]);
                const r = cur.slice(), q = new Array(cur.length - dg).fill(0);
                while (r.length - 1 >= dg) {
                    const k = r.length - 1 - dg, c = (r[r.length - 1] * iv) % p;
                    q[k] = c;
                    for (let i = 0; i <= dg; i++) r[i + k] = mod(r[i + k] - c * g[i]);
                    while (r.length && r[r.length - 1] === 0) r.pop();
                }
                return trim(q);
            })();
            h = rem(h, cur);
        }
    }
    if (cur.length > 1) res.push([cur.length - 1, 1]);
    return res;
}

const EULER_PRIMES = (() => {
    const lim = 12000, sieve = new Uint8Array(lim + 1), ps = [];
    for (let i = 2; i <= lim; i++) {
        if (!sieve[i]) {
            ps.push(i);
            for (let j = i * i; j <= lim; j += i) sieve[j] = 1;
        }
    }
    return ps;
})();

function estimateAnalyticProduct(sub, r1, r2, w, primesOver) {
    const discG = sub.nf.disc;
    const g = sub.g;
    let resZeta = 1;
    for (const p of EULER_PRIMES) {
        const pb = BigInt(p);
        let localInv = 1;
        if (discG % pb === 0n) {
            const prs = primesOver(pb);
            for (const pr of prs) localInv *= (1 - Math.pow(p, -pr.f));
        } else {
            const gMod = g.map((c) => Number(bmod(c, pb)));
            for (const [fdeg, count] of fpDDF32(gMod, p)) {
                localInv *= Math.pow(1 - Math.pow(p, -fdeg), count);
            }
        }
        resZeta *= (1 - 1 / p) / localInv;
    }
    const sqrtDisc = Math.sqrt(Math.abs(Number(sub.disc)));
    const denom = Math.pow(2, r1) * Math.pow(2 * Math.PI, r2);
    const hREst = (w * sqrtDisc * resZeta) / denom;
    return { resZeta, hREst };
}

// ───────────────────────────── q-th root saturation & extraction ─────────────────────────────

function evalUnitK(K, atomsK, expVec) {
    let acc = K.one();
    for (let i = 0; i < expVec.length; i++) {
        const e = expVec[i];
        if (e > 0n) acc = K.mul(acc, K.pow(atomsK[i], e));
        else if (e < 0n) acc = K.mul(acc, K.pow(atomsK[i], e));
    }
    return acc;
}

function findDegreeOnePrimes(sub, q, count, avoidProd) {
    const g = sub.g, n = g.length - 1;
    const discG = sub.nf.disc;
    const out = [];
    for (let k = 1n; out.length < count && k < 50000n; k++) {
        const ell = q * k + 1n;
        if (ell < 3n || discG % ell === 0n || avoidProd % ell === 0n) continue;
        if (!isProbablePrime(ell)) continue;
        // Find roots of sub.g mod ell by checking DDF or factoring deg-1 part
        const gMod = X.fpNorm(g, ell);
        // x^ell - x mod gMod via fpPowMod? We have X.fpRoots for split polynomials, so compute gcd(gMod, x^ell - x)
        const xPow = fpPowModLocal([0n, 1n], ell, gMod, ell);
        const linProd = fpGcdLocal(gMod, fpSubLocal(xPow, [0n, 1n], ell), ell);
        if (linProd.length <= 1) continue;
        const roots = X.fpRoots(linProd, ell, makeRng(Number(ell % 100003n) + 17));
        for (const r of roots) {
            out.push({ ell, r });
            if (out.length >= count) break;
        }
    }
    return out;
}

function fpSubLocal(a, b, p) {
    const r = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) r.push(bmod((a[i] || 0n) - (b[i] || 0n), p));
    let k = r.length; while (k > 0 && r[k - 1] === 0n) k--;
    return r.slice(0, k);
}
function fpMulLocal(a, b, p) {
    if (!a.length || !b.length) return [];
    const r = new Array(a.length + b.length - 1).fill(0n);
    for (let i = 0; i < a.length; i++) if (a[i]) for (let j = 0; j < b.length; j++) r[i + j] += a[i] * b[j];
    const out = r.map((x) => bmod(x, p));
    let k = out.length; while (k > 0 && out[k - 1] === 0n) k--;
    return out.slice(0, k);
}
function fpDivmodLocal(a, b, p) {
    const db = b.length - 1, inv = modInv(b[db], p);
    let r = a.slice();
    const q = new Array(Math.max(0, r.length - db)).fill(0n);
    while (r.length && r.length - 1 >= db) {
        const k = r.length - 1 - db, c = r[r.length - 1] * inv % p;
        q[k] = c;
        for (let i = 0; i <= db; i++) r[i + k] = bmod(r[i + k] - c * b[i], p);
        while (r.length && r[r.length - 1] === 0n) r.pop();
    }
    return [q, r];
}
function fpGcdLocal(a, b, p) {
    while (b.length) [a, b] = [b, fpDivmodLocal(a, b, p)[1]];
    if (!a.length) return a;
    const inv = modInv(a[a.length - 1], p);
    return a.map((x) => x * inv % p);
}
function fpPowModLocal(base, e, m, p) {
    let r = fpDivmodLocal([1n], m, p)[1], b = fpDivmodLocal(base, m, p)[1];
    while (e > 0n) {
        if (e & 1n) r = fpDivmodLocal(fpMulLocal(r, b, p), m, p)[1];
        b = fpDivmodLocal(fpMulLocal(b, b, p), m, p)[1];
        e >>= 1n;
    }
    return r;
}

function evalAtDegOnePrime(O, uO, ell, rootTheta) {
    const vTheta = O.fromCoords(uO.map((x) => new Rat(x)));
    let num = 0n, den = 1n;
    for (const c of vTheta) den = blcm(den, c.d);
    let pwr = 1n;
    for (let k = 0; k < vTheta.length; k++) {
        const ck = vTheta[k].n * (den / vTheta[k].d);
        num = bmod(num + ck * pwr, ell);
        pwr = pwr * rootTheta % ell;
    }
    return num * modInv(bmod(den, ell), ell) % ell;
}

function tryExtractQthRoot(sub, emb, vO, q) {
    const O = sub.O, n = O.n;
    const pls = emb.pls;
    const vVals = emb.embedOValues(vO);

    // Quick sign obstruction for q = 2
    if (q === 2n) {
        for (let j = 0; j < pls.length; j++) {
            if (pls[j].real && vVals[j].re < 0) return null;
        }
    }

    // Count phase ambiguity
    const qNum = Number(q);
    let branches = 1;
    if (q === 2n) {
        branches = Math.pow(2, Math.max(0, pls.length - 1));
    } else {
        let r2 = 0;
        for (const pl of pls) if (!pl.real) r2++;
        branches = Math.pow(qNum, r2);
    }

    // Method A: Minkowski rounding when branches <= 4096
    if (branches <= 4096) {
        const baseRoots = pls.map((pl, j) => {
            const z = vVals[j];
            if (pl.real) {
                const sgn = z.re < 0 ? -1 : 1;
                return { re: sgn * Math.pow(Math.abs(z.re), 1 / qNum), im: 0 };
            }
            const r = Math.pow(Math.hypot(z.re, z.im), 1 / qNum);
            const ang = Math.atan2(z.im, z.re) / qNum;
            return { re: r * Math.cos(ang), im: r * Math.sin(ang) };
        });

        const phases = Array.from({ length: qNum }, (_, k) => ({
            re: Math.cos((2 * Math.PI * k) / qNum),
            im: Math.sin((2 * Math.PI * k) / qNum),
        }));

        const choiceCounts = pls.map((pl) => {
            if (q === 2n) return 2;
            return pl.real ? 1 : qNum;
        });
        // Fix place 0 when q === 2 (since -u is also a square root)
        if (q === 2n) choiceCounts[0] = 1;

        const choices = new Array(pls.length).fill(0);
        for (;;) {
            const vec = [];
            for (let j = 0; j < pls.length; j++) {
                const ph = phases[choices[j]];
                const y = cMul(baseRoots[j], ph);
                if (pls[j].real) vec.push(y.re);
                else {
                    vec.push(Math.SQRT2 * y.re);
                    vec.push(Math.SQRT2 * y.im);
                }
            }
            const approxO = emb.minkowskiToOCoords(vec);
            let close = true;
            const candO = new Array(n);
            for (let i = 0; i < n; i++) {
                const r = Math.round(approxO[i]);
                if (Math.abs(approxO[i] - r) > 0.08) { close = false; break; }
                candO[i] = BigInt(r);
            }
            if (close && eqCoords(powO(O, candO, q), vO)) return candO;

            let pos = pls.length - 1;
            while (pos >= 0) {
                choices[pos]++;
                if (choices[pos] < choiceCounts[pos]) break;
                choices[pos] = 0;
                pos--;
            }
            if (pos < 0) break;
        }
        return null;
    }

    // Method B: p-adic Hensel lift for odd prime q when complex branch count is large
    if (q > 2n) {
        const invNorm = emb.minkBasisInv.reduce((mx, row) => Math.max(mx, row.reduce((s, x) => s + Math.abs(x), 0)), 0);
        const maxRoot = vVals.reduce((mx, z) => Math.max(mx, Math.pow(Math.hypot(z.re, z.im), 1 / qNum)), 0);
        const coordBound = BigInt(Math.ceil(invNorm * Math.SQRT2 * maxRoot + 10));
        const discG = sub.nf.disc;

        for (const sp of [3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97]) {
            const p = BigInt(sp);
            if (p === q || discG % p === 0n) continue;
            const gMod = sub.g.map((c) => Number(bmod(c, p)));
            const ddf = fpDDF32(gMod, sp);
            let coprime = true;
            let ord = 1n;
            for (const [fdeg] of ddf) {
                const pf = pw(p, fdeg) - 1n;
                if (pf % q === 0n) { coprime = false; break; }
                ord = blcm(ord, pf);
            }
            if (!coprime) continue;
            const expInv = modInv(q, ord);
            let u = O.powMod(vO, expInv, p);
            let M = p;
            for (let step = 0; step < 12 && M <= 2n * coordBound + 100n; step++) {
                const M2 = M * M;
                // Newton step: u <- u - (u^q - v) * (q * u^{q-1})^{-1} mod M2
                const uqm1 = O.powMod(u, q - 1n, M2);
                const uq = O.mulMod(uqm1, u, M2);
                const diff = uq.map((x, i) => bmod(x - vO[i], M2));
                const deriv = uqm1.map((x) => bmod(q * x, M2));
                // Invert deriv mod M first via small CRT/Gauss mod p, then lift inverse mod M2?
                // Actually (u^q - v) is 0 mod M, so we only need deriv^{-1} mod M!
                const derivMat = Array.from({ length: n }, (_, i) => O.mulMod(deriv, unitVec(n, i), M));
                // Solve x * deriv === diff/M mod M
                const diffDivM = diff.map((x) => x / M);
                // Invert derivMat mod M by F_p + Hensel? Even simpler: compute deriv^{-1} mod p once, lift inv with M!
                const invP = invertOModP(O, deriv, p);
                let invM = invP;
                let curMod = p;
                while (curMod < M) {
                    const nextMod = curMod * curMod;
                    // inv <- inv * (2 - deriv * inv) mod nextMod
                    const prod = O.mulMod(deriv, invM, nextMod);
                    const twoMinus = O.one.map((x, i) => bmod(2n * x - prod[i], nextMod));
                    invM = O.mulMod(invM, twoMinus, nextMod);
                    curMod = nextMod;
                }
                const delta = O.mulMod(diffDivM, invM, M);
                u = u.map((x, i) => bmod(x - M * delta[i], M2));
                M = M2;
            }
            const half = M / 2n;
            const uCentered = u.map((x) => (x > half ? x - M : x));
            if (eqCoords(powO(O, uCentered, q), vO)) return uCentered;
            return null;
        }
    }
    return null;
}

function invertOModP(O, a, p) {
    const n = O.n;
    const M = Array.from({ length: n }, (_, i) => {
        const row = O.mulMod(a, unitVec(n, i), p);
        return row.concat(unitVec(n, i).map((x) => bmod(x, p)));
    });
    for (let c = 0; c < n; c++) {
        let r = c;
        while (r < n && M[r][c] === 0n) r++;
        if (r === n) throw new Error('internal: non-invertible mod p');
        [M[c], M[r]] = [M[r], M[c]];
        const inv = modInv(M[c][c], p);
        for (let j = c; j < 2 * n; j++) M[c][j] = M[c][j] * inv % p;
        for (let i = 0; i < n; i++) {
            if (i === c || M[i][c] === 0n) continue;
            const f = M[i][c];
            for (let j = c; j < 2 * n; j++) M[i][j] = bmod(M[i][j] - f * M[c][j], p);
        }
    }
    // Note: O.one = row_0 + ... wait: O.one might not be unitVec(n, 0)? Check: multiply O.one by M_inv rows:
    const invRows = M.map((row) => row.slice(n));
    const out = new Array(n).fill(0n);
    for (let i = 0; i < n; i++) {
        if (O.one[i] !== 0n) for (let j = 0; j < n; j++) out[j] = bmod(out[j] + O.one[i] * invRows[i][j], p);
    }
    return out;
}

function saturateUnits(sub, emb, torsion, unitListO, unitLogs) {
    const O = sub.O, r = unitListO.length;
    if (r === 0) return { unitsO: [], logs: [], R: 1, certified: true, maxIndexChecked: 1, checkedPrimes: [] };

    let curO = unitListO.map((u) => u.slice());
    let curLogs = unitLogs.map((l) => l.slice());
    let R = regulatorFromLogs(curLogs);

    // Real quadratic CF is already proven fundamental
    if (O.n === 2 && emb.pls.length === 2 && emb.pls[0].real) {
        return { unitsO: curO, logs: curLogs, R, certified: true, maxIndexChecked: 1, checkedPrimes: [] };
    }

    const Rmin = 0.056; // Zimmert's universal regulator lower bound
    const maxCheckBound = 199;
    let Imax = Math.floor(R / Rmin);
    const smallPrimes = [
        2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97,
        101, 103, 107, 109, 113, 127, 131, 137, 139, 149, 151, 157, 163, 167, 173, 179, 181, 191, 193, 197, 199,
    ];
    const checkedPrimes = [];
    let allChecked = true;

    for (let pi = 0; pi < smallPrimes.length; pi++) {
        const q = smallPrimes[pi];
        Imax = Math.floor(R / Rmin);
        if (q > Imax) break;
        const qb = BigInt(q);
        let improved = true;
        let rounds = 0;
        while (improved && rounds++ < 6) {
            improved = false;
            const gensO = (BigInt(torsion.w) % qb === 0n ? [torsion.genO] : []).concat(curO);
            // Denominator product of gens in theta-coords
            let avoid = 1n;
            for (const gO of gensO) {
                const sv = toSV(O.fromCoords(gO.map((x) => new Rat(x))));
                avoid = blcm(avoid, sv.den);
            }
            const deg1 = findDegreeOnePrimes(sub, qb, Math.max(gensO.length + 6, 12), avoid);
            if (deg1.length < gensO.length + 2) { allChecked = false; break; }

            // Build matrix of discrete logs in F_q (rows = primes, cols = gens)
            const mat = [];
            for (const { ell, r: rootTheta } of deg1) {
                const exp = (ell - 1n) / qb;
                // Find a generator h of the order-q subgroup in F_ell^*
                let h = 1n;
                for (let g0 = 2n; g0 < ell; g0++) {
                    const cand = modPow(g0, exp, ell);
                    if (cand !== 1n) { h = cand; break; }
                }
                const powMap = new Map();
                let cur = 1n;
                for (let e = 0n; e < qb; e++) { powMap.set(cur, e); cur = cur * h % ell; }

                const row = [];
                for (const gO of gensO) {
                    const valMod = evalAtDegOnePrime(O, gO, ell, rootTheta);
                    const pwr = modPow(valMod, exp, ell);
                    const dl = powMap.get(pwr);
                    if (dl === undefined) throw new Error('internal: discrete log failed');
                    row.push(dl);
                }
                mat.push(row);
            }
            // Left kernel of transpose(mat) = right kernel of mat over F_q!
            const colsAsRows = Array.from({ length: gensO.length }, (_, j) => mat.map((row) => row[j]));
            const ker = leftKernelModP(colsAsRows, qb);
            if (!ker.length) break; // PROVEN q does not divide [O_K^* : U]!

            const half = qb / 2n;
            for (const vec of ker) {
                const centered = vec.map((c) => (c > half ? c - qb : c));
                // Build v = prod gensO[i]^centered[i] in K
                let vK = sub.K.one();
                for (let i = 0; i < gensO.length; i++) {
                    const ci = centered[i];
                    if (ci === 0n) continue;
                    const gK = toA(sub, gensO[i]);
                    vK = sub.K.mul(vK, sub.K.pow(gK, ci));
                }
                const vOCoords = O.toCoords(ratSolveRows(sub.P, vK)).map((x) => x.n);
                const rootO = tryExtractQthRoot(sub, emb, vOCoords, qb);
                if (rootO) {
                    // Merge rootO into curO via MLLL
                    const rootLog = emb.embedLogO(rootO, 1n);
                    const allO = curO.concat([rootO]);
                    const allLogs = curLogs.concat([rootLog]);
                    const idExps = Array.from({ length: allO.length }, (_, i) => unitVec(allO.length, i));
                    const mlll = mlllReduce(allLogs, idExps);
                    if (mlll.logs.length === r) {
                        const newUnits = mlll.exps.map((ev) => {
                            let uK = sub.K.one();
                            for (let t = 0; t < allO.length; t++) {
                                if (ev[t] !== 0n) uK = sub.K.mul(uK, sub.K.pow(toA(sub, allO[t]), ev[t]));
                            }
                            const uO = O.toCoords(ratSolveRows(sub.P, uK)).map((x) => x.n);
                            if (babs(O.norm(uO)) !== 1n) throw new Error('internal: saturated unit norm != 1');
                            return uO;
                        });
                        curO = newUnits;
                        curLogs = curO.map((u) => emb.embedLogO(u, 1n));
                        R = regulatorFromLogs(curLogs);
                        improved = true;
                        break;
                    }
                }
            }
        }
        checkedPrimes.push(q);
    }

    Imax = Math.floor(R / Rmin);
    const certified = allChecked && Imax <= maxCheckBound;
    return { unitsO: curO, logs: curLogs, R, certified, maxIndexChecked: Math.min(Imax, maxCheckBound), Imax, checkedPrimes };
}

// ───────────────────────────── Main Engine Analysis ─────────────────────────────

const fieldSetupCache = new Map();

function getFieldSetup(fStr) {
    const key = fStr.replace(/\s+/g, '');
    if (fieldSetupCache.has(key)) return fieldSetupCache.get(key);
    const field = NR.defineField(fStr);
    const { K, n, sub, r1, r2 } = field;
    sub.K = K;
    const O = sub.O;
    const emb = buildEmbedder(sub, r1);
    const torsion = n === 1 ? {
        w: 2, genO: [-1n], powersO: [[1n], [-1n]], powersK: [[R1], [new Rat(-1n)]], allO: [[1n], [-1n]],
    } : computeTorsion(sub, emb);
    const primeCache = new Map();
    const primesOver = (p) => {
        const pk = `${p}`;
        if (!primeCache.has(pk)) {
            const prs = primesAbove(O, p).map((pr, idx) => ({
                ...pr,
                idx,
                key: `${p}:${idx}`,
                norm: p ** BigInt(pr.f),
                tex: twoElement(sub, pr, (x) => elemTex(toA(sub, x), 'a')),
            }));
            primeCache.set(pk, prs);
        }
        return primeCache.get(pk);
    };

    const mFact = (() => {
        let f = 1;
        for (let i = 2; i <= n; i++) f *= i;
        return (f / Math.pow(n, n)) * Math.pow(4 / Math.PI, r2) * Math.sqrt(Math.abs(Number(sub.disc)));
    })();

    const setup = {
        key, field, K, n, sub, O, r1, r2, r: r1 + r2 - 1,
        emb, torsion, primesOver, minkowskiBound: mFact,
    };
    fieldSetupCache.set(key, setup);
    if (fieldSetupCache.size > 16) fieldSetupCache.delete(fieldSetupCache.keys().next().value);
    return setup;
}

function parsePrimesInput(primeStrs) {
    if (typeof primeStrs === 'string') {
        primeStrs = primeStrs.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);
    }
    const primes = [];
    const seen = new Set();
    for (const raw of (primeStrs || [])) {
        if (!/^\d+$/.test(raw)) throw new Error(`"${raw}" is not a positive integer prime`);
        const p = BigInt(raw);
        if (p < 2n || !isProbablePrime(p)) throw new Error(`${raw} is not prime`);
        if (p > 1000000n) throw new Error(`prime ${raw} exceeds 10^6 limit`);
        const ks = `${p}`;
        if (!seen.has(ks)) { seen.add(ks); primes.push(p); }
    }
    primes.sort((a, b) => (a < b ? -1 : 1));
    return primes;
}

function primesForField(fStr, primeStrs) {
    const setup = getFieldSetup(fStr);
    const { n, r1, r2, sub, primesOver, minkowskiBound } = setup;
    const ratPrimes = parsePrimesInput(primeStrs);
    const fibres = ratPrimes.map((p) => ({
        p: `${p}`,
        primes: primesOver(p).map((pr) => ({
            key: pr.key,
            p: `${p}`,
            e: pr.e,
            f: pr.f,
            norm: `${pr.norm}`,
            tex: pr.tex,
        })),
    }));
    return {
        ok: true,
        field: {
            n, r1, r2,
            isQ: n === 1,
            polyTex: polyTex(setup.field.F),
            discTex: numTex(sub.disc),
            disc: `${sub.disc}`,
            integralBasis: Array.from({ length: n }, (_, i) => elemTex(toA(sub, unitVec(n, i)), 'a')),
            minkowskiBound,
            certifiedOrder: sub.certified,
        },
        fibres,
    };
}

function resolveSelectedS(setup, selectedKeys) {
    const S = [];
    const seen = new Set();
    const list = Array.isArray(selectedKeys) ? selectedKeys : [];
    for (const item of list) {
        let p, idx = null;
        if (typeof item === 'string' && item.includes(':')) {
            const [ps, is] = item.split(':');
            p = BigInt(ps);
            idx = Number(is);
        } else {
            p = BigInt(item);
        }
        if (p < 2n || !isProbablePrime(p)) throw new Error(`invalid prime ${item}`);
        const prs = setup.primesOver(p);
        const picks = idx === null ? prs : [prs[idx]].filter(Boolean);
        for (const pr of picks) {
            if (!seen.has(pr.key)) { seen.add(pr.key); S.push(pr); }
        }
    }
    S.sort((a, b) => (a.p < b.p ? -1 : a.p > b.p ? 1 : a.idx - b.idx));
    return S;
}

function buildFactorBase(setup, S) {
    const { n, minkowskiBound, primesOver } = setup;
    const sSet = new Set(S.map((pr) => pr.key));
    const Bmin = n >= 3 || S.length > 0 ? 23 : 13;
    const B = Math.max(Bmin, Math.min(Math.ceil(minkowskiBound * 1.25), 400));
    const minkowskiCovered = B >= Math.floor(minkowskiBound);

    const fb0 = [];
    for (const sp of EULER_PRIMES) {
        if (sp > B) break;
        const p = BigInt(sp);
        for (const pr of primesOver(p)) {
            if (pr.norm <= BigInt(B) && !sSet.has(pr.key)) fb0.push(pr);
        }
    }
    const fb = fb0.concat(S);
    const byRatPrime = new Map();
    fb.forEach((pr, col) => {
        const pk = `${pr.p}`;
        if (!byRatPrime.has(pk)) byRatPrime.set(pk, []);
        byRatPrime.get(pk).push({ pr, col });
    });
    const ratPrimes = [...byRatPrime.keys()].map(BigInt).sort((a, b) => (a < b ? -1 : 1));
    return { fb, m0: fb0.length, m: fb.length, B, minkowskiCovered, byRatPrime, ratPrimes };
}

function solveUnitAndClassGroup(setup, S) {
    const { O, K, sub, n, r1, r2, r, emb, torsion, primesOver } = setup;
    const fbData = buildFactorBase(setup, S);
    const { fb, m0, m, byRatPrime, ratPrimes } = fbData;

    const atoms = [];
    const atomKeys = new Set();
    const directUnitsO = [];
    const directUnitKeys = new Set();

    // Pre-seed exact continued-fraction unit for real quadratic
    if (n === 2 && r1 === 2) {
        const epsCF = realQuadFundamentalUnit(sub, emb);
        directUnitsO.push(epsCF);
        directUnitKeys.add(vecKey(canonSignCoords(epsCF)));
    }

    // Track running HNF of collected relations to monitor rank and tentative h_K
    const hnfPiv = new Array(m).fill(null);
    let hnfRank = 0;
    const usefulIndices = new Set();

    // Online elimination doubles bit-length at every extended-gcd step. Past a few
    // thousand bits one multiplication stops returning (x^2 + 250007). Rebuild
    // from the original short relation rows; those HNFs stay a few bits wide.
    const MONITOR_BIT_CAP = 4096;
    function monitorTooWide() {
        for (let c = 0; c < m; c++) {
            const h = hnfPiv[c];
            if (!h) continue;
            for (let j = c; j < m; j++) {
                if (h[j] !== 0n && babs(h[j]).toString(2).length > MONITOR_BIT_CAP) return true;
            }
        }
        return false;
    }
    function rebuildHnfMonitor() {
        hnfPiv.fill(null);
        hnfRank = 0;
        if (!atoms.length) return;
        const aug = augmentedHNF(atoms.map((a) => a.rel));
        for (const row of aug.H) {
            let c = 0;
            while (c < m && row[c] === 0n) c++;
            if (c >= m) continue;
            hnfPiv[c] = row;
            hnfRank++;
        }
    }

    function insertHnfMonitor(vec) {
        if (monitorTooWide()) {
            rebuildHnfMonitor();
            return true;
        }
        const v = vec.slice();
        for (let c = 0; c < m; c++) {
            if (v[c] === 0n) continue;
            const h = hnfPiv[c];
            if (!h) {
                hnfPiv[c] = v[c] < 0n ? v.map((x) => -x) : v;
                hnfRank++;
                return true; // increased rank!
            }
            const a = h[c], b = v[c];
            if (b % a === 0n) {
                const q = b / a;
                for (let j = c; j < m; j++) v[j] -= q * h[j];
                continue;
            }
            const [g, x, y] = egcd(a, b);
            const A = a / g, B = b / g;
            const nh = new Array(m).fill(0n), nv = new Array(m).fill(0n);
            for (let j = c; j < m; j++) {
                nh[j] = x * h[j] + y * v[j];
                nv[j] = A * v[j] - B * h[j];
            }
            hnfPiv[c] = nh;
            for (let j = c; j < m; j++) v[j] = nv[j];
            return true; // strictly decreased pivot!
        }
        return false;
    }

    function hnfTentativeClassNum() {
        if (hnfRank < m) return null;
        let det = 1n;
        for (let c = 0; c < m; c++) det *= hnfPiv[c][c];
        return det;
    }

    // Running unit lattice (size <= r) for quick rank/regulator estimate
    let runUnitsO = directUnitsO.slice();
    let runLogs = runUnitsO.map((u) => emb.embedLogO(u, 1n));
    let runR = runLogs.length === r ? regulatorFromLogs(runLogs) : Infinity;

    function addDirectUnit(uO) {
        const cu = canonSignCoords(uO);
        const key = vecKey(cu);
        if (directUnitKeys.has(key)) return;
        directUnitKeys.add(key);
        directUnitsO.push(cu);
        if (r > 0 && !(n === 2 && r1 === 2)) {
            const log = emb.embedLogO(cu, 1n);
            if (Math.hypot(...log) < 1e-4) return;
            const allO = runUnitsO.concat([cu]);
            const allLogs = runLogs.concat([log]);
            const idExps = Array.from({ length: allO.length }, (_, i) => unitVec(allO.length, i));
            const mlll = mlllReduce(allLogs, idExps);
            if (mlll.logs.length > runUnitsO.length || (mlll.logs.length === r && regulatorFromLogs(mlll.logs) < runR * 0.99)) {
                runUnitsO = mlll.exps.map((ev) => {
                    let uK = K.one();
                    for (let t = 0; t < allO.length; t++) if (ev[t] !== 0n) uK = K.mul(uK, K.pow(toA(sub, allO[t]), ev[t]));
                    return O.toCoords(ratSolveRows(sub.P, uK)).map((x) => x.n);
                });
                runLogs = runUnitsO.map((u) => emb.embedLogO(u, 1n));
                if (runLogs.length === r) runR = regulatorFromLogs(runLogs);
            }
        }
    }

    function testAndAddElement(candO) {
        if (candO.every((x) => x === 0n)) return false;
        const cu = canonSignCoords(candO);
        const key = vecKey(cu);
        if (atomKeys.has(key) || directUnitKeys.has(key)) return false;
        const N = babs(O.norm(cu));
        if (N === 1n) {
            addDirectUnit(cu);
            return true;
        }
        // Fast rational-prime trial division against factor base
        let rem = N;
        const activeRatPrimes = [];
        for (const p of ratPrimes) {
            if (p * p > rem && rem > p) continue;
            if (rem % p === 0n) {
                activeRatPrimes.push(p);
                while (rem % p === 0n) rem /= p;
                if (rem === 1n) break;
            }
        }
        if (rem !== 1n) return false;

        const rel = new Array(m).fill(0n);
        let prodNorm = 1n;
        for (const p of activeRatPrimes) {
            for (const { pr, col } of byRatPrime.get(`${p}`)) {
                const v = valuationInt(O, pr, cu);
                if (v > 0) {
                    rel[col] = BigInt(v);
                    prodNorm *= pr.norm ** BigInt(v);
                }
            }
        }
        if (prodNorm !== N) return false; // had a prime outside FB

        atomKeys.add(key);
        const idx = atoms.length;
        const log = emb.embedLogO(cu, N);
        atoms.push({ v: cu, rel, log, norm: N, height: cu.reduce((s, c) => s + Number(babs(c)), 0) });
        if (insertHnfMonitor(rel)) usefulIndices.add(idx);
        return true;
    }

    const analytic = estimateAnalyticProduct(sub, r1, r2, torsion.w, primesOver);
    const startTime = Date.now();
    const maxBudgetMs = 2200;

    function testReducedBasis(basisO) {
        for (let i = 0; i < basisO.length; i++) {
            testAndAddElement(basisO[i]);
        }
        const lim = Math.min(basisO.length, 6);
        for (let i = 0; i < lim; i++) {
            for (let j = i + 1; j < lim; j++) {
                const plus = basisO[i].map((x, t) => x + basisO[j][t]);
                const minus = basisO[i].map((x, t) => x - basisO[j][t]);
                testAndAddElement(plus);
                testAndAddElement(minus);
            }
        }
        if (basisO.length <= 4) {
            const coeffs = new Array(basisO.length).fill(-1);
            for (;;) {
                const s = new Array(n).fill(0n);
                let nz = 0;
                for (let i = 0; i < basisO.length; i++) {
                    if (coeffs[i] !== 0) {
                        nz++;
                        const ci = BigInt(coeffs[i]);
                        for (let t = 0; t < n; t++) s[t] += ci * basisO[i][t];
                    }
                }
                if (nz >= 3) testAndAddElement(s);
                let p = 0;
                while (p < basisO.length && coeffs[p] === 1) { coeffs[p] = -1; p++; }
                if (p === basisO.length) break;
                coeffs[p]++;
            }
        }
    }

    function runMinkowskiOnIdeal(idealH, weights) {
        const phiRows = emb.minkowskiBasisRows(weights);
        const basisPhi = idealH.map((row) => {
            const out = new Array(n).fill(0);
            for (let i = 0; i < n; i++) {
                if (row[i] !== 0n) {
                    const c = Number(row[i]);
                    for (let t = 0; t < n; t++) out[t] += c * phiRows[i][t];
                }
            }
            return out;
        });
        const { basis } = lllExactBasis(idealH, basisPhi, 0.99);
        testReducedBasis(basis);
    }

    // Phase 1: Unweighted and skewed Minkowski LLL on O_K
    const idO = identityHNF(n);
    const onesW = new Array(emb.pls.length).fill(1);
    runMinkowskiOnIdeal(idO, onesW);

    if (r >= 1) {
        const np = emb.pls.length;
        const lambdas = [1.5, 3, 5, 8];
        for (const lam of lambdas) {
            for (let j = 0; j < np; j++) {
                for (const sgn of [1, -1]) {
                    const t = new Array(np).fill(0);
                    t[j] = sgn * lam;
                    const rest = -emb.pls[j].nv * t[j];
                    const otherDeg = n - emb.pls[j].nv;
                    for (let k = 0; k < np; k++) if (k !== j) t[k] = rest / otherDeg;
                    runMinkowskiOnIdeal(idO, t.map((x) => Math.exp(x)));
                }
            }
        }
    }

    // Phase 2: All single prime ideals in FB (prioritizing S first, then small norms)
    const orderedFB = S.concat(fb.slice(0, m0));
    for (const pr of orderedFB) {
        if (Date.now() - startTime > maxBudgetMs && hnfRank === m) break;
        runMinkowskiOnIdeal(pr.H, onesW);
        // Also try slight skewed weight on O_K/p if r >= 1
        if (r >= 1 && emb.pls.length >= 2) {
            const t = emb.pls.map((pl, idx) => (idx === 0 ? 1.8 : -(1.8 * emb.pls[0].nv) / (n - emb.pls[0].nv)));
            runMinkowskiOnIdeal(pr.H, t.map((x) => Math.exp(x)));
        }
    }

    // Phase 3: Ideal products p_i * p_j and p_i^2 to fill HNF rank and shrink h_K * R_K
    const rng = makeRng(0x517cc1b7);
    let extraConfirm = 0;
    const isGoodEnough = () => {
        if (hnfRank < m) return false;
        if (r > 0 && runLogs.length < r && atoms.length < m + r) return false;
        const hTent = hnfTentativeClassNum();
        if (!hTent) return false;
        if (r === 0) return Number(hTent) < analytic.hREst * 1.45;
        if (runLogs.length < r) return false;
        return Number(hTent) * runR < analytic.hREst * 1.45;
    };

    for (let step = 0; step < 300; step++) {
        if (Date.now() - startTime > maxBudgetMs) break;
        if (isGoodEnough()) {
            extraConfirm++;
            if (extraConfirm >= 3) break;
        }
        // Bias toward columns where HNF pivot > 1 or missing
        const weakCols = [];
        for (let c = 0; c < m; c++) if (!hnfPiv[c] || hnfPiv[c][c] > 1n) weakCols.push(c);
        const pickCol = () => {
            if (weakCols.length && rng.int(10) < 7) return weakCols[rng.int(weakCols.length)];
            return rng.int(m);
        };
        let ideal = idO;
        let modM = 1n;
        const numFactors = step < m ? 2 : (rng.int(3) === 0 ? 3 : 2);
        for (let k = 0; k < numFactors; k++) {
            const pr = fb[pickCol()];
            modM *= pr.p;
            ideal = idealMul(O, ideal, pr.H, modM);
        }
        // Skew weights slightly on later rounds
        let w = onesW;
        if (r >= 1 && step % 2 === 1) {
            const t = emb.pls.map(() => (rng.int(200) - 100) / 35);
            const avg = t.reduce((s, v, idx) => s + emb.pls[idx].nv * v, 0) / n;
            w = t.map((x) => Math.exp(x - avg));
        }
        runMinkowskiOnIdeal(ideal, w);
    }

    // Add rational primes from FB as fallback relations if any column still missing rank
    for (let c = 0; c < m; c++) {
        if (!hnfPiv[c]) {
            const pVec = O.one.map((x) => x * fb[c].p);
            testAndAddElement(pVec);
        }
    }

    // Compact atoms for augmented HNF: keep usefulIndices + shortest remaining atoms up to m + r + 20
    const keepSet = new Set(usefulIndices);
    const others = [];
    for (let i = 0; i < atoms.length; i++) if (!keepSet.has(i)) others.push(i);
    others.sort((a, b) => atoms[a].height - atoms[b].height);
    for (const idx of others) {
        if (keepSet.size >= m + r + 20) break;
        keepSet.add(idx);
    }
    const compactAtoms = [...keepSet].sort((a, b) => a - b).map((i) => atoms[i]);

    // Exact augmented HNF with S in the LAST |S| columns
    const M = compactAtoms.map((a) => a.rel);
    const aug = m > 0 ? augmentedHNF(M) : { H: [], TH: [], TK: compactAtoms.map((_, i) => unitVec(compactAtoms.length, i)), rank: 0 };
    if (aug.rank < m) {
        throw new Error('relation search did not achieve full factor-base rank; try a smaller field or discriminant');
    }

    const H = aug.H;
    const hK = m > 0 ? H.reduce((acc, row, i) => acc * row[i], 1n) : 1n;
    const clInvariants = m > 0 ? smithInvariantFactors(H) : [];
    const HS = S.length > 0 ? H.slice(m0).map((row) => row.slice(m0)) : [];
    const hS = HS.reduce((acc, row, i) => acc * row[i], 1n);
    const hKS = hK / hS;

    // Unit lattice from MLLL on TK (zero-valuation kernel), merged with runUnitsO
    const N = compactAtoms.length;
    const atomsK = compactAtoms.map((a) => toA(sub, a.v));
    const kernelLogs = aug.TK.map((coeff) => {
        const sum = new Array(emb.pls.length).fill(0);
        for (let t = 0; t < N; t++) {
            if (coeff[t] !== 0n) {
                const c = Number(coeff[t]);
                for (let j = 0; j < sum.length; j++) sum[j] += c * compactAtoms[t].log[j];
            }
        }
        return sum;
    });

    const mlll = mlllReduce(kernelLogs, aug.TK);
    const Zbasis = mlll.zeroExps.length ? lllBigIntRows(mlll.zeroExps) : [];
    const fullKerBasis = lllBigIntRows(Zbasis.concat(mlll.exps));

    let unitsO = [];
    if (n === 2 && r1 === 2) {
        // Real quadratic: already proven exact fundamental unit from continued fraction
        unitsO = [directUnitsO[0]];
    } else if (r > 0) {
        const relUnitsO = mlll.exps.map((ev) => {
            const red = babaiReduceBigInt(ev, Zbasis);
            const uK = evalUnitK(K, atomsK, red);
            const uO = O.toCoords(ratSolveRows(sub.P, uK)).map((x) => x.n);
            if (babs(O.norm(uO)) !== 1n) throw new Error('internal: extracted unit norm != +-1');
            return uO;
        });
        const combinedO = runUnitsO.concat(relUnitsO);
        const combinedLogs = combinedO.map((u) => emb.embedLogO(u, 1n));
        const combExps = Array.from({ length: combinedO.length }, (_, i) => unitVec(combinedO.length, i));
        const merged = mlllReduce(combinedLogs, combExps);
        if (merged.logs.length !== r) {
            throw new Error(`found unit rank ${merged.logs.length} instead of ${r}; relation budget exceeded`);
        }
        unitsO = merged.exps.map((ev) => {
            let uK = K.one();
            for (let t = 0; t < combinedO.length; t++) {
                if (ev[t] !== 0n) uK = K.mul(uK, K.pow(toA(sub, combinedO[t]), ev[t]));
            }
            const uO = O.toCoords(ratSolveRows(sub.P, uK)).map((x) => x.n);
            if (babs(O.norm(uO)) !== 1n) throw new Error('internal: merged unit norm != +-1');
            return uO;
        });
    }

    // Certify / saturate fundamental units via q-th root checks
    const unitLogs0 = unitsO.map((u) => emb.embedLogO(u, 1n));
    const sat = saturateUnits(sub, emb, torsion, unitsO, unitLogs0);
    unitsO = sat.unitsO;
    const unitLogs = sat.logs;
    const RK = sat.R;

    // Extract S-units from bottom |S| rows of TH, Babai-reduced mod fullKerBasis, then reduced mod final unitsO
    const sunitsO = [];
    for (let a = 0; a < S.length; a++) {
        const rawE = aug.TH[m0 + a];
        const redE = babaiReduceBigInt(rawE, fullKerBasis);
        let etaK = evalUnitK(K, atomsK, redE);
        if (r > 0) {
            const sv0 = toSV(O.toCoords(etaK));
            const etaLog = emb.embedLogThetaSV(sv0, babs(O.norm(sv0.v)));
            const coeffs = solveRealLeastSquares(unitLogs, etaLog);
            for (let i = 0; i < r; i++) {
                const ki = BigInt(Math.round(coeffs[i]));
                if (ki !== 0n) etaK = K.mul(etaK, K.pow(toA(sub, unitsO[i]), -ki));
            }
        }
        const etaO = O.toCoords(ratSolveRows(sub.P, etaK));
        if (!etaO.every((x) => x.isInt())) throw new Error('internal: S-unit is not integral');
        let etaInt = canonSignCoords(etaO.map((x) => x.n));
        // Certify exact valuations of etaInt!
        const Neta = babs(O.norm(etaInt));
        let expectedN = 1n;
        for (let b = 0; b < S.length; b++) {
            const v = valuationInt(O, S[b], etaInt);
            if (BigInt(v) !== HS[a][b]) throw new Error('internal: S-unit valuation mismatch');
            expectedN *= S[b].norm ** BigInt(v);
        }
        if (expectedN !== Neta) throw new Error('internal: S-unit has prime factor outside S');
        sunitsO.push(etaInt);
    }

    const sUnitLogs = sunitsO.map((eta) => buildSLogRow(O, emb, S, eta));
    const fullUnitLogs = unitsO.map((u) => emb.embedLogO(u, 1n).concat(new Array(S.length).fill(0))).concat(sUnitLogs);

    const logNormProd = S.reduce((prod, pr) => prod * Math.log(Number(pr.norm)), 1);
    const RKS = RK * Number(hS) * logNormProd;
    const directRKS = fullUnitLogs.length ? regulatorFromLogs(fullUnitLogs) : 1;
    const analyticRatio = (Number(hK) * RK) / analytic.hREst;

    return {
        fbData,
        analytic,
        analyticRatio,
        hK,
        hS,
        hKS,
        clInvariants,
        HS,
        unitsO,
        unitLogs,
        sunitsO,
        sUnitLogs,
        fullUnitLogs,
        RK,
        RKS,
        directRKS,
        unitsCertified: sat.certified,
        maxIndexChecked: sat.maxIndexChecked,
        Imax: sat.Imax,
        checkedPrimes: sat.checkedPrimes,
        minkowskiCovered: fbData.minkowskiCovered,
    };
}

function buildSLogRow(O, emb, S, etaO) {
    const Neta = babs(O.norm(etaO));
    const infPart = emb.embedLogO(etaO, Neta);
    const finPart = S.map((pr) => -valuationInt(O, pr, etaO) * Math.log(Number(pr.norm)));
    return infPart.concat(finPart);
}

/** Solve sum_i c_i * row_i ~ target in least squares (rows are linearly independent). */
function solveRealLeastSquares(rows, target) {
    const r = rows.length;
    if (r === 0) return [];
    const G = Array.from({ length: r }, (_, i) => Array.from({ length: r }, (_, j) => dotR(rows[i], rows[j])));
    const rhs = rows.map((row) => dotR(row, target));
    const Ginv = realMatInverse(G);
    return Ginv.map((row) => dotR(row, rhs));
}

// ───────────────────────────── Formatting & Public API ─────────────────────────────

function formatElemFull(setup, oCoords) {
    const { sub, O, emb } = setup;
    const kCoords = toA(sub, oCoords);
    const tex = elemTex(kCoords, 'a');
    const norm = O.norm(oCoords);
    const invO = O.toCoords(setup.K ? ratSolveRows(sub.P, setup.K.inv(kCoords)) : []);
    const invTex = elemTex(toA(sub, invO.map((x) => x.n)), 'a'); //Wait: invO may have rational coords for S-units!
    return { tex, norm: `${norm}`, normTex: numTex(norm), invTex: elemTex(setup.K.inv(kCoords), 'a') };
}

function formatGroupIsoTex(w, rankTotal) {
    const tor = w === 2 ? '\\{\\pm 1\\}' : `\\mathbb{Z}/${w}\\mathbb{Z}`;
    if (rankTotal === 0) return tor;
    if (rankTotal === 1) return `${tor} \\times \\mathbb{Z}`;
    return `${tor} \\times \\mathbb{Z}^{${rankTotal}}`;
}

function formatClTex(inv) {
    if (!inv.length) return '1';
    return inv.map((d) => `\\mathbb{Z}/${d}\\mathbb{Z}`).join(' \\times ');
}

function analyze(fStr, selectedKeys = [], opts = {}) {
    const setup = getFieldSetup(fStr);
    const { n, r1, r2, r, sub, O, K, emb, torsion, minkowskiBound } = setup;
    const S = resolveSelectedS(setup, selectedKeys);

    let data;
    if (n === 1) {
        const sunitsO = S.map((pr) => [pr.p]);
        const HS = S.map((_, i) => unitVec(S.length, i));
        const sUnitLogs = S.map((pr, i) => {
            const row = new Array(1 + S.length).fill(0);
            const lp = Math.log(Number(pr.p));
            row[0] = lp;
            row[1 + i] = -lp;
            return row;
        });
        const RKS = S.reduce((acc, pr) => acc * Math.log(Number(pr.p)), 1);
        data = {
            fbData: { B: 1, m: S.length, minkowskiCovered: true },
            analytic: { resZeta: 1, hREst: 1 },
            analyticRatio: 1,
            hK: 1n, hS: 1n, hKS: 1n,
            clInvariants: [],
            HS,
            unitsO: [],
            unitLogs: [],
            sunitsO,
            sUnitLogs,
            fullUnitLogs: sUnitLogs,
            RK: 1,
            RKS,
            directRKS: RKS,
            unitsCertified: true,
            maxIndexChecked: 1,
            Imax: 1,
            checkedPrimes: [],
            minkowskiCovered: true,
        };
    } else {
        data = solveUnitAndClassGroup(setup, S);
    }

    const genTex = torsion.genO ? elemTex(toA(sub, torsion.genO), 'a') : '-1';
    const unitsOut = data.unitsO.map((uO, i) => {
        const kCoords = toA(sub, uO);
        const norm = O.norm(uO);
        const invK = K.inv(kCoords);
        return {
            index: i + 1,
            symbolTex: `\\varepsilon_{${i + 1}}`,
            tex: elemTex(kCoords, 'a'),
            norm: `${norm}`,
            invTex: elemTex(invK, 'a'),
            log: data.unitLogs[i],
        };
    });

    const sunitsOut = data.sunitsO.map((etaO, i) => {
        const kCoords = toA(sub, etaO);
        const norm = O.norm(etaO);
        const invK = K.inv(kCoords);
        return {
            index: i + 1,
            symbolTex: `\\eta_{${i + 1}}`,
            tex: elemTex(kCoords, 'a'),
            norm: `${norm}`,
            normTex: numTex(norm),
            invTex: elemTex(invK, 'a'),
            valuations: data.HS[i].map(Number),
            log: data.sUnitLogs[i],
        };
    });

    const placesInf = emb.pls.map((pl, idx) => ({
        index: idx + 1,
        real: pl.real,
        nv: pl.nv,
        re: pl.z.re,
        im: pl.z.im,
        labelTex: pl.real ? `\\sigma_{${idx + 1}}` : `\\tau_{${idx - r1 + 1}}`,
    }));

    const placesS = S.map((pr, idx) => ({
        key: pr.key,
        p: `${pr.p}`,
        e: pr.e,
        f: pr.f,
        norm: `${pr.norm}`,
        logNorm: Math.log(Number(pr.norm)),
        tex: pr.tex,
    }));

    const rankTotal = r + S.length;
    const summaryResult = {
        ok: true,
        field: {
            n, r1, r2, r,
            isQ: n === 1,
            polyTex: polyTex(setup.field.F),
            disc: `${sub.disc}`,
            discTex: numTex(sub.disc),
            integralBasis: Array.from({ length: n }, (_, i) => elemTex(toA(sub, unitVec(n, i)), 'a')),
            minkowskiBound,
            certifiedOrder: sub.certified,
        },
        torsion: {
            w: torsion.w,
            genTex,
            tex: torsion.w === 2 ? '\\{\\pm 1\\}' : `\\langle ${genTex} \\rangle \\cong \\mathbb{Z}/${torsion.w}\\mathbb{Z}`,
        },
        S: placesS,
        placesInf,
        rank: r,
        rankS: rankTotal,
        groupIsoTex: formatGroupIsoTex(torsion.w, rankTotal),
        units: unitsOut,
        sunits: sunitsOut,
        valuationMatrix: data.HS.map((row) => row.map(Number)),
        fullUnitLogs: data.fullUnitLogs,
        RK: data.RK,
        RKS: data.RKS,
        directRKS: data.directRKS,
        classNumber: `${data.hK}`,
        classGroupTex: formatClTex(data.clInvariants),
        clInvariants: data.clInvariants.map(String),
        hS: `${data.hS}`,
        hKS: `${data.hKS}`,
        verification: {
            unitsCertified: data.unitsCertified,
            minkowskiCovered: data.minkowskiCovered,
            fbBound: data.fbData.B,
            fbSize: data.fbData.m,
            maxIndexChecked: data.maxIndexChecked,
            Imax: data.Imax,
            checkedPrimes: data.checkedPrimes,
            analyticResZeta: data.analytic.resZeta,
            analyticHR: data.analytic.hREst,
            computedHR: Number(data.hK) * data.RK,
            analyticRatio: data.analyticRatio,
        },
    };

    // Keep internal exact state attached on a non-enumerable symbol/cache for fast decomposition
    lastAnalysisCache.set(analysisCacheKey(fStr, S), { setup, S, data, summaryResult });
    if (lastAnalysisCache.size > 16) lastAnalysisCache.delete(lastAnalysisCache.keys().next().value);

    if (opts.elem && String(opts.elem).trim()) {
        summaryResult.decomposition = decomposeWithState(setup, S, data, opts.elem);
    }
    return summaryResult;
}

const lastAnalysisCache = new Map();
function analysisCacheKey(fStr, S) {
    return `${fStr.replace(/\s+/g, '')}|${S.map((p) => p.key).join(',')}`;
}

function decomposeElement(fStr, selectedKeys, elemStr) {
    const setup = getFieldSetup(fStr);
    const S = resolveSelectedS(setup, selectedKeys);
    const key = analysisCacheKey(fStr, S);
    let state = lastAnalysisCache.get(key);
    if (!state) {
        analyze(fStr, selectedKeys);
        state = lastAnalysisCache.get(key);
    }
    return decomposeWithState(state.setup, state.S, state.data, elemStr);
}

function decomposeWithState(setup, S, data, elemStr) {
    if (!String(elemStr || '').trim()) {
        return { ok: false, empty: true, error: 'enter an element of K' };
    }
    const { K, O, sub, n, r, emb, torsion, primesOver } = setup;
    const ast = NR.parseExpr(elemStr);
    const vars = new Set();
    const collect = (a) => { if (a.t === 'var') vars.add(a.name); for (const k of ['a', 'b', 'e']) if (a[k]) collect(a[k]); };
    collect(ast);
    if (vars.size > 1) throw new Error(`use a single letter for the root of f (found ${[...vars].join(', ')})`);
    if (vars.size && n === 1) throw new Error('K = Q has no generator; enter a rational number');
    const alphaK = evalAst(ast, fieldDomain(K));
    if (alphaK.every((x) => x.isZero())) throw new Error('element must be nonzero (0 is not a unit)');

    const tex = elemTex(alphaK, 'a');
    if (n === 1) {
        const q = alphaK[0];
        const sMap = new Map(S.map((pr, idx) => [`${pr.p}`, idx]));
        const nExps = new Array(S.length).fill(0);
        const offending = [];
        const fNum = q.n !== 1n && q.n !== -1n ? factorInt(q.n).factors : [];
        const fDen = q.d !== 1n ? factorInt(q.d).factors : [];
        const valMap = new Map();
        for (const [p, e] of fNum) valMap.set(`${p}`, (valMap.get(`${p}`) || 0) + e);
        for (const [p, e] of fDen) valMap.set(`${p}`, (valMap.get(`${p}`) || 0) - e);
        for (const [ps, v] of valMap.entries()) {
            if (v === 0) continue;
            if (sMap.has(ps)) nExps[sMap.get(ps)] = v;
            else offending.push({ p: ps, tex: ps, val: v });
        }
        if (offending.length) {
            return { ok: true, isSUnit: false, tex, normTex: ratTex(q.abs()), offending };
        }
        const k = q.n < 0n ? 1 : 0;
        return {
            ok: true, isSUnit: true, verified: true, tex, normTex: ratTex(q.abs()),
            k, m: [], n: nExps, valuations: nExps,
            formulaTex: formatDecompFormula(tex, k, torsion.w, [], nExps, [], S.map((_, i) => `\\eta_{${i + 1}}`)),
        };
    }

    const alphaL = ratSolveRows(sub.P, alphaK);
    const sv = toSV(O.toCoords(alphaL));
    const normNum = O.norm(sv.v);
    const normDen = sv.den ** BigInt(n);
    const normRat = new Rat(normNum, normDen);

    const candRatPrimes = new Set();
    if (sv.den > 1n) for (const p of primeDivisors(sv.den)) candRatPrimes.add(`${p}`);
    if (babs(normNum) > 1n) for (const p of primeDivisors(babs(normNum))) candRatPrimes.add(`${p}`);

    const sIdxMap = new Map(S.map((pr, i) => [pr.key, i]));
    const sVals = new Array(S.length).fill(0);
    const offending = [];

    for (const ps of [...candRatPrimes].sort((a, b) => Number(BigInt(a) - BigInt(b)))) {
        const p = BigInt(ps);
        for (const pr of primesOver(p)) {
            const v = valuationSV(O, pr, sv);
            if (v === 0) continue;
            if (sIdxMap.has(pr.key)) sVals[sIdxMap.get(pr.key)] = v;
            else offending.push({ p: `${pr.p}`, tex: pr.tex, val: v });
        }
    }

    if (offending.length) {
        return { ok: true, isSUnit: false, tex, normTex: ratTex(normRat), offending };
    }

    // Forward-solve nExp * HS = sVals (since HS is upper-triangular HNF!)
    const sCount = S.length;
    const nExp = new Array(sCount).fill(0);
    let rem = sVals.slice();
    for (let j = 0; j < sCount; j++) {
        const piv = Number(data.HS[j][j]);
        if (rem[j] % piv !== 0) {
            throw new Error('internal: S-unit valuation vector is not in the HNF lattice');
        }
        const q = rem[j] / piv;
        nExp[j] = q;
        for (let c = j; c < sCount; c++) rem[c] -= q * Number(data.HS[j][c]);
    }

    let uK = alphaK;
    for (let j = 0; j < sCount; j++) {
        if (nExp[j] !== 0) uK = K.mul(uK, K.pow(toA(sub, data.sunitsO[j]), BigInt(-nExp[j])));
    }

    // Solve sum m_i * Log_infty(eps_i) = Log_infty(uK)
    const uLog = emb.embedLogK(uK, 1n);
    const mFloat = solveRealLeastSquares(data.unitLogs, uLog);
    const mExp = mFloat.map((x) => Math.round(x));
    for (let i = 0; i < r; i++) {
        if (mExp[i] !== 0) uK = K.mul(uK, K.pow(toA(sub, data.unitsO[i]), BigInt(-mExp[i])));
    }

    // Match remaining torsion element against cached powers of zeta_w
    let kExp = -1;
    for (let k = 0; k < torsion.w; k++) {
        if (uK.every((c, idx) => c.eq(torsion.powersK[k][idx]))) {
            kExp = k;
            break;
        }
    }
    if (kExp < 0) {
        throw new Error('internal: residual after reducing by basis is not a root of unity (unit group may be incomplete)');
    }

    // Exact verification in K
    let check = torsion.powersK[kExp];
    for (let i = 0; i < r; i++) if (mExp[i] !== 0) check = K.mul(check, K.pow(toA(sub, data.unitsO[i]), BigInt(mExp[i])));
    for (let j = 0; j < sCount; j++) if (nExp[j] !== 0) check = K.mul(check, K.pow(toA(sub, data.sunitsO[j]), BigInt(nExp[j])));
    const verified = check.every((c, idx) => c.eq(alphaK[idx]));
    if (!verified) throw new Error('internal: exact product verification failed');

    const unitSyms = data.unitsO.map((_, i) => `\\varepsilon_{${i + 1}}`);
    const sunitSyms = data.sunitsO.map((_, j) => `\\eta_{${j + 1}}`);
    return {
        ok: true,
        isSUnit: true,
        verified: true,
        tex,
        normTex: ratTex(normRat),
        k: kExp,
        m: mExp,
        n: nExp,
        valuations: sVals,
        formulaTex: formatDecompFormula(tex, kExp, torsion.w, mExp, nExp, unitSyms, sunitSyms),
    };
}

function formatDecompFormula(alphaTex, k, w, m, n, unitSyms, sunitSyms) {
    const factors = [];
    if (w === 2) {
        if (k === 1) factors.push('-1');
    } else if (k > 0) {
        factors.push(k === 1 ? '\\zeta' : `\\zeta^{${k}}`);
    }
    for (let i = 0; i < m.length; i++) {
        if (m[i] === 0) continue;
        factors.push(m[i] === 1 ? unitSyms[i] : `${unitSyms[i]}^{${m[i]}}`);
    }
    for (let j = 0; j < n.length; j++) {
        if (n[j] === 0) continue;
        factors.push(n[j] === 1 ? sunitSyms[j] : `${sunitSyms[j]}^{${n[j]}}`);
    }
    if (!factors.length) return `${alphaTex} = 1`;
    if (factors[0] === '-1' && factors.length > 1) {
        return `${alphaTex} = -${factors.slice(1).join(' \\cdot ')}`;
    }
    return `${alphaTex} = ${factors.join(' \\cdot ')}`;
}

const api = {
    primesForField,
    analyze,
    decomposeElement,
    _internal: {
        getFieldSetup,
        augmentedHNF,
        smithInvariantFactors,
        mlllReduce,
        regulatorFromLogs,
        solveRealLeastSquares,
    },
};

if (isNode) module.exports = api;
else root.DirichletUnitEngine = api;
})(typeof self !== 'undefined' ? self : this);
