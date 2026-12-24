/**
 * The Capitola trestle: the branch railroad crosses Soquel Creek and the village on a concrete span over Wharf Road,
 * a 150-foot wrought iron deck truss over the water, redwood bents, and a concrete span over Capitola Avenue.
 */
import { decodeLine } from '../../../city/data.js';
import { Batch, angleOf, lerp } from '../kit.js';

export const TRACK = 34401892;
const LINE = [[6840, 167.3], [6844.1, 158], [6875.8, 86.5], [6895, 44.7], [6911.4, 10.2], [6919.7, -4.5], [6926.5, -14.7]], CUM = [0];
for (let i = 1; i < LINE.length; i++) CUM.push(CUM[i - 1] + Math.hypot(LINE[i][0] - LINE[i - 1][0], LINE[i][1] - LINE[i - 1][1]));
const END = CUM.at(-1), top = s => lerp(18.1, 17.75, s / END), IRON = '#5a4a42', RUST = '#6e4a3a', WOOD = ['#5f5044', '#6a594b', '#574a40', '#64564a'], CONC = '#b1aa9b';
/** Stretches of the bridge, in meters from its west end. */
const WEST = [4, 41], TRUSS = [41, 87], BENTS = [87, 161], EAST = [161, 189];

export function onTrack(s) { let i = 0; while (i + 2 < CUM.length && s > CUM[i + 1]) i++; const t = (s - CUM[i]) / (CUM[i + 1] - CUM[i]), a = LINE[i], b = LINE[i + 1]; return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), rot: angleOf(b[0] - a[0], b[1] - a[1]), y: top(s) }; }

/** The bridge replaces the generic one. Called from prepare(). */
export function prepareTrestle(world, doc) { doc.lines = doc.lines.filter(l => l.i !== TRACK); }

/** Pratt truss below the track: verticals in compression, long diagonals in tension, both chords level. */
function deckTruss(q, L) {
    const n = 8, w = L / n, H = 6.2, W = 2.05, T = (i, y, s) => [-L / 2 + i * w, y, s * W], A = -.75, B = -.75 - H; for (const s of [-1, 1]) {
        q.beam(T(0, A, s), T(n, A, s), .4, .5, IRON).beam(T(1, B, s), T(n - 1, B, s), .34, .4, IRON).beam(T(0, A, s), T(1, B, s), .38, .42, IRON).beam(T(n, A, s), T(n - 1, B, s), .38, .42, IRON);
        for (let i = 1; i < n; i++) { q.beam(T(i, A, s), T(i, B, s), .24, .3, IRON).box(-L / 2 + i * w, A - .35, s * W, .75, .6, .42, RUST).box(-L / 2 + i * w, B - .25, s * W, .75, .55, .42, RUST); if (i < n / 2) q.beam(T(i, A, s), T(i + 1, B, s), .1, .2, RUST); if (i > n / 2) q.beam(T(i, A, s), T(i - 1, B, s), .1, .2, RUST); }
        q.beam(T(n / 2 - 1, B, s), T(n / 2, A, s), .06, .1, RUST).beam(T(n / 2 + 1, B, s), T(n / 2, A, s), .06, .1, RUST);
    }
    for (let i = 1; i < n; i++) { q.beam(T(i, B, -1), T(i, B, 1), .2, .24, IRON).beam(T(i, A, -1), T(i, B, 1), .08, .08, RUST).beam(T(i, A, 1), T(i, B, -1), .08, .08, RUST); if (i < n - 1) q.beam(T(i, B, -1), T(i + 1, B, 1), .08, .08, RUST).beam(T(i, B, 1), T(i + 1, B, -1), .08, .08, RUST); }
    for (let i = 0; i <= n; i++) q.box(-L / 2 + i * w, -.8, 0, .3, .5, 2 * W, IRON);
}

/** Five-post redwood bent with battered outer posts, in tiers with caps, girts and cross braces. */
function bent(q, h, k) {
    const c = i => WOOD[(k * 3 + i) % 4], tiers = Math.max(1, Math.round(h / 5.2)), at = (o, d) => o * (1 + .17 * d / 2.2 * (Math.abs(o) > 1.5 ? 1 : .35)); q.box(0, -.95, 0, .36, .36, 4.6, c(0));
    for (const o of [-2, -1, 0, 1, 2]) q.beam([0, -.95, at(o, 0)], [0, -h, at(o, h)], .33, .33, c(o + 2)); for (let t = 0; t < tiers; t++) { const a = .95 + (h - .95) * t / tiers, e = .95 + (h - .95) * (t + 1) / tiers, R = d => at(2, d) + .15; for (const x of [-.22, .22]) { q.beam([x, -a - .2, (x > 0 ? 1 : -1) * R(a)], [x, -e + .2, (x > 0 ? -1 : 1) * R(e)], .08, .26, c(t + 1)); if (t + 1 < tiers) q.box(x, -e - .14, 0, .09, .28, 2 * R(e) + .3, c(t + 2)); } } q.box(0, -h - .1, 0, .45, .4, 2 * at(2, h) + .8, c(1));
}

