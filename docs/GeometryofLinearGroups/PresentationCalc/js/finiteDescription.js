// A short description of a *known* finite-index subgroup H in L.
// Find objects fixed by the generators of H, then count the orbit of
// their tuple under L. Equality with [L:H] proves the converse. Counting
// jointly matters even for distinct primes (e.g. determinant characters).
const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];
const mod = (a, p) => ((a % p) + p) % p;
const reduce = (x, p) => mod(Number(BigInt(x) % BigInt(p)), p);
const det = ([a, b, c, d]) => a * d - b * c;
const evaluate = (coeffs, x, p) => coeffs.reduceRight((a, c) => mod(a * x + c, p), 0);

// Evaluate in the power basis, only when this gives a map on the whole
// ring of integers. Verify the multiplication table on the integral basis.
function residue(F, p, r, inv) {
    if (!F) return (x) => reduce(x, p);
    const values = [];
    for (let i = 0; i < F.n; i++) {
        const c = F.toA(F.unit(i));
        if (c.some((t) => !reduce(t.d, p))) return null;
        values.push(
            evaluate(
                c.map((t) => (reduce(t.n, p) * inv[reduce(t.d, p)]) % p),
                r,
                p,
            ),
        );
    }
    const read = (v) => v.reduce((a, t, i) => (a + reduce(t, p) * values[i]) % p, 0);
    if (read(F.one()) !== 1) return null;
    for (let i = 0; i < F.n; i++) for (let j = 0; j < F.n; j++) if (read(F.C[i][j]) !== (values[i] * values[j]) % p) return null;
    return read;
}

// p denotes infinity. A pairing is stored as the sorted list of sorted pairs.
function action(p, inv, [a, b, c, d]) {
    return Array.from({ length: p + 1 }, (_, x) => {
        const u = x === p ? a : (a * x + b) % p,
            v = x === p ? c : (c * x + d) % p;
        return v ? (u * inv[v]) % p : p;
    });
}
const pair = (x, y) => (x < y ? [x, y] : [y, x]);
function patterns(p, perms) {
    const line = Array.from({ length: p + 1 }, (_, i) => i);
    const fixed = line.filter((x) => perms.every((g) => g[x] === x));
    if (fixed.length === p + 1) return [{ kind: 'identity', start: [0, 1, p] }];
    if (fixed.length) return fixed.map((x) => ({ kind: 'point', start: [x] }));
    // Orbits of size two, and small invariant subsets.
    const unseen = new Set(line),
        orbits = [];
    for (const x of unseen) {
        const orbit = new Set([x]);
        for (const y of orbit) for (const g of perms) orbit.add(g[y]);
        for (const y of orbit) unseen.delete(y);
        orbits.push([...orbit].sort((a, b) => a - b));
    }
    const found = orbits.filter((A) => A.length <= Math.min(6, (p + 1) / 2)).map((start) => ({ kind: 'set', start }));
    // In particular the exceptional S4 in PGL2(F5) preserves a matching.
    if (p > 2 && p <= 13)
        for (let y = 1; y <= p; y++) {
            const mate = new Map(),
                pairs = [[0, y]];
            mate.set(0, y);
            mate.set(y, 0);
            let ok = true;
            for (const [a, b] of pairs)
                for (const g of perms) {
                    const x = g[a],
                        z = g[b];
                    if (mate.has(x) || mate.has(z)) {
                        if (mate.get(x) !== z) ok = false;
                        continue;
                    }
                    pairs.push(pair(x, z));
                    mate.set(x, z);
                    mate.set(z, x);
                }
            if (ok && mate.size === p + 1) found.push({ kind: 'pairs', start: pairs.sort((a, b) => a[0] - b[0]) });
        }
    return found;
}
// If the reduced matrices commute linearly, test for membership in
// their centralizer. Conjugate an actual matrix, not its projective class.
function centralizer(p, inv, mats, n) {
    const x = mats.slice(0, n).find(([a, b, c, d]) => b || c || a !== d);
    if (!x) return null;
    const [a, b, c, d] = x,
        u = inv[b || c || mod(d - a, p)];
    const start = [0, (b * u) % p, (c * u) % p, mod((d - a) * u, p)];
    const ops = mats.map(([a, b, c, d]) => ({ p, a, b, c, d, k: inv[mod(a * d - b * c, p)] }));
    if (!ops.slice(0, n).every((g) => move('commute', start, g).every((v, i) => v === start[i]))) return null;
    return { kind: 'commute', start, generators: ops.slice(n) };
}
function move(kind, x, g) {
    if (kind === 'commute') {
        const { p, a, b, c, d, k } = g,
            [u, v, w, t] = x;
        const A = a * u + b * w,
            B = a * v + b * t,
            C = c * u + d * w,
            D = c * v + d * t;
        return [A * d - B * c, B * a - A * b, C * d - D * c, D * a - C * b].map((z) => mod(z * k, p));
    }
    if (kind === 'character') return x ^ g;
    if (kind === 'pairs') return x.map(([a, b]) => pair(g[a], g[b])).sort((a, b) => a[0] - b[0]);
    const y = x.map((i) => g[i]);
    return kind === 'set' ? y.sort((a, b) => a - b) : y;
}
function orbit(tests, n, limit, budget) {
    const initial = tests.map((t) => t.start),
        q = [initial],
        seen = new Set([JSON.stringify(initial)]);
    for (const x of q)
        for (let i = 0; i < n; i++) {
            if ((budget.left -= tests.length) < 0) return null;
            const y = tests.map((t, j) => move(t.kind, x[j], t.generators[i])),
                key = JSON.stringify(y);
            if (seen.has(key)) continue;
            if (q.length === limit) return null;
            q.push(y);
            seen.add(key);
        }
    return q.length;
}

