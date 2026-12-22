/**
 * What makes a residential street look lived in: porches, front doors, garage doors with driveways, picket fences,
 * hedges, and wooden utility poles with their wires. Everything is planned from the footprint and the street it faces.
 * Driveways and front walks are painted into the ground once; the solid parts exist only near the walker, in a few
 * instanced meshes that are refilled as they move.
 */
import * as THREE from 'three';
import { plainMaterial } from '../../city/depth.js';
import { decodeLine } from '../../city/data.js';
import { Batch, along, lerp } from './kit.js';
import { Districts } from './look.js';

const HOUSE_RANGE = 150, POLE_RANGE = 330, STEP = 28, KINDS = /^(lady|bungalow|cottage|craftsman|ranch|modern|spanish)$/;
/** Streets whose lines run underground. */
const BURIED = /^(West Cliff Drive|Beach Street|High Street|Mission Street|Pacific Avenue|Front Street|Emmett Street|Municipal Wharf|Coolidge Drive|Heller Drive|Hagar Drive|Empire Grade)$/;
const DOORS = ['#7b3b2c', '#2f5d62', '#8a6a3c', '#a33b2e', '#33435a', '#4d6b46', '#c9a23f', '#5a4636'], FENCE = ['#f4f1e6', '#f4f1e6', '#a58a68', '#8f7a60'];
const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

/** Mapped fences become board fences in town and post-and-rail on open land. Runs in prepare(), before walls are built. */
export function prepareDetails(world, doc) {
    world.districts = new Districts(doc); world.fences = []; doc.lines = doc.lines.filter(l => {
        if (l.k !== 'fence' || l.u) return true; const q = decodeLine(l.p), P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i], q[i + 1]]); const open = world.districts.at(q[0], q[1]) === 'campus' || q[0] < -2900 || q[0] < -1700 && q[1] < 0;
        for (let i = 0; i + 1 < P.length; i++) { const y = world.field.at(...P[i]); world.solids.segment(...P[i], ...P[i + 1], y - 2, y + 1.4); } for (const o of along(P, 2)) world.fences.push([o.x, o.z, Math.atan2(-o.dz, o.dx), open]); return false;
    });
}

/** Front wall, door, garage and yard edge of a house, or null when no wall faces a street. */
export function plan(world, b) {
    if (b.front !== undefined) return b.front; b.front = null; if (b.gone || b.m || b.hasParts || b.a < 55 || b.a > 420) return null; world.buildings.look(b); if (!KINDS.test(b.kind || '')) return null;
    let best = null; const p = b.p, n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = p[2 * i], az = p[2 * i + 1], bx = p[2 * j], bz = p[2 * j + 1], w = Math.hypot(bx - ax, bz - az); if (w < 2.8) continue; const nx = (bz - az) / w, nz = -(bx - ax) / w, s = world.streetInFront((ax + bx) / 2, (az + bz) / 2, nx, nz, 19); if (!s) continue; const v = w - s.d * .35; const e = [.1, .9].map(t => world.streetInFront(ax + (bx - ax) * t, az + (bz - az) * t, nx, nz, 24)?.d ?? s.d); if (!best || v > best.v) best = { e,  v, ax, az, ux: (bx - ax) / w, uz: (bz - az) / w, nx, nz, w, d: s.d }; }
    if (!best) return null; const h = q => hash(b.p[0] + q * 7.1, b.p[1] - q * 3.7), f = best, side = h(1) < .5; f.kind = b.kind; f.y = b.y; f.h = h; f.square = Math.abs(f.e[0] - f.e[1]) < f.w * .28; f.edge = t => Math.min(f.d + 3, lerp(f.e[0], f.e[1], (t / f.w - .1) / .8));
    f.garage = f.square && f.w > 8.6 && f.d > 3.5 && h(2) < ({ ranch: .85, modern: .75, spanish: .4, bungalow: .3, cottage: .3 }[b.kind] || 0) ? (f.w > 10.5 && h(3) < .6 ? 4.9 : 2.7) : 0; if (f.garage) f.gt = side ? f.garage / 2 + .5 : f.w - f.garage / 2 - .5; const lo = f.garage && side ? f.garage + 1.4 : 1.1, hi = f.garage && !side ? f.w - f.garage - 1.4 : f.w - 1.1; f.door = hi > lo ? lerp(lo, hi, .2 + .6 * h(4)) : f.w / 2; f.lo = lo - 1; f.hi = hi + 1;
    f.porch = f.kind === 'lady' || f.kind === 'craftsman' ? .95 : f.kind === 'bungalow' ? .8 : f.kind === 'cottage' ? .55 : .3; f.porch = f.d > 2.6 && f.hi - f.lo > 2.6 && h(5) < f.porch; f.yard = f.d > 4.2 && f.square ? h(6) < .24 ? 'fence' : h(6) < .5 ? 'hedge' : h(6) < .62 ? 'wall' : '' : ''; return b.front = f;
}
const spot = (f, t, o) => [f.ax + f.ux * t + f.nx * o, f.az + f.uz * t + f.nz * o];

