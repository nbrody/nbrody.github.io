/**
 * People who move: jointed figures that dance, play instruments or sit, all drawn as one mesh.
 * Hands and feet are placed by two-bone inverse kinematics, so feet stay planted while the hips sway and a guitarist's
 * hands stay on the strings. The figures are posed on the CPU (a few thousand vertices) only while someone is near.
 * A figure faces -z in its own frame, like the still ones in crowd.js; its right hand is on the +x side.
 */
import * as THREE from 'three';
import { Batch } from './kit.js';

const HIP = .92, THIGH = .45, SHIN = .45, UPPER = .29, LOWER = .3, NECK = .53, SHOULDER = [.2, .45], LEG = .1;
const PART = { hips: 0, chest: 1, head: 2, upperL: 3, lowerL: 4, upperR: 5, lowerR: 6, thighL: 7, shinL: 8, thighR: 9, shinR: 10, footL: 11, footR: 12 }, PARTS = 13;
const RAINBOW = ['#e23b2e', '#f28a1c', '#f6dc3a', '#37a457', '#2c6fd2', '#7b3fb4'], EARTH = ['#7a3f8c', '#2f8f9b', '#e8e0c8', '#c9553c'], SUN = ['#f4c430', '#ef7b2a', '#d43d5e', '#f7efd8'], SEA = ['#1f5fa8', '#39b0b8', '#e9f1ea', '#4b48a6'];
/** Tie-dye palettes. Neighboring vertices blend into each other, much as the dye does. */
export const DYES = [RAINBOW, EARTH, SUN, SEA];

/** Vertices of one person, tagged with the body part they follow, in that part's own frame. */
function body(o) {
    const out = [], part = (name, fn) => { const b = new Batch(); fn(b); out.push([PART[name], b]); }, dye = o.dye, shirt = dye ? (i, j) => dye[((Math.floor(i * dye.length / 8 + j * .8) % dye.length) + dye.length) % dye.length] : o.shirt, sleeve = dye ? (i, j) => dye[(i + j) % dye.length] : o.shirt, skin = o.skin, pants = o.pants;
    part('chest', b => { b.lathe([[.15, -.1], [.165, 0], [.17, .12], [.19, .26], [.2, .38], [.15, .47], [.06, .5]], 0, 0, 0, 16, shirt); squash(b, .68); b.cyl(0, .46, 0, .055, .05, .12, skin, 7, false); o.wear?.(b); });
    part('hips', b => { if (o.skirt) b.lathe([[o.skirt, -.72], [o.skirt * .84, -.5], [.24, -.2], [.17, .06]], 0, 0, 0, 18, dye ? (i, j) => dye[(i + j * 2) % dye.length] : o.skirtColor); else { b.lathe([[.1, -.14], [.17, -.06], [.165, .06]], 0, 0, 0, 12, pants); squash(b, .74); } o.belt?.(b); });
    part('head', b => {
        const H = o.hair; b.sphere(0, .13, 0, .108, skin, 10, 1.2); b.box(0, .1, -.118, .03, .045, .03, skin); if (!o.shades) for (const s of [-1, 1]) b.box(s * .04, .15, -.101, .026, .016, .014, '#2a211c'); b.box(0, .066, -.101, .05, .01, .012, '#a4574a');
        b.lathe([[.106, .07], [.115, .15], [.1, .235], [.05, .272], [0, .28]], 0, 0, .01, 12, H, -.35, 3.49);              // back and sides
        b.lathe([[.111, .19], [.1, .235], [.05, .272], [0, .28]], 0, 0, .004, 12, H);                                        // crown
        if (o.long) b.lathe([[.055, -.27], [.1, -.13], [.104, 0], [.114, .15]], 0, 0, .022, 9, H, .1, 3.04);
        if (o.beard) b.lathe([[.02, -.07], [.07, -.02], [.082, .055]], 0, 0, -.042, 8, H, 3.3, 6.12);
        if (o.shades) for (const s of [-1, 1]) b.box(s * .043, .135, -.112, .06, .035, .02, o.shades === true ? '#17181b' : o.shades);
        if (o.hat) b.cyl(0, .195, 0, .21, .21, .012, o.hat, 14).disc(0, .195, 0, .21, o.hat, 14).cyl(0, .2, 0, .119, .098, .11, o.hat, 12); if (o.band) b.lathe([[.123, .175], [.121, .205]], 0, 0, .003, 12, o.band);
    });
    for (const s of ['L', 'R']) {
        part('upper' + s, b => { b.lathe([[.043, -UPPER], [.05, -.16], [.058, -.04], [.05, .03]], 0, 0, 0, 8, (i, j) => j > (o.sleeves === 0 ? 3 : o.sleeves === 2 ? -1 : 0) ? (typeof sleeve === 'function' ? sleeve(i, j) : sleeve) : skin); });
        part('lower' + s, b => { b.cyl(0, -LOWER, 0, .03, .043, LOWER, o.sleeves === 2 && !dye ? o.shirt : skin, 7, false).sphere(0, -LOWER - .035, 0, .045, skin, 6, 1.15); if (o.held && s === (o.leftHanded ? 'L' : 'R')) o.held(b, -LOWER - .05); });
        const leg = o.skirt || o.shorts ? skin : pants; if (!o.skirt) part('thigh' + s, b => b.cyl(0, -THIGH, 0, .062, .085, THIGH, leg === skin ? pants : leg, 8, false)); part('shin' + s, b => b.cyl(0, -SHIN, 0, o.flares && !o.skirt ? .1 : .045, .062, SHIN * (o.skirt ? .62 : 1), leg, 8, false)); part('foot' + s, b => b.box(0, -.02, -.05, .09, .085, .25, o.shoes || '#3a2b22'));
    }
    return out;
}
function squash(b, k) { for (let i = 2; i < b.p.length; i += 3) b.p[i] *= k; }

