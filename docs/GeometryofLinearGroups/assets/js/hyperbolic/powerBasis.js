/** Exact power-basis arithmetic shared by Presentation Calculator and Poincaré.
 * Coefficients and the common denominator stay integral. No roots or embeddings
 * are needed for these operations. Polynomials are monic, low order first. */
const babs = x => x < 0n ? -x : x;
const bgcd = (a,b) => { a=babs(a); b=babs(b); while (b) [a,b]=[b,a%b]; return a; };

/** ℤ[w] and ℚ(w) for a monic integer polynomial P (low → high). Elements: BigInt coefficient vectors. */
export function field(P) {
    const d = P.length - 1;
    const reduce = (r) => {
        r = r.slice();
        for (let k = r.length - 1; k >= d; k--) { const c = r[k]; if (c === 0n) continue; for (let j = 0; j < d; j++) r[k - d + j] -= c * P[j]; r[k] = 0n; }
        while (r.length < d) r.push(0n);
        return r.slice(0, d);
    };
    const mul = (a, b) => { const r = Array(2 * d - 1).fill(0n); for (let i = 0; i < d; i++) if (a[i]) for (let j = 0; j < d; j++) r[i + j] += a[i] * b[j]; return reduce(r); };
    const add = (a, b) => a.map((x, i) => x + b[i]);
    const sub = (a, b) => a.map((x, i) => x - b[i]);
    const scale = (a, k) => a.map((x) => x * k);
    const isZero = (a) => a.every((x) => x === 0n);
    const zero = Array(d).fill(0n), one = zero.map((_, i) => (i === 0 ? 1n : 0n)), wv = zero.map((_, i) => (i === 1 ? 1n : 0n));
    /** the matrix of multiplication by a (columns: a·w^j) */
    const mulMatrix = (a) => { const cols = []; let x = one; for (let j = 0; j < d; j++) { cols.push(mul(a, x)); x = mul(x, wv); } return cols; };
    /** x / y as a rational vector [nums, den] (solve over ℚ by fraction-free elimination) */
    const divide = (x, y) => {
        const C = mulMatrix(y);
        const M = Array.from({ length: d }, (_, r) => C.map((c) => c[r]).concat([x[r]]));
        // Bareiss
        let prev = 1n;
        for (let k = 0; k < d; k++) {
            let p = k; while (p < d && M[p][k] === 0n) p++;
            if (p === d) throw new Error('divide by zero');
            [M[k], M[p]] = [M[p], M[k]];
            for (let i = k + 1; i < d; i++) {
                for (let j = k + 1; j <= d; j++) M[i][j] = (M[i][j] * M[k][k] - M[i][k] * M[k][j]) / prev;
                M[i][k] = 0n;
            }
            prev = M[k][k];
        }
        // back substitution with rationals [n, m]
        const q = Array(d);
        for (let i = d - 1; i >= 0; i--) {
            let n = M[i][d], m = 1n;
            for (let j = i + 1; j < d; j++) { const [qn, qm] = q[j]; n = n * qm - M[i][j] * qn * m; m *= qm; }
            const den = M[i][i] * m, g = bgcd(n, den) || 1n;
            q[i] = den < 0n ? [-n / g, -den / g] : [n / g, den / g];
        }
        const L = q.reduce((l, [, m]) => (l / bgcd(l, m)) * m, 1n);
        return { num: q.map(([n, m]) => n * (L / m)), den: L };
    };
    return { d, mul, add, sub, scale, isZero, zero, one, w: wv, divide };
}

export function powerBasis(polyIn) {
    const poly = polyIn.map(BigInt);
    const d = poly.length - 1;
    if (poly[d] !== 1n) throw new Error('the field polynomial must be monic');
    const Z = field(poly);
    const norm = (n, q) => {
        if (q < 0n) { n = n.map((x) => -x); q = -q; }
        const g = n.reduce((s, x) => bgcd(s, x), q);
        return g > 1n ? { n: n.map((x) => x / g), q: q / g } : { n, q };
    };
    const el = (n, q = 1n) => norm(n.map(BigInt), BigInt(q));
    const rat = (a, b = 1n) => el(Array.from({ length: d }, (_, i) => (i === 0 ? BigInt(a) : 0n)), BigInt(b));
    const zero = rat(0n), one = rat(1n);
    const isZero = (x) => x.n.every((c) => c === 0n);
    const add = (x, y) => norm(x.n.map((c, i) => c * y.q + y.n[i] * x.q), x.q * y.q);
    const neg = (x) => ({ n: x.n.map((c) => -c), q: x.q });
    const sub = (x, y) => add(x, neg(y));
    const mul = (x, y) => norm(Z.mul(x.n, y.n), x.q * y.q);
    const inv = (x) => {
        if (isZero(x)) throw new Error('division by zero');
        if (d === 1) return norm([x.q], x.n[0]);
        const r = Z.divide(Z.one, x.n);                 // 1 / x.n
        return norm(r.num.map((c) => c * x.q), r.den);
    };
    const div = (x, y) => mul(x, inv(y));
    const eq = (x, y) => x.q === y.q && x.n.every((c, i) => c === y.n[i]);
    const isRat = (x) => x.n.every((c, i) => i === 0 || c === 0n);
    const pow = (x, e) => {
        e = BigInt(e);
        if (e < 0n) { x = inv(x); e = -e; }
        let r = one, b = x;
        while (e > 0n) { if (e & 1n) r = mul(r, b); e >>= 1n; if (e) b = mul(b, b); }
        return r;
    };
    const key = (x) => `${x.n.join(',')}/${x.q}`;
    return {poly,d,Z,norm,el,rat,zero,one,isZero,add,neg,sub,mul,inv,div,eq,isRat,pow,key};
}
