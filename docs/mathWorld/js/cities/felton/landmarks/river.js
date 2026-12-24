/** The San Lorenzo River: mapped here as a line, drawn as a ribbon of water that follows the measured bed downhill. */
import * as THREE from 'three';
import { decodeLine } from '../../../city/data.js';

export function buildRiver(kit) {
    const { world, group } = kit, f = world.field, line = world.doc.lines.find(l => l.k === 'river'); if (!line) return; const q = decodeLine(line.p), P = [];
    for (let i = 0; i + 3 < q.length; i += 2) { const L = Math.hypot(q[i + 2] - q[i], q[i + 3] - q[i + 1]), n = Math.max(1, Math.round(L / 6)); for (let k = 0; k < n; k++) P.push([q[i] + (q[i + 2] - q[i]) * k / n, q[i + 1] + (q[i + 3] - q[i + 1]) * k / n]); }
    const N = P.length, side = i => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; }, low = P.map((p, i) => { const [sx, sz] = side(i); let m = Infinity; for (let k = -9; k <= 9; k += 1.5) if (f.inside(p[0] + sx * k, p[1] + sz * k, 2)) m = Math.min(m, f.at(p[0] + sx * k, p[1] + sz * k)); return m; });
    // The surface may only fall on its way to the sea; flat pools behind each riffle.
    const down = low.find(isFinite) > low.findLast(isFinite), order = down ? [...low.keys()] : [...low.keys()].reverse(); let level = Infinity; const y = []; for (const i of order) { if (isFinite(low[i])) level = Math.min(level, low[i] + .6); y[i] = level; }
    const pos = [], nor = [], idx = []; let run = 0; for (let i = 0; i < N; i++) { if (!isFinite(low[i]) || !isFinite(y[i])) { run = 0; continue; } const [sx, sz] = side(i), k = pos.length / 3; for (const s of [-1, 1]) { pos.push(P[i][0] + sx * 11 * s, y[i], P[i][1] + sz * 11 * s); nor.push(0, 1, 0); } if (run++) idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setIndex(idx); const m = new THREE.Mesh(g, world.water.lakeMat); m.renderOrder = 1; m.userData.noCollision = true; m.name = 'San Lorenzo River'; group.add(m);
}
