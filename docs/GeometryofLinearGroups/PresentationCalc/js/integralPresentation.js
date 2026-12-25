// PGL2(Z) -> sign x GL2(F2). The kernel is the free modular level-two
// group on a = U(2), b = L(2). Only constant-size Schreier tables here.
import { ONE, det, mul, inv, prim, key, babs } from './mat2.js';
import { normalBlocks, S } from './stallings.js';
import { smithInvariants } from './presentation.js';
import { powerFold, Circuit } from './powerFold.js';

const T = [1n, 1n, 0n, 1n],
    T2 = mul(T, T),
    B = [1n, 0n, 2n, 1n];
const code = (M) => (det(M) < 0n ? 16 : 0) + M.reduce((s, x) => s * 2 + Number(x & 1n), 0);
const id = code(ONE);
function transversal(mats) {
    const list = [{ M: ONE, w: [] }],
        at = new Map([[id, 0]]);
    for (const { M, w } of list)
        for (const [i, g] of mats.entries()) {
            const h = mul(M, g),
                c = code(h);
            if (!at.has(c)) {
                at.set(c, list.length);
                list.push({ M: h, w: [...w, i + 1] });
            }
        }
    return { list, at };
}

const fixed = transversal([S, T]);
const small = new Map();
function seed(M, w, d) {
    if (small.has(key(M))) return;
    small.set(key(M), w);
    if (d)
        for (const [g, x] of [
            [T2, 'a'],
            [inv(T2), 'A'],
            [B, 'b'],
            [inv(B), 'B'],
        ])
            if (!w.endsWith(x === x.toUpperCase() ? x.toLowerCase() : x.toUpperCase())) seed(mul(M, g), w + x, d - 1);
}
seed(ONE, '', 2);
function blocks(M) {
    const ks = normalBlocks(M),
        result = [];
    let frame = ONE;
    function step(g, n = 1n) {
        if (!n) return;
        const h = mul(frame, g);
        frame = fixed.list[fixed.at.get(code(h))].M;
        const w = small.get(key(mul(h, inv(frame))));
        if (w === undefined) throw Error('Missing level-two transition');
        if (w) result.push([w, n]);
    }
    for (let i = 0; i < ks.length; i++) {
        if (i) step(S);
        step(T2, ks[i] / 2n);
        if (ks[i] % 2n) step(ks[i] < 0n ? inv(T) : T);
    }
    if (code(frame) !== id) throw Error('Word outside the level-two kernel');
    return result;
}

