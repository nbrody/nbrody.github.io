/**
 * The outside of McHenry: tall board-marked concrete piers, black-framed glass two stories high, the overhanging fourth
 * floor with its paired narrow windows, the open colonnade around the courtyard, and the glass addition of 2008.
 */
import { atrium } from './atrium.js';
import { lerp, shade } from '../kit.js';
import { random, wall } from '../bandstand.js';
import { books, pane } from './rooms.js';
import { COURT, EAST, L3, L4, ROOF, TOP, rect, ring, site } from './plan.js';

const BOARD = '#9b9488', PANEL = '#b5afa2', DARK = '#1b1d1f', WHITE = '#bab6ac';
const length = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
/** Paired narrow windows of the fourth floor along an edge, as holes for wall(). */
export function slits(L, bay = 4.45) { if (L < 3.4) return []; const n = Math.max(1, Math.round(L / bay)), w = L / n, out = []; for (let i = 0; i < n; i++) for (const s of w > 3 ? [-.55, .55] : [0]) { const c = (i + .5) * w + s; out.push({ a: c - .31, b: c + .31, y: 11.35, h: 3.2 }); } return out; }
/** The same windows seen from a room whose wall runs along part of that edge: from `from` to `to` in meters along it. */
export const slitsIn = (L, from, to, bay) => slits(L, bay).filter(o => o.a > from + .1 && o.b < to - .1).map(o => ({ ...o, a: o.a - from, b: o.b - from }));
export const COURT_BAY = 2.13;

