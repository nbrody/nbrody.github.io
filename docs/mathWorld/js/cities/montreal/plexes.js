/**
 * The outside life of Montréal's plexes: spiral, straight and winding iron staircases, balconies, doors and
 * bracketed cornices, placed on the street walls of row houses near the player. Everything is instanced;
 * a building's pieces are worked out once, the first time the player comes close, and stairs can be climbed.
 */
import * as THREE from 'three';
import { mergeGeometries, tinted } from '../../city/merge.js';
import { hash, rng, SpatialIndex } from '../../city/data.js';
import { PLEX_ZONES } from './zones.js';

const RANGE = 135, IRON = ['#1f2321', '#23262a', '#2b332e', '#e4e1d8', '#5a2322', '#2b3f38', '#8a8f90'], DOORS = ['#5b3a26', '#27433c', '#6d2a26', '#23364e', '#7a5a35', '#d9d4c6', '#3a3836', '#a33f2c', '#3d6a6a'];
const CORNICES = ['#d5d0c3', '#8f8b80', '#4a4f4a', '#5d3a32', '#3f554b', '#b9b29f', '#6f6a60'];
const W = '#ffffff', box = (x, y, z, w, h, d, c = W) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); g.deleteAttribute('uv'); return tinted(g, c); };
const rod = (a, b, r = .02, c = W) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, 4, 1, true); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...a); g.deleteAttribute('uv'); return tinted(g, c); };

/** Straight flight in a unit box: climbs from (z = 1, y = 0) to (z = 0, y = 1), one meter wide. White parts take the iron color. */
function straightStair() {
    const g = [], n = 16; for (let i = 0; i < n; i++) g.push(box(0, (i + 1) / (n + 1), 1 - (i + .5) / n, .92, .012, .075, '#8d8a84'));
    for (const s of [-.48, .48]) { g.push(rod([s, 0, 1], [s, .985, 0], .03)); g.push(rod([s, .28, 1], [s, 1.265, 0], .018)); for (let i = 0; i <= 8; i++) { const t = i / 8; g.push(rod([s, t * .985, 1 - t], [s, t * .985 + .28, 1 - t], .011)); } } return mergeGeometries(g);
}
/** Spiral flight of unit height around a post; it leaves the ground at +z and arrives at +x after three quarters of a turn. */
function spiralStair(hand) {
    const g = [rod([0, 0, 0], [0, 1.27, 0], .055)], n = 15, R = .82, at = i => (i / n * 1.5 * Math.PI) * hand + Math.PI / 2;
    for (let i = 0; i < n; i++) {
        const a = at(i), b = at(i + 1.15), y = (i + 1) / (n + 1), P = [[0, 0], [R * Math.cos(a), R * Math.sin(a)], [R * Math.cos(b), R * Math.sin(b)]], q = new THREE.BufferGeometry(), v = [];
        for (const [k, l] of [[1, 2], [2, 1]]) v.push(P[0][0], y, P[0][1], P[k][0], y, P[k][1], P[l][0], y, P[l][1]); v.push(P[1][0], y, P[1][1], P[2][0], y, P[2][1], P[1][0], y - .02, P[1][1], P[2][0], y, P[2][1], P[2][0], y - .02, P[2][1], P[1][0], y - .02, P[1][1]);
        q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.computeVertexNormals(); g.push(indexed(tinted(q, '#85827c')));
        const e0 = [R * Math.cos(a), y - .03, R * Math.sin(a)], e1 = [R * Math.cos(b), y + 1 / (n + 1) - .03, R * Math.sin(b)]; g.push(rod([e0[0], y + .27, e0[2]], [e1[0], e1[1] + .3, e1[2]], .02), rod(e0, e1, .022), rod(e0, [e0[0], y + .27, e0[2]], .011));
    } return mergeGeometries(g);
}
function indexed(g) { const n = g.attributes.position.count; g.setIndex(Array.from({ length: n }, (_, i) => i)); return g; }
/** Balcony one meter wide and one deep (scaled per house): slab, railing with balusters, two brackets. Front edge at +z. */
function balcony() {
    const g = [box(0, -.07, .5, 1, .14, 1, '#a39d90'), box(0, .98, .985, 1, .045, .03), box(0, .12, .985, 1, .03, .02)];
    for (let i = 0; i <= 16; i++) g.push(box(-.495 + i * .99 / 16, .54, .985, .006, .9, .02)); for (const s of [-.495, .495]) { g.push(box(s, .98, .5, .012, .045, 1), box(s, .12, .5, .008, .03, 1)); for (let i = 1; i < 6; i++) g.push(box(s, .54, i / 6, .006, .9, .016)); g.push(rod([s * .9, -.75, .02], [s * .9, -.12, .85], .02)); } return mergeGeometries(g);
}
/** Paneled door with a transom light and stone lintel, 1 m wide and 2.75 m high. */
function door() { return mergeGeometries([box(0, 1.4, .02, 1.24, 2.8, .05, '#d8d3c6'), box(0, 1.04, .05, .96, 2.06, .05), box(0, 1.42, .08, .56, .95, .02, '#2c353b'), box(0, .5, .08, .56, .6, .015, '#b9b5ab'), box(0, 2.38, .05, .96, .46, .05, '#39444a'), box(0, 2.86, .06, 1.42, .2, .14, '#bab6ab'), box(.38, 1, .1, .05, .16, .05, '#b79a55')]); }
/** One meter of wood or tin cornice with a bracket and a dentil row; its top is at y = 0. */
function cornice() { return mergeGeometries([box(0, -.06, .26, 1.002, .12, .56), box(0, -.18, .19, 1.002, .12, .4), box(0, -.62, .05, 1.002, .78, .12), box(0, -.98, .08, 1.002, .08, .18), box(0, -.42, .17, .15, .52, .3), box(0, -.68, .11, .11, .2, .2), ...[-.33, .33].map(x => box(x, -.28, .15, .2, .1, .14))]); }
/** Raised center piece on the parapet. */
function crest() { const s = new THREE.Shape(); s.moveTo(-1.2, 0); s.lineTo(1.2, 0); s.lineTo(1.2, .35); s.quadraticCurveTo(.7, .42, .55, .85); s.lineTo(0, 1.15); s.lineTo(-.55, .85); s.quadraticCurveTo(-.7, .42, -1.2, .35); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: false, curveSegments: 5 }); g.deleteAttribute('uv'); return tinted(indexed(g), W); }

