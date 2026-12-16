// Integer polynomials use ascending coefficients. No evaluation of user code.
function researchCore() {
  const abs = (x) => (x < 0n ? -x : x);
  function primitive(a) {
    a = a.slice();
    while (a.length > 1 && !a.at(-1)) a.pop();
    let d = 0n;
    for (let v of a) {
      v = abs(v);
      while (v) [d, v] = [v, d % v];
    }
    if (!d) return [0n];
    if (a.at(-1) < 0n) d = -d;
    return a.map((x) => x / d);
  }
  function parse(text) {
    let t = text.trim().toLowerCase().replace(/−/g, '-').replace(/[ρzt]/g, 'x');
    if (!t || t.length > 2048) throw Error('Enter a polynomial of up to 2,048 characters.');
    let a = [];
    if (t.includes(',')) {
      if (!/^[+-]?\d+(\s*,\s*[+-]?\d+)*$/.test(t))
        throw Error('Use comma-separated integers, constant first.');
      a = t.split(',').map((s) => BigInt(s.trim()));
    } else {
      t = t.replace(/\s+/g, '');
      if (!/^[+-]/.test(t)) t = '+' + t;
      while (t) {
        const m = /^([+-])(?:(\d+)?(\*?x)(?:\^(\d+))?|(\d+))(?=$|[+-])/.exec(t);
        if (!m || (!m[2] && m[3] === '*x')) throw Error('Use integer terms like x^3 - 2x + 1.');
        const k = m[3] ? Number(m[4] || 1) : 0;
        if (k > 96) throw Error('Maximum degree 96.');
        while (a.length <= k) a.push(0n);
        a[k] += (m[1] === '-' ? -1n : 1n) * BigInt(m[2] || m[5] || 1);
        t = t.slice(m[0].length);
      }
    }
    a = primitive(a);
    if (a.length < 2 || a.length > 97) throw Error('Use a nonconstant polynomial of degree ≤ 96.');
    if (a.some((v) => abs(v) > 10n ** 90n)) throw Error('Reduce coefficients to 90 digits or fewer.');
    return a;
  }
  function mul(a, b) {
    const r = Array(a.length + b.length - 1).fill(0n);
    a.forEach((x, i) => b.forEach((y, j) => (r[i + j] += x * y)));
    return r;
  }
  function plus(a, b, k = 1n) {
    const r = Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] || 0n) + k * (b[i] || 0n));
    while (r.length > 1 && !r.at(-1)) r.pop();
    return r;
  }
  function squareImage(f) {
    // Eliminate z between f(z)=0 and z²=rho. An even irreducible already descends.
    const e = f.filter((_, i) => !(i % 2)),
      o = f.filter((_, i) => i % 2);
    return o.some(Boolean) ? primitive(plus(mul(e, e), [0n, ...mul(o, o)], -1n)) : primitive(e);
  }
  function divides(a, f) {
    a = a.slice();
    for (let j = a.length - f.length; j >= 0; j--) {
      const v = a[j + f.length - 1];
      if (v % f.at(-1)) return false;
      const k = v / f.at(-1);
      for (let i = 0; i < f.length; i++) a[i + j] -= f[i] * k;
    }
    return !a.some(Boolean);
  }
  const norm = ([x, y]) => Math.hypot(x, y),
    dist = ([x, y], [a, b]) => Math.hypot(x - a, y - b);
  const sq = ([x, y]) => [x * x - y * y, 2 * x * y];
  const product = ([a, b], [x, y]) => [a * x - b * y, b * x + a * y];
  const sub = ([x, y], [a, b]) => [x - a, y - b];
  const div = ([x, y], [a, b]) => [(x * a + y * b) / (a * a + b * b), (y * a - x * b) / (a * a + b * b)];
  // Simultaneous Aberth iteration. Reject collisions or unconverged sets.
  function roots(f, step) {
    const n = f.length - 1,
      a = f.map((x) => Number(x) / Number(f[n]));
    if (n === 1) return [[-a[0], 0]];
    const R = 2 * Math.max(...a.slice(0, -1).map((x, i) => Math.abs(x) ** (1 / (n - i))));
    const p = Array.from({ length: n }, (_, i) => {
      const t = ((2 * i + 0.43) * Math.PI) / n,
        r = R * (0.75 + (0.25 * (i % 3)) / 2);
      return [r * Math.cos(t), r * Math.sin(t)];
    });
    let last = [];
    for (let it = 0; it < 450; it++) {
      last = p.map((z, i) => {
        let v = [1, 0],
          d = [0, 0];
        for (let j = n - 1; j >= 0; j--) {
          d = sub(product(d, z), [-v[0], -v[1]]);
          v = product(v, z);
          v[0] += a[j];
        }
        const w = div(v, d);
        let h = [0, 0];
        for (let j = 0; j < n; j++) if (i !== j) h = sub(h, div([-1, 0], sub(z, p[j])));
        p[i] = sub(z, div(w, sub([1, 0], product(w, h))));
        return norm(w) / (1 + norm(z));
      });
      if (Math.max(...last) < 1e-13 || (it > 60 && Math.max(...last) < 1e-7)) break;
    }
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 12 && step; k++) {
        const d = step(f, ...p[i]);
        if (!d) break;
        p[i] = sub(p[i], d);
        last[i] = norm(d) / (1 + norm(p[i]));
        if (last[i] < 1e-16) break;
      }
      if (Math.abs(p[i][1]) < 1e-14) p[i][1] = 0;
      if (
        !(last[i] < 1e-9) ||
        !Number.isFinite(norm(p[i])) ||
        p.some((q, j) => j < i && dist(q, p[i]) < 1e-10)
      )
        throw Error('Could not separate all roots at this precision.');
    }
    return p.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  }
  // Exact Rouché test on |z - (X+iY)/D| = r/D using translated Taylor coefficients.
  // l1 upper bounds and l-infinity lower bounds avoid floating-point inequalities.
  function isolate(f, [x, y]) {
    const D = 1n << 48n,
      X = BigInt(Math.round(x * Number(D))),
      Y = BigInt(Math.round(y * Number(D)));
    let a = [[f.at(-1), 0n]],
      scale = 1n;
    for (let i = f.length - 2; i >= 0; i--) {
      scale *= D;
      const b = a.map(([u, v], j) => [
        u * X - v * Y + (j ? a[j - 1][0] : scale * f[i]),
        u * Y + v * X + (j ? a[j - 1][1] : 0n),
      ]);
      b.push(a.at(-1));
      a = b;
    }
    for (const r of [64n, 4096n, 262144n]) {
      const [u, v] = a[1].map(abs);
      let other = 0n,
        t = 1n;
      for (let j = 0; j < a.length; j++) {
        if (j !== 1) other += t * (abs(a[j][0]) + abs(a[j][1]));
        t *= r;
      }
      if (r * (u > v ? u : v) > other) {
        const m = X * X + Y * Y;
        return { inner: m < (D - r) ** 2n, outer: m > (4n * D + r) ** 2n, r: Number(r) / Number(D) };
      }
    }
    return null;
  }
  // W = Y^m X^n ... Y^k. If c_W vanishes then [W X W^-1, X] is a relation.
  function relation(f, limit) {
    if (f.length === 2 && !f[0]) return 'Y = I';
    if (f.length - 1 > Math.ceil(limit / 2)) return null;
    let answer = null;
    function visit(c, d, left, w) {
      const Y = w.length % 2 === 0;
      for (let m = 1; m <= left && !answer; m++)
        for (const k of [m, -m]) {
          if (!w.length && k < 0) continue; // Simultaneous sign reversal conjugates by diag(1, −1).
          const b = Y ? plus(c, [0n, ...d], BigInt(k)) : plus(d, c, BigInt(k));
          const word = w.concat((Y ? 'Y' : 'X') + (k === 1 ? '' : '^(' + k + ')'));
          if (Y && b.length >= f.length && divides(b, f)) {
            answer = word.join(' ');
            return;
          }
          if (left - m >= (Y ? 2 : 1)) visit(Y ? b : c, Y ? d : b, left - m, word);
          if (answer) return;
        }
    }
    for (let n = 1; n <= limit && !answer; n++) visit([0n], [1n], n, []);
    return answer;
  }
  const maps = {
    cubic: { name: 'ρ(1 − ρ)²', word: 'X, (Y X⁻¹) Y (Y X⁻¹)⁻¹', coeff: [0, 1, -2, 1] },
    square: { name: '−ρ²', word: 'X, Y X Y⁻¹', coeff: [0, 0, -1] },
    double: { name: '2ρ', word: 'X, Y²', coeff: [0, 2] },
  };
  function iterate(z, k) {
    if (k === 'double') return z.map((x) => 2 * x);
    if (k === 'square') return sq(z).map((x) => -x);
    return product(z, sq(sub([1, 0], z)));
  }
  function inverse(z, k) {
    if (k === 'double') return [z.map((x) => x / 2)];
    if (k === 'square') {
      const x = Math.sqrt(Math.max(0, (norm(z) - z[0]) / 2)),
        y = (z[1] > 0 ? -1 : 1) * Math.sqrt(Math.max(0, (norm(z) + z[0]) / 2));
      return [
        [x, y],
        [-x, -y],
      ];
    }
    // Depressed cubic t³ − t/3 + 2/27 − z = 0, rho=t+2/3.
    const a = [z[0] / 2 - 1 / 27, z[1] / 2],
      b = sub(sq(a), [1 / 729, 0]);
    const s = inverse([-b[0], -b[1]], 'square')
      .map((v) => sub(a, v))
      .sort((u, v) => norm(v) - norm(u))[0];
    const r = norm(s) ** (1 / 3),
      t = Math.atan2(s[1], s[0]) / 3;
    return [0, 1, 2].map((i) => [
      2 / 3 + (r + 1 / (9 * r)) * Math.cos(t + (i * 2 * Math.PI) / 3),
      (r - 1 / (9 * r)) * Math.sin(t + (i * 2 * Math.PI) / 3),
    ]);
  }
  function pullback(f, k) {
    let p = [f.at(-1)];
    for (let i = f.length - 2; i >= 0; i--) {
      p = mul(p, maps[k].coeff.map(BigInt));
      p[0] += f[i];
    }
    return primitive(p);
  }
  // Multiply scaled integral matrices, testing projective identity and free reduction.
  function checkWord(s, f) {
    if (!s || f.length !== 2) return null;
    const n = -f[0],
      q = f[1],
      reduced = [];
    let a = 1n,
      b = 0n,
      c = 0n,
      d = 1n;
    for (const t of s.trim().split(/\s+/)) {
      if (!/^[AB](-?\d+)?$/.test(t)) return null;
      const g = t[0],
        k = BigInt(t.slice(1) || 1);
      if (g === 'A') {
        b += k * a;
        d += k * c;
      } else {
        a = a * q + b * n * k;
        c = c * q + d * n * k;
        b *= q;
        d *= q;
      }
      const e = k + (reduced.at(-1)?.[0] === g ? reduced.pop()[1] : 0n);
      if (e) reduced.push([g, e]);
    }
    if (b || c || a !== d || !reduced.length) return null;
    return reduced.map(([g, n]) => (g === 'A' ? 'X' : 'Y') + (n === 1n ? '' : '^(' + n + ')')).join(' ');
  }
  // Certify a Shimizu word over an isolated rho disk by Gaussian integer ball arithmetic.
  // For W=G E use c_W² = -rho d_G². For W=G use c_W² directly.
  function verifyShimizu(word, p, disk) {
    if (!disk) return false;
    const D = 1n << 48n,
      X = BigInt(Math.round(p[0] * Number(D))),
      Y = BigInt(Math.round(p[1] * Number(D)));
    const z = [X, Y, BigInt(disk.r * Number(D))];
    const times = ([x, y, e], [u, v, h]) => {
      const gap = (abs(x) + abs(y)) * h + (abs(u) + abs(v)) * e + e * h;
      return [(x * u - y * v) / D, (x * v + y * u) / D, 2n + (gap + D - 1n) / D];
    };
    let c = [0n, 0n, 0n],
      d = [D, 0n, 0n];
    word.forEach((n, i) => {
      const v = i % 2 ? c : times(d, z),
        u = i % 2 ? d : c;
      for (let j = 0; j < 3; j++) u[j] += v[j] * BigInt(j === 2 ? Math.abs(n) : n);
    });
    const [x, y, r] = word.length % 2 ? times(c, c) : times(times(d, d), z);
    return r < D && x * x + y * y > r * r && x * x + y * y < (D - r) ** 2n;
  }
  return {
    checkWord,
    verifyShimizu,
    parse,
    primitive,
    squareImage,
    divides,
    roots,
    isolate,
    relation,
    dist,
    norm,
    sq,
    maps,
    iterate,
    inverse,
    pullback,
    plus,
    mul,
  };
}
if (typeof module !== 'undefined') module.exports = researchCore();