/** Pose scratch space: 3x4 matrices [xx,xy,xz, yx,yy,yz, zx,zy,zz, tx,ty,tz] holding the images of the axes. */
const mats = Array.from({ length: PARTS }, () => new Float64Array(12));
function turn(m, x, y, z, rx, ry, rz) { const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz); m[0] = c * e; m[1] = f; m[2] = -d * e; m[3] = -c * f * a + d * b; m[4] = e * a; m[5] = d * f * a + c * b; m[6] = c * f * b + d * a; m[7] = -e * b; m[8] = -d * f * b + c * a; m[9] = x; m[10] = y; m[11] = z; return m; }
function compose(p, q, o) { const r = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) r[3 * k + i] = p[i] * q[3 * k] + p[3 + i] * q[3 * k + 1] + p[6 + i] * q[3 * k + 2] + (k === 3 ? p[9 + i] : 0); o.set(r); return o; }
const point = (m, x, y, z) => [m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]];
/** Hang a limb segment from `a` so that its -y axis points to `b`. */
function hang(m, a, b) { let x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; let ux = y, uy = -x, uz = 0; const q = Math.hypot(ux, uy) || 1; if (q < .02) { ux = 1; uy = 0; } else { ux /= q; uy /= q; } m[0] = ux; m[1] = uy; m[2] = uz; m[3] = x; m[4] = y; m[5] = z; m[6] = uy * z - uz * y; m[7] = uz * x - ux * z; m[8] = ux * y - uy * x; m[9] = a[0]; m[10] = a[1]; m[11] = a[2]; }
/** Two-bone reach from s to t, bending toward `pole`; returns where the joint is. */
export function joint(s, t, l1, l2, pole) {
    const dx = t[0] - s[0], dy = t[1] - s[1], dz = t[2] - s[2], full = Math.hypot(dx, dy, dz) || 1e-6, d = Math.min(full, (l1 + l2) * .999), ux = dx / full, uy = dy / full, uz = dz / full, x = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), k = pole[0] * ux + pole[1] * uy + pole[2] * uz; let px = pole[0] - k * ux, py = pole[1] - k * uy, pz = pole[2] - k * uz; const n = Math.hypot(px, py, pz) || 1;
    px /= n; py /= n; pz /= n; return { mid: [s[0] + ux * x + px * h, s[1] + uy * x + py * h, s[2] + uz * x + pz * h], end: [s[0] + ux * d, s[1] + uy * d, s[2] + uz * d] };
}

