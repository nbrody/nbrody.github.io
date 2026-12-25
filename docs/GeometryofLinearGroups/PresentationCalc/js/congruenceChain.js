// Order of the joint image in a product of SL(2,Z/p^e), with ONE
// simultaneous sign. Never multiply the prime-power image orders:
// a common quotient can couple them.
import { kernelZero, detClass } from './congruence.js';

function inverse(a, n) {
    let x = 1,
        y = 0,
        b = n;
    while (b) {
        const k = Math.floor(a / b);
        [a, b] = [b, a - k * b];
        [x, y] = [y, x - k * y];
    }
    if (a !== 1) throw Error('Nonunit in the congruence calculation');
    return ((x % n) + n) % n;
}

// For right actions, first fix the line of (1,0), then its scalar,
// then the lower unipotent coordinate. The remaining stabilizer is
// 1 mod p. On each layer 1+p^j X the three entries of traceless X
// add, so each coordinate gives a further stabilizer of index <= p.
function coordinates([p, e], i) {
    const off = 4 * i;
    const out = [
        (x) => (x[off] % p ? ((x[off + 1] % p) * inverse(x[off] % p, p)) % p : p),
        (x) => x[off] % p,
        (x) => x[off + 2] % p,
    ];
    for (let k = 1; k < e; k++)
        for (const j of [0, 1, 2]) {
            const q = p ** k;
            out.push((x) => Math.floor(x[off + j] / q) % p);
        }
    return out;
}

function product(a, b, qs, invert = false) {
    const out = [];
    for (let i = 0; i < qs.length; i++) {
        const j = 4 * i,
            q = qs[i];
        const x = b[j + (invert ? 3 : 0)],
            y = invert ? q - b[j + 1] : b[j + 1],
            z = invert ? q - b[j + 2] : b[j + 2],
            t = b[j + (invert ? 0 : 3)];
        out.push(
            (a[j] * x + a[j + 1] * z) % q,
            (a[j] * y + a[j + 1] * t) % q,
            (a[j + 2] * x + a[j + 3] * z) % q,
            (a[j + 2] * y + a[j + 3] * t) % q,
        );
    }
    return out;
}

export function jointIndex(K, S, powers, factors = null) {
    const qs = powers.map(([p, e]) => p ** e);
    if (qs.some((q) => !Number.isSafeInteger(q) || q > 2 ** 26)) throw Error('Residue product exceeds exact range');
    const id = qs.flatMap(() => [1, 0, 0, 1]);
    const chain = powers.flatMap(coordinates).map((point) => ({
        point,
        trans: new Map([[point(id), id]]),
        generators: [],
    }));

    // Deterministic Schreier-Sims. A new residue adds an orbit point,
    // so at most log2(|H|) strict group extensions are needed.
    function insert(g, start) {
        for (let i = start; i < chain.length; i++) {
            const s = chain[i],
                t = s.trans.get(s.point(g));
            if (!t) {
                for (let j = i; j >= start; --j) extend(j, g);
                return;
            }
            if (t !== id) g = product(g, t, qs, true);
        }
    }
    function extend(i, g) {
        const s = chain[i],
            queue = [];
        function edge(a, b) {
            const h = product(a, b, qs),
                key = s.point(h),
                t = s.trans.get(key);
            if (!t) {
                s.trans.set(key, h);
                queue.push(h);
            } else if (i + 1 < chain.length) insert(product(h, t, qs, true), i + 1);
        }
        s.generators.push(g);
        for (const a of [...s.trans.values()]) edge(a, g);
        for (const a of queue) for (const b of s.generators) edge(a, b);
    }
    insert(
        qs.flatMap((q) => [q - 1, 0, 0, q - 1]),
        0,
    );
    for (const { M, u } of K.gens) {
        insert(
            qs.flatMap((q) => {
                const v = inverse(Number(u % BigInt(q)), q);
                return M.map((a) => (((Number(a % BigInt(q)) + q) % q) * v) % q);
            }),
            0,
        );
    }
    if (factors) {
        // Strong generators for the kernel of all preceding projections.
        // CRT lets the coset reducer act in every factor with one multiply.
        const n = qs.reduce((a, b) => a * b, 1);
        if (n > 2 ** 25) throw Error('Modulus too large for the packed action');
        const lift = (a) =>
            [0, 1, 2, 3].map((k) =>
                qs.reduce((r, q, i) => {
                    const t = n / q;
                    return (r + ((a[4 * i + k] * inverse(t % q, q)) % q) * t) % n;
                }, 0),
            );
        let at = 0;
        for (const [p, e] of powers) {
            const slice = chain.slice(at, at + 3 * e);
            const order = slice.reduce((a, s) => a * s.trans.size, 1);
            factors.push({ p, q: p ** e, order, generators: chain[at].generators.map(lift) });
            at += 3 * e;
        }
    }
    const size = chain.reduce((n, s) => n * BigInt(s.trans.size), 1n);
    const ambient = powers.reduce((n, [p, e]) => n * BigInt(p) ** BigInt(3 * e - 2) * (BigInt(p) ** 2n - 1n), 1n);
    const index = (ambient / size) * (2n ** BigInt(S.length + 1) / BigInt(K.classes));
    if (ambient % size || index > BigInt(Number.MAX_SAFE_INTEGER)) throw Error('Invalid or oversized index');
    return Number(index);
}