export function integralPresentation(input) {
    const mats = input.map((m) => prim(m.map(BigInt)));
    if (mats.some((m) => babs(det(m)) !== 1n)) throw Error('Expected PGL₂(ℤ) generators');
    const { list, at } = transversal(mats);
    const words = [],
        schreier = [],
        transitions = [];
    const k = mats.length;
    for (const [q, t] of list.entries())
        for (const [i, m] of mats.entries()) {
            const h = mul(t.M, m),
                r = at.get(code(h)),
                u = list[r];
            const w = blocks(mul(h, inv(u.M)));
            words.push(w);
            schreier.push([
                ...t.w,
                i + 1,
                ...u.w
                    .slice()
                    .reverse()
                    .map((x) => -x),
            ]);
            transitions.push({ q, i, r });
        }
    const F = powerFold(words);
    // Replace the Schreier letters in the marking by their input words.
    const inputWords = new Circuit(k);
    const map = [0, ...schreier.map((w) => inputWords.prod(...w))];
    const read = (i) => (i < 0 ? -map[-i] : map[i]);
    for (const node of F.program.nodes.slice(map.length))
        map.push(node.args ? inputWords.prod(...node.args.map(read)) : inputWords.power(read(node.base), BigInt(node.exp)));
    const basis = F.basis.map(read);
    for (const [i, t] of transitions.entries()) {
        t.word = F.rewrite(words[i]);
        if (t.word === null) throw Error('Generator failed the folded graph check');
    }
    // Substitute f_j = basis[j] so that the only generators needed are
    // the original inputs. Drop unreachable nodes before export.
    const sub = [0, ...basis],
        apply = (i) => (i < 0 ? -sub[-i] : sub[i]);
    const free = F.rank === 1 + list.length * (k - 1);
    const relators = [];
    if (!free) {
        for (const node of F.outputs.nodes.slice(sub.length))
            sub.push(node.args ? inputWords.prod(...node.args.map(apply)) : inputWords.power(apply(node.base), BigInt(node.exp)));
        for (const [i, t] of transitions.entries()) {
            const r = inputWords.prod(...schreier[i], -apply(t.word));
            if (r) relators.push(r);
        }
    }
    const used = new Set([...relators, ...basis].map(Math.abs));
    const nodes = inputWords.nodes;
    for (let i = nodes.length - 1; i > k; i--)
        if (used.has(i)) for (const ref of nodes[i].args ?? [nodes[i].base]) used.add(Math.abs(ref));
    const ids = [0],
        packed = nodes.slice(0, k + 1);
    for (let i = 1; i <= k; i++) ids.push(i);
    const rename = (i) => (i < 0 ? -ids[-i] : ids[i]);
    for (let i = k + 1; i < nodes.length; i++)
        if (used.has(i)) {
            ids[i] = packed.length;
            packed.push(nodes[i].args ? { args: nodes[i].args.map(rename) } : { ...nodes[i], base: rename(nodes[i].base) });
        }
    const states = list.map((t) => t.w);

    // Only S3 x C2 and its subgroups occur. Order six has two possibilities.
    const abelian = list.every((a) => list.every((b) => code(mul(a.M, b.M)) === code(mul(b.M, a.M))));
    const quotient = { 1: '1', 2: 'C₂', 3: 'C₃', 4: 'C₂ × C₂', 6: abelian ? 'C₆' : 'S₃', 12: 'S₃ × C₂' }[list.length];
    const presentation = {
        quotient,
        kind: 'integral',
        rank: F.rank,
        order: list.length,
        index: F.index === null ? null : F.index * (12 / list.length),
        stats: F.stats,
        inputCount: k,
        states,
        basis: basis.map(rename),
        transitions,
        inputNodes: packed,
        freeNodes: [...F.outputs.nodes],
        generators: k,
        free,
        relators: relators.map(rename),
        count: relators.length,
    };
    presentation.abelian = circuitAbelianization(presentation);
    // Membership also returns a normal form, a free word times a lift.
    function normalForm(m) {
        const g = prim(m.map(BigInt)),
            q = at.get(code(g));
        if (babs(det(g)) !== 1n || q === undefined) return null;
        const first = F.outputs.nodes.length;
        try {
            const w = F.rewrite(blocks(mul(g, inv(list[q].M))));
            return w === null ? null : { q, word: w, nodes: F.outputs.nodes.slice() };
        } finally {
            F.outputs.nodes.length = first;
        }
    }
    return { presentation, normalForm };
}

// Evaluate the word circuit in Z^k. Even a binary power only needs one
// scalar multiplication. No word is expanded to compute H_1.
function circuitAbelianization({ inputNodes, inputCount: k, relators }) {
    if (!relators.length) return { rank: k, torsion: [] };
    const rows = [Array(k).fill(0n)];
    const read = i => i < 0 ? rows[-i].map(x => -x) : rows[i];
    for (const node of inputNodes.slice(1)) {
        if (node.letter) {
            const e = Array(k).fill(0n);
            e[node.letter - 1] = 1n;
            rows.push(e);
        } else if (node.args) {
            const sum = Array(k).fill(0n);
            for (const i of node.args) read(i).forEach((v, j) => sum[j] += v);
            rows.push(sum);
        } else rows.push(read(node.base).map(x => x * BigInt(node.exp)));
    }
    return smithInvariants(k, relators.map(read));
}
