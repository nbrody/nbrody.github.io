/**
 * Indoor light. Each room has its own batch and its own lamps and windows; the light is worked out once per corner of
 * every surface when somebody first comes near, so rooms can have dozens of lamps and cost nothing to draw.
 */
import { Batch, lerp, rgb } from '../kit.js';
import { tiles, wall } from '../bandstand.js';
import { site } from './plan.js';

export class Room {
    constructor(ambient = '#6d6a63', frame = site) { this.frame = frame; const b = this.b = new Batch(); b.tx = frame.x; b.ty = frame.y; b.tz = frame.z; b.cs = frame.c; b.sn = frame.s; this.ambient = rgb(ambient); this.lights = []; }
    /** Lamp or window at [u, v, y]; reach is the distance at which it has fallen to half. */
    light(u, v, y, color, power = 1, reach = 3) { const site = this.frame, [x, z] = site.at(u, v); this.lights.push([x, site.y + y, z, rgb(color).map(c => c * power), reach]); return this; }
    /** Rows of lamps over a rectangle. */
    lamps(u0, v0, u1, v1, y, color, power, reach, step = 4) { const n = Math.max(1, Math.round((u1 - u0) / step)), m = Math.max(1, Math.round((v1 - v0) / step)), out = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = lerp(u0, u1, (i + .5) / n), v = lerp(v0, v1, (j + .5) / m); this.light(u, v, y, color, power, reach); out.push([u, v]); } return out; }
    bake() {
        const { p, n, c } = this.b, A = this.ambient, L = this.lights;
        for (let i = 0; i < p.length; i += 3) {
            let up = .8 + .2 * n[i + 1], r = A[0] * up, g = A[1] * up, b = A[2] * up; const x = p[i], y = p[i + 1], z = p[i + 2];
            for (const [X, Y, Z, C, K] of L) { const dx = X - x, dy = Y - y, dz = Z - z, q = dx * dx + dy * dy + dz * dz; if (q > 60 * K * K) continue; const d = Math.sqrt(q) || .01, k = Math.max(0, (n[i] * dx + n[i + 1] * dy + n[i + 2] * dz) / d * .72 + .28) / (1 + q / (K * K)); r += C[0] * k; g += C[1] * k; b += C[2] * k; }
            c[i] *= r; c[i + 1] *= g; c[i + 2] *= b;
        } return this;
    }
    mesh(M) { return this.bake().b.mesh(M.lamp, { shadow: false }); }
}
/** Partition with a room on each side: a is on the (dv, -du) side of the line from p to q. Either may be left out. */
export function partition(ctx, p, q, y0, y1, a, b, { holes = [], trim } = {}) {
    if (a) wall({ ...ctx, room: a[0].b }, p, q, y0, y1, { inn: a[1], side: 1, holes, t: .09, trim }); if (b) wall({ ...ctx, room: b[0].b }, p, q, y0, y1, { inn: b[1], side: -1, holes, t: .09 });
}
/** Floor and ceiling of a rectangle. */
export function plates(room, [u0, v0, u1, v1], y, h, floor, ceiling, s = 1.2) { if (floor) tiles(room.b, u0, v0, u1, v1, y + .02, floor, 1, s); if (ceiling) tiles(room.b, u0, v0, u1, v1, y + h, ceiling, -1, s); }
/** Glass in an opening, in a black frame, from [u, v] to [u, v]. */
export function pane(ctx, p, q, y0, y1, { n = 1, bars = [], frame = '#1b1d1f', t = .07 } = {}) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), rot = Math.atan2(-(q[1] - p[1]), q[0] - p[0]), P = s => [lerp(p[0], q[0], s), lerp(p[1], q[1], s)], [u, v] = P(.5), H = y1 - y0;
    ctx.glass.at(u, y0, v, rot, b => b.face([[-L / 2, 0, 0], [L / 2, 0, 0], [L / 2, H, 0], [-L / 2, H, 0]], '#9fb4ba'));
    for (let i = 0; i <= n; i++) { const [a, e] = P(i / n); ctx.day.box(a, y0, e, t, H, t * 1.5, frame, rot); } for (const y of [y0, y1 - t, ...bars]) ctx.day.box(u, y, v, L, t, t * 1.4, frame, rot);
}
/** Books on a shelf that is `w` long, standing on y at the back of the current frame. */
export function books(b, x0, x1, y, z, r, h = .24, d = .17) { const C = ['#7c2f2b', '#2f4a68', '#3f5d45', '#b89a5a', '#5a3c5c', '#8a8578', '#c7bda4', '#2b2e33', '#9b5a33', '#40706e']; let x = x0; while (x < x1 - .02) { if (r() < .06) { x += .05 + r() * .22; continue; } const w = .022 + r() * .034, k = h * (.72 + r() * .28); b.box(x + w / 2, y, z, w * .94, k, d * (.8 + r() * .2), C[r() * C.length | 0]); x += w; } }
/** Bookcase in the current frame: back at z = 0, facing +z. */
export function bookcase(b, w, h, r, { wood = '#8a6a48', shelves = Math.round(h / .34), d = .28, fill = true } = {}) { b.box(0, 0, .01, w, h, .02, wood); for (const s of [-1, 1]) b.box(s * (w / 2 - .015), 0, d / 2, .03, h, d, wood); for (let i = 0; i <= shelves; i++) { const y = i * (h - .03) / shelves; b.box(0, y, d / 2, w - .03, .03, d, wood); if (fill && i < shelves) books(b, -w / 2 + .04, w / 2 - .04, y + .03, d / 2, r, h / shelves * .82, d * .7); } }
/** Chair with a colored seat, facing -z. */
export function chair(b, color = '#6b4a86', leg = '#b9bcbd') { b.box(0, .44, 0, .46, .05, .46, color).box(0, .5, .22, .46, .42, .04, color); for (const s of [-1, 1]) for (const e of [-1, 1]) b.box(s * .19, 0, e * .19, .03, .44, .03, leg); }
export function table(b, w, d, h = .74, top = '#b98a55', leg = '#3a3c3e') { b.box(0, h - .04, 0, w, .04, d, top); for (const s of [-1, 1]) for (const e of [-1, 1]) b.box(s * (w / 2 - .08), 0, e * (d / 2 - .08), .05, h - .04, .05, leg); }
/** Lounge seat w wide, open toward -z. */
export function sofa(b, w = 1.9, color = '#5d7a3c') { b.box(0, .08, 0, w, .34, .8, color).box(0, .4, .32, w, .42, .2, color); for (const s of [-1, 1]) b.box(s * (w / 2 - .09), .08, 0, .18, .54, .8, color); }
