/**
 * A small modeling kit for landmarks. Everything opaque is merged into one mesh drawn with the city's own facade
 * material, so authored models share its stucco grain, clay tiles, ashlar and shader windows, at one draw call each.
 *
 * Local frame of a landmark whose `heading` points INTO the building: x right, y up, z toward the viewer in front.
 * All `y` arguments are the underside of a part, in meters above the landmark's origin.
 */
import * as THREE from 'three';
import { ROOFS } from '../../city/buildings.js';

export const CLAY = '#b06040', STUCCO = '#f5efe2', SANDSTONE = '#d9c3a0', DARKWOOD = '#4a3424', IRON = '#24292a', TILE = -ROOFS.tile - 1;
const C = new THREE.Color(), V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
let gloss, glass, matte;
const glossy = () => gloss ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .35, side: THREE.DoubleSide, envMapIntensity: .8 });
const glassy = () => glass ||= new THREE.MeshStandardMaterial({ color: '#2c3a42', roughness: .12, metalness: .1, side: THREE.DoubleSide, envMapIntensity: 1.3 });
const matted = () => matte ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide, envMapIntensity: .4 });

/** Path of an opening: flat, round or pointed ('gothic') head. x is the center, y0 the sill. */
export function openingPath(P, { x, y0 = 0, w, h, arch = 1, gothic = false }) {
    const a = x - w / 2, b = x + w / 2, r = w / 2, rise = arch * r, s = y0 + h - rise; P.moveTo(a, y0); P.lineTo(b, y0); P.lineTo(b, s);
    if (gothic) { P.quadraticCurveTo(b, s + rise * .75, x, y0 + h + r * .25); P.quadraticCurveTo(a, s + rise * .75, a, s); }
    else if (arch > 0) P.absellipse(x, s, r, rise, 0, Math.PI, false); else P.lineTo(a, s); P.lineTo(a, y0); return P;
}

