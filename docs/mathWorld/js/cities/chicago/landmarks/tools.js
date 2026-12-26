/** Small helpers shared by the Chicago landmark models. */
import { Batch, Facades, Signs, materials } from '../../santaCruz/kit.js';
export { Batch, Signs };

/** A landmark at its surveyed place: center, heading, plan scale and the mapped buildings it replaces come from sites.js. */
export const placed = (site, name, description, build, more = {}) => ({ name, at: site.at, heading: site.heading, replaces: site.replaces, ...(description && { description }), ...more, build: kit => { if (site.scale) kit.group.scale.set(site.scale[0], 1, site.scale[1]); return build(kit); } });

export const box = (x, z, w, d) => [x - w / 2, z - d / 2, x + w / 2, z - d / 2, x + w / 2, z + d / 2, x - w / 2, z + d / 2];
export const ngon = (x, z, r, n, turn = 0, rz = r) => Array.from({ length: n }, (_, i) => turn + i / n * Math.PI * 2).flatMap(a => [x + Math.cos(a) * r, z + Math.sin(a) * rz]);
/** Rectangle with clipped corners. */
export const cut = (x, z, w, d, c) => { const a = w / 2, b = d / 2; return [[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c]].flatMap(([p, q]) => [x + p, z + q]); };

/** One set of growing meshes per landmark: f = windowed walls, b = stone, m = metal, g = glass, l = lamps. */
export function model(kit) {
    const { world, group, solids, origin } = kit, mats = world.scMaterials ||= materials(), f = new Facades(world), set = { matte: new Batch(), metal: new Batch(), gloss: new Batch(), glass: new Batch(), lamp: new Batch() }, signs = new Signs(512);
    return {
        f, b: set.matte, m: set.metal, s: set.gloss, g: set.glass, l: set.lamp, signs, mats,
        /** Solid windowed prism that also blocks walkers when it stands on the ground. */
        tier(ring, y0, y1, o = {}) { f.ring(ring, y0, y1, { roofColor: '#8b8881', ...o }); if (y0 < 4 && !o.open) this.block(ring, y0 - 3, y1); return this; },
        /** Same number of bays above and below, on slanted walls. */
        taper(A, B, y0, y1, { style = 'mies', color = '#333', bay, seed = .4 } = {}) {
            const S = f.m.userData.styles[style], st = f.m.userData.index.get(style), n = A.length / 2, c = hex(color); let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += A[2 * i] * A[2 * j + 1] - A[2 * j] * A[2 * i + 1]; }
            for (let k = 0; k < n; k++) {
                const i = area < 0 ? (k + 1) % n : k, j = area < 0 ? k : (k + 1) % n, w = Math.hypot(A[2 * j] - A[2 * i], A[2 * j + 1] - A[2 * i + 1]), nx = (A[2 * j + 1] - A[2 * i + 1]) / w, nz = -(A[2 * j] - A[2 * i]) / w, q = Math.max(1, Math.round(w / (bay || S.bay))), h = y1 - y0, v = f.p.length / 3;
                for (const [R, p, y, u] of [[A, i, y0, 0], [A, j, y0, q], [B, j, y1, q], [B, i, y1, 0]]) f.v(R[2 * p], y, R[2 * p + 1], nx, 0, nz, c, [u, y - y0, w / q, h], [st, seed, S.floor, -1]);
                f.i.push(v, v + 2, v + 1, v, v + 3, v + 2);
            }
            return this;
        },
        block(ring, y0, y1, top = false) { const p = new Float32Array(ring.length), a = -group.rotation.y, c = Math.cos(a), s = Math.sin(a); const { x: kx, z: kz } = group.scale; for (let i = 0; i < ring.length; i += 2) { const u = ring[i] * kx, v = ring[i + 1] * kz; p[i] = origin.x + u * c - v * s; p[i + 1] = origin.z + u * s + v * c; } solids.ring(p, origin.y + y0, origin.y + y1, top); return this; },
        done() { if (f.i.length) group.add(f.mesh()); for (const [k, q] of Object.entries(set)) if (!q.empty) group.add(q.mesh(mats[k], { shadow: k !== 'lamp' })); signs.meshes(group); return group; }
    };
}
const hex = c => { const v = parseInt(c.slice(1).length === 3 ? [...c.slice(1)].map(q => q + q).join('') : c.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255].map(q => { const s = q / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }); };

/** A row of classical columns with bases and capitals from (ax,az) to (bx,bz). */
export function colonnade(b, ax, az, bx, bz, y, h, r, n, color) {
    for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : .5, x = ax + (bx - ax) * t, z = az + (bz - az) * t; b.box(x, y, z, r * 2.7, r * .6, r * 2.7, color); b.cyl(x, y + r * .6, z, r, r * .86, h - r * 1.6, color, 14, false); b.box(x, y + h - r, z, r * 2.7, r, r * 2.7, color); }
}
/** Broad steps rising toward −z from the front edge at z. */
export function steps(b, x, z, w, n, rise, run, color) { for (let i = 0; i < n; i++) b.box(x, -.6, z - i * run - (n - i) * run / 2, w, .6 + (i + 1) * rise, (n - i) * run, color); }
