/** Names of real shops, restaurants and offices from the map, lettered on the street wall of the building they are in. */
import * as THREE from 'three';
import { hash, rng, SpatialIndex, pointInRing } from './data.js';
import { plainMaterial } from './depth.js';

const TRADE = /^(shop|office|craft)$/, OPEN = /^(restaurant|cafe|fast_food|bar|pub|bank|pharmacy|ice_cream|theatre|cinema|clinic|dentist|post_office|nightclub|library|hotel|hostel|gallery|museum|music_venue|arts_centre|food_court|biergarten)$/, HIDDEN = /^(atm|vacant|vending_machine)$/;
export const isShop = p => !!p.n && p.n.length < 46 && (TRADE.test(p.k) || OPEN.test(p.v || '')) && !HIDDEN.test(p.v || '');
const LOOKS = [['#1d2a26', '#f1e6c8'], ['#f4f0e6', '#23282b'], ['#6e1f22', '#f7ecd6'], ['#20344f', '#f3efe2'], ['#2b2b2d', '#ffffff'], ['#e7dcc3', '#5a2d1f'], ['#355241', '#f4ead0'], ['#c9a24b', '#231c12'], ['#f7f7f4', '#a3302b'], ['#3a2b22', '#ecd9ae']];
const FONTS = ['600 44px Georgia, serif', '700 42px "Helvetica Neue", Arial, sans-serif', '500 44px "Avenir Next", Futura, sans-serif', '700 40px "Trebuchet MS", sans-serif', 'italic 600 44px Georgia, serif', '600 42px "Gill Sans", Optima, sans-serif'];
const COLS = 2, ROWS = 32, W = 512, H = 64, SLOTS = COLS * ROWS;

