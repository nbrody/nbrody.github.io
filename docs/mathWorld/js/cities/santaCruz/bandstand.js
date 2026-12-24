/**
 * What every music venue needs: a local frame, walls with doors one can walk through, instruments, a crowd's wardrobe,
 * and stage lighting for rooms the sun does not reach. The venues in landmarks/ put these together.
 */
import * as THREE from 'three';
import { plainDepth } from '../../city/depth.js';
import { Batch, lerp, rgb, shade } from './kit.js';
import { DYES, MOVES, Puppets } from './puppets.js';

export const random = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** A building's own frame: u along its front, v from the street inward, y above its floor. */
export class Site {
    constructor(x, z, rot, y) { this.x = x; this.z = z; this.rot = rot; this.y = y; this.c = Math.cos(rot); this.s = Math.sin(rot); }
    at(u, v) { return [this.x + u * this.c + v * this.s, this.z - u * this.s + v * this.c]; }
    to(x, z) { const dx = x - this.x, dz = z - this.z; return [dx * this.c - dz * this.s, dx * this.s + dz * this.c]; }
    /** Compass bearing of a direction in this frame. */
    bearing(du, dv) { return Math.atan2(du * this.c + dv * this.s, du * this.s - dv * this.c) * 180 / Math.PI; }
    within(x, z, boxes) { const [u, v] = this.to(x, z); return boxes.some(([u0, v0, u1, v1]) => u > u0 && u < u1 && v > v0 && v < v1); }
    /** Flatten the surveyed ground under the given boxes. */
    level(world, boxes, y = this.y - .02) { const { h, cols, rows, cell, x0, z0 } = world.field; for (const [u0, v0, u1, v1] of boxes) { const P = [this.at(u0, v0), this.at(u1, v0), this.at(u1, v1), this.at(u0, v1)], X = P.map(p => p[0]), Z = P.map(p => p[1]); for (let j = Math.max(0, Math.floor((Math.min(...Z) - z0) / cell)); j < rows && z0 + j * cell < Math.max(...Z) + cell; j++) for (let i = Math.max(0, Math.floor((Math.min(...X) - x0) / cell)); i < cols && x0 + i * cell < Math.max(...X) + cell; i++) if (this.within(x0 + i * cell, z0 + j * cell, [[u0, v0, u1, v1]])) h[j * cols + i] = y; } }
    /** Run fn with every batch moved into this frame. */
    frame(batches, fn) { const go = i => i === batches.length ? fn() : batches[i].at(this.x, this.y, this.z, this.rot, () => go(i + 1)); go(0); }
    /** Sign painter in this frame; rot 0 faces +v. */
    signs(signs) { return (text, u, v, y, w, h, rot, o) => { const [x, z] = this.at(u, v); signs.board(text, x, this.y + y, z, w, h, this.rot + rot, o); }; }
}

/** Remove measured trees that stand inside these boxes. */
export function clearTrees(T, site, boxes) { const keep = []; for (let i = 0; i < T.n; i++) if (!site.within(T.x[i], T.z[i], boxes)) keep.push(i); if (keep.length === T.n) return T; const out = { n: keep.length }; for (const k of ['x', 'z', 'h', 'r', 'sp', 'seed']) { out[k] = new T[k].constructor(keep.length); keep.forEach((i, j) => { out[k][j] = T[k][i]; }); } return out; }

const MAX = 8;
/**
 * Lighting for a room: colored point lights that can change with the beat, computed per pixel. The sun plays no part.
 * lights: [{ at: [u, v, y], color, power, reach, pulse?: (beat) => [color, strength] }]
 */
