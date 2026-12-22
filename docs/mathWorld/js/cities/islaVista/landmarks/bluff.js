/** Decks of the Del Playa houses, reaching over the cliff edge on tall posts, and the labyrinth on the lagoon bluff. */
import { Model } from '../../santaBarbara/kit.js';
import { rng } from '../../../city/data.js';

const WOOD = ['#8c7458', '#9a8a72', '#7a6650', '#a39a8a'];
export const delPlaya = { name: 'Del Playa decks', at: [34.414, -119.8489], heading: 0, y: 0, build(kit) {
    const m = new Model(kit), f = kit.field; for (const b of kit.world.buildings.list) {
        if (!/Del Playa/.test(b.T?.['addr:street'] || '') || !(+b.T['addr:housenumber'] % 2) || b.part) continue; const p = b.p, r = rng(b.i); let best = null;
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const L = Math.abs(p[i] - p[j]), z = (p[i + 1] + p[j + 1]) / 2; if (L < 3.5 || Math.abs(p[i + 1] - p[j + 1]) > L * .4) continue; if (!best || z > best.z + 1 || z > best.z - 1 && L > best.L) best = { z, L, x: (p[i] + p[j]) / 2, zz: Math.max(p[i + 1], p[j + 1]) }; } if (!best) continue;
        const w = best.L - .3, d = 2.6 + r() * 2, x = best.x, z0 = best.zz, c = WOOD[r() * 4 | 0], y1 = b.y + .35, y2 = b.y + 3.05, two = b.t - b.y > 5.6 && r() < .8;
        for (const [y, dd] of two ? [[y1, d + 1.4], [y2, d]] : [[y1, d + 1.4]]) { m.box(x, y - .16, z0 + dd / 2, w, .16, dd, c); m.box(x, y - .4, z0 + dd - .1, w, .26, .12, c); m.railing([[x - w / 2, y, z0], [x - w / 2, y, z0 + dd], [x + w / 2, y, z0 + dd], [x + w / 2, y, z0]], 1.02, c, { gap: .34 }); m.deck([[x - w / 2, z0 - .2], [x + w / 2, z0 - .2], [x + w / 2, z0 + dd], [x - w / 2, z0 + dd]], y); kit.solids.segment(x - w / 2, z0 + dd, x + w / 2, z0 + dd, y - .2, y + 1.1); for (const s of [-1, 1]) kit.solids.segment(x + s * w / 2, z0, x + s * w / 2, z0 + dd, y - .2, y + 1.1); }
        for (const s of [-1, 0, 1]) { const px = x + s * (w / 2 - .15), pz = z0 + d - .3, g = f.at(px, pz); m.box(px, g - .4, pz, .2, (two ? y2 : y1) - g + .3, .2, c); const pq = z0 + d + 1.1, h = f.at(px, pq); m.box(px, h - .4, pq, .2, y1 - h + .3, .2, c); }
        if (r() < .5) { const u = x + (r() - .5) * w * .5, v = z0 + 1.5; m.box(u, y1, v, 1.9, .72, .85, '#e8e4d8'); m.box(u, y1, v, 2, .1, .9, '#6d6a62'); } if (r() < .35) { m.cyl(x + w * .3, y1, z0 + d, .03, .03, 2.3, '#cfcac0', { n: 5 }); m.lathe(x + w * .3, y1 + 1.95, z0 + d, [[1.35, 0], [.7, .33], [.02, .5]], ['#c4513a', '#2d6f8f', '#e0b04a', '#efe9da'][r() * 4 | 0], { n: 8, bucket: 'matte' }); }
    } m.finish();
} };

/**
 * A labyrinth with one unbranched path through every ring. A radial wall cuts all rings at the south; each circle has a
 * single gap beside it, on alternating sides, so a walker must go all the way around one ring to reach the next.
 */
export function labyrinth(x, z, R, rings = 7) {
    const step = R / (rings + 1), color = '#e9e2d0', w = .16, at = (r, a) => [x + r * Math.sin(a), z + r * Math.cos(a)], TAU = Math.PI * 2;
    const arc = (r, a, b) => { const n = Math.ceil((b - a) * r / .5) + 4; return Array.from({ length: n + 1 }, (_, i) => at(r, a + (b - a) * i / n)).flat(); };
    const out = [{ p: arc(R, 0, TAU), draw: 'fill', color: '#a98f6d' }];
    for (let i = 1; i <= rings + 1; i++) { const r = i * step, gap = step * .95 / r; out.push({ p: i % 2 ? arc(r, gap, TAU) : arc(r, 0, TAU - gap), draw: 'stroke', color, w }); }
    out.push({ p: [...at(step, 0), ...at(R, 0)], draw: 'stroke', color, w }); return out;
}
