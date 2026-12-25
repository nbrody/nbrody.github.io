// x=U(1/N), y=L(1), in PSL2. At each prime p, glue two copies of the
// previous group along the upper triangular subgroup mod p. No array
// indexed by a residue field or by the number of defining relations.
import { babs } from './intlin.js';
import { tr, det, rawMul, adj, isScalar, prim, projEq } from './mat2.js';
import { indexedPSL, indexedRules, inverse, x, y, S, upper, previous, simplify } from './indexedRules.js';
export { indexedPSL };
// Normalize parabolics to trace 2. In a basis of their fixed lines the
// product of the off-diagonal entries is tr((A-I)(B-I)).
export function detectParabolics(rows) {
    if (rows.length !== 2) return null;
    const H = [];
    for (const M of rows) {
        const t = tr(M);
        if (!t || t * t !== 4n * det(M) || isScalar(M)) return null;
        H.push([2n * M[0] - t, 2n * M[1], 2n * M[2], 2n * M[3] - t]);
    }
    const u = tr(rawMul(...H)),
        v = tr(rows[0]) * tr(rows[1]);
    if (!u || v % u) return null;
    const N = babs(v / u);
    if (N === 1n) return null;
    let d = N;
    const primes = [];
    for (let p = 2n; p * p <= d; p += p === 2n ? 1n : 2n) {
        if (p > 100000n) return null;
        if (d % p === 0n) {
            primes.push(p);
            while (d % p === 0n) d /= p;
        }
    }
    if (d > 1n) primes.push(d);
    return indexedPSL(N, primes, v / u < 0n ? -1n : 1n);
}

// A parabolic pair can certify the whole determinant-one part even if
// other generators have nontrivial determinant square classes.
function coordinates([A, B], N) {
    const nil = ([a, b, c, d]) => [a - d, 2n * b, 2n * c, d - a];
    const [a, b, c, d] = nil(A),
        [e, f, g, h] = nil(B);
    const [u, v] = e || g ? [e, g] : [f, h];
    return prim([N * (a * u + b * v), tr(A) * u, N * (c * u + d * v), tr(A) * v]);
}
function squareRoot(n) {
    if (n <= 0n) throw Error('Expected positive determinant');
    let u = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
    while (true) {
        const t = (u + n / u) / 2n;
        if (t >= u) break;
        u = t;
    }
    if (u * u !== n) throw Error('Wrong square class');
    return u;
}
export function arithmeticPresentation(rows) {
    for (let i = 0; i < rows.length; i++)
        for (let j = i + 1; j < rows.length; j++) {
            const pair = [rows[i], rows[j]],
                base = detectParabolics(pair);
            if (!base) continue;
            const { N, orientation, primes } = base;
            const frame = coordinates(pair, N);
            const coords = rows.map((M) => prim(rawMul(rawMul(adj(frame), M), frame)));
            if (!projEq(coords[i], [N, 1n, 0n, N]) || !projEq(coords[j], [1n, 0n, orientation, 1n]))
                throw Error('Incorrect parabolic normal form');
            const diags = [],
                tail = [],
                pivots = new Map();
            const marked = (w) => w.map(([g, n]) => (g === 'x' ? [i + 1, n] : [j + 1, n * orientation]));
            const diagWord = (u) => marked(previous([u * u, 0n, 0n, 1n], babs(u), N));
            let ok = true;
            for (let k = 0; k < rows.length; k++) {
                if (k === i || k === j) continue;
                const M = coords[k];
                let d = det(M),
                    mask = d < 0n ? 1n : 0n;
                d = babs(d);
                if (!d) return null;
                for (const [l, p] of primes.entries()) {
                    while (d % p === 0n) {
                        mask ^= 2n << BigInt(l);
                        d /= p;
                    }
                }
                if (d !== 1n) {
                    ok = false;
                    break;
                }
                const original = mask;
                let subset = 0n;
                while (mask) {
                    const pivot = pivots.get(mask & -mask);
                    if (!pivot) break;
                    mask ^= pivot.mask;
                    subset ^= pivot.subset;
                }
                const used = diags.filter((_, i) => subset & (1n << BigInt(i)));
                const u = used.reduce((a, t) => a * t.u, 1n);
                const D = used.flatMap((t) => t.word);
                const residual = prim(rawMul(M, [1n, 0n, 0n, u]));
                const letter = [[k + 1, 1n]];
                if (!mask) {
                    const w = previous(residual, squareRoot(det(residual)), N);
                    tail.push([...letter, ...inverse([...marked(w), ...D])]);
                    continue;
                }
                let s = original & 1n ? -1n : 1n;
                primes.forEach((p, l) => {
                    if (original & (2n << BigInt(l))) s *= p;
                });
                const K = prim(rawMul(M, [1n, 0n, 0n, s]));
                const w = marked(previous(K, squareRoot(det(K)), N));
                // t = diag(s,1) = w^-1 g_k in the normalized frame.
                const t = { u: s, word: [...inverse(w), ...letter] };
                // Use independent diagonal lifts as presentation generators
                // internally. Substitute them only once at output, via a
                // triangular Tietze change of generators.
                const Z = t.word,
                    Zi = inverse(Z);
                const conjugate = (g, rhs) => [...Z, ...marked(g), ...Zi, ...inverse(marked(rhs))];
                tail.push([...Z, ...Z, ...inverse(diagWord(s))]);
                tail.push(conjugate(x(1n), x(s)));
                tail.push(conjugate(y(1n), [...S(N), ...upper(-1n, s, N), ...inverse(S(N))]));
                for (const h of diags) tail.push([...Z, ...h.word, ...Zi, ...inverse(h.word)]);
                pivots.set(mask & -mask, { mask, subset: subset ^ (1n << BigInt(diags.length)) });
                diags.push(t);
            }
            if (!ok) continue;
            const data = {
                kind: 'arithmetic',
                N,
                primes,
                orientation,
                frame,
                pair: [i + 1, j + 1],
                generators: rows.length,
                quotient: diags.map((t) => t.u),
                index: 1n << BigInt(primes.length + 1 - diags.length),
                count: base.count + BigInt(tail.length),
                baseCount: base.count,
                tail: tail.map(simplify),
            };
            return { ...data, ...indexedRules(data) };
        }
    return null;
}
