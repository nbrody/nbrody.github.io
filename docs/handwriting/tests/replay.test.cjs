const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function preview() {
  let frame;
  const element = () => ({setAttribute(k,v) { this[k] = v; }, getAttribute(k) { return this[k]; }});
  const lines = ['M0 0 L10 0 M20 0 L30 0 ', 'M0 50 L10 50 '].map(d => ({...element(), d}));
  const svg = {querySelector: () => null, querySelectorAll: () => lines, append: dot => { svg.tip = dot; }};
  const context = {
    requestAnimationFrame(fn) { frame = fn; return 1; },
    cancelAnimationFrame() { frame = null; },
    document: {createElementNS: () => ({...element(), remove() { delete svg.tip; }})}
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../replay.js'), 'utf8'), context);
  const original = lines.map(l => l.d);
  const stop = context.replayHandwriting(svg, () => stop());
  return {svg, lines, stop, tick: t => frame(t), checkRestored() {
    assert.deepEqual(lines.map(l => l.d), original);
    assert.equal(svg.tip, undefined);
    assert.equal(frame, null);
  }};
}
test('replay interpolates within strokes, hides during lifts and finishes on the original SVG', () => {
  const p = preview();
  p.tick(0);
  p.tick(100);
  assert.ok(p.svg.tip.cx > 0 && p.svg.tip.cx < 10);
  assert.equal(p.lines[1].d, '');
  p.tick(300);
  assert.equal(p.svg.tip.visibility, 'hidden');
  assert.equal(p.lines[0].d, 'M0 0 L10 0 M20 0 ');
  p.tick(600);
  assert.equal(p.svg.tip.visibility, 'visible');
  assert.ok(p.svg.tip.cx > 20 && p.svg.tip.cx < 30);
  p.tick(1250);
  p.checkRestored();
});
test('Stop restores every path immediately', () => {
  const p = preview();
  p.tick(0);
  p.tick(1000);
  p.stop();
  p.checkRestored();
});
