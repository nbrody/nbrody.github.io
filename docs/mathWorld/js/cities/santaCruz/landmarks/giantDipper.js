/**
 * The Giant Dipper (1924): white timber trestle with red track on its mapped course, and two running trains.
 * The plan is the real one (OpenStreetMap); heights follow the published 70-foot crest and 65-foot first drop,
 * the rest of the profile is modelled from the order of hills, dips and fan curves.
 */
import * as THREE from 'three';
import { DIPPER } from '../data/tracks.js';
import { Batch } from '../kit.js';
import { Rail, Train, profile, timetable } from '../rail.js';

const WHITE = '#eeece4', WHITE2 = '#dedbd0', RED = '#b3322a', PLANK = '#a89a86';
const BASE = 4.5;                                                        // deck level of the Boardwalk here
/** [distance from the station, height above BASE]; a third entry marks a straight ramp. */
const HILLS = [[0, 1.6], [6, 1.6], [34, .9], [70, 1.1], [112, 1.3, 1], [188, 21.4], [196, 21.4], [268, 1.6], [318, 14.6], [346, 7.6], [377, 7.4], [414, 14.4], [436, 13.4], [482, 2.6], [516, 9.4], [549, 3.2], [580, 8.4], [604, 6], [630, 8.2], [672, 2], [700, 6], [729, 2.2], [750, 3.4], [766, 1.6], [781, 1.6]];
export const TOP = BASE + 21.4;

export function dipperRail() { const line = DIPPER.slice().reverse(), h = profile(HILLS); const start = line.findIndex(p => Math.hypot(p[0] - 1342.1, p[1] - 1050.6) < .3), L = [...line.slice(start), ...line.slice(0, start)]; let r = new Rail(L, () => 0, { step: 1.3 }); const k = 781 / r.length; return new Rail(L, s => BASE + h(s * k), { step: 1.3, bank: 5.5, maxBank: .6 }); }

function trestle(b, rail, field) {
    const N = rail.at.length, prev = [null, null]; const every = 2;
    for (let i = 0; i < N; i += every) {
        const q = rail.at[i], g = Math.min(field.at(q.p[0] + q.sx * 1.2, q.p[2] + q.sz * 1.2), field.at(q.p[0] - q.sx * 1.2, q.p[2] - q.sz * 1.2)) - .15, top = q.p[1] - .42, h = top - g; if (h < .5) { prev[0] = null; continue; }
        const W = 1.15, lev = []; for (let y = g + 2.9; y < top - .9; y += 2.9) lev.push(y); lev.push(top);
        const P = (o, y) => [q.p[0] + q.sx * o, y, q.p[2] + q.sz * o], spread = y => W + .15 * (top - y);
        for (const s of [-1, 1]) { b.beam(P(s * W, g), P(s * W, top), .16, .16, WHITE); if (h > 3.2) b.beam(P(s * spread(g), g), P(s * W, top), .15, .15, WHITE2); }
        let y0 = g; const now = [];
        lev.forEach((y, j) => { const o = h > 3.2 ? spread(y) : W, o0 = h > 3.2 ? spread(y0) : W; b.beam(P(-o - .15, y), P(o + .15, y), .06, .2, WHITE); if (y - y0 > 1.2) { if ((j + i / every) % 2) b.beam(P(-o0, y0), P(o, y), .05, .15, WHITE2); else b.beam(P(o0, y0), P(-o, y), .05, .15, WHITE2); } now.push([P(-o, y), P(o, y)]); y0 = y; });
        // Ledgers tie each bent to the next; every fourth bay also has long diagonals.
        if (prev[0]) { const m = Math.min(now.length, prev[0].length); for (let j = 0; j < m; j++) { const a = j === m - 1 ? now.length - 1 : j, c = j === m - 1 ? prev[0].length - 1 : j; for (const s of [0, 1]) { b.beam(prev[0][c][s], now[a][s], .06, .18, j === m - 1 ? WHITE : WHITE2); } if ((i / every) % 4 === 0 && j + 1 < m) for (const s of [0, 1]) b.beam(prev[0][j][s], now[j + 1][s], .05, .15, WHITE); } }
        prev[0] = now;
    }
}

