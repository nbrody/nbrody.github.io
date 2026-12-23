/** Finds which walls of a building face a street, and how deep the front yard is. */
import { decodeLine, pointInRing, SpatialIndex } from '../../city/data.js';

const STREET = /^(primary|secondary|tertiary|residential|unclassified|living_street|pedestrian)$/, REACH = 24;

export class Fronts {
    constructor(world, doc) {
        this.world = world; this.streets = new SpatialIndex(32); this.shops = new SpatialIndex(24);
        for (const r of doc.roads) {
            if (!STREET.test(r.c) || r.u || r.b) continue;
            const q = decodeLine(r.p);
            for (let i = 0; i + 3 < q.length; i += 2) this.streets.addLine({ ax: q[i], az: q[i + 1], bx: q[i + 2], bz: q[i + 3], road: r }, q.subarray(i, i + 4));
        }
        const trade = /^(cafe|restaurant|bar|pub|fast_food|bank|pharmacy|ice_cream|nightclub|cinema|theatre)$/;
        for (const p of doc.points) if (p.k === 'shop' || p.k === 'amenity' && trade.test(p.v)) { const x = p.x / 10, z = p.z / 10; this.shops.add({ x, z }, x, z, x, z); }
    }
    /** Distance from (x,z) along (nx,nz) to the nearest roughly parallel street, or null. */
    street(x, z, nx, nz) {
        let best = null;
        for (const s of this.streets.query(Math.min(x, x + nx * REACH), Math.min(z, z + nz * REACH), Math.max(x, x + nx * REACH), Math.max(z, z + nz * REACH))) {
            const dx = s.bx - s.ax, dz = s.bz - s.az, len = Math.hypot(dx, dz), det = dx * nz - dz * nx;
            if (len < .5 || Math.abs(dx * nx + dz * nz) > .6 * len || Math.abs(det) < 1e-6) continue;
            const t = ((x - s.ax) * nz - (z - s.az) * nx) / det, d = (dx * (z - s.az) - dz * (x - s.ax)) / -det;
            if (t < -.05 || t > 1.05 || d < 0 || d > REACH || best && d >= best.d) continue;
            best = { d, road: s.road };
        }
        return best;
    }
    /** Street walls of building b: [{i, ax, az, bx, bz, w, nx, nz, yard, road}], widest first. yard = meters from wall to sidewalk. */
    of(b) {
        if (b.fronts) return b.fronts;
        const p = b.p, n = p.length / 2, out = [], near = this.world.buildings?.index;
        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n, ax = p[2 * i], az = p[2 * i + 1], bx = p[2 * j], bz = p[2 * j + 1], w = Math.hypot(bx - ax, bz - az);
            if (w < 2.4) continue;
            const nx = (bz - az) / w, nz = -(bx - ax) / w, mx = (ax + bx) / 2, mz = (az + bz) / 2, s = this.street(mx, mz, nx, nz);
            if (!s) continue;
            const curb = s.d - s.road.w / 2; let open = true;
            for (let q = 1.2; q < curb && open; q += 2.2) for (const o of near?.cellAt(mx + nx * q, mz + nz * q) || []) if (o !== b && o.a > 20 && pointInRing(o.p, mx + nx * q, mz + nz * q)) { open = false; break; }
            if (open) out.push({ i, ax, az, bx, bz, w, nx, nz, yard: Math.max(0, curb - 2.1), road: s.road });
        }
        return b.fronts = out.sort((a, c) => c.w - a.w);
    }
    /** Is there a mapped shop or restaurant in this building? */
    hasShop(b) {
        if (b.trade !== undefined) return b.trade;
        let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; const p = b.p;
        for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
        for (const s of this.shops.query(x0 - 2, z0 - 2, x1 + 2, z1 + 2)) if (pointInRing(p, s.x, s.z)) return b.trade = true;
        return b.trade = false;
    }
}
