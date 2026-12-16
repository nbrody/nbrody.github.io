// Self-contained so a downloaded module needs neither the calculator nor GAP.
// The state of a coset is a determinant class and an SL2 matrix mod N.
// Reduce the latter on the left, one prime power at a time.
const mul = ([a, b, c, d], [e, f, g, h], n) => [
    (a * e + b * g) % n,
    (a * f + b * h) % n,
    (c * e + d * g) % n,
    (c * f + d * h) % n,
];
const adj = ([a, b, c, d], n) => [d, (n - b) % n, (n - c) % n, a];
const one = [1, 0, 0, 1];
function inverse(a, n) {
    let b = n,
        x = 1,
        y = 0;
    while (b) {
        const k = Math.floor(a / b);
        [a, b] = [b, a - k * b];
        [x, y] = [y, x - k * y];
    }
    if (a !== 1) throw Error('Nonprimitive column');
    return ((x % n) + n) % n;
}

// On primitive columns take orbits of the local image. For a fixed first
// column v, the possible second columns form a torsor for Z/q: w -> w+t v.
// Its stabilizer acts by translations. Schreier edges supply lifts of the
// translations, including their effect on the remaining prime powers.
function reducer({ p, q, order, generators }, n) {
    const orbit = new Int32Array(q * q),
        back = new Uint32Array(4 * q * q);
    const queue = new Uint32Array(q * q),
        orbits = [];
    const save = (i, id, a) => {
        orbit[i] = id;
        back.set(a, 4 * i);
    };
    const get = (i) => [back[4 * i], back[4 * i + 1], back[4 * i + 2], back[4 * i + 3]];
    const invs = generators.map((g) => adj(g, n));
    function explore(root) {
        const a = root % q,
            c = Math.floor(root / q),
            first = a % p !== 0;
        const iv = inverse(first ? a : c, q);
        const id = orbits.length + 1;
        let length = 1,
            step = q,
            generator = null;
        queue[0] = root;
        save(root, id, one);
        for (let i = 0; i < length; i++) {
            const v = queue[i],
                x = v % q,
                y = Math.floor(v / q),
                t = get(v);
            for (let j = 0; j < generators.length; j++) {
                const g = generators[j];
                const z = ((g[0] * x + g[1] * y) % q) + q * ((g[2] * x + g[3] * y) % q);
                if (!orbit[z]) {
                    save(z, id, mul(t, invs[j], n));
                    queue[length++] = z;
                } else if (step > 1) {
                    if (orbit[z] !== id) throw Error('Overlapping column orbits');
                    const u = mul(mul(get(z), g, n), adj(t, n), n);
                    // For a unit a use w=(0,1/a), otherwise w=(-1/c,0).
                    const k = (((((first ? u[1] : n - u[2]) % q) * iv) % q) * iv) % q;
                    if (k % step) {
                        let d = 1;
                        while (k % (d * p) === 0) d *= p;
                        step = d;
                        generator = { u, k };
                    }
                }
            }
        }
        if (length * (q / step) !== order) throw Error('Wrong column stabilizer order');
        const shifts = [one];
        if (generator) {
            const { u, k } = generator;
            let power = one;
            for (let j = 1; j < q / step; j++) {
                power = mul(power, u, n);
                shifts[(q - ((j * k) % q)) / step] = power;
            }
        }
        const data = { first, iv, step, shifts };
        orbits.push(data);
        return data;
    }
    return (A) => {
        const i = (A[0] % q) + q * (A[2] % q);
        const r = orbit[i] ? orbits[orbit[i] - 1] : explore(i);
        const B = mul(get(i), A, n);
        const t = ((B[r.first ? 1 : 3] % q) * r.iv) % q;
        return t < r.step ? B : mul(r.shifts[Math.floor(t / r.step)], B, n);
    };
}

