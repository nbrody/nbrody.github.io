#!/usr/bin/env node
// Sample every glyph the page needs from the handwriting models (docs/handwriting).
//   node sample-strokes.cjs <path to docs/handwriting> > strokes.json
// Output: [{ char: [stroke, …] }, …], one object per variant. A stroke is a list of [x, y]
// in letter units: x-height 1, y down, baseline 0, ink starting at x = 0.
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = process.argv[2];
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const box = vm.createContext({ self: {}, console });
vm.runInContext(read('lecture-worker.js') + '\n' + read('math-ink.js').replace("'use strict';", '') +
    '\nthis.generate = generate;', box);
const letters = JSON.parse(read('models/lecture-v3.json')), math = JSON.parse(read('models/math-v1.json'));

const VARIANTS = 3, VARIATION = 45;
// generate() lays text out on its page: 36 px per output unit, letters 22 px, origin (65, 85.6).
function ink(text, seed, variation = VARIATION) {
    const strokes = [[]];
    for (const p of box.generate(letters, text, seed, variation, math)[0]) {
        strokes.at(-1).push([(p.x * 36 - 65) / 22, (p.y * 36 - 85.6) / 22]);
        if (p.lift) strokes.push([]);
    }
    return home(strokes.filter(s => s.length));
}
const bounds = g => {
    const p = g.flat(), x = p.map(q => q[0]), y = p.map(q => q[1]);
    return { l: Math.min(...x), r: Math.max(...x), t: Math.min(...y), b: Math.max(...y) };
};
const map = (g, f) => g.map(s => s.map(([x, y]) => f(x, y)));
const home = g => { const { l } = bounds(g); return map(g, (x, y) => [x - l, y]); };
const at = (g, x, y, k = 1, ky = k) => map(g, (u, v) => [x + k * u, y + ky * v]);
const centered = g => { const b = bounds(g); return map(g, (x, y) => [x - (b.l + b.r) / 2, y - (b.t + b.b) / 2]); };
const turn = (g, deg) => {
    const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
    return home(map(centered(g), (x, y) => [c * x - s * y, s * x + c * y - 0.62]));
};

// One of the handwritten samples stored in the letter model, with its lowest point at `bottom`.
function written(c, i, bottom) {
    const g = letters.glyphs[c][i][0], { l, b } = bounds(g);
    return map(g, (x, y) => [(x - l) / 1000, (y - b) / 1000 + bottom]);
}
// A stroke as a parabola x(y): keeps the slant and depth of a parenthesis, and drops the
// ticks and corners at its ends, which look like mistakes at the size of a matrix.
function arc(g) {
    const { t, b } = bounds(g), S = [], A = [0, 1, 2].map(() => [0, 0, 0, 0]);
    for (const s of g) for (let i = 1; i < s.length; i++) for (let j = 0; j < 8; j++)
        S.push([0, 1].map(k => s[i - 1][k] + (s[i][k] - s[i - 1][k]) * j / 8));
    for (const [x, y] of S) {
        const u = 2 * (y - t) / (b - t) - 1, r = [1, u, u * u, x];
        for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) A[i][j] += r[i] * r[j];
    }
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) if (k !== i) {
        const f = A[k][i] / A[i][i];
        for (let j = 0; j < 4; j++) A[k][j] -= f * A[i][j];
    }
    const [p, q, r] = A.map((row, i) => row[3] / row[i]);
    return home([Array.from({ length: 31 }, (_, i) => { const u = i / 15 - 1; return [p + q * u + r * u * u, t + (b - t) * i / 30]; })]);
}

