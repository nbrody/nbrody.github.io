/**
 * The Mathematics Department on the fourth floor: the hall with pictures, seminar room 4130 with a talk going on, the tea
 * room 4161 across from it, office 4167, the department office 4111. Room numbers follow the department's own visitor
 * guide; the furniture and the people are ours.
 */
import * as THREE from 'three';
import { plainMaterial } from '../../../city/depth.js';
import { chalkTexture } from '../../../shared/chalkboards.js';
import { shade } from '../kit.js';
import { MOVES, random } from '../bandstand.js';
import { ART } from './art.js';
import { Room, bookcase, chair, partition, plates, sofa, table } from './rooms.js';
import { COURT_BAY, slitsIn } from './shell.js';
import { HALL, L4, R4111, R4130, R4161, R4167, WING, rect, site } from './plan.js';

const Y = L4 + .02, H = 4.2, TOP = L4 + H, WALL = '#e6e1d4', DOOR = '#a4703f', LOBBY = [24.6, 3.2, 31.3, 6.2], N = 6.1, S = 8.9;
/** Seats of 4130: rows facing the boards on the west wall. */
const ROWS = Array.from({ length: 6 }, (_, i) => 11.7 + i * .98), SEATS = [...Array.from({ length: 4 }, (_, i) => 10.5 + i * .64), ...Array.from({ length: 5 }, (_, i) => 14.4 + i * .64)];
/** Where each picture hangs: [u, v, facing]. */
export const FRAMES = [];
for (const u of [10.4, 12.2, 16.2, 20.7, 22.9]) FRAMES.push([u, N + .1, 0]); for (const u of [8.6, 10.4, 12.2, 14, 15.8, 20.6, 22.4, 24.2, 26, 27.8, 29.6]) FRAMES.push([u, S - .1, Math.PI]); for (let i = 0; i < 8; i++) FRAMES.push([7.3, 12 + i * 3.4, -Math.PI / 2]);

