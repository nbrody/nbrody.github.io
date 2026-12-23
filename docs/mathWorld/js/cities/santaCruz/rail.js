/** Smooth ride paths: center line + height profile -> evenly spaced frames, and trains that run along them. */
import * as THREE from 'three';
import { lerp } from './kit.js';

/** Height at distance s from [[s, height], …], eased between the knots like real track. */
export function profile(knots) { return s => { let i = 0; while (i + 2 < knots.length && s > knots[i + 1][0]) i++; const [a, b] = [knots[i], knots[i + 1]], t = Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0]))), q = b[2] ? t : t * t * (3 - 2 * t); return lerp(a[1], b[1], q); }; }

export class Rail {
    /** line [[x,z],…]; height(s) in world meters; bank: lean per unit of curvature, radians. */
    constructor(line, height, { step = 1.2, loop = true, bank = 9, maxBank = .75, smooth = .5 } = {}) {
        const c = new THREE.CatmullRomCurve3(line.map(p => new THREE.Vector3(p[0], 0, p[1])), loop, 'centripetal', smooth); c.arcLengthDivisions = line.length * 12; this.length = c.getLength(); const n = this.n = Math.round(this.length / step); this.step = this.length / n; this.loop = loop; this.at = [];
        const P = []; for (let i = 0; i <= n - (loop ? 1 : 0); i++) { const v = c.getPointAt(i / n); P.push([v.x, height(i * this.step), v.z]); } const m = P.length, get = i => P[loop ? (i + m * 4) % m : Math.min(m - 1, Math.max(0, i))];
        for (let i = 0; i < m; i++) { const a = get(i - 1), b = get(i + 1), q = get(i - 3), r = get(i + 3), d = Math.atan2(b[2] - a[2], b[0] - a[0]), d0 = Math.atan2(P[i][2] - q[2], P[i][0] - q[0]), d1 = Math.atan2(r[2] - P[i][2], r[0] - P[i][0]); let k = d1 - d0; k = Math.atan2(Math.sin(k), Math.cos(k)) / (3 * this.step); this.at.push({ p: P[i], dx: Math.cos(d), dz: Math.sin(d), sx: -Math.sin(d), sz: Math.cos(d), bank: Math.max(-maxBank, Math.min(maxBank, k * bank)), s: i * this.step }); }
        for (let r = 0; r < 4; r++) { const b = this.at.map(q => q.bank); this.at.forEach((q, i) => { q.bank = (b[(i + m - 1) % m] + 2 * b[i] + b[(i + 1) % m]) / 4; }); }
    }
    /** Point offset sideways (to the right of travel) and up in the banked frame. */
    off(i, side, up) { const q = this.at[this.loop ? (i + this.at.length) % this.at.length : Math.min(this.at.length - 1, Math.max(0, i))], c = Math.cos(q.bank), s = Math.sin(q.bank); return [q.p[0] + q.sx * (side * c + up * s), q.p[1] - side * s + up * c, q.p[2] + q.sz * (side * c + up * s)]; }
    /** Matrix of a car at distance s: local +x forward, +y up. */
    pose(s, m) { const L = this.length, u = ((s % L) + L) % L / this.step, i = Math.floor(u), f = u - i, N = this.at.length, a = this.at[i % N], b = this.at[this.loop ? (i + 1) % N : Math.min(N - 1, i + 1)], c = this.at[this.loop ? (i + 2) % N : Math.min(N - 1, i + 2)]; const x = [lerp(b.p[0] - a.p[0], c.p[0] - b.p[0], f), lerp(b.p[1] - a.p[1], c.p[1] - b.p[1], f), lerp(b.p[2] - a.p[2], c.p[2] - b.p[2], f)]; F.set(...x).normalize(); const k = lerp(a.bank, b.bank, f); R.set(-F.z, 0, F.x).normalize(); U.crossVectors(R, F).normalize(); const C = Math.cos(k), S = Math.sin(k); R2.copy(R).multiplyScalar(C).addScaledVector(U, -S); U2.copy(U).multiplyScalar(C).addScaledVector(R, S); return m.makeBasis(F, U2, R2).setPosition(lerp(a.p[0], b.p[0], f), lerp(a.p[1], b.p[1], f), lerp(a.p[2], b.p[2], f)); }
    y(s) { const L = this.length, u = ((s % L) + L) % L / this.step, i = Math.floor(u), N = this.at.length; return lerp(this.at[i % N].p[1], this.at[(i + 1) % N].p[1], u - i); }
}
const F = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), R2 = new THREE.Vector3(), U2 = new THREE.Vector3(), M = new THREE.Matrix4();

/**
 * Timetable of a gravity ride: distance as a function of time, integrated once from energy conservation.
 * zones: [from, to, speed] stretches with a fixed speed (lift, station, brakes); hold: seconds stopped at `stop`.
 */
export function timetable(rail, { zones, stop = 0, hold = 20, g = 9.81, drag = .012, min = 2 }) { const dt = .05, T = []; let s = stop, v = .5, t = 0; const L = rail.length, end = stop + L; while (s < end && t < 600) { T.push(s); const u = s % L; const z = zones.find(q => u >= q[0] && u < q[1]); if (z) v += (z[2] - v) * Math.min(1, dt * 1.6); else { const dy = rail.y(s + .5) - rail.y(s - .5); v = Math.sqrt(Math.max(min * min, v * v - 2 * g * dy * v * dt - 2 * drag * v * v * v * dt)); } s += Math.max(.25, v) * dt; t += dt; } const n = Math.round(hold / dt); return { period: (T.length + n) * dt, at: time => { const i = (time / dt) % (T.length + n); if (i >= T.length - 1) return end; const k = Math.floor(i); return lerp(T[k], T[k + 1], i - k); } }; }

/** Cars as one instanced mesh; place(front) puts the first car's center at distance `front`. */
export class Train { constructor(rail, geometry, material, count, gap) { this.rail = rail; this.gap = gap; this.mesh = new THREE.InstancedMesh(geometry, material, count); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.userData.noCollision = true; this.place(0); } place(s) { for (let i = 0; i < this.mesh.count; i++) this.mesh.setMatrixAt(i, this.rail.pose(s - i * this.gap, M)); this.mesh.instanceMatrix.needsUpdate = true; } }
