/**
 * Small modelling kit for the Santa Cruz landmarks: shapes are pushed straight into growing arrays and drawn as one
 * vertex-colored mesh per material, so a whole amusement park costs a handful of draw calls.
 * Units are meters. Unless a landmark says otherwise, coordinates are the city's own (x east, y up, z south).
 */
import * as THREE from 'three';
import { plainMaterial } from '../../city/depth.js';
import { ringArea } from '../../city/data.js';

const tmp = new THREE.Color(), cache = new Map();
/** '#rrggbb' or a linear [r,g,b] to linear [r,g,b]. */
export const rgb = c => { if (Array.isArray(c)) return c; let v = cache.get(c); if (!v) { tmp.set(c); cache.set(c, v = [tmp.r, tmp.g, tmp.b]); } return v; };
export const shade = (c, k) => rgb(c).map(v => v * k);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Materials shared by every model in the city. */
export function materials() {
    // Weathering: slight blotches and grain in world space keep large painted surfaces from looking like plastic.
    const weather = m => { m.onBeforeCompile = s => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWear;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWear=(modelMatrix*q).xyz;}');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWear; float wH(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float wN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(wH(i),wH(i+vec3(1,0,0)),f.x),mix(wH(i+vec3(0,1,0)),wH(i+vec3(1,1,0)),f.x),f.y),mix(mix(wH(i+vec3(0,0,1)),wH(i+vec3(1,0,1)),f.x),mix(wH(i+vec3(0,1,1)),wH(i+vec3(1,1,1)),f.x),f.y),f.z);}')
            .replace('#include <color_fragment>', '#include <color_fragment>\n{float d=length(vViewPosition),n=(wN(vWear*.7)-.5)*.16+(wN(vWear*3.1)-.5)*.1*(1.-smoothstep(20.,70.,d))+(wN(vWear*19.)-.5)*.13*(1.-smoothstep(4.,16.,d));diffuseColor.rgb*=1.+n;}');
    }; m.customProgramCacheKey = () => 'sc-weathered'; return m; };
    const mk = (o, worn = false) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .85, envMapIntensity: .55, ...o }); return plainMaterial(worn ? weather(m) : m); };
    return { matte: mk({}, true), gloss: mk({ roughness: .35, metalness: .1, envMapIntensity: 1 }), metal: mk({ roughness: .4, metalness: .75, envMapIntensity: 1 }), glass: mk({ roughness: .12, metalness: .1, envMapIntensity: 1.5 }), lamp: plainMaterial(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })) };
}