export class Signs {
    constructor(world, points) {
        this.world = world; this.group = new THREE.Group(); this.group.name = 'signs'; this.idx = new SpatialIndex(64); this.at = new THREE.Vector3(1e9, 0, 0); this.range = world.lowQuality ? 60 : 105; this.count = 0;
        const used = new Map();                                      // wall → occupied intervals, so neighbors do not overlap
        for (const p of points) if (isShop(p)) { const s = this.place(p, used); if (s) { this.idx.add(s, s.x, s.z, s.x, s.z); this.count++; } }
        const c = this.canvas = document.createElement('canvas'); c.width = COLS * W; c.height = ROWS * H; this.g = c.getContext('2d'); this.g.textAlign = 'center'; this.g.textBaseline = 'middle'; this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
        this.slots = Array.from({ length: SLOTS }, (_, i) => ({ i, s: null, t: 0 }));
        const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0, .5); this.slot = new THREE.InstancedBufferAttribute(new Float32Array(SLOTS * 4), 4); geo.setAttribute('iSlot', this.slot);
        const m = this.mat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: .75, envMapIntensity: .5 }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iSlot;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=abs(normal.z)>.5?iSlot.xy+uv*iSlot.zw:iSlot.xy+vec2(.004,.004);'); }; m.customProgramCacheKey = () => 'city-sign'; plainMaterial(m);
        this.mesh = new THREE.InstancedMesh(geo, m, SLOTS); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.userData.noCollision = true; this.group.add(this.mesh);
    }
    /** Choose the wall: close to the mapped point, long enough, and facing a street. */
    place(p, used) {
        const w = this.world, x = p.x / 10, z = p.z / 10; let best = null, bs = 1e9;
        for (const b of w.buildings.index.query(x - 14, z - 14, x + 14, z + 14)) {
            if (b.gone || b.m || b.k === 'roof' || b.k === 'carport') continue; const q = b.p, n = q.length / 2, within = pointInRing(q, x, z);
            for (let i = 0; i < n; i++) {
                const j = (i + 1) % n, ax = q[2 * i], az = q[2 * i + 1], dx = q[2 * j] - ax, dz = q[2 * j + 1] - az, L = Math.hypot(dx, dz); if (L < 2.6) continue; const ux = dx / L, uz = dz / L, nx = uz, nz = -ux, s = Math.max(1.3, Math.min(L - 1.3, (x - ax) * ux + (z - az) * uz)), px = ax + ux * s, pz = az + uz * s, d = Math.hypot(px - x, pz - z);
                if (!within && d > 7 || d > 40) continue; const street = w.streetInFront(px, pz, nx, nz); const score = d + (street ? street.d * .5 - (street.main ? 4 : 0) : 60); if (score < bs) { bs = score; best = { b, i, L, ux, uz, nx, nz, ax, az, s, street }; }
            }
        }
        if (!best || !best.street) return null; const key = best.b.i + '/' + best.i, taken = used.get(key) || []; used.set(key, taken); const r = rng(hash(p.n + p.x)), wide = Math.min(best.L - .5, 5.2, Math.max(1.7, p.n.length * .21 + .7)); let s = best.s, ok = false;
        for (let k = 0; k < 9 && !ok; k++) { const c = Math.max(wide / 2 + .15, Math.min(best.L - wide / 2 - .15, best.s + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (wide * .6 + .4))); if (taken.every(([a, b]) => c + wide / 2 < a || c - wide / 2 > b)) { s = c; ok = true; } } if (!ok) return null; taken.push([s - wide / 2 - .15, s + wide / 2 + .15]);
        const px = best.ax + best.ux * s, pz = best.az + best.uz * s, ground = w.field.at(px + best.nx * 1.5, pz + best.nz * 1.5), top = best.b.eave ?? best.b.t, y = Math.min(ground + 3.42, top - .5); if (y < ground + 2) return null;
        return { n: p.n, x: px, z: pz, y, w: wide, a: Math.atan2(best.nx, best.nz), look: LOOKS[r() * LOOKS.length | 0], font: FONTS[r() * FONTS.length | 0] };
    }
    draw(slot, s) {
        const g = this.g, x = slot.i % COLS * W, y = Math.floor(slot.i / COLS) * H, [bg, fg] = s.look; g.fillStyle = bg; g.fillRect(x, y, W, H); g.strokeStyle = fg; g.globalAlpha = .45; g.lineWidth = 2; g.strokeRect(x + 5, y + 5, W - 10, H - 10); g.globalAlpha = 1; g.fillStyle = fg; g.font = s.font;
        const m = g.measureText(s.n).width, squeeze = s.w / .62 * H / W; /* undo the panel's stretch */ const k = Math.min(1 / squeeze, (W - 34) / m); g.save(); g.translate(x + W / 2, y + H / 2 + 2); g.scale(k, Math.min(1, k * squeeze)); g.fillText(s.n, 0, 0); g.restore();
    }
    update(cam) {
        if (!this.count || Math.hypot(cam.x - this.at.x, cam.z - this.at.z) < 10) return; this.at.set(cam.x, 0, cam.z); const R = this.range, near = []; for (const s of this.idx.query(cam.x - R, cam.z - R, cam.x + R, cam.z + R)) { const d = Math.hypot(s.x - cam.x, s.z - cam.z); if (d < R) near.push([d, s]); } near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, SLOTS);
        const keep = new Set(near.map(q => q[1])); let drawn = false; const free = this.slots.filter(q => !keep.has(q.s)), have = new Set(this.slots.map(q => q.s)); for (const [, s] of near) if (!have.has(s)) { const q = free.pop(); q.s = s; this.draw(q, s); drawn = true; } if (drawn) this.tex.needsUpdate = true;
        const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(); let n = 0; for (const q of this.slots) if (keep.has(q.s)) { const s = q.s; M.compose(P.set(s.x, s.y, s.z), Q.setFromAxisAngle(Y, s.a), S.set(s.w, .62, .1)); this.mesh.setMatrixAt(n, M); this.slot.setXYZW(n, (q.i % COLS) / COLS, 1 - (Math.floor(q.i / COLS) + 1) / ROWS, 1 / COLS, 1 / ROWS); n++; } this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = this.slot.needsUpdate = true;
    }
    dispose() { this.mesh.geometry.dispose(); this.mesh.dispose(); this.mat.dispose(); this.tex.dispose(); }
}
