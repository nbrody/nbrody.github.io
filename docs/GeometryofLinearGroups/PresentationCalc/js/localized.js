import { finiteDescription } from './finiteDescription.js';
/**
 * PGL2(O_S) = GL2(O_S)/O_S^*. Start with the Voronoi presentation and add
 * one prime at a time. See idealTree.js for nonprincipal primes.
 * For a principal prime, the old group fixes o in the new tree,
 * acts transitively on its link, and is the full stabilizer of o: remove
 * the common power of pi and the determinant is a unit at pi.
 *
 * W = [0 1; pi 0] exchanges o and the neighbor [1:0]. Subdivide that edge.
 * With H the old stabilizer of [1:0], Bass–Serre gives G *H (H ⋊ <W>).
 * The positive Schreier edges generate H (reverse edges give inverses).
 * For later primes, G includes ALL previous W's. Signed words start at 1.
 */
import { idealSteps, addIdealTree } from './idealTree.js';
import { elemTexA } from '../../Arithmetic/Tools/numberRingGroups/js/nf.js';
import { RI } from '../../Arithmetic/Tools/numberRingGroups/js/ring.js';
import { wordFor } from '../../Arithmetic/Tools/numberRingGroups/js/brown.js';
import { ringPresentation, wordMatricesK, intoGL2O, idealGenerator } from './numberRingIndex.js';
import { enumerateFelsch } from './felsch.js';
import { powerReduce, tietze } from './presentation.js';

const inv = (w) =>
    w
        .slice()
        .reverse()
        .map((x) => -x);
const sub = (w, f) => w.flatMap((x) => (x > 0 ? f(x) : inv(f(-x))));
const encode = (w) => w.map((x) => 2 * (Math.abs(x) - 1) + (x < 0 ? 1 : 0));
const check = (ok, message) => {
    if (!ok) throw Error(message);
};
const cache = new WeakMap();

// The trace field and the input field need not use the same primitive
// element. Reidentify the primes in the input basis, even above a split p.
// The fixed subtrees of the generators meet iff they meet pairwise.
// Thus an unbounded place is detected on a generator or a pair product.
function primeElements(F, matrices, rationalPrimes, mul, det) {
    const O = F.subData.O;
    const tests = [];
    const add = (M) => {
        const t = F.add(M[0][0], M[1][1]);
        if (!F.isZero(t)) tests.push([t, det(M)]);
    };
    matrices.forEach((g, i) => {
        add(g);
        for (let j = 0; j < i; j++) add(mul(g, matrices[j]));
    });
    const primes = [];
    const requested = rationalPrimes.map((x) => BigInt(x.p ?? x));
    for (const p of new Set(requested)) {
        const before = primes.length;
        check(p >= 2n && p <= 512n, 'Residue characteristic outside the localization budget');
        for (let d = 2n; d * d <= p; d++) check(p % d !== 0n, 'Expected a prime characteristic');
        for (const pr of RI.primesAbove(O, p)) {
            const val = (v) => RI.valuationSV(O, pr, { v, den: 1n });
            if (!tests.some(([t, d]) => 2 * val(t) < val(d))) continue;
            const norm = p ** BigInt(pr.f);
            check(norm <= 512n, 'Residue field outside the localization budget');
            const pi = idealGenerator(F, pr.H, norm);
            check(!pi || val(pi) === 1, 'Invalid prime generator');
            primes.push({ pr, pi, q: Number(norm), p: String(p) });
        }
        check(
            primes.length - before === requested.filter((x) => x === p).length,
            'Could not match all unbounded primes above ' + p + ' in the input field',
        );
    }
    return primes.sort((a, b) => a.q - b.q);
}

