/** Clay-tile copings along the parapets of flat-roofed Spanish buildings, near which the city would look bare. */
import * as THREE from 'three';
import { ROOFS } from '../../city/buildings.js';

const CELL = 192, RANGE = 700;

/** Miter-offset copy of a closed ring; positive d moves outward for the engine's ring orientation. */
export function offsetRing(p, d) {
    const n = p.length / 2, q = new Float32Array(p.length);
    for (let i = 0; i < n; i++) {
        const a = (i + n - 1) % n, b = (i + 1) % n, x1 = p[2 * i] - p[2 * a], z1 = p[2 * i + 1] - p[2 * a + 1], x2 = p[2 * b] - p[2 * i], z2 = p[2 * b + 1] - p[2 * i + 1], l1 = Math.hypot(x1, z1) || 1, l2 = Math.hypot(x2, z2) || 1;
        const nx = z1 / l1 + z2 / l2, nz = -(x1 / l1 + x2 / l2), l = Math.max(.6, (nx * nx + nz * nz) / 2); q[2 * i] = p[2 * i] + nx / l * d; q[2 * i + 1] = p[2 * i + 1] + nz / l * d;
    }
    return q;
}

export function tileCopings(world, wanted = L => L.coping) {
    const B = world.buildings, cells = new Map(), col = new THREE.Color(), cover = -ROOFS.tile - 1;
    for (const b of B.list) {
        if (b.gone || b.hasParts || b.m || b.a < 60 || b.p.length > 90) continue; const L = B.look(b), color = L.roof === 'flat' && wanted(L, b); if (!color) continue;
        const k = `${Math.floor(b.p[0] / CELL)},${Math.floor(b.p[1] / CELL)}`; let c = cells.get(k); if (!c) cells.set(k, c = { p: [], n: [], c: [], a: [], b: [], i: [], x: 0, z: 0, m: 0 });
        const o = offsetRing(b.p, .34), q = offsetRing(b.p, -.5), y = b.t + (b.a > 70 ? (L.parapet ?? .7) : 0), n = b.p.length / 2; col.set(color); c.x += b.p[0]; c.z += b.p[1]; c.m++;
        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n, ax = b.p[2 * i], az = b.p[2 * i + 1], bx = b.p[2 * j], bz = b.p[2 * j + 1], w = Math.hypot(bx - ax, bz - az); if (w < .3) continue; const nx = (bz - az) / w, nz = -(bx - ax) / w;
            const v = c.p.length / 3, quad = [[o[2 * i], y - .12, o[2 * i + 1], 0, 0], [o[2 * j], y - .12, o[2 * j + 1], w, 0], [q[2 * j], y + .3, q[2 * j + 1], w, .95], [q[2 * i], y + .3, q[2 * i + 1], 0, .95], [o[2 * i], y - .24, o[2 * i + 1], 0, 0], [o[2 * j], y - .24, o[2 * j + 1], w, 0]];
            quad.forEach(([x, h, z, s, t], m) => { const f = m > 3 ? .55 : 1; c.p.push(x, h, z); c.n.push(nx * .43, .9, nz * .43); c.c.push(col.r * f, col.g * f, col.b * f); c.a.push(s, t, 1, 1); c.b.push(cover, L.seed, 3, 0); });
            c.i.push(v, v + 1, v + 2, v, v + 2, v + 3, v + 4, v + 5, v + 1, v + 4, v + 1, v);
        }
    }
    const g = new THREE.Group(); g.name = 'tile copings'; const F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    for (const c of cells.values()) {
        const m = new THREE.BufferGeometry(); m.setAttribute('position', F(c.p, 3)); m.setAttribute('normal', F(c.n, 3)); m.setAttribute('color', F(c.c, 3)); m.setAttribute('aA', F(c.a, 4)); m.setAttribute('aB', F(c.b, 4)); m.setIndex(c.i); m.computeBoundingSphere();
        const k = new THREE.Mesh(m, B.material); k.castShadow = k.receiveShadow = true; k.userData = { noCollision: true, x: c.x / c.m, z: c.z / c.m }; k.matrixAutoUpdate = false; g.add(k);
    }
    world.landmarks.add(g); let t = 0;
    world.updaters.push((dt, time, eye) => { if (t++ % 20) return; for (const m of g.children) m.visible = Math.hypot(m.userData.x - eye.x, m.userData.z - eye.z) < RANGE; });
    return g;
}