export function certifyLevels(gens, S, start, target) {
    const K = kernelZero(gens, S);
    let powers = start.map(([p, e]) => [p, Math.max(e, p === 2 ? 2 : 1)]);
    const measure = (a) => jointIndex(K, S, a);
    let index = measure(powers);
    for (const factor of powers) {
        const [p] = factor;
        if (target === index) break;
        for (;;) {
            factor[1]++;
            const next = measure(powers);
            if (next === index) {
                factor[1]--;
                break;
            }
            if (next % index) throw Error('Inconsistent lift at ' + p);
            index = next;
        }
    }
    if (target != null && target !== index) throw Error('Index mismatch ' + index + ' vs ' + target);
    // Remove redundant factors (including whole prime powers).
    for (const factor of powers) {
        while (factor[1]) {
            factor[1]--;
            if (measure(powers.filter((t) => t[1])) !== index) {
                factor[1]++;
                break;
            }
        }
    }
    return { index, powers: powers.filter((t) => t[1]) };
}

// d is the signed square-free determinant representative, D_d=diag(1,d).
// Write a coset as H_0 A D_d, A in SL2. For a letter X choose a kernel
// generator product T so det(T D_d X)=d' u^2, d' the least class mod H.
// A -> T A (D_d X D_d'^(-1)/u) then has determinant one.
function determinantNumber(c, S) {
    let d = c & 1 ? -1n : 1n;
    S.forEach((p, i) => {
        if (c & (2 << i)) d *= BigInt(p);
    });
    return d;
}
const det = ([a, b, c, d]) => a * d - b * c;
export function finiteAction(gens, S, powers, letters, index) {
    const K = kernelZero(gens, S),
        factors = [];
    if (jointIndex(K, S, powers, factors) !== index) throw Error('Finite image index mismatch');
    const n = factors.reduce((m, f) => m * f.q, 1),
        N = BigInt(n);
    const residue = (x) => Number(((x % N) + N) % N);
    const classes = [...K.reps.keys()];
    const least = (c) => Math.min(...classes.map((h) => c ^ h));
    const labels = Array.from({ length: 2 ** (S.length + 1) }, (_, i) => i).filter((d) => least(d) === d);
    const moves = labels.map((c) =>
        letters.map((X) => {
            const d = determinantNumber(c, S),
                k = c ^ detClass(X, S),
                next = least(k),
                e = determinantNumber(next, S);
            const T = K.reps.get(k ^ next);
            let sq = (det(T) * d * det(X)) / e,
                u = 1n;
            if (sq <= 0n) throw Error('Wrong sign');
            for (const prime of S) {
                const p = BigInt(prime);
                while (sq % (p * p) === 0n) {
                    sq /= p * p;
                    u *= p;
                }
            }
            if (sq !== 1n || det(T) * d * det(X) !== e * u * u) throw Error('Invalid square class');
            const a = BigInt(inverse(residue(u), n)),
                b = BigInt(inverse(residue(e), n));
            const R = [X[0] * a, X[1] * a * b, d * X[2] * a, d * X[3] * a * b];
            return [labels.indexOf(next), T.map(residue), R.map(residue)];
        }),
    );
    return { modulus: n, factors, moves };
}
