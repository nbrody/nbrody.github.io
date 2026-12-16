'use strict';
// A symbol-conditioned latent decoder generates strokes in writing order.
// Map each occurrence to a private code point for the V3 equation typesetter.
// All synthetic glyphs are scoped to this generation, never to the base model.
function createMathInk(net, G, seed, amount) {
  const groups = [
    [
      'Lowercase Greek',
      'alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi omicron pi varpi rho varrho sigma varsigma tau upsilon phi varphi chi psi omega',
      'αβγδϵεζηθϑικλμνξοπϖρϱσςτυϕφχψω',
    ],
    ['Uppercase Greek', 'Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega', 'ΓΔΘΛΞΠΣΥΦΨΩ'],
    ['Calculus', 'int sum prod oint iint infty partial nabla sqrt', '∫∑∏∮∬∞∂∇√'],
    [
      'Sets & logic',
      'in notin subset subseteq supset supseteq emptyset cap cup bigcap bigcup setminus forall exists neg land lor',
      '∈∉⊂⊆⊃⊇∅∩∪⋂⋃∖∀∃¬∧∨',
    ],
    ['Relations', '= < > leq geq neq equiv approx sim simeq cong propto ll gg', '=<>≤≥≠≡≈∼≃≅∝≪≫'],
    ['Operators', '+ - pm mp times div cdot ast circ oplus otimes wedge vee', '+-±∓×÷⋅∗∘⊕⊗∧∨'],
    [
      'Arrows',
      'to leftarrow leftrightarrow Rightarrow Leftarrow Leftrightarrow mapsto hookrightarrow uparrow downarrow',
      '→←↔⇒⇐⇔↦↪↑↓',
    ],
    [
      'Number systems',
      'mathbb{R} mathbb{Z} mathbb{Q} mathbb{N} mathbb{C} mathbb{F} mathbb{H} mathbb{P}',
      'ℝℤℚℕℂ𝔽ℍℙ',
    ],
    [
      'Geometry & delimiters',
      'angle perp parallel Vert vert lbrace rbrace [ ] langle rangle ell hbar aleph',
      '∠⊥∥‖|{}[]⟨⟩ℓℏℵ',
    ],
  ];

  const glyphs = new Map(),
    sections = groups.map(([title, words, letters]) => {
      const keys = words.split(' ');
      keys.forEach((k, i) => glyphs.set(k, [...letters][i]));
      return [title, keys];
    });
  const keys = [...glyphs.keys()],
    latex = (k) => (k.length === 1 ? k : '\\' + k),
    asKey = (s) => {
      const v = s.trim().replace(/^\\/, '');
      return glyphs.has(v) ? v : keys.find((k) => glyphs.get(k) === v);
    };
  function bounds(paths) {
    let x = Infinity,
      y = x,
      h = -Infinity,
      w = h;
    for (let line of paths)
      for (let [u, v] of line) {
        x = Math.min(u, x);
        w = Math.max(u, w);
        y = Math.min(y, v);
        h = Math.max(v, h);
      }
    return { x, y, w: w - x, h: h - y };
  }
  const aliases = {
    rightarrow: 'to',
    le: 'leq',
    ge: 'geq',
    ne: 'neq',
    varnothing: 'emptyset',
    implies: 'Rightarrow',
    iff: 'Leftrightarrow',
    gets: 'leftarrow',
    lvert: 'vert',
    rvert: 'vert',
    lVert: 'Vert',
    rVert: 'Vert',
  };
  const mathBottom = {},
    mathSpace = new Set();
  function prepare(paths, k, token) {
    let b = bounds(paths);
    const is = (...kk) => kk.includes(k),
      g = sections.findIndex((s) => s[1].includes(k));
    let height = 1.2,
      drop = 0.03,
      width = null;
    if (g === 0) {
      if (is('beta', 'zeta', 'xi', 'phi', 'varphi', 'psi')) {
        height = 2.05;
        drop = 0.56;
      }
      if (is('gamma', 'eta', 'mu', 'rho', 'varrho', 'chi', 'varsigma')) {
        height = 1.68;
        drop = 0.52;
      }
      if (is('theta', 'lambda', 'delta', 'vartheta')) height = 1.85;
    } else if (g === 1 || g === 7) height = 1.88;
    else if (g === 2) {
      height = is('int', 'oint', 'iint') ? 2.95 : is('sum', 'prod') ? 2.5 : 1.85;
      drop = is('int', 'oint', 'iint') ? 0.86 : is('sum', 'prod') ? 0.62 : 0.03;
    } else if (g === 8) {
      height = 2.2;
      drop = 0.45;
    } else if (g === 3) {
      height = 1.48;
      drop = 0.12;
    }
    if (is('infty')) width = 1.88;
    if (is('pi', 'tau')) height = 1.26;
    if (is('in', 'subseteq', 'cap', 'cup')) {
      height = 1.26;
      drop = 0.06;
    }
    if (is('partial')) {
      height = 1.72;
      drop = 0.02;
    }
    if (is('forall', 'exists')) {
      height = 1.78;
      drop = 0.13;
    }
    if (is('rho')) height = 1.87;
    if (is('theta')) height = 1.65;
    if (is('varphi')) height = 1.94;
    if (is('lbrace', 'rbrace')) height = 2.36;
    if (g === 4 || g === 5) width = is('cdot') ? 0.14 : is('circ', 'ast') ? 0.8 : 1.29;
    if (g === 6) width = is('uparrow', 'downarrow') ? 0.8 : 2.35;
    let s = width
      ? width / Math.max(0.001, b.w, b.h * (g === 6 ? 0.8 : 0.82))
      : height / Math.max(0.001, b.h, b.w * 0.57);
    if ([4, 5, 6].includes(g) || is('in', 'notin', 'subset', 'subseteq', 'cup', 'cap')) mathSpace.add(token);
    else mathSpace.delete(token);
    mathBottom[token] = width ? b.h * s * 0.5 - 0.59 : drop;
    G[token] = [
      [paths.map((line) => line.map(([u, v]) => [(u - b.x) * s * 1000, (v - b.y) * s * 1000])), null],
    ];
  }
  const byKey = new Map();
  net.forms.forEach((f, i) => {
    if (!byKey.has(f.key)) byKey.set(f.key, []);
    byKey.get(f.key).push({ ...f, i });
  });

  function rng(seed) {
    let s = seed >>> 0;
    return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function synth(k, rand, v) {
    const fs = byKey.get(k);
    let f = fs.reduce((a, b) => (b.count > a.count ? b : a));
    if (v > 0.05 && fs.length > 1) {
      const weights = fs.map((a) => Math.pow(a.count, 1.6));
      let r = rand() * weights.reduce((s, w) => s + w, 0);
      f = fs.find((a, j) => (r -= weights[j]) <= 0) || f;
    }
    const gain = Math.min(1, Math.sqrt(f.count / 5));
    let h = new Array(net.forms.length).fill(0);
    h[f.i] = 3;
    for (let i = 0; i < 10; i++) {
      const z = (rand() + rand() + rand() + rand() - 2) * Math.sqrt(3);
      h.push(Math.min(1.85, Math.max(-1.85, z)) * v * 1.24 * gain);
    }
    net.layers.forEach(([W, b], i) => {
      h = W.map((r, j) => {
        let x = b[j];
        for (let q = 0; q < r.length; q++) x += r[q] * h[q];
        return i < net.layers.length - 1 ? Math.tanh(x) : x;
      });
    });
    const out = f.base.map((x, i) => x + (h[i] / 15) * (0.3 + 0.7 * gain));
    let paths = [];
    for (let i = 0; i < out.length; i += 2 * net.points) {
      let path = [];
      for (let j = i; j < i + 2 * net.points; j += 2) path.push([out[j], out[j + 1]]);
      paths.push(
        path.map((p, j) =>
          j && j < path.length - 1
            ? [0, 1].map((k) => p[k] * 0.68 + 0.16 * (path[j - 1][k] + path[j + 1][k]))
            : p,
        ),
      );
    }
    // Keep the two ends of an arrow connected after decoding.
    if ((k === 'mapsto' && paths.length === 3) || (k === 'to' && paths.length === 2)) {
      const shaft = paths.at(-2),
        head = paths.at(-1);
      const tip = head.reduce((a, b) => (a[0] > b[0] ? a : b));
      const r = shaft[0][0] < shaft.at(-1)[0] ? shaft : [...shaft].reverse();
      const start = r[0],
        end = r.at(-1);
      let left = start;
      if (k === 'mapsto') {
        const stem = paths[0],
          a = stem[0][0],
          b = stem.at(-1)[0];
        stem.forEach((p, i) => (p[0] = 0.27 * p[0] + 0.73 * (a + ((b - a) * i) / (stem.length - 1))));
        left = stem[Math.floor(stem.length * 0.53)];
      }
      const dl = left.map((u, j) => u - start[j]),
        dr = tip.map((u, j) => u - end[j]);
      r.forEach((p, i) => {
        let t = i / (r.length - 1);
        for (let j = 0; j < 2; j++) p[j] += dl[j] * (1 - t) ** 3 + dr[j] * t ** 3;
      });
    }
    return paths;
  }
  const bigSigns = new Set();
  let radical = null;
  function learnedRoot(a) {
    const p = radical[0],
      B = bounds([p]),
      pts = p.map(([x, y]) => [(x - B.x) / B.w, (y - B.y) / B.h]);
    if (pts[0][0] > pts.at(-1)[0]) pts.reverse();
    let low = pts.findIndex((q) => q[1] > 0.96),
      i = pts.findIndex((q, j) => j > low && q[1] < 0.1);
    if (i < 0) i = pts.length - 2;
    const end = pts[i][0],
      top = a.top - 0.42,
      bottom = a.end + 0.13,
      width = a.w + 1.28;
    let line = pts.map(([x, y], j) => [
      j <= i ? (0.8 * x) / Math.max(0.18, end) : 0.8 + ((width - 0.8) * (x - end)) / Math.max(0.12, 1 - end),
      top + (j <= i ? (bottom - top) * y : Math.min(0.19, y * 1.32)),
    ]);
    return { width, line };
  }
  const rand = rng(seed ^ 0xa931fac);
  function encode(inp) {
    const missing = new Set();
    bigSigns.clear();
    radical = null;
    let expr = inp
      .replace(/\\epsilon(?![a-zA-Z])/g, '\\varepsilon')
      .replace(/\\phi(?![a-zA-Z])/g, '\\varphi')
      .replace(/\\(?:,|;|:)/g, '~')
      .replace(/\\(?:ldots|cdots)(?![A-Za-z])/g, '...')
      .replace(/^\$\$?([\s\S]+?)\$\$?$/, '$1')
      .replace(/\\(?:left|right)(?![a-zA-Z])/g, '')
      .replace(/\\([{}])/g, (_, s) => (s === '{' ? '\\lbrace ' : '\\rbrace '));

    if (/[$\uE000-\uF8FF]/.test(expr))
      throw Error('Enter one formula, with or without surrounding dollar signs.');
    expr = expr
      .replace(/\\(?:mathrm|mathit|operatorname|displaystyle|limits)(?![A-Za-z])/g, '')
      .replace(/\\(?:tfrac|dfrac)(?![A-Za-z])/g, '\\frac')
      .replace(/\\mathbb\s*([RZQNCFHP])(?![a-zA-Z])/g, '\\mathbb{$1}')
      .replace(
        /\\(sin|cos|tan|arctan|arccos|arcsin|log|ln|exp|lim|sup|inf|max|min|det|dim|ker|gcd|hom|mod)(?![a-zA-Z])/g,
        '{$1}',
      )
      .replace(/\\(?:qquad|quad)(?![a-zA-Z])/g, '~')
      .replace(/\\!/g, '');
    expr = expr.replace(/\\prime(?![a-zA-Z])/g, "'");
    let seq = 0;
    expr = expr.replace(/\\mathbb\s*\{[a-zA-Z]\}|\\[a-zA-Z]+|\\.|[^\s]/gu, (c) => {
      const v = c.replace(/^\\/, '').replaceAll(' ', ''),
        k = Object.hasOwn(aliases, v) ? aliases[v] : asKey(v);
      if (c === '{' || c === '}') return c;

      if (k === 'sqrt' && byKey.has('sqrt')) {
        radical = synth('sqrt', rand, amount / 100);
        return '\\sqrt ';
      }
      if (!k || k === 'sqrt') return c === '√' ? '\\sqrt ' : c;
      if (!byKey.has(k)) {
        if (k === 'omicron') return 'o';
        if (['+', '-', '=', 'times', 'cdot', 'sum', 'int'].includes(k)) return latex(k) + ' ';
        missing.add(k);
        return c;
      }
      const token = String.fromCharCode(0xe000 + seq++);

      if (['sum', 'prod', 'bigcap', 'bigcup'].includes(k)) bigSigns.add(token);
      prepare(synth(k, rand, amount / 100), k, token);
      return token;
    });
    if (missing.size) throw Error('Unsupported math symbol ' + [...missing].map(latex).join(', ') + '.');
    return expr;
  }
  return { encode, mathSpace, mathBottom, bigSigns, learnedRoot, hasRoot: () => !!radical };
}