const MATH = {
    'α': 'alpha', 'β': 'beta', 'γ': 'gamma', 'δ': 'delta', 'ε': 'varepsilon', 'ϵ': 'varepsilon', 'θ': 'theta',
    'μ': 'mu', 'π': 'pi', 'ρ': 'rho', 'σ': 'sigma', 'τ': 'tau', 'φ': 'varphi', 'ϕ': 'varphi', 'ψ': 'psi',
    'ω': 'omega', 'Δ': 'Delta', 'Λ': 'Lambda', 'Σ': 'Sigma', '∑': 'sum', '∫': 'int', '∞': 'infty', '∂': 'partial',
    '∇': 'nabla', '∈': 'in', '⊆': 'subseteq', '∅': 'emptyset', '∩': 'cap', '∪': 'cup', '∀': 'forall',
    '∃': 'exists', '<': '<', '>': '>', '≤': 'leq', '≥': 'geq', '≠': 'neq', '≡': 'equiv', '≈': 'approx',
    '∼': 'sim', '~': 'sim', '≅': 'cong', '±': 'pm', '×': 'times', '∗': 'ast', '*': 'ast', '⊕': 'oplus',
    '→': 'to', '←': 'leftarrow', '↔': 'leftrightarrow', '⇒': 'Rightarrow', '⇐': 'Leftarrow',
    '⇔': 'Leftrightarrow', '↦': 'mapsto', 'ℝ': 'mathbb{R}', 'ℤ': 'mathbb{Z}', 'ℚ': 'mathbb{Q}',
    'ℕ': 'mathbb{N}', '{': 'lbrace', '}': 'rbrace', '[': '[', ']': ']',
};