export class Model {
    constructor(kit) {
        this.kit = kit; this.mat = kit.world.buildings.material; this.styles = this.mat.userData.index; this.f = []; this.p = []; this.n = []; this.c = []; this.a = []; this.b = []; this.i = []; this.extra = { gloss: [], glass: [], matte: [] };
        const h = -kit.group.rotation.y; this.ca = Math.cos(h); this.sa = Math.sin(h); this.o = kit.origin; this.seed = .37;
    }
    // ---- frames
    world(x, z) { return [this.o.x + x * this.ca - z * this.sa, this.o.z + x * this.sa + z * this.ca]; }
    local(x, z) { const a = x - this.o.x, b = z - this.o.z; return [a * this.ca + b * this.sa, -a * this.sa + b * this.ca]; }
    /** Height of the ground at a local point, relative to the origin. */
    ground(x, z) { return this.kit.field.at(...this.world(x, z)) - this.o.y; }
    /** Mapped footprint of a replaced building as local [x, z] pairs. */
    footprint(id) { const b = this.kit.footprint(id), o = []; if (b) for (let i = 0; i < b.p.length; i += 2) o.push(this.local(b.p[i], b.p[i + 1])); return o; }
    // ---- raw surfaces
    vert(p, n, c, a, b) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c.r, c.g, c.b); this.a.push(...a); this.b.push(...b); return this.p.length / 3 - 1; }
    /** Any three.js geometry in a flat color; `style` picks a wall pattern without windows. */
    geo(g, color, { style = 'blank', bucket } = {}) {
        if (bucket) { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, q = new Float32Array(n * 3); C.set(color || '#fff'); for (let i = 0; i < n; i++) q.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(q, 3)); this.extra[bucket].push(g); return this; }
        const P = g.attributes.position, N = g.attributes.normal, base = this.p.length / 3, st = typeof style === 'number' ? style : this.styles.get(style) ?? this.styles.get('blank'); C.set(color); const col = C.clone();
        for (let i = 0; i < P.count; i++) {
            const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), flat = Math.abs(ny) > .7;
            this.vert([x, y, z], [nx, ny, nz], col, flat ? [x, z + 200, 1, 999] : [Math.abs(nx) > Math.abs(nz) ? z : x, y + 60, 1, 999], [st, this.seed, 3, -1]);
        }
        if (g.index) for (const k of g.index.array) this.i.push(base + k); else for (let i = 0; i < P.count; i++) this.i.push(base + i); return this;
    }
    // ---- solids
    box(x, y, z, w, h, d, color = STUCCO, { rot = 0, style, bucket, tilt = 0 } = {}) { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); if (tilt) g.rotateX(tilt); if (rot) g.rotateY(rot); g.translate(x, y, z); return this.geo(g, color, { style, bucket }); }
    cyl(x, y, z, r0, r1, h, color = STUCCO, { n = 14, style, bucket, rot = 0 } = {}) { const g = new THREE.CylinderGeometry(r1, r0, h, n); if (rot) g.rotateY(rot); g.translate(x, y + h / 2, z); return this.geo(g, color, { style, bucket }); }
    /** Profile [[r, y], …] turned about a vertical axis. */
    lathe(x, y, z, prof, color, { n = 18, style, bucket } = {}) { const g = new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(Math.max(q[0], .001), q[1])), n); g.translate(x, y, z); return this.geo(g, color, { style, bucket }); }
    ball(x, y, z, r, color, { sx = 1, sy = 1, sz = 1, n = 14, bucket, style } = {}) { const g = new THREE.SphereGeometry(r, n, Math.ceil(n * .7)); g.scale(sx, sy, sz); g.translate(x, y, z); return this.geo(g, color, { bucket, style }); }
    /** Straight bar between two points. */
    bar(a, b, r, color, { n = 6, bucket } = {}) { const p = V(...a), q = V(...b), d = q.clone().sub(p), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); return this.geo(g, color, { bucket }); }
    /** Outline in the xy plane extruded toward the viewer; shape coordinates are relative to (x, y, z), rotated by rot about y. */
    plate(shape, x, y, z, t, color, { rot = 0, style, bucket, seg = 10 } = {}) { const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: seg }); if (rot) g.rotateY(rot); g.translate(x, y, z); return this.geo(g, color, { style, bucket }); }
    /**
     * Wall with real openings. (x, z) is the wall's left end seen from outside, rot turns it about that end
     * (0 = facing the viewer), t its thickness inward. openings: [{x, y0, w, h, arch, fill: 'glass'|'door'|'dark'|null, frame, bars}].
     */
    wall(x, y, z, w, h, t, openings = [], color = STUCCO, { rot = 0, style, top = null, trim = null } = {}) {
        const s = new THREE.Shape(); if (top) { s.moveTo(0, 0); s.lineTo(w, 0); for (const q of [...top].reverse()) s.lineTo(...q); } else { s.moveTo(0, 0); s.lineTo(w, 0); s.lineTo(w, h); s.lineTo(0, h); } s.closePath();
        for (const o of openings) if ((o.y0 || 0) <= 0) { /* doorways reach the ground: a hair above it keeps the hole inside the outline */ s.holes.push(openingPath(new THREE.Path(), { ...o, y0: .01 })); } else s.holes.push(openingPath(new THREE.Path(), o));
        const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 9 }); g.translate(0, 0, -t); g.rotateY(rot); g.translate(x, y, z); this.geo(g, color, { style });
        const c = Math.cos(rot), q = Math.sin(rot), at = (a, d) => [x + a * c + d * q, z - a * q + d * c];
        for (const o of openings) {
            const y0 = o.y0 || 0, deep = Math.min(t * .6, .55); if (o.fill === null) continue; const f = o.fill || 'glass', sh = openingPath(new THREE.Shape(), { ...o, x: 0, y0: 0 }), [px, pz] = at(o.x, -deep);
            const pane = new THREE.ShapeGeometry(sh, 9); pane.rotateY(rot); pane.translate(px, y + y0, pz); if (f === 'glass') this.geo(pane, null, { bucket: 'glass' }); else this.geo(pane, f === 'dark' ? '#1b1712' : f === 'door' ? (o.color || DARKWOOD) : f);
            if (f === 'glass' || f === 'door') { const col = o.frame || DARKWOOD, nx = o.mull?.[0] ?? (f === 'door' ? 2 : Math.max(1, Math.round(o.w / .8))), ny = o.mull?.[1] ?? (f === 'door' ? 1 : Math.max(1, Math.round(o.h / .9))), rise = (o.arch ?? 1) * o.w / 2, [bx, bz] = at(o.x, -deep + .04);
                for (let i = 1; i < nx; i++) { const u = -o.w / 2 + o.w * i / nx, hh = o.h - rise + rise * Math.sqrt(Math.max(0, 1 - (2 * u / o.w) ** 2)); this.box(bx + u * c, y + y0, bz - u * q, .07, hh, .06, col, { rot }); }
                for (let j = 1; j < ny; j++) this.box(bx, y + y0 + (o.h - rise * .9) * j / Math.max(1, ny - .1), bz, o.w, .07, .06, col, { rot }); }
            if (trim || o.trim) { const tw = o.trimW || .22, out = openingPath(new THREE.Shape(), { ...o, x: 0, y0: 0, w: o.w + 2 * tw, h: o.h + tw }); out.holes.push(openingPath(new THREE.Path(), { ...o, x: 0, y0: .01 })); const e = new THREE.ExtrudeGeometry(out, { depth: .1, bevelEnabled: false, curveSegments: 9 }); e.rotateY(rot); const [tx, tz] = at(o.x, 0); e.translate(tx, y + y0, tz); this.geo(e, o.trim || trim); }
        }
        return this;
    }
    // ---- shader facades
    /** One flat wall from a to b ([x, z], outside on the left-hand side when walking a to b with y up… i.e. counterclockwise seen from above) with shader windows. */
    facade(a, b, y0, y1, style, color, { flag = 0, floor, bays, v0 = 0 } = {}) {
        const w = Math.hypot(b[0] - a[0], b[1] - a[1]); if (w < .05) return this; const S = this.mat.userData.styles[style], k = bays ?? (w < 1.5 ? 0 : Math.max(1, Math.round(w / S.bay))), bw = k ? w / k : 1, st = this.styles.get(k ? style : 'blank') ?? 0, n = [-(b[1] - a[1]) / w, 0, (b[0] - a[0]) / w], u = k || w, h = y1 - y0; C.set(color); const c = C.clone(), B = [st, this.seed, floor || S.floor, flag];
        const q = this.vert([a[0], y0, a[1]], n, c, [0, v0, bw, h + v0], B); this.vert([b[0], y0, b[1]], n, c, [u, v0, bw, h + v0], B); this.vert([b[0], y1, b[1]], n, c, [u, v0 + h, bw, h + v0], B); this.vert([a[0], y1, a[1]], n, c, [0, v0 + h, bw, h + v0], B); this.i.push(q, q + 1, q + 2, q, q + 2, q + 3); return this;
    }
    /** Axis-aligned block with shader windows on all four sides and a flat top. sides: subset of 'fblr'. */
    block(x, z, w, d, y0, y1, style = 'blank', color = STUCCO, { sides = 'fblr', cap = '#c9c2b4', cover = -5, ...o } = {}) {
        const a = [x - w / 2, z + d / 2], b = [x + w / 2, z + d / 2], c = [x + w / 2, z - d / 2], e = [x - w / 2, z - d / 2];
        for (const [k, p, q] of [['f', a, b], ['r', b, c], ['b', c, e], ['l', e, a]]) this.facade(p, q, y0, y1, sides.includes(k) ? style : 'blank', color, o); if (cap) this.top([a, b, c, e], y1, cap, cover); return this;
    }
    /** Building raised on a mapped outline. */
    prism(ring, y0, y1, style, color, { cap = '#c9c2b4', cover = -5, ...o } = {}) { const r = ccw(ring); for (let i = 0; i < r.length; i++) this.facade(r[i], r[(i + 1) % r.length], y0, y1, style, color, o); if (cap) this.top(r, y1, cap, cover); return this; }
    /** Horizontal polygon. */
    top(ring, y, color, cover = -5) { const v = ring.map(q => new THREE.Vector2(q[0], q[1])), k = this.p.length / 3; C.set(color); const c = C.clone(); for (const q of v) this.vert([q.x, y, q.y], [0, 1, 0], c, [q.x, q.y, 1, 1], [cover, this.seed, 3, 0]); for (const t of THREE.ShapeUtils.triangulateShape(v, [])) this.i.push(k + t[0], k + t[1], k + t[2]); return this; }
    // ---- roofs
    /** Planar roof panel through 3 or 4 points; the first edge is the eave. */
    slope(pts, color = CLAY, cover = TILE) {
        const p = pts.map(q => V(...q)), e = p[1].clone().sub(p[0]).normalize(), n = e.clone().cross(p[p.length - 1].clone().sub(p[0])).normalize(); if (n.y < 0) n.negate(); const s = n.clone().cross(e); if (s.y < 0) s.negate(); C.set(color); const c = C.clone(), k = this.p.length / 3;
        for (const q of p) { const d = q.clone().sub(p[0]); this.vert([q.x, q.y, q.z], [n.x, n.y, n.z], c, [d.dot(e), d.dot(s), 1, 1], [cover, this.seed, 3, 0]); } for (let i = 1; i + 1 < p.length; i++) this.i.push(k, k + i, k + i + 1); return this;
    }
    /** Pitched roof over a rectangle. axis 'x' or 'z' is the ridge direction; hip: true for hipped ends; o: eave overhang. */
    roof(x, z, w, d, y, rise, { axis = 'x', hip = false, o = .6, color = CLAY, cover = TILE, gable = STUCCO, fascia = DARKWOOD } = {}) {
        const L = axis === 'x' ? w : d, W = axis === 'x' ? d : w, hw = W / 2, s = rise / hw, hl = L / 2 + (hip ? o : o * .5), W2 = hw + o, e = y - o * s, R = y + rise, i = hip ? Math.min(hl, W2) : 0, P = (a, h, b) => axis === 'x' ? [x + a, h, z + b] : [x + b, h, z - a];
        for (const t of [1, -1]) { this.slope([P(-hl * t, e, W2 * t), P(hl * t, e, W2 * t), P((hl - i) * t, R, 0), P((-hl + i) * t, R, 0)], color, cover); const q = [P(-hl * t, e - .16, W2 * t), P(hl * t, e - .16, W2 * t)]; this.quad(q[0], q[1], P(hl * t, e, W2 * t), P(-hl * t, e, W2 * t), fascia);
            if (hip) { this.slope([P(hl * t, e, W2 * t), P(hl * t, e, -W2 * t), P((hl - i) * t, R, 0)], color, cover); this.quad(P(hl * t, e - .16, W2 * t), P(hl * t, e - .16, -W2 * t), P(hl * t, e, -W2 * t), P(hl * t, e, W2 * t), fascia); }
            else this.quad(P(L / 2 * t, y, hw * t), P(L / 2 * t, y, -hw * t), P(L / 2 * t, R, 0), null, gable); }
        if (!hip) for (const t of [1, -1]) for (const g of [1, -1]) this.quad(P(hl * t, e - .18, W2 * g), P(hl * t, R - .18, 0), P(hl * t, R, 0), P(hl * t, e, W2 * g), fascia); return this;
    }
    quad(a, b, c, d, color, style = 'blank') { const p = d ? [a, b, c, a, c, d] : [a, b, c], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); g.computeVertexNormals(); return this.geo(g, color, { style }); }
    /** Pyramid or cone cap. */
    spire(x, y, z, r, h, color = CLAY, { n = 4, rot = Math.PI / 4, cover = TILE } = {}) { for (let i = 0; i < n; i++) { const a = rot + i / n * 6.2832, b = rot + (i + 1) / n * 6.2832; this.slope([[x + r * Math.cos(a), y, z + r * Math.sin(a)], [x + r * Math.cos(b), y, z + r * Math.sin(b)], [x, y + h, z]], color, cover); } return this; }
    // ---- common pieces
    steps(x, z, w, n, { rise = .16, run = .36, y = 0, color = SANDSTONE, rot = 0 } = {}) { const c = Math.cos(rot), s = Math.sin(rot); for (let i = 0; i < n; i++) { const d = run * (n - i), q = d / 2; this.box(x + q * s, y - .6, z + q * c, w + 2 * (n - i) * .0, .6 + rise * (i + 1), d, color, { rot }); } return this; }
    column(x, y, z, r, h, color = STUCCO, { cap = 1, n = 14 } = {}) { this.box(x, y, z, r * 2.6, r * .5, r * 2.6, color); this.cyl(x, y + r * .5, z, r, r * .86, h - r * 1.3, color, { n }); if (cap) { this.cyl(x, y + h - r * .95, z, r * .9, r * 1.35, r * .5, color, { n }); this.box(x, y + h - r * .5, z, r * 2.7, r * .5, r * 2.7, color); } return this; }
    lamp(x, y, z, h = 3.6, color = IRON) { this.cyl(x, y, z, .16, .1, .5, color, { n: 8 }); this.cyl(x, y + .5, z, .06, .05, h - .9, color, { n: 8 }); this.cyl(x, y + h - .4, z, .11, .19, .42, '#f6e7bd', { n: 6 }); this.cyl(x, y + h, z, .24, .03, .22, color, { n: 6 }); return this; }
    railing(pts, h = 1.05, color = IRON, { gap = .16, posts = true } = {}) { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / gap)), T = k => a.map((q, j) => q + (b[j] - q) * k); this.bar([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], .025, color, { n: 4 }); this.bar([a[0], a[1] + .1, a[2]], [b[0], b[1] + .1, b[2]], .015, color, { n: 3 }); if (posts) for (let k = 0; k <= n; k++) { const q = T(k / n); this.bar([q[0], q[1], q[2]], [q[0], q[1] + h, q[2]], k % 8 ? .009 : .022, color, { n: 3 }); } } return this; }
    /** Lettering or any canvas drawing on a rectangle facing the viewer (or turned by rot). */
    sign(x, y, z, w, h, draw, { rot = 0, px = 128, lit = false } = {}) {
        const c = document.createElement('canvas'); c.width = Math.min(1024, Math.ceil(w * px)); c.height = Math.min(1024, Math.ceil(h * px)); draw(c.getContext('2d'), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .05, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...(lit ? { emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .35 } : {}) })); m.position.set(x, y + h / 2, z); m.rotation.y = rot; m.castShadow = false; this.kit.group.add(m); return m;
    }
    // ---- collision, in local coordinates
    solid(x, z, w, d, y0 = -3, y1 = 8, top = false, rot = 0) { const [a, b] = this.world(x, z); this.kit.solids.box(a, b, w, d, this.kit.group.rotation.y + rot, this.o.y + y0, this.o.y + y1, top); return this; }
    solidRing(ring, y0, y1, top = false) { this.kit.solids.ring(new Float32Array(ring.flatMap(q => this.world(...q))), this.o.y + y0, this.o.y + y1, top); return this; }
    deck(ring, y) { this.kit.decks.area(new Float32Array(ring.flatMap(q => this.world(...q))), this.o.y + y); return this; }
    ramp(a, b, y0, y1, w) { this.kit.decks.strip(new Float32Array([...this.world(...a), ...this.world(...b)]), new Float32Array([this.o.y + y0, this.o.y + y1]), w); return this; }
    /** Merge everything into the landmark's group. */
    finish() {
        const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
        if (this.p.length) { g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('aA', F(this.a, 4)); g.setAttribute('aB', F(this.b, 4)); g.setIndex(this.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : this.i); g.computeBoundingSphere(); this.mesh(g, this.mat); }
        for (const [k, m] of [['gloss', glossy], ['glass', glassy], ['matte', matted]]) if (this.extra[k].length) this.mesh(join(this.extra[k]), m()); return this.kit.group;
    }
    mesh(g, m) { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; this.kit.group.add(q); return q; }
}