function ambient(L, primes, deadline) {
    const { nf: F, space, cx, P, GL, PGL, orders } = L;
    const one = F.one(),
        zero = F.zero(),
        I = space.identity();
    const mul = (a, b) => space.matMul(a, b);
    const adj = ([[a, b], [c, d]]) => [
        [d, F.neg(b)],
        [F.neg(c), a],
    ];
    const det = ([[a, b], [c, d]]) => F.sub(F.mul(a, d), F.mul(b, c));
    const scalar = ([[a, b], [c, d]]) => !F.isZero(a) && F.eq(a, d) && F.isZero(b) && F.isZero(c);
    const val = (gens, w) => w.reduce((m, x) => mul(m, x > 0 ? gens[x - 1] : adj(gens[-x - 1])), I);
    const gens = PGL.gens.map((g) => g.mat),
        rels = PGL.relators.slice();
    let seed = 99;
    const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    let write = (M) => {
        const A = intoGL2O(
            F,
            M.map((row) => row.map((v) => ({ v, d: 1n }))),
        );
        check(A, 'Could not scale a generator into GL₂(O_S)');
        const raw = wordFor(cx, P, A, { rng, maxSteps: 20000 });
        const w = powerReduce(sub(sub(raw, GL.express), PGL.express), orders, false);
        check(scalar(mul(val(gens, w), adj(M))), 'Integral word mismatch');
        return w;
    };
    for (const r of primes) {
        const { pi, q } = r;
        // A prior upper translation may have been cleared using the
        // same rational prime. In this case normalize locally on the link.
        if (!pi || gens.some((g) => RI.hnfContains(r.pr.H, det(g)))) {
            write = addIdealTree({ F, gens, rels, space, mul, adj, scalar, det, I, deadline }, r, write);
            continue;
        }
        const u = F.inv(pi);
        const div = (x) => F.kmul({ v: x, d: 1n }, u);
        const divisible = (x) => div(x).d === 1n;
        const points = [[one, zero]],
            T = [I],
            paths = [[]];
        const line = (v) => points.findIndex(([x, y]) => divisible(F.sub(F.mul(x, v[1]), F.mul(y, v[0]))));
        const W = [
                [zero, one],
                [pi, zero],
            ],
            j = gens.length + 1;
        const letters = gens.flatMap((g, i) => [
            [g, i + 1],
            [adj(g), -i - 1],
        ]);
        // t_i sends infinity to point i. Work throughout in the integral basis.
        for (let i = 0; i < points.length; i++)
            for (const [g, x] of letters) {
                const v = space.act(g, points[i]);
                if (line(v) >= 0) continue;
                T.push(mul(g, T[i]));
                paths.push([x, ...paths[i]]);
                points.push(v);
                check(points.length <= q + 1, 'Invalid residue action');
            }
        check(points.length === q + 1, 'Incomplete orbit on the link');
        const older = write;
        rels.push([j, j]);
        for (let i = 0; i < T.length; i++)
            for (let k = 0; k < gens.length; k++) {
                check(Date.now() < deadline, 'Edge stabilizer time limit');
                const g = gens[k],
                    b = line(space.act(g, points[i]));
                check(b >= 0, 'Missing residue class');
                const s = [...inv(paths[b]), k + 1, ...paths[i]];
                const H = mul(adj(T[b]), mul(g, T[i]));
                if (scalar(H)) continue;
                check(divisible(H[1][0]), 'Invalid edge stabilizer');
                const image = older(mul(W, mul(H, W)));
                rels.push([j, ...s, j, ...inv(image)]);
            }
        gens.push(W);
        // At each step the determinant valuation of a primitive matrix
        // drops by one. Its image line specifies the unique first edge.
        write = (M) => {
            const path = [];
            check(!F.isZero(det(M)), 'Singular generator');
            for (;;) {
                while (M.flat().every(divisible)) M = M.map((row) => row.map((x) => div(x).v));
                if (!divisible(det(M))) break;
                const c = M[0].findIndex((_, i) => !divisible(M[0][i]) || !divisible(M[1][i]));
                const a = line([M[0][c], M[1][c]]);
                check(a >= 0, 'Missing first edge');
                path.push(...paths[a], j);
                M = mul(W, mul(adj(T[a]), M));
                check(M.flat().every(divisible), 'Tree step failed');
                check(path.length <= 10000, 'Tree word limit');
            }
            return path.concat(older(M));
        };
    }
    for (const r of rels) check(scalar(val(gens, r)), 'Ambient relator failed');
    const simplified = tietze(gens.length, rels, { seconds: 1 });
    const basis = simplified.keep.map((i) => gens[i - 1]);
    const rules = simplified.relators.map(encode);
    for (const r of simplified.relators) check(scalar(val(basis, r)), 'Simplified relator failed');
    const word = (M) => {
        const w = sub(write(M), simplified.express);
        check(scalar(mul(val(basis, w), adj(M))), 'Input word mismatch');
        return encode(w);
    };
    return { basis, rules, word, mul, adj, scalar, val, I, F, primes };
}

