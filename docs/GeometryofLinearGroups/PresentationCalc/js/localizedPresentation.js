/** Present subgroups of GL₂(O_S)/O_S^* on the input generators where possible.
 * On a large table the labels can be exponentially long. Read just the
 * reachable products in the program, and introduce h_i = u_i v_i for each
 * product. These are ordinary defining relations, also in GAP/Sage exports.
 */
import { prepareLocalized, enumerateLocalized } from './localized.js';
import { enumerateFelschAugmented } from './felsch.js';
import { reidemeisterSchreier, tietze, abelianInvariants, smithInvariants, findWords } from './presentation.js';
import { prunePresentation } from './rewriting.js';

const inv = (w) =>
    w
        .slice()
        .reverse()
        .map((x) => -x);
const decode = (w) => w.map((x) => (x & 1 ? -1 : 1) * ((x >> 1) + 1));
const requireCheck = (ok, msg) => {
    if (!ok) throw Error(msg);
};
const tex = (G, M) => M.flat().map((v) => G.format(v));
const inputs = (G) => G.matrices.map((M, i) => ({ name: 'g' + (i + 1), given: i, M: tex(G, M) }));

function small(G, e, rs, opts) {
    const { F, basis, matrices, mul, adj, val, scalar, I } = G;
    const m = rs.gens.length,
        n = matrices.length;
    const defs = G.words.map((w, i) => [-(m + i + 1), ...rs.rewrite(w)]);
    const prefer = new Set(matrices.map((_, i) => m + i + 1));
    const T = tietze(m + n, rs.relators.concat(defs), {
        prefer,
        keepPreferred: true,
        maxLen: 20,
        seconds: opts.tietzeSeconds ?? 2,
    });
    const aux = T.keep.filter((k) => k <= m);
    const targets = aux.map((k) => {
        const { i, x } = rs.gens[k - 1];
        return val(basis, [...decode(rs.transversal[i]), ...decode([x]), ...inv(decode(rs.transversal[e.table[i][x]]))]);
    });
    const key = (M) => {
        const v = M.flat(),
            u = F.inv(v.find((x) => !F.isZero(x)));
        return v
            .map((x) => {
                const a = F.kmul({ v: x, d: 1n }, u);
                return a.v.join(',') + '/' + a.d;
            })
            .join(';');
    };
    let relators = T.relators;
    if (aux.length && aux.length <= 50) {
        const words = findWords(matrices, targets, { one: I, mul, inv: adj, key }, { wordElements: 3000, wordSeconds: 0.4 });
        if (words.every(Boolean)) {
            words.forEach((w, i) => requireCheck(scalar(mul(val(matrices, w), adj(targets[i]))), 'Incorrect auxiliary word'));
            const sub = (k) => (k <= aux.length ? words[k - 1] : [k - aux.length]);
            const replaced = T.relators.map((r) => r.flatMap((x) => (x > 0 ? sub(x) : inv(sub(-x)))));
            relators = tietze(n, replaced, {
                prefer: new Set(matrices.map((_, i) => i + 1)),
                keepPreferred: true,
                seconds: 1,
            }).relators;
            targets.length = 0;
        }
    }
    const combined = targets.concat(matrices);
    const gens = targets.map((M, i) => ({ name: 'h' + (i + 1), given: null, M: tex(G, M) })).concat(inputs(G));
    const abelian = gens.length <= 160 ? abelianInvariants(gens.length, relators) : null;
    const P = { gens, relators, abelian, onGiven: !targets.length, gamma: matrices.map((_, i) => [targets.length + i + 1]) };
    if (abelian && opts.prune !== false) prunePresentation(P, { seconds: 1, work: 5e6 });
    for (const r of P.relators) requireCheck(scalar(val(combined, r)), 'Subgroup relator failed');
    return P;
}

