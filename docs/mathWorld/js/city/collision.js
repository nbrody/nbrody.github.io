/** Static collision for a whole city without raycasting: wall segments in a grid, with vertical extents. */
import { SpatialIndex } from './data.js';

export class Solids {
    constructor() { this.idx = new SpatialIndex(8); this.tops = new SpatialIndex(16); }
    segment(ax, az, bx, bz, y0, y1) { const s = { ax, az, bx, bz, y0, y1 }; this.idx.add(s, Math.min(ax, bx) - .5, Math.min(az, bz) - .5, Math.max(ax, bx) + .5, Math.max(az, bz) + .5); return s; }
    /** Closed footprint [x,z,...]; its top is walkable when `top` is true. */
    ring(p, y0, y1, top = false) { for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) this.segment(p[j], p[j + 1], p[i], p[i + 1], y0, y1); if (top) this.tops.addLine({ p, y: y1 }, p); }
    /** Rotated box; angle about +y as in three.js rotation.y. */
    box(x, z, w, d, angle, y0, y1, top = true) { const c = Math.cos(angle), s = Math.sin(angle); this.ring(new Float32Array([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].flatMap(([a, b]) => [x + a * c + b * s, z - a * s + b * c])), y0, y1, top); }
    cylinder(x, z, r, y0, y1, top = false) { const n = 10; this.ring(Float32Array.from({ length: 2 * n }, (_, i) => i % 2 ? z + r * Math.sin((i >> 1) / n * 6.2832) : x + r * Math.cos((i >> 1) / n * 6.2832)), y0, y1, top); }
    /** Push a circle out of every wall it overlaps; returns the corrected position. */
    push(x, z, r, feet, head, ox, oz) {
        for (let pass = 0; pass < 3; pass++) {
            let moved = false;
            for (const s of this.idx.cellAt(x, z)) {
                if (feet >= s.y1 || head <= s.y0) continue; const dx = s.bx - s.ax, dz = s.bz - s.az, L = dx * dx + dz * dz || 1e-6, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / L)), px = x - s.ax - dx * t, pz = z - s.az - dz * t, d = Math.hypot(px, pz); if (d >= r) continue;
                // Push towards the side the player came from, so thin walls cannot be crossed.
                const side = Math.sign((ox - s.ax) * dz - (oz - s.az) * dx) || 1, now = Math.sign((x - s.ax) * dz - (z - s.az) * dx) || 1, l = Math.sqrt(L); if (t > 0 && t < 1) { const nx = dz / l * side, nz = -dx / l * side, q = now === side ? r - d : r + d; x += nx * q; z += nz * q; } else { const k = (r - d) / (d || 1); x += (px || .01) * k; z += (pz || .01) * k; } moved = true;
            }
            if (!moved) break;
        }
        return [x, z];
    }
}
