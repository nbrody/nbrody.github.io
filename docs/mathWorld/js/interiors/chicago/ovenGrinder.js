/**
 * Chicago Pizza and Oven Grinder Company, half a flight below Clark Street. High-backed wooden booths, colored-glass
 * lamps and the food are what the place is known for; the floor plan is an interpretation, not a survey.
 */
import * as THREE from 'three';
import { Room } from './room.js';
import { Batch } from '../../cities/santaCruz/kit.js';

const WOOD = '#6a4024', DARK = '#3f2415', BRICK = '#8a4b38', CREAM = '#e4d2ac', CRUST = '#c98d46', CHEESE = '#f3cf74', GREEN = '#245040';
const X = 6, Z = 9.5, H = 3.1, clamp = v => Math.min(1, Math.max(0, v));

export class OvenGrinderInterior extends Room {
    constructor(group) { super(group); this.name = 'Chicago Pizza and Oven Grinder Co.'; this.spawnZ = 8.3; this.flip = 0; this.turning = false; }
    getTerrainHeight(x, z) { return Math.abs(x) < 1.6 ? .6 * clamp((z - 6.4) / 1.3) : 0; }

    async generate() {
        this.begin(); const b = this.b, p = this.p;
        for (let i = 0; i < 24; i++) b.box(-X + .25 + i * .5, -.1, 0, .5, .1, 2 * Z, i % 3 ? '#5d3a24' : '#51311e'); b.box(0, H, 0, 2 * X, .12, 2 * Z, '#4a2d1b'); for (let i = 0; i < 10; i++) b.box(0, H - .22, -Z + 1 + i * 1.95, 2 * X, .22, .2, DARK);
        this.wall('z', -X, -Z, Z, 0, H, CREAM); this.wall('z', X, -Z, Z, 0, H, CREAM); this.wall('x', Z, -X, X, 0, H + .8, CREAM); this.wall('x', -Z, -X, X, 0, H, BRICK);
        for (const s of [-1, 1]) this.panels('z', s * X, -Z, Z, 0, 1.5, -s, WOOD, DARK); this.panels('x', Z, -X, X, 0, 1.5, -1, WOOD, DARK, [[-1.6, 1.6]]);
        // entry steps, rails and the host's stand
        b.box(0, 0, 8.6, 3.2, .6, 1.8, '#7a6a5a'); b.box(0, 0, 7.45, 3.2, .4, .5, '#7a6a5a'); b.box(0, 0, 6.95, 3.2, .2, .5, '#7a6a5a'); for (const s of [-1, 1]) { this.solid(s * 1.75, 0, 8, .2, 1.6, 3); p.box(s * 1.75, 0, 8.6, .16, 1.5, 1.8, WOOD); p.box(s * 1.75, 1.5, 8.6, .22, .08, 1.9, DARK); p.beam([s * 1.75, 1.5, 7.7], [s * 1.75, .95, 6.5], .09, .09, DARK); p.box(s * 1.75, 0, 6.5, .14, 1, .14, DARK); }
        this.group.add(this._buildExitPortal({ name: 'Exit to Clark Street', signText: 'CLARK ST', y: .6, z: Z - .3, rotY: Math.PI, tint: 0xB98A44 })); this.group.children.at(-1).scale.set(.72, .72, .72);
        p.box(2.9, 0, 5.7, .8, 1.08, .55, WOOD); p.box(2.9, 1.08, 5.7, .95, .06, .7, DARK); this.solid(2.9, 0, 5.7, .95, 1.2, .7); this.person(3.6, 0, 5.7, Math.PI / 2, { shirt: '#f0ebdf', apron: GREEN, skin: '#c98f69' }); this.lampShade(2.65, 1.14, 5.7, .15, 3);
        this.note('The host', 'No reservations, and no list either: the host is famous for simply remembering who arrived when. Give the size of your party, then wait to be recognized.', 3.1, 0, 5.7, 1.6, 1.9, 1.1);
        // booths down both walls
        for (const s of [-1, 1]) for (let i = 0; i < 5; i++) this.booth(s, -6.2 + i * 2.45, i * 2 + (s > 0));
        for (const [i, z] of [-4.9, -2.2, .5, 3.2].entries()) this.roundTable(z, i);
        this.kitchen(); this.walls(); this.flipStation();
        this.lamps([[-3.9, 2.2, -5, 11, 9], [3.9, 2.2, -5, 11, 9], [-3.9, 2.2, 0, 11, 9], [3.9, 2.2, 0, 11, 9], [-3.9, 2.2, 4, 10, 9], [0, 2.5, -2, 16, 11], [0, 2.7, 6.6, 15, 10], [0, 2.4, -8.1, 14, 9, '#ffb066']], { ambient: .55, hemi: .75 });
        this.finish();
    }

