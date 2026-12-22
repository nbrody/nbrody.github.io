/** A few people walking the sidewalks and paths near the player. Low-detail figures; the stride is animated in the vertex shader. */
import * as THREE from 'three';
import { decodeLine, rng, SpatialIndex } from './data.js';
import { mergeGeometries } from './merge.js';
import { plainMaterial } from './depth.js';

const WALK = /^(footway|pedestrian|path|steps|living_street|residential|tertiary|secondary|primary|unclassified)$/, CLOTHES = ['#2f3e55', '#7d2f33', '#d9d4c7', '#3d4a3c', '#1f2124', '#8a6f4e', '#5a7a95', '#b9853f', '#73506b', '#e6e3dc', '#50606b', '#a24b3a'], LEGS = ['#22262c', '#3a4659', '#6b6353', '#1b1b1d', '#8b8576', '#2d3b52'], SKIN = ['#f0cdb0', '#d9a985', '#b67f58', '#8a5a3c', '#5c3a28', '#e8bd9a'], HAIR = ['#1a1412', '#3b2417', '#6b4526', '#a98350', '#57524d', '#0f0e0e'];
/** part: 0 shirt, 1 trousers, 2 skin, 3 hair, 4 shoes. swing: which way the limb moves (legs ±1, arms ∓.7). */
function figure() {
    const g = [], add = (q, part, swing, pivot) => { q.deleteAttribute('uv'); const n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([part, swing, pivot], 3 * i); q.setAttribute('aPart', new THREE.BufferAttribute(a, 3)); g.push(q); };
    const tube = (r0, r1, h, x, y, z, part, s = 0, p = 0, sx = 1) => { const q = new THREE.CylinderGeometry(r1, r0, h, 9, 2); q.scale(sx, 1, 1); q.translate(x, y + h / 2, z); add(q, part, s, p); }, ball = (r, x, y, z, part, sy = 1, s = 0, p = 0) => { const q = new THREE.SphereGeometry(r, 10, 8); q.scale(1, sy, 1); q.translate(x, y, z); add(q, part, s, p); };
    for (const s of [-1, 1]) { tube(.062, .088, .82, s * .095, .07, 0, 1, s, .9); const f = new THREE.BoxGeometry(.095, .075, .25); f.translate(s * .095, .04, -.045); add(f, 4, s, .9); tube(.036, .05, .53, s * .235, .86, 0, 0, -s * .75, 1.4); ball(.045, s * .235, .84, 0, 2, 1.1, -s * .75, 1.4); }
    tube(.15, .165, .2, 0, .84, 0, 1, 0, 0, 1.05); tube(.145, .19, .4, 0, 1, 0, 0, 0, 0, 1.12); tube(.19, .07, .08, 0, 1.4, 0, 0, 0, 0, 1.12); tube(.05, .05, .1, 0, 1.45, 0, 2); ball(.105, 0, 1.64, 0, 2, 1.18); ball(.113, 0, 1.68, .018, 3, 1.02); return mergeGeometries(g.map(q => { q.computeVertexNormals(); return q; }));
}
export class People {
    constructor(world, roads) {
        this.world = world; this.group = new THREE.Group(); this.group.name = 'people'; this.max = world.config.streets?.people ?? 44; if (world.lowQuality) this.max >>= 1; this.idx = new SpatialIndex(48); this.list = []; this.g = rng(77);
        for (const r of roads) if (WALK.test(r.c) && !r.u) { const q = { r, q: decodeLine(r.p), foot: /footway|pedestrian|path|steps/.test(r.c), len: 0 }; for (let i = 0; i + 3 < q.q.length; i += 2) q.len += Math.hypot(q.q[i + 2] - q.q[i], q.q[i + 3] - q.q[i + 1]); if (q.len > 28) this.idx.addLine(q, q.q, 1); }
        const N = this.max, geo = figure(), A = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, a); return a; }; this.a = { s: A('iShirt', 3), l: A('iLegs', 3), k: A('iSkin', 3), h: A('iHair', 3), g: A('iGait', 2) };
        const m = this.mat = new THREE.MeshStandardMaterial({ roughness: .9, envMapIntensity: .5 }); m.onBeforeCompile = s => {
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPart,iShirt,iLegs,iSkin,iHair;attribute vec2 iGait;varying vec3 vCol;')
                .replace('#include <begin_vertex>', `#include <begin_vertex>\n{float a=aPart.y*sin(iGait.x)*iGait.y; float d=max(0.,aPart.z-position.y); float knee=aPart.x>.5&&abs(aPart.y)>.9?max(0.,-aPart.y*cos(iGait.x))*smoothstep(.42,.9,d)*.16*iGait.y:0.; if(aPart.y!=0.){transformed.z-=sin(a)*d-knee; transformed.y+=d*(1.-cos(a))+knee*.45;} transformed.y+=abs(cos(iGait.x))*.022*iGait.y; float p=aPart.x; vCol=p<.5?iShirt:p<1.5?iLegs:p<2.5?iSkin:p<3.5?iHair:vec3(.04);}`);
            s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=vCol;');
        }; m.customProgramCacheKey = () => 'city-person'; plainMaterial(m); this.mesh = new THREE.InstancedMesh(geo, m, Math.max(1, N)); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.userData.noCollision = true; this.group.add(this.mesh);
    }
    spawn(cam, near) {
        const g = this.g; for (let t = 0; t < 10; t++) {
            const a = g() * 6.283, d = (near ? 9 : 55) + g() * 75, x = cam.x + Math.cos(a) * d, z = cam.z + Math.sin(a) * d, c = [...this.idx.query(x - 6, z - 6, x + 6, z + 6)]; if (!c.length) continue; const w = c.find(q => q.foot) || c[g() * c.length | 0], shop = this.world.signs?.idx.query(x - 40, z - 40, x + 40, z + 40).size || 0; if (g() > .3 + shop * .05 || this.list.reduce((n, p) => n + (p.w === w), 0) >= Math.max(1, w.len / 22) || this.list.some(p => Math.hypot(p.x - x, p.z - z) < 3)) continue; const q = w.q; let i = (g() * (q.length / 2 - 1) | 0) * 2; const L = Math.hypot(q[i + 2] - q[i], q[i + 3] - q[i + 1]), P = [g() * L];
            const off = w.foot ? (g() - .5) * Math.min(3, w.r.w * .55) : (g() < .5 ? -1 : 1) * (w.r.w / 2 + .75 + g() * .7), h = .92 + g() * .14, C = k => new THREE.Color(k[g() * k.length | 0]); return { w, i, s: P[0], dir: g() < .5 ? -1 : 1, off, v: 1.05 + g() * .5, h, ph: g() * 6, shirt: C(CLOTHES), legs: C(LEGS), skin: C(SKIN), hair: C(HAIR), x, z, a: null };
        } return null;
    }
    update(cam, dt) {
        if (!this.max) return; const f = this.world.field, high = cam.y - f.at(cam.x, cam.z) > 90; dt = Math.min(dt, .06); this.list = high ? [] : this.list.filter(p => p.alive !== false && Math.hypot(p.x - cam.x, p.z - cam.z) < 140); const first = !this.list.length; if (!high) for (let k = first ? this.max * 2 : 1; k-- && this.list.length < this.max;) { const p = this.spawn(cam, first); if (p) this.list.push(p); }
        const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(); let n = 0;
        for (const p of this.list) {
            const q = p.w.q; let dx = q[p.i + 2] - q[p.i], dz = q[p.i + 3] - q[p.i + 1], L = Math.hypot(dx, dz) || .01; const ahead = (cam.x - p.x) * Math.sin(p.a ?? 0) * -1 + (cam.z - p.z) * -Math.cos(p.a ?? 0), close = Math.hypot(cam.x - p.x, cam.z - p.z), wait = close < 1.6 && ahead > 0; if (!wait) p.s += p.v * dt * p.dir; p.go = (p.go ?? 1) + ((wait ? 0 : 1) - (p.go ?? 1)) * Math.min(1, dt * 6);
            while (p.s > L || p.s < 0) { if (p.s > L) { if (p.i + 5 < q.length) { p.s -= L; p.i += 2; } else { p.dir = -1; p.s = L; } } else if (p.i > 0) { p.i -= 2; const l = Math.hypot(q[p.i + 2] - q[p.i], q[p.i + 3] - q[p.i + 1]); p.s += l; } else { p.dir = 1; p.s = 0; } dx = q[p.i + 2] - q[p.i]; dz = q[p.i + 3] - q[p.i + 1]; L = Math.hypot(dx, dz) || .01; if (p.s >= 0 && p.s <= L) break; }
            const X = q[p.i] + dx / L * p.s - dz / L * p.off, Z = q[p.i + 1] + dz / L * p.s + dx / L * p.off, far = p.a === null || Math.hypot(X - p.x, Z - p.z) > 5, k = Math.min(1, dt * 5); p.x = far ? X : p.x + (X - p.x) * k; p.z = far ? Z : p.z + (Z - p.z) * k; const want = Math.atan2(-dx * p.dir, -dz * p.dir); if (p.a === null) p.a = want; let e = want - p.a; e = Math.atan2(Math.sin(e), Math.cos(e)); p.a += e * k;
            p.ph += dt * p.v * 4.1 * p.go; let y = f.at(p.x, p.z); if (p.w.r.b) y = Math.max(y, this.world.decks.at(p.x, p.z, 1e9)); if ((this.world.buildings.surface(p.x, p.z, y + 60) || -1e9) > y + 1) { p.alive = false; continue; }
            M.compose(P.set(p.x, y, p.z), Q.setFromAxisAngle(Y, p.a), S.setScalar(p.h)); this.mesh.setMatrixAt(n, M); this.a.s.setXYZ(n, p.shirt.r, p.shirt.g, p.shirt.b); this.a.l.setXYZ(n, p.legs.r, p.legs.g, p.legs.b); this.a.k.setXYZ(n, p.skin.r, p.skin.g, p.skin.b); this.a.h.setXYZ(n, p.hair.r, p.hair.g, p.hair.b); this.a.g.setXY(n, p.ph, .52 * p.go); n++;
        }
        this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; for (const a of Object.values(this.a)) a.needsUpdate = true;
    }
    dispose() { this.mesh.geometry.dispose(); this.mesh.dispose(); this.mat.dispose(); }
}
