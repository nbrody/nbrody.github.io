/** Stearns Wharf on its mapped outline: sloping timber deck, piles, railings, lamps, and the dolphin fountain at its foot. */
import * as THREE from 'three';
import { decodeLine, pointInRing } from '../../../city/data.js';
import { Model, lettering } from '../kit.js';

export const DECK = 5.3, WHARF = 'w37312248';
/** Shore end of the deck and the direction out to sea, in city meters. */
const FOOT = [868, 990], OUT = [.79, .613], RAMP = 78, SHORE = 3.95;
const along = (x, z) => (x - FOOT[0]) * OUT[0] + (z - FOOT[1]) * OUT[1], deckY = (x, z) => { const t = Math.max(0, Math.min(1, along(x, z) / RAMP)); return SHORE + (DECK - SHORE) * t; };

function planks() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 16; i++) { const v = 118 + r() * 46; g.fillStyle = `rgb(${v * 1.02 | 0},${v * .93 | 0},${v * .8 | 0})`; g.fillRect(0, i * 32, 512, 32); for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${r() < .5 ? '50,40,30' : '220,210,190'},${.05 + r() * .1})`; g.fillRect(r() * 512, i * 32 + r() * 30, 40 + r() * 200, 1); } g.fillStyle = 'rgba(25,20,16,.75)'; g.fillRect(0, i * 32, 512, 2); const j = r() * 512 | 0; g.fillRect(j, i * 32, 2, 32); g.fillStyle = 'rgba(30,25,22,.6)'; for (const q of [14, 270]) { g.fillRect(q, i * 32 + 8, 3, 3); g.fillRect(q, i * 32 + 22, 3, 3); } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** The generic street furniture stands on the seabed here: take the wharf's points and plank roads out of its hands. */
export function claimWharf(world, doc) {
    const a = doc.areas.find(q => q.i === WHARF); if (!a) return; const p = decodeLine(a.p), on = q => pointInRing(p, q.x / 10, q.z / 10); world.wharfPoints = doc.points.filter(on); doc.points = doc.points.filter(q => !on(q)); doc.roads = doc.roads.filter(r => !(r.n === 'Stearns Wharf' && r.s === 'wood'));
}

function build(kit) {
    const { world, field } = kit, m = new Model(kit), area = world.doc.areas.find(a => a.i === WHARF); if (!area) return; const p = decodeLine(area.p), n = p.length / 2, o = kit.origin;
    // Deck: fine triangles so the slope near the shore is smooth. Planks run across the direction of travel.
    const V = []; for (let i = 0; i < n; i++) V.push(new THREE.Vector2(p[2 * i], p[2 * i + 1])); if (THREE.ShapeUtils.isClockWise(V)) V.reverse();
    const cut = []; for (let i = 0; i < V.length; i++) { const a = V[i], b = V[(i + 1) % V.length], L = a.distanceTo(b), k = Math.max(1, Math.ceil(L / 14)); for (let j = 0; j < k; j++) cut.push(a.clone().lerp(b, j / k)); }
    const pos = [], uv = [], idx = [], add = (x, z) => { pos.push(x - o.x, deckY(x, z) - o.y, z - o.z); uv.push(((x - FOOT[0]) * OUT[1] - (z - FOOT[1]) * OUT[0]) / 4.5, along(x, z) / 4.5); return pos.length / 3 - 1; };
    const level = clip(p, (x, z) => along(x, z) - RAMP), L2 = []; for (let i = 0; i < level.length; i += 2) L2.push(new THREE.Vector2(level[i], level[i + 1])); if (THREE.ShapeUtils.isClockWise(L2)) L2.reverse(); const base = L2.map(q => add(q.x, q.y)); for (const t of THREE.ShapeUtils.triangulateShape(L2, [])) idx.push(base[t[0]], base[t[2]], base[t[1]]);
    let last = null; for (let t = 1; t <= RAMP; t += (RAMP - 1) / 20) { const e = edges(p, t - .01); if (!e) continue; const k = [add(...e[0]), add(...e[1])]; if (last) idx.push(last[0], k[0], k[1], last[0], k[1], last[1]); last = k; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const deck = m.mesh(g, new THREE.MeshStandardMaterial({ map: planks(), roughness: .95, side: THREE.DoubleSide, envMapIntensity: .4 })); deck.castShadow = true;
    // Fascia, bull rail and railing around the edge, open at the shore.
    const R = '#7d6a54', D = '#5f5142'; for (let i = 0; i < cut.length; i++) {
        const a = cut[i], b = cut[(i + 1) % cut.length]; if (along(a.x, a.y) < 9 && along(b.x, b.y) < 9) continue; const ya = deckY(a.x, a.y) - o.y, yb = deckY(b.x, b.y) - o.y, A = [a.x - o.x, ya, a.y - o.z], B = [b.x - o.x, yb, b.y - o.z], L = Math.hypot(B[0] - A[0], B[2] - A[2]), up = (q, h) => [q[0], q[1] + h, q[2]];
        m.quad(up(A, -.65), up(B, -.65), up(B, .02), up(A, .02), D); const bar = (h, w, t) => { const rot = -Math.atan2(B[2] - A[2], B[0] - A[0]), G = new THREE.BoxGeometry(L, w, t); G.rotateZ(Math.atan2(yb - ya, L)); G.rotateY(rot); G.translate((A[0] + B[0]) / 2, (ya + yb) / 2 + h, (A[2] + B[2]) / 2); m.geo(G, R); }; bar(.16, .26, .28); bar(.72, .09, .06); bar(1.1, .08, .2);
        const k = Math.max(1, Math.round(L / 2.4)); for (let j = 0; j < k; j++) { const t = j / k; m.box(A[0] + (B[0] - A[0]) * t, ya + (yb - ya) * t, A[2] + (B[2] - A[2]) * t, .14, 1.12, .14, R); } kit.solids.segment(a.x, a.y, b.x, b.y, 0, DECK + 1.1);
    }
    // Walkable surface: a level area beyond the ramp, a sloping strip before it.
    const far = clip(p, (x, z) => along(x, z) - RAMP + 1); kit.decks.area(far, DECK); const c0 = center(p, 6), c1 = center(p, RAMP); kit.decks.strip(new Float32Array([...c0, ...c1]), new Float32Array([deckY(...c0), DECK]), 15);
    // Piles in bents under the deck.
    const spots = []; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const q of V) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.y); z1 = Math.max(z1, q.y); } for (let x = x0 + 1; x < x1; x += 4.6) for (let z = z0 + 1; z < z1; z += 4.6) if (pointInRing(p, x, z) && field.at(x, z) < deckY(x, z) - 1) spots.push([x, z]);
    const pile = new THREE.InstancedMesh(new THREE.CylinderGeometry(.2, .24, 1, 7, 1, true).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: '#4f4438', roughness: 1 }), spots.length), M = new THREE.Matrix4(); spots.forEach(([x, z], i) => { const b = Math.max(-11, field.at(x, z) - 1), y = deckY(x, z) - .3; M.makeScale(1, y - b, 1); M.setPosition(x - o.x, b - o.y, z - o.z); pile.setMatrixAt(i, M); }); pile.frustumCulled = false; kit.group.add(pile);
    // Lamps, benches and bins at their mapped places on the wharf.
    for (const q of world.wharfPoints || []) { const x = q.x / 10, z = q.z / 10; if (!pointInRing(p, x, z)) continue; const X = x - o.x, Z = z - o.z, Y = deckY(x, z) - o.y; if (q.k === 'street_lamp') m.lamp(X, Y, Z, 4.4, '#3a4a42'); else if (q.v === 'bench') { m.box(X, Y + .42, Z, 1.7, .06, .45, '#8a7355', { rot: .66 }); m.box(X - .5, Y, Z - .35, .08, .44, .4, '#333', { rot: .66 }); m.box(X + .5, Y, Z + .35, .08, .44, .4, '#333', { rot: .66 }); } else if (q.v === 'waste_basket') m.cyl(X, Y, Z, .28, .3, .95, '#6d5a45', { n: 8 }); else if (q.v === 'binoculars') { m.cyl(X, Y, Z, .1, .07, 1.2, '#7c858a', { n: 6, bucket: 'gloss' }); m.box(X, Y + 1.2, Z, .3, .28, .42, '#7c858a', { bucket: 'gloss' }); } }
    // Entrance board over the roadway.
    const b0 = center(p, 13), px = -OUT[1], pz = OUT[0], rot = Math.atan2(-OUT[0], -OUT[1]), sy = deckY(...b0) - o.y; for (const s of [-6.4, 6.4]) m.box(b0[0] + px * s - o.x, sy, b0[1] + pz * s - o.z, .36, 5.4, .36, '#5a4633'); m.box(b0[0] - o.x, sy + 4.7, b0[1] - o.z, 13.6, .3, .36, '#5a4633', { rot }); m.box(b0[0] - o.x, sy + 3.45, b0[1] - o.z, 9, 1.15, .16, '#4a3a2b', { rot });
    for (const [f, d] of [[1, 0], [-1, Math.PI]]) m.sign(b0[0] - o.x + Math.sin(rot + d) * .1, sy + 3.5, b0[1] - o.z + Math.cos(rot + d) * .1, 8.6, 1.05, lettering(f > 0 ? 'STEARNS WHARF' : 'SANTA BARBARA', { color: '#f1e3bd', size: .66, spacing: .08 }), { rot: rot + d, px: 90 }); m.finish();
}
/** The deck's two edges at distance t from the shore, left and right of someone walking out. */
function edges(p, t) {
    const hit = []; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const a = along(p[j], p[j + 1]) - t, b = along(p[i], p[i + 1]) - t; if (a * b < 0) { const k = a / (a - b); hit.push([p[j] + (p[i] - p[j]) * k, p[j + 1] + (p[i + 1] - p[j + 1]) * k]); } }
    if (hit.length < 2) return null; const side = q => (q[0] - FOOT[0]) * OUT[1] - (q[1] - FOOT[1]) * OUT[0]; hit.sort((a, b) => Math.abs(side(a)) - Math.abs(side(b))); return hit.slice(0, 2).sort((a, b) => side(a) - side(b));
}
function center(p, t) { const e = edges(p, t); return e ? [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2] : [FOOT[0] + OUT[0] * t, FOOT[1] + OUT[1] * t]; }
function clip(p, f) { const o = []; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const a = f(p[j], p[j + 1]), b = f(p[i], p[i + 1]); if (a * b < 0) { const k = a / (a - b); o.push(p[j] + (p[i] - p[j]) * k, p[j + 1] + (p[i + 1] - p[j + 1]) * k); } if (b >= 0) o.push(p[i], p[i + 1]); } return new Float32Array(o); }

/** Leaping dolphin along a curve; everything in bronze. */
function dolphin(m, x, y, z, az, s, tilt = 0) {
    const K = [[-1.25, .1, .03], [-1, .42, .09], [-.6, .86, .2], [-.1, 1.12, .29], [.4, 1.12, .29], [.85, .86, .2], [1.08, .66, .12], [1.35, .5, .05]], c = Math.cos(az), q = Math.sin(az), P = (a, h, b = 0) => [x + (a * c + b * q) * s, y + h * s * (1 + tilt), z + (-a * q + b * c) * s], rings = K.map(([a, h, r], i) => { const p0 = K[Math.max(0, i - 1)], p1 = K[Math.min(K.length - 1, i + 1)], t = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); return Array.from({ length: 9 }, (_, k) => { const u = k / 8 * 6.2832; return P(a - Math.sin(t) * Math.cos(u) * r, h + Math.cos(t) * Math.cos(u) * r, Math.sin(u) * r * .85); }); });
    const tri = [], T = (...v) => tri.push(...v.flat()); for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < 8; k++) T(rings[i][k], rings[i + 1][k], rings[i + 1][k + 1], rings[i][k], rings[i + 1][k + 1], rings[i][k + 1]);
    T(P(-.1, 1.36), P(.28, 1.4), P(-.28, 1.78)); for (const b of [-1, 1]) { T(P(.45, .95, .2 * b), P(.7, .85, .16 * b), P(.2, .55, .6 * b)); T(P(-1.2, .12), P(-1.1, .25), P(-1.62, .02, .42 * b)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); g.computeVertexNormals(); m.geo(g, '#7d9c90', { bucket: 'gloss' });
}

/** Flags drawn on small canvases: the United States and California. */
const stars = (g, w, h) => {
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f2eee4' : '#a8322d'; g.fillRect(0, i * h / 13, w, h / 13 + 1); }
    g.fillStyle = '#2b3a66'; g.fillRect(0, 0, w * .4, h * 7 / 13); g.fillStyle = '#f2eee4';
    for (let j = 0; j < 9; j++) for (let i = j % 2; i < 11; i += 2) g.fillRect(w * .4 * (i + 1) / 12 - 1.5, h * 7 / 13 * (j + 1) / 10 - 1.5, 3, 3);
};
const bear = (g, w, h) => {
    g.fillStyle = '#f2eee2'; g.fillRect(0, 0, w, h); g.fillStyle = '#a8322d'; g.fillRect(0, h * .84, w, h * .16);
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = h * (i % 2 ? .04 : .1); g.lineTo(w * .16 + r * Math.cos(a), h * .2 + r * Math.sin(a)); } g.fill();
    g.fillStyle = '#6b4a32'; g.beginPath(); g.ellipse(w * .52, h * .42, w * .15, h * .12, 0, 0, 7); g.ellipse(w * .36, h * .42, w * .05, h * .07, 0, 0, 7); g.fill();
    for (const x of [.42, .48, .58, .64]) g.fillRect(w * x - 4, h * .44, 9, h * .2); g.fillStyle = '#4f6b3a'; g.fillRect(w * .32, h * .63, w * .4, h * .04);
};

function fountain(kit) {
    const m = new Model(kit), S = '#cbbfa8', top = 1.1; m.lathe(0, -.6, 0, [[4.4, 0], [4.4, 1.05], [4.7, 1.1], [4.7, 1.3], [3.9, 1.3], [3.8, .7]], S, { n: 32 }); m.cyl(0, .2, 0, 3.95, 3.95, .32, '#4d8a90', { n: 32, bucket: 'gloss' }); m.lathe(0, .2, 0, [[1.5, 0], [1.3, .5], [.7, 1.2], [.6, 2]], '#8d8370', { n: 10 });
    dolphin(m, .1, top, .3, .5, 1.75); dolphin(m, -.4, top + .5, -.2, 2.7, 1.6, .2); dolphin(m, .3, top + 1.15, -.1, 4.6, 1.5, .35);
    // Sprays.
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; for (let k = 0; k < 5; k++) { const t = k / 5, u = (k + 1) / 5, f = v => [Math.cos(a) * (3.6 - 2.4 * v), .55 + 5.2 * v * (1 - v), Math.sin(a) * (3.6 - 2.4 * v)]; m.bar(f(t), f(u), .025, '#e8f3f4', { n: 3, bucket: 'gloss' }); } }
    m.solid(0, 0, 8.4, 8.4, -2, .8); for (const s of [-1, 1]) { const x = s * 9.5, z = 4; m.cyl(x, 0, z, .09, .05, 10.5, '#d9dadb', { n: 8, bucket: 'gloss' }); m.ball(x, 10.6, z, .12, '#c9a24a', { n: 8, bucket: 'gloss' }); m.sign(x + 1.42, 9.05, z, 2.7, 1.55, s < 0 ? stars : bear, { px: 90 }); m.sign(x + 1.42, 9.05, z - .01, 2.7, 1.55, s < 0 ? stars : bear, { px: 90, rot: Math.PI }); } m.finish();
}

export const wharf = { name: 'Stearns Wharf', at: [34.40987, -119.6861], heading: 0, y: 0, replaces: [WHARF], build };
export const dolphins = { name: 'Dolphin Fountain', at: [34.41205, -119.68902], heading: 135, radius: 16, type: 'landmark', build: fountain, description: 'Leaping bronze dolphins by the local artist Bud Bottoms, made for the city\'s two hundredth birthday in the 1980s. The formal name is the Bicentennial Friendship Fountain. Copies stand in several of Santa Barbara\'s sister cities. Behind it is the entrance to Stearns Wharf.' };
