/**
 * Downtown: Town Clock, Palomar tower, Del Mar Theatre front, the Octagon, Cooper House turrets,
 * Civic Auditorium and City Hall. All stand on mapped footprints.
 */
import { Batch, Facades, along, lerp } from '../kit.js';

export const REPLACES = ['m672', 'w34853296', 'w34307054', 'w34307479'];
/** Heights the elevation data gets wrong on dense blocks. */
export const TOPS = { w34305749: 21, w34305526: 14.6, w34304963: 14.8 };
export const LOOKS = {
    w34305749: { style: 'brickArch', color: '#a97f6c', roof: 'flat', roofCover: 'membrane', shop: true, parapet: 1, cornice: { h: .8, out: .5, color: '#d9cdb4' } },
    w34254118: { style: 'pacificStucco', color: '#efe3ca', roof: 'flat', roofCover: 'membrane', shop: true, parapet: 1, cornice: { h: .5, out: .4, color: '#c98a5e' } },
    w34305526: { style: 'deco', color: '#e4d3b8', roof: 'flat', roofCover: 'membrane', shop: true, parapet: 1 },
    w34304963: { style: 'pacificStucco', color: '#d9c7ae', roof: 'flat', roofCover: 'membrane', shop: true, parapet: 1 },
    r12608214: { style: 'pacificStucco', color: '#ead8b8', roof: 'flat', roofCover: 'tile', roofColor: '#8f6a58', shop: true, parapet: 1, cornice: { h: .7, out: .6, color: '#f7efdc' } },
    w34905717: { style: 'pacific', color: '#a98474', roof: 'flat', roofCover: 'membrane', shop: true, parapet: 1, cornice: { h: .7, out: .5, color: '#e9dfc8' } },
    w34307507: { style: 'spanish', color: '#ece0c6', roof: 'flat', roofCover: 'tile', roofColor: '#a65f45' }
};