export function buildShell(ctx) {
    const { day, glass, lamp, dark, solids, decks } = ctx, r = random(1966);
    /** Board-marked concrete: courses of slightly different gray with a joint between them. */
    const concrete = (u, v, w, d, y0, y1, color = BOARD, step = 1.32) => { for (let y = y0; y < y1 - .01; y += step) { const h = Math.min(step, y1 - y); day.box(u, y, v, w, h - .018, d, shade(color, .94 + r() * .12)); } day.box(u, y0, v, w - .03, y1 - y0, d - .03, shade(color, .55)); };
    const slab = (p, q, y0, y1, color, t = .3) => { const L = length(p, q), rot = Math.atan2(-(q[1] - p[1]), q[0] - p[0]), n = Math.max(1, Math.round(L / 3)); for (let i = 0; i < n; i++) for (let y = y0; y < y1 - .01; y += 1.32) { const s = (i + .5) / n; day.box(lerp(p[0], q[0], s), y, lerp(p[1], q[1], s), L / n - .015, Math.min(1.32, y1 - y) - .015, t, shade(color, .94 + r() * .12), rot); } };
    /**
     * What one sees through the glass of a floor that is closed: a lit ceiling, shelves of books, tables. `inn` points
     * from the glass into the building.
     */
    const display = (p, q, y, h, inn, depth = 5, kind = 0) => {
        const L = length(p, q), rot = Math.atan2(-(q[1] - p[1]), q[0] - p[0]), s = inn[0] * Math.sin(rot) + inn[1] * Math.cos(rot) > 0 ? 1 : -1;
        lamp.at((p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2, rot + (s > 0 ? 0 : Math.PI), b => {
            b.face([[-L / 2, .03, depth], [L / 2, .03, depth], [L / 2, .03, 0], [-L / 2, .03, 0]], '#4a4a34').face([[-L / 2, h, 0], [L / 2, h, 0], [L / 2, h, depth], [-L / 2, h, depth]], '#8a7f6a').face([[L / 2, 0, depth], [-L / 2, 0, depth], [-L / 2, h, depth], [L / 2, h, depth]].reverse(), kind === 1 ? '#7f8a35' : '#6d675a');
            for (const e of [-1, 1]) b.face([[e * L / 2, 0, 0], [e * L / 2, 0, depth], [e * L / 2, h, depth], [e * L / 2, h, 0]], '#5a554a');
            for (let x = -L / 2 + 1; x < L / 2 - .6; x += 2.4) { b.box(x, h - .05, depth * .3, 1.5, .03, .14, '#fff2d2').box(x, h - .05, depth * .72, 1.5, .03, .14, '#fff2d2'); }
            for (let x = -L / 2 + 1.4; x < L / 2 - 1.2; x += 2.9) if (r() < .72) b.at(x, 0, depth - .5, 0, k => { const wide = 1.9; k.box(0, 0, 0, wide, 2.1, .3, '#5b4632'); for (let i = 0; i < 5; i++) k.at(0, .1 + i * .4, -.16, 0, f => books(f, -wide / 2 + .05, wide / 2 - .05, 0, 0, r, .32, .05)); });
            for (let x = -L / 2 + 2.2; x < L / 2 - 1.6; x += 4.4) { b.box(x, .7, 1.7, 1.9, .05, .9, '#a9743f').box(x, 1.05, 1.7, 1.4, .06, .1, '#ffe9b8'); for (const e of [-.6, .6]) b.box(x + e, 0, 1.05, .42, .82, .42, ['#5f4478', '#6d8a3a', '#8a4a2e'][r() * 3 | 0]).box(x + e, 0, 2.35, .42, .82, .42, ['#5f4478', '#6d8a3a', '#2f5a68'][r() * 3 | 0]); }
        });
    };
    /** Several floors of glass with slab edges between them. */
    const curtain = (p, q, inn, y0, floors, h, { depth = 5, n, kind = 0 } = {}) => { const L = length(p, q), N = n || Math.max(2, Math.round(L / 1.48)); for (let i = 0; i < floors; i++) { const y = y0 + i * h; display(p, q, y + .2, h - .6, inn, depth, kind); pane(ctx, p, q, y + .2, y + h - .3, { n: N, bars: [y + h * .55] }); slab(p, q, y + h - .3, y + h + .2, '#8f8b82', .16); } };
    const base = (p, q, y1, color = BOARD) => slab(p, q, -12, y1, color, .4);

    // ---- the original building, north front: piers in front of glass two stories high
    for (let i = 0; i <= 9; i++) concrete(.35 + i * 4.42, -.2, .55, .95, -4, L4 - .3); for (let i = 0; i <= 11; i++) concrete(47.7 + i * 4.48, -.2, .55, .95, -9, L4 - .3);
    day.box(20.2, 4.75, .2, 40.2, .55, .3, DARK); display([.3, .35], [26.8, .35], L3, 4.7, [0, 1], 4.4); display([36.4, .35], [40.3, .35], L3, 4.7, [0, 1], 4.4); lamp.box(28.95, L3, .46, 4.3, 4.9, .05, '#77715f'); pane(ctx, [.3, .35], [40.3, .35], L3 + .05, L4 - .3, { n: 27, bars: [L3 + 2.6] });
    pane(ctx, [.3, .35], [18, .35], 0, 4.75, { n: 12, bars: [2.9] }); pane(ctx, [23, .35], [40.3, .35], 0, 4.75, { n: 11, bars: [2.9] }); pane(ctx, [18, .35], [23, .35], 2.9, 4.75, { n: 4 }); for (const u of [18, 19.67, 21.33, 23]) day.box(u, 0, .35, .09, 2.9, .12, DARK);
    for (const [u, s] of [[18.06, 1], [21.27, -1], [22.94, -1], [19.73, 1]]) { glass.at(u, .05, -.35, 0, b => b.face([[0, 0, -.68], [0, 0, .68], [0, 2.7, .68], [0, 2.7, -.68]], '#9fb4ba')); for (const v of [-1, .3]) day.box(u, .03, v, .06, 2.75, .07, DARK); for (const y of [.03, 2.7]) day.box(u, y, -.35, .06, .08, 1.36, DARK); day.box(u + s * .06, 1, -.8, .04, .5, .04, '#c9cdcd'); }
    solids.segment(...site.at(.3, .35), ...site.at(18, .35), site.y - 1, site.y + L4); solids.segment(...site.at(23, .35), ...site.at(40.3, .35), site.y - 1, site.y + L4); solids.segment(...site.at(18, .35), ...site.at(23, .35), site.y + 2.8, site.y + L4);
    // North front east of the stair tower, where the ground falls away.
    base([47.3, .2], [97.2, .2], -.4); curtain([47.4, .4], [97.1, .4], [0, 1], -.2, 2, L3, { n: 33 }); for (let i = 0; i < 11; i++) dark.box(50 + i * 4.48, -3.6, -.02, 2.4, 1.5, .06, '#20292e');
    // Stair tower, west side and the low strip at the northwest corner.
    for (const [p, q] of [[[40.1, 0], [40.1, -6.5]], [[40.1, -6.5], [47.3, -6.5]], [[47.3, -6.5], [47.3, 0]]]) slab(p, q, -7, L4 + .1, BOARD, .4); for (const y of [1.2, 6.4]) dark.box(43.7, y, -6.72, .7, 3, .06, '#20292e');
    slab([.1, 0], [.1, 41.8], -9, L4, BOARD, .4); for (let i = 0; i < 9; i++) for (const y of [1, 6.2]) dark.box(-.12, y, 2.6 + i * 4.5, .06, 2.9, .75, '#222b30'); slab([-3.5, .1], [-3.5, 18.7], -9, 3.4, BOARD, .3); slab([-3.5, .1], [0, .1], -9, 3.4, BOARD, .3); slab([-3.5, 18.7], [0, 18.7], -9, 3.4, BOARD, .3); day.box(-1.75, 3.35, 9.4, 3.6, .2, 18.8, '#a9a69c');
    solids.ring(rect([-3.6, 0, 0, 18.7]), site.y - 9, site.y + 3.5, true); solids.segment(...site.at(0, 0), ...site.at(0, 41.8), site.y - 9, site.y + ROOF);
    // ---- around the courtyard: glass walls set back under the fourth floor
    pane(ctx, [12.6, 19.3], [27.4, 19.3], 0, 4.75, { n: 10, bars: [2.9] }); pane(ctx, [30.6, 19.3], [40.3, 19.3], 0, 4.75, { n: 7, bars: [2.9] }); pane(ctx, [27.4, 19.3], [30.6, 19.3], 2.9, 4.75, { n: 2 }); for (const u of [27.4, 30.6]) day.box(u, 0, 19.3, .09, 2.9, .12, DARK); for (const u of [27.46, 30.54]) { glass.at(u, .05, 20.05, 0, b => b.face([[0, 0, -.7], [0, 0, .7], [0, 2.7, .7], [0, 2.7, -.7]], '#9fb4ba')); for (const v of [19.38, 20.72]) day.box(u, .03, v, .06, 2.75, .07, DARK); day.box(u, 2.7, 20.05, .06, .08, 1.4, DARK).box(u, .03, 20.05, .06, .08, 1.4, DARK); }
    day.box(26.5, 4.75, 19.3, 27.9, .55, .3, DARK); display([12.6, 19.3], [40.5, 19.3], L3, 4.7, [0, -1], 4.4); pane(ctx, [12.6, 19.3], [40.5, 19.3], L3 + .05, L4 - .3, { n: 19, bars: [L3 + 2.6] });
    solids.segment(...site.at(12.5, 19.3), ...site.at(27.4, 19.3), site.y - 1, site.y + L4); solids.segment(...site.at(30.6, 19.3), ...site.at(40.7, 19.3), site.y - 1, site.y + L4); solids.segment(...site.at(27.4, 19.3), ...site.at(30.6, 19.3), site.y + 2.8, site.y + L4);
    curtain([12.5, 19.4], [12.5, 41.6], [-1, 0], 0, 2, L3, { n: 15 }); curtain([40.6, 19.4], [40.6, 41.7], [1, 0], 0, 2, L3, { n: 15, kind: 1 }); slab([.1, 41.7], [12.4, 41.7], -4, L4, BOARD, .35); for (const u of [3.4, 9]) for (const y of [1, 6.2]) dark.box(u, y, 41.9, .8, 2.9, .06, '#222b30');
    solids.segment(...site.at(12.5, 19.3), ...site.at(12.5, 41.8), site.y - 1, site.y + L4); solids.segment(...site.at(0, 41.8), ...site.at(12.5, 41.8), site.y - 4, site.y + ROOF);
    // Piers of the colonnade in pairs along the south edge, singly around the court.
    const post = (u, v, w = .5, d = .8) => { concrete(u, v, w, d, -1.6, L4 - .25); solids.box(...site.at(u, v), w, d, site.rot, site.y - 2, site.y + L4 - .2); }; for (let i = 0; i < 7; i++) { const u = 14.2 + i * 4.3; for (const s of [-.42, .42]) post(u + s, 41.2, .34, .8); } for (let i = 0; i <= 5; i++) { const u = 13.9 + i * 4.2; if (Math.abs(u - 29) > 1.6) post(u, 21.9); post(u, 34.9); } for (const v of [26.2, 30.6]) post(35.3, v, .8, .5);
    // Waffle ceiling over the walkways, each coffer with a small round lamp in some of its crossings.
    const inCourt = (u, v) => u > COURT[0][0] && u < COURT[1][0] && v > COURT[0][1] && v < COURT[2][1]; day.slab([12.4, 19.2, 40.7, 19.2, 40.7, 41.8, 12.4, 41.8], L4 - .02, '#a8a294', -1, 0, [COURT]); const G = 1.42;
    for (let i = 0; i <= 19; i++) for (let j = 0; j < 16; j++) { const u = 12.9 + i * G, v = 19.4 + j * G; if (!inCourt(u, v + G / 2) && v + G < 42) day.box(u, L4 - .5, v + G / 2, .2, .5, G, BOARD); if (i < 19 && !inCourt(u + G / 2, v)) day.box(u + G / 2, L4 - .5, v, G, .5, .2, BOARD); if (i % 3 === 1 && j % 3 === 1 && !inCourt(u + G / 2, v + G / 2) && v + G < 42) { day.cyl(u + G / 2, L4 - .62, v + G / 2, .1, .1, .5, DARK, 10); lamp.cyl(u + G / 2, L4 - .64, v + G / 2, .085, .085, .02, '#ffe6b0', 10); } }
    // ---- the fourth floor: pale textured panels above everything
    const band = (pts, side, bay) => pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], L = length(p, q); if (p[0] === 40.7 && p[1] === 88.5) return; if (pts === COURT && i !== 3) return; // glazed east gallery
        const officeWall = pts === COURT && i === 3;
        const holes = slits(L, bay).filter(o => !officeWall || o.b < .5 || o.a > 4.2);
        if (officeWall) holes.push({ a: .5, b: 4.2, y: L4 + .04, h: 3.77, office: true });
        const rot = Math.atan2(-(q[1] - p[1]), q[0] - p[0]), nu = (q[1] - p[1]) / L * side, nv = -(q[0] - p[0]) / L * side; wall({ day, room: day, solids: ctx.none, site }, p, q, L4 - .3, ROOF + .3, { out: PANEL, side: -side, holes, t: .3 }); for (const o of holes) { if (o.office) continue; const [a, b] = [o.a, o.b].map(s => [lerp(p[0], q[0], s / L) - nu * .12, lerp(p[1], q[1], s / L) - nv * .12]); pane(ctx, a, b, o.y, o.y + o.h, { bars: [o.y + 1], t: .05 }); if (!ctx.open?.(p, q, (o.a + o.b) / 2)) lamp.at((a[0] + b[0]) / 2 - nu * .5, o.y, (a[1] + b[1]) / 2 - nv * .5, rot, k => k.box(0, 0, 0, 1, o.h, .04, '#3b3c39').box(0, o.h - .3, .04, .9, .1, .02, '#cbb98c')); } const n = Math.max(1, Math.round(L / 4.45)); for (let k = 0; k <= n; k++) { const s = Math.min(L - .02, Math.max(.02, k * L / n)); if (officeWall && s > .5 && s < 4.2) continue; day.box(lerp(p[0], q[0], s / L) + nu * .02, L4 - .3, lerp(p[1], q[1], s / L) + nv * .02, .07, ROOF - L4 + .6, .12, shade(PANEL, .5), rot); } });
    band(TOP, 1); band(COURT, -1, COURT_BAY); atrium(lamp); day.slab(TOP.flat(), ROOF, '#aeaca4', 1, 0, [COURT]); day.slab([0, 0, 40.7, 0, 40.7, .4, 0, .4], L4 - .3, '#8d877a', -1);
    // ---- the addition: four floors of glass above the west lawn, a glass bay on columns, fins and white panels on the far side
    curtain([40.65, 41.9], [40.65, 88.4], [1, 0], -L3, 4, L3, { n: 31, depth: 6 }); slab([40.7, 88.45], [45.9, 88.45], -12, L4, WHITE, .3); base([40.75, 41.9], [40.75, 88.4], -L3 + .1);
    for (const [p, q, inn] of [[[36.1, 66.9], [36.1, 82.3], [1, 0]], [[36.1, 66.9], [40.6, 66.9], [0, 1]], [[36.1, 82.3], [40.6, 82.3], [0, -1]]]) curtain(p, q, inn, -.3, 3, 4.7, { depth: 3.6 }); day.box(38.4, 13.75, 74.6, 4.7, .3, 15.6, '#8f8b82').box(38.4, -.5, 74.6, 4.6, .25, 15.5, '#a49f94'); for (const v of [68, 74.6, 81]) { day.cyl(36.9, -8, v, .22, .22, 7.6, '#8d8a83', 12); solids.cylinder(...site.at(36.9, v), .25, site.y - 9, site.y - .5); }
    solids.ring(rect([36.1, 66.9, 40.7, 82.3]), site.y - .5, site.y + 13.9, true); solids.ring(ring(EAST), site.y - 14, site.y + ROOF); solids.segment(...site.at(40.7, 41.8), ...site.at(40.7, 88.5), site.y - 14, site.y + ROOF); solids.segment(...site.at(40.7, 19.3), ...site.at(40.7, 41.8), site.y - 2, site.y + ROOF);
    slab([97.1, .2], [97.1, 36.5], -14, L4, BOARD, .4); for (let i = 0; i < 9; i++) { concrete(97.4, .4 + i * 4.45, .95, .55, -12, L4 - .3); if (i < 8) for (const y of [-4.6, .6, 5.8]) dark.box(97.32, y, 2.6 + i * 4.45, .06, 3, 2.6, '#222c31'); }
    slab([97.2, 36.5], [103.8, 36.5], -14, L3, WHITE, .3); slab([103.8, 36.5], [103.8, 44.6], -14, L3, WHITE, .3); slab([103.8, 44.6], [96.7, 44.6], -14, L3, WHITE, .3); for (const [p, q, inn] of [[[97.3, 36.6], [103.7, 36.6], [0, 1]], [[103.7, 36.6], [103.7, 44.5], [-1, 0]], [[103.7, 44.5], [96.8, 44.5], [0, -1]]]) curtain(p, q, inn, L3, 1, L3, { depth: 3 });
    for (const [p, q] of [[[96.7, 44.6], [96.7, 82]], [[96.7, 82], [52.2, 82]], [[45.9, 82.3], [45.9, 88.5]], [[52.2, 82.3], [45.9, 82.3]]]) { const L = length(p, q), rot = Math.atan2(-(q[1] - p[1]), q[0] - p[0]), nu = -(q[1] - p[1]) / L * -1, nv = -(q[0] - p[0]) / L; slab(p, q, -14, L4, WHITE, .3); const n = Math.round(L / 2.2); for (let i = 0; i < n; i++) { const s = (i + .5) / n, u = lerp(p[0], q[0], s), v = lerp(p[1], q[1], s); if (i % 2) day.box(u + nu * .5, -12, v + nv * .5, .22, L4 + 12, .8, shade(BOARD, .95), rot); else for (const y of [-7.8, -2.6, 2.6, 7]) dark.box(u + nu * .16, y, v + nv * .16, i % 4 ? .7 : 1.3, 1.6, .06, '#222c31', rot); } }
    // ---- roof: solar panels as surveyed, plant rooms, walkable
    const PV = [[6.5, 8.1, 53.7, 13], [6.6, 14, 53.8, 18.6], [41.8, 19.5, 53.7, 23.4], [40, 24.1, 53.8, 28.1], [57.7, 17.8, 67.6, 22.8], [57.6, 24.5, 67.7, 29.4], [78.7, 7.7, 86.8, 11.6], [76.3, 12.6, 90.1, 16.5], [70.3, 17.7, 90.1, 21.6], [70.4, 24.3, 90.2, 29.2], [70.3, 32, 90.2, 36.9], [70.5, 37.6, 90, 41.4], [63.4, 46.5, 88.7, 51.5], [63.3, 54.4, 88.8, 59.5], [53.6, 62.7, 88.9, 66.6], [53.4, 67.4, 88.9, 71.3]]; for (const [a, b, c, d] of PV) { const n = Math.round((c - a) / 1.02), w = (c - a) / n; for (let i = 0; i < n; i++) dark.face([[a + i * w + .02, ROOF + 1.1, d], [a + (i + 1) * w - .02, ROOF + 1.1, d], [a + (i + 1) * w - .02, ROOF + 1.9, b], [a + i * w + .02, ROOF + 1.9, b]], i % 2 ? '#1c2540' : '#202a49'); for (let u = a + .4; u < c; u += 3) { day.box(u, ROOF, b + .1, .08, 1.85, .08, '#9a9d9e').box(u, ROOF, d - .1, .08, 1.05, .08, '#9a9d9e'); } }
    for (const [a, b, c, d, h] of [[46.6, 55.7, 61, 60.3, 4.2], [47, 48.6, 50.6, 55.5, 2.8], [46.4, 44.3, 49.9, 47.9, 1.9]]) { day.box((a + c) / 2, ROOF, (b + d) / 2, c - a, h, d - b, '#c9c8c2'); solids.ring(rect([a, b, c, d]), site.y + ROOF, site.y + ROOF + h, true); }
    for (const q of [[0, 0, 40.8, 21.5], [0, 21.5, 13.7, 35.2], [35, 21.5, 40.8, 35.2], [0, 35.2, 40.8, 41.8]]) decks.area(rect(q), site.y + ROOF); decks.area(ring(EAST), site.y + ROOF);
}
