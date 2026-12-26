/** The skyline: towers whose shape matters, at their published heights (meters). */
import * as THREE from 'three';
import sites from '../sites.js';
import { model, box, ngon, cut, placed } from './tools.js';

const mark = (id, name, description, build, more = {}) => placed(sites[id], name, description, build, { radius: 34, ...more });
const mast = (q, x, z, y0, y1, r, color = '#e8e8e4') => { q.m.cyl(x, y0, z, r, r * .5, (y1 - y0) * .55, color, 8); q.m.cyl(x, y0 + (y1 - y0) * .55, z, r * .45, r * .12, (y1 - y0) * .45, color, 6); };

/** Nine square tubes, each 22.9 m wide, dropping away as the building climbs. */
function willis(kit) {
    const q = model(kit), T = 22.86, black = { style: 'mies', color: '#232527', roofColor: '#3a3c3d' };
    // [column east, row south, top]
    const tubes = [[-1, -1, 205], [1, 1, 205], [1, -1, 270], [-1, 1, 270], [0, -1, 368], [1, 0, 368], [0, 1, 368], [0, 0, 442], [-1, 0, 442]];
    for (const [i, j, top] of tubes) q.tier(box(i * T, j * T, T, T), 0, top, black);
    for (const [y, h] of [[106, 9], [243, 9], [340, 9], [425, 14]]) for (const [i, j, top] of tubes) if (top > y + h) q.b.at(i * T, y, j * T, 0, b => { for (const s of [-1, 1]) { b.box(0, 0, s * T / 2, T + .1, h, .3, '#141516'); b.box(s * T / 2, 0, 0, .3, h, T + .1, '#141516'); } });
    for (const x of [-T, 0]) mast(q, x, 0, 442, 527, 2.1);
    q.g.box(0, 0, 35.8, 34, 9, 3, '#6d8794'); q.b.box(0, 9, 36.4, 36, .5, 4.4, '#26282a');
    q.signs.board('WILLIS TOWER', 0, 8, 37.6, 16, 1.4, 0, { bg: '#1c1d1f', fg: '#f2f0ea' }); return q.done();
}

/** Tapering X-braced tube. */
function hancock(kit) {
    const q = model(kit), W = 80.8, D = 50.3, w = 49, d = 30.5, H = 344, at = (y, e = 0) => { const t = y / H; return [(W + (w - W) * t) / 2 + e, (D + (d - D) * t) / 2 + e]; }, ring = y => { const [a, b] = at(y); return box(0, 0, 2 * a, 2 * b); };
    q.taper(ring(0), ring(H), 0, H, { style: 'mies', color: '#26282a' }); q.f.cap(ring(H), H, '#3b3c3d'); q.block(ring(0), -3, H);
    const X = [0, 58, 114, 168, 220, 270, 318], P = (y, sx, sz) => { const [a, b] = at(y, .35); return [sx * a, y, sz * b]; };
    for (let k = 0; k + 1 < X.length; k++) { const [a, b] = [X[k], X[k + 1]]; for (const s of [-1, 1]) { q.b.beam(P(a, -1, s), P(b, 1, s), 2, .8, '#151617').beam(P(a, 1, s), P(b, -1, s), 2, .8, '#151617'); q.b.beam(P(a, s, -1), P(b, s, 1), .8, 2, '#151617').beam(P(a, s, 1), P(b, s, -1), .8, 2, '#151617'); } }
    for (const y of [58, 114, 168, 220, 270, 318, 336]) { const [a, b] = at(y, .3); q.b.at(0, y - 1.3, 0, 0, z => { for (const s of [-1, 1]) { z.box(0, 0, s * b, 2 * a, 2.6, .6, '#151617'); z.box(s * a, 0, 0, .6, 2.6, 2 * b, '#151617'); } }); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) q.b.beam(P(0, sx, sz), P(H, sx, sz), 1.6, 1.6, '#151617'); q.b.box(0, H, 0, 40, 6, 22, '#1e2021'); for (const x of [-13, 13]) mast(q, x, 0, 350, 457, 1.9);
    q.signs.board('875 NORTH MICHIGAN', 0, 5, 26.2, 18, 1.1, 0, { bg: '#1d1f20', fg: '#eceae4' }); return q.done();
}

