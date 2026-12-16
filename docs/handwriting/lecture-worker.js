'use strict';
// Lecture Ink III. Predict letter shapes, then adjust them in context with
// the bidirectional word model. Preserve the studio's spacing and line wraps.
function generate(model, text, seed = 305, variation = 68) {
  const G = model.glyphs,
    B = model.spacing;
  function synthesis(c, left, right, rand, v) {
    const extra = model.extra;
    const index = extra ? extra.chars.indexOf(c) : -1;
    if (index >= 0) {
      const features = Array(extra.chars.length).fill(0);
      features[index] = 3;
      for (let j = 0; j < 8; j++) {
        const z = (rand() + rand() + rand() + rand() - 2) * 1.73;
        features.push(Math.max(-1.8, Math.min(1.8, z)) * v * 0.88);
      }
      let q = features;
      for (const [j, [weights, bias]] of extra.layers.entries()) {
        q = weights.map((w, i) => {
          let t = bias[i];
          for (let r = 0; r < w.length; r++) t += w[r] * q[r];
          return j < 2 ? Math.tanh(t) : t;
        });
      }
      const n = extra.strokes[index];
      const a = extra.base[index].slice(0, n * 80).map((x,i) => x + q[i] / 12);
      const ys = a.filter((_,i) => i % 2);
      const top = Math.min(...ys);
      const scale = 1000 * extra.heights[c] / Math.max(.35, Math.max(...ys) - top);
      return Array.from({length: n}, (_,h) => Array.from({length:40}, (_,i) => {
        const p = 80*h+2*i;
        return [a[p]*scale, (a[p+1]-top)*scale];
      }));
    }
    const P = model.pen,
      id = (t) => (/^[a-z]$/.test(t || '') ? t.charCodeAt(0) - 97 : 26),
      k = id(c);
    if (k === 26 || P.count[k] < 30) return;
    let q = Array(86).fill(0);
    q[k] = 3;
    q[26 + id(left)] = 0.32;
    q[53 + id(right)] = 0.32;
    for (let i = 80; i < 86; i++) q[i] = (rand() + rand() + rand() + rand() - 2) * 1.35 * v;
    for (const [j, [weights, bias]] of P.layers.entries()) {
      q = weights.map((w, i) => {
        let t = bias[i];
        for (let r = 0; r < w.length; r++) t += w[r] * q[r];
        return j < 2 ? Math.tanh(t) : t;
      });
    }
    let shape = P.base[k].map((a, i) => 1000 * a + 100 * q[i]);
    const ys = shape.slice(0, 80 * P.strokes[k]).filter((_, i) => i % 2);
    const scale = (1000 * P.heights[c]) / Math.max(300, Math.max(...ys) - Math.min(...ys));
    shape = shape.map((n, i) => (n - (i % 2 ? Math.min(...ys) : 0)) * scale);
    return Array.from({ length: P.strokes[k] }, (_, h) =>
      Array.from({ length: 40 }, (_, i) => shape.slice(80 * h + 2 * i, 80 * h + 2 * i + 2)),
    );
  }

  const wordNet = model.word.net;
  function readWord(spelling, style) {
    const M = wordNet,
      sig = (z) => 1 / (1 + Math.exp(-z));
    function linear(a, w, b) {
      return w.map((r, i) => {
        let t = b[i];
        for (let j = 0; j < a.length; j++) t += r[j] * a[j];
        return t;
      });
    }
    const input = Array.from(spelling.toLowerCase(), (c, i) => {
      const f = Array(29).fill(0);
      f[c.charCodeAt(0) - 97] = 1;
      f[26] = (2 * i) / (spelling.length - 1) - 1;
      f[27] = Math.abs(f[26]) > 0.999 ? 1 : 0;
      f[28] = style;
      return f;
    });
    function scan(seq, suf) {
      const w = (k) => M['gru.' + k + '_l0' + suf];
      let h = Array(32).fill(0);
      return seq.map((x) => {
        const a = linear(x, w('weight_ih'), w('bias_ih')),
          b = linear(h, w('weight_hh'), w('bias_hh'));
        h = h.map((v, i) => {
          const r = sig(a[i] + b[i]),
            z = sig(a[i + 32] + b[i + 32]),
            n = Math.tanh(a[i + 64] + r * b[i + 64]);
          return n * (1 - z) + z * v;
        });
        return h;
      });
    }
    const l = scan(input, ''),
      r = scan([...input].reverse(), '_reverse').reverse();
    return input.map((_, i) => {
      const a = linear(l[i].concat(r[i]), M['head.0.weight'], M['head.0.bias']).map(Math.tanh);
      return linear(a, M['head.2.weight'], M['head.2.bias']).map(Math.tanh);
    });
  }
  function adaptWord(letters, s, v, state) {
    let j = 0;
    for (const hit of letters
      .map((o) => (/^[a-zA-Z]$/.test(o.c) ? o.c : ' '))
      .join('')
      .matchAll(/[a-zA-Z]{2,}/g)) {
      const word = hit[0],
        start = hit.index;
      const controls = readWord(word, 0.72 * v * Math.sin(state * 0.00003455 + 1.794 * j++));
      for (let i = 0; i < word.length; i++) {
        const o = letters[start + i],
          c = controls[i],
          a = o.w / s;
        if (i && /[a-z]/.test(word[i - 1])) o.g = Math.max(-0.21 * s, o.g + 0.3 * s * controls[i - 1][3]);
        if (!/[a-z]/.test(o.c)) continue;
        o.parts = o.parts.map((part) =>
          part.map(([p, q]) => {
            const x = p - o.min,
              y = q + o.offset,
              u = x / Math.max(0.05, a),
              h = Math.max(0, Math.min(1, (y + 2.1) / 3.3));
            const f = (k) =>
              (1 - h) * ((1 - u) * c[k] + u * c[k + 2]) + h * ((1 - u) * c[k + 4] + u * c[k + 6]);
            return [
              x * (1 + 0.25 * c[0]) + 0.105 * c[4] * (y + 0.5) + 0.1 * f(6),
              y * (1 + 0.2 * c[1]) + 0.23 * c[2] + 0.1 * c[5] * (4 * u * (1 - u)) + 0.11 * f(7),
            ];
          }),
        );
        o.offset = 0;
        o.min = 0;
        o.w *= 1 + 0.25 * c[0];
      }
    }
  }

  let state = seed,
    rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const s = 22,
    extra = 0.03,
    v = Math.min(100, Math.max(0, variation)) / 100;
  const input = text
    .replace(/[‘’]/g, "'")
    .replace(/[–—−]/g, '-')
    .replace(/…/g, '...')
    .replace(/×/g, 'x')
    .replace(/[“”"]/g, "''")
    .replace(/\t/g, '    ');
  const W = 1120,
    L = 65,
    R = W - L,
    dy = s * 4.05,
    Y = s * 2.8 + 24,
    missing = new Set(),
    last = {};
  let x = L,
    line = 0,
    drift = 0;
  // Keep all lines in a common coordinate system, including centered formulas.
  // The site's SVG renderer uses 36 units per character height.
  const points = [];
  function stroke(path) {
    for (const [u, z] of path)
      points.push({ x: Number(u.toFixed(2)) / 36, y: Number(z.toFixed(2)) / 36, lift: false });
    if (path.length) points[points.length - 1].lift = true;
  }
  function glyph(c, pos, word) {
    let forms = model.extra?.chars.includes(c) ? [[null, null]] : G[c],
      unknown = !forms;
    if (unknown) {
      missing.add(c);
      forms = [
        [
          [
            [
              [0, 0],
              [800, 0],
              [800, 1300],
              [0, 1300],
              [0, 0],
            ],
          ],
          null,
        ],
      ];
    }
    let i = v === 0 ? 0 : Math.floor(rand() * forms.length);
    if (v > 0 && last[c] === i) i = (i + 1) % forms.length;
    last[c] = i;
    let [a, d] = forms[i],
      t = v * rand() * 0.52,
      scale = 1 + v * (rand() - 0.5) * 0.22,
      slant = v * (rand() - 0.5) * 0.13;
    let neural = synthesis(c, word[pos - 1], word[pos + 1], rand, v);
    if (neural) {
      a = neural;
      d = null;
    }
    let bottom =
      {
        '∫': 0.93,
        g: 1.13,
        j: 1.13,
        y: 1.13,
        p: 1.02,
        q: 1.07,
        Q: 0.19,
        ',': 0.34,
        ';': 0.3,
        "'": -1.38,
        ')': 0.32,
        '(': 0.32,
        '-': -0.52,
        '+': -0.12,
        '=': -0.29,
        '.': -0.02,
      }[c] || 0;
    let min = Infinity,
      max = -Infinity,
      h = 0;
    let parts = a.map((q, k) =>
      q.map(([u, z], j) => {
        if (d) {
          u += t * d[k][j][0];
          z += t * d[k][j][1];
        }
        u = (u - z * slant) * scale * 0.001;
        z *= scale * 0.001;
        min = Math.min(u, min);
        max = Math.max(u, max);
        h = Math.max(h, z);
        return [u, z];
      }),
    );
    drift = 0.62 * drift + (rand() - 0.5) * 0.16 * v;
    return { c, parts, w: (max - min) * s, min, offset: bottom - h + drift + (rand() - 0.5) * 0.16 * v };
  }
  function gap(a, b) {
    let g = 0.18;
    if (/[a-z]/.test(a) && /[a-z]/.test(b)) g = B[0] + B[a.charCodeAt() - 96] + B[b.charCodeAt() - 70];
    if ('.,;:!?'.includes(b)) g = 0.16;
    if ('=+-'.includes(a) || '=+-'.includes(b)) g = 0.33;
    if (model.extra && ((a === '/' && /[0-9]/.test(b)) || (b === '/' && /[0-9]/.test(a)))) g = 0.33;
    if (model.extra && (a === '1' || b === '1') && /[0-9]/.test(a) && /[0-9]/.test(b)) g = 0.28;
    return s * (Math.max(-0.09, Math.min(0.33, g)) + extra + v * (rand() - 0.5) * 0.09);
  }
  function newline() {
    line++;
    x = L;
    drift = 0;
  }
  function equation(expr) {
    const tokens =
      expr
        .replace(/\\int(?![a-zA-Z])/g, '∫')
        .replace(/\\cdot\b/g, '·')
        .replace(/\\times\b/g, '×')
        .replace(/\\,|\\;|\\quad\b/g, '~')
        .match(/\\[a-zA-Z]+|\\.|[^\s]/gu) || [];
    let i = 0;
    function box(w, strokes) {
      const ys = strokes.flat().map((p) => p[1]);
      return { w, strokes, top: Math.min(0, ...ys), end: Math.max(0, ...ys) };
    }
    const move = (b, x, y, r = 1) => b.strokes.map((path) => path.map(([u, z]) => [x + r * u, y + r * z]));
    function atom(depth) {
      if (depth > 20) throw Error('Too many nested groups.');
      const c = tokens[i++];
      if (!c || ['}', '^', '_'].includes(c)) throw Error('Check the braces and scripts.');
      if (c === '{') {
        const b = row(depth + 1);
        if (tokens[i++] !== '}') throw Error('Missing closing brace.');
        return b;
      }
      if (c === '~') return box(0.42, []);
      if (c === '\\frac') {
        let a = atom(depth + 1),
          b = atom(depth + 1),
          r = 0.84,
          w = Math.max(a.w, b.w) * r + 0.54;
        return box(w, [
          ...move(a, (w - r * a.w) / 2, -0.92 - a.end * r, r),
          [
            [0.02, -0.59],
            [w * 0.51, -0.62],
            [w - 0.02, -0.64],
          ],
          ...move(b, (w - r * b.w) / 2, -0.28 - b.top * r, r),
        ]);
      }
      if (c === '\\sqrt') {
        let a = atom(depth + 1),
          w = a.w + 1.15,
          y = a.top - 0.25;
        return box(w, [
          [
            [0.05, -0.47],
            [0.26, -0.61],
            [0.55, 0.12],
            [0.92, y],
            [w, y - 0.03],
          ],
          ...move(a, 1.04, 0),
        ]);
      }
      if (c === '\\sum')
        return box(1.8, [
          [
            [1.62, -1.92],
            [0.1, -1.92],
            [1.07, -0.65],
            [0.07, 0.55],
            [1.69, 0.52],
          ],
        ]);
      if (c === '·')
        return box(0.21, [
          [
            [0.08, -0.55],
            [0.12, -0.54],
          ],
        ]);
      if (c === '×')
        return box(1.1, [
          [
            [0.12, -1.02],
            [0.98, -0.12],
          ],
          [
            [0.08, -0.12],
            [0.98, -1.04],
          ],
        ]);
      if (c.startsWith('\\')) throw Error('Unsupported command ' + c);
      const a = glyph(c, i - 1, tokens);
      return box(
        a.w / s,
        a.parts.map((path) => path.map(([u, z]) => [u - a.min, z + a.offset])),
      );
    }
    function row(depth) {
      let w = 0,
        strokes = [],
        prev = '';
      while (i < tokens.length && tokens[i] !== '}') {
        const c = tokens[i],
          a = atom(depth);
        if (prev) w += /[=+×·-]/.test(c + prev) ? 0.46 : 0.2;
        strokes.push(...move(a, w, 0));
        w += a.w;
        let advance = 0,
          seen = [];
        while (tokens[i] === '^' || tokens[i] === '_') {
          let sign = tokens[i++];
          if (seen.includes(sign)) throw Error('Group repeated scripts with braces.');
          seen.push(sign);
          const b = atom(depth + 1),
            r = 0.59;
          let y =
            sign === '^'
              ? Math.min(-1.1, a.top + 0.32) - b.end * r
              : Math.max(0.08, a.end - 0.25) - b.top * r;
          strokes.push(...move(b, w + 0.14, y, r));
          advance = Math.max(advance, 0.16 + b.w * r);
        }
        w += advance;
        prev = c;
      }
      return box(w, strokes);
    }
    const b = row(0);
    if (i < tokens.length || !b.w) throw Error('Check equation braces.');
    const zoom = Math.min(s, (R - L) / b.w),
      start = (W - zoom * b.w) / 2;
    if (zoom < 10) throw Error('Split this equation across shorter lines.');
    const need = Math.max(0, -b.top * zoom - (line === 0 ? Y - 18 : dy - 1.62 * s));
    line += Math.ceil((need / dy) * 4) / 4;
    for (const path of move(b, start, Y + line * dy, zoom)) stroke(path);
    line += Math.max(0, Math.ceil(((b.end * zoom + 2.55 * s - dy) / dy) * 4) / 4);
    x = L;
    drift = 0;
  }

  let errors = [];
  for (const [ln, raw] of input.split('\n').entries()) {
    if (ln) newline();
    if (raw.trim().startsWith('$')) {
      try {
        const expr = raw.trim();
        if (!expr.endsWith('$') || expr.length < 3) throw Error('Missing closing dollar sign.');
        equation(expr.slice(1, -1));
      } catch (e) {
        errors.push('Line ' + (ln + 1) + ' — ' + e.message);
      }
      continue;
    }
    for (let word of raw.match(/\s+|\S+/gu) || []) {
      if (word === '\n') {
        newline();
        continue;
      }
      if (/^\s/.test(word)) {
        x += 1.48 * s * word.length * (1 + v * 0.26 * Math.sin(x + line + seed));
        continue;
      }
      const letters = Array.from(word).map(glyph);
      letters.forEach((o, i) => {
        o.g = i ? gap(letters[i - 1].c, o.c) : 0;
      });
      adaptWord(letters, s, v, state);
      const width = letters.reduce((acc, o) => acc + o.w + o.g, 0);
      if (x > L && x + width > R) newline();
      for (let o of letters) {
        x += o.g;
        if (x + o.w > R) newline();
        for (let part of o.parts) {
          stroke(part.map(([u, z]) => [x + s * (u - o.min), Y + line * dy + s * (z + o.offset)]));
        }
        x += o.w;
      }
    }
  }

  if (errors.length) throw new Error(errors.join(' '));
  if (missing.size)
    throw new Error(
      'Lecture Ink III cannot write these characters yet — ' +
        [...missing].join(' ') +
        '. Please edit the text and try again.',
    );
  return [points];
}

self.onmessage = async ({ data }) => {
  try {
    const response = await fetch('models/lecture-v3.json?v=3');
    if (!response.ok) throw new Error('Could not load Lecture Ink III. Please try again.');
    const lines = generate(await response.json(), data.text, data.seed, data.variation);
    self.postMessage({ type: 'done', lines });
  } catch (error) {
    self.postMessage({ type: 'error', message: error.message });
  }
};