// Label L(i,x) satisfies t_i x = L(i,x) t_{i.x}. Check these equations
// directly. A BFS reconstructs the t_i, starting at the identity.
// Normalize projectively after every multiplication to remove large units.
function program(G, index, opts) {
    const { F, basis, matrices, rules, words, mul, adj, scalar, I } = G;
    const t = enumerateFelschAugmented(basis.length, rules, words, {
        ...opts,
        wasm: false,
        maxCosets: 60000,
        maxNodes: 8000000,
    });
    if (!t.index) return null;
    requireCheck(t.index === index, 'The labeled and unlabeled indices disagree');
    const n = matrices.length,
        gens = inputs(G),
        relators = [];
    const exp = matrices.map((_, i) => matrices.map((_, j) => (i === j ? 1n : 0n)));
    const matricesById = [I, ...matrices],
        id = new Map([[0, 0]]);
    const at = (i) => (i < 0 ? adj(matricesById[-i]) : matricesById[i]);
    const normalized = (M) => {
        const pivot = M.flat().find((x) => !F.isZero(x));
        const v = F.inv(pivot).v;
        const A = M.map((row) => row.map((x) => F.mul(x, v)));
        let g = 0n;
        for (let x of A.flat(2)) {
            if (x < 0n) x = -x;
            while (x) [g, x] = [x, g % x];
        }
        return g === 1n ? A : A.map((row) => row.map((x) => x.map((a) => a / g)));
    };
    const sum = (w) => {
        const a = Array(n).fill(0n);
        for (const x of w) for (let k = 0; k < n; k++) a[k] += x > 0 ? exp[x - 1][k] : -exp[-x - 1][k];
        return a;
    };
    // Use one orientation of each edge. Its reverse must carry the
    // formal inverse, even if the two scans produced different words.
    const needed = new Set(t.labels.flatMap((row) => row.filter((_, x) => !(x & 1))));
    const todo = [...needed];
    for (const i of todo) {
        const [kind, a, b] = t.nodeAt(i);
        if (kind < 2) continue;
        for (const j of kind === 2 ? [a, b] : [a])
            if (!needed.has(j)) {
                needed.add(j);
                todo.push(j);
                if (todo.length > 150000) return null;
            }
    }
    for (const i of todo.sort((a, b) => a - b)) {
        if (!i) continue;
        const [kind, x, y] = t.nodeAt(i),
            a = id.get(x),
            b = id.get(y);
        if (kind === 1) id.set(i, x);
        else if (kind === 3) id.set(i, -a);
        else if (!a || !b || a === -b) id.set(i, a + b);
        else {
            gens.push({ name: 'h' + (gens.length - n + 1), given: null, product: [a, b] });
            id.set(i, gens.length);
            relators.push([-gens.length, a, b]);
            exp.push(sum([a, b]));
            matricesById.push(normalized(mul(at(a), at(b))));
        }
    }
    const labels = t.labels.map((row) => row.map((i) => id.get(i)));
    for (let i = 0; i < index; i++)
        for (let x = 0; x < 2 * basis.length; x += 2) {
            labels[t.table[i][x]][x + 1] = -labels[i][x];
        }
    const letters = basis.flatMap((g) => [g, adj(g)]);
    const queue = [0],
        reps = [I];
    for (const i of queue)
        for (let x = 0; x < letters.length; x++) {
            const j = t.table[i][x],
                l = labels[i][x];
            const M = normalized(mul(adj(at(l)), mul(reps[i], letters[x])));
            if (!reps[j]) {
                reps[j] = M;
                queue.push(j);
            } else requireCheck(scalar(mul(M, adj(reps[j]))), 'Coset label mismatch');
        }
    requireCheck(queue.length === index, 'Disconnected table');
    const definitions = relators.length,
        rows = [];
    const read = (i, w, s = 0) => {
        const start = i,
            r = s ? [-s] : [];
        for (const x of w) {
            const l = labels[i][x];
            if (l) r.push(l);
            i = t.table[i][x];
        }
        requireCheck(i === start, 'Word does not close');
        if (r.length) {
            relators.push(r);
            rows.push(sum(r));
        }
    };
    for (const r of rules) for (let i = 0; i < index; i++) read(i, r);
    words.forEach((w, i) => read(0, w, i + 1));
    return {
        gens,
        relators,
        definitions,
        route: 'program',
        onGiven: false,
        abelian: smithInvariants(n, rows),
        gamma: matrices.map((_, i) => [i + 1]),
    };
}

export function localizedReport(poly, rows, S, opts = {}) {
    const start = Date.now(),
        report = { kind: 'numberRing', localized: true };
    try {
        const { G, e } = opts.previous ?? enumerateLocalized(prepareLocalized(poly, rows, S, opts), opts);
        const { basis, rules, words, meta } = G;
        report.S = meta.S;
        report.lambda = {
            gens: basis.map((g, i) => ({ name: 'p' + (i + 1), M: tex(G, g) })),
            relators: rules.map(decode),
            cells: meta.cells,
        };
        requireCheck(e.index, 'Coset enumeration stopped (' + e.limit + ')');
        const count = e.index * rules.length;
        requireCheck(e.index <= (opts.maxIndex ?? 20000), 'The index exceeds the presentation limit');
        const info = { index: e.index, kernelIndex: 1, tableFrom: 'coset enumeration', conjugatedAt: [] };
        let P;
        const table = () => ({
            route: 'table',
            table: e.table,
            inputWords: words.map(decode),
            nGenerators: e.index * basis.length,
            nRelators: count + e.index - 1,
        });
        if (e.index * basis.length > 600 && e.defined <= 60000 && count <= 60000) P = program(G, e.index, opts);
        if (!P && (count > 45000 || e.index * basis.length > 8000)) {
            // One letter for each positively oriented edge. The tree letters
            // are trivial. Keep the rewriting instructions instead of
            // materializing hundreds of thousands of long relators in the UI.
            P = table();
        } else if (!P) {
            const rs = reidemeisterSchreier({ nLetters: 2 * basis.length, inv: (x) => x ^ 1, relators: rules, table: e.table });
            info.rs = { generators: rs.gens.length, relators: rs.relators.length };
            if (rs.gens.length <= 600) P = small(G, e, rs, opts);
            else {
                // Keep the exact Schreier presentation without a dense Smith
                // matrix. Each relator telescopes to a conjugate of a checked
                // ambient relator. No labels or word search are needed.
                const gens = rs.gens.map(({ i, x }, j) => {
                    const w = [...decode(rs.transversal[i]), ...decode([x]), ...inv(decode(rs.transversal[e.table[i][x]]))];
                    return { name: 'h' + (j + 1), given: null, M: tex(G, G.val(basis, w)) };
                });
                P = {
                    gens,
                    relators: rs.relators,
                    gamma: words.map(rs.rewrite),
                    onGiven: false,
                    route: 'schreier',
                    abelian: null,
                };
            }
        }
        // opts.maxLetters: longer relator lists are given by the table too (the batch runs)
        if (P.relators && P.relators.reduce((s, w) => s + w.length, 0) > (opts.maxLetters ?? Infinity))
            P = { ...table(), ...(P.abelian ? { abelian: P.abelian } : {}) };
        report.pres = { ...info, ...P, ms: Date.now() - start };
    } catch (e) {
        report.pres = { error: e.message };
    }
    report.ms = Date.now() - start;
    return report;
}