/** The stepped glass shaft is mapped in full; only the spire is added here. */
function trump(kit) { const q = model(kit); mast(q, 0, 0, 340, 423, 2.2, '#dfe4e6'); return q.done(); }

function aon(kit) {
    const q = model(kit), W = 59, o = { style: 'deco', color: '#dedcd5', bay: 3, roofColor: '#c9c7c0' }, a = W / 2, c = 3.4, ring = [-a + c, -a, a - c, -a, a - c, -a + c, a, -a + c, a, a - c, a - c, a - c, a - c, a, -a + c, a, -a + c, a - c, -a, a - c, -a, -a + c, -a + c, -a + c];
    q.tier(ring, 8, 338, { ...o, open: true }); q.tier(box(0, 0, 52, 52), 0, 8, { style: 'bronze', color: '#4c4f51' }); q.b.prism(ring, 338, 346, '#cfcdc6', '#b9b7b0');
    for (let i = -9; i <= 9; i++) for (const s of [-1, 1]) { q.b.box(i * 2.9, 0, s * (a + .1), .9, 340, .7, '#ebe9e3'); q.b.box(s * (a + .1), 0, i * 2.9, .7, 340, .9, '#ebe9e3'); } return q.done();
}

/** Three towers of stacked, alternately flaring and narrowing twelve-story prisms. */
function stRegis(kit) {
    const q = model(kit), M = 45.4;
    for (const [x, n, s, dz] of [[21, 5, 0, 1.5], [0, 7, 1, 0], [-21, 8, 0, -1.5]]) for (let k = 0; k < n; k++) {
        const big = 21.2, small = 16.4, up = (k + s) % 2, A = up ? small : big, B = up ? big : small, y = k * M + (x ? 0 : 6); if (!x && !k) { for (const p of [-7, 7]) q.b.box(p, 0, 0, 2, 7, 14, '#c9d1d3'); }
        q.taper(cut(x, dz, A + 1.2, A + 11, 2), cut(x, dz, B + 1.2, B + 11, 2), y, y + M, { style: 'blueGlass', color: ['#7fa2b4', '#93b4c0', '#a9c4cb'][k % 3] }); if (k === n - 1) { q.f.cap(cut(x, dz, B, B + 10, 2), y + M, '#9fb0b5'); q.m.box(x, y + M, dz, 9, 5, 12, '#a9b8bd'); }
    }
    q.block(box(0, 0, 66, 34), 7, 300); q.block(box(-21, 0, 22, 34), -3, 8); q.block(box(21, 0, 22, 34), -3, 8); return q.done();
}