export class Puppets {
    /** people: [{x, y, z, heading (degrees), size, pose(beat, P), ...look}] */
    constructor(people, material, share = 2) {
        this.people = people; this.share = share; const color = [], index = []; this.bits = []; let n = 0; const rest = [], norm = [];
        people.forEach((o, who) => { for (const [part, b] of body(o)) { const m = b.p.length / 3; this.bits.push({ who, part, from: n, to: n + m }); rest.push(...b.p); norm.push(...b.n); color.push(...b.c); for (const i of b.i) index.push(i + n); n += m; } });
        this.rest = new Float32Array(rest); this.norm = new Float32Array(norm); const g = this.geometry = new THREE.BufferGeometry(), dyn = a => { const t = new THREE.BufferAttribute(new Float32Array(a), 3); t.setUsage(THREE.DynamicDrawUsage); return t; };
        g.setAttribute('position', dyn(3 * n)); g.setAttribute('normal', dyn(3 * n)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(color), 3)); g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(index), 1) : new THREE.BufferAttribute(new Uint16Array(index), 1));
        const cx = people.reduce((s, p) => s + p.x, 0) / people.length, cz = people.reduce((s, p) => s + p.z, 0) / people.length, r = Math.max(...people.map(p => Math.hypot(p.x - cx, p.z - cz))); this.center = [cx, cz]; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, people[0].y + 1, cz), r + 2.5);
        this.mesh = new THREE.Mesh(g, material); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.userData.noCollision = true; this.tick = 0; this.set(0);
    }
    /** Put everyone, or every `share`-th person starting from `first`, where they are at this beat of the music. */
    set(beat, first = 0, share = 1) {
        const pos = this.geometry.attributes.position.array, nor = this.geometry.attributes.normal.array, { rest, norm } = this; let k = 0;
        this.people.forEach((o, who) => {
            if (who % share !== first) { while (k < this.bits.length && this.bits[k].who === who) k++; return; }
            const P = { x: 0, y: 0, z: 0, turn: 0, lean: 0, tilt: 0, twist: 0, bow: 0, nod: 0, look: 0, cock: 0, seat: 0, left: [-.25, -.08, -.1], right: [.25, -.08, -.1], footL: [-.11, 0, 0], footR: [.11, 0, 0], elbows: [.5, -.8, .5], knees: [0, 0, -1] }; o.pose(beat, P);
            const s = o.size || 1, a = -o.heading * Math.PI / 180, W = turn(new Float64Array(12), o.x, o.y, o.z, 0, a + P.turn, 0); for (let i = 0; i < 9; i++) W[i] *= s;
            const hips = turn(mats[0], P.x, (P.seat || HIP) + P.y, P.z, P.lean, 0, P.tilt), chest = compose(hips, turn(mats[1], 0, .1, 0, P.bow, P.twist, -P.tilt * 1.4), mats[1]); compose(chest, turn(mats[2], 0, NECK, 0, P.nod, P.look, P.cock), mats[2]);
            for (const [side, hand, foot, up, th, ft] of [[-1, P.left, P.footL, 3, 7, 11], [1, P.right, P.footR, 5, 9, 12]]) {
                const S = point(chest, side * SHOULDER[0], SHOULDER[1], 0), T = point(chest, ...hand), e = P.elbows, pole = [chest[0] * side * e[0] + chest[3] * e[1] + chest[6] * e[2], chest[1] * side * e[0] + chest[4] * e[1] + chest[7] * e[2], chest[2] * side * e[0] + chest[5] * e[1] + chest[8] * e[2]], A = joint(S, T, UPPER, LOWER + .04, pole); hang(mats[up], S, A.mid); hang(mats[up + 1], A.mid, A.end);
                const L = point(hips, side * LEG, -.02, 0), F = [foot[0], foot[1] + .06, foot[2]], B = joint(L, F, THIGH, SHIN, [P.knees[0] * side, P.knees[1], P.knees[2]]); hang(mats[th], L, B.mid); hang(mats[th + 1], B.mid, B.end); turn(mats[ft], B.end[0], B.end[1] - .04, B.end[2], 0, -side * .22, 0);
            }
            for (; k < this.bits.length && this.bits[k].who === who; k++) { const { part, from, to } = this.bits[k], m = compose(W, mats[part], new Float64Array(12)), q = 1 / s; for (let i = 3 * from; i < 3 * to; i += 3) { const x = rest[i], y = rest[i + 1], z = rest[i + 2], u = norm[i], v = norm[i + 1], w = norm[i + 2]; pos[i] = m[0] * x + m[3] * y + m[6] * z + m[9]; pos[i + 1] = m[1] * x + m[4] * y + m[7] * z + m[10]; pos[i + 2] = m[2] * x + m[5] * y + m[8] * z + m[11]; nor[i] = (m[0] * u + m[3] * v + m[6] * w) * q; nor[i + 1] = (m[1] * u + m[4] * v + m[7] * w) * q; nor[i + 2] = (m[2] * u + m[5] * v + m[8] * w) * q; } }
        }); this.geometry.attributes.position.needsUpdate = this.geometry.attributes.normal.needsUpdate = true;
    }
    /** Move while someone is near (a share of the people each frame, which is too fast to notice), hold still in the distance, and disappear far away. */
    update(beat, eye) { const d = Math.hypot(eye.x - this.center[0], eye.z - this.center[1]); this.mesh.visible = d < 210; if (d > 130 || d > 60 && ++this.tick % 3) return; this.turn = ((this.turn || 0) + 1) % this.share; this.set(beat, this.turn, this.share); }
}

