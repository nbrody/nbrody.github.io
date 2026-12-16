// Power folding with a marking. Compare Markus Lohrey,
// "Subgroup Membership in GL(2,Z)", §3 (see the accompanying proof).
// A directed edge u --w--> v carries a word for lift(u) w lift(v)^-1.
// Signed references into a product/power circuit keep these words small.
import { egcd } from './intlin.js';

const flip = (w) =>
    Array.from(w)
        .reverse()
        .map((x) => (x === x.toUpperCase() ? x.toLowerCase() : x.toUpperCase()))
        .join('');
const backwards = (e) => ({ a: e.b, b: e.a, w: flip(e.w), n: e.n, id: -e.id });
const check = (ok) => {
    if (!ok) throw Error('Inconsistent compressed fold');
};

export class Circuit {
    constructor(k) {
        this.nodes = [null];
        for (let i = 1; i <= k; i++) this.nodes.push({ letter: i });
    }
    prod(...ids) {
        const args = [];
        for (const i of ids)
            if (i) {
                if (args.at(-1) === -i) args.pop();
                else args.push(i);
            }
        if (args.length < 2) return args[0] || 0;
        this.nodes.push({ args });
        return this.nodes.length - 1;
    }
    power(id, n) {
        if (!n || !id) return 0;
        if (n < 0n) return -this.power(id, -n);
        if (n === 1n) return id;
        this.nodes.push({ base: id, exp: n.toString() });
        return this.nodes.length - 1;
    }
}

// Use the least rotation up to inversion. All the cyclic parts here have
// length one or two and are primitive. A shift contributes a conjugator.
function normalize(w, n) {
    if (n < 0n) return normalize(flip(w), -n);
    const stack = [];
    for (const a of w) {
        if (stack.at(-1) === flip(a)) stack.pop();
        else stack.push(a);
    }
    let h = '';
    while (stack.length > 1 && stack[0] === flip(stack.at(-1))) {
        h += stack.shift();
        stack.pop();
    }
    w = stack.join('');
    if (!w || n === 0n) return [];
    check(w.length <= 2 && (w.length === 1 || w[0] !== w[1]));
    let best = w,
        sign = 1n,
        tail = '';
    for (const s of [1n, -1n]) {
        const v = s === 1n ? w : flip(w);
        for (let i = 0; i < v.length; i++) {
            const rot = v.slice(i) + v.slice(0, i);
            if (rot < best) {
                best = rot;
                sign = s;
                tail = v.slice(0, i);
            }
        }
    }
    h += tail;
    const letters = (s) => Array.from(s, (x) => ({ w: x, n: 1n }));
    return [...letters(h), { w: sign === 1n ? best : flip(best), n }, ...letters(flip(h))];
}
const gamma = 10; // twice (alpha + 2 alpha - 1), alpha = 2
const isShort = (e) => e.n === 1n && e.w.length === 1;
const key = (a, x) => a + ':' + x;