/** Two "corncobs": petal balconies above a parking spiral. */
function marina(kit) {
    const q = model(kit), N = 16, R = 16.6, seg = 128, ring = Array.from({ length: seg }, (_, i) => { const a = i / seg * Math.PI * 2, p = Math.abs(Math.sin(a * N / 2)); return [Math.cos(a), Math.sin(a), 13.7 + (R - 13.7) * Math.sqrt(p)]; });
    const slab = new THREE.BufferGeometry(), v = [], n = [], idx = [], c = []; for (const [i, y] of [0, .28, 1.25].entries()) for (const [x, z, r] of ring) { v.push(x * r, y, z * r); n.push(x, 0, z); const g = i === 2 ? .8 : 1; c.push(g, g * .97, g * .9); }
    for (const l of [0, 1]) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; idx.push(l * seg + i, (l + 1) * seg + i, l * seg + j, l * seg + j, (l + 1) * seg + i, (l + 1) * seg + j); }
    const k = v.length / 3; v.push(0, 0, 0); n.push(0, -1, 0); c.push(.62, .6, .56); for (const [x, z, r] of ring) { v.push(x * r, 0, z * r); n.push(0, -1, 0); c.push(.62, .6, .56); } for (let i = 0; i < seg; i++) idx.push(k, k + 1 + i, k + 1 + (i + 1) % seg);
    slab.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); slab.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); slab.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); slab.setIndex(idx);
    const all = new THREE.InstancedMesh(slab, new THREE.MeshStandardMaterial({ vertexColors: true, color: '#cfc7b6', roughness: .85, side: THREE.DoubleSide, envMapIntensity: .5 }), 2 * 60), M = new THREE.Matrix4(); let t = 0;
    for (const x of [-30.4, 30.4]) {
        for (let f = 0; f < 19; f++) all.setMatrixAt(t++, M.makeTranslation(x, 5 + f * 2.75, 0)); for (let f = 0; f < 41; f++) all.setMatrixAt(t++, M.makeTranslation(x, 62 + f * 2.85, 0));
        q.b.cyl(x, 0, 0, 5.6, 5.6, 186, '#b9b1a0', 20); q.g.cyl(x, 62, 0, 12.4, 12.4, 117, '#3e4a50', 32); q.b.cyl(x, 5, 0, 7, 7, 53, '#6f6a60', 20); q.b.cyl(x, 178, 0, 13.6, 13.6, 1, '#cfc7b6', 40); q.b.cyl(x, 58, 0, 12, 12, 1, '#b9b1a0', 32);
        for (let i = 0; i < N; i++) { const a = (i + .5) / N * Math.PI * 2; q.b.box(x + Math.cos(a) * 13, 0, Math.sin(a) * 13, .8, 179, .8, '#c4bcab'); } q.block(ngon(x, 0, 14, 14), -3, 180);
    }
    all.count = t; all.instanceMatrix.needsUpdate = true; all.userData.noCollision = true; all.castShadow = all.receiveShadow = true; kit.group.add(all); return q.done();
}

function wrigley(kit) {
    const q = model(kit), W = '#f3efe4', o = { style: 'beaux', color: W, roofColor: '#cfcabd' }; q.tier([-20, -2, 20, -2, 20, 26, 4, 30, -20, 20], 0, 66, o); q.tier(box(3, 12, 15, 15), 66, 108, { ...o, floor: 5 }); q.tier(ngon(3, 12, 6.6, 8, Math.PI / 8), 108, 119, o); q.b.lathe([[6, 119], [5, 122], [3, 125], [2.6, 129], [.4, 133]], 3, 0, 12, 16, W); q.m.cyl(3, 133, 12, .16, .06, 6, '#c9b26a', 6);
    for (const y of [3, 14]) q.b.box(1, y === 3 ? 48 : 52, -3, 5, 1.6, 7, W);
    for (const [x, z, r] of [[3, 19.7, 0], [10.7, 12, Math.PI / 2], [3, 4.3, Math.PI], [-4.7, 12, -Math.PI / 2]]) q.signs.board('clock', x, 94, z, 6.6, 6.6, r, { aspect: 1, px: 128, draw: (g, w, h) => { g.fillStyle = '#f3efe4'; g.fillRect(0, 0, w, h); g.beginPath(); g.arc(w / 2, h / 2, w * .47, 0, 7); g.fillStyle = '#fbf8ee'; g.fill(); g.lineWidth = w * .03; g.strokeStyle = '#3b3a34'; g.stroke(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * w * .36, h / 2 + Math.sin(a) * w * .36); g.lineTo(w / 2 + Math.cos(a) * w * .43, h / 2 + Math.sin(a) * w * .43); g.stroke(); } g.lineWidth = w * .04; g.beginPath(); g.moveTo(w * .36, h * .3); g.lineTo(w / 2, h / 2); g.lineTo(w * .74, h * .42); g.stroke(); } });
    return q.done();
}