/** Four brick arches carrying the wooden clock stage saved from the 1873 Odd Fellows building. */
function townClock(b, f, kit, signs) {
    const x = 343, z = -341.4, y = kit.field.at(x, z), BR = '#93665a', BR2 = '#7d564b', CR = '#efe8d6', GR = '#5d6b5c', H = 6.4; b.at(x, y, z, .33, q => {
        q.box(0, -.6, 0, 7.4, .75, 7.4, '#a59d8e').box(0, 0, 0, 6.6, .3, 6.6, '#b3aa9a'); const w = 2.35; for (const s of [-1, 1]) for (const t of [-1, 1]) q.box(s * w, .3, t * w, 1.15, H, 1.15, BR).box(s * w, .3, t * w, 1.35, .6, 1.35, BR2).box(s * w, 3.9, t * w, 1.35, .24, 1.35, CR); for (let i = 0; i < 4; i++) q.at(0, .3, 0, i * Math.PI / 2, r => r.arcade(-w, w, w, w, 0, H, { bay: 4.7, pier: .9, spring: 3.8, t: .9, color: BR })); q.box(0, H + .3, 0, 6.3, .28, 6.3, CR).box(0, H + .58, 0, 5.8, .3, 5.8, BR2).box(0, H + .88, 0, 6.5, .22, 6.5, CR);
        const y1 = H + 1.1; q.box(0, y1, 0, 4.3, 3.9, 4.3, CR); for (let i = 0; i < 4; i++) q.at(0, y1, 0, i * Math.PI / 2, r => { for (const s of [-1, 1]) r.box(s * 1.98, 0, 2.17, .32, 3.9, .14, '#fbf7ea').box(s * 1.1, .2, 2.17, .1, .55, .08, GR); r.box(0, .1, 2.17, 3.4, .1, .1, GR).box(0, .8, 2.17, 3.4, .1, .1, GR); r.box(0, 3.7, 2.3, 4.9, .25, .5, '#fbf7ea'); }); q.box(0, y1 + 3.9, 0, 5.1, .3, 5.1, CR);
        const y2 = y1 + 4.2; for (const s of [-1, 1]) for (const t of [-1, 1]) q.box(s * 1.35, y2, t * 1.35, .42, 2, .42, CR); for (let i = 0; i < 4; i++) q.at(0, y2, 0, i * Math.PI / 2, r => { r.box(0, 0, 1.35, 2.4, .5, .1, CR); for (let k = 0; k < 5; k++) r.box(0, .62 + k * .24, 1.33, 2.3, .06, .22, GR); r.box(0, 1.8, 1.35, 2.7, .25, .3, CR); }); q.box(0, y2 + .2, 0, 1.2, .9, 1.2, '#6e5a2f'); q.box(0, y2 + 2, 0, 3.7, .25, 3.7, CR); q.hip(0, y2 + 2.25, 0, 3.4, 3.4, 1.1, GR, 0, .1, 0); q.box(0, y2 + 2.7, 0, 1.2, .8, 1.2, CR); q.hip(0, y2 + 3.5, 0, 1.2, 1.2, 1.9, GR, 0, .15, 0); q.beam([0, y2 + 5.2, 0], [0, y2 + 6.6, 0], .06, .06, '#444'); q.sphere(0, y2 + 5.4, 0, .15, '#d8b34a', 8); q.beam([-.6, y2 + 6.1, 0], [.7, y2 + 6.1, 0], .05, .05, '#444'); });
    const face = (g, s) => { const c = s / 2; g.fillStyle = '#efe8d6'; g.fillRect(0, 0, s, s); g.fillStyle = '#fdfcf5'; g.strokeStyle = '#2b2b2b'; g.lineWidth = s * .035; g.beginPath(); g.arc(c, c, s * .46, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#222'; g.font = `bold ${s * .12}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { g.save(); g.translate(c, c); g.rotate(i * Math.PI / 6); g.fillText(t, 0, -s * .36); g.restore(); }); for (const [a, l, w] of [[-60, .22, .04], [60, .33, .026]]) { g.save(); g.translate(c, c); g.rotate(a * Math.PI / 180); g.fillRect(-s * w / 2, -s * l, s * w, s * (l + .06)); g.restore(); } };
    const r = signs.add('clock face', { px: 220, aspect: 1, draw: face }); signs.known.set(JSON.stringify(['clock face', '#223344', '#ffffff', 220, 1, 'bold {}px Georgia, serif', undefined]), r); for (let i = 0; i < 4; i++) { const a = .33 + i * Math.PI / 2; signs.board('clock face', x + Math.sin(a) * 2.2, y + H + 1.1 + 2.2, z + Math.cos(a) * 2.2, 2.3, 2.3, a, { px: 220, aspect: 1 }); }
    for (const s of [-1, 1]) for (const t of [-1, 1]) { const c = Math.cos(.33), n = Math.sin(.33); kit.solids.box(x + s * 2.35 * c + t * 2.35 * n, z - s * 2.35 * n + t * 2.35 * c, 1.2, 1.2, -.33, y - 1, y + 7); }
    // Fountain basin beside the tower, flags and planters on the triangle.
    const fx = 352, fz = -349, fy = kit.field.at(fx, fz); b.lathe([[4.2, -.4], [4.2, .55], [3.8, .55], [3.8, .2]], fx, fy, fz, 28, '#a89f90'); b.disc(fx, fy + .36, fz, 3.85, '#5c8f97', 28); b.cyl(fx, fy, fz, .5, .35, 1.2, '#a89f90', 12); b.lathe([[.3, 1.1], [1.3, 1.45], [1.35, 1.6]], fx, fy, fz, 20, '#b3aa9a'); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.beam([fx + Math.cos(a) * 1.35, fy + 1.55, fz + Math.sin(a) * 1.35], [fx + Math.cos(a) * 1.65, fy + .38, fz + Math.sin(a) * 1.65], .05, .05, '#d9edf0'); } b.cyl(fx, fy + 1.5, fz, .1, .02, 1.3, '#e6f4f5', 6); kit.solids.cylinder(fx, fz, 4.3, fy - 1, fy + .8);
}

function palomar(b, f, kit, signs) {
    const o = [413.3, -36.8], u = [.232, .973], v = [.973, -.232], P = (s, d) => [o[0] + u[0] * s + v[0] * d, o[1] + u[1] * s + v[1] * d], y = 5.1, ring = (s0, s1, d0, d1) => [...P(s0, d0), ...P(s1, d0), ...P(s1, d1), ...P(s0, d1)], C = '#e4d3b8', S = { style: 'deco', color: C, floor: 3.55 };
    f.ring(ring(13, 37, .1, 17), 14.4, y + 26, { ...S, parapet: .8 }); f.ring(ring(17.5, 32.5, 1, 14), y + 25.8, y + 29.4, { ...S, parapet: .5 }); f.ring(ring(21.5, 28.5, 3.5, 11), y + 29.2, y + 32.4, { ...S, floor: 3.2 });
    // Vertical concrete ribs that run past the parapet, and ornament between them.
    for (let s = 13; s <= 37.01; s += 2) for (const d of [.05, 17.05]) { const p = P(s, d), edge = s < 13.1 || s > 36.9 || Math.abs(s - 25) < .1; b.at(p[0], y + 7.5, p[1], .234, q => q.box(0, 0, 0, .5, edge ? 20.1 : 19.3, .55, '#eddfc6')); } for (let d = .1; d <= 17.2; d += 2.13) for (const s of [13, 37]) { const p = P(s, d); b.at(p[0], 14.4, p[1], .234, q => q.box(0, 0, 0, .55, y + 26.6 - 14.4, .5, '#eddfc6')); } for (let i = 0; i < 12; i++) { const p = P(14 + i * 2, -.05); b.at(p[0], y + 24.4, p[1], .234 - Math.PI / 2, q => q.box(0, 0, 0, 1.2, 1.2, .2, i % 2 ? '#b77a58' : '#cfae83')); }
    const m = P(25, -.42); signs.board('PALOMAR', m[0], y + 5.3, m[1], 9, 1.3, Math.atan2(-.973, .232), { bg: '#6a2b2a', fg: '#f4d9a0', border: '#c99b4a', px: 70 }); const w = P(25, 14.2); signs.board('PALOMAR', w[0] - 6.8 * .973, y + 28.2, w[1] + 6.8 * .232 - 3.6, 5, .9, Math.atan2(-.973, .232), { bg: '#e4d3b8', fg: '#7a3b30', px: 60 });
}

function delMar(b, f, kit, signs) {
    // Front on Pacific Avenue between (461.4,169.3) and (467.4,192.9), facing west.
    const a = [461.4, 169.3], e = [467.4, 192.9], L = Math.hypot(e[0] - a[0], e[1] - a[1]), rot = Math.atan2(-(e[1] - a[1]) / L, (e[0] - a[0]) / L), c = [lerp(a[0], e[0], .5), lerp(a[1], e[1], .5)], y = 4.75; b.at(c[0], y, c[1], rot, q => {
        q.box(0, 3.6, .12, 17, 9, .3, '#d8a88c').box(0, 3.6, .2, 7.4, 11.6, .5, '#e9c9a4'); for (const [s, h] of [[1.1, 13], [2.2, 12.2], [3.3, 11.2]]) for (const g of [-1, 1]) q.box(g * s, 6.6, .5, .5, h - 6.6, .5, '#4f8f88'); q.box(0, 6.6, .6, .8, 7.4, .6, '#b5443c'); for (const g of [-1, 1]) for (let k = 0; k < 3; k++) q.box(g * 6, 10.4 + k * .5, .3, 4.4, .16, .2, '#4f8f88');
        // Projecting marquee with chase lights.
        q.face([[-5, 3.5, .2], [5, 3.5, .2], [2.4, 3.5, 3.6], [-2.4, 3.5, 3.6]].reverse(), '#f7ecd0').face([[-5, 5.2, .2], [-2.4, 5.2, 3.6], [2.4, 5.2, 3.6], [5, 5.2, .2]], '#7a2a2a'); for (const y2 of [3.45, 5.15]) for (const [p, r] of [[[-5, .2], [-2.4, 3.6]], [[-2.4, 3.6], [2.4, 3.6]], [[2.4, 3.6], [5, .2]]]) q.beam([p[0], y2, p[1]], [r[0], y2, r[1]], .24, .24, '#c8322b'); q.box(0, 0, .3, 9.6, 3.4, .1, '#33282a').box(-3.6, 0, .4, 2.2, 3, .12, '#7d5138').box(3.6, 0, .4, 2.2, 3, .12, '#7d5138').box(0, 0, .9, 1.9, 2.8, 1.6, '#e9d9b0').box(0, 1.1, 1.72, 1.5, 1.2, .06, '#2f3b40'); });
    const T = (x, h, d) => [c[0] + x * Math.cos(rot) + d * Math.sin(rot), y + h, c[1] - x * Math.sin(rot) + d * Math.cos(rot)]; let p = T(0, 4.33, 3.66); signs.board('NOW PLAYING\nTHE SHAPE OF WAVES', ...p, 4.7, 1.5, rot, { bg: '#fbf6e4', fg: '#22201e', px: 90, font: 'bold {}px Helvetica, sans-serif', lit: true }); for (const s of [-1, 1]) { const g = T(s * 3.72, 4.33, 1.95); signs.board('DEL MAR', ...g, 4.1, 1.5, rot + s * .92, { bg: '#7a1f2b', fg: '#ffd97a', px: 80, lit: true }); }
    const letters = 'DEL MAR'; [...letters].forEach((k, i) => { if (k === ' ') return; const g = T(0, 13.2 - i * .98, .98); signs.board(k, ...g, .9, .92, rot, { bg: '#b5443c', fg: '#ffe9ac', px: 56, lit: true }); });
}


function octagon(b, f, kit) { const r = kit.footprint('w34853296'), cx = 458.9, cz = -98.2, R = 7.3, ring = []; for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 6.28319 + .3; ring.push(cx + Math.cos(a) * R, cz + Math.sin(a) * R); } const y = r?.y ?? 6.3; f.ring(ring, y - .3, y + 5.6, { style: 'brickArch', color: '#9e6f60', floor: 5.4, bay: 2.7, roof: false }); kit.solids.ring(ring, y - 1, y + 6); b.lathe([[R + .1, y + 5.2], [R + .55, y + 5.6], [R + .55, y + 5.95], [0, y + 7.6]], cx, 0, cz, 8, ['#e6dcc6', '#efe7d4', '#e6dcc6', '#8a6557'], .3 + .3927, .3 + .3927 + 6.28319); b.lathe([[.9, 7.2], [.9, 8.1], [0, 8.9]], cx, y, cz, 8, '#efe7d4'); }