function track(b, rail) {
    const N = rail.at.length;
    for (let i = 0; i < N; i++) { const j = i + 1; for (const s of [-1, 1]) { const o = s * .56; b.beam(rail.off(i, o, -.06), rail.off(j, o, -.06), .22, .24, RED); b.beam(rail.off(i, o * .98, .075), rail.off(j, o * .98, .075), .1, .03, '#9b9b97'); } b.beam(rail.off(i, -.95, -.24), rail.off(i, .95, -.24), .16, .1, RED); if (i % 2 === 0) b.beam(rail.off(i, -1.55, -.32), rail.off(i, 1.55, -.32), .12, .14, WHITE); }
    // Walkway boards and handrails on both sides, with the bulbs that outline the ride at night.
    for (let i = 0; i < N; i += 2) for (const s of [-1, 1]) { const a = rail.off(i, s * 1.45, -.22), c = rail.off(i + 2, s * 1.45, -.22); b.beam(a, c, .42, .05, PLANK); const up = (p, h) => [p[0], p[1] + h, p[2]]; b.beam(up(a, .95), up(c, .95), .06, .1, WHITE); b.beam(up(a, .5), up(c, .5), .05, .08, WHITE); b.beam(a, up(a, 1), .07, .07, WHITE); }
}

/** One car: two benches in a rounded red and gold body, facing +x. */
function car(color, trim) {
    const b = new Batch(); b.box(0, .18, 0, 1.9, .16, 1, '#2b2b2b'); for (const x of [-.65, .65]) for (const z of [-.5, .5]) b.at(x, .16, z, 0, q => q.box(0, -.1, 0, .26, .26, .08, '#555'));
    for (const z of [-.52, .52]) b.face([[-.95, .3, z], [.95, .3, z], [.95, .72, z], [.4, .66, z], [.1, .92, z], [-.35, .66, z], [-.7, .98, z], [-.95, .98, z]], color).face([[-.93, .42, z * 1.02], [.93, .42, z * 1.02], [.93, .5, z * 1.02], [-.93, .5, z * 1.02]], trim);
    b.box(.93, .3, 0, .1, .5, 1.04, color).box(-.93, .3, 0, .1, .72, 1.04, color); for (const x of [-.72, .08]) { b.box(x, .38, 0, .1, .66, .96, '#3a2d2a').box(x + .24, .34, 0, .46, .16, .96, '#3a2d2a'); for (const z of [-.24, .24]) { b.box(x + .22, .5, z, .24, .5, .36, ['#486b9a', '#c9823a', '#6a8d4f', '#b9b4a8'][(x > 0 ? 2 : 0) + (z > 0 ? 1 : 0)]); b.sphere(x + .22, 1.12, z, .12, '#c99a7a', 6); b.beam([x + .3, .92, z - .14], [x + .5, 1.34, z - .2], .07, .07, '#c99a7a'); b.beam([x + .3, .92, z + .14], [x + .5, 1.34, z + .2], .07, .07, '#c99a7a'); } b.beam([x + .5, .66, -.45], [x + .5, .66, .45], .05, .05, '#c9c9c4'); }
    return b.geometry();
}