// Symbols are involutions. Store one column per symbol, discover cosets in
// breadth-first order and remember the positive edge that discovered each.
export function actionTable(pres) {
    const {
        index,
        action: { modulus: n, factors, moves },
    } = pres;
    const reduce = factors.map((f) => reducer(f, n));
    const m = moves[0].length;
    let bins = 1;
    while (bins < index * 1.6) bins *= 2;
    const hash = new Uint32Array(bins),
        states = new Uint32Array(index * 5);
    const table = new Uint32Array(index * m),
        tree = new Uint32Array(index - 1);
    let size = 0;
    function register(d, A) {
        for (const normalize of reduce) A = normalize(A);
        const [a, b, c, e] = A;
        let h = d;
        for (const x of A) h = Math.imul(h ^ x, 16777619);
        h = (h ^ (h >>> 16)) & (bins - 1);
        while (hash[h]) {
            const i = hash[h] - 1,
                j = 5 * i;
            if (
                states[j] === d &&
                states[j + 1] === a &&
                states[j + 2] === b &&
                states[j + 3] === c &&
                states[j + 4] === e
            )
                return i;
            h = (h + 1) & (bins - 1);
        }
        if (size === index) throw Error('More cosets than the certified index');
        hash[h] = size + 1;
        states.set([d, a, b, c, e], 5 * size);
        return size++;
    }
    register(0, [1 % n, 0, 0, 1 % n]);
    // Store destinations plus one until construction is finished.
    for (let i = 0; i < size; i++) {
        const j = i * 5,
            A = [states[j + 1], states[j + 2], states[j + 3], states[j + 4]];
        const row = moves[states[j]];
        for (let x = 0; x < m; x++) {
            const k = i * m + x;
            if (table[k]) continue;
            const [d, L, R] = row[x],
                old = size;
            const y = register(d, mul(mul(L, A, n), R, n));
            if (y === old) tree[y - 1] = k + 1;
            if (table[y * m + x]) throw Error('Inconsistent involution');
            table[k] = y + 1;
            table[y * m + x] = i + 1;
        }
    }
    if (size !== index) throw Error('Too few cosets');
    for (let i = 0; i < table.length; i++) table[i]--;
    return { table, tree, m };
}

export function indexedSchreier({ lambda, pres }) {
    const { table, tree, m } = actionTable(pres);
    const { index, extension, nGenerators, nRelators } = pres;
    const rules = lambda.relators;
    function walk(i, w) {
        const letters = [];
        for (const x of w) {
            const k = i * m + x - 1;
            letters.push(k + 1);
            i = table[k];
        }
        return { i, letters };
    }
    function loop(i, w) {
        const path = walk(i, w);
        if (path.i !== i) throw Error('Word does not close');
        return path.letters;
    }
    const inv = (w) =>
        w
            .slice()
            .reverse()
            .map((x) => -x);
    const u = nGenerators;
    const gamma = pres.inputWords.map((w, j) => [...(extension?.odd[j] ? [u] : []), ...loop(0, w)]);
    const extra = extension
        ? [
              [u, u, ...inv(loop(0, extension.square))],
              ...extension.pairs.map(([w, v]) => [u, ...loop(0, w), -u, ...inv(loop(0, v))]),
          ]
        : [];
    function relator(k) {
        if (!Number.isSafeInteger(k) || k < 0 || k >= nRelators) throw RangeError('No such relator');
        if (k < tree.length) return [tree[k]];
        k -= tree.length;
        if (k >= index * rules.length) return extra[k - index * rules.length];
        return loop(Math.floor(k / rules.length), rules[k % rules.length]);
    }
    // The BFS edge entering coset i is precisely tree[i-1]. Recover
    // the two transversal words without storing a matrix per coset.
    function transversal(i) {
        const w = [];
        while (i) {
            const k = tree[i - 1] - 1;
            w.push(k % m);
            i = Math.floor(k / m);
        }
        return w.reverse();
    }
    const times = ([a, b, c, d], [e, f, g, h]) => [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
    const inverseMatrix = ([a, b, c, d]) => [d, -b, -c, a];
    const frame = pres.frame.map(BigInt);
    const basis = lambda.gens.map((g) => g.M.map(BigInt));
    function generatorMatrix(x) {
        if (!Number.isInteger(x) || x < 1 || x > nGenerators) throw RangeError('No such generator');
        let A;
        if (extension && x === u) A = extension.matrix.map(BigInt);
        else {
            const i = Math.floor((x - 1) / m),
                j = table[x - 1];
            const evalPath = (k) => transversal(k).reduce((a, y) => times(a, basis[y]), [1n, 0n, 0n, 1n]);
            A = times(times(evalPath(i), basis[(x - 1) % m]), inverseMatrix(evalPath(j)));
        }
        const B = times(times(frame, A), inverseMatrix(frame));
        let h = 0n;
        for (let v of B) while (v) [h, v] = [v, h % v];
        if (B.find((v) => v !== 0n) < 0n !== h < 0n) h = -h;
        return B.map((v) => v / h);
    }
    return { table, tree, m, gamma, extra, relator, generatorMatrix, nGenerators, nRelators };
}

// Check every rule at every coset without building a list of subgroup words.
export function verifyAction(data) {
    const { table, m } = indexedSchreier(data);
    for (const w of data.lambda.relators) {
        for (let i = 0; i < data.pres.index; i++) {
            let j = i;
            for (let k = 0; k < w.length; k++) j = table[j * m + w[k] - 1];
            if (j !== i) throw Error('Ambient relation moves coset ' + i);
        }
    }
}