export function buildFourth(ctx) {
    const { decks, solids, sign, lamp } = ctx, C = { ...ctx }, r = random(4130), hall = new Room('#5b5953'), talk = new Room('#57544d'), tea = new Room('#5c584e'), office = new Room('#5a574f'), desk = new Room('#5c5951'), group = new THREE.Group();
    const floor = ([a, b, c, d], e = .12) => decks.area(rect([a - e, b - e, c + e, d + e]), site.y + Y); for (const q of [[.4, 6.1, 31.3, 8.9], LOBBY, WING, R4111, R4130, R4161, R4167]) floor(q);
    // ---- light
    const strip = (room, u, v, w = 1.2, turn = false, power = .8) => { room.light(u, v, TOP - .3, '#fff2da', power * .68, 3.4); lamp.box(u, TOP - .05, v, turn ? .26 : w, .03, turn ? w : .26, '#fff7e4'); };
    for (let u = 2; u < 31; u += 3.6) strip(hall, u, 7.5); for (let v = 11; v < 41; v += 3.8) strip(hall, 6.1, v, 1.2, true); strip(hall, 28, 4.7); hall.light(.7, 7.4, 13, '#d5e2ea', 1.1, 2.6).light(6.2, 41, 13, '#d5e2ea', 1.1, 2.6);
    for (const u of [9.4, 12.4, 15.4, 18]) for (const v of [11, 15, 19]) strip(talk, u, v, 1.3, true, .6); talk.light(14.8, 20.6, 13, '#e6ecec', .9, 3).light(17, 20.6, 13, '#e6ecec', .9, 3).light(8.6, 15, L4 + 3.4, '#fff4dd', .7, 2.6);
    for (const [u, v] of [[15.6, 2], [19.4, 2], [15.6, 4.6], [19.4, 4.6]]) strip(tea, u, v, 1.2, false, .62); for (const u of [15.6, 20]) tea.light(u, .9, 13, '#d5e2ea', .9, 2.6); for (const u of [5.6, 7.6]) strip(office, u, 3.4, 1.1, true, .55); office.light(6.7, .9, 13, '#d5e2ea', 1, 2.4); for (const v of [10.4, 12.8]) strip(desk, 2.6, v, 1.2, false, .7); desk.light(.8, 11.6, 13, '#d5e2ea', .9, 2.4);
    // ---- floors and ceilings: carpet tiles, acoustic panels
    const carpet = (room, [a, b, c, d], tone) => plates(room, [a, b, c, d], Y - .02, H, tone, '#dcd7c9', .95); carpet(hall, [.35, N, 31.35, S], '#5d6a70'); carpet(hall, LOBBY, '#8f8b80'); carpet(hall, [4.8, S, 7.4, 41.5], '#5d6a70'); carpet(talk, [7.5, 8.9, 19.3, 21.2], '#4f5b66'); carpet(tea, [13.9, .3, 21.7, 6.1], '#8d7a5c'); carpet(office, [4.5, .3, 8.7, 6.1], '#5b5f55'); carpet(desk, [.35, 8.9, 4.8, 14.1], '#5d6a70');
    // ---- walls. North side of the hall, west to east.
    const wall = (p, q, a, b, o) => partition(C, p, q, Y, TOP, a, b, o), NL = 40.1, holes = (a, b) => slitsIn(NL, a, b), open = (at, w = .98) => [{ a: at, b: at + w, h: 2.2 }];
    wall([.35, N], [4.5, N], null, [hall, WALL]); wall([4.5, N], [8.7, N], [office, '#d9dccf'], [hall, WALL], { holes: open(.95), trim: DOOR }); wall([8.7, N], [13.9, N], null, [hall, WALL]); wall([13.9, N], [21.7, N], [tea, '#dfc98f'], [hall, WALL], { holes: open(3.7, 1.5), trim: DOOR }); wall([21.7, N], [24.55, N], null, [hall, WALL]);
    wall([24.55, 3.2], [24.55, N], [hall, WALL], null); wall([31.3, 3.2], [31.3, 7.2], null, [hall, WALL]); wall([31.3, 8.65], [36.3, 8.65], [hall, '#c7b46a'], null);
    // South side and the long wing.
    wall([.35, S], [4.8, S], [hall, WALL], [desk, '#cfd8cf'], { holes: open(3.05), trim: DOOR }); wall([7.4, S], [19.3, S], [hall, WALL], [talk, WALL], { holes: open(9.9, 1.1), trim: DOOR }); wall([19.3, S], [31.3, S], [hall, WALL], null); wall([4.8, S], [4.8, 14.1], [hall, WALL], [desk, '#cfd8cf']); wall([4.8, 14.1], [4.8, 41.5], [hall, WALL], null); wall([7.4, S], [7.4, 21.2], [talk, WALL], [hall, WALL]); wall([7.4, 21.2], [7.4, 41.5], null, [hall, WALL]); wall([.35, 14.1], [4.8, 14.1], [desk, WALL], null);
    // Outer walls with the narrow windows. Holes are measured along the wall, so walls run in the direction the outline does.
    wall([.3, S], [.3, N], [hall, WALL], null, { holes: slitsIn(41.8, 41.8 - S, 41.8 - N) }); wall([.3, 14.1], [.3, S], [desk, WALL], null, { holes: slitsIn(41.8, 27.7, 32.9) }); wall([7.4, 41.45], [4.8, 41.45], [hall, WALL], null, { holes: slitsIn(40.7, 33.3, 35.9) }); wall([4.5, .3], [8.7, .3], null, [office, WALL], { holes: holes(4.5, 8.7) }); wall([13.9, .3], [21.7, .3], null, [tea, '#dfc98f'], { holes: holes(13.9, 21.7) }); wall([4.55, .3], [4.55, N], [office, '#d9dccf'], null); wall([8.65, .3], [8.65, N], null, [office, '#d9dccf']); wall([13.95, .3], [13.95, N], [tea, WALL], null); wall([21.65, .3], [21.65, N], null, [tea, WALL]);
    wall([19.25, S], [19.25, 21.2], null, [talk, WALL]); wall([7.4, 21.2], [13.7, 21.2], [talk, WALL], null); wall([13.7, 21.2], [19.3, 21.2], [talk, WALL], null, { holes: slitsIn(21.3, 0, 5.6, COURT_BAY) });
    // ---- doors and number plates
    const h = hall.b, plate = (t, u, v, rot, more = '') => sign(more ? `${t}\n${more}` : t, u, v, L4 + 1.68, more ? .5 : .32, more ? .26 : .17, rot, { bg: '#24506b', fg: '#fff', px: more ? 70 : 44, lit: true, font: 'bold {}px "Helvetica Neue", Arial, sans-serif' });
    const shut = (u, v, rot) => h.at(u, Y, v, rot, b => b.box(0, 0, .02, 1.06, 2.24, .05, '#6d4a2a').box(0, 0, .05, .94, 2.14, .04, DOOR).box(.34, 1, .09, .12, .03, .06, '#c9cdcd')), leaf = (room, u, v, rot, w = .94) => room.b.at(u, Y, v, rot, b => b.box(w / 2, 0, 0, w, 2.14, .045, DOOR).box(w - .12, 1, .04, .12, .03, .05, '#c9cdcd').box(w - .12, 1, -.04, .12, .03, .05, '#c9cdcd'));
    leaf(office, 5.48, N - .12, Math.PI / 2); leaf(tea, 17.62, N - .12, Math.PI / 2, .72); leaf(tea, 19.08, N - .12, Math.PI / 2, .72); leaf(desk, 3.42, S + .12, -Math.PI / 2); leaf(talk, 18.38, S + .12, -Math.PI / 2, 1.06);
    for (const [u, t] of [[9.05, '4165'], [13.7, '4163']]) { shut(u, N + .05, 0); plate(t, u + (u < 10 ? -.74 : .72), N + .1, 0); } plate('4167', 6.75, N + .1, 0); plate('4161', 19.42, N + .1, 0, 'Tea'); plate('4130', 17, S - .1, Math.PI, 'Seminar Room'); plate('4111', 2.95, S - .1, Math.PI, 'Mathematics');
    for (let i = 0; i < 8; i++) { const v = 16.5 + i * 3.1; shut(4.86, v, Math.PI / 2); }
    sign('MATHEMATICS', 24.65, 4.75, L4 + 2.5, 2.2, .4, Math.PI / 2, { bg: '#24506b', fg: '#fff', px: 80, lit: true, font: 'bold {}px "Helvetica Neue", Arial, sans-serif' }); sign('4130  Seminars\n4161  Tea\n4167', 24.65, 4.75, L4 + 1.75, 1.3, .72, Math.PI / 2, { bg: '#e9e4d6', fg: '#24506b', px: 100, lit: true, font: '{}px "Helvetica Neue", Arial, sans-serif' });
    // ---- pictures with their lamps
    FRAMES.forEach(([u, v, rot], i) => { const [title, , draw] = ART[i % ART.length], w = 1.02; h.at(u, 0, v, rot, b => { b.box(0, L4 + 1.05, .0, w + .12, w + .12, .04, i % 3 ? '#26231f' : '#8a6a45').box(0, L4 + 2.42, .1, .5, .04, .05, '#2a2b2c'); }); const n = [Math.sin(rot), Math.cos(rot)]; sign('', u, v, L4 + 1.62, w, w, rot, { px: 250, aspect: 1, lit: true, draw: (g, s) => draw(g, s, random(i + 5)) }); sign(title, u + n[1] * .36, v - n[0] * .36, L4 + .94, .42, .085, rot, { bg: '#f4f0e4', fg: '#2b2e30', px: 24, lit: true }); hall.light(u + n[0] * .7, v + n[1] * .7, L4 + 2.6, '#fff0cf', .22, 1); });
    for (const v of [15, 24, 33]) { h.box(6.9, Y, v + .2, .42, .44, 1.7, '#9a7748'); solids.box(...site.at(6.9, v + .2), .42, 1.7, site.rot, site.y + L4 - .5, site.y + L4 + .46); }
    // ---- seminar room 4130: boards on the west wall, a screen, nine seats to a row
    const b = talk.b, block = (u, v, w, d, top) => solids.box(...site.at(u, v), w, d, site.rot, site.y + L4 - .5, site.y + L4 + top);
    ['The Ping-Pong Lemma', 'An Example', 'A Question'].forEach((name, i) => { const v = 19.1 - i * 3.62; b.box(7.52, L4 + .86, v, .05, 1.98, 3.5, '#8a6a48').box(7.62, L4 + .88, v, .12, .04, 3.3, '#b9bcbd'); for (let k = 0; k < 4; k++) b.box(7.63, L4 + .92, v - .8 + k * .5, .02, .02, .08, '#f4f1e6'); board(group, name, 7.56, v, L4 + 1.88, 3.36, 1.86, Math.PI / 2); });
    b.box(9.2, Y, 19.9, .62, 1.12, .5, DOOR).box(9.2, L4 + 1.14, 19.9, .72, .04, .6, '#6d4a2a').box(9.2, L4 + 1.18, 19.95, .34, .02, .24, '#26282a').box(12.6, TOP - .5, 15, .42, .16, .36, '#e9e6dc').box(12.6, TOP - .34, 15, .05, .34, .05, '#8d9091').box(8.5, Y, 9.7, 1.6, .74, .6, DOOR); block(9.2, 19.9, .7, .6, 1.2); block(8.5, 9.7, 1.6, .6, .76);
    ROWS.forEach((u, i) => { SEATS.forEach((v, k) => b.at(u, Y, v, Math.PI / 2, q => chair(q, k % 9 < 4 === (i % 2 > 0) ? '#3f5f78' : '#46688a'))); block(u + .04, 11.46, .44, 2.46, .5); block(u + .04, 15.68, .44, 3.1, .5); });
    // ---- tea room 4161
    const t = tea.b; for (const [u, v] of [[15.7, 2.5], [20, 2.5]]) { t.at(u, Y, v, 0, q => { q.cyl(0, .7, 0, .62, .62, .04, '#c79a5e', 24).cyl(0, 0, 0, .05, .05, .7, '#8d9091', 8).cyl(0, 0, 0, .34, .3, .03, '#2a2b2c', 16); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .6; q.at(Math.cos(a) * .98, 0, Math.sin(a) * .98, Math.PI / 2 - a, k => chair(k, ['#a84b32', '#3f6f6a'][i % 2])); } for (let i = 0; i < 3; i++) q.cyl(.3 * Math.cos(i * 2.1), .74, .3 * Math.sin(i * 2.1), .035, .042, .09, '#f3efe4', 9); q.box(-.1, .745, .1, .3, .004, .21, '#fbfaf4', .4); }); solids.cylinder(...site.at(u, v), .66, site.y + L4 - .5, site.y + L4 + .75); }
    t.box(14.35, Y, 4.6, .66, .9, 2.4, DOOR).box(14.38, L4 + .92, 4.6, .74, .05, 2.5, '#e3ddce'); block(14.35, 4.6, .7, 2.4, .95); for (const [v, c] of [[3.8, '#b9bdbe'], [4.25, '#b9bdbe']]) t.cyl(14.3, L4 + .97, v, .14, .14, .42, c, 14).cyl(14.3, L4 + 1.39, v, .14, .03, .06, '#26282a', 14).box(14.47, L4 + 1.03, v, .08, .04, .04, '#26282a'); t.cyl(14.4, L4 + .97, 4.95, .22, .24, .02, '#f3efe4', 18); for (let i = 0; i < 14; i++) t.cyl(14.4 + .15 * Math.cos(i * 2.4) * Math.sqrt(i / 14), L4 + .99 + (i % 3) * .015, 4.95 + .15 * Math.sin(i * 2.4) * Math.sqrt(i / 14), .045, .04, .018, i % 2 ? '#c08a4a' : '#7a4a2a', 9); for (let i = 0; i < 8; i++) t.cyl(14.25 + (i % 2) * .1, L4 + .97, 5.4 + (i >> 1) * .1, .035, .042, .09, ['#f3efe4', '#a84b32', '#3f6f6a', '#e0ab3c'][i % 4], 9);
    t.at(21.1, Y, 4.7, Math.PI / 2, q => sofa(q, 1.9, '#5f7f83')); block(21.1, 4.7, .8, 1.9, .5); board(group, 'Number Theory', 21.58, 2.3, L4 + 1.75, 2.1, 1.25, -Math.PI / 2); t.box(21.6, L4 + 1.06, 2.3, .05, 1.36, 2.24, '#8a6a48').box(21.52, L4 + 1.07, 2.3, .1, .03, 2, '#b9bcbd');
    // ---- office 4167
    const o = office.b; o.at(7.75, Y, 2, 0, q => { q.box(0, .71, 0, 1.5, .04, .75, '#b98a55').box(-.5, 0, 0, .42, .7, .66, '#8a6540').box(.7, 0, 0, .04, .7, .66, '#8a6540').box(.1, .75, -.16, .22, .02, .16, '#26282a').box(.1, .77, -.16, .04, .16, .03, '#26282a').box(.1, .9, -.15, .62, .36, .03, '#17191b').box(.1, .75, .12, .4, .015, .14, '#3a3c3e').cyl(-.5, .75, .1, .035, .042, .09, '#a84b32', 9); for (let i = 0; i < 5; i++) q.box(-.35 + (r() - .5) * .3, .75 + i * .004, -.12 + (r() - .5) * .2, .21, .003, .3, '#fbfaf4', r()); }); lamp.box(7.85, L4 + .93, 1.87, .57, .3, .006, '#7fb0c9'); block(7.75, 2, 1.5, .75, .75); o.at(7.7, Y, 2.95, Math.PI, q => chair(q, '#2b2e33', '#2b2e33')); o.at(5.6, Y, 1.3, -2.2, q => chair(q, '#a84b32'));
    for (const v of [3.4, 4.75]) o.at(8.58, Y, v, -Math.PI / 2, q => bookcase(q, 1.25, 2.25, r)); block(8.42, 4.1, .32, 2.6, 2.3); board(group, 'Geometric Topology', 4.66, 3.1, L4 + 1.7, 2.3, 1.4, Math.PI / 2); o.box(4.62, L4 + .94, 3.1, .05, 1.52, 2.44, '#8a6a48').box(4.7, L4 + .96, 3.1, .1, .03, 2.2, '#b9bcbd');
    // On the sill and the shelf: a torus, a dodecahedron, a plant.
    const ring = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.2832; ring.push([5.6 + .13 * Math.cos(a), L4 + .98, .56 + .13 * Math.sin(a)]); } o.box(6.65, L4 + .84, .52, 3.9, .05, .36, '#b98a55').tube(ring, .05, '#d08a3a', 10); solidModel(o, 6.2, L4 + 1.03, .56, .13, '#5b8fb0'); o.lathe([[.08, 0], [.11, .15], [.12, .17], [0, .16]], 7.7, L4 + .89, .55, 12, '#a75f43'); for (let i = 0; i < 24; i++) { const a = i * 2.4, k = .14 + r() * .16, e = [7.7 + Math.cos(a) * k, L4 + 1.12 + r() * .3, .55 + Math.sin(a) * k]; o.face([[7.7, L4 + 1.05, .55], [e[0] - .04 * Math.sin(a), e[1] - .05, e[2] + .04 * Math.cos(a)], e, [e[0] + .04 * Math.sin(a), e[1] - .05, e[2] - .04 * Math.cos(a)]], shade('#4f8040', .8 + r() * .5)); }
    // ---- department office 4111
    const q = desk.b; q.box(2.2, Y, 11.6, 2.6, 1.05, .6, DOOR).box(2.2, L4 + 1.07, 11.55, 2.8, .05, .8, '#e3ddce'); block(2.2, 11.6, 2.6, .6, 1.1); q.box(1.7, L4 + 1.12, 11.6, .3, .2, .2, '#c9b07a').box(2.9, L4 + 1.12, 11.55, .22, .03, .3, '#fbfaf4'); for (let i = 0; i < 8; i++) for (let k = 0; k < 6; k++) q.at(.62 + i * .3, L4 + .9 + k * .22, 14, 0, s => { s.box(0, 0, 0, .28, .2, .02, '#6d5436').box(0, 0, -.14, .28, .015, .28, '#a57f50').box(-.14, 0, -.14, .015, .21, .28, '#a57f50'); if (r() < .7) s.box(0, .02, -.14, .21, .02 + r() * .05, .24, '#f4f1e6'); }); q.at(3.6, Y, 13.2, Math.PI, s => table(s, 1.4, .7)); block(3.6, 13.2, 1.4, .7, .76);
    ctx.rooms.push(hall, talk, tea, office, desk); ctx.extra.push(group);
}