export function buildGiantDipper({ group, field, solids }, M, signs) {
    const rail = dipperRail(), b = new Batch(); trestle(b, rail, field); track(b, rail);
    // The dark tunnel under the west loop, right after the station.
    const k0 = Math.round(8 / rail.step), k1 = Math.round(66 / rail.step); for (let i = k0; i < k1; i++) { const P = (n, o, h) => { const q = rail.at[n]; return [q.p[0] + q.sx * o, q.p[1] + h, q.p[2] + q.sz * o]; }; const G = p => [p[0], field.at(p[0], p[2]) - .2, p[2]]; for (const s of [-1, 1]) { const a = P(i, s * 1.75, 2.5), c = P(i + 1, s * 1.75, 2.5); b.face(s > 0 ? [G(a), G(c), c, a] : [G(c), G(a), a, c], i % 2 ? WHITE : WHITE2); b.face(s > 0 ? [a, c, P(i + 1, 0, 3.1), P(i, 0, 3.1)] : [c, a, P(i, 0, 3.1), P(i + 1, 0, 3.1)], '#8d3a30'); } }
    // Lift chain trough and the crest frame.
    for (let i = Math.round(112 / rail.step); i < Math.round(190 / rail.step); i++) b.beam(rail.off(i, 0, -.14), rail.off(i + 1, 0, -.14), .22, .1, '#4a4238');
    // Station platform between the two halves of the course, with its roof below the fly-over.
    const cx = 1347, cz = 1051.6, rot = .12; b.at(cx, BASE, cz, rot, q => { q.box(0, 0, 1.35, 15, 1.5, 1.9, PLANK); q.box(0, 0, -3.9, 15, 1.5, 1.3, PLANK); for (let x = -7; x <= 7; x += 2.8) { q.box(x, 1.5, 2.1, .16, 2.9, .16, RED); q.box(x, 1.5, -4.3, .16, 2.9, .16, RED); } q.box(0, 4.4, -1.1, 15.6, .14, 7, '#7d3a30'); q.box(0, 4.1, 2.35, 15.6, .55, .1, WHITE); q.rail([[-7.4, 1.5, 2.25], [7.4, 1.5, 2.25]], 1, WHITE, { r: .06 }); for (let i = 0; i < 5; i++) q.box(-8.2 - i * .32, 0, 1.35, .34, 1.4 - i * .28, 1.9, PLANK); });
    signs.board('GIANT DIPPER', cx + 1.7, BASE + 5.9, cz + 2.9, 11, 2.4, rot, { bg: '#b5231f', fg: '#fff3d0', border: '#f2c84b', px: 110, font: 'italic bold {}px Georgia, serif', double: true });
    signs.board('1924', cx - 5.6, BASE + 5.7, cz + 3.6, 2, 1.4, rot, { bg: '#f4ecd6', fg: '#7d241f', border: '#7d241f', px: 60 });
    for (const x of [-4, 0, 4]) b.at(cx, BASE, cz, rot, q => q.box(x + 1.4, 4.4, 2.5, .12, 1.4, .12, WHITE));
    // Rooftop letters on the ocean side, readable from the beach.
    const c = rail.at[Math.round(300 / rail.step)]; signs.board('GIANT DIPPER', c.p[0] - 16, BASE + 6.2, c.p[2] + 4.6, 19, 3.1, .17, { bg: '#f3efe2', fg: '#b3261f', border: '#b3261f', px: 120, font: 'bold {}px Georgia, serif', double: true }); b.at(c.p[0] - 16, BASE, c.p[2] + 4.4, .17, q => { for (let x = -8.5; x <= 8.5; x += 3.4) q.box(x, 0, 0, .18, 7.6, .18, WHITE); });
    group.add(b.mesh(M.matte));
    // Solid enough to keep people out of the structure at walking height, except under the high spans.
    for (let i = 0; i < rail.at.length; i += 2) { const q = rail.at[i], h = q.p[1] - field.at(q.p[0], q.p[2]); solids.box(q.p[0], q.p[2], rail.step * 2, 2.6, Math.atan2(q.dz, q.dx), q.p[1] - h - 1, q.p[1] + .3); }
    const lamps = new Batch(); for (let i = 0; i < rail.at.length; i += 3) for (const s of [-1, 1]) { const p = rail.off(i, s * 1.45, .84); lamps.box(p[0], p[1], p[2], .09, .09, .09, '#fff0c0'); } const L = lamps.mesh(M.lamp, { shadow: false }); L.castShadow = false; group.add(L);
    const time = timetable(rail, { zones: [[0, 7, 2.2], [66, 192, 3.1], [752, 790, 2.4]], stop: 1, hold: 16, min: 3.2 }); const A = new Train(rail, car('#c22a25', '#f0c64a'), M.gloss, 6, 2.15), B = new Train(rail, car('#2450a0', '#f0c64a'), M.gloss, 6, 2.15); group.add(A.mesh, B.mesh);
    return { update: (dt, t) => { A.place(time.at(t + 45)); B.place(time.at(t + 45 + time.period / 2)); } };
}
