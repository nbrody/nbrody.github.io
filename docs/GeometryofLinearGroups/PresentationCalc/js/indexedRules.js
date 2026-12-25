// Standalone module for indexed arithmetic presentations. All indices are zero based.
const babs = (a) => (a < 0n ? -a : a);
function egcd(a, b) {
    let i = 1n,
        j = 0n;
    while (b) {
        const q = a / b;
        [a, b] = [b, a % b];
        [i, j] = [j, i - q * j];
    }
    return a < 0n ? [-a, -i] : [a, i];
}
const bgcd = (a, b) => egcd(a, b)[0];
const adj = ([a, b, c, d]) => [d, -b, -c, a];
const rawMul = ([a, b, c, d], [e, f, g, h]) => [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
const inverse = (w) =>
    w
        .slice()
        .reverse()
        .map(([a, n]) => [a, -n]);
const x = (n) => [['x', n]],
    y = (n) => [['y', n]];
const S = (m) => [...x(m), ...y(-1n), ...x(m)];
const scale = (w, a, b) => w.map(([g, n]) => [g, n * (g === 'x' ? a : b)]);
function simplify(w) {
    const a = [];
    for (let [g, n] of w) {
        if (a.at(-1)?.[0] === g) n += a.pop()[1];
        if (n) a.push([g, n]);
    }
    return a;
}
// diag(1/m,m) conjugates U(t) to U(t/m²).
function upper(a, b, m) {
    if (!b) throw Error('Zero denominator');
    if ((a * m) % b === 0n) return x((a * m) / b);
    const h = [...x(1n), ...y(-m), ...x(1n), ...inverse(S(m))];
    const w = [];
    let d = babs(b) / bgcd(a, b);
    while (d > 1n) {
        const g = bgcd(d, m * m);
        if (g === 1n) throw Error('Denominator outside the localization');
        w.push(...h);
        d /= g;
        a *= m * m;
    }
    return [...w, ...x((a * m) / b), ...inverse(w)];
}
// Word in U(1/m),L(1) for [a b; c d]/r with determinant one.
function previous([a, b, c, d], r, m) {
    if (a * d - b * c !== r * r) throw Error('Incorrect edge determinant');
    const w = [];
    while (c) {
        const n = a / c;
        w.push(...x(n * m), ...S(m));
        [a, b, c, d] = [c, d, n * c - a, n * d - b];
    }
    // diag(t,1/t)=U(t)L(-1/t)U(t)S^-1 and L(-s)=S U(s) S^-1.
    const t = upper(a, r, m);
    if (a !== r && a !== -r) w.push(...t, ...S(m), ...upper(r, a, m), ...inverse(S(m)), ...t, ...inverse(S(m)));
    w.push(...upper(b, a, m));
    return w;
}
const mod = (a, p) => ((a % p) + p) % p;
function act([a, b, c, d], z, p) {
    const u = z === p ? a : a * z + b,
        v = z === p ? c : c * z + d;
    if (v % p === 0n) return p;
    return mod(u * egcd(v, p)[1], p);
}
const rep = (z, p) => (z === p ? [1n, 0n, 0n, 1n] : [z, -1n, 1n, 0n]);
function edge(m, p, i) {
    // At the first prime use T,S instead. Only the wrap T step and
    // the S steps at nonzero finite residues need relations.
    const first = m === 1n;
    const horizontal = first ? i === 0n : i <= p;
    const z = first ? (horizontal ? p - 1n : i) : i % (p + 1n);
    const g = horizontal ? [m, 1n, 0n, m] : first ? [0n, -1n, 1n, 0n] : [1n, 0n, 1n, 1n],
        r = horizontal ? m : 1n;
    const k = act(g, z, p);
    const [a, b, c, d] = rawMul(adj(rep(k, p)), rawMul(g, rep(z, p)));
    if (c % p) throw Error('Edge does not fix infinity');
    const u = (v) => (v === p ? [] : [...x(m * v), ...S(m)]);
    const left = [...inverse(u(k)), ...(horizontal ? x(1n) : first ? S(1n) : y(1n)), ...u(z)];
    const right = previous([a, p * b, c / p, d], r, m);
    return [...scale(left, p, 1n), ...scale(inverse(right), 1n, p)];
}

// Prime factors must be supplied with a proof or known to be prime by the
// caller. The calculator separately certifies them by bounded trial division.
export function indexedPSL(N, verifiedPrimes, orientation = 1n) {
    if (N < 1n || babs(orientation) !== 1n) throw Error('Bad parameter');
    let rest = N,
        m = 1n,
        count = 2n;
    const stages = [];
    for (const p of verifiedPrimes) {
        if (p < 2n || rest % p) throw Error('Invalid factor list');
        while (rest % p === 0n) rest /= p;
        stages.push({ p, m, before: count });
        count = 2n * count + (m === 1n ? p : 2n * (p + 1n));
        m *= p;
    }
    if (rest !== 1n) throw Error('Missing factor');
    const extra = N !== m;
    const size = count + (extra ? 1n : 0n);
    function relator(i) {
        if (typeof i !== 'bigint' || i < 0n || i >= size) throw RangeError('Invalid relation number');
        let a = N / m,
            b = orientation;
        const finish = (w) => simplify(scale(w, a, b));
        if (i === count) return simplify([...x(-1n), ...finish(upper(1n, N, m))]);
        for (let j = stages.length - 1; j >= 0; j--) {
            const { p, m: old, before } = stages[j];
            if (i < before) a *= p;
            else if (i < 2n * before) {
                i -= before;
                b *= p;
            } else return finish(edge(old, p, i - 2n * before));
        }
        const s = S(1n),
            st = [...s, ...x(1n)];
        return finish(i === 0n ? [...s, ...s] : [...st, ...st, ...st]);
    }
    return { N, primes: [...verifiedPrimes], orientation, count: size, relator };
}

// This part also runs on its own in a downloaded presentation.
export function indexedRules(data) {
    const N = BigInt(data.N),
        primes = data.primes.map(BigInt),
        [i, j] = data.pair;
    const base = indexedPSL(N, primes, BigInt(data.orientation));
    const count = base.count + BigInt(data.tail.length);
    function relator(idx) {
        if (typeof idx !== 'bigint' || idx < 0n || idx >= count) throw RangeError('Invalid relation number');
        if (idx < base.count) return base.relator(idx).map(([g, n]) => [g === 'x' ? i : j, n]);
        return data.tail[Number(idx - base.count)].map(([g, n]) => [g, BigInt(n)]);
    }
    return { count, relator };
}
export { inverse, x, y, S, upper, previous, simplify };
