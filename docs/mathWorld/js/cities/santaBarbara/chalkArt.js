/** Chalk squares on the Mission's forecourt, in the spirit of the I Madonnari street painting festival. */
import { Model } from './kit.js';

const INK = ['#e8775f', '#f0c35a', '#6fb3c9', '#8cbf7f', '#c79bd0', '#f3ece0'], TAU = Math.PI * 2;
const line = (g, p, c, w = 5) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); };
const ring = (g, x, y, r, c, w = 5) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, Math.max(r, .5), 0, TAU); g.stroke(); };
const DRAWINGS = [
    // Rose of twelve circles through one point.
    g => { for (let i = 0; i < 12; i++) ring(g, 256 + 92 * Math.cos(i * TAU / 12), 256 + 92 * Math.sin(i * TAU / 12), 92, INK[i % 5]); ring(g, 256, 256, 184, INK[5], 8); },
    // Right triangle with squares on its sides.
    g => { const A = [196, 300], B = [196, 210], C = [316, 300]; const sq = (p, q, c) => { const d = [q[0] - p[0], q[1] - p[1]], n = [d[1], -d[0]]; g.fillStyle = c; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.lineTo(q[0] + n[0], q[1] + n[1]); g.lineTo(p[0] + n[0], p[1] + n[1]); g.fill(); line(g, [p, q, [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]], p], INK[5]); }; sq(B, C, INK[2]); sq(C, A, INK[0]); sq(A, B, INK[1]); },
    // Nested squares turning into a spiral.
    g => { let q = [[60, 60], [452, 60], [452, 452], [60, 452]]; for (let k = 0; k < 24; k++) { line(g, [...q, q[0]], INK[k % 5], 5); q = q.map((p, i) => { const n = q[(i + 1) % 4]; return [p[0] + (n[0] - p[0]) * .12, p[1] + (n[1] - p[1]) * .12]; }); } },
    // Checkerboard floor in one-point perspective.
    g => { const Y = 96, y = k => Y + 380 / (1 + k * .42); for (let k = 0; k < 14; k++) for (let i = -9; i < 9; i++) { if ((i + k) & 1) continue; const a = y(k), b = y(k + 1), s = (a - Y) / 380 * 62, t = (b - Y) / 380 * 62; g.fillStyle = INK[(k >> 1) % 5]; g.beginPath(); g.moveTo(256 + i * s, a); g.lineTo(256 + (i + 1) * s, a); g.lineTo(256 + (i + 1) * t, b); g.lineTo(256 + i * t, b); g.fill(); } g.fillStyle = INK[2]; g.fillRect(24, 24, 464, 72); g.fillStyle = INK[1]; g.beginPath(); g.arc(256, 96, 40, Math.PI, TAU); g.fill(); },
];
export const chalkArt = { name: 'Street painting', at: [34.43838, -119.713071], heading: 309.3, build(kit) {
    const m = new Model(kit); DRAWINGS.forEach((draw, i) => {
        const x = -7.2 + i * 4.8, z = 21, mesh = m.sign(x, 0, z, 3.4, 3.4, g => { g.scale(g.canvas.width / 512, g.canvas.height / 512); g.fillStyle = 'rgba(58,60,68,.9)'; g.fillRect(8, 8, 496, 496); g.save(); g.beginPath(); g.rect(14, 14, 484, 484); g.clip(); draw(g); g.restore(); let s = 9 + i; const r = () => (s = s * 16807 % 2147483647) / 2147483647; g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 2600; k++) { g.fillStyle = `rgba(0,0,0,${r() * .5})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 5, 1 + r() * 2); } }, { px: 150 });
        const h = (a, b) => m.ground(x + a, z + b), y = Math.max(h(0, 0), h(-1.7, 0), h(1.7, 0)); mesh.position.y = y + .03; mesh.rotation.set(-Math.PI / 2 + Math.atan2(h(0, -1.7) - h(0, 1.7), 3.4), 0, 0); mesh.material.roughness = 1;
    });
} };