/** Growing vertex-colored triangle list with a movable local frame. */
export class Batch {
    constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.i = []; this.tx = 0; this.ty = 0; this.tz = 0; this.cs = 1; this.sn = 0; }
    /** Run fn with the frame moved to (x,y,z) and turned by `rot` about +y (three.js sense), relative to the current frame. */
    at(x, y, z, rot, fn) {
        const s = [this.tx, this.ty, this.tz, this.cs, this.sn], c = Math.cos(rot || 0), q = Math.sin(rot || 0);
        this.tx = s[0] + x * s[3] + z * s[4]; this.ty = s[1] + y; this.tz = s[2] - x * s[4] + z * s[3]; this.cs = s[3] * c - s[4] * q; this.sn = s[4] * c + s[3] * q;
        fn(this); [this.tx, this.ty, this.tz, this.cs, this.sn] = s; return this;
    }
    v(x, y, z, nx, ny, nz, c, u = 0, w = 0) { const { cs, sn } = this; this.p.push(this.tx + x * cs + z * sn, this.ty + y, this.tz - x * sn + z * cs); this.n.push(nx * cs + nz * sn, ny, -nx * sn + nz * cs); this.c.push(c[0], c[1], c[2]); this.uv.push(u, w); return this.p.length / 3 - 1; }
    /** Flat polygon from corner points [x,y,z], counter-clockwise seen from outside. */
    face(pts, color, uvs) {
        const c = rgb(color), [a, b, d] = pts, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const k = this.p.length / 3; pts.forEach((q, i) => this.v(q[0], q[1], q[2], nx, ny, nz, c, uvs?.[i][0], uvs?.[i][1])); for (let i = 1; i + 1 < pts.length; i++) this.i.push(k, k + i, k + i + 1); return this;
    }
    /** Box standing on y, centered on (x,z). */
    box(x, y, z, w, h, d, color, rot = 0) {
        if (rot) return this.at(x, y, z, rot, b => b.box(0, 0, 0, w, h, d, color)); const X = x - w / 2, Y = y, Z = z - d / 2, x1 = x + w / 2, y1 = y + h, z1 = z + d / 2, c = rgb(color);
        this.face([[X, Y, z1], [x1, Y, z1], [x1, y1, z1], [X, y1, z1]], c).face([[x1, Y, Z], [X, Y, Z], [X, y1, Z], [x1, y1, Z]], c).face([[x1, Y, z1], [x1, Y, Z], [x1, y1, Z], [x1, y1, z1]], c).face([[X, Y, Z], [X, Y, z1], [X, y1, z1], [X, y1, Z]], c).face([[X, y1, z1], [x1, y1, z1], [x1, y1, Z], [X, y1, Z]], c);
        if (Y > .3) this.face([[X, Y, Z], [x1, Y, Z], [x1, Y, z1], [X, Y, z1]], c); return this;
    }
    /** Square-section timber or pipe between two points. */
    beam(a, b, w, h, color, ends = false) {
        const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1, q = Math.hypot(dx, dz), sx = q > 1e-4 ? -dz / q : 1, sz = q > 1e-4 ? dx / q : 0, ux = q > 1e-4 ? -dx / q * dy / L : 0, uy = q > 1e-4 ? q / L : 0, uz = q > 1e-4 ? -dz / q * dy / L : 1, c = rgb(color), W = w / 2, H = h / 2;
        const P = (e, s, t) => [e[0] + sx * W * s + ux * H * t, e[1] + uy * H * t, e[2] + sz * W * s + uz * H * t], A = [P(a, 1, -1), P(a, 1, 1), P(a, -1, 1), P(a, -1, -1)], B = [P(b, 1, -1), P(b, 1, 1), P(b, -1, 1), P(b, -1, -1)];
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.face([A[i], B[i], B[j], A[j]], c); } if (ends) this.face([A[0], A[1], A[2], A[3]], c).face([B[3], B[2], B[1], B[0]], c); return this;
    }
    /** Round post, cone or frustum standing on y. */
    cyl(x, y, z, r0, r1, h, color, seg = 10, cap = true) {
        const c = rgb(color), k = this.p.length / 3, sl = (r0 - r1) / (h || 1), q = Math.hypot(1, sl); for (let i = 0; i <= seg; i++) { const a = i / seg * 6.28319, ca = Math.cos(a), sa = Math.sin(a); this.v(x + ca * r0, y, z + sa * r0, ca / q, sl / q, sa / q, c, i / seg, 0); this.v(x + ca * r1, y + h, z + sa * r1, ca / q, sl / q, sa / q, c, i / seg, 1); }
        for (let i = 0; i < seg; i++) { const a = k + 2 * i; this.i.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } if (cap && r1 > .01) this.disc(x, y + h, z, r1, color, seg); return this;
    }
    disc(x, y, z, r, color, seg = 12) { const c = rgb(color), k = this.v(x, y, z, 0, 1, 0, c); for (let i = 0; i <= seg; i++) { const a = i / seg * 6.28319; this.v(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0, 1, 0, c); if (i) this.i.push(k, k + i + 1, k + i); } return this; }
    /** Surface of revolution from [[radius, y], …] listed from bottom to top. */
    lathe(prof, x, y, z, seg, color, a0 = 0, a1 = 6.28319) {
        const c = Array.isArray(color) && typeof color[0] !== 'number' ? color : null, m = prof.length, k = this.p.length / 3; for (let i = 0; i <= seg; i++) { const a = lerp(a0, a1, i / seg), ca = Math.cos(a), sa = Math.sin(a); for (let j = 0; j < m; j++) { const u = prof[Math.max(0, j - 1)], w = prof[Math.min(m - 1, j + 1)], dr = w[0] - u[0], dy = w[1] - u[1], l = Math.hypot(dr, dy) || 1; this.v(x + ca * prof[j][0], y + prof[j][1], z + sa * prof[j][0], ca * dy / l, -dr / l, sa * dy / l, rgb(typeof color === 'function' ? color(i, j) : c ? c[j] : color), i / seg, j / (m - 1)); } }
        for (let i = 0; i < seg; i++) for (let j = 0; j + 1 < m; j++) { const a = k + i * m + j; this.i.push(a, a + 1, a + m, a + m, a + 1, a + m + 1); } return this;
    }
    sphere(x, y, z, r, color, seg = 10, sy = 1) { const n = Math.max(4, seg >> 1), p = []; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; p.push([Math.cos(a) * r, Math.sin(a) * r * sy]); } return this.lathe(p, x, y, z, seg, color); }
    /** Round tube along points [x,y,z]. */
    tube(pts, r, color, seg = 6, closed = false) {
        const c = rgb(color), n = pts.length, k = this.p.length / 3; for (let i = 0; i < n; i++) { const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let sx = -dz, sz = dx, q = Math.hypot(sx, sz); if (q < 1e-3) { sx = 1; sz = 0; q = 1; } sx /= q; sz /= q; const ux = -sz * dy, uy = sz * dx - sx * dz, uz = sx * dy; for (let j = 0; j <= seg; j++) { const t = j / seg * 6.28319, C = Math.cos(t), S = Math.sin(t), nx = sx * C + ux * S, ny = uy * S, nz = sz * C + uz * S; this.v(pts[i][0] + nx * r, pts[i][1] + ny * r, pts[i][2] + nz * r, nx, ny, nz, c); } }
        const m = seg + 1; for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < seg; j++) { const a = k + i * m + j, b = k + (i + 1) % n * m + j; this.i.push(a, b, a + 1, a + 1, b, b + 1); } return this;
    }
    /** Vertical prism over a footprint [x,z, …]. */
    prism(ring, y0, y1, color, top = color, bottom = false) {
        const n = ring.length / 2, f = ringArea(ring) < 0 ? -1 : 1, c = rgb(color); for (let q = 0; q < n; q++) { const i = f > 0 ? q : n - 1 - q, j = (i + f + n) % n, a = [ring[2 * i], ring[2 * i + 1]], b = [ring[2 * j], ring[2 * j + 1]]; this.face([[b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]], c); }
        if (top) this.slab(ring, y1, top); if (bottom) this.slab(ring, y0, color, -1); return this;
    }
    /** Horizontal polygon. */
    slab(ring, y, color, up = 1, scale = 0, holes = []) { const c = rgb(color), V = [], H = holes.map(h => h.map(q => new THREE.Vector2(...q))); for (let i = 0; i < ring.length; i += 2) V.push(new THREE.Vector2(ring[i], ring[i + 1])); const k = this.p.length / 3; for (const q of [...V, ...H.flat()]) this.v(q.x, y, q.y, 0, up, 0, c, q.x * scale, q.y * scale); const T = THREE.ShapeUtils.triangulateShape(V, H), A = [...V, ...H.flat()], t0 = T[0], cw = !t0 || (A[t0[1]].x - A[t0[0]].x) * (A[t0[2]].y - A[t0[0]].y) - (A[t0[1]].y - A[t0[0]].y) * (A[t0[2]].x - A[t0[0]].x) > 0; for (const t of T) this.i.push(k + t[0], k + t[cw === up > 0 ? 2 : 1], k + t[cw === up > 0 ? 1 : 2]); return this; }
    /** Gable or shed roof solid: ridge along local x, footprint w × d, eave at y, with overhang. */
    gable(x, y, z, w, d, rise, color, rot = 0, over = .4, wall) {
        return this.at(x, y, z, rot, b => { const W = w / 2 + over * .6, D = d / 2 + over, k = rise / (d / 2), e = -over * k, t = .14, P = (a, h, q) => [a, h, q]; for (const s of [1, -1]) { b.face(s > 0 ? [P(-W, e, D), P(W, e, D), P(W, rise, 0), P(-W, rise, 0)] : [P(W, e, -D), P(-W, e, -D), P(-W, rise, 0), P(W, rise, 0)], color); b.face(s > 0 ? [P(-W, e - t, D), P(W, e - t, D), P(W, e, D), P(-W, e, D)] : [P(W, e - t, -D), P(-W, e - t, -D), P(-W, e, -D), P(W, e, -D)], shade(color, .8)); if (wall) b.face(s > 0 ? [P(w / 2, 0, d / 2), P(w / 2, 0, -d / 2), P(w / 2, rise, 0)] : [P(-w / 2, 0, -d / 2), P(-w / 2, 0, d / 2), P(-w / 2, rise, 0)], wall); } });
    }
    hip(x, y, z, w, d, rise, color, rot = 0, over = .4, ridge = Math.max(0, w - d)) { return this.at(x, y, z, rot, b => { const W = w / 2 + over, D = d / 2 + over, r = ridge / 2, A = [-W, 0, D], B = [W, 0, D], C = [W, 0, -D], E = [-W, 0, -D], p = [-r, rise, 0], q = [r, rise, 0]; b.face(r ? [A, B, q, p] : [A, B, q], color).face(r ? [C, E, p, q] : [C, E, q], color).face([B, C, q], color).face([E, A, p], color); }); }
    /** Handrail with posts along points [x,y,z] (y = floor). */
    rail(pts, h, color, { post = 2, bars = 2, r = .05 } = {}) {
        for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / post)); for (let k = 0; k < bars; k++) { const q = h * (1 - k / bars); this.beam([a[0], a[1] + q, a[2]], [b[0], b[1] + q, b[2]], r, r, color); } for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n; this.box(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), r * 1.3, h, r * 1.3, color); } } return this;
    }
    /** Wall with a row of round-headed openings from (ax,az) to (bx,bz); returns the pier positions. */
    arcade(ax, az, bx, bz, y0, y1, { bay = 4.6, pier = .9, spring = 2.6, t = .4, color = '#f3eee0', trim, flat = false } = {}) {
        const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / bay)), w = L / n, r = (w - pier) / 2, out = []; this.at((ax + bx) / 2, y0, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax), b => {
            const H = y1 - y0, rise = flat ? .02 : Math.min(r, H - spring - .3), T = t / 2; for (let i = 0; i <= n; i++) { const x = -L / 2 + i * w, q = i && i < n ? pier : pier / 2 + .2; b.box(x + (i ? i < n ? 0 : -q / 2 : q / 2), 0, 0, q, spring, t, color); if (trim) b.box(x + (i ? i < n ? 0 : -q / 2 : q / 2), spring - .22, 0, q + .14, .22, t + .14, trim); out.push(x); }
            for (let i = 0; i < n; i++) { const c = -L / 2 + (i + .5) * w, m = flat ? 1 : 8, P = []; for (let k = 0; k <= m; k++) { const a = Math.PI * k / m; P.push(flat ? [c - r + 2 * r * k, spring + .02] : [c - Math.cos(a) * r, spring + Math.sin(a) * rise]); } for (let k = 0; k < m; k++) { const [p, q] = [P[k], P[k + 1]]; b.face([[p[0], p[1], T], [q[0], q[1], T], [q[0], H, T], [p[0], H, T]], color).face([[q[0], q[1], -T], [p[0], p[1], -T], [p[0], H, -T], [q[0], H, -T]], color).face([[p[0], p[1], -T], [q[0], q[1], -T], [q[0], q[1], T], [p[0], p[1], T]], shade(color, .8)); } for (const s of [-1, 1]) b.box(c + s * (w / 2 - pier / 4), spring, 0, pier / 2, H - spring, t, color); } b.box(0, H, 0, L, .12, t + .2, trim || color);
        }); const dx = (bx - ax) / L, dz = (bz - az) / L; return out.map(x => [(ax + bx) / 2 + dx * x, (az + bz) / 2 + dz * x]);
    }
    get empty() { return !this.i.length; }
    geometry(uv = false) { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('color', F(this.c, 3)); if (uv) g.setAttribute('uv', F(this.uv, 2)); g.setIndex(new THREE.BufferAttribute(this.p.length / 3 > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g; }
    mesh(material, { uv = false, shadow = true } = {}) { const m = new THREE.Mesh(this.geometry(uv), material); m.castShadow = m.receiveShadow = shadow; m.userData.noCollision = true; return m; }
}

/** Walls drawn by the city's facade shader, for landmark buildings that need the usual windows in unusual places. */
export class Facades {
    constructor(world) { this.world = world; this.m = world.buildings.material; this.p = []; this.n = []; this.c = []; this.a = []; this.b = []; this.i = []; }
    v(x, y, z, nx, ny, nz, c, a, b) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(...c); this.a.push(...a); this.b.push(...b); return this.p.length / 3 - 1; }
    /** Wall from (ax,az) to (bx,bz); its outside is on the right-hand side seen from above with z pointing down the page. */
    wall(ax, az, bx, bz, y0, y1, { style = 'stucco', color = '#ddd', floor, bay, shop = false, seed = .4, plain = false } = {}) {
        const S = this.m.userData.styles[style], w = Math.hypot(bx - ax, bz - az), nx = (bz - az) / w, nz = -(bx - ax) / w, n = w < 1.5 ? 0 : Math.max(1, Math.round(w / (bay || S.bay))), bw = n ? w / n : 1, h = y1 - y0, st = this.m.userData.index.get(plain || !n ? 'blank' : style), f = floor || S.floor, fl = shop ? 1 : plain ? -1 : 0, c = rgb(color), k = this.p.length / 3;
        for (const [x, z, y, u] of [[ax, az, y0, 0], [bx, bz, y0, n || w], [bx, bz, y1, n || w], [ax, az, y1, 0]]) this.v(x, y, z, nx, 0, nz, c, [u, y - y0, bw, h], [st, seed, f, fl]); this.i.push(k, k + 2, k + 1, k, k + 3, k + 2); return this;
    }
    ring(ring, y0, y1, o = {}) { const n = ring.length / 2, f = ringArea(ring) < 0; for (let q = 0; q < n; q++) { const i = f ? n - 1 - q : q, j = f ? (i + n - 1) % n : (i + 1) % n; this.wall(ring[2 * i], ring[2 * i + 1], ring[2 * j], ring[2 * j + 1], y0, y1, o); } if (o.roof !== false) this.cap(ring, y1 - (o.parapet ?? 0), o.roof || '#a8a59c', o.cover ?? 4); return this; }
    /** Flat roof; cover: 0 shingle, 1 tile, 2 metal, 3 gravel, 4 membrane. */
    cap(ring, y, color, cover = 4) { const V = []; for (let i = 0; i < ring.length; i += 2) V.push(new THREE.Vector2(ring[i], ring[i + 1])); const k = this.p.length / 3, c = rgb(color), cw = THREE.ShapeUtils.isClockWise(V); for (const q of V) this.v(q.x, y, q.y, 0, 1, 0, c, [q.x, q.y, 1, 1], [-cover - 1, .5, 3, 0]); for (const t of THREE.ShapeUtils.triangulateShape(V, [])) this.i.push(k + t[0], k + t[cw ? 1 : 2], k + t[cw ? 2 : 1]); return this; }
    /** Sloping roof plane through corner points, eave first; uv in meters along and up the slope. */
    slope(pts, color, cover = 1) { const [a, b, d] = [pts[0], pts[1], pts[pts.length - 1]], U = b.map((v, i) => v - a[i]), W = d.map((v, i) => v - a[i]); let n = [U[1] * W[2] - U[2] * W[1], U[2] * W[0] - U[0] * W[2], U[0] * W[1] - U[1] * W[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); if (n[1] < 0) n = n.map(v => -v); const lu = Math.hypot(...U) || 1, e = U.map(v => v / lu), c = rgb(color), k = this.p.length / 3; for (const q of pts) { const r = q.map((v, i) => v - a[i]), s = r[0] * e[0] + r[1] * e[1] + r[2] * e[2], t = Math.sqrt(Math.max(0, r[0] ** 2 + r[1] ** 2 + r[2] ** 2 - s * s)); this.v(...q, ...n, c, [s, t, 1, 1], [-cover - 1, .5, 3, 0]); } for (let i = 1; i + 1 < pts.length; i++) this.i.push(k, k + i, k + i + 1); return this; }
    mesh() { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('aA', F(this.a, 4)); g.setAttribute('aB', F(this.b, 4)); g.setIndex(this.i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, this.m); m.castShadow = m.receiveShadow = true; m.userData.noCollision = true; return m; }
}

/** Lettered boards painted on shared canvases. board() paints the text once and places a panel with it. */
export class Signs {
    constructor(size = 1024) { this.size = size; this.pages = []; this.known = new Map(); this.page(); }
    page() { const canvas = document.createElement('canvas'); canvas.width = canvas.height = this.size; this.now = { canvas, g: canvas.getContext('2d'), x: 0, y: 0, row: 0, batch: new Batch(), lit: new Batch() }; this.pages.push(this.now); return this.now; }
    /** Reserve and paint a panel; returns its page and uv box. */
    add(text, { bg = '#223344', fg = '#ffffff', px = 40, aspect = 5, font = 'bold {}px Georgia, serif', border, draw } = {}) {
        const key = JSON.stringify([text, bg, fg, px, aspect, font, border]), old = this.known.get(key); if (old && !draw) return old; const S = this.size, w = Math.min(S, Math.round(px * aspect)), h = Math.min(px, Math.round(w / aspect)), m = 2; let q = this.now; if (q.x + w > S) { q.x = 0; q.y += q.row + m; q.row = 0; } if (q.y + h > S) q = this.page();
        const { x, y, g } = q; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h); if (border) { g.strokeStyle = border; g.lineWidth = Math.max(2, h * .07); g.strokeRect(x + 2, y + 2, w - 4, h - 4); }
        if (draw) { g.translate(x, y); draw(g, w, h); } else { const lines = text.split('\n'), lh = h / lines.length; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((t, i) => { let s = lh * .66; g.font = font.replace('{}', s); const W = g.measureText(t).width; if (W > w * .9) { s *= w * .9 / W; g.font = font.replace('{}', s); } g.fillText(t, x + w / 2, y + lh * (i + .54)); }); }
        g.restore(); q.x += w + m; q.row = Math.max(q.row, h); const r = { page: q, uv: [(x + .5) / S, 1 - (y + h - .5) / S, (x + w - .5) / S, 1 - (y + .5) / S] }; this.known.set(key, r); return r;
    }
    /** Board w x h meters centered on (x,y,z), facing `rot` (0 faces +z). Lit boards ignore the sun. */
    board(text, x, y, z, w, h, rot = 0, o = {}) { const { page, uv: r } = this.add(text, { aspect: w / h, ...o }), T = [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]; (o.lit ? page.lit : page.batch).at(x, y, z, rot, q => { q.face([[-w / 2, -h / 2, .03], [w / 2, -h / 2, .03], [w / 2, h / 2, .03], [-w / 2, h / 2, .03]], '#ffffff', T); if (o.double) q.face([[w / 2, -h / 2, -.03], [-w / 2, -h / 2, -.03], [-w / 2, h / 2, -.03], [w / 2, h / 2, -.03]], '#ffffff', T); }); return this; }
    meshes(group) { for (const { canvas, batch, lit } of this.pages) { if (batch.empty && lit.empty) continue; const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; if (!batch.empty) group.add(batch.mesh(plainMaterial(new THREE.MeshStandardMaterial({ map, roughness: .7, envMapIntensity: .4 })), { uv: true })); if (!lit.empty) group.add(lit.mesh(plainMaterial(new THREE.MeshBasicMaterial({ map })), { uv: true })); } return this; }
}

/** Evenly spaced points along a polyline [[x,z], …] with headings; closed when `loop`. */
export function along(line, step, loop = false) {
    const P = loop ? [...line, line[0]] : line, out = []; let carry = 0; for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az); let s = carry; for (; s < L; s += step) out.push({ x: lerp(ax, bx, s / L), z: lerp(az, bz, s / L), dx: (bx - ax) / L, dz: (bz - az) / L }); carry = s - L; } return out;
}
export const angleOf = (dx, dz) => Math.atan2(-dz, dx);           // rotation.y that turns local +x to (dx,dz)
export const centroid = p => { let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; } return [x / (p.length / 2), z / (p.length / 2)]; };
/** Encode a footprint in the published format, for buildings added by prepare(). */
export function encode(points) { const o = []; let x = 0, z = 0; for (const [a, b] of points) { const i = Math.round(a * 10), j = Math.round(b * 10); o.push(i - x, j - z); x = i; z = j; } return o; }