// Relations among characters on the inputs, restricted to the ambient
// generators. Keep a basis, preferring the earliest (simplest) tests.
function characters(chars, n) {
    const pivots = new Map(),
        tests = [];
    for (let i = 0; i < chars.length; i++) {
        let mask = chars[i].bits.reduceRight((a, v) => 2n * a + BigInt(v), 0n),
            terms = 1n << BigInt(i);
        while (mask) {
            const bit = mask & -mask,
                old = pivots.get(bit);
            if (!old) {
                pivots.set(bit, { mask, terms });
                if (bit >= 1n << BigInt(n)) {
                    const factors = chars.filter((_, j) => (terms >> BigInt(j)) & 1n).map((c) => c.factor);
                    tests.push({
                        kind: 'character',
                        start: 0,
                        factors,
                        generators: chars[i].bits.slice(n).map((_, j) => Number((mask >> BigInt(n + j)) & 1n)),
                    });
                }
                break;
            }
            mask ^= old.mask;
            terms ^= old.terms;
        }
    }
    return tests;
}

function find({ index, inputs, basis, S = [], F = null, reflected = false }) {
    if (
        !Number.isSafeInteger(index) ||
        index <= 1 ||
        index > 20000 ||
        !inputs.length ||
        !basis.length ||
        inputs.length + basis.length > 100
    )
        return null;
    const rows = inputs.concat(basis).map((M) => (F ? M.flat() : M)),
        n = inputs.length;
    const norms = F ? rows.map(([a, b, c, d]) => F.norm(F.sub(F.mul(a, d), F.mul(b, c)))) : rows.map(det);
    if (norms.some((x) => !x)) return null;
    const chars = [{ factor: { kind: F ? 'normSign' : 'sign' }, bits: norms.map((x) => Number(x < 0n)) }];
    const inverted = new Set(S.map(String));
    if (!F)
        for (const l of inverted) {
            const p = BigInt(l);
            if (p < 2n) return null;
            chars.push({
                factor: { kind: 'valuation', p: l },
                bits: norms.map((x) => {
                    let b = 0;
                    while (x % p === 0n) {
                        b ^= 1;
                        x /= p;
                    }
                    return b;
                }),
            });
        }
    const local = [],
        other = [];
    for (const p of primes) {
        if (inverted.has(String(p))) continue;
        const inv = [0, 1];
        for (let j = 2; j < p; j++) inv[j] = mod(-Math.floor(p / j) * inv[p % j], p);
        const poly = F ? F.F.map((x) => reduce(x, p)) : null;
        if (F && poly.at(-1) !== 1) continue;
        for (let r = 0; r < (F ? p : 1); r++) {
            if (F && evaluate(poly, r, p)) continue;
            const read = residue(F, p, r, inv);
            if (!read) continue;
            const mats = rows.map((M) => M.map(read));
            if (mats.some((M) => !mod(det(M), p))) continue;
            const place = F ? { p, r: mod(reflected ? -r : r, p) } : { p };
            const perms = mats.map((M) => action(p, inv, M));
            const fixed = patterns(p, perms.slice(0, n));
            if (!fixed.length || fixed[0].kind === 'pairs') {
                const t = centralizer(p, inv, mats, n);
                if (t) local.push({ ...t, ...place });
            }
            for (const t of fixed) local.push({ ...t, ...place, generators: perms.slice(n) });
            if (F && p > 2) {
                const squares = new Set(inv.slice(1).map((x) => (x * x) % p));
                (fixed.length || local.at(-1)?.p === p ? chars : other).push({
                    factor: { kind: 'square', ...place },
                    bits: mats.map((M) => Number(!squares.has(mod(det(M), p)))),
                });
            }
        }
    }
    // Prefer characters at places already needed, then individual square tests.
    other.sort((a, b) => Number(a.bits.slice(0, n).includes(1)) - Number(b.bits.slice(0, n).includes(1)));
    const tests = characters(chars.concat(other), n);
    const candidates = F ? [...local, ...tests] : [...tests, ...local];
    const chosen = [],
        sizes = [],
        budget = { left: 1500000 };
    let size = 1;
    for (const t of candidates) {
        const m = orbit([...chosen, t], basis.length, index, budget);
        if (!m || index % m) return null;
        if (m === size) continue;
        size = m;
        chosen.push(t);
        sizes.push(m);
        if (size === index) return { rules: chosen.map(({ generators, ...rule }) => rule), sizes };
    }
    return null;
}
export function finiteDescription(data) {
    // Optional recognition must never discard a completed coset enumeration.
    try {
        return find(data);
    } catch {
        return null;
    }
}
