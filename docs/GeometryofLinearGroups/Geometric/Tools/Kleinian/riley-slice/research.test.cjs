// Run with node --test research.test.cjs from the explorer directory.
const test = require('node:test'),
  assert = require('node:assert/strict');
const fs = require('node:fs'),
  vm = require('node:vm'),
  path = require('node:path');
const C = require('./researchCore'),
  D = require('./dotCore')(),
  F = require('./fordCore');
const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8'),
  html = read('index.html');
const chunk = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
const ctx = vm.createContext({ performance, postMessage: (r) => (ctx.result = r), onmessage: null });
vm.runInContext(
  'const DOT_QMAX=128;' +
    chunk('const QCAP =', 'const R0 = 30') +
    chunk('function exactPolyFor', 'const factorCache') +
    'buildPolynomials();',
  ctx,
);
test('deep Farey dots use the same trace recursion as rays', () => {
  for (const q of [4, 72, 73, 96, 128])
    for (const p of [1, q - 1]) {
      const dots = D.roots(p, q);
      assert.equal(dots.xy.length, q * 2);
      const ev = ctx.evaluator(p, q);
      assert.equal(ctx.exactPolyFor({ p, q }).length, q + 1);
      const [a, b] = ev(...dots.xy.slice(0, 2));
      assert.ok(Math.hypot(a + 2, b) < 1e-7);
    }
});
const quartic = C.parse('x^4 - 4x^3 + 4x^2 + 4');
test('two quartic lifts project to the same orbit', () => {
  assert.deepEqual(C.parse('4,0,4,-4,1'), quartic);
  for (const sign of ['+', '-']) assert.deepEqual(C.squareImage(C.parse('x^4' + sign + '2x^3+2')), quartic);
  assert.deepEqual(C.squareImage(C.parse('x^2-2')), [-2n, 1n]);
  assert.throws(() => C.parse('x^97'));
  assert.throws(() => C.parse('x + alert(1)'));
  const points = C.roots(quartic, ctx.newtonStep);
  const disks = points.map((p) => C.isolate(quartic, p));
  assert.equal(disks.filter((d) => d.inner).length, 2);
  assert.ok(C.dist(points[0], F.cuspOf(1, 4)) < 1e-8);
  assert.ok(C.verifyShimizu([], points[2], disks[2]));
  assert.ok(!C.verifyShimizu([], points[0], disks[0]));
  assert.equal(C.relation(quartic, 10), null);
});
test('the actual limit preview does not infer nonfreeness at a cusp', () => {
  vm.runInContext(
    ['fordCore.js', 'previewCore.js'].map((f) => read(f).split('if (typeof module')[0]).join('\n') +
      '\n' +
      chunk('const PV_SRC =', 'function pvWorker()') +
      ';this.source=PV_SRC;',
    ctx,
  );
  vm.runInContext(ctx.source, ctx);
  for (const [rr, ri] of C.roots(quartic, ctx.newtonStep)) {
    ctx.onmessage({
      data: { kind: 'limit', group: 'ext', rr, ri, W: 128, H: 96, px: 1, budget: 30000, gain: 1.7 },
    });
    assert.equal(ctx.result.verdict, rr > 0 ? 'ok' : 'nondiscrete');
  }
});
test('archived rational witnesses are freely nontrivial projective identities', () => {
  const words = vm.runInNewContext(read('frontier.js') + 'rileyRelators');
  assert.equal(Object.keys(words).length, 19);
  for (const [q, w] of Object.entries(words)) {
    const [n, d] = q.split('/').map(BigInt);
    assert.ok(C.checkWord(w, [-n, d]), q);
  }
  assert.ok(!C.checkWord('A A-1', [-1n, 1n]));
  assert.ok(C.relation([-1n, 1n], 8));
});
test('inverse branches and exact pullbacks', () => {
  for (const k of Object.keys(C.maps)) {
    for (const z of [
      [0, 0],
      [0.3, -0.75],
      [-2, 1],
      [1, 0],
    ]) {
      for (const w of C.inverse(z, k)) assert.ok(C.dist(C.iterate(w, k), z) < 1e-8);
    }
    const f = C.pullback([-1n, 1n], k);
    for (const z of C.roots(f, ctx.newtonStep)) assert.ok(C.dist(C.iterate(z, k), [1, 0]) < 1e-8);
  }
});
test('example path changes exactly the expected sampled faces', () => {
  const faces = [4.3, 3.5, 2.4, 1.8, 1.52].map((y) => F.fordDomain(1, y).faces);
  assert.deepEqual(
    faces.map((a) => a.length),
    [1, 3, 5, 7, 9],
  );
  assert.deepEqual(faces[1].map((f) => F.gammaName(f.word)).sort(), ['B', 'B⁻¹', 'E']);
});