/** How far a point is from the middle of the nearest street. */
function streetGap(world, x, z) { let d = 1e9; for (const r of world.doc.roads) { if (/foot|steps|path|cycle/.test(r.c)) continue; const q = decodeLine(r.p); if (Math.abs(q[0] - x) > 260 || Math.abs(q[1] - z) > 260) continue; for (let i = 0; i + 3 < q.length; i += 2) { const dx = q[i + 2] - q[i], dz = q[i + 3] - q[i + 1], t = Math.max(0, Math.min(1, ((x - q[i]) * dx + (z - q[i + 1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(q[i] + dx * t - x, q[i + 1] + dz * t - z) - r.w / 2); } } return d; }

export function buildTrestle(kit, M) {
    const { field, solids, decks, world } = kit, b = new Batch(), put = (s, fn) => { const p = onTrack(s); b.at(p.x, p.y, p.z, p.rot, q => fn(q, p)); }, ground = p => field.at(p.x, p.z);
    for (let s = .3, i = 0; s < END; s += .55, i++) put(s, q => q.box(0, -.3, 0, .23, .24, i % 9 ? 2.75 : 3.5, WOOD[(i * 7 + (i >> 2)) % 4]));
    for (let s = 0; s < END; s += 4) { const a = onTrack(s), c = onTrack(Math.min(END, s + 4)); for (const o of [-.72, .72]) { const f = p => [p.x + Math.sin(p.rot) * o, p.y + .03, p.z + Math.cos(p.rot) * o]; b.beam(f(a), f(c), .07, .15, '#7d5f50'); } if (s > BENTS[0] - 1 && s < BENTS[1]) for (const o of [-.85, .85]) { const f = p => [p.x + Math.sin(p.rot) * o, p.y - .62, p.z + Math.cos(p.rot) * o]; b.beam(f(a), f(c), .42, .5, WOOD[s / 4 % 4 | 0]); } }
    // Concrete spans over the two streets, with their piers and abutments.
    const slab = (s0, s1) => { const n = Math.ceil((s1 - s0) / 7); for (let i = 0; i < n; i++) { const s = lerp(s0, s1, (i + .5) / n); put(s, q => { q.box(0, -1.5, 0, (s1 - s0) / n + .25, 1.2, 3.5, CONC); for (const o of [-1.75, 1.75]) q.box(0, -1, o, (s1 - s0) / n + .2, .7, .3, '#bcb5a6'); }); } }, pier = (s, w = 1.6, d = 4.2) => put(s, (q, p) => { const g = ground(p) - 1.2; q.box(0, g - p.y, 0, w, p.y - 1.5 - g, d, CONC).box(0, -1.95, 0, w + .5, .5, d + .5, '#bdb6a8'); solids.box(p.x, p.z, w, d, -p.rot, g, p.y - 1.5); });
    slab(...WEST); slab(...EAST); for (const s of [WEST[0], 25.5, EAST[1]]) pier(s, 1.3); pier(EAST[0], 1.4);
    { const m = onTrack((TRUSS[0] + TRUSS[1]) / 2); b.at(m.x, m.y, m.z, m.rot, q => deckTruss(q, TRUSS[1] - TRUSS[0] - 1.6)); } for (const s of TRUSS) pier(s, 2.2, 5.6);
    let k = 0, last = TRUSS[1]; for (let s = BENTS[0] + 4.6; s < BENTS[1] - 2; s += 4.6) { const p = onTrack(s); if (streetGap(world, p.x, p.z) < .9 && s - last < 9) continue; last = s; put(s, (q, p) => { const h = p.y - ground(p); if (h < 2) return; bent(q, h, k++); solids.box(p.x, p.z, .6, h > 8 ? 6 : 5, -p.rot, p.y - h - 1, p.y - 1); }); }
    const pts = [], hs = []; for (let i = 0; i < LINE.length; i++) { pts.push(...LINE[i]); hs.push(top(CUM[i])); } decks.strip(new Float32Array(pts), hs, 2.9); kit.group.add(b.mesh(M.matte));
}
