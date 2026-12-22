/**
 * Mapped fences as see-through railings: iron pickets by default, wire mesh where the map says chain link.
 * Each kind is one ribbon per city block of 400 m with a cut-out texture, so 75 km of fence cost a few draw calls.
 */
import * as THREE from 'three';
import { decodeLine } from '../../city/data.js';
import { plainMaterial } from '../../city/depth.js';

const TILE = 400;
/** Take the fences out of the map document before the engine builds them as solid walls. */
export function takeFences(doc) { const out = doc.lines.filter(l => l.k === 'fence' && !l.u); doc.lines = doc.lines.filter(l => l.k !== 'fence' || l.u); return out; }

function texture(draw) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); draw(g);
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const pickets = g => { g.fillStyle = '#fff'; g.fillRect(0, 12, 128, 7); g.fillRect(0, 108, 128, 7); for (let i = 0; i < 8; i++) g.fillRect(i * 16 + 6, 2, 4, 126); g.fillRect(0, 0, 9, 128); };
const mesh = g => { g.strokeStyle = '#fff'; g.lineWidth = 2; for (let i = -8; i < 16; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 128, 128); g.moveTo(i * 16 + 128, 0); g.lineTo(i * 16, 128); g.stroke(); } g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 5); g.fillRect(0, 0, 5, 128); };

export function buildFences(world, lines) {
    const group = new THREE.Group(), tiles = new Map(), kinds = {
        iron: { height: 1.15, length: 1.2, color: '#2b3230', draw: pickets }, wire: { height: 1.8, length: 2.2, color: '#8b918f', draw: mesh }
    };
    for (const l of lines) {
        const p = decodeLine(l.p), kind = /chain|wire|mesh/.test(l.ft || '') ? 'wire' : 'iron', K = kinds[kind], h = Math.min(3, parseFloat(l.h) || K.height); let run = 0;
        for (let i = 0; i + 3 < p.length; i += 2) {
            const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.ceil(L / 5)); if (L < .05) continue;
            for (let k = 0; k < n; k++) {
                const at = s => [p[i] + (p[i + 2] - p[i]) * s, p[i + 1] + (p[i + 3] - p[i + 1]) * s], [x0, z0] = at(k / n), [x1, z1] = at((k + 1) / n), y0 = world.field.at(x0, z0), y1 = world.field.at(x1, z1), u0 = run / K.length, u1 = (run += L / n) / K.length;
                const key = kind + Math.floor(x0 / TILE) + ',' + Math.floor(z0 / TILE); let t = tiles.get(key); if (!t) tiles.set(key, t = { kind, p: [], n: [], uv: [], i: [] });
                const b = t.p.length / 3, nx = (z1 - z0) / (L / n), nz = -(x1 - x0) / (L / n);
                t.p.push(x0, y0 - .05, z0, x1, y1 - .05, z1, x1, y1 + h, z1, x0, y0 + h, z0); for (let q = 0; q < 4; q++) t.n.push(nx, 0, nz); t.uv.push(u0, 0, u1, 0, u1, 1, u0, 1); t.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
                world.solids.segment(x0, z0, x1, z1, Math.min(y0, y1) - 1, Math.max(y0, y1) + h);
            }
        }
    }
    for (const K of Object.values(kinds)) K.material = plainMaterial(new THREE.MeshStandardMaterial({ map: texture(K.draw), color: K.color, alphaTest: .3, side: THREE.DoubleSide, roughness: .7, envMapIntensity: .6 }));
    for (const t of tiles.values()) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t.uv, 2)); g.setIndex(t.i); g.computeBoundingSphere();
        const m = new THREE.Mesh(g, kinds[t.kind].material); m.receiveShadow = true; group.add(m);
    }
    const eyeRange = 420; return { group, update(eye) { for (const m of group.children) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - eye.x, s.center.z - eye.z) < eyeRange + s.radius; } } };
}
