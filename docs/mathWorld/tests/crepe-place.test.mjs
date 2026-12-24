/** Grateful Sunday at the Crepe Place: the dancers, the jam and the garden, without a renderer. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderTune, TUNES } from '../js/cities/santaCruz/jam.js';
import { BandSound } from '../js/cities/santaCruz/bandSound.js';
import { joint, Puppets } from '../js/cities/santaCruz/puppets.js';
import { at, inGarden, people, plantGarden, STAGE } from '../js/cities/santaCruz/landmarks/crepePlace.js';

test('the jam is a clean, even loop of the right length', () => {
    const { left, right, rate } = renderTune('garden'), n = left.length, { bpm, bars } = TUNES.garden; assert(Math.abs(n / rate - bars * 240 / bpm) < .01); let peak = 0; const part = new Float64Array(8);
    for (let i = 0; i < n; i++) { const l = left[i], r = right[i]; if (!(Math.abs(l) <= 1 && Math.abs(r) <= 1)) assert.fail(`bad sample ${i}`); peak = Math.max(peak, Math.abs(l), Math.abs(r)); part[i * 8 / n | 0] += (l * l + r * r) / 2; }
    assert(peak > .8 && peak < .9); for (const e of part) { const db = 10 * Math.log10(e / (n / 8)); assert(db > -20 && db < -10, `an eighth of the loop plays at ${db.toFixed(1)} dB`); }
    assert(Math.abs(left[0] - left[n - 1]) < .25, 'click at the seam');
});

test('the band fades with distance and is silent across town', () => {
    let last = 2; for (let d = 0; d < 200; d += 5) { const v = BandSound.loudness(d); assert(v <= last && v >= 0); last = v; } assert.equal(BandSound.loudness(8), 1); assert.equal(BandSound.loudness(131), 0);
});

test('limbs keep their length and reach what they can', () => {
    const near = joint([0, 1, 0], [.2, .7, -.2], .3, .3, [1, 0, 0]), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); assert(d(near.end, [.2, .7, -.2]) < 1e-9); assert(Math.abs(d([0, 1, 0], near.mid) - .3) < 1e-9 && Math.abs(d(near.mid, near.end) - .3) < 1e-9);
    const far = joint([0, 0, 0], [5, 0, 0], .3, .3, [0, 1, 0]); assert(d(far.end, [0, 0, 0]) < .6001);
});

test('everyone stays on their feet, in the garden, at every beat', () => {
    const list = people(), p = new Puppets(list, null), pos = p.geometry.attributes.position.array, floor = list.map(q => q.y); assert(list.length > 40); for (const q of list) assert(inGarden(q.x, q.z), 'somebody stands outside');
    for (let beat = 0; beat < 32; beat += .37) { p.set(beat); for (const { who, from, to } of p.bits) { const o = list[who]; for (let i = 3 * from; i < 3 * to; i += 3) { const y = pos[i + 1] - floor[who], r = Math.hypot(pos[i] - o.x, pos[i + 2] - o.z); if (!(y > -.09 && y < 2.35 && r < 1.35)) assert.fail(`person ${who} at beat ${beat.toFixed(2)}: height ${y}, reach ${r}`); } } }
    const before = pos.slice(); p.set(3.1); let moved = 0; for (let i = 0; i < pos.length; i++) moved = Math.max(moved, Math.abs(pos[i] - before[i])); assert(moved > .2, 'nobody is dancing');
});

test('garden trees replace the measured ones and leave the stage free', () => {
    const [x, z] = at(5, 12), T = { n: 2, x: Float32Array.of(x, 0), z: Float32Array.of(z, 0), h: Float32Array.of(3, 9), r: Float32Array.of(1, 2), sp: Uint8Array.of(0, 3), seed: Uint8Array.of(1, 2) }, out = plantGarden(T, { meta: { species: ['broadleaf', 'oak', 'maple', 'redwood', 'shrub'] } });
    assert.equal(out.h[0], 9); assert.equal(out.sp[0], 3); for (let i = 1; i < out.n; i++) { const [sx, sz] = at(STAGE.u, STAGE.v); assert(Math.hypot(out.x[i] - sx, out.z[i] - sz) > 3.5); }
});
