/**
 * Dead Central, the exhibit room of the Grateful Dead Archive, just inside the front doors. The labels say what kinds of
 * things the archive keeps; every object here is a stand-in modelled for this room, and the posters are our own.
 */
import * as THREE from 'three';
import { shade } from '../kit.js';
import { BandSound } from '../bandSound.js';
import { MOVES, amp, congas, guitar, random } from '../bandstand.js';
import { Room, bookcase, partition, plates } from './rooms.js';
import { DEAD, rect, site } from './plan.js';
import { CEIL } from './mainFloor.js';
import { DYES } from '../puppets.js';

const [U0, V0, U1, V1] = DEAD, WALL = '#3a2f52', RED = '#7c2b2a', CREAM = '#efe6cd', SPOT = '#ffe2b0', TITLE = 'bold {}px "Cooper Black", "Bookman Old Style", Georgia, serif', PLAIN = '{}px Georgia, serif', TAU = Math.PI * 2;
/** Glass cases: [u, v, width, turned, what the label says]. */
export const CASES = [
    [3.6, 3.9, 2, 0, 'ENVELOPES'], [6.6, 3.9, 2, 0, 'TICKETS & PASSES'], [9.6, 3.9, 2, 0, 'LYRIC SHEETS'],
    [3.6, 7.6, 2, 0, 'BUSINESS RECORDS'], [6.6, 7.6, 2, 0, 'PHOTOGRAPHS'], [9.6, 7.6, 2, 0, 'FAN LETTERS']
];
export const sound = new BandSound(...site.at(1.6, 5.7), 'garden'); export const headphones = { on: false, at: [1.6, 5.7] };

/** Poster in the swirling manner of 1967: letters that swell to fill bands, over rings of color. All invented. */
function poster(words, h1, h2, kind) {
    return (g, w, h) => {
        g.fillStyle = `hsl(${h1},70%,22%)`; g.fillRect(0, 0, w, h); const cx = w / 2, cy = h * .47;
        for (let i = 26; i > 0; i--) { g.fillStyle = `hsl(${i % 2 ? h1 : h2},${74 - i}%,${30 + (i * 5) % 34}%)`; g.beginPath(); for (let k = 0; k <= 90; k++) { const a = k / 90 * TAU, q = w * .034 * i * (1 + .12 * Math.sin(a * (kind + 5) + i * .35)); g.lineTo(cx + q * Math.cos(a), cy + q * Math.sin(a)); } g.fill(); }
        g.fillStyle = `hsl(${h2},85%,66%)`; if (kind === 0) for (let k = 0; k < 12; k++) { g.save(); g.translate(cx, cy); g.rotate(k * TAU / 12); g.beginPath(); g.ellipse(0, -w * .17, w * .045, w * .12, 0, 0, TAU); g.fill(); g.restore(); } else if (kind === 1) { g.beginPath(); g.moveTo(cx - w * .24, cy + w * .16); g.quadraticCurveTo(cx - w * .1, cy - w * .3, cx, cy - w * .08); g.quadraticCurveTo(cx + w * .1, cy - w * .34, cx + w * .26, cy + w * .16); g.fill(); g.fillStyle = `hsl(${h1},70%,22%)`; g.beginPath(); g.arc(cx + w * .02, cy - w * .2, w * .07, 0, TAU); g.fill(); } else { for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(cx, cy + w * .26); g.quadraticCurveTo(cx + (k - 3) * w * .13, cy, cx + (k - 3) * w * .075, cy - w * .24); g.lineWidth = w * .02; g.strokeStyle = g.fillStyle; g.stroke(); g.beginPath(); g.arc(cx + (k - 3) * w * .075, cy - w * .26, w * .038, 0, TAU); g.fill(); } }
        const band = (t, y, H, bend) => { const n = t.length, W = w * .9 / n; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; [...t].forEach((c, i) => { const k = (i + .5) / n * 2 - 1, s = 1 + bend * (1 - k * k); g.save(); g.translate(w / 2 + k * w * .45, y); g.font = `bold ${H}px "Cooper Black", "Bookman Old Style", Georgia, serif`; const m = g.measureText(c).width || 1; g.scale(Math.min(2.2, W * .96 / m), s); g.fillText(c, 0, 0); g.restore(); }); };
        g.fillStyle = CREAM; band(words[0], h * .155, h * .1, .5); g.fillStyle = `hsl(${h2},85%,70%)`; band(words[1], h * .9, h * .075, .35); g.fillStyle = CREAM; band(words[2], h * .97, h * .042, 0);
    };
}
const POSTERS = [[['MIDNIGHT', 'GARDEN BAND', 'LIGHTS BY MOONBEAM'], 272, 32, 0], [['REDWOOD', 'CARNIVAL', 'TWO NIGHTS ONLY'], 352, 48, 1], [['SLOW RIVER', 'STRING CO', 'DANCING ALL NIGHT'], 200, 18, 2], [['BLUE HERON', 'AND FRIENDS', 'BRING A BLANKET'], 160, 330, 0], [['OPEN SKY', 'JUBILEE', 'NEW YEAR'], 24, 190, 1]];