function tribune(kit) {
    const q = model(kit), c = '#cbc1ab', o = { style: 'deco', color: c, roofColor: '#a59d8c' }; q.tier(cut(0, 0, 38, 38, 5), 0, 98, o); q.tier(ngon(0, 0, 13.5, 8, Math.PI / 8), 98, 129, { ...o, style: 'lancet', floor: 15 }); q.tier(ngon(0, 0, 9, 8, Math.PI / 8), 129, 137, o);
    for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4, x = Math.cos(a), z = Math.sin(a); q.b.box(x * 19, 90, z * 19, 2.2, 28, 2.2, c, -a); q.b.cyl(x * 19, 118, z * 19, 1.5, .1, 7, c, 4); for (let k = 0; k < 4; k++) q.b.beam([x * 19, 100 + k * 5, z * 19], [x * 13.6, 107 + k * 6, z * 13.6], .9, 1.2, c); q.b.box(x * 13.6, 98, z * 13.6, 1.4, 38, 1.4, c, -a); q.b.cyl(x * 13.6, 136, z * 13.6, .9, .1, 5, c, 4); q.b.cyl(x * 9, 137, z * 9, .6, .1, 4, c, 4); }
    q.b.cyl(0, 0, 0, 5, 5, 1, c); q.b.box(0, 0, 19.3, 9, 14, 1.4, '#b7ad98'); q.g.box(0, 0, 20.1, 5, 10, .2, '#2c3134'); return q.done();
}

function carbide(kit) {
    const q = model(kit), o = { style: 'deco', color: '#2f4a40', roofColor: '#33463d' }, gold = '#c9a03f'; q.tier(box(0, 0, 28, 34), 0, 8, { style: 'deco', color: '#1d2422' }); q.tier(box(0, 0, 28, 34), 8, 95, o); q.tier(box(0, 0, 16, 16), 95, 138, o); q.tier(box(0, 0, 11, 11), 138, 146, o);
    for (const [w, y] of [[28.6, 94], [16.5, 137], [11.5, 145]]) q.m.at(0, y, 0, 0, m => m.prism(box(0, 0, w, w === 28.6 ? 34.6 : w), 0, 1.4, gold)); q.m.lathe([[4.4, 146], [4.2, 149], [2.6, 151.5], [.5, 153]], 0, 0, 0, 12, gold); q.m.cyl(0, 153, 0, .3, .05, 7, gold, 6); return q.done();
}

function boardOfTrade(kit) {
    const q = model(kit), c = '#c2b8a4', o = { style: 'deco', color: c, roofColor: '#9f9685' }; q.tier(box(0, 0, 56, 90), 0, 38, o); q.tier(box(-20, -27, 16, 34), 38, 72, o); q.tier(box(20, -27, 16, 34), 38, 72, o); q.tier(box(0, -20, 26, 46), 38, 150, o); q.tier(box(0, -20, 20, 34), 150, 163, o);
    q.b.hip(0, 163, -20, 20, 34, 16, '#6f8b7f', 0, .3, 0); q.m.cyl(0, 179, -20, .9, .7, 1.2, '#c4ccce', 8); q.m.cyl(0, 180.2, -20, .9, .5, 5.4, '#c9d1d3', 10); q.m.sphere(0, 186.4, -20, .7, '#c9d1d3', 10);
    q.tier(box(0, 26, 52, 34), 38, 96, { style: 'blueGlass', color: '#8ba2ad' }); q.b.box(0, 58, -43.4, 9, 11, 1, c);
    q.signs.board('clock', 0, 63.5, -43.95, 6, 6, Math.PI, { aspect: 1, px: 96, draw: (g, w, h) => { g.fillStyle = '#c2b8a4'; g.fillRect(0, 0, w, h); g.beginPath(); g.arc(w / 2, h / 2, w * .45, 0, 7); g.fillStyle = '#2c2b27'; g.fill(); g.strokeStyle = '#e8d9a8'; g.lineWidth = 3; g.stroke(); g.beginPath(); g.moveTo(w * .5, h * .18); g.lineTo(w / 2, h / 2); g.lineTo(w * .7, h * .6); g.stroke(); } });
    q.g.box(0, 0, -45.1, 14, 10, .3, '#2f373a'); q.signs.board('CHICAGO BOARD OF TRADE', 0, 12, -45.1, 22, 1.6, Math.PI, { bg: '#b8ae99', fg: '#3b3830' }); return q.done();
}