/** A chalkboard from the shared collection, w by h meters, facing `rot`. */
function board(group, name, u, v, y, w, h, rot) { const [x, z] = site.at(u, v), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), plainMaterial(new THREE.MeshBasicMaterial({ map: chalkTexture(name), color: '#e8e6dc' }))); m.position.set(x, site.y + y, z); m.rotation.y = site.rot + rot; m.userData.noCollision = true; group.add(m); }
function solidModel(b, x, y, z, r, color) { const g = new THREE.DodecahedronGeometry(r), p = g.attributes.position; for (let i = 0; i < p.count; i += 3) b.face([0, 1, 2].map(k => [x + p.getX(i + k), y + p.getY(i + k), z + p.getZ(i + k)]), shade(color, .85 + (i / 9 | 0) % 3 * .15)); g.dispose(); }

/** The talk, tea across the hall, and the department at work. */
export function fourthPeople(add, look, r) {
    const base = { hat: 0, band: 0, shades: 0 }; let n = 40; const put = (u, v, du, dv, move, o = {}) => add(u, v, Y, du, dv, MOVES[move](r() * 6), look(n++, { ...base, ...o }));
    put(8.25, 14.6, -1, .05, 'paint', { skirt: 0, shirt: '#2f5f8c' }); ROWS.forEach((u, i) => SEATS.forEach((v, k) => { if ((i * 5 + k * 7 + (i * k) % 3) % 11 < 4) put(u, v, -1, 0, 'sit', { skirt: 0 }); }));
    for (const [u, v, i] of [[15.7, 2.5, 0], [15.7, 2.5, 2], [20, 2.5, 1], [20, 2.5, 3]]) { const a = i * 1.571 + .6; put(u + Math.cos(a) * .95, v + Math.sin(a) * .95, -Math.cos(a), -Math.sin(a), 'sit', { skirt: 0 }); } put(15.3, 4.9, -1, 0, 'cup'); put(17, 4.6, 1, -.4, 'cup'); put(18, 4.2, -1, .3, 'cup'); put(2.3, 12.6, 0, -1, 'pour', { skirt: 0 }); put(6.2, 20.4, 1, 0, 'cup'); put(13.2, 7.7, .2, 1, 'cup');
}