function join(list) {
    list = list.map(g => g.index ? g.toNonIndexed() : g); const n = list.reduce((s, g) => s + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
    for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3]]) { const a = new Float32Array(n * s); let o = 0; for (const g of list) { a.set(g.attributes[k].array.subarray(0, g.attributes.position.count * s), o); o += g.attributes.position.count * s; } out.setAttribute(k, new THREE.BufferAttribute(a, s)); } out.computeBoundingSphere(); return out;
}
/** Order a local ring so that facade() faces outward (walls run left to right as seen from outside). */
export function ccw(r) { let a = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; }); return a < 0 ? r : [...r].reverse(); }
/** Landmark materials are module singletons: forget them when a city is torn down. */
export function forgetMaterials() { gloss = glass = matte = undefined; }
/** Lettering helper for signs. */
export const lettering = (text, { font = 'Georgia, serif', color = '#2b2420', back = null, weight = 'bold', size = .7, spacing = 0 } = {}) => (g, w, h) => { if (back) { g.fillStyle = back; g.fillRect(0, 0, w, h); } g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = text.split('\n'); let s = h * size / L.length; g.font = `${weight} ${s}px ${font}`; if (spacing) g.letterSpacing = `${spacing * s}px`; const m = Math.max(...L.map(t => g.measureText(t).width)); if (m > w * .94) { s *= w * .94 / m; g.font = `${weight} ${s}px ${font}`; } L.forEach((t, i) => g.fillText(t, w / 2, h * (i + .53) / L.length)); };