export function prepareLocalized(poly, rows, S, opts = {}) {
    const start = Date.now();
    check(S?.length, 'Specify the unbounded finite primes');
    // Field reduction can choose -w instead of w. In pure cubic fields
    // take the positive radicand consistently. The two Voronoi presentations
    // can have very different enumeration costs. Display in the original basis.
    const reflected = /^w\^3\+(\d+)$/.exec(String(poly).replace(/\s/g, ''));
    if (reflected) {
        poly = 'w^3-' + reflected[1];
        rows = rows.map((row) => row.map((s) => String(s).replaceAll('w', '(-w)')));
    }
    const L = ringPresentation(poly, { cache: true, seconds: opts.buildSeconds ?? 60 });
    if (L.error) throw Error(L.error);
    const { nf: F, space } = L;
    const matrices = wordMatricesK(
        F,
        rows,
        rows.map((_, i) => [i + 1]),
    ).map((M) =>
        M.map((row) =>
            row.map((e) => {
                check(e.d === 1n, 'Could not clear denominators');
                return e.v;
            }),
        ),
    );
    const det = ([[a, b], [c, d]]) => F.sub(F.mul(a, d), F.mul(b, c));
    check(matrices.length && matrices.every((M) => !F.isZero(det(M))), 'Singular or missing generator');
    const primes = primeElements(F, matrices, S, (x, y) => space.matMul(x, y), det);
    const key = primes.map((r) => r.pr.H.flat().join(',')).join('|');
    if (!cache.has(L)) cache.set(L, new Map());
    const byIdeal = cache.get(L);
    if (!byIdeal.has(key)) {
        const deadline = start + 1000 * (opts.buildSeconds ?? 60);
        const group = ambient(L, idealSteps(L, primes, deadline), deadline);
        if (byIdeal.size >= 8) byIdeal.delete(byIdeal.keys().next().value);
        byIdeal.set(key, group);
    }
    const G = byIdeal.get(key);
    const words = matrices.map(G.word);
    const format = (v) =>
        reflected
            ? elemTexA(
                  F.toA(v).map((x, i) => (i % 2 ? { n: -x.n, d: x.d } : x)),
                  'w',
              )
            : F.tex(v);
    const meta = {
        numberRing: true,
        localized: true,
        S: primes.map((r) => r.p),
        norms: primes.map((r) => r.q),
        generators: primes.map((r) => {
            if (r.pi) return format(r.pi);
            if (F.n === 2 && r.pr.f === 1) {
                const x = r.pr.H.find((row) => row.some((a) => a % r.pr.p));
                if (x) return r.p + ', ' + format(x);
            }
            return r.pr.H.map(format).join(', ');
        }),
        ...(primes.some((r) => !r.pi)
            ? {
                  idealSteps: G.primes.map((r) => ({
                      principal: !!r.pi,
                      power: r.d,
                      determinant: format(r.alpha),
                      vertexOrbits: r.d % 2 ? 1 : 2,
                  })),
              }
            : {}),
        cells: L.cells,
        kernelIndex: 1,
        evenIndex: 1,
        used: rows.length,
        skipped: 0,
        presentationMs: Date.now() - start,
    };
    return { ...G, matrices, words, meta, format, reflected: !!reflected };
}

