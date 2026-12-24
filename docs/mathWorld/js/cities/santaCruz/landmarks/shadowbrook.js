/** Shadowbrook restaurant with its little cable car on the bank of Soquel Creek, and the Rispin Mansion upstream. */
import { Batch, Facades, angleOf, lerp } from '../kit.js';

const ROOF = { roofColor: '#3f6d6c', roofCover: 'wood' };
export const LOOKS = {
    w747176379: { style: 'craftsman', color: '#6f5843', roof: 'gable', slope: .8, overhang: .9, chimney: true, chimneyColor: '#8d877c', ...ROOF }, w747176380: { style: 'craftsman', color: '#6f5843', roof: 'gable', slope: .7, overhang: .7, chimney: false, ...ROOF },
    w1203369131: { style: 'craftsman', color: '#7a6249', roof: 'gable', slope: .7, overhang: .6, chimney: false, ...ROOF }, w1203369132: { style: 'craftsman', color: '#7a6249', roof: 'gable', slope: .7, overhang: .6, chimney: false, ...ROOF }, w1203369133: { style: 'craftsman', color: '#7a6249', roof: 'flat', chimney: false, ...ROOF }
};
const TOP = [6687.6, -53.6], FOOT = [6709.4, -57.3], RISPIN = [6557, -507];

/** The mansion is drawn below; drop the machine-traced pieces of its roof. Called from prepare(). */
export function prepareShadowbrook(world, doc) { doc.buildings = doc.buildings.filter(b => !(b.i[0] === 'm' && Math.hypot(b.p[0] / 10 - RISPIN[0], b.p[1] / 10 - RISPIN[1]) < 24)); }

function cableCar(b, kit, M) {
    const { field } = kit, y0 = field.at(...TOP) + .6, y1 = field.at(...FOOT) + .7, dx = FOOT[0] - TOP[0], dz = FOOT[1] - TOP[1], L = Math.hypot(dx, dz), rot = angleOf(dx / L, dz / L), P = (t, o, h) => [lerp(TOP[0], FOOT[0], t) - dz / L * o, lerp(y0, y1, t) + h, lerp(TOP[1], FOOT[1], t) + dx / L * o];
    for (const o of [-.75, .75]) b.beam(P(-.03, o, -.05), P(1.03, o, -.05), .1, .16, '#3c3a38').beam(P(-.03, o, -.28), P(1.03, o, -.28), .24, .3, '#5e4c3c'); for (let i = 0; i <= 18; i++) { const t = i / 18; b.beam(P(t, -1.05, -.2), P(t, 1.05, -.2), .16, .14, '#6b5846'); if (i % 3 === 0) for (const o of [-.75, .75]) { const p = P(t, o, -.3), g = field.at(p[0], p[2]) - .5; if (p[1] - g > .3) b.beam([p[0], g, p[2]], p, .2, .2, '#57483a'); } } b.beam(P(0, 0, .12), P(1, 0, .12), .04, .04, '#8d918f');
    b.at(TOP[0] - dx / L * 2.6, y0 - .2, TOP[1] - dz / L * 2.6, rot, q => { q.box(0, -.6, 0, 3.6, .7, 3.6, '#7a6652'); for (const s of [-1.5, 1.5]) for (const t of [-1.5, 1.5]) q.box(s, 0, t, .2, 2.9, .2, '#5a4636'); q.hip(0, 2.9, 0, 3.6, 3.6, 1.5, '#3f6d6c', 0, .6); });
    // Car: red cabin with a small roof, level on a wedge frame.
    const c = new Batch(), R = '#9c2f28', G = '#d9b25a'; c.box(0, .35, 0, 2.3, .14, 1.7, '#4b3a2e').beam([-1.1, .3, 0], [-1.1, .05, 0], .14, 1.4, '#3a3532'); for (const s of [-1, 1]) { c.box(0, .49, s * .8, 2.3, .85, .07, R).box(0, 1.32, s * .8, 2.3, .06, .1, G); for (const x of [-1.1, -.35, .35, 1.1]) c.box(x, 1.34, s * .8, .08, .85, .08, R); c.box(s * 1.12, .49, 0, .07, .85, 1.6, R).box(s * 1.12, 1.32, 0, .1, .06, 1.6, G); } c.box(0, 2.19, 0, 2.6, .1, 2, '#2e4b46').hip(0, 2.29, 0, 2.3, 1.7, .45, '#3f6d6c', 0, .1); c.box(0, .5, .5, 1.9, .42, .4, '#7a5a3e').box(0, .5, -.5, 1.9, .42, .4, '#7a5a3e');
    const m = c.mesh(M.gloss); m.rotation.y = rot; m.userData.near = [6698, -55, 420]; kit.group.add(m); return time => { const u = time / 46 % 1, k = u < .12 ? 0 : u < .5 ? (u - .12) / .38 : u < .62 ? 1 : 1 - (u - .62) / .38, e = k * k * (3 - 2 * k), p = P(.05 + e * .9, 0, 0); m.position.set(...p); };
}