/** Driveways and front walks for the ground painter. */
export function driveways(world) {
    const out = [], strip = (f, t, w, a, b, color) => { const q = [[t - w / 2, a], [t + w / 2, a], [t + w / 2, b], [t - w / 2, b]].flatMap(([s, o]) => spot(f, s, o)); out.push({ p: q, draw: 'fill', color, alpha: .82 }); };
    for (const b of world.buildings.list) { const f = plan(world, b); if (!f) continue; if (f.garage) strip(f, f.gt, f.garage + .7, .1, f.edge(f.gt), f.h(7) < .8 ? '#a9a59a' : '#6f6e6c'); if (f.d > 2.4 && f.square) strip(f, f.door, 1.15, .1, f.edge(f.door) - 1.6, '#b5afa2'); } return out;
}

function pole() { const b = new Batch(), W = '#6a5745'; b.cyl(0, -.5, 0, .17, .11, 11.7, W, 7).box(0, 10.3, 0, 2.5, .13, .11, W).box(0, 9.3, 0, 1.9, .12, .1, W); for (const x of [-1.15, -.45, .45, 1.15]) b.cyl(x, 10.43, 0, .05, .04, .16, '#c9cfca', 5); return b.geometry(); }
function transformer() { return new Batch().cyl(.38, 8, 0, .24, .24, .95, '#9aa19f', 9).box(.2, 8.4, 0, .2, .1, .1, '#777').geometry(); }
function pickets() { const b = new Batch(), W = '#ffffff'; for (let i = 0; i < 10; i++) { const x = -.9 + i * .2; b.box(x, .06, 0, .085, .84, .025, W).face([[x - .0425, .9, .0125], [x + .0425, .9, .0125], [x, .98, .0125]], W); } for (const y of [.25, .7]) b.box(0, y, -.03, 2, .07, .035, W); b.box(-1, 0, -.03, .1, 1.02, .1, W); return b.geometry(); }
/** Rounded clump: smooth body with a mottled, leafy surface. */
function shrub() {
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, N = g.attributes.normal, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = hash(Math.round(x * 50) + Math.round(y * 50) * 3, Math.round(z * 50)), k = .86 + .1 * Math.sin(x * 5 + y * 3) * Math.cos(z * 4.6) + n * .12; p.setXYZ(i, x * k, y * k, z * k); const l = Math.hypot(x + (n - .5) * .7, y + .25, z + (n - .5) * .5); N.setXYZ(i, (x + (n - .5) * .7) / l, (y + .25) / l, (z + (n - .5) * .5) / l); c.fill(.34 + n * .5 + y * .16, 3 * i, 3 * i + 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g;
}
/** Two meters of redwood board fence, and of post-and-rail. */
function boards() { const b = new Batch(); for (let i = 0; i < 13; i++) b.box(.08 + i * .154, .05, 0, .142, 1.62 + (i % 3) * .015, .03, ['#ffffff', '#e4dfd8', '#f2ede6'][i % 3]); b.box(0, -.3, 0, .11, 2.05, .11, '#d8d0c4').box(1, 1.68, 0, 2, .05, .12, '#e4dfd8'); return b.geometry(); }
function rails() { const b = new Batch().box(0, -.4, 0, .13, 1.6, .13, '#ffffff'); for (const y of [.35, .7, 1.05]) b.box(1, y, 0, 2, .035, .035, '#cfcac2'); return b.geometry(); }

export class Details {
    constructor(world, M) {
        this.world = world; const group = this.group = new THREE.Group(); group.name = 'house details'; this.last = null; this.O = new THREE.Object3D(); this.C = new THREE.Color(); this.t = 0;
        const mk = (g, m, n) => { const q = new THREE.InstancedMesh(g, m, n); q.setColorAt(0, new THREE.Color('#fff')); q.count = 0; q.castShadow = q.receiveShadow = true; q.frustumCulled = false; q.userData.noCollision = true; group.add(q); return q; };
        this.box = mk(new Batch().box(0, 0, 0, 1, 1, 1, '#ffffff').geometry(), M.matte, 6000); this.fence = mk(pickets(), M.matte, 900); this.bush = mk(shrub(), M.matte, 1100); this.boards = mk(boards(), M.matte, 700); this.rails = mk(rails(), M.matte, 500); this.pole = mk(pole(), M.matte, 260); this.can = mk(transformer(), M.matte, 90);
        this.wire = new THREE.LineSegments(new THREE.BufferGeometry(), plainMaterial(new THREE.LineBasicMaterial({ color: '#2b2e30', transparent: true, opacity: .75 }))); this.wire.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 2 * 8 * 5 * 260), 3)); this.wire.frustumCulled = false; group.add(this.wire); this.lines = this.poles(world.doc.roads);
    }
    /** Poles along one side of older residential streets; downtown, Beach Street and the campus have buried lines. */
    poles(roads) { const D = this.world.districts, out = []; for (const r of roads) { if (!/^(residential|tertiary|secondary|unclassified)$/.test(r.c) || r.b || r.u || r.w < 5 || BURIED.test(r.n || '')) continue; const q = decodeLine(r.p), side = r.i % 2 ? 1 : -1, L = []; let s = 9; for (let i = 0; i + 3 < q.length; i += 2) { const dx = q[i + 2] - q[i], dz = q[i + 3] - q[i + 1], l = Math.hypot(dx, dz) || 1; for (; s < l; s += 37) { const o = side * (r.w / 2 + .85), x = q[i] + dx * s / l - dz / l * o, z = q[i + 1] + dz * s / l + dx / l * o; if (/^(downtown|campus|mobile)$/.test(D?.at(x, z)) || this.world.buildings.at(x, z)) { L.push(null); continue; } L.push([x, z, Math.atan2(dx, dz)]); } s -= l; } if (L.some(Boolean)) out.push(L); } return out; }
    put(mesh, x, y, z, rot, sx, sy, sz, color) { if (mesh.n >= mesh.instanceMatrix.count) return; const O = this.O; O.position.set(x, y, z); O.rotation.set(0, rot, 0); O.scale.set(sx, sy, sz); O.updateMatrix(); mesh.setMatrixAt(mesh.n, O.matrix); mesh.setColorAt(mesh.n++, this.C.set(color)); }
    house(f) {
        const rot = Math.atan2(f.nx, f.nz), F = this.world.field, b = (t, o, y, w, h, d, c) => { const [x, z] = spot(f, t, o); this.put(this.box, x, y, z, rot, w, h, d, c); }, y = f.y, W = '#f4f0e4', door = DOORS[f.h(8) * 8 | 0], up = f.porch ? (f.kind === 'lady' ? .85 : .45) : .15;
        b(f.door, .03, y - .1, 1.36, up + 2.42, .12, W); b(f.door, .08, y + up, 1, 2.12, .1, door); b(f.door, .12, y + up + 1.45, .5, .42, .06, '#3d4a50');
        if (f.garage) { b(f.gt, .03, y - .4, f.garage + .4, 2.85, .12, W); const c = f.h(9) < .7 ? '#ece8dc' : f.h(9) < .85 ? '#8b6b4d' : '#7d8486'; for (let i = 0; i < 4; i++) b(f.gt, .08, y - .3 + i * .62, f.garage, .58, .09, c); if (f.h(10) < .4) for (let i = 0; i < 4; i++) b(f.gt + (i - 1.5) * f.garage / 4, .12, y + 1.68, f.garage / 4 - .3, .32, .06, '#46525a'); }
        if (f.porch) {
            const wide = f.kind === 'cottage' || f.kind === 'ranch' || f.kind === 'spanish' ? 2.6 : Math.min(f.hi - f.lo, f.h(11) < .5 ? 9 : 4.4), t = Math.min(f.hi - wide / 2, Math.max(f.lo + wide / 2, f.door)), o = Math.min(2.1, f.d - .9), n = Math.max(2, Math.round(wide / 2.6) + 1), post = f.kind === 'craftsman' ? '#7a6650' : W; b(t, o / 2, y - .9, wide, up + .9, o, f.kind === 'lady' ? '#8d8f8a' : '#9a8b78'); b(t, o / 2, y + up + 2.45, wide + .5, .14, o + .45, '#6b6a66'); b(t, o - .1, y + up + 2.22, wide, .24, .16, W);
            for (let i = 0; i < n; i++) { const s = t - wide / 2 + .12 + i * (wide - .24) / (n - 1); if (/craftsman|bungalow/.test(f.kind)) { b(s, o - .16, y + up, .44, .95, .44, '#a08a78'); b(s, o - .16, y + up + .95, .24, 1.3, .24, post); } else b(s, o - .12, y + up, .14, 2.24, .14, post); }
            for (const [s0, s1] of [[t - wide / 2, f.door - .75], [f.door + .75, t + wide / 2]]) if (s1 - s0 > .5) { b((s0 + s1) / 2, o - .12, y + up + .82, s1 - s0, .07, .08, W); for (let s = s0 + .15; s < s1; s += .26) b(s, o - .12, y + up, .045, .82, .045, W); } for (let i = 0; i < 4; i++) b(f.door, o + .15 + i * .28, y - .6, 1.4, .6 + up * (1 - (i + 1) / 5), .3, '#a9a397');
        } else b(f.door, .55, y - .4, 1.5, .52, 1, '#a9a397');
        // Edge of the front yard, broken by the walk and the driveway, following the ground.
        if (f.yard) { const o = f.d - 2.15, c = FENCE[f.h(12) * 4 | 0]; for (let t = -.6; t < f.w + .6; t += f.yard === 'hedge' ? .85 : 2) { if (Math.abs(t - f.door) < 1.5 || f.garage && Math.abs(t - f.gt) < f.garage / 2 + 1.2) continue; const [x, z] = spot(f, t, o), g = F.at(x, z); if (f.yard === 'fence') this.put(this.fence, x, g - .03, z, rot, 1, 1, 1, c); else if (f.yard === 'wall') this.put(this.box, x, g - .3, z, rot, 2.02, .95, .24, '#c8bda6'); else this.put(this.bush, x, g + .42, z, t, .66, .62 + .12 * Math.sin(t * 3), .5, f.h(12) < .5 ? '#6f8f4d' : '#5f7c49'); } }
        const flowers = ['#7d9a55', '#89a35c', '#a487b8', '#d1799a', '#87a060', '#e0b04e', '#6e8a52']; for (let i = 0; i < 6; i++) { const t = f.w * (i + .5) / 6; if (Math.abs(t - f.door) < 1.2 || f.garage && Math.abs(t - f.gt) < f.garage / 2 + .5 || f.porch && Math.abs(t - f.door) < 2.4 || f.h(20 + i) < .35 || f.d < 2) continue; const [x, z] = spot(f, t, .8), s = .35 + .4 * f.h(30 + i); this.put(this.bush, x, F.at(x, z) + s * .5, z, i, s, s * .9, s, flowers[f.h(40 + i) * 7 | 0]); }
    }
    refill(eye) {
        const sets = [this.box, this.fence, this.bush, this.pole, this.can, this.boards, this.rails]; for (const m of sets) m.n = 0; const near = []; for (const b of this.world.buildings.list) { const d = Math.hypot(b.p[0] - eye.x, b.p[1] - eye.z); if (d < HOUSE_RANGE) near.push([d, b]); } near.sort((a, b) => a[0] - b[0]); for (const [, b] of near) { const f = plan(this.world, b); if (f) this.house(f); }
        for (const [x, z, r, open] of this.world.fences) if (Math.hypot(x - eye.x, z - eye.z) < (open ? 260 : 150)) this.put(open ? this.rails : this.boards, x, this.world.field.at(x, z), z, r, 1, 1, 1, open ? '#857a6a' : ['#a18467', '#8f7a63', '#b09473'][Math.abs(Math.round(x / 40 + z / 40)) % 3]);
        const P = this.wire.geometry.attributes.position, F = this.world.field; let k = 0; const line = (a, b) => { if (k + 2 > P.count) return; P.setXYZ(k++, ...a); P.setXYZ(k++, ...b); };
        for (const L of this.lines) for (let i = 0; i < L.length; i++) { const p = L[i]; if (!p || Math.hypot(p[0] - eye.x, p[1] - eye.z) > POLE_RANGE) continue; const y = F.at(p[0], p[1]); this.put(this.pole, p[0], y, p[1], p[2], 1, 1, 1, '#ffffff'); if (i % 3 === 1) this.put(this.can, p[0], y, p[1], p[2], 1, 1, 1, '#ffffff'); const q = L[i + 1]; if (!q) continue; const y2 = F.at(q[0], q[1]); for (const [o, h, sag] of [[-1.15, 10.55, .6], [-.45, 10.55, .6], [1.15, 10.55, .6], [.8, 9.4, .7], [.12, 7.4, .9]]) { const at = t => { const c = lerp(o * Math.cos(p[2]), o * Math.cos(q[2]), t), s = lerp(-o * Math.sin(p[2]), -o * Math.sin(q[2]), t); return [lerp(p[0], q[0], t) + c, lerp(y, y2, t) + h - 4 * sag * t * (1 - t), lerp(p[1], q[1], t) + s]; }; for (let j = 0; j < 6; j++) line(at(j / 6), at((j + 1) / 6)); } }
        P.needsUpdate = true; this.wire.geometry.setDrawRange(0, k); for (const m of sets) { m.count = m.n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } this.last = { x: eye.x, z: eye.z };
    }
    update(eye) { const high = eye.y - this.world.field.at(eye.x, eye.z) > 220; this.group.visible = !high; if (high || this.last && Math.hypot(eye.x - this.last.x, eye.z - this.last.z) < STEP) return; this.refill(eye); }
}