function civic(b, f, kit, signs) {
    const r = kit.footprint('w34307054').p, y = 4.5, C = '#e9dfca'; f.ring(r, y, 13.4, { style: 'deco', color: C, floor: 4.4, parapet: .8, roof: '#cfcabc' }); kit.solids.ring(r, y, 14); // vaulted auditorium roof
    b.at(154, 13.3, 44, 1.34, q => { const n = 10, W = 17, L = 38; for (let i = 0; i < n; i++) { const a = Math.PI * i / n, c = Math.PI * (i + 1) / n; q.face([[-L / 2, Math.sin(a) * 5.4, Math.cos(a) * W], [L / 2, Math.sin(a) * 5.4, Math.cos(a) * W], [L / 2, Math.sin(c) * 5.4, Math.cos(c) * W], [-L / 2, Math.sin(c) * 5.4, Math.cos(c) * W]], '#c4c1b6'); } for (const s of [-1, 1]) { const P = []; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; P.push([s * L / 2, Math.sin(a) * 5.4, Math.cos(a) * W]); } q.face(s > 0 ? P.reverse() : P, C); } });
    const c = [147.6, 14.5], rot = Math.PI + .22; b.at(c[0], y, c[1], rot, q => { q.box(0, 0, .3, 20, 10.6, .7, '#efe6d3'); for (const x of [-8.6, -4.4, 4.4, 8.6]) q.box(x, 0, .8, 1.3, 11.8, .9, '#f6efdf'); for (const x of [-6.5, 0, 6.5]) q.box(x, .3, .7, x ? 2.6 : 6.6, 3.2, .1, '#3a2f28').box(x, 4.6, .7, x ? 2.4 : 6.2, 4.6, .1, '#4c6168'); for (const x of [-2, 0, 2]) q.box(x, 4.6, .78, .18, 4.6, .1, '#efe6d3'); q.box(0, 3.7, 1.7, 19, .35, 2.6, '#e2d6bd'); for (let i = 0; i < 4; i++) q.box(0, -.3, 1.6 + i * .4, 19.6, .75 - i * .19, .42, '#c2b9a6'); });
    signs.board('CIVIC AUDITORIUM', c[0] + Math.sin(rot) * 1.1, y + 10, c[1] + Math.cos(rot) * 1.1, 8.4, .95, rot, { bg: '#efe6d3', fg: '#5b3f2c', px: 60 });
}