/** Four floors of stucco stepping down the bank, tile roofs, and windows walled up after the fire of 2009. */
function rispin(b, f, kit) {
    const { field, solids } = kit, C = '#d8c6a6', T = '#a8593c', block = (x, z, w, d, rot, h, rise) => { const c = Math.cos(rot), s = Math.sin(rot), P = (a, o) => [x + a * c + o * s, z - a * s + o * c], ring = [...P(-w / 2, -d / 2), ...P(w / 2, -d / 2), ...P(w / 2, d / 2), ...P(-w / 2, d / 2)], g = Math.min(...[0, 2, 4, 6].flatMap(i => [0, .25, .5, .75].map(t => field.at(lerp(ring[i], ring[(i + 2) % 8], t), lerp(ring[i + 1], ring[(i + 3) % 8], t))))) - 2.5, y = 21.6 + h; f.ring(ring, g, y, { style: 'spanish', color: C, floor: 3.2, plain: true, roof: false }); solids.ring(ring, g, y); b.at(x, y, z, rot, q => { q.hip(0, 0, 0, w, d, rise, T, 0, .7); q.box(0, -.35, 0, w + .7, .35, d + .7, '#8d6a4e'); for (const [L, D, r] of [[w, d, 0], [d, w, Math.PI / 2], [w, d, Math.PI], [d, w, -Math.PI / 2]]) q.at(0, 0, 0, r, k => { const n = Math.max(2, Math.round(L / 3)); for (let F = 0; F < Math.floor((y - g - 1) / 3.2); F++) for (let i = 0; i < n; i++) k.box((i + .5 - n / 2) * L / n, -2.6 - F * 3.2, D / 2 + .01, 1.2, 1.65, .08, '#bfa988').box((i + .5 - n / 2) * L / n, -2.72 - F * 3.2, D / 2 + .06, 1.45, .12, .18, '#c9b492'); }); }); };
    block(6553.5, -513.5, 17, 8.4, angleOf(.58, .81), 6.4, 1.7); block(6561, -499, 11, 14.5, .02, 6.9, 2); block(6566.5, -504, 7, 7, .3, 3.4, 1.3);
}

export function buildShadowbrook(kit, M, signs) {
    const b = new Batch(), f = new Facades(kit.world), run = cableCar(b, kit, M); rispin(b, f, kit); const x = 6671, z = -51, y = kit.field.at(x, z);
    signs.board('SHADOWBROOK', x, y + 2.1, z, 3, .75, -1.95, { bg: '#4a3526', fg: '#e9d8a6', px: 80, font: 'italic bold {}px Georgia, serif', double: true }); for (const o of [-1.3, 1.3]) b.box(x + o * Math.cos(1.95), y - .3, z + o * Math.sin(1.95), .14, 3, .14, '#5a4636'); kit.group.add(b.mesh(M.matte), f.mesh());
    return { update(dt, t, eye) { if (Math.hypot(eye.x - 6698, eye.z + 55) < 420) run(t); } };
}
