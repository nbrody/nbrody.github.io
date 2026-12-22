import * as THREE from 'three';
/** Concatenate geometries that share attribute names (offline stand-in for BufferGeometryUtils.mergeGeometries). */
export function mergeGeometries(list) {
    const names = Object.keys(list[0].attributes).filter(n => list.every(g => g.attributes[n])), out = new THREE.BufferGeometry(); let nv = 0, ni = 0;
    for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    for (const n of names) { const s = list[0].attributes[n].itemSize, a = new Float32Array(nv * s); let o = 0; for (const g of list) { const b = g.attributes[n]; if (b.isInterleavedBufferAttribute || b.normalized) for (let i = 0; i < b.count; i++) for (let k = 0; k < s; k++) a[o + i * s + k] = b.getComponent(i, k); else a.set(b.array.subarray(0, b.count * s), o); o += b.count * s; } out.setAttribute(n, new THREE.BufferAttribute(a, s)); }
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, k = 0; for (const g of list) { const c = g.attributes.position.count; if (g.index) for (let i = 0; i < g.index.count; i++) idx[k++] = g.index.array[i] + v; else for (let i = 0; i < c; i++) idx[k++] = i + v; v += c; } out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}
/** Paint a geometry one flat color through its vertex colors. */
export function tinted(g, color) { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