function cityHall(b, f, kit, signs) {
    // Low adobe-style wings around a garden court, tile roofs, wood-posted galleries (1938).
    const y = 5.1, A = '#f0e6d2', T = '#9c6853', wing = (x0, z0, x1, z1, w, h, side) => { const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, nx = -dz, nz = dx, q = [x0 + nx * w / 2, z0 + nz * w / 2, x1 + nx * w / 2, z1 + nz * w / 2, x1 - nx * w / 2, z1 - nz * w / 2, x0 - nx * w / 2, z0 - nz * w / 2]; f.ring(q, y - .4, y + h, { style: 'spanish', color: A, floor: 3.4, roof: false }); kit.solids.ring(q, y - 1, y + h); const m = [(x0 + x1) / 2, (z0 + z1) / 2], e = .7; for (const s of [-1, 1]) f.slope([[x0 - dx * e + nx * s * (w / 2 + e), y + h - .1, z0 - dz * e + nz * s * (w / 2 + e)], [x1 + dx * e + nx * s * (w / 2 + e), y + h - .1, z1 + dz * e + nz * s * (w / 2 + e)], [x1 + dx * e, y + h + w * .19, z1 + dz * e], [x0 - dx * e, y + h + w * .19, z0 - dz * e]], T, 1); for (const [px, pz, s] of [[x0, z0, 1], [x1, z1, -1]]) b.face(s > 0 ? [[px + nx * w / 2, y + h - .1, pz + nz * w / 2], [px - nx * w / 2, y + h - .1, pz - nz * w / 2], [px, y + h + w * .18, pz]] : [[px - nx * w / 2, y + h - .1, pz - nz * w / 2], [px + nx * w / 2, y + h - .1, pz + nz * w / 2], [px, y + h + w * .18, pz]], A); if (side) { for (const p of along([[x0 + dx, z0 + dz], [x1 - dx, z1 - dz]], 3)) { const X = p.x + nx * side * (w / 2 + 2.1), Z = p.z + nz * side * (w / 2 + 2.1); b.box(X, y, Z, .2, 2.7, .2, '#5b4130'); } f.slope([[x0 + nx * side * (w / 2 + 2.5), y + 2.6, z0 + nz * side * (w / 2 + 2.5)], [x1 + nx * side * (w / 2 + 2.5), y + 2.6, z1 + nz * side * (w / 2 + 2.5)], [x1 + nx * side * w / 2, y + 3.5, z1 + nz * side * w / 2], [x0 + nx * side * w / 2, y + 3.5, z0 + nz * side * w / 2]], T, 1); } return m; };
    wing(82, -41.5, 146, -57, 12, 6.6, 1); wing(107, -45, 116, -8, 12, 4.4, -1); wing(110, -8, 143, -16.4, 13, 6.6, -1); b.box(133, y, -36, 4, .5, 4, '#b8ad99').cyl(133, y + .4, -36, 1.2, 1, .8, '#8fa9a6', 12); signs.board('CITY HALL', 131, y + 5.4, -5.9, 5, .8, .235, { bg: '#f0e6d2', fg: '#5b3f2c', px: 56 });
}