/** The sliced, diamond-topped office tower at Michigan and Randolph. */
function crain(kit) {
    const q = model(kit), W = 32, D = 28, a = W / 2, b = D / 2, y = 128, o = { style: 'terra', color: '#e7e8e6', floor: 3.8, bay: 8 }; q.tier(box(0, 0, W, D), 0, y, { ...o, roof: false });
    const T = 177, face = (p, c = '#9fc0cc') => q.g.face(p, c); // low at the south-east corner, high at the north-west
    face([[a, y + 26, -b], [-a, T, -b], [-a, y + 26, b]]); face([[a, y + 26, -b], [-a, y + 26, b], [a, y + 2, b]]);
    face([[a, y, -b], [-a, y, -b], [-a, T, -b], [a, y + 26, -b]], '#b9cdd3'); face([[-a, y, -b], [-a, y, b], [-a, y + 26, b], [-a, T, -b]], '#b9cdd3'); face([[-a, y, b], [a, y, b], [a, y + 2, b], [-a, y + 26, b]], '#b9cdd3'); face([[a, y, b], [a, y, -b], [a, y + 26, -b], [a, y + 2, b]], '#b9cdd3');
    for (let i = 1; i < 12; i++) { const t = i / 12, z = q.b; z.beam([a * (1 - 2 * t), y + 26 + (T - y - 26) * t, -b], [-a, y + 26 + (T - y - 26) * t, b - D * t], .8, .5, '#f0f0ec'); z.beam([a, y + 2 + 24 * t, b - D * t], [a - W * t, y + 2 + 24 * t, b], .8, .5, '#f0f0ec'); } return q.done();
}