// A second presentation for difficult enumerations. Adjoin the input
// matrices by their defining words, then add short mixed relations found
// by exact collisions in PGL2(k). Since the old presentation is complete,
// every checked identity follows from it. Keep the input letters during
// Tietze simplification. The table and the presentation must travel together.
const decode = (w) => w.map((x) => (x & 1 ? -1 : 1) * ((x >> 1) + 1));
function enhanced(G, deadline) {
    const { F, mul, adj, scalar, I } = G;
    const key = (M) => {
        const a = M.flat();
        const u = F.inv(a.find((x) => !F.isZero(x)));
        return a
            .map((x) => {
                const t = F.kmul({ v: x, d: 1n }, u);
                return t.v.join(',') + '/' + t.d;
            })
            .join(';');
    };
    const n = G.matrices.length,
        mats = G.matrices.concat(G.basis);
    const letters = mats.flatMap((M, i) => [
        [M, i + 1],
        [adj(M), -i - 1],
    ]);
    const shift = (w) => decode(w).map((x) => (x > 0 ? x + n : x - n));
    const rels = G.rules.map(shift).concat(G.words.map((w, i) => [-i - 1, ...shift(w)]));
    const queue = [[I, []]],
        seen = new Map([[key(I), []]]),
        done = new Set();
    for (const [m, w] of queue) {
        if (Date.now() >= deadline) return null;
        if (seen.size > 23000 || w.length > 6) break;
        for (const [a, x] of letters) {
            if (x === -w.at(-1)) continue;
            const M = mul(m, a),
                k = key(M),
                v = seen.get(k);
            if (!v) {
                const r = w.concat(x);
                queue.push([M, r]);
                seen.set(k, r);
                continue;
            }
            if (w[0] === v[0] && w.length) continue;
            const r = [...w, x, ...inv(v)];
            if (!r.some((y) => Math.abs(y) <= n)) continue;
            const rk = r.toString();
            if (!done.has(rk) && rels.length < 1200) {
                done.add(rk);
                rels.push(r);
            }
        }
    }
    const T = tietze(mats.length, rels, {
        seconds: 0.8,
        maxLen: 25,
        prefer: new Set(G.matrices.map((_, i) => i + 1)),
        keepPreferred: true,
    });
    const gens = T.keep.map((i) => mats[i - 1]);
    for (const r of T.relators) if (!scalar(G.val(gens, r))) throw Error('wrong relator');
    const words = G.matrices.map((_, i) => encode(T.express(i + 1)));
    for (const [i, w] of words.entries())
        check(scalar(mul(G.val(gens, decode(w)), adj(G.matrices[i]))), 'Rebased input word mismatch');
    return { ...G, basis: gens, rules: T.relators.map(encode), words, meta: { ...G.meta, rebased: true } };
}

// Felsch stores every cyclic rotation. For very long relations enumerate
// with a subset and require every omitted relation to fix EVERY coset.
// The smaller presentation surjects onto the full one, and the checked
// action gives the opposite index inequality.
function enumerateBounded(G, opts) {
    let cost = 0;
    const used = [],
        omitted = [];
    for (const r of G.rules.slice().sort((a, b) => a.length - b.length)) {
        if (cost + r.length * r.length > 3500000) omitted.push(r);
        else {
            used.push(r);
            cost += r.length * r.length;
        }
    }
    const e = enumerateFelsch(G.basis.length, omitted.length ? used : G.rules, G.words, opts);
    if (e.index)
        for (const r of omitted)
            for (let i = 0; i < e.index; i++) {
                let b = i;
                for (const x of r) b = e.table[b][x];
                if (b !== i) return { limit: 'long relators', defined: e.defined };
            }
    return e;
}

export function enumerateLocalized(G, opts = {}) {
    const seconds = opts.seconds ?? 20;
    const retry = opts.rebase !== false && seconds >= 3 && G.rules.length < 500 && G.basis.length + G.matrices.length <= 20;
    const deadline = Date.now() + 1000 * seconds;
    let e = enumerateBounded(G, { ...opts, seconds: retry ? seconds * 0.6 : seconds });
    if (!e.index && retry && (e.limit === 'cosets' || e.limit === 'time')) {
        const H = enhanced(G, deadline);
        const remaining = (deadline - Date.now()) / 1000;
        if (H && remaining > 0) {
            e = enumerateBounded(H, { ...opts, seconds: remaining });
            G = H;
        }
    }
    return { G, e };
}

export function localizedIndex(poly, rows, S, opts = {}) {
    try {
        const initial = prepareLocalized(poly, rows, S, opts);
        const start = Date.now();
        const { G, e } = enumerateLocalized(initial, opts);
        if (e.index) opts.onTable?.(G, e);
        else if (opts.ambient && G.meta.idealSteps) {
            // A failed index search still gives an exact ambient presentation.
            return {
                ...G.meta,
                index: null,
                limit: e.limit,
                defined: e.defined,
                ms: Date.now() - start,
                ambient: {
                    basis: G.basis.map((M) => M.flat().map(G.format)),
                    relators: G.rules.map(decode),
                    inputWords: G.words.map(decode),
                },
            };
        }
        const description = finiteDescription({ index: e.index, inputs: G.matrices, basis: G.basis, F: G.F, S: G.meta.S, reflected: G.reflected });
        return { ...G.meta, ...(description && { description }), index: e.index ?? null, limit: e.limit, defined: e.defined, ms: Date.now() - start };
    } catch (e) {
        return { localized: true, index: null, error: e.message };
    }
}
