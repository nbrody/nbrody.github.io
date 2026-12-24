/** The music venues and Lighthouse Point: tunes, performers and crowds, without a renderer. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderTune, TUNES } from '../js/cities/santaCruz/jam.js';
import { Puppets, stroll } from '../js/cities/santaCruz/puppets.js';
import { Solids } from '../js/city/collision.js';
import { Site } from '../js/cities/santaCruz/bandstand.js';
import * as catalyst from '../js/cities/santaCruz/landmarks/catalyst.js';
import * as moes from '../js/cities/santaCruz/landmarks/moesAlley.js';
import * as woodhouse from '../js/cities/santaCruz/landmarks/woodhouse.js';
import * as felton from '../js/cities/felton/landmarks/musicHall.js';
import * as lighthouse from '../js/cities/santaCruz/landmarks/lighthouseLife.js';

for (const name of Object.keys(TUNES).filter(n => n !== 'garden')) test(`${name} is a clean, even loop`, () => {
    const { left, right, rate } = renderTune(name), n = left.length, { bpm, bars } = TUNES[name]; assert(Math.abs(n / rate - bars * 240 / bpm) < .01); let peak = 0; const part = new Float64Array(8);
    for (let i = 0; i < n; i++) { const l = left[i], r = right[i]; if (!(Math.abs(l) <= 1 && Math.abs(r) <= 1)) assert.fail(`bad sample ${i}`); peak = Math.max(peak, Math.abs(l), Math.abs(r)); part[i * 8 / n | 0] += (l * l + r * r) / 2; }
    assert(peak > .8 && peak < .9); for (const e of part) { const db = 10 * Math.log10(e / (n / 8)); assert(db > -21 && db < -9, `an eighth of the loop plays at ${db.toFixed(1)} dB`); } assert(Math.abs(left[0] - left[n - 1]) < .25, 'click at the seam');
});

const flat = { at: () => 10 }, rail = new Solids(); rail.segment(424, 2475, 424, 2500, 9, 11); rail.segment(424, 2500, 431, 2530, 9, 11);
const CASTS = { catalyst: catalyst.people(), ...Object.fromEntries(Object.entries(moes.people()).map(([k, v]) => ['moes ' + k, v])), ...Object.fromEntries(Object.entries(woodhouse.people()).map(([k, v]) => ['woodhouse ' + k, v])), ...Object.fromEntries(Object.entries(felton.people()).map(([k, v]) => ['felton ' + k, v])), lighthouse: lighthouse.people(flat, rail) };
test('every venue has a band and a crowd, and nobody stands inside anybody else', () => {
    for (const [where, list] of Object.entries(CASTS)) { assert(list.length > (/felton out/.test(where) ? 4 : 10), `${where} is empty`); const still = list.filter(p => p.x !== 380); for (let i = 0; i < still.length; i++) for (let j = 0; j < i; j++) { const d = Math.hypot(still[i].x - still[j].x, still[i].z - still[j].z); assert(d > .42 || Math.abs(still[i].y - still[j].y) > .5, `${where}: ${j} and ${i} are ${d.toFixed(2)} m apart`); } }
    assert(CASTS.lighthouse.length > 70); assert(CASTS.lighthouse.filter(p => p.x > 419 && p.x < 431).length > 15, 'nobody at the rail'); for (const p of CASTS.lighthouse) if (p.x !== 380 && p.z > 2475 && p.z < 2500) assert(p.x < 424, 'somebody is outside the railing');
});
test('everyone keeps their feet on the floor and their arms attached', () => {
    for (const [where, list] of Object.entries(CASTS)) { const p = new Puppets(list, null), pos = p.geometry.attributes.position.array; for (let beat = 0; beat < 24; beat += 1.37) { p.set(beat); for (const { who, from, to } of p.bits) { const o = list[who]; for (let i = 3 * from; i < 3 * to; i += 3) { const y = pos[i + 1] - o.y, r = Math.hypot(pos[i] - o.x, pos[i + 2] - o.z); if (!(y > -.12 && y < 2.5 && r < 1.75)) assert.fail(`${where}: person ${who} at beat ${beat.toFixed(2)}: height ${y}, reach ${r}`); } } } }
});
test('walkers keep to their path and turn around at its ends', () => {
    const w = stroll([[0, 0], [10, 0], [10, 10]], { speed: 1 }); assert.deepEqual(w.where(5).slice(0, 2), [5, 0]); assert.deepEqual(w.where(15).slice(0, 2), [10, 5]); assert.deepEqual(w.where(25).slice(0, 2), [10, 5]); assert(Math.abs(w.where(5)[2] - 90) < 1e-9 && Math.abs(Math.abs(w.where(35)[2]) - 90) < 1e-9);
});
test('a site frame turns back into itself', () => { const s = new Site(100, -40, 1.1, 5), [u, v] = s.to(...s.at(3, 7)); assert(Math.abs(u - 3) < 1e-9 && Math.abs(v - 7) < 1e-9); assert(Math.abs(s.bearing(0, 1) - Math.atan2(s.s, -s.c) * 180 / Math.PI) < 1e-9); });
test('an upper story does not block the door below it', async () => {
    const { Batch } = await import('../js/cities/santaCruz/kit.js'), { wall } = await import('../js/cities/santaCruz/bandstand.js'), solids = new Solids(), site = new Site(0, 0, 0, 5), W = { day: new Batch(), room: new Batch(), solids, site };
    wall(W, [0, 0], [10, 0], 3.4, 7, { out: '#fff', holes: [{ a: 2, b: 8, y: 4, h: 1.5, glass: '#333' }] }); wall(W, [0, 0], [10, 0], -.4, 3.4, { out: '#fff', holes: [{ a: 4, b: 6, h: 2.6 }] });
    const blocks = x => [...solids.idx.cellAt(x, 0)].some(s => Math.min(s.ax, s.bx) < x && Math.max(s.ax, s.bx) > x && s.y0 < 6.7 && s.y1 > 5.3); assert(!blocks(5), 'the door is blocked'); assert(blocks(2) && blocks(9));
});