function prudential(kit) {
    const q = model(kit), o = { style: 'deco', color: '#a9a5a0', roofColor: '#85817b' }; q.tier(box(0, 0, 42, 42), 0, 210, o); q.tier(cut(0, 0, 36, 36, 6), 210, 235, o); q.tier(cut(0, 0, 28, 28, 6), 235, 255, o);
    q.b.at(0, 255, 0, Math.PI / 4, b => b.hip(0, 0, 0, 20, 20, 26, '#8f9ba1', 0, 0, 0)); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { q.b.beam([-13 + k * 2, 222 + k * 9, s * (18.4 - k * 2.4)], [0, 236 + k * 9, s * (18.4 - k * 2.4)], 1, 1, '#d6d3cc').beam([13 - k * 2, 222 + k * 9, s * (18.4 - k * 2.4)], [0, 236 + k * 9, s * (18.4 - k * 2.4)], 1, 1, '#d6d3cc'); } q.m.cyl(0, 278, 0, 1, .15, 25, '#dadcdc', 8); return q.done();
}
function onePrudential(kit) { const q = model(kit); q.tier(box(0, 0, 66, 24), 0, 164, { style: 'deco', color: '#bdb6a8', bay: 1.8 }); q.tier(box(0, 0, 46, 14), 164, 183, { style: 'precast', color: '#b1aa9c' }); mast(q, 0, 0, 183, 278, .8); q.signs.board('PRUDENTIAL', 0, 173, 7.3, 26, 4.4, 0, { bg: '#b1aa9c', fg: '#27303a' }); return q.done(); }
/** Three curving wings of dark glass. */
function lakePoint(kit) {
    const q = model(kit), ring = []; for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2, r = 12 + 16 * Math.pow(Math.abs(Math.cos(a * 1.5)), 1.4); ring.push(Math.cos(a) * r, Math.sin(a) * r); } q.tier(ring, 8, 190, { style: 'bronze', color: '#5b5146', bay: 2 }); q.tier(box(0, 0, 54, 52), 0, 8, { style: 'plain', color: '#8f5c45' }); q.b.cyl(0, 190, 0, 10, 10, 7, '#3b352e', 24); return q.done();
}
function theatre(kit) {
    const q = model(kit), T = '#efe6d2', o = { style: 'terra', color: '#e6dcc6' }; q.tier(box(0, 0, 26, 20), 0, 28, { ...o, style: 'plain', color: '#a58a72' }); const x = -13.1;       // the front faces State Street, west
    q.b.box(x - .2, 0, 0, .8, 30, 20, T); q.g.box(x - .7, 8, 0, .3, 14, 13, '#5c6f78'); q.b.at(x - .8, 21, 0, -Math.PI / 2, b => { for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI, c = (k + 1) / 14 * Math.PI; b.beam([Math.cos(a) * 7.4, Math.sin(a) * 6.6, 0], [Math.cos(c) * 7.4, Math.sin(c) * 6.6, 0], 1.3, 1, '#f6efe0'); } });
    for (const s of [-1, 1]) { q.b.box(x - .8, 0, s * 9, 1, 27, 2.4, '#f6efe0'); } q.b.box(x - .6, 28.4, 0, 1.8, 1.4, 21, '#f6efe0');
    q.b.box(x - 3.2, 4.6, 0, 5.6, 2.4, 16, '#a3221f'); q.l.box(x - 3.2, 4.5, 0, 5.4, .12, 15.6, '#ffe6a8'); q.signs.board('CHICAGO', x - 6.05, 5.8, 0, 14.5, 2, -Math.PI / 2, { bg: '#a3221f', fg: '#fff3c9', lit: true });
    q.b.box(x - 2.4, 8.6, -9.4, 2.2, 19, .9, '#a3221f'); for (const s of [0, Math.PI]) [...'CHICAGO'].forEach((c, i) => q.signs.board(c, x - 2.4, 25.8 - i * 2.55, -9.4 + (s ? -.47 : .47), 1.9, 2.4, s, { aspect: .8, px: 64, bg: '#a3221f', fg: '#fff3c9', lit: true })); return q.done();
}
/** Joliet limestone survivors of the 1871 fire. */
function waterTower(kit) {
    const q = model(kit), c = '#d8cba6', turret = (x, z, y, h, r) => { q.b.cyl(x, y, z, r, r, h, c, 8); q.b.cyl(x, y + h, z, r * 1.25, r * 1.25, .5, c, 8); q.b.cyl(x, y + h + .5, z, r * .9, .05, r * 2.6, '#b9ac88', 8); }; q.tier(box(0, 0, 12, 12), 0, 7, { style: 'stoneArch', color: c }); q.tier(box(0, 0, 9, 9), 7, 13, { style: 'stoneArch', color: c }); q.b.cyl(0, 13, 0, 2.9, 2.6, 23, c, 8); q.b.cyl(0, 36, 0, 3.4, 3.4, 1.4, c, 8); q.g.cyl(0, 37.4, 0, 2.1, 2.1, 3, '#5a6a6c', 8); q.b.cyl(0, 40.4, 0, 2.7, .1, 6.6, '#6f9a8d', 8);
    for (const x of [-1, 1]) for (const z of [-1, 1]) { turret(x * 6, z * 6, 0, 9, .8); turret(x * 4.5, z * 4.5, 7, 8, .6); } return q.done();
}
function pumping(kit) { const q = model(kit), c = '#d2c5a1'; q.tier(box(0, 0, 40, 30), 0, 9, { style: 'stoneArch', color: c, floor: 7 }); q.tier(box(-14, 0, 12, 32), 0, 13, { style: 'stoneArch', color: c, floor: 7 }); for (const x of [-20, -8, 20]) for (const z of [-15, 15]) { q.b.cyl(x, 0, z, 1, 1, x < 0 ? 15 : 11, c, 8); q.b.cyl(x, x < 0 ? 15 : 11, z, 1.1, .05, 2.6, '#b2a581', 8); } q.b.cyl(8, 9, 0, 1.6, 1.3, 16, c, 10); return q.done(); }

