/**
 * A small modeling kit for Montréal's landmarks. Everything is merged into a few meshes per landmark:
 * walls and roofs share the city's facade material (windows, stone courses and brick come from its shader),
 * the rest uses four plain vertex-colored materials.
 *
 * Landmark frame: x to the right, z toward the viewer, y up; the viewer looks along the landmark's heading.
 */
import * as THREE from 'three';
import { mergeGeometries, tinted } from '../../../city/merge.js';
import { ROOFS } from '../../../city/buildings.js';

const ORIGIN = { lat: 45.50472, lon: -73.55722, mLat: 111141.6422, mLon: 78151.5835 };
/** City meters to [lat, lon], for the `at` of landmarks and places. */
export const gps = (x, z) => [ORIGIN.lat - z / ORIGIN.mLat, ORIGIN.lon + x / ORIGIN.mLon];
export const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const ngon = (n, r, cx = 0, cz = 0, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn + i / n * 2 * Math.PI; return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; });
const area = p => p.reduce((s, [x, z], i) => { const [a, b] = p[(i || p.length) - 1]; return s + a * z - x * b; }, 0) / 2;
const outward = p => area(p) < 0 ? [...p].reverse() : p;
/** Shrink (d > 0) or grow a convex or mildly concave ring by d meters. */
export function offset(ring, d) {
    const p = outward(ring), n = p.length;
    return p.map(([x, z], i) => {
        const [ax, az] = p[(i + n - 1) % n], [bx, bz] = p[(i + 1) % n], l1 = Math.hypot(x - ax, z - az) || 1, l2 = Math.hypot(bx - x, bz - z) || 1;
        const n1 = [-(z - az) / l1, (x - ax) / l1], n2 = [-(bz - z) / l2, (bx - x) / l2], mx = n1[0] + n2[0], mz = n1[1] + n2[1], k = Math.max(.5, (mx * mx + mz * mz) / 2);
        return [x + mx / k * d, z + mz / k * d];
    });
}
const color = new THREE.Color(), linear = c => { color.set(c); return [color.r, color.g, color.b]; };

/** Plain materials shared by all landmarks of one world. */
function palette(world) {
    return world.montrealPalette ??= {
        matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, envMapIntensity: .55, side: THREE.DoubleSide }),
        metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .55, envMapIntensity: 1.1, side: THREE.DoubleSide }),
        glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .12, metalness: .25, envMapIntensity: 1.5, side: THREE.DoubleSide }),
        glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
    };
}

export class Model {
    constructor(kit) { this.kit = kit; this.world = kit.world; this.facade = []; this.plain = {}; this.frame = new THREE.Matrix4(); this.index = this.world.buildings.material.userData.index; this.styles = this.world.buildings.material.userData.styles; this.seed = .37; this.rot = kit.group.rotation.y; }