    /** Colored-glass shade, open at the bottom. */
    lampShade(x, y, z, r, stem = 0) {
        const C = ['#b5472d', '#d99a35', '#3f7d58', '#e6c878']; if (stem) this.m.cyl(x, y, z, .06, .015, .34, '#6b5a3c', 8); const Y = stem ? y + .3 : y; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, c = (i + 1) / 12 * 6.2832, P = (q, R, h) => [x + Math.cos(q) * R, Y + h, z + Math.sin(q) * R]; this.l.face([P(a, r, .1), P(c, r, .1), P(c, r * .25, r * .8 + .1), P(a, r * .25, r * .8 + .1)], C[i % 2 ? 1 : 3]); this.l.face([P(a, r, 0), P(c, r, 0), P(c, r, .1), P(a, r, .1)], C[i % 2 ? 0 : 2]); this.m.beam(P(a, r * 1.01, .1), P(a, r * .26, r * .8 + .105), .008, .008, '#2c241a'); }
        this.l.disc(x, Y + .03, z, r * .8, '#ffe9b8', 12); if (!stem) this.m.cyl(x, Y + r * .8 + .1, z, .01, .01, H - Y - r * .8 - .1, '#2c241a', 5, false);
    }
    booth(s, z, k) {
        const p = this.p, cx = s * (X - 1.12); for (const e of [-1, 1]) { p.box(cx, .1, z + e * .84, 1.9, .34, .44, WOOD); p.box(cx, .44, z + e * .82, 1.86, .07, .42, '#7b2f28'); p.box(cx, 0, z + e * 1.12, 2, 1.62, .1, DARK); for (let i = 0; i < 3; i++) p.box(cx - .62 + i * .62, .62, z + e * 1.06, .5, .8, .03, WOOD); p.box(cx, 1.62, z + e * 1.12, 2.06, .08, .18, WOOD); this.solid(cx, 0, z + e * 1.02, 2, 1.62, .5); p.cyl(cx - s * 1, 0, z + e * 1.12, .075, .06, 1.86, DARK, 8); p.sphere(cx - s * 1, 1.92, z + e * 1.12, .085, WOOD, 8); }
        p.box(cx + s * .05, .7, z, 1.75, .06, .78, '#8a5a33'); p.box(cx + s * .05, .08, z, .16, .62, .5, DARK); this.solid(cx, 0, z, 1.9, .8, .78); this.lampShade(cx + s * .05, 1.72, z, .25);
        this.place(cx - s * .35, .76, z - .18, k); this.place(cx + s * .35, .76, z + .16, k + 1); this.glass(cx, .76, z - .05, k); this.glass(cx + s * .72, .76, z - .2, k + 1); if (k % 3 === 0) this.bread(cx + s * .02, .77, z + .02);
        const look = [['#4e6a86', '#d9a47c', '#5a3a20'], ['#8b3f35', '#8a5a3c', '#1f1713'], ['#5d7048', '#e2b594', '#a77a43'], ['#6b4a78', '#b67e58', '#241a15'], ['#c2a15c', '#6d452f', '#1a1412']]; if (k % 5 !== 4) for (const [e, q] of [[-1, k], [1, k + 2]]) { const [shirt, skin, hair] = look[q % 5]; this.person(cx - s * .2, .02, z + e * .86, e < 0 ? Math.PI : 0, { sit: true, shirt, skin, hair, reach: .26 }); }
    }
    plate(x, y, z, r = .15) { this.p.lathe([[.02, .004], [r * .7, .004], [r, .022], [r * .98, .028], [r * .68, .012], [.01, .012]], x, y, z, 18, '#f1ece0'); }
    /** A pizza pot pie turned out on its plate, or a salad. */
    place(x, y, z, k) {
        this.plate(x, y, z, .17); if (k % 4 === 3) { for (let i = 0; i < 9; i++) this.b.sphere(x + Math.cos(i * 2.4) * .06 * (i % 3), y + .05 + .012 * (i % 4), z + Math.sin(i * 2.4) * .06 * (i % 3), .05, ['#5f8f3c', '#7fa84c', '#4c7a35'][i % 3], 7, .6); for (let i = 0; i < 4; i++) this.p.sphere(x + Math.cos(i * 1.6) * .07, y + .085, z + Math.sin(i * 1.6) * .07, .022, '#c5372c', 8); return; }
        this.pie(this.b, this.p, x, y + .012, z);
    }
    pie(b, p, x, y, z) { b.lathe([[.1, 0], [.135, .012], [.142, .035], [.125, .05], [.108, .044]], x, y, z, 18, CRUST); p.lathe([[.112, .04], [.09, .062], [.05, .072], [.001, .074]], x, y, z, 18, CHEESE); for (let i = 0; i < 6; i++) p.sphere(x + Math.cos(i * 2.4) * .06, y + .058, z + Math.sin(i * 2.4) * .06, .018, i % 2 ? '#c2502c' : '#e9b75a', 7, .5); }
    bread(x, y, z) { this.b.lathe([[.01, .012], [.12, .02], [.2, .014], [.235, .03], [.24, .012], [.23, .002]], x, y, z, 22, '#d9a75c'); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = .05 + .012 * i; this.b.sphere(x + Math.cos(a) * r, y + .018, z + Math.sin(a) * r, .02 + .006 * (i % 3), i % 3 ? '#b9793a' : '#8a5426', 7, .45); } }
    glass(x, y, z, k) { this.g.cyl(x, y, z, .03, .037, .14, '#eadfc8', 10, false); this.p.cyl(x, y + .005, z, .027, .032, .1, k % 2 ? '#c9822e' : '#6f1f26', 10); }
    roundTable(z, i) { const p = this.p; p.cyl(0, .7, z, .58, .58, .05, '#8a5a33', 24); p.cyl(0, 0, z, .26, .06, .7, DARK, 10); this.solid(0, 0, z, 1.1, .8, 1.1); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); this.chair(s * .86, 0, z + c * .86, a, '#7b2f28'); if (i !== 1) this.place(s * .33, .755, z + c * .33, i + k); if ((i + k) % 3 && i !== 1) this.person(s * .84, .02, z + c * .84, a, { sit: true, shirt: ['#40566e', '#9a5a3a', '#4c6a4a', '#7a3f55'][(i * 2 + k) % 4], skin: ['#e0b08c', '#8a5a3c', '#c28f67'][(i + k) % 3], hair: ['#2c1f18', '#7a5227', '#16110e'][(i + 2 * k) % 3], reach: .26 }); } if (i !== 1) this.bread(0, .76, z); this.lampShade(0, 2.05, z, .3); }

    kitchen() {
        const b = this.b, p = this.p, z = -Z + .1; for (let j = 0; j < 14; j++) for (let i = 0; i < 16; i++) b.box(-X + .4 + i * .76 + (j % 2) * .37, .06 + j * .22, z + .04, .7, .18, .05, ['#8f4d3a', '#9a5641', '#834433', '#a05f47'][(i * 7 + j * 5) % 4]);
        for (const x of [-2.1, 2.1]) { this.m.box(x, .1, z + .5, 2.6, 1.95, 1, '#8d8f8e'); for (const y of [.5, 1.2]) { b.box(x, y, z + 1.01, 2.2, .5, .02, '#1c1512'); this.l.box(x, y + .05, z + 1.03, 2, .36, .01, '#e2762a'); this.m.box(x, y + .55, z + 1.06, 2, .05, .06, '#d6d8d6'); for (let i = 0; i < 6; i++) { b.cyl(x - .8 + i * .32, y + .06, z + 1.02, .08, .12, .1, '#efe7d6', 12); p.cyl(x - .8 + i * .32, y + .16, z + 1.02, .12, .1, .03, '#d49a50', 12); } } this.solid(x, 0, z + .5, 2.6, 2.1, 1.1); }
        p.box(0, 0, -7.3, 8.4, 1.05, .6, WOOD); p.box(0, 1.05, -7.3, 8.6, .07, .75, '#c9a778'); this.solid(0, 0, -7.3, 8.6, 1.2, .75); for (let i = 0; i < 9; i++) p.box(-3.7 + i * .925, .18, -6.98, .78, .7, .04, DARK);
        for (let i = 0; i < 7; i++) { const x = -3.6 + i * .5; for (let j = 0; j < 4; j++) p.cyl(x, 1.12 + j * .05, -7.35, .075, .12, .07, '#f1ece0', 14, false); } for (let i = 0; i < 3; i++) this.bread(1.1 + i * .62, 1.13, -7.3); for (const x of [3.3, 3.7]) { b.cyl(x, 1.12, -7.3, .13, .13, .2, '#b98d55', 14); for (let i = 0; i < 8; i++) b.sphere(x + Math.cos(i * 2.4) * .07, 1.34, -7.3 + Math.sin(i * 2.4) * .07, .05, '#ece3d0', 8, .7); }
        this.person(-1.4, 0, -7.95, Math.PI, { shirt: '#f4f1ea', apron: '#f4f1ea', skin: '#a56f4b' }); this.person(1.7, 0, -7.95, Math.PI, { shirt: '#f4f1ea', apron: GREEN, skin: '#e0b08c', hair: '#6b4325' }); p.box(0, 2.35, -7.2, 8.6, .3, .18, DARK); this.signs.board('PIZZA POT PIE   ·   MEDITERRANEAN BREAD   ·   OVEN GRINDERS', 0, 2.5, -7.1, 7.6, .24, 0, { bg: '#3f2415', fg: '#f0d596' });
        this.note('Mediterranean bread', 'As wide as the table and mostly crust: a thin round of dough brushed with olive oil, dusted with herbs, garlic and Romano, and baked until it blisters.', 1.7, .9, -7.2, 2.4, .8, 1); this.note('The ovens', 'Each pot pie is baked in its own ceramic bowl: sauce, sausage or not, whole mushrooms and cheese underneath, and dough stretched over the top like a lid.', -2.2, .9, -7.4, 3.4, 1.2, 1);
    }
    walls() {
        const pic = (id, x, y, z, w, h, rot, draw) => { this.signs.board(id, x, y, z, w, h, rot, { px: Math.round(170 * h), draw }); };
        for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = -4.98 + i * 2.45; if (i < 4) { this.lampShade(s * (X - .2), 2.28, z, .13); } const zz = -6.2 + i * 2.45; pic('pic' + s + i, s * (X - .19), 2.3, zz, 1.05, .72, -s * Math.PI / 2, (g, W, H) => this.street(g, W, H, i + (s > 0 ? 5 : 0))); }
        this.signs.board('EST. 1972', -3.9, 2.3, Z - .16, 1.8, .5, Math.PI, { bg: GREEN, fg: '#f0d596', border: '#c99a4a' }); this.signs.board('CASH OR CHECK, PLEASE', 3.9, 2.3, Z - .16, 1.9, .34, Math.PI, { bg: '#3f2415', fg: '#f0d596', border: '#c99a4a' });
        this.p.box(-3.9, .4, 8.9, 2.6, .08, .6, WOOD); for (const x of [-5, -2.8]) this.p.box(x, 0, 8.9, .1, .4, .5, DARK); this.solid(-3.9, 0, 8.9, 2.6, .5, .6); this.person(-4.5, 0, 8.9, 0, { sit: true, shirt: '#3f5f6e' }); this.person(-3.5, 0, 8.9, 0, { sit: true, shirt: '#8b5a35', skin: '#8a5a3c' });
        this.note('This house and its street', 'The restaurant opened in 1972 in this brownstone at 2121 North Clark. Across the street stood the garage of the St. Valentine’s Day Massacre of 1929, torn down in 1967, and a neighborhood story has lookouts watching it from upstairs here.', -3.9, 1.6, Z - .3, 2.2, 1.1, .4);
    }
    street(g, W, H, k) { g.fillStyle = '#2c1a10'; g.fillRect(0, 0, W, H); const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#d8c59a'); s.addColorStop(1, '#a98c60'); g.fillStyle = s; g.fillRect(W * .06, H * .09, W * .88, H * .82); for (let i = 0; i < 6; i++) { const h = H * (.3 + .08 * ((i * 3 + k * 2) % 4)), x = W * (.08 + i * .142); g.fillStyle = ['#6e5236', '#7d6143', '#5e4530'][(i + k) % 3]; g.fillRect(x, H * .8 - h, W * .135, h); g.fillStyle = '#c9b383'; for (let a = 0; a < 2; a++) for (let c = 0; c * H * .1 < h - H * .1; c++) g.fillRect(x + W * (.025 + a * .055), H * .8 - h + H * (.04 + c * .1), W * .028, H * .055); } g.fillStyle = '#8d7650'; g.fillRect(W * .06, H * .8, W * .88, H * .11); }

    /** Press E here and the server turns your pot pie out of its bowl. */
    flipStation() {
        const z = -2.2; this.plate(0, .755, z + .1, .24); const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .6 });
        const a = new Batch(); a.lathe([[.08, 0], [.13, .03], [.17, .13], [.175, .15], [.16, .15], [.12, .035], [.001, .02]], 0, 0, 0, 22, '#f3eee2'); const lid = new Batch(); lid.lathe([[.185, .135], [.19, .155], [.16, .18], [.08, .195], [.001, .2]], 0, 0, 0, 22, CRUST);
        this.bowl = new THREE.Group(); this.bowl.add(a.mesh(mat, { shadow: false }), lid.mesh(mat, { shadow: false })); this.lid = this.bowl.children[1];
        const c = new Batch(); c.lathe([[.17, 0], [.2, .012], [.205, .04], [.18, .06], [.155, .052]], 0, 0, 0, 24, CRUST); c.lathe([[.16, .045], [.14, .08], [.08, .1], [.001, .104]], 0, 0, 0, 24, CHEESE); for (let i = 0; i < 9; i++) c.sphere(Math.cos(i * 2.4) * .03 * Math.sqrt(i * 2), .092 - i * .003, Math.sin(i * 2.4) * .03 * Math.sqrt(i * 2), .024, ['#c2502c', '#e9b75a', '#b98a5a'][i % 3], 8, .55);
        this.served = c.mesh(mat, { shadow: false }); this.served.position.set(0, .775, z + .1); this.group.add(this.bowl, this.served); this.person(-.95, 0, z, -Math.PI / 2, { shirt: '#f0ebdf', apron: GREEN, skin: '#8a5a3c', reach: .42 });
        this.note('Pizza pot pie', '', 0, .5, z, 1.1, .9, 1.1, { interactionType: 'Turn out the', onInteract: () => { this.turning = true; this.flip = this.flip >= 1 ? 0 : this.flip; if (this.flip === 0) this.t = 0; } }); this.pose();
    }
    pose() {
        const t = this.flip, ease = v => v * v * (3 - 2 * v), up = ease(clamp(t / .25)), turn = ease(clamp((t - .2) / .3)), down = ease(clamp((t - .5) / .15)), off = ease(clamp((t - .68) / .32));
        this.bowl.position.set(-.5 * off * .9, .775 + .3 * up * (1 - down) + .2 * down + .32 * Math.sin(off * Math.PI / 2) * (1 - off * .85) - .02 * off, -2.1 + .02 * off); this.bowl.rotation.set(0, 0, Math.PI * turn); this.lid.visible = t < .6; this.served.visible = t > .6; const k = .9 + .1 * ease(clamp((t - .6) / .3)); this.served.scale.set(1 / k, k, 1 / k);
    }
    update(delta) { if (!this.turning) return; this.flip = Math.min(1, this.flip + delta / 2.6); this.pose(); if (this.flip >= 1) this.turning = false; }
}