function sample(v) {
    const seed = 305 + 97 * v, G = {};
    for (const c of "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!'(),+-./:;=?")
        G[c] = ink(c, seed + c.charCodeAt(0));
    for (const [c, key] of Object.entries(MATH)) G[c] = ink(`$${key.length > 1 ? '\\' : ''}${key}$`, seed);
    // The radical is drawn around its argument; keep its own stroke, up to where the bar starts.
    const root = ink('$\\sqrt{x}$', seed, 0)[0], low = root.findIndex(p => p[1] === Math.max(...root.map(q => q[1])));
    const bar = root.findIndex((p, i) => i > low + 8 && root[i + 1][0] - p[0] > p[1] - root[i + 1][1]);
    G['√'] = home([root.slice(0, bar + 1).map(([x, y]) => [x - 0.25 * y, y])]);
    // In running text there is no bar to meet, and a bare radical reads as a check mark: keep a flag of it.
    const [px, py] = G['√'][0].at(-1);
    G['\uE000'] = map([[...G['√'][0], [px + 0.25, py - 0.03], [px + 0.6, py - 0.04]]], (x, y) => [x, 1.25 * y]);

    // The model's g has a small bowl and a faint hook, and at 13px "g₁" reads as "q₁".
    // These samples have a round bowl and a tail that curls back.
    G['g'] = written('g', [5, 4, 3][v], 1.13);
    G['('] = arc(written('(', [2, 4, 0][v], 0.32)); G[')'] = arc(written(')', [2, 3, 0][v], 0.32));

    // Characters the models were not trained on, assembled from ones they were.
    const dot = G['.'], dash = G['-'], o = G['o'];
    const wide = (g, w, y) => { const b = bounds(g); return at(centered(g), w / 2, y, w / (b.r - b.l), 1); };
    G['−'] = G['-']; G['–'] = wide(dash, 1.35, -0.6); G['—'] = wide(dash, 2.1, -0.6);
    G['·'] = G['⋅'] = at(dot, 0, -0.6); G['…'] = [0, 0.5, 1].flatMap(x => at(dot, x, 0));
    G['⋯'] = [0, 0.5, 1].flatMap(x => at(dot, x, -0.6));
    G['’'] = G['‘'] = G['′'] = G["'"];
    G['"'] = G['“'] = G['”'] = G['″'] = [...G["'"], ...at(G["'"], 0.34, 0.02)];
    G['°'] = at(centered(o), 0.25, -1.65, 0.45); G['∘'] = at(centered(o), 0.32, -0.6, 0.6);
    G['ø'] = [...o, [[bounds(o).l - 0.05, 0.12], [bounds(o).r + 0.05, -1.15]]];
    const acute = [[0.42, -1.32], [0.6, -1.5], [0.82, -1.78]];
    G['é'] = [...G['e'], acute]; G['É'] = [...G['E'], acute.map(([x, y]) => [x, y - 0.6])];
    G['%'] = [...at(centered(o), 0.3, -1.4, 0.5), ...at(G['/'], 0.32, 0), ...at(centered(o), 1.3, -0.3, 0.5)];
    G['&'] = G['+'];                       // the way it is written by hand
    G['ℓ'] = G['l']; G['|'] = G['∣'] = [[[0, -1.95], [0.02, -0.8], [0, 0.4]]]; G['∥'] = [...G['|'], ...at(G['|'], 0.35, 0)];
    G['_'] = at(dash, 0, 0.85); G['‖'] = G['∥'];
    G['⟨'] = home(map(G['<'], (x, y) => [0.6 * x, 1.9 * (y + 0.6) - 0.75])); G['⟩'] = home(map(G['>'], (x, y) => [0.6 * x, 1.9 * (y + 0.6) - 0.75]));
    G['\\'] = home(map(G['/'], (x, y) => [-x, y])); G['^'] = at(centered(turn(G['<'], 90)), 0.4, -1.5, 0.6);
    G['ℂ'] = [...G['C'], [[0.3, -1.5], [0.27, -0.9], [0.32, -0.25]]];
    G['ℍ'] = [...G['H'], ...at([[[0.22, -1.75], [0.22, -0.05]]], 0, 0)];
    G['λ'] = home([[[0, -1.8], [0.25, -1.75], [0.5, -1.1], [0.9, -0.05], [1.02, 0]], [[0.52, -1], [0.28, -0.45], [0, 0]]]);
    G['Γ'] = [[[0.03, 0], [0, -1.78]], [[0, -1.78], [0.45, -1.8], [0.95, -1.76]]];
    G['ζ'] = home([[[0.2, -1.75], [0.75, -1.72], [0.3, -1.1], [0.05, -0.45], [0.25, 0], [0.62, 0.1], [0.5, 0.45]]]);
    G['✓'] = [[[0, -0.65], [0.32, -0.05], [0.5, -0.45], [1.15, -1.5]]];
    G['✗'] = G['✕'] = G['✖'] = G['×'];
    G['↗'] = turn(G['→'], -45); G['↑'] = turn(G['→'], -90); G['↓'] = G['⬇'] = turn(G['→'], 90);
    G['↘'] = turn(G['→'], 45); G['∠'] = [[[0.95, -1.15], [0, 0], [1.1, 0]]];
    G['∛'] = [...G['√'], ...at(G['3'], 0.02, bounds(G['√']).t + 0.75, 0.45)];
    G['⁻'] = at(dash, 0, -0.95, 0.55); G['̄'] = at(wide(dash, 0.9, -0.6), -1.05, -0.85);
    const half = (a, b) => [...at(G[a], 0.05, -0.85, 0.55), ...at(G['/'], 0.2, 0), ...at(G[b], 0.95, 0.05, 0.55)];
    G['½'] = half('1', '2'); G['¼'] = half('1', '4');
    [...'⁰¹²³⁴⁵⁶⁷⁸⁹'].forEach((c, i) => { G[c] = at(G[i], 0, -0.95, 0.58); });
    [...'₀₁₂₃₄₅₆₇₈₉'].forEach((c, i) => { G[c] = at(G[i], 0, 0.38, 0.58); });
    G['₍'] = at(G['('], 0, 0.38, 0.58); G['₎'] = at(G[')'], 0, 0.38, 0.58);
    for (const c in G) G[c] = (c === '̄' ? G[c] : home(G[c])).map(s => s.map(p => p.map(n => +n.toFixed(3))));
    return G;
}
process.stdout.write(JSON.stringify(Array.from({ length: VARIANTS }, (_, v) => sample(v))));