export function powerFold(words) {
    const program = new Circuit(words.length);
    const cat = (...args) => program.prod(...args);
    let edges = [],
        next = 1,
        rounds = 0;
    function path(a, b, w, id) {
        for (let i = 0; i < w.length; i++) {
            const end = i === w.length - 1;
            const v = end ? b : next++;
            edges.push({ a, b: v, w: w[i], n: 1n, id: end ? id : 0 });
            a = v;
        }
    }
    function add(a, b, w, n, id) {
        if (n < BigInt(gamma)) path(a, b, w.repeat(Number(n)), id);
        else if (w < flip(w)) edges.push({ a, b, w, n, id });
        else edges.push({ a: b, b: a, w: flip(w), n, id: -id });
    }
    words.forEach((W, i) => {
        const blocks = W.flatMap(([w, n]) => normalize(w, n));
        let a = 0;
        blocks.forEach(({ w, n }, j) => {
            const last = j === blocks.length - 1,
                b = last ? 0 : next++;
            add(a, b, w, n, last ? i + 1 : 0);
            a = b;
        });
    });
    const initial = edges.length;
    const budget = next + edges.reduce((s, e) => s + (isShort(e) ? 1 : 40), 0);
    const roundBound = 1 + (budget + 1) * (4 * budget + 1);
    // c represents lift(u) lift(v)^-1. Keep the base vertex fixed.
    function merge(u, v, c) {
        if (u === v) return;
        if (!u) return merge(v, u, -c);
        for (const e of edges) {
            if (e.a === u) {
                e.a = v;
                e.id = cat(-c, e.id);
            }
            if (e.b === u) {
                e.b = v;
                e.id = cat(e.id, c);
            }
        }
    }
    function shortFold() {
        for (;;) {
            const adj = new Map();
            let dup = false;
            for (const e of edges)
                if (isShort(e)) {
                    for (const x of [e, backwards(e)]) {
                        const k = key(x.a, x.w),
                            old = adj.get(k);
                        if (old) {
                            edges.splice(edges.indexOf(e), 1);
                            merge(x.b, old.b, cat(-x.id, old.id));
                            dup = true;
                            break;
                        }
                        adj.set(k, x);
                    }
                    if (dup) break;
                }
            if (!dup) return adj;
        }
    }
    // Collapse one conflicting component of p-powers to a line or circle.
    // Include all complete p-paths through short edges as unit constraints.
    function periodFold(p, short) {
        const adj = new Map(),
            real = edges.filter((e) => e.w === p && !isShort(e));
        let root;
        const link = (e) => {
            const list = adj.get(e.a) || [];
            if (list.some((x) => x.n > 0n === e.n > 0n)) root = e.a;
            list.push(e);
            adj.set(e.a, list);
        };
        function pair(e, realEdge) {
            link({ ...e, realEdge });
            link({ a: e.b, b: e.a, n: -e.n, id: -e.id, realEdge });
        }
        for (const e of real) pair(e, true);
        for (const e of short.values())
            if (e.w === p[0]) {
                const f = p.length === 1 ? e : short.get(key(e.b, p[1]));
                if (f) pair({ a: e.a, b: f.b, n: 1n, id: p.length === 1 ? e.id : cat(e.id, f.id) }, false);
            }
        if (root === undefined) return false;
        const pos = new Map([[root, 0n]]),
            tags = new Map([[root, 0]]);
        let g = 0n,
            loop = 0;
        for (const [v, t] of pos)
            for (const e of adj.get(v)) {
                const d = t + e.n;
                if (!pos.has(e.b)) {
                    pos.set(e.b, d);
                    tags.set(e.b, cat(tags.get(v), e.id));
                } else {
                    const delta = d - pos.get(e.b);
                    if (delta && (!g || delta % g)) {
                        const [h, i, j] = egcd(g, delta);
                        const cycle = cat(tags.get(v), e.id, -tags.get(e.b));
                        loop = cat(program.power(loop, i), program.power(cycle, j));
                        g = h;
                    }
                }
            }
        const between = (a, b, n) => {
            const d = n + pos.get(a) - pos.get(b);
            check(g ? d % g === 0n : !d);
            return cat(-tags.get(a), program.power(loop, g ? d / g : 0n), tags.get(b));
        };
        const coord = new Map();
        for (const [v, t] of pos) {
            const x = g ? ((t % g) + g) % g : t;
            if (coord.has(x)) {
                const u = coord.get(x);
                merge(v, u, between(v, u, 0n));
                return true;
            }
            coord.set(x, v);
        }
        edges = edges.filter((e) => e.w !== p || isShort(e) || !pos.has(e.a));
        const xs = [...coord.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
        for (let j = 0; j < xs.length; j++) {
            if (!g && j === xs.length - 1) break;
            const x = xs[j],
                y = xs[j + 1] ?? xs[0] + g,
                a = coord.get(x),
                b = coord.get(g ? y % g : y);
            if (adj.get(a).some((e) => !e.realEdge && e.n === 1n)) continue;
            add(a, b, p, y - x, between(a, b, y - x));
        }
        return true;
    }
    while (true) {
        rounds++;
        const short = shortFold();
        const periods = new Set(edges.filter((e) => !isShort(e)).map((e) => e.w));
        if (![...periods].some((p) => periodFold(p, short))) break;
    }
    // Protected interiors (weak-to-strong folding). Expose five periods
    // at either end, then finish with ordinary short folds.
    const weak = edges;
    edges = [];
    for (const e of weak) {
        if (isShort(e)) {
            edges.push(e);
            continue;
        }
        const a = next++,
            b = e.n === 10n ? a : next++;
        path(e.a, a, e.w.repeat(5), 0);
        if (a !== b) edges.push({ a, b, w: e.w, n: e.n - 10n, id: 0 });
        path(b, e.b, e.w.repeat(5), e.id);
    }
    shortFold();
    const out = new Map();
    for (const e of edges)
        for (const x of [e, backwards(e)]) {
            const k = key(x.a, x.w[0]);
            check(!out.has(k));
            out.set(k, x);
        }
    // Read the non-tree edges of the immersion as a free basis.
    const tree = new Map([[0, 0]]),
        byVertex = new Map();
    edges.forEach((e, i) => {
        e.index = i + 1;
        for (const x of [e, { ...backwards(e), index: -e.index }]) {
            if (!byVertex.has(x.a)) byVertex.set(x.a, []);
            byVertex.get(x.a).push(x);
        }
    });
    const spanning = new Set(),
        basis = [],
        names = new Map();
    for (const [v, u] of tree)
        for (const e of byVertex.get(v) || [])
            if (!tree.has(e.b)) {
                tree.set(e.b, cat(u, e.id));
                spanning.add(Math.abs(e.index));
            }
    for (const e of edges)
        if (!spanning.has(e.index)) {
            basis.push(cat(tree.get(e.a), e.id, -tree.get(e.b)));
            names.set(e.index, basis.length);
        }
    check(tree.size + basis.length === edges.length + 1);
    const steps = new Map();
    for (const [v, list] of byVertex)
        for (const e of list) {
            const id = (names.get(Math.abs(e.index)) || 0) * Math.sign(e.index);
            steps.set(key(v, e.w[0]), { ...e, id });
        }
    const index = edges.every(isShort) && steps.size === 4 * tree.size ? tree.size : null;
    const outputs = new Circuit(basis.length);
    const rewrite = (W) => readReduced(steps, W, outputs);
    return {
        rank: basis.length,
        basis,
        index,
        program,
        outputs,
        rewrite,
        stats: { rounds, roundBound, initial, edges: edges.length, vertices: tree.size },
    };
}

// Compare periodic strings by looking at at most two letters. Offsets
// and lengths are always BigInts, also in the middle of an edge.
const letter = (w, i) => w[Number(i % BigInt(w.length))];
function reduced(W) {
    const stack = [];
    for (const [w, n] of W)
        for (const b of normalize(w, n)) {
            const r = { w: b.w, start: 0n, len: BigInt(b.w.length) * b.n };
            while (stack.length && r.len) {
                const t = stack.at(-1);
                let count = t.len < r.len ? t.len : r.len;
                for (let j = 0n; j < 2n && j < count; j++)
                    if (letter(t.w, t.start + t.len - 1n - j) !== flip(letter(r.w, r.start + j))) {
                        count = j;
                        break;
                    }
                if (!count) break;
                r.start += count;
                r.len -= count;
                t.len -= count;
                if (!t.len) stack.pop();
            }
            if (r.len) stack.push(r);
        }
    return stack;
}
function readReduced(steps, W, outputs) {
    let v = 0,
        e = null,
        offset = 0n,
        total = 0;
    for (const { w, start, len } of reduced(W)) {
        const seen = new Map(),
            path = [];
        let i = 0n;
        while (i < len) {
            if (!e) {
                const state = key(v, Number((start + i) % BigInt(w.length)));
                const last = seen.get(state);
                if (last) {
                    const d = i - last.i,
                        q = (len - i) / d;
                    if (q) {
                        path.push(outputs.power(outputs.prod(...path.slice(last.j)), q));
                        i += q * d;
                        if (i === len) break;
                    }
                    seen.clear();
                }
                seen.set(state, { i, j: path.length });
                e = steps.get(key(v, letter(w, start + i)));
                if (!e) return null;
            }
            const size = BigInt(e.w.length) * e.n;
            const count = len - i < size - offset ? len - i : size - offset;
            for (let j = 0n; j < 2n && j < count; j++) if (letter(w, start + i + j) !== letter(e.w, offset + j)) return null;
            offset += count;
            i += count;
            if (offset === size) {
                if (e.id) path.push(e.id);
                v = e.b;
                e = null;
                offset = 0n;
            }
        }
        total = outputs.prod(total, outputs.prod(...path));
    }
    return v === 0 && !e ? total : null;
}