const { sin, cos, PI, abs } = Math;
/** Ways to dance and to stand about. Each takes a personal phase so that no two people match. */
export const MOVES = {
    /** Arms floating, hips circling: the way people dance at these shows. */
    noodle: p => (b, P) => { const a = b * PI / 2 + p; P.x = .09 * sin(a); P.z = .05 * cos(a); P.y = -.07 - .035 * cos(2 * PI * b); P.turn = .5 * sin(a / 4 + p); P.tilt = .09 * sin(a); P.twist = .3 * sin(a + .6); P.bow = -.06 + .06 * sin(a / 2); P.cock = .16 * sin(a + 1); P.nod = .08 * sin(PI * b); P.left = [-.34 - .1 * sin(a), .52 + .24 * sin(a + p), -.26 + .1 * cos(a)]; P.right = [.34 - .1 * sin(a), .52 + .24 * sin(a + p + 2.4), -.26 + .1 * sin(a)]; P.elbows = [.8, -.5, .2]; P.footL = [-.15, 0, -.03]; P.footR = [.15, .05 * Math.max(0, sin(a)), .05]; },
    /** Spinning on the spot with arms out, once around every four beats. */
    twirl: p => (b, P) => { const a = b * PI / 2 + p; P.turn = a; P.y = -.03 + .02 * sin(4 * a); P.tilt = .04 * sin(a * 2); P.left = [-.52, .42 + .08 * sin(a), -.08]; P.right = [.52, .5 + .08 * cos(a), -.08]; P.bow = -.1; P.cock = .12; const st = abs(sin(a * 2)); P.footL = [-.08, .06 * st, 0]; P.footR = [.08, .06 * (1 - st), 0]; },
    /** Bouncing on the beat with loose fists. */
    bop: p => (b, P) => { const a = PI * b + p; P.y = -.05 - .045 * abs(sin(a)); P.x = .05 * sin(a / 2); P.twist = .22 * sin(a / 2); P.nod = -.18 * abs(sin(a)); P.left = [-.22, .2 + .09 * sin(a), -.32]; P.right = [.22, .2 - .09 * sin(a), -.32]; P.footL = [-.13, .05 * Math.max(0, sin(a / 2)), 0]; P.footR = [.13, .05 * Math.max(0, -sin(a / 2)), .02]; P.turn = .2 * sin(a / 8 + p); },
    /** Both hands up. */
    praise: p => (b, P) => { const a = b * PI / 2 + p; P.x = .07 * sin(a); P.y = -.05 - .03 * abs(sin(PI * b)); P.tilt = .07 * sin(a); P.bow = -.14; P.nod = -.2; P.left = [-.3 + .12 * sin(a), .93, -.12]; P.right = [.3 + .12 * sin(a), .93, -.12]; P.elbows = [1, -.1, .1]; },
    /** Standing with a cup, nodding along. */
    cup: p => (b, P) => { const a = b * PI + p; P.x = .02 * sin(a / 2); P.y = -.012 - .012 * sin(a); P.nod = -.05 - .07 * abs(sin(a / 2)); P.look = .3 * sin(b * .11 + p * 3); P.right = [.2, .16, -.3]; P.left = [-.24, -.06, -.06]; P.tilt = .03; P.footL = [-.12, 0, -.04]; P.footR = [.14, 0, .05]; },
    clap: p => (b, P) => { const a = PI * b, g = .05 + .1 * abs(cos(a)); P.y = -.03 - .03 * abs(sin(a)); P.x = .05 * sin(a / 2 + p); P.nod = -.1 * abs(sin(a)); P.left = [-g, .4, -.34]; P.right = [g, .4, -.34]; P.elbows = [1, -.6, .2]; },
    /** At a table, seat .47 m high. */
    sit: p => (b, P) => { const a = b * PI / 2 + p; P.seat = .55; P.bow = .1 + .03 * sin(a); P.nod = -.06 * abs(sin(PI * b + p)); P.look = .5 * sin(b * .09 + p * 2); P.left = [-.16, .14, -.34]; P.right = [.2, .16 + (sin(b * .19 + p * 5) > .82 ? .24 : 0), -.32]; P.footL = [-.12, 0, -.42]; P.footR = [.12, 0, -.38]; },
    /** Behind a counter, reaching for a tap and back. */
    pour: p => (b, P) => { const a = sin(b * .16 + p); P.x = .12 * a; P.twist = .3 * a; P.nod = .18; P.left = [-.18, .16, -.36]; P.right = [.2 + .06 * a, .26 + .06 * a, -.38]; P.bow = .1; },
    guitar: p => (b, P) => { const a = b * PI / 2 + p; P.x = .035 * sin(a); P.y = -.03 - .02 * abs(sin(PI * b)); P.bow = -.05; P.tilt = .035 * sin(a); P.nod = .14 + .07 * sin(PI * b); P.look = .22; P.right = [.12, .1 + .045 * sin(4 * PI * b), -.23]; P.left = [-.36 - .1 * sin(b * 1.7) * sin(b * .6), .3 + .025 * sin(b * 1.7), -.26]; P.elbows = [.9, -.6, .3]; P.footL = [-.16, 0, -.08]; P.footR = [.16, 0, .04]; },
    keys: p => (b, P) => { const a = b * PI / 2 + p; P.x = .05 * sin(a / 2); P.tilt = .05 * sin(a); P.bow = .16; P.nod = .16 + .08 * abs(sin(PI * b)); P.left = [-.24 + .05 * sin(b * .7), .05 + .03 * abs(sin(PI * b)), -.42]; P.right = [.2 + .12 * sin(b * 1.1), .05 + .035 * abs(sin(2 * PI * b + 1)), -.42]; },
    drums: p => (b, P) => { const h = Math.pow(abs(sin(PI * b)), .6), sn = Math.pow(abs(sin(PI * b / 2 + PI / 2)), .4); P.seat = .62; P.bow = .12; P.nod = .08 * sin(PI * b); P.twist = .08 * sin(PI * b / 2); P.right = [.22, .22 + .13 * h, -.42]; P.left = [-.12, .06 + .2 * (1 - sn), -.4]; P.elbows = [1, -.5, .4]; P.footL = [-.26, .03 * abs(sin(PI * b)), -.42]; P.footR = [.2, .03 * abs(cos(PI * b / 2)), -.48]; P.cock = .06 * sin(PI * b / 2 + p); },
    /** Leaping on the beat, both fists up. */
    pogo: p => (b, P) => { const h = .24 * Math.pow(abs(sin(PI * b / 2 + (p > 3 ? PI / 2 : 0))), 1.4); P.y = -.04 + h; P.turn = .3 * sin(b * .2 + p); P.nod = -.15 * cos(PI * b); P.left = [-.24, .74 + .1 * sin(PI * b + p), -.2]; P.right = [.24, .8 - .1 * sin(PI * b + p), -.2]; P.elbows = [1, -.3, .1]; P.footL = [-.12, h, .02]; P.footR = [.12, h, -.02]; },
    /** One arm in the air, nodding hard. */
    fist: p => (b, P) => { const a = PI * b, k = abs(sin(a)); P.y = -.04 - .04 * k; P.nod = -.26 * k; P.bow = .05; P.right = [.26, .78 + .1 * k, -.24]; P.left = [-.25, .1, -.22]; P.x = .04 * sin(a / 2 + p); P.footL = [-.14, 0, -.06]; P.footR = [.14, 0, .06]; P.elbows = [.9, -.4, .2]; },
    /** Lead singer with a hand on the microphone. */
    sing: p => (b, P) => { const a = b * PI / 2 + p; P.x = .05 * sin(a); P.y = -.03 - .02 * abs(sin(PI * b)); P.tilt = .05 * sin(a); P.bow = .05; P.nod = -.06 + .05 * sin(b * .7); P.right = [.05, .47, -.3]; P.left = [-.34 - .12 * sin(b * .5), .25 + .2 * sin(b * .37 + p), -.3]; P.footL = [-.15, 0, -.08]; P.footR = [.15, 0, .06]; },
    /** Standing behind an upright bass. */
    upright: p => (b, P) => { const a = b * PI / 2 + p; P.x = .03 * sin(a); P.tilt = .03 * sin(a); P.nod = .05 * sin(PI * b); P.look = .2; P.left = [-.1, .62 - .12 * abs(sin(b * .6)), -.27]; P.right = [.12 + .03 * sin(PI * b), .02, -.36]; P.elbows = [1, -.5, .2]; P.footL = [-.2, 0, -.05]; P.footR = [.2, 0, .02]; },
    /** Bowing: the right hand saws while the left holds the neck. */
    fiddle: p => (b, P) => { const a = 2 * PI * b, q = sin(a) * (.6 + .4 * sin(b * .7)); P.y = -.02 - .02 * abs(sin(PI * b)); P.tilt = .05 * sin(b * PI / 2 + p); P.cock = -.22; P.look = .3; P.left = [-.44, .5, -.4]; P.right = [.12 + .14 * q, .44 - .05 * q, -.38]; P.elbows = [1, -.7, .3]; P.footL = [-.14, 0, -.05]; P.footR = [.14, .035 * abs(sin(PI * b)), .03]; },
    /** Hand drums at waist height. */
    hands: p => (b, P) => { const l = Math.pow(abs(sin(PI * b + .8)), .6), q = Math.pow(abs(sin(1.5 * PI * b)), .6); P.bow = .14; P.nod = .1 * sin(PI * b); P.x = .03 * sin(PI * b / 2 + p); P.left = [-.2, -.02 + .16 * l, -.38]; P.right = [.2, -.02 + .16 * q, -.38]; P.footL = [-.16, 0, 0]; P.footR = [.16, 0, 0]; },
    /** Forearms on a railing about a meter high. */
    lean: p => (b, P) => { const a = b * .3 + p; P.bow = .42; P.z = .06; P.nod = -.36; P.look = .45 * sin(a * .7); P.left = [-.2, .13, -.4]; P.right = [.2, .13, -.4]; P.footL = [-.12, 0, .1]; P.footR = [.13, 0, .24]; P.x = .015 * sin(a); },
    /** Watching, then throwing both arms up when a wave comes through. */
    cheer: p => (b, P) => { const k = Math.pow(Math.max(0, sin(b * .13 + p)), 6), a = 2 * PI * b; P.y = -.02 + .06 * k * abs(sin(a / 2)); P.nod = -.05; P.look = .4 * sin(b * .1 + p * 2); P.left = [-.26, -.04 + .85 * k, -.12 - .1 * k * sin(a)]; P.right = [.26, -.04 + .92 * k, -.12 + .1 * k * sin(a)]; const h = .1 * k * abs(sin(a / 2)); P.y += h; P.footL = [-.12, h, 0]; P.footR = [.12, h, 0]; },
    /** Sitting on the ground, knees up. */
    ground: p => (b, P) => { P.seat = .16; P.bow = -.05 + .03 * sin(b * .3 + p); P.look = .5 * sin(b * .12 + p); P.left = [-.22, .1, -.34]; P.right = [.22, .1 + (sin(b * .17 + p * 3) > .8 ? .2 : 0), -.34]; P.footL = [-.14, 0, -.55]; P.footR = [.14, 0, -.5]; },
    /** Keeping a hoop up: wear `hoop` on the hips. */
    hoop: p => (b, P) => { const a = PI * b + p; P.x = .07 * sin(a); P.z = .07 * cos(a); P.tilt = .1 * sin(a); P.lean = .1 * cos(a); P.bow = -.1 * cos(a); P.left = [-.42, .5 + .06 * sin(a), -.14]; P.right = [.42, .5 - .06 * sin(a), -.14]; P.footL = [-.16, 0, 0]; P.footR = [.16, 0, 0]; },
    /** Dabbing at a canvas. */
    paint: p => (b, P) => { P.right = [.12 + .1 * sin(b * .7 + p), .3 + .1 * sin(b * .43), -.44]; P.left = [-.24, .08, -.26]; P.look = .35 * sin(b * .15); P.nod = .06; P.tilt = .03; P.footL = [-.12, 0, 0]; P.footR = [.14, 0, .06]; }
};
/** Tube ring for MOVES.hoop. */
export const hoop = (color = '#e0457a') => b => { const n = 28; b.tube(Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI; return [.5 * cos(a) + .1, .02 + .05 * sin(a), .5 * sin(a)]; }), .014, color, 5, true); };
/**
 * Walking or running along a line [[x, z], …] and back, `speed` meters per beat. height(x, z) gives the ground.
 * Used as a pose, it also moves the person, so the line should stay near the rest of the group.
 */
