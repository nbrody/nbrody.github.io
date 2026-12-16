const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = (name) => fs.readFileSync(path.resolve(__dirname, '..', name), 'utf8');
const context = vm.createContext({ self: {} });
for (const file of ['lecture-worker.js', 'math-ink.js']) vm.runInContext(read(file), context);
const model = JSON.parse(read('models/lecture-v3.json'));
const net = JSON.parse(read('models/math-v1.json'));
const run = (text, seed = 305, v = 68) => context.generate(model, text, seed, v, net)[0];
const bounds = (p) => ({
  x: Math.min(...p.map((q) => q.x)),
  y: Math.min(...p.map((q) => q.y)),
  right: Math.max(...p.map((q) => q.x)),
  bottom: Math.max(...p.map((q) => q.y)),
});
test('inline math shares the text baseline and keeps trailing punctuation', () => {
  const points = run('A $x$ is here.');
  assert.ok(bounds(points).bottom - bounds(points).y < 2.1);
  assert.deepEqual(points, run('A \\(x\\) is here.'));
  assert.deepEqual(run('$x$ and $y$.'), run('\\(x\\) and \\(y\\).'));
  assert.deepEqual(run('Before $$x$$ after'), run('Before\n$x$\nafter'));
  assert.deepEqual(run('$$x$$'), run('\\[\nx\n\\]'));
  assert.ok(bounds(run('A $x$.')).right > bounds(run('A $x$')).right);
});
test('fractions, limits and roots clear neighboring rows and wrap as a unit', () => {
  const src = '$$\\sum_{n=1}^{\\infty}\\frac{1}{n^2}=\\frac{\\pi^2}{6}$$';
  const before = run('A'),
    after = run('B');
  const p = run('A\n' + src + '\nB');
  const math = bounds(p.slice(before.length, -after.length));
  assert(math.y > bounds(p.slice(0, before.length)).bottom);
  assert(math.bottom < bounds(p.slice(-after.length)).y);
  const wrapped = run('Consider this important example of a function $\\sqrt{x^2+y^2}+\\alpha$.');
  assert(bounds(wrapped).right <= 1056 / 36);
});
test('all 60 trained labels render in mixed text without leaking generated glyphs', () => {
  const keys = new Set(net.forms.map((f) => f.key));
  assert.equal(keys.size, 60);
  for (const k of keys) {
    const cmd = k === 'sqrt' ? '\\sqrt{2}' : k.length === 1 ? k : '\\' + k;
    const p = run('Let $' + cmd + '$ be given.');
    assert.ok(p.length && p.at(-1).lift && p.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y)), cmd);
  }
  assert.ok(Object.keys(model.glyphs).every((c) => c.charCodeAt(0) < 0xe000));
});
test('math variation is reproducible and malformed input gives useful errors', () => {
  const src = 'Let $\\alpha\\in\\mathbb{R}$ and $\\beta=2$.';
  assert.deepEqual(run(src), run(src));
  assert.notDeepEqual(run(src), run(src, 742));
  assert.deepEqual(run(src, 3, 0), run(src, 42, 0));
  assert.throws(() => run('Try $x'), /closing dollar/);
  assert.throws(() => run('Try \\(x'), /closing/);
  assert.throws(() => run('Try $\\frac{1}$'), /brace/);
  assert.throws(() => run('Try $\\xyz$'), /Unsupported/);
});