    // ---- frames
    /** Run `fn` in a sub-frame moved to (x, y, z) and turned by `turn` radians about the vertical. */
    in(x, y, z, turn, fn) { const old = this.frame; this.frame = old.clone().multiply(new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z)); fn(this); this.frame = old; return this; }
    /** Repeat `fn` on the four sides of a square tower centered at (cx, cz): the sub-frame faces outward. */
    sides(cx, cz, half, fn, which = [0, 1, 2, 3]) { for (const k of which) this.in(cx + Math.sin(k * Math.PI / 2) * half, 0, cz + Math.cos(k * Math.PI / 2) * half, k * Math.PI / 2, () => fn(k)); return this; }
    world2(x, z, y = 0) { const v = new THREE.Vector3(x, y, z).applyMatrix4(this.frame), c = Math.cos(this.rot), s = Math.sin(this.rot); return [this.kit.origin.x + v.x * c + v.z * s, this.kit.origin.z - v.x * s + v.z * c, this.kit.origin.y + v.y]; }
    local(wx, wz) { const dx = wx - this.kit.origin.x, dz = wz - this.kit.origin.z, c = Math.cos(this.rot), s = Math.sin(this.rot); return [dx * c - dz * s, dx * s + dz * c]; }
    /** Footprint of a map building in the landmark frame. */
    footprint(id) { const p = this.kit.footprint(id).p, out = []; for (let i = 0; i < p.length; i += 2) out.push(this.local(p[i], p[i + 1])); return outward(out); }
    /** Terrain height at a landmark point, relative to the landmark's base. */
    ground(x, z) { const [wx, wz] = this.world2(x, z); return this.kit.field.at(wx, wz) - this.kit.origin.y; }
    block(ring, y0, y1, top = false) { const p = new Float32Array(ring.flatMap(([x, z]) => this.world2(x, z).slice(0, 2))), base = this.kit.origin.y + this.frame.elements[13]; this.kit.solids.ring(p, base + y0, base + y1, top); return this; }

    // ---- facade-material surfaces
    raw() { return { p: [], n: [], c: [], a: [], b: [], i: [] }; }
    push(g, pts, normal, col, A, B) { const k = g.p.length / 3; pts.forEach((q, j) => { g.p.push(...q); g.n.push(...normal); g.c.push(...col); g.a.push(...A[j]); g.b.push(...B); }); for (let j = 1; j + 1 < pts.length; j++) g.i.push(k, k + j, k + j + 1); }
    done(g) {
        if (!g.p.length) return; const q = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
        q.setAttribute('position', F(g.p, 3)); q.setAttribute('normal', F(g.n, 3)); q.setAttribute('color', F(g.c, 3)); q.setAttribute('aA', F(g.a, 4)); q.setAttribute('aB', F(g.b, 4)); q.setIndex(g.i); q.applyMatrix4(this.frame); this.facade.push(q);
    }
    wallQuad(g, a, b, y0, y1, o, base) {
        const w = Math.hypot(b[0] - a[0], b[1] - a[1]); if (w < .02) return; const S = this.styles[o.style] || this.styles.ashlar, bay = o.bay || S.bay, bays = w < .6 * bay && S.win[0] ? 0 : Math.max(1, Math.round(w / bay)), plain = !bays, st = this.index.get(plain ? 'ashlar' : o.style || 'ashlar'), n = plain ? w / 4 : S.win[0] ? bays : w / bay, bw = plain ? 4 : w / n, v = y => y - base, B = [st, o.seed ?? this.seed, o.floor || S.floor, o.shop ? 1 : -1], H = (o.top ?? y1) - base;
        this.push(g, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [(b[1] - a[1]) / w, 0, -(b[0] - a[0]) / w], linear(o.color || '#a3a19a'), [[0, v(y0), bw, H], [n, v(y0), bw, H], [n, v(y1), bw, H], [0, v(y1), bw, H]], B);
    }
    /**
     * Upright walls over a ring, with a flat roof unless `roof` is false.
     * o: { style, color, floor, bay, shop, roof: {color, cover} | false, base (height where the first floor starts), solid }
     */
    prism(ring, y0, y1, o = {}) {
        const p = outward(ring), g = this.raw(), base = o.base ?? y0; for (let i = 0; i < p.length; i++) this.wallQuad(g, p[i], p[(i + 1) % p.length], y0, y1, o, base);
        this.done(g); if (o.roof !== false) this.cap(p, y1, o.roof?.color || o.color || '#a3a19a', o.roof?.cover); if (o.solid) this.block(p, y0 - 3, y1, o.walkable); return this;
    }
    cap(ring, y, col, cover = 'gravel') { const p = outward(ring), g = this.raw(), V = p.map(([x, z]) => new THREE.Vector2(x, z)), B = [-(ROOFS[cover] ?? 3) - 1, this.seed, 3, 0]; p.forEach(([x, z]) => { g.p.push(x, y, z); g.n.push(0, 1, 0); g.c.push(...linear(col)); g.a.push(x, z, 1, 1); g.b.push(...B); }); for (const t of THREE.ShapeUtils.triangulateShape(V, [])) g.i.push(t[0], t[2], t[1]); this.done(g); return this; }
    /** Textured box; y is its underside. */
    box(cx, y, cz, w, h, d, o = {}) { return this.prism(rect(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2), y, y + h, typeof o === 'string' ? { color: o } : o); }
    /** One sloping roof face through its corner points (first edge = eaves). */
    slope(pts, col, cover = 'slate') {
        const A = new THREE.Vector3(...pts[0]), u = new THREE.Vector3(...pts[1]).sub(A).normalize(), n = new THREE.Vector3(); for (let i = 1; i + 1 < pts.length && n.lengthSq() < 1e-8; i++) n.crossVectors(new THREE.Vector3(...pts[i]).sub(A), new THREE.Vector3(...pts[i + 1]).sub(A)); n.normalize(); if (n.y < -1e-3) n.negate(); const v = new THREE.Vector3().crossVectors(n, u); if (v.y < 0) v.negate();
        const g = this.raw(), q = pts.map(p => { const d = new THREE.Vector3(...p).sub(A); return [d.dot(u), d.dot(v), 1, 1]; }); this.push(g, pts, n.toArray(), linear(col), q, [-(ROOFS[cover] ?? 5) - 1, this.seed, 3, 0]); this.done(g); return this;
    }
    /** Steep skirt from a ring at y0 to the same ring moved in by `inset` at y1, closed on top. */
    skirt(ring, y0, y1, inset, col, cover = 'slate', top = true) { const p = outward(ring), q = offset(p, inset), n = p.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (Math.hypot(p[j][0] - p[i][0], p[j][1] - p[i][1]) > .02) this.slope([[p[i][0], y0, p[i][1]], [p[j][0], y0, p[j][1]], [q[j][0], y1, q[j][1]], [q[i][0], y1, q[i][1]]], col, cover); } if (top) this.cap(q, y1, col, cover === 'copper' ? 'copper' : 'membrane'); return q; }
    /** Pyramid or spire over a ring. */
    spire(ring, y0, y1, col, cover = 'copper') { const p = outward(ring), cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; this.slope([[a[0], y0, a[1]], [b[0], y0, b[1]], [cx, y1, cz]], col, cover); } return this; }
    /** Gable roof over the box x0..x1, z0..z1; the ridge runs along `axis`. Gable walls take the wall style. */
    gable(x0, z0, x1, z1, y, rise, axis, o = {}) {
        const e = o.eaves ?? .4, X = axis === 'x', c = X ? (z0 + z1) / 2 : (x0 + x1) / 2, half = (X ? z1 - z0 : x1 - x0) / 2, s = rise / half, P = (along, across, h) => X ? [along, h, c + across] : [c + across, h, along], a0 = X ? x0 : z0, a1 = X ? x1 : z1;
        for (const k of [-1, 1]) this.slope([P(a0 - e, k * (half + e), y - e * s), P(a1 + e, k * (half + e), y - e * s), P(a1 + e, 0, y + rise), P(a0 - e, 0, y + rise)], o.color || '#4a4d52', o.cover);
        if (o.wall) for (const k of [a0, a1]) this.stone(new THREE.BufferGeometry().setFromPoints([P(k, -half, y), P(k, half, y), P(k, 0, y + rise)].map(p => new THREE.Vector3(...p))), o.wall.color, 'ashlar', X ? [k === a0 ? -1 : 1, 0, 0] : [0, 0, k === a0 ? -1 : 1]); return this;
    }
    hip(x0, z0, x1, z1, y, rise, o = {}) {
        const e = o.eaves ?? .4, w = x1 - x0, d = z1 - z0, k = Math.min(w, d) / 2, A = [x0 - e, y, z0 - e], B = [x1 + e, y, z0 - e], C = [x1 + e, y, z1 + e], D = [x0 - e, y, z1 + e], X = w >= d, r = o.ridge ?? k, R0 = X ? [x0 + r, y + rise, (z0 + z1) / 2] : [(x0 + x1) / 2, y + rise, z0 + r], R1 = X ? [x1 - r, y + rise, (z0 + z1) / 2] : [(x0 + x1) / 2, y + rise, z1 - r], c = o.color || '#4a4d52';
        if (X) { this.slope([D, C, R1, R0], c, o.cover); this.slope([B, A, R0, R1], c, o.cover); this.slope([A, D, R0], c, o.cover); this.slope([C, B, R1], c, o.cover); } else { this.slope([C, B, R0, R1], c, o.cover); this.slope([A, D, R1, R0], c, o.cover); this.slope([B, A, R0], c, o.cover); this.slope([D, C, R1], c, o.cover); } return this;
    }
    /** Give any geometry stone courses (or another windowless wall style). */
    stone(geo, col = '#a3a19a', style = 'ashlar', normal) {
        const g = geo.index ? geo.toNonIndexed() : geo; if (normal) { const n = g.attributes.position.count; g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => normal).flat(), 3)); } else if (!g.attributes.normal) g.computeVertexNormals();
        const P = g.attributes.position, N = g.attributes.normal, n = P.count, a = new Float32Array(n * 4), b = new Float32Array(n * 4), st = this.index.get(style);
        for (let i = 0; i < n; i += 3) { let nx = N.getX(i) + N.getX(i + 1) + N.getX(i + 2), nz = N.getZ(i) + N.getZ(i + 1) + N.getZ(i + 2), l = Math.hypot(nx, nz); if (l < .3) { nx = 0; nz = 1; l = 1; } for (let k = i; k < i + 3; k++) { a.set([(P.getX(k) * nz - P.getZ(k) * nx) / l / 4 + 50, P.getY(k) + 200, 4, 999], k * 4); b.set([st, this.seed, 4, -1], k * 4); } }
        const q = new THREE.BufferGeometry(); q.setAttribute('position', P); q.setAttribute('normal', N); tinted(q, col); q.setAttribute('aA', new THREE.BufferAttribute(a, 4)); q.setAttribute('aB', new THREE.BufferAttribute(b, 4)); q.setIndex(Array.from({ length: n }, (_, i) => i)); q.applyMatrix4(this.frame); this.facade.push(q); return this;
    }
    /** Wall panel in the plane z = `z` with openings. holes: [{x, w, y, h, arch: 0 flat | 1 round | 2 pointed}] */
    pierced(x0, x1, y0, y1, z, depth, holes, col, style = 'ashlar') {
        const s = new THREE.Shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => new THREE.Vector2(...p)));
        for (const h of holes) s.holes.push(opening(h));
        const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, z - depth); g.deleteAttribute('uv'); return this.stone(g, col, style);
    }

    // ---- plain surfaces
    add(geo, col = '#a3a19a', key = 'matte') { const g = geo.index ? geo : geo.clone(); if (!g.attributes.normal) g.computeVertexNormals(); for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n); g.applyMatrix4(this.frame); (this.plain[key] ||= []).push(tinted(g, col)); return this; }
    cyl(x, y, z, r0, r1, h, col, key, seg = 14, open = false) { const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open); g.translate(x, y + h / 2, z); return this.add(g, col, key); }
    block3(x, y, z, w, h, d, col, key, turn = 0) { const g = new THREE.BoxGeometry(w, h, d); if (turn) g.rotateY(turn); g.translate(x, y + h / 2, z); return this.add(g, col, key); }
    ball(x, y, z, r, col, key, sy = 1) { const g = new THREE.SphereGeometry(r, 14, 10); g.scale(1, sy, 1); g.translate(x, y, z); return this.add(g, col, key); }
    /** Bar between two points. */
    bar(a, b, r, col, key, seg = 5) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, seg, 1, true); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...a); return this.add(g, col, key); }
    /** Surface of revolution; profile = [[radius, y], ...] */
    lathe(x, y, z, profile, col, key, seg = 24) { const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), seg); g.translate(x, y, z); return this.add(g, col, key); }
    dome(x, y, z, r, h, col, key = 'metal', seg = 32) { return this.lathe(x, y, z, Array.from({ length: 11 }, (_, i) => { const t = i / 10 * Math.PI / 2; return [r * Math.cos(t) + .001, h * Math.sin(t)]; }), col, key, seg); }
    /** Classical column with plinth, tapering shaft and capital. */
    column(x, y, z, r, h, col = '#b3b0a6', rich = false) { this.block3(x, y, z, r * 2.7, r * .5, r * 2.7, col); this.cyl(x, y + r * .5, z, r, r * .84, h - r * (rich ? 2.6 : 1.5), col, 'matte', 12, true); if (rich) this.cyl(x, y + h - r * 2.1, z, r * .85, r * 1.35, r * 1.6, col, 'matte', 10); else this.cyl(x, y + h - r, z, r * .9, r * 1.25, r * .5, col, 'matte', 12); return this.block3(x, y + h - r * .5, z, r * 2.7, r * .5, r * 2.7, col); }
    /** Triangular pediment standing on y, w wide, facing the viewer. */
    pediment(x, y, z, w, h, d, col) { const s = new THREE.Shape([[x - w / 2, y], [x + w / 2, y], [x, y + h]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, z - d); this.add(g, col); const L = Math.hypot(w / 2, h) + .4, a = Math.atan2(h, w / 2); for (const k of [-1, 1]) { const b = new THREE.BoxGeometry(L, .38, .55); b.rotateZ(k * -a); b.translate(x + k * w / 4, y + h / 2 + .12, z + .1); this.add(b, col); } return this.block3(x, y - .2, z - .1, w + .5, .36, .7, col); }
    /** Dark glazed opening laid on a wall facing the viewer, with a stone surround. */
    window(x, y, z, w, h, o = {}) { const s = new THREE.ShapeGeometry(shapeOf({ x, y, w, h, arch: o.arch || 0 }), 8); s.translate(0, 0, z + .05); this.add(s, o.glass || '#28323a', 'glass'); const t = o.trim ?? .16; if (t) { const out = shapeOf({ x, y: y - t * .4, w: w + 2 * t, h: h + 1.4 * t, arch: o.arch || 0 }); out.holes.push(opening({ x, y, w, h, arch: o.arch || 0 })); const g = new THREE.ExtrudeGeometry(out, { depth: .16, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, z - .02); this.add(g, o.trimColor || '#b9b6ac'); } for (let i = 1; i < (o.lights || 1); i++) this.block3(x - w / 2 + w * i / o.lights, y, z + .06, .09, h * (o.arch ? .82 : 1), .06, o.bar || '#7d7b75'); for (let i = 1; i < (o.rows || 1); i++) this.block3(x, y + h * i / o.rows, z + .06, w, .08, .06, o.bar || '#7d7b75'); return this; }
    disc(x, y, z, r, col, key) { const g = new THREE.CircleGeometry(r, 28); g.translate(x, y, z); return this.add(g, col, key); }
    /** Level round sheet, such as still water. */
    disc3(x, y, z, r, col, key = 'glass') { const g = new THREE.CircleGeometry(r, 36); g.rotateX(-Math.PI / 2); g.translate(x, y, z); return this.add(g, col, key); }
    clock(x, y, z, r, o = {}) { this.disc(x, y, z, r * 1.14, o.rim || '#4b4a45'); this.disc(x, y, z + .05, r, o.face || '#ece7d8'); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; this.in(x + Math.sin(a) * r * .84, y + Math.cos(a) * r * .84, z + .09, 0, () => this.block3(0, -.07 * r, 0, .07 * r, .14 * r, .02, '#2a2a28')); } for (const [a, l, w] of [[2.35, .5, .08], [.52, .74, .055]]) { const g = new THREE.BoxGeometry(w * r, l * r, .03); g.translate(0, l * r / 2, 0); g.rotateZ(-a); g.translate(x, y, z + .12); this.add(g, '#1f1f1e'); } return this; }
    /** Standing figure, about 160 triangles. */
    statue(x, y, z, h, col = '#5f7f72', key = 'matte') { const k = h / 1.8; this.lathe(x, y, z, [[.26 * k, 0], [.3 * k, .2 * k], [.22 * k, .8 * k], [.27 * k, 1.25 * k], [.24 * k, 1.42 * k], [.08 * k, 1.5 * k]], col, key, 9); this.ball(x, y + 1.64 * k, z, .125 * k, col, key, 1.2); for (const s of [-1, 1]) this.bar([x + s * .24 * k, y + 1.38 * k, z], [x + s * .3 * k, y + .85 * k, z + .14 * k], .065 * k, col, key); return this; }
    /** Stone finial: small pyramid on a block. */
    pinnacle(x, y, z, w, h, col) { this.block3(x, y, z, w, h * .35, w, col); const g = new THREE.ConeGeometry(w * .72, h * .65, 4); g.rotateY(Math.PI / 4); g.translate(x, y + h * .675, z); return this.add(g, col); }
    /** Battlements along the top of a ring. */
    battlements(ring, y, w, h, t, col) { const p = outward(ring); p.forEach((a, i) => { const b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / (2 * w))), ang = -Math.atan2(b[1] - a[1], b[0] - a[0]); for (let k = 0; k < n; k++) { const s = (k + .5) / n, x = a[0] + (b[0] - a[0]) * s, z = a[1] + (b[1] - a[1]) * s; this.block3(x, y, z, L / n * .52, h, t, col, 'matte', ang); } }); return this; }
    /** Text on a board: a canvas texture, shared if the same text repeats. */
    sign(text, x, y, z, w, h, o = {}) { const c = document.createElement('canvas'); c.width = 512; c.height = Math.max(32, Math.round(512 * h / w)); const g = c.getContext('2d'); if (o.back) { g.fillStyle = o.back; g.fillRect(0, 0, 512, c.height); } g.fillStyle = o.color || '#222'; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = c.height * .74; do { g.font = `${o.weight || 600} ${s}px ${o.font || 'Georgia, serif'}`; s *= .94; } while (g.measureText(text).width > 490); g.fillText(text, 256, c.height * .53); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new (o.glow ? THREE.MeshBasicMaterial : THREE.MeshStandardMaterial)({ map: t, transparent: !o.back, roughness: .8, alphaTest: o.back ? 0 : .3 })); m.position.set(x, y, z); m.applyMatrix4(this.frame); m.castShadow = false; this.kit.group.add(m); return m; }

    /** Merge everything into the landmark's group. */
    finish() {
        const mesh = (list, mat) => { const m = new THREE.Mesh(mergeGeometries(list), mat); m.geometry.computeBoundingSphere(); m.castShadow = m.receiveShadow = true; this.kit.group.add(m); list.forEach(g => g.dispose()); };
        if (this.facade.length) mesh(this.facade, this.world.buildings.material); const pal = palette(this.world); for (const [k, list] of Object.entries(this.plain)) mesh(list, pal[k]); this.facade = []; this.plain = {}; return this;
    }
}
const shapeOf = h => { const s = new THREE.Shape(); outline(s, h); return s; };
const opening = h => { const s = new THREE.Path(); outline(s, h); return s; };
function outline(s, { x, y, w, h, arch }) {
    const a = x - w / 2, b = x + w / 2; s.moveTo(a, y); s.lineTo(b, y);
    if (!arch) { s.lineTo(b, y + h); s.lineTo(a, y + h); } else if (arch === 1) { s.lineTo(b, y + h - w / 2); s.absarc(x, y + h - w / 2, w / 2, 0, Math.PI, false); } else { const r = w * .87, k = y + h - r; s.lineTo(b, k); s.quadraticCurveTo(b, k + r * .62, x, y + h); s.quadraticCurveTo(a, k + r * .62, a, k); }
    s.closePath();
}
/** Shortcut: a landmark whose build function receives a ready Model. */
export const landmark = (name, at, heading, replaces, build, extra = {}) => ({ name, at, heading, replaces, ...extra, build(kit) { const m = new Model(kit), out = build(m, kit); m.finish(); return out; } });