export function stroll(line, { speed = .75, phase = 0, height = () => 0, run = false, side = 0 } = {}) {
    const S = [0]; for (let i = 1; i < line.length; i++) S.push(S[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const L = S.at(-1);
    const where = s => { const w = ((s % (2 * L)) + 2 * L) % (2 * L), back = w > L, d = back ? 2 * L - w : w; let i = 1; while (i < line.length - 1 && S[i] < d) i++; const t = (d - S[i - 1]) / (S[i] - S[i - 1] || 1), [ax, az] = line[i - 1], [bx, bz] = line[i], k = back ? -1 : 1, l = S[i] - S[i - 1] || 1, dx = (bx - ax) / l * k, dz = (bz - az) / l * k; return [ax + (bx - ax) * t - dz * side, az + (bz - az) * t + dx * side, Math.atan2(dx, -dz) * 180 / PI]; };
    const pose = function (b, P) { const s = b * speed + phase * 2 * L, [x, z, h] = where(s), stride = run ? .5 : .34, a = s / stride * PI / 2, q = sin(a), c = cos(a); this.x = x; this.z = z; this.y = height(x, z); this.heading = h; P.y = -.03 - (run ? .02 : .012) * cos(2 * a); P.bow = run ? .18 : .03; P.twist = .12 * q; P.footL = [-.09, Math.max(0, c) * (run ? .22 : .09), -stride * q]; P.footR = [.09, Math.max(0, -c) * (run ? .22 : .09), stride * q]; if (run) { P.left = [-.2, .2, -.2 + .2 * q]; P.right = [.2, .2, -.2 - .2 * q]; } else { P.left = [-.26, -.08, -.04 + .2 * q]; P.right = [.26, -.08, -.04 - .2 * q]; } };
    pose.where = b => where(b * speed + phase * 2 * L); return pose;
}