export function buildDowntown(kit, M, signs) {
    const b = new Batch(), f = new Facades(kit.world); townClock(b, f, kit, signs); palomar(b, f, kit, signs); delMar(b, f, kit, signs); octagon(b, f, kit); civic(b, f, kit, signs); cityHall(b, f, kit, signs);
    // Tile-capped turrets on the Cooper House corners.
    for (const [x, z, r] of [[410.5, -86, 6.6], [409.5, -64.5, 4.2], [428, -89, 3.4]]) { b.lathe([[r, 10.8], [r, 14.4]], x, 0, z, 8, '#efe3ca'); b.lathe([[r + .7, 14.2], [r + .7, 14.6], [.3, 17.8]], x, 0, z, 8, ['#f7efdc', '#bd7350', '#b06a49']); }
    // Soldiers and Sailors monument near the Veterans Hall.
    b.at(359, kit.field.at(359, -257), -257, .4, q => { q.box(0, -.2, 0, 2.2, .7, 2.2, '#a39d92').box(0, .5, 0, 1.4, 2.3, 1.4, '#b5afa3').box(0, 2.8, 0, 1.7, .25, 1.7, '#a39d92'); for (const s of [-.13, .13]) q.beam([s, 3.05, 0], [s, 3.95, 0], .2, .22, '#6a6f66'); q.beam([0, 3.9, 0], [0, 4.65, 0], .5, .3, '#6a6f66', true).sphere(0, 4.9, 0, .17, '#6a6f66', 8); }); kit.solids.box(359, -257, 2.2, 2.2, -.4, 4, 9);
    kit.group.add(b.mesh(M.matte), f.mesh());
}