/** Instances shown within `range`; positions are kept once computed. */
class Pieces {
    constructor(geo, mat, cap, range) { this.mesh = new THREE.InstancedMesh(geo, mat, cap); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.userData.noCollision = true; this.cap = cap; this.range = range; this.idx = new SpatialIndex(48); this.mesh.setColorAt(0, new THREE.Color()); }
    add(x, y, z, rot, sx, sy, sz, color) { const m = new THREE.Matrix4().makeRotationY(rot).scale(new THREE.Vector3(sx, sy, sz)).setPosition(x, y, z); this.idx.add({ x, z, m, c: new THREE.Color(color) }, x, z, x, z); }
    show(eye) { const R = this.range, near = []; for (const i of this.idx.query(eye.x - R, eye.z - R, eye.x + R, eye.z + R)) { const d = Math.hypot(i.x - eye.x, i.z - eye.z); if (d < R) near.push([d, i]); } if (near.length > this.cap) near.sort((a, b) => a[0] - b[0]); let k = 0; for (const [, i] of near) { if (k === this.cap) break; this.mesh.setMatrixAt(k, i.m); this.mesh.setColorAt(k++, i.c); } this.mesh.count = k; this.mesh.visible = k > 0; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true; }
}

export class Plexes {
    constructor(world, fronts) {
        this.world = world; this.fronts = fronts; this.group = new THREE.Group(); this.group.name = 'plexes'; this.done = new Set(); this.at = new THREE.Vector3(1e9, 0, 0); this.queue = []; const lo = world.lowQuality ? .5 : 1;
        const mat = this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .1, side: THREE.DoubleSide });
        // White geometry takes the instance color; painted parts (treads, slabs, glass) keep their own.
        mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n vColor.xyz=min(color.r,min(color.g,color.b))>.99?instanceColor.xyz:color.xyz;\n#endif'); }; mat.customProgramCacheKey = () => 'montreal-plex';
        const mk = (geo, cap, range = RANGE, shadow = true) => { const p = new Pieces(geo, mat, cap * lo | 0, range * (lo < 1 ? .6 : 1)); p.mesh.castShadow = shadow; this.group.add(p.mesh); return p; };
        this.straight = mk(straightStair(), 260); this.spiral = [mk(spiralStair(1), 160), mk(spiralStair(-1), 160)]; this.balcony = mk(balcony(), 700); this.door = mk(door(), 1100, 105, false); this.cornice = mk(cornice(), 3600, 150, false); this.crest = mk(crest(), 260, 160, false); this.all = [this.straight, ...this.spiral, this.balcony, this.door, this.cornice, this.crest];
    }
    update(eye) {
        const t0 = performance.now(); while (this.queue.length && performance.now() - t0 < 2.5) this.dress(this.queue.pop());
        if (Math.hypot(eye.x - this.at.x, eye.z - this.at.z) < 9 && !this.fresh) return;
        const moved = Math.hypot(eye.x - this.at.x, eye.z - this.at.z) >= 9; if (moved) { this.at.set(eye.x, 0, eye.z); for (const b of this.world.buildings.index.query(eye.x - 170, eye.z - 170, eye.x + 170, eye.z + 170)) if (!this.done.has(b)) { this.done.add(b); if (b.look?.plex) this.queue.push(b); else if (!b.look) this.done.delete(b); } const far = b => -Math.hypot(b.p[0] - eye.x, b.p[1] - eye.z); this.queue.sort((a, b) => far(a) - far(b)); while (this.queue.length && performance.now() - t0 < 25) this.dress(this.queue.pop()); }
        if (this.queue.length && !moved && this.queue.length % 8) return; this.fresh = this.queue.length > 0; for (const p of this.all) p.show(eye);
    }
    /** Work out the front of one building. */
    dress(b) {
        const L = b.look, zone = b.zone, f0 = this.fronts.of(b); if (!f0.length) return; const r = rng(hash(b.i) + 77), h = b.t - b.y, iron = IRON[r() * r() * IRON.length | 0], paint = CORNICES[r() * CORNICES.length | 0], roofed = L.roof === 'gable' || L.roof === 'hip', top = L.roof === 'mansard' ? b.eave : b.t + (L.parapet ?? .5), has = r();
        // Sections of the front in the same plane belong together: use every street wall for the cornice, the widest for stairs.
        if (!roofed && has < .86) for (const f of f0) this.capWall(f, top, paint);
        const f = f0[0]; if (!roofed && L.roof !== 'mansard' && f.w > 5 && f.w < 14 && r() < .34) this.put(this.crest, f, f.w / 2, top - .05, -.1, 0, Math.min(1.5, f.w / 5), 1.05, 1, paint);
        if (!PLEX_ZONES.has(zone) || f.w < 4.6 || b.a > 700) return; const S = L.S, bays = Math.max(1, Math.round(f.w / S.bay)), bw = f.w / bays, fl = L.floor || S.floor, levels = Math.max(1, Math.round(h / fl)), base = b.y, mid = this.world.field.at((f.ax + f.bx) / 2 + f.nx * .8, (f.az + f.bz) / 2 + f.nz * .8), doorColor = DOORS[r() * DOORS.length | 0], center = k => (k + .5) * bw, flip = r() < .5, side = flip ? bays - 1 : 0, inner = flip ? Math.max(0, bays - 2) : Math.min(bays - 1, 1);
        if (L.shop) { this.put(this.door, f, center(side), Math.max(mid, base) + .02, .02, 0, 1, 1, 1, doorColor); if (levels > 1 && f.yard > .9 && r() < .3) this.put(this.balcony, f, f.w / 2, base + fl * 2, 0, 0, Math.min(3.2, f.w * .5), 1, .9, iron); return; }
        this.put(this.door, f, center(side), Math.max(mid, base) + .04, .02, 0, 1, Math.min(1.05, (fl - .35) / 2.8), 1, doorColor); if (bays > 2 && r() < .55) this.put(this.door, f, center(inner), Math.max(mid, base) + .04, .02, 0, 1, Math.min(1.05, (fl - .35) / 2.8), 1, doorColor);
        if (levels < 2) return; const stony = L.style === 'graystone' && L.roof === 'mansard', yard = f.yard, y2 = base + fl, rise = y2 - mid; if (yard < 1.1 || rise < 1.6 || stony && r() < .6) { if (yard > .8 && r() < .5) this.put(this.balcony, f, f.w / 2, y2, 0, 0, Math.min(2.6, f.w * .4), 1, .8, iron); return; }
        const depth = Math.min(1.5, yard * .5), wide = Math.min(f.w - .5, Math.max(2.3, bw * (r() < .5 ? 1.7 : 2.3))), bc = flip ? f.w - .25 - wide / 2 : .25 + wide / 2;
        for (let l = 1; l < levels; l++) { this.put(this.balcony, f, bc, base + fl * l + .02, 0, 0, wide, 1, depth, iron); this.put(this.door, f, center(side), base + fl * l + .04, .02, 0, 1, Math.min(1.05, (fl - .35) / 2.8), 1, doorColor); }
        this.deck(f, bc - wide / 2, bc + wide / 2, 0, depth, y2 + .02);
        const room = yard - depth, end = flip ? bc - wide / 2 + .5 : bc + wide / 2 - .5;               // stairs land at the inner end of the balcony
        if (room >= 2.5 && r() < .74) { const run = Math.min(room - .15, rise * 1.05), sx = r() < .5 ? end : flip ? bc + wide / 2 - .55 : bc - wide / 2 + .55; this.put(this.straight, f, sx, mid, depth, 0, .98, rise, run, iron); this.climb(f, sx, depth, sx, depth + run, y2, mid); }
        else if (room >= 1.75 || r() < .5 && room > 1.2) { const k = flip ? 1 : 0, sx = flip ? bc - wide / 2 - .72 : bc + wide / 2 + .72; if (sx > .8 && sx < f.w - .8) this.wind(f, sx, depth * .55 + .35, mid, rise, k, iron); else this.wind(f, end, depth + .84, mid, rise, k, iron); }
        else if (f.w > 6) { const run = Math.min(f.w * .55, rise * .95), dir = flip ? 1 : -1, a = flip ? bc - wide / 2 : bc + wide / 2; if (a - dir * run > .2 && a - dir * run < f.w - .2) { this.put(this.straight, f, a, mid, depth * .5, -dir * Math.PI / 2, .85, rise, run, iron); this.climb(f, a, depth * .5, a - dir * run, depth * .5, y2, mid); } }
    }
    /** World point `s` meters along a wall and `o` meters in front of it. */
    spot(f, s, o) { const t = s / f.w; return [f.ax + (f.bx - f.ax) * t + f.nx * o, f.az + (f.bz - f.az) * t + f.nz * o]; }
    put(p, f, s, y, o, turn, sx, sy, sz, color) { const [x, z] = this.spot(f, s, o); p.add(x, y, z, Math.atan2(f.nx, f.nz) + turn, sx, sy, sz, color); }
    capWall(f, y, color) { if (f.w < 3) return; const n = Math.max(1, Math.round(f.w)), u = f.w / n; for (let i = 0; i < n; i++) this.put(this.cornice, f, (i + .5) * u, y + .06, 0, 0, u, 1, 1, color); }
    deck(f, s0, s1, o0, o1, y) { this.world.decks.area(new Float32Array([...this.spot(f, s0, o0), ...this.spot(f, s1, o0), ...this.spot(f, s1, o1), ...this.spot(f, s0, o1)]), y); }
    climb(f, s0, o0, s1, o1, y0, y1) { this.world.decks.strip(new Float32Array([...this.spot(f, s0, o0), ...this.spot(f, s1, o1)]), new Float32Array([y0 + .02, y1 + .02]), .95); }
    wind(f, s, o, y, rise, k, iron) { this.put(this.spiral[k], f, s, y, o, 0, 1, rise, 1, iron); const [x, z] = this.spot(f, s, o); this.world.solids.cylinder(x, z, .72, y - 1, y + rise); }
    dispose() { for (const p of this.all) { p.mesh.geometry.dispose(); p.mesh.dispose(); } this.mat.dispose(); }
}
