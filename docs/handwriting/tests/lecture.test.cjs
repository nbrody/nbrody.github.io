const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const context = {self: {}};
vm.runInNewContext(read('lecture-worker.js'), context);
const model = JSON.parse(read('models/lecture-v3.json'));

function strokeHash(points) {
  const d = points.map(({x,y}, i) => (i === 0 || points[i-1].lift ? 'M' : 'L')
    + (x * 36).toFixed(2) + ' ' + (y * 36).toFixed(2)).join('');
  return createHash('sha256').update(d).digest('hex');
}

test('default page and stroke geometry match Expanded V3', () => {
  assert.doesNotMatch(read('index.html'), /model-select|repair-leading-e/);
  assert.match(read('index.html'), /id="replay"/);
  const [points] = context.generate(model, 'Hello world.');
  // Independent reference from the reviewed Expanded V3 preview, 22px, seed 305, variation 68.
  assert.equal(strokeHash(points),
    '55fa0c3533d712ad896d4895f29b4355de2a7410aadb404ab605eab516cd9d6d');
  assert.notDeepEqual(context.generate(model, 'Hello world.', 402)[0], points);
});

test('V3 keeps multiline equations together and reports unsupported input', () => {
  const [points] = context.generate(model, 'Example\n$\\frac{1}{2}$');
  assert.ok(points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
  assert.ok(points.at(-1).lift);
  assert.throws(() => context.generate(model, 'café'), /é/);
  assert.throws(() => context.generate(model, '$x^2'), /closing dollar/);
});

test('the expanded decoder supplies all 42 additional letters and numerals', () => {
  assert.equal(model.extra.chars, 'jkqvwzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789');
  for (const [index, c] of [...model.extra.chars].entries()) {
    assert.equal(model.glyphs[c], undefined);
    const [points] = context.generate(model, c);
    assert.ok(points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
    assert.equal(points.filter(p => p.lift).length, model.extra.strokes[index]);
  }
});

test('E, K, 1, 3 and numerical spacing match the reviewed preview', () => {
  const [points] = context.generate(model, 'EK ek KERNEL 11:11 101 1/3 3.14');
  assert.equal(strokeHash(points), 'b04cf0ef438d2bd412f7581dd9eb60d15b142ffa4a6d06a2f04a505d18c5ded4');
});