export function buildDead(ctx) {
    const { decks, solids, sign, lamp, glass } = ctx, C = { ...ctx }, room = new Room('#4c4854'), b = room.b, r = random(1965); decks.area(rect(DEAD), site.y + .02);
    plates(room, DEAD, 0, CEIL, '#4a3a31', '#17171c', .9); for (let i = 0; i < 28; i++) b.box(U0 + .23 + i * .456, .024, (V0 + V1) / 2, .012, .004, V1 - V0, '#2e231d');
    partition(C, [U1, V0], [U1, V1], 0, CEIL, null, [room, WALL], { holes: [{ a: 4, b: 7, h: 2.7 }] }); partition(C, [U0 + .05, V0], [U0 + .05, V1], 0, CEIL, [room, RED], null); partition(C, [U0, V1 - .05], [U1, V1 - .05], 0, CEIL, [room, WALL], null);
    // Track lights on black rails.
    for (const v of [2.3, 5.7, 9.4]) { b.box(6.6, CEIL - .25, v, 12, .05, .06, '#0c0c0f'); for (let i = 0; i < 7; i++) { const u = 1.4 + i * 1.75; b.at(u, CEIL - .5, v, 0, q => q.cyl(0, 0, 0, .06, .08, .24, '#0c0c0f', 10)); lamp.cyl(u, CEIL - .515, v, .05, .05, .012, '#fff2d0', 10); if (i % 2 === 0) room.light(u, v, CEIL - .7, SPOT, .62, 2.6); } }
    for (let i = 0; i < 6; i++) { room.light(1.4 + i * 2.1, V1 - 1, 3, SPOT, .5, 1.5); room.light(1.2, 1.6 + i * 1.8, 3, SPOT, .4, 1.4); } for (const u of [3, 7, 11]) room.light(u, .9, 2.6, '#c7d6e0', .55, 2.4);
    // Over the door from the lobby.
    sign('DEAD CENTRAL', 13.14, 5.85, 3.42, 2.9, .62, Math.PI / 2, { bg: '#24182f', fg: '#ffcf6b', px: 120, lit: true, font: TITLE, border: '#8d3f6a' }); sign('Exhibits from the Grateful Dead Archive', 13.13, 5.85, 2.93, 2.7, .2, Math.PI / 2, { bg: '#5b2a24', fg: CREAM, px: 44, lit: true, font: PLAIN });
    // Back wall: posters in frames. Left wall: the story in panels.
    POSTERS.forEach(([w, h1, h2, kind], i) => { const u = 1.75 + i * 2.35; b.box(u, 1.05, V1 - .13, 1.36, 1.98, .05, '#17130f'); sign('', u, V1 - .17, 2.04, 1.24, 1.86, Math.PI, { px: 400, aspect: 1.24 / 1.86, lit: true, draw: poster(w, h1, h2, kind) }); });
    sign('THE GRATEFUL DEAD ARCHIVE', U0 + .16, 5.7, 3.7, 6.4, .5, Math.PI / 2, { bg: RED, fg: '#ffcf6b', px: 90, lit: true, font: TITLE });
    for (const [v, t] of [[2.2, 'Mickey Hart and Bob Weir\nannounced the gift of the\nband\'s archive to this\nuniversity in April 2008.'], [9.2, 'This room opened on\nJune 29, 2012.\nMany items can also\nbe seen online.']]) sign(t, U0 + .16, v, 1.95, 1.9, 1.25, Math.PI / 2, { bg: CREAM, fg: '#2b2430', px: 260, lit: true, font: PLAIN });
    // A listening corner between the panels: two chairs, headphones, shelves of records.
    b.at(U0 + .14, 0, 5.7, Math.PI / 2, q => { q.box(0, .78, .28, 2.3, .06, .56, '#2a1f1a').box(-1.1, 0, .28, .06, .78, .5, '#2a1f1a').box(1.1, 0, .28, .06, .78, .5, '#2a1f1a').box(0, .3, .28, 2.2, .04, .5, '#2a1f1a').box(-.6, .84, .3, .5, .1, .4, '#1a1b1e').cyl(-.64, .94, .3, .15, .15, .015, '#0a0a0b', 24).cyl(-.64, .955, .3, .05, .05, .004, '#c8463a', 16).box(-.4, .955, .32, .02, .015, .22, '#c9cdcd'); for (let i = 0; i < 62; i++) q.box(-1.02 + i * .033, .34, .28, .008 + r() * .014, .31, .31, ['#c8463a', '#e0ab3c', '#2f6fae', '#efe6cd', '#3f7a5a', '#5b4a86', '#22242a'][r() * 7 | 0]); for (const x of [.2, .7]) { q.tube(Array.from({ length: 11 }, (_, i) => { const a = Math.PI * i / 10; return [x + .1 * Math.cos(a), .9 + .13 * Math.sin(a), .3]; }), .012, '#17181a', 6); for (const s of [-1, 1]) q.box(x + s * .1, .84, .3, .035, .09, .08, '#17181a'); } });
    solids.box(...site.at(U0 + .42, 5.7), .56, 2.3, site.rot, site.y - 1, site.y + .85); for (const v of [5.1, 6.5]) { b.cyl(1.5, 0, v, .2, .17, .42, '#5b2a5a', 16).cyl(1.5, .42, v, .21, .21, .07, '#8d3f6a', 16); }
    // Glass cases on dark plinths.
    CASES.forEach(([u, v, w, , label], k) => {
        const d = .95, top = .92; b.box(u, 0, v, w, top, d, '#26202b').box(u, top, v, w - .06, .02, d - .06, k % 2 ? '#e8dcc0' : '#4b2f63'); for (const s of [-1, 1]) for (const e of [-1, 1]) b.box(u + s * (w / 2 - .01), top, v + e * (d / 2 - .01), .02, .42, .02, '#c9b27a'); for (const e of [-1, 1]) b.box(u, top + .42, v + e * (d / 2 - .01), w, .02, .02, '#c9b27a'); for (const s of [-1, 1]) b.box(u + s * (w / 2 - .01), top + .42, v, .02, .02, d, '#c9b27a');
        glass.box(u, top + .02, v, w - .02, .41, d - .02, '#b9c9cc'); solids.box(...site.at(u, v), w, d, site.rot, site.y - 1, site.y + top + .44); for (const s of [0, Math.PI]) sign(label, u, v + (s ? -1 : 1) * (d / 2 + .005), .62, 1.5, .2, s, { bg: CREAM, fg: '#2b2430', px: 50, lit: true, font: 'bold {}px Georgia, serif' }); room.light(u, v, top + .8, SPOT, .5, .9);
        b.at(u, top + .025, v, 0, q => FILL[k](q, r));
    });
    // Along the inner wall: instruments on a low stage, a small loudspeaker wall, tie-dye.
    b.box(11.4, 0, 9.9, 2.9, .28, 2.3, '#1c1a20').box(11.4, .28, 9.9, 2.84, .012, 2.24, '#6e3340'); solids.box(...site.at(11.4, 9.9), 2.9, 2.3, site.rot, site.y - 1, site.y + 1.1); b.at(12.2, .29, 10.3, Math.PI, q => amp(q, .7, .85, '#2c2321', '#8a7a5c')).at(12.1, .29, 9.4, Math.PI, congas).at(10.7, 1.02, 10.45, Math.PI, q => { q.cyl(0, -.73, .25, .2, .16, .03, '#2a2b2d', 10).beam([0, -.7, .25], [0, .1, .02], .03, .03, '#2a2b2d'); guitar('#a4552a', '#5b3420', 0)(q); }).at(11.4, 1.02, 10.45, Math.PI, q => { q.cyl(0, -.73, .25, .2, .16, .03, '#2a2b2d', 10).beam([0, -.7, .25], [0, .1, .02], .03, .03, '#2a2b2d'); guitar('#2f5f7d', '#6b4526', .1)(q); }); sign('INSTRUMENTS', 11.4, 8.73, .15, 1.3, .17, Math.PI, { bg: CREAM, fg: '#2b2430', px: 40, lit: true, font: 'bold {}px Georgia, serif' });
    for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) { const x = 9.4 + i * .27, y = .62 + j * .27; b.box(x, y, 1.02, .255, .255, .22, '#1b1c1f'); for (const [p, q] of j < 3 ? [[0, 0]] : [[-.06, -.06], [.06, -.06], [-.06, .06], [.06, .06]]) disc(b, x + p, y + .128 + q, 1.135, j < 3 ? .1 : .05, '#5a5d61'); } b.box(10.48, 0, 1.05, 2.7, .6, .7, '#26202b'); solids.box(...site.at(10.48, 1.05), 2.7, .7, site.rot, site.y - 1, site.y + 2.3); sign('THE WALL OF SOUND, 1974 · MODEL', 10.48, 1.41, .36, 2.3, .2, 0, { bg: CREAM, fg: '#2b2430', px: 44, lit: true, font: 'bold {}px Georgia, serif' });
    // A bronze hand on a column, for the one in the collection.
    b.box(6.6, 0, 1.5, .5, 1.05, .5, '#26202b').box(6.6, 1.05, 1.5, .56, .04, .56, '#c9b27a'); hand(b, 6.6, 1.09, 1.5); solids.box(...site.at(6.6, 1.5), .5, .5, site.rot, site.y - 1, site.y + 1.5); sign('BRONZE HAND', 6.6, 1.76, .8, .46, .13, 0, { bg: CREAM, fg: '#2b2430', px: 34, lit: true, font: 'bold {}px Georgia, serif' }); room.light(6.6, 2.4, 2.4, '#ffd28a', .8, 1);
    b.at(3.4, 0, .85, 0, q => bookcase(q, 2.4, 1.5, r, { wood: '#3a2a20' })); solids.box(...site.at(3.4, 1), 2.4, .36, site.rot, site.y - 1, site.y + 1.5); const D = 40; for (let i = 0; i < D; i++) for (let j = 0; j < 22; j++) { const x = (i + .5) / D - .5, y = (j + .5) / 22 - .5, q = Math.hypot(x * 1.8, y), a = Math.atan2(y, x * 1.8), t = (q * 5 + a / TAU * 2 + 9) % 1; b.box(12.88, 2.05 + y * 1.5, 9.9 + x * 2.6, .01, 1.5 / 22 + .002, 2.6 / D + .002, `#${new THREE.Color().setHSL(t, .72, .5 + .12 * Math.sin(q * 30)).getHexString()}`); }
    ctx.rooms.push(room);
}
const disc = (b, x, y, z, k, c) => { for (let i = 0; i < 12; i++) b.face([[x, y, z], [x + k * Math.cos(i * TAU / 12), y + k * Math.sin(i * TAU / 12), z], [x + k * Math.cos((i + 1) * TAU / 12), y + k * Math.sin((i + 1) * TAU / 12), z]], shade(c, i % 2 ? 1 : .9)); };
const sheet = (q, x, z, w, d, c, a = 0, y = 0) => q.at(x, y, z, a, k => k.box(0, 0, 0, w, .004, d, c));
const writing = (q, x, z, w, n, a, y, c = '#3a3c48') => q.at(x, y + .005, z, a, k => { for (let i = 0; i < n; i++) k.box(-w * .06 * (i % 3), .0, -.09 + i * .03, w * (.62 + .1 * (i % 4)), .001, .006, c); });
/** What lies in each case. */
const FILL = [
    (q, r) => { for (let i = 0; i < 15; i++) { const x = -.8 + (i % 5) * .4, z = -.27 + (i / 5 | 0) * .27, a = (r() - .5) * .3, c = ['#f3ecd8', '#cfe0d6', '#f0c9a0', '#e7d3e6'][i % 4]; sheet(q, x, z, .3, .19, c, a, .002); q.at(x, .007, z, a, k => { const h = i * 47 % 360, col = l => `#${new THREE.Color().setHSL(h / 360, .75, l).getHexString()}`; k.box(.115, 0, -.065, .04, .002, .045, '#a03a30'); for (let m = 0; m < 7; m++) k.box(-.09 + .05 * Math.cos(m * .9), 0, .01 + .05 * Math.sin(m * .9), .022, .002, .022, col(.4 + m * .05), m); k.box(.05, 0, .03, .1, .001, .006, '#3a3c48').box(.05, 0, .05, .08, .001, .006, '#3a3c48'); }); } },
    (q, r) => { for (let i = 0; i < 21; i++) sheet(q, -.82 + (i % 7) * .27, -.27 + (i / 7 | 0) * .27, .2, .085, ['#c8463a', '#e0ab3c', '#2f6fae', '#efe6cd', '#3f7a5a'][i % 5], (r() - .5) * .5, .003); for (let i = 0; i < 9; i++) { const x = -.75 + i * .19, z = .14 * (i % 2 ? 1 : -1); q.cyl(x, .01, z, .05, .05, .004, ['#8d3f6a', '#ffcf6b', '#2f7f86'][i % 3], 14).cyl(x, .015, z, .028, .028, .002, '#f6efdc', 10); } },
    (q, r) => { for (let i = 0; i < 4; i++) { const x = -.7 + i * .47, a = (r() - .5) * .16; sheet(q, x, 0, .3, .42, '#f3ead0', a, .003); writing(q, x, -.06, .22, 9, a, .004); } q.beam([.05, .02, .33], [.2, .02, .36], .012, .012, '#c8463a'); },
    (q, r) => { for (const x of [-.68, 0, .68]) q.at(x, 0, 0, (r() - .5) * .2, k => { k.box(0, 0, 0, .54, .03, .4, '#3a2a20').box(-.13, .03, 0, .25, .012, .36, '#f3ead0').box(.13, .03, 0, .25, .012, .36, '#f6efdc'); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.box(s * .13, .043, -.14 + i * .035, .19 - (i % 3) * .03, .001, .006, '#44506a'); }); },
    (q, r) => { for (let i = 0; i < 12; i++) { const x = -.78 + (i % 6) * .31, z = i < 6 ? -.18 : .18, a = (r() - .5) * .2, g = .2 + r() * .25; sheet(q, x, z, .26, .2, '#f4f1e8', a, .003); q.at(x, .008, z, a, k => { k.box(0, 0, 0, .23, .001, .17, [g, g, g * 1.03]); for (let m = 0; m < 4; m++) k.box(-.075 + m * .05, .001, .02, .022, .001, .07 + r() * .03, [.05, .05, .06]).box(-.075 + m * .05, .001, -.035, .02, .001, .022, [.75, .72, .68]); }); } },
    (q, r) => { for (let i = 0; i < 7; i++) { const x = -.76 + i * .25, z = (i % 2 - .5) * .22, a = (r() - .5) * .7; sheet(q, x, z, .24, .34, ['#f6efdc', '#dfe7ea', '#f3e0b8'][i % 3], a, .003 + i * .004); writing(q, x, z - .04, .18, 7, a, .004 + i * .004, ['#2f3f7a', '#7a2f3f', '#33363a'][i % 3]); } }
];
/** A right hand, palm forward, fingers slightly bent; the middle finger is short, as Garcia's was. */
function hand(b, x, y, z) {
    const B = '#b0793a'; b.at(x, y, z, 0, q => { q.cyl(0, 0, 0, .05, .042, .1, B, 14); for (let i = 0; i < 6; i++) q.box(0, .09 + i * .02, 0, .1 + .008 * i, .024, .045 - i * .002, shade(B, .9 + i * .03)); for (const [u, L, a] of [[-.055, .115, -.14], [-.019, .06, -.03], [.019, .13, .04], [.054, .1, .15]]) { q.beam([u, .2, 0], [u + a * L * .6, .2 + L * .6, .008], .028, .026, B, true).beam([u + a * L * .6, .2 + L * .6, .008], [u + a * L, .2 + L, .03], .025, .023, shade(B, 1.12), true); } q.beam([-.055, .12, .01], [-.11, .19, .03], .034, .03, B, true).beam([-.11, .19, .03], [-.125, .245, .04], .029, .026, shade(B, 1.1), true); });
}
/** Visitors at the cases. */
export function deadPeople(add, look, r) {
    const base = { hat: 0, band: 0 }; let n = 80; const put = (u, v, du, dv, move, o = {}) => add(u, v, .02, du, dv, MOVES[move](r() * 6), look(n++, { ...base, ...o })); put(3.2, 5.05, .1, -1, 'cup', { dye: DYES[0] }); put(4.1, 5, -.1, -1, 'cup'); put(9.4, 6.4, 0, 1, 'cup'); put(7.1, 9.6, .1, 1, 'cup'); put(8.1, 9.7, -.2, 1, 'cup'); put(10.5, 2.6, 0, -1, 'cup'); put(1.5, 6.5, -1, 0, 'sit', { skirt: 0 }); put(12, 7.7, -.2, -1, 'cup', { shirt: '#5b4a86' });
}