export default [
    mark('willis', 'Willis Tower', 'Nine bundled square tubes, 442 meters to the roof. Fazlur Khan’s “bundled tube” made this the tallest building in the world from 1974 to 1998, when it was the Sears Tower.', willis, { radius: 60 }),
    mark('hancock', '875 North Michigan Avenue', 'The former John Hancock Center, 344 meters. The X-braces on the outside carry the wind, so the tapering tube needed about half the steel of an ordinary frame its size.', hancock, { radius: 56 }),
    mark('trump', '401 North Wabash', 'A stepped glass tower finished in 2009. Its setbacks pick up the heights of its neighbors, starting with the cornice of the Wrigley Building.', trump),
    mark('aon', 'Aon Center', 'A plain white shaft, 346 meters tall. Its first skin of thin Carrara marble bowed and was replaced panel by panel with granite around 1991.', aon, { radius: 44 }),
    mark('stRegis', 'The St. Regis Chicago', 'Jeanne Gang’s three joined towers are stacks of frustums: every twelve floors the plan swells or shrinks. At 363 meters it is the third-tallest building in the city.', stRegis, { radius: 46 }),
    mark('marinaCity', 'Marina City', 'Bertrand Goldberg’s twin “corncobs” of 1964: sixteen petals per floor, and the lowest nineteen floors a spiral parking ramp.', marina, { radius: 52 }),
    mark('wrigley', 'Wrigley Building', 'White glazed terra cotta that grows lighter as it rises, completed in 1924 at the north end of the Michigan Avenue bridge.', wrigley, { radius: 40 }),
    mark('tribune', 'Tribune Tower', 'The Gothic winner of the newspaper’s famous 1922 competition, crowned with flying buttresses.', tribune, { radius: 32 }),
    mark('carbide', 'Carbide & Carbon Building', 'Dark green terra cotta with a gold-leaf top, 1929. The popular story says it was drawn to look like a Champagne bottle.', carbide, { radius: 30 }),
    mark('boardOfTrade', 'Chicago Board of Trade', 'The end of the LaSalle Street canyon. Ceres, the goddess of grain, stands on the roof without a face: in 1930 nobody expected a neighbor tall enough to notice.', boardOfTrade, { radius: 60 }),
    mark('crain', 'Crain Communications Building', 'The sliced diamond at Michigan and Randolph, 1984.', crain, { radius: 30 }),
    mark('twoPrudential', 'Two Prudential Plaza', 'Chevron setbacks and a rotated pyramid with a spire, 303 meters.', prudential, { radius: 32 }),
    placed(sites.onePrudential, 'One Prudential Plaza', '', onePrudential),
    mark('lakePoint', 'Lake Point Tower', 'Three curving wings of dark glass from 1968, the only skyscraper east of DuSable Lake Shore Drive.', lakePoint, { radius: 44 }),
    mark('chicagoTheatre', 'The Chicago Theatre', 'A 1921 movie palace whose terra cotta arch borrows from the Arc de Triomphe.', theatre, { radius: 32 }),
    mark('waterTower', 'Chicago Water Tower', 'Built in 1869 of Joliet limestone. It hid a tall standpipe that evened out the pump strokes, and it survived the Great Fire of 1871.', waterTower, { radius: 22 }),
    placed(sites.pumpingStation, 'Chicago Avenue Pumping Station', '', pumping)
];