export class Club {
    constructor(site, lights, ambient = '#3a3340') {
        this.lights = lights.slice(0, MAX); const P = [], C = [], K = []; for (let i = 0; i < MAX; i++) { const l = this.lights[i], [x, z] = l ? site.at(l.at[0], l.at[1]) : [0, 0]; P.push(new THREE.Vector3(x, l ? site.y + l.at[2] : 0, z)); C.push(new THREE.Color(l ? l.color : '#000').multiplyScalar(l ? l.power ?? 1 : 0)); K.push(l?.reach ?? 1); } this.colors = C;
        this.material = new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, uniforms: { uP: { value: P }, uC: { value: C }, uK: { value: K }, uA: { value: new THREE.Color(ambient) } },
            vertexShader: 'varying vec3 vC,vN,vP; void main(){ vC=color; vN=normal; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
            fragmentShader: `varying vec3 vC,vN,vP; uniform vec3 uP[${MAX}],uC[${MAX}],uA; uniform float uK[${MAX}]; void main(){ vec3 n=normalize(gl_FrontFacing?vN:-vN),L=uA*(.75+.25*n.y); for(int i=0;i<${MAX};i++){ vec3 d=uP[i]-vP; float r=length(d),k=max(0.,dot(n,d/r)*.7+.3); L+=uC[i]*k/(1.+r*r/(uK[i]*uK[i])); } gl_FragColor=vec4(vC*L,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    }
    update(beat) { this.lights.forEach((l, i) => { if (!l.pulse) return; const [c, k] = l.pulse(beat); this.colors[i].set(c).multiplyScalar((l.power ?? 1) * k); }); }
}
/** Step through colors on the beat, with a flash that fades. */
export const chase = (colors, offset = 0, every = 2) => beat => { const k = Math.floor(beat / every) + offset, f = beat / every % 1; return [colors[k % colors.length], .7 + .6 * Math.exp(-f * 4)]; };

/** Visible shafts of light that swing with the music. */
export function beams(site, list) {
    const group = new THREE.Group(), cone = new THREE.ConeGeometry(1, 1, 20, 1, true); cone.translate(0, -.5, 0); const down = new THREE.Vector3(0, -1, 0), dir = new THREE.Vector3(), all = list.map(o => { const m = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: o.color, transparent: true, opacity: o.opacity ?? .07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), [x, z] = site.at(o.from[0], o.from[1]); m.position.set(x, site.y + o.from[2], z); m.userData.noCollision = true; m.renderOrder = 5; group.add(m); return m; });
    const update = beat => list.forEach((o, i) => { const a = beat * Math.PI / 8 + i * 1.7, [x, z] = site.at(o.to[0] + (o.swing ?? 1.6) * Math.sin(a), o.to[1] + .6 * (o.swing ?? 1.6) * Math.cos(a * .7)), m = all[i]; dir.set(x, site.y + o.to[2], z).sub(m.position); const L = dir.length(); m.quaternion.setFromUnitVectors(down, dir.normalize()); m.scale.set(L * (o.spread ?? .13), L, L * (o.spread ?? .13)); if (o.colors) m.material.color.set(o.colors[(Math.floor(beat / 4) + i) % o.colors.length]); });
    update(0); return { group, update };
}

/**
 * Straight wall from [u,v] to [u,v]. `out` is drawn in the daylight batch, `inn` in the room batch, on the side the
 * normal (dv, -du) * side points to. holes: [{ a, b, y?, h, glass? }] measured along the wall; only holes from the floor can be walked through.
 */
export function wall({ day, room, solids, site }, p, q, y0, y1, { out, inn, side = 1, holes = [], t = .14, trim }) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), du = (q[0] - p[0]) / L, dv = (q[1] - p[1]) / L, rot = Math.atan2(-dv, du), nu = dv * side, nv = -du * side, P = s => [p[0] + du * s, p[1] + dv * s];
    const piece = (a, b, lo, hi) => { if (b - a < .01 || hi - lo < .01) return; const [u, v] = P((a + b) / 2); if (out) day.box(u - nu * t / 2, lo, v - nv * t / 2, b - a, hi - lo, t, out, rot); if (inn) { const n = Math.max(1, Math.round((b - a) / 3)); for (let i = 0; i < n; i++) { const [x, z] = P(lerp(a, b, (i + .5) / n)); room.box(x + nu * t / 2, lo, z + nv * t / 2, (b - a) / n, hi - lo, t, inn, rot); } } };
    const foot = site.y + (y0 > 2 ? y0 : -1);   // an upper story must not block the door below it
    let s = 0; for (const o of [...holes].sort((a, b) => a.a - b.a)) { const y = o.y ?? y0, top = y + o.h; piece(s, o.a, y0, y1); piece(o.a, o.b, y0, y); piece(o.a, o.b, top, y1); if (o.y !== undefined || o.shut) solids.segment(...site.at(...P(o.a)), ...site.at(...P(o.b)), foot, site.y + y1); solid(s, o.a); const [u, v] = P((o.a + o.b) / 2), w = o.b - o.a; if (trim) { for (const e of [o.a, o.b]) { const [x, z] = P(e); day.box(x - nu * t, y, z - nv * t, .1, o.h, .1, trim, rot); } day.box(u - nu * t, top - .02, v - nv * t, w + .1, .1, .1, trim, rot); if (o.y !== undefined) day.box(u - nu * t, y - .06, v - nv * t, w + .1, .08, .14, trim, rot); } if (o.glass) { day.box(u - nu * .05, y, v - nv * .05, w, o.h, .03, o.glass, rot); for (let i = 1; i < (o.panes || 1); i++) { const [x, z] = P(lerp(o.a, o.b, i / o.panes)); day.box(x - nu * .1, y, z - nv * .1, .05, o.h, .05, trim || out, rot); } if (o.bar) day.box(u - nu * .1, y + o.h * o.bar, v - nv * .1, w, .05, .05, trim || out, rot); } s = o.b; }
    piece(s, L, y0, y1); solid(s, L); function solid(a, b) { if (b - a > .02) solids.segment(...site.at(...P(a)), ...site.at(...P(b)), foot, site.y + y1); }
}
/** Boards laid along v, for floors. */
export function planks(b, u0, v0, u1, v1, y, tones, r, w = .3, len = 3.2) { const n = Math.round((u1 - u0) / w), W = (u1 - u0) / n, c = tones.map(rgb); tiles(b, u0, v0, u1, v1, y - .012, shade(c[0], .45)); for (let i = 0; i < n; i++) for (let v = v0 - r() * len; v < v1; v += len) { const a = Math.max(v0, v), e = Math.min(v1, v + len); if (e - a < .05) continue; const u = u0 + i * W; b.face([[u + .006, y, e], [u + W - .006, y, e], [u + W - .006, y, a + .01], [u + .006, y, a + .01]], shade(c[r() * c.length | 0], .85 + r() * .3)); } }
/** Square tiles, so that room light can vary across a large flat surface; up = -1 for ceilings. */
export function tiles(b, u0, v0, u1, v1, y, color, up = 1, s = 2) { const n = Math.ceil((u1 - u0) / s), m = Math.ceil((v1 - v0) / s); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = lerp(u0, u1, i / n), c = lerp(u0, u1, (i + 1) / n), d = lerp(v0, v1, j / m), e = lerp(v0, v1, (j + 1) / m); b.face(up > 0 ? [[a, y, e], [c, y, e], [c, y, d], [a, y, d]] : [[a, y, d], [c, y, d], [c, y, e], [a, y, e]], color); } }
/** Corrugated sheet from a to e, extended by `up`; n is the way the ridges stand out. */
export function corrugated(b, a, e, up, color, step = .17, depth = .035, n = [0, 0, 1]) { const L = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]), m = Math.round(L / step), P = (t, k) => { const o = k % 2 ? depth : 0; return [lerp(a[0], e[0], t) + n[0] * o, lerp(a[1], e[1], t) + n[1] * o, lerp(a[2], e[2], t) + n[2] * o]; }, add = p => [p[0] + up[0], p[1] + up[1], p[2] + up[2]]; for (let i = 0; i < m; i++) { const p = P(i / m, i), q = P((i + 1) / m, i + 1); b.face([p, q, add(q), add(p)], shade(color, i % 2 ? .84 : 1.08)); } }
/** Hanging cloth from (u0,v) to (u1,v), in folds. */
export function curtain(b, u0, u1, v, y0, y1, color, fold = .22) { const n = Math.round((u1 - u0) / fold); for (let i = 0; i < n; i++) { const a = lerp(u0, u1, i / n), e = lerp(u0, u1, (i + 1) / n), A = v + (i % 2) * .09, B = v + ((i + 1) % 2) * .09; b.face([[a, y0, A], [e, y0, B], [e, y1, B], [a, y1, A]], shade(color, i % 2 ? .7 : 1.15)); } }
/** Bulbs on a sagging wire between [u,v,y] and [u,v,y]. */
export function festoon(b, lit, a, c, sag = .5, gap = .75, colors = ['#ffdf9a', '#ffd27a']) { const L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(3, Math.round(L / gap)), P = i => { const t = i / n; return [lerp(a[0], c[0], t), lerp(a[2], c[2], t) - 4 * sag * t * (1 - t), lerp(a[1], c[1], t)]; }; for (let i = 0; i < n; i++) { b.beam(P(i), P(i + 1), .014, .014, '#26282a'); if (i) { const p = P(i); b.box(p[0], p[1] - .06, p[2], .03, .06, .03, '#26282a'); lit.sphere(p[0], p[1] - .1, p[2], .05, colors[i % colors.length], 7, 1.2); } } }

// ---- instruments and stage gear; each is drawn at the origin of the batch's current frame, facing +z
export function drums(q, shell = '#a8452c') { const M = '#c9cdcd', Z = '#c9a040', H = '#eee9dc'; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, e = (i + 1) / 18 * 6.283, p = (t, z) => [Math.cos(t) * .29, .3 + Math.sin(t) * .29, z]; q.face([p(e, .3), p(a, .3), p(a, .72), p(e, .72)].reverse(), shell).face([[0, .3, .72], p(a, .72), p(e, .72)], H); } for (const [x, y, z, k, h, c] of [[-.24, .62, .42, .15, .2, shell], [.22, .62, .42, .165, .22, shell], [-.62, .1, .1, .22, .4, shell], [.4, .56, .12, .18, .13, M]]) q.cyl(x, y, z, k, k, h, c, 14).disc(x, y + h + .005, z, k, H, 14); for (const [x, y, z, k] of [[.72, .92, .2, .19], [-.78, 1.15, .25, .27], [.62, 1.25, .55, .22]]) q.cyl(x, 0, z, .015, .015, y, M, 6).cyl(x, y, z, k, .02, .035, Z, 16); }
export const amp = (q, w, h, c = '#26282a', cloth = '#6f7274') => q.box(0, 0, 0, w, h, .34, c).box(0, .05, .175, w - .1, h - .26, .01, cloth).box(0, h - .17, .176, w - .1, .13, .01, '#c9c5b8');
export function keyboard(q, c = '#8f2f28') { q.box(0, .86, .2, 1.3, .12, .36, c).box(0, .985, .14, 1.2, .012, .22, '#f2efe4'); for (let i = 0; i < 17; i++) if (i % 7 !== 2 && i % 7 !== 6) q.box(-.56 + i * .07, .997, .19, .03, .012, .12, '#17171a'); for (const s of [-.5, .5]) q.beam([s, 0, .02], [s, .86, .36], .04, .04, '#2a2b2c').beam([s, 0, .36], [s, .86, .02], .04, .04, '#2a2b2c'); }
/** Microphone on a stand in front of a singer who faces +z. */
export const mic = (q, h = 1.5) => q.cyl(0, 0, .3, .15, .15, .02, '#1c1d1f', 12).cyl(0, 0, .3, .012, .012, h - .08, '#2a2b2d', 6).beam([0, h - .08, .3], [0, h, .1], .02, .02, '#2a2b2d').sphere(0, h, .07, .035, '#8d9091', 7);
/** Floor wedge facing back at the band (-z). */
export const wedge = q => { q.face([[-.33, 0, .22], [.33, 0, .22], [.33, .36, .1], [-.33, .36, .1]], '#1b1c1e').face([[.33, 0, -.24], [-.33, 0, -.24], [-.33, .36, .1], [.33, .36, .1]], '#2b2d30'); for (const s of [-.33, .33]) q.face([[s, 0, -.24], [s, 0, .22], [s, .36, .1]], '#1b1c1e'); };
/** Loudspeaker stack. */
export const stack = (q, n = 2, w = .8) => { for (let i = 0; i < n; i++) q.box(0, i * .82, 0, w, .8, .7, '#17181a').box(0, i * .82 + .05, .352, w - .1, .7, .01, '#303236'); };
export const flown = (q, n = 4) => { for (let i = 0; i < n; i++) q.at(0, -i * .3, i * i * -.03, 0, k => k.box(0, 0, 0, 1.1, .28, .5, '#141517').box(0, .02, .255, 1, .24, .01, '#33363a')); };
export function congas(q) { for (const [x, c] of [[-.2, '#e0a52e'], [.2, '#c9822a']]) q.lathe([[.12, 0], [.16, .3], [.17, .5], [.14, .74]], x, 0, 0, 14, c).disc(x, .745, 0, .14, '#eee6d2', 14).cyl(x, .7, 0, .147, .147, .03, '#c9cdcd', 14, false); }
export const pedals = (q, r) => { q.box(0, 0, 0, .55, .06, .28, '#24262a'); for (let i = 0; i < 5; i++) q.box(-.21 + i * .105, .06, 0, .07, .05, .12, ['#d8573f', '#3f8fb0', '#e0ab3c', '#7bb06a', '#b56fb0'][i]); };
/** Upright bass, standing in front of its player (who faces +z behind it). */
export function doubleBass(q) { const W = '#8a4a22'; q.at(0, .12, 0, 0, k => { for (const [y, w] of [[.0, .3], [.12, .34], [.3, .32], [.45, .24], [.6, .25], [.75, .23], [.86, .12]]) k.box(0, y, 0, w * 2, .155, .2, shade(W, .9 + y * .2)); k.beam([0, .5, .13], [0, 1.62, .1], .06, .05, '#2a1a10').sphere(0, 1.68, .08, .06, W, 8).box(0, .3, .12, .16, .02, .06, '#d9b070'); }); q.cyl(0, 0, 0, .012, .012, .14, '#999', 6); }
/** A lamp in its can, pointing down and forward, on a bar. */
export const parCan = (q, lit, x, y, z, c) => { q.at(x, y - .16, z, 0, k => k.cyl(0, -.1, 0, .11, .08, .24, '#15161a', 10)); lit.at(x, y - .27, z, 0, k => k.cyl(0, 0, 0, .09, .09, .015, c, 10)); };
export function bar(q, u0, u1, v, r, color = '#6b4427', top = '#9a6a3a') { q.box((u0 + u1) / 2, 0, v, u1 - u0, 1.04, .5, color).box((u0 + u1) / 2, 1.04, v + .05, u1 - u0 + .1, .06, .68, top); }
/** Rows of bottles along a shelf. */
export function bottles(q, u0, u1, v, y, r) { const n = Math.round((u1 - u0) / .13); for (let i = 0; i < n; i++) q.lathe([[.035, 0], [.037, .16], [.013, .21], [.013, .29]], lerp(u0, u1, (i + .5) / n), y, v + (r() - .5) * .08, 6, ['#3f6b3a', '#7a4a22', '#c9b98a', '#2f4f7a', '#a03a30', '#e0dccb'][r() * 6 | 0]); }
export function heater(q, lit) { q.cyl(0, 0, 0, .22, .2, .75, '#5d6465', 12).cyl(0, .75, 0, .035, .035, 1.3, '#a9afaf', 8).cyl(0, 2.28, 0, .46, .06, .16, '#b9bebd', 16); lit.cyl(0, 2.05, 0, .1, .13, .2, '#ff9a4a', 10); }
export function picnic(q, wood = '#c69a5b') { for (let i = 0; i < 5; i++) q.box(0, .72, -.3 + i * .15, 1.9, .045, .14, shade(wood, .92 + (i % 2) * .14)); for (const s of [-1, 1]) { for (const k of [.66, .8]) q.box(0, .43, s * k, 1.9, .045, .13, shade(wood, .95 + k * .1)); for (const e of [-.65, .65]) q.beam([e, 0, s * .72], [e, .72, s * .16], .09, .045, wood); } for (const e of [-.65, .65]) q.box(e, .38, 0, .045, .09, 1.6, wood); }
export const pint = (q, u, y, v, c = '#e0a030') => q.cyl(u, y, v, .034, .043, .11, c, 8).cyl(u, y + .11, v, .043, .044, .025, '#f7f0dc', 8);
export function barrel(q, c = '#9a8160') { q.lathe([[.27, 0], [.33, .25], [.35, .45], [.33, .65], [.27, .9]], 0, 0, 0, 16, (i, j) => shade(c, .85 + (i % 3) * .1)).disc(0, .9, 0, .27, shade(c, .8), 16); for (const [y, r] of [[.1, .3], [.3, .345], [.6, .345], [.8, .3]]) q.cyl(0, y, 0, r + .008, r + .008, .05, '#8b9094', 16, false); }

// ---- people
/** Worn guitar or bass; `hollow` draws a wide acoustic body with a sound hole. */
export const guitar = (body, neck = '#6b4526', long = 0, hollow = false) => b => { const G = (x, y) => [x, y, -.205]; b.beam(G(-.1, .19), G(-.62 - long, .36 + long * .32), .055, .03, neck).beam(G(-.6 - long, .355 + long * .32), G(-.76 - long, .4 + long * .32), .085, .025, neck, true); for (const [x, y, k] of hollow ? [[.15, .09, .2], [-.03, .16, .155]] : [[.13, .1, .17], [-.03, .16, .13]]) b.at(x, y, -.2, 0, q => { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, e = (i + 1) / 12 * 6.283, p = (t, z) => [Math.cos(t) * k, Math.sin(t) * k, z]; q.face([[0, 0, -.03], p(e, -.03), p(a, -.03)], body).face([p(a, -.03), p(e, -.03), p(e, .03), p(a, .03)], shade(body, .6)); } }); if (hollow) b.at(.03, .135, -.236, 0, q => { for (let i = 0; i < 10; i++) q.face([[0, 0, 0], [Math.cos((i + 1) * .6283) * .05, Math.sin((i + 1) * .6283) * .05, 0], [Math.cos(i * .6283) * .05, Math.sin(i * .6283) * .05, 0]], '#1d120b'); }); else b.box(.1, .07, -.238, .07, .1, .01, '#e6e1d2'); b.beam([-.16, .47, -.13], [.17, .02, -.19], .05, .012, '#5b3a24').beam([-.16, .48, .05], [-.16, .47, -.13], .05, .012, '#5b3a24'); };
export const banjo = b => { b.beam([-.1, .17, -.205], [-.7, .37, -.205], .05, .03, '#5b3420').at(.08, .11, -.2, 0, q => { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, e = (i + 1) / 16 * 6.283, p = (t, z) => [Math.cos(t) * .165, Math.sin(t) * .165, z]; q.face([[0, 0, -.045], p(e, -.045), p(a, -.045)], '#efeadb').face([p(a, -.05), p(e, -.05), p(e, .04), p(a, .04)], '#c0c4c4'); } }).beam([-.16, .47, -.13], [.2, .05, -.19], .05, .012, '#2a1c14'); };
/** Fiddle under the chin; the bow goes in the right hand as `bow`. */
export const fiddle = b => { for (const [t, w] of [[0, .2], [.09, .14], [.17, .17]]) b.beam([-.1 - t, .5, -.13 - t * .7], [-.17 - t, .505, -.18 - t * .7], w, .045, '#8d4420', true); b.beam([-.3, .51, -.27], [-.56, .53, -.45], .03, .025, '#1f140d', true); };
export const bow = (b, y) => b.beam([.04, y + .02, .04], [-.58, y + .12, -.22], .012, .012, '#4a2d18').beam([.04, y, .04], [-.58, y + .1, -.22], .014, .004, '#efeade');
export const cup = (c = '#e39b2c') => b => b.cyl(0, -.38, -.05, .032, .042, .13, c, 8);
export const sticks = b => b.beam([0, -.34, 0], [-.05, -.5, -.36], .016, .016, '#d9bd8a');

/** Clothes for number i of a crowd; `dyed` is the share in tie-dye, `dark` prefers black. */
export function wardrobe(r, { dyed = .62, dark = 0, skirts = true, work = 0 } = {}) {
    const pick = a => a[r() * a.length | 0], SKIN = ['#f0c8a8', '#dba87f', '#c48f68', '#8a5c3e', '#6b4530', '#e8b996'], HAIR = ['#2a1b12', '#6a4628', '#b08b52', '#151312', '#c9c4b8', '#8d8a84', '#8c4a26'], PANTS = dark ? ['#1c1e22', '#2a2d33', '#2c3a52', '#33507a'] : ['#33507a', '#2c3a52', '#6e6350', '#7a5c3c', '#4d3b5c', '#20242a'], SHIRT = ['#d8573f', '#2f5f8c', '#e8e2d2', '#e0ab3c', '#4c7a5a', '#8a5a7c', '#26292e'], NIGHT = ['#17181b', '#23252a', '#3a2030', '#5b2330', '#2b3550', '#e9e6de'];
    return (i, o = {}) => { const dress = skirts && i % 4 === 1; return { skin: pick(SKIN), hair: pick(HAIR), pants: pick(PANTS), shirt: pick(r() < dark ? NIGHT : SHIRT), dye: r() < dyed ? pick(DYES) : null, long: r() < .55, beard: !dress && r() < .4, shades: r() < .35 * (1 - dark) ? pick([true, '#8d3f6a', '#3f6f8d']) : 0, hat: r() < .14 + work ? pick(['#c9b07a', '#6b4a30']) : 0, band: r() < .22 * (1 - dark) ? pick(['#d8573f', '#e0ab3c', '#5b4a86']) : 0, skirt: dress ? .34 + r() * .12 : 0, skirtColor: pick(['#7b3f8c', '#2f7f86', '#b8433a', '#c98a2e']), shorts: !dress && r() < .25 * (1 - dark), flares: r() < .3, sleeves: r() < .2 ? 0 : 1, size: .93 + r() * .14, ...o }; };
}
/** Up to n spots at least `gap` apart where ok(u, v) holds. */
export function scatter(r, [u0, v0, u1, v1], n, gap, ok = () => true) { const out = []; for (let k = 0; k < 6000 && out.length < n; k++) { const u = lerp(u0, u1, r()), v = lerp(v0, v1, r()); if (ok(u, v) && out.every(p => Math.hypot(p[0] - u, p[1] - v) > gap)) out.push([u, v]); } return out; }
/** List of people in a site's frame. add(u, v, y, du, dv, pose, look) puts one there facing (du, dv). */
export function company(site) { const list = []; return { list, add(u, v, y, du, dv, pose, look) { const [x, z] = site.at(u, v); list.push({ x, z, y: site.y + y, heading: site.bearing(du, dv), pose, ...look }); } }; }

/**
 * Build something the first time the player comes within `reach` of (x, z), so that a city full of venues loads quickly.
 * make() returns { group, update(dt, time, eye), solids? }.
 */
export function whenNear(kit, [x, z], reach, make) { let made; return (dt, time, eye) => { const d = eye ? Math.hypot(eye.x - x, eye.z - z) : 0; if (!made) { if (d > reach) return; made = make(); kit.group.add(plainDepth(made.group)); } made.group.visible = d < reach * 1.25; if (made.group.visible) made.update?.(dt, time, eye); }; }
/** The band's sound and everybody moving to it. casts: [[people, material, shadows?], …]; extra: other things that follow the beat. */
export function perform(kit, sound, casts, extra = []) {
    const group = new THREE.Group(), crowds = casts.filter(c => c[0].length).map(([people, material, shadows = false]) => { const c = new Puppets(people, material, kit.world.lowQuality ? 3 : 2); c.mesh.castShadow = shadows; group.add(c.mesh); return c; }); for (const e of extra) if (e.group) group.add(e.group);
    return { group, update(dt, time, eye) { sound.update(eye, globalThis.mathWorld?.player?.yaw); const beat = sound.beat(time); for (const c of crowds) c.update(beat, eye); for (const e of extra) e.update(beat); } };
}
/** Fill the polygon P = [[u, v], …] at height y with square tiles, so that room light can vary across it. */
export function area(b, P, y, color, up = 1, s = 2) {
    const cut = (Q, k, lim, sgn) => { const out = []; for (let i = 0; i < Q.length; i++) { const a = Q[i], e = Q[(i + 1) % Q.length], A = (a[k] - lim) * sgn >= 0, E = (e[k] - lim) * sgn >= 0; if (A) out.push(a); if (A !== E) { const t = (lim - a[k]) / (e[k] - a[k]); out.push([lerp(a[0], e[0], t), lerp(a[1], e[1], t)]); } } return out; }, U = P.map(p => p[0]), V = P.map(p => p[1]), turn = P.reduce((q, p, i) => { const e = P[(i + 1) % P.length]; return q + p[0] * e[1] - e[0] * p[1]; }, 0) > 0;
    for (let u = Math.min(...U); u < Math.max(...U); u += s) for (let v = Math.min(...V); v < Math.max(...V); v += s) { const Q = cut(cut(cut(cut(P, 0, u, 1), 0, u + s, -1), 1, v, 1), 1, v + s, -1); if (Q.length < 3) continue; const F = Q.map(p => [p[0], y, p[1]]); b.face(turn === up > 0 ? F.reverse() : F, typeof color === 'function' ? color(u, v) : color); }
}
/** Climbing leaves over a rectangle of fence from (u0, v) to (u1, v). */
export function ivy(b, u0, u1, v, y0, y1, r, n = 260, out = 1) { for (let i = 0; i < n; i++) { const u = lerp(u0, u1, r()), y = lerp(y0, y1, 1 - r() * r()), k = .06 + r() * .1, a = r() * 6.28, z = v + out * (.04 + r() * .14); b.face([[u, y, z], [u + k * Math.cos(a), y + k * Math.sin(a), z + out * .03], [u + k * 1.4 * Math.cos(a + .6), y + k * 1.4 * Math.sin(a + .6), z], [u + k * Math.cos(a + 1.2), y + k * Math.sin(a + 1.2), z - out * .02]], shade(['#3f6b34', '#55803f', '#2f5230'][i % 3], .8 + r() * .5)); } }
export { Batch, MOVES };
