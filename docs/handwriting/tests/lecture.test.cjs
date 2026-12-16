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

test('default page and stroke geometry match Lecture Ink III', () => {
  assert.doesNotMatch(read('index.html'), /model-select|repair-leading-e/);
  assert.match(read('index.html'), /id="replay"/);
  const [points] = context.generate(model, 'Hello world.');
  const d = points.map(({x,y}, i) => (i === 0 || points[i-1].lift ? 'M' : 'L')
    + (x * 36).toFixed(2) + ' ' + (y * 36).toFixed(2)).join('');
  // Independent reference from the original studio, 22px, seed 305, variation 68.
  assert.equal(createHash('sha256').update(d).digest('hex'),
    '6630b08ec2a41466153a85ec99f3a51e8e34aacef8fa3960cf1306abf66bacb6');
  assert.notDeepEqual(context.generate(model, 'Hello world.', 402)[0], points);
});

test('V3 keeps multiline equations together and reports unsupported input', () => {
  const [points] = context.generate(model, 'Example\n$\\frac{1}{2}$');
  assert.ok(points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
  assert.ok(points.at(-1).lift);
  assert.throws(() => context.generate(model, 'café'), /é/);
  assert.throws(() => context.generate(model, '$x^2'), /closing dollar/);
});

test('the seven reviewed numeral 3 samples stay intact, including interpolation data', () => {
  const threes = model.glyphs['3'];
  assert.equal(threes.length, 7);
  assert.equal(createHash('sha256').update(JSON.stringify(threes)).digest('hex'),
    '6107c3799f806f9595c7bd322961dd473e01eb900d714869e737630e2091b447');
});
