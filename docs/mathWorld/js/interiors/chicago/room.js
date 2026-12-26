/**
 * Room-building kit for the two Chicago interiors. Everything you see is merged into a few vertex-colored meshes;
 * everything you bump into is an invisible box, so a crowded room stays cheap to draw and to walk through.
 * Units are meters, floor at y = 0, +z toward the street door.
 */
import * as THREE from 'three';
import { InteriorBase } from '../interiorBase.js';
import { plainDepth } from '../../city/depth.js';
import { Batch, Signs } from '../../cities/santaCruz/kit.js';

const hidden = new THREE.MeshBasicMaterial();
const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .82, ...o });

export class Room extends InteriorBase {
    begin() {
        this.b = new Batch(); this.p = new Batch(); this.m = new Batch(); this.g = new Batch(); this.l = new Batch();   // matte, polished, metal, glass, glowing
        this.signs = new Signs(1024);
    }
    finish() {
        const mats = [[this.b, std({})], [this.p, std({ roughness: .38 })], [this.m, std({ roughness: .36, metalness: .55, emissive: '#241a0c' })],
            [this.g, std({ transparent: true, opacity: .42, roughness: .1, depthWrite: false })], [this.l, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })]];
        for (const [q, m] of mats) if (!q.empty) this.group.add(q.mesh(m, { shadow: false }));
        this.signs.meshes(this.group); plainDepth(this.group);            // one depth convention for the whole room; mixing two hides surfaces
    }
    lamps(list, { ambient = .5, sky = '#fff1da', ground = '#5a3b26', hemi = .7 } = {}) {
        this.group.add(new THREE.AmbientLight('#ffe6c6', ambient), new THREE.HemisphereLight(sky, ground, hemi));
        for (const [x, y, z, power = 28, range = 16, color = '#ffd9a0'] of list) { const l = new THREE.PointLight(color, power, range, 1.7); l.position.set(x, y, z); this.group.add(l); }
    }
    /** Invisible obstacle standing on y. */
    solid(x, y, z, w, h, d) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hidden); m.position.set(x, y + h / 2, z); m.visible = false; this.group.add(m); return m; }
    /** Something to look at and press E on: an invisible box with a name and a note, or an action. */
    note(name, description, x, y, z, w, h, d, more = {}) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hidden); m.position.set(x, y + h / 2, z); m.visible = false; this.group.add(m);
        m.userData = { isInteractable: true, noCollision: true, name, description, type: 'interior', interactionType: 'Read about', ...more }; return m;
    }
    /** Wall along x ('x') or z ('z') at `at`, from a to b and y0 to y1, with openings [from, to, bottom, top]. */
    wall(axis, at, a, b, y0, y1, color, holes = [], t = .24) {
        const put = (s, e, lo, hi) => { if (e - s < .02 || hi - lo < .02) return; const c = (s + e) / 2, [x, z, w, d] = axis === 'x' ? [c, at, e - s, t] : [at, c, t, e - s]; this.b.box(x, lo, z, w, hi - lo, d, color); this.solid(x, lo, z, w, hi - lo, d); };
        let s = a; for (const [h0, h1, lo, hi] of [...holes].sort((p, q) => p[0] - q[0])) { put(s, h0, y0, y1); put(h0, h1, y0, lo); put(h0, h1, hi, y1); s = h1; } put(s, b, y0, y1);
    }
    /** Raised-panel wainscot on the face of a wall; `n` = ±1 is the side it faces. Skips the gaps [from, to]. */
    panels(axis, at, a, b, y, h, n, color, trim, gaps = [], step = 1.1) {
        const T = axis === 'x' ? (c, u, w, hh, o, k) => this.p.box(c, u, at + n * o, w, hh, .05, k) : (c, u, w, hh, o, k) => this.p.box(at + n * o, u, c, .05, hh, w, k);
        let s = a; for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0]).concat([[b, b]])) {
            const L = g0 - s; if (L > .15) { const c = (s + g0) / 2, k = Math.max(1, Math.round(L / step)), w = L / k; T(c, y, L, h, .14, color); T(c, y + h, L, .09, .2, trim); T(c, y, L, .2, .18, trim); for (let i = 0; i < k; i++) { const q = s + (i + .5) * w; T(q, y + .32, w * .74, h * .3, .17, trim); T(q, y + .35, w * .66, h * .3 - .06, .19, color); T(q, y + .32 + h * .36, w * .74, h * .48, .17, trim); T(q, y + .35 + h * .36, w * .66, h * .48 - .06, .19, color); } }
            s = g1;
        }
    }
    chair(x, y, z, rot, color = '#7a4a2c', wood = '#4a2d1b') { this.b.at(x, y, z, rot, q => { q.box(0, .43, 0, .46, .07, .46, color); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) q.box(a * .2, 0, c * .2, .045, .44, .045, wood); for (const s of [-1, 1]) q.box(s * .2, .5, .21, .045, .5, .045, wood); q.box(0, .78, .21, .4, .2, .035, wood); }); }
    armchair(x, y, z, rot, color, wood = '#3d2517') { this.b.at(x, y, z, rot, q => { q.box(0, .16, 0, .82, .26, .8, color); q.box(0, .4, -.03, .56, .12, .62, color); q.box(0, .4, .36, .82, .58, .2, color); for (const s of [-1, 1]) { q.box(s * .36, .4, -.02, .17, .26, .76, color); for (const c of [-1, 1]) q.box(s * .33, 0, c * .32, .06, .17, .06, wood); } }); this.solid(x, y, z, .85, .9, .85); }
    sofa(x, y, z, rot, w, color, wood = '#3d2517') { this.b.at(x, y, z, rot, q => { q.box(0, .15, 0, w, .27, .92, color); const n = Math.round(w / .75); for (let i = 0; i < n; i++) q.box(-w / 2 + .2 + (i + .5) * (w - .4) / n, .42, -.05, (w - .4) / n - .03, .13, .72, color); q.box(0, .42, .38, w, .48, .2, color); for (const s of [-1, 1]) { q.box(s * (w / 2 - .1), .42, 0, .2, .26, .9, color); for (const c of [-1, 1]) q.box(s * (w / 2 - .1), 0, c * .38, .07, .16, .07, wood); } }); const c = Math.abs(Math.cos(rot)) > .7; this.solid(x, y, z, c ? w : .95, .92, c ? .95 : w); }
    /** A standing or seated figure facing local −z. */
    person(x, y, z, rot, { shirt = '#3a5a78', legs = '#2b2f38', skin = '#c9936c', hair = '#2c1f18', sit = false, apron, reach = .35 } = {}) {
        this.b.at(x, y, z, rot, q => {
            const k = sit ? -.4 : 0; for (const s of [-1, 1]) { if (sit) { q.beam([s * .1, .5, .02], [s * .1, .5, -.42], .15, .15, legs, true); q.beam([s * .1, .5, -.42], [s * .1, .04, -.44], .12, .12, legs); q.box(s * .1, 0, -.5, .1, .07, .24, '#2a211c'); } else { q.cyl(s * .1, .06, 0, .07, .09, .82, legs, 8); q.box(s * .1, 0, -.04, .11, .08, .27, '#2a211c'); } q.beam([s * .22, 1.4 + k, 0], [s * .27, 1.12 + k, -.06], .1, .1, shirt); q.beam([s * .27, 1.12 + k, -.06], [s * .2, 1.1 + k, -.06 - reach], .08, .08, skin); q.sphere(s * .2, 1.1 + k, -.08 - reach, .05, skin, 6); }
            q.lathe([[.15, .84 + k], [.18, 1.02 + k], [.21, 1.3 + k], [.19, 1.43 + k], [.07, 1.5 + k]], 0, 0, 0, 10, shirt); q.cyl(0, 1.46 + k, 0, .05, .05, .1, skin, 8); q.sphere(0, 1.65 + k, 0, .112, skin, 12, 1.18); q.sphere(0, 1.69 + k, .025, .12, hair, 12, 1.05); if (apron) q.box(0, .55 + k, -.19, .34, .75, .03, apron);
        });
    }
    /** Round or square pendant hanging from `top`. */
    pendant(x, y, z, top, r, color, glow = '#ffdf9f') { this.m.cyl(x, y + r * .5, z, .012, .012, top - y - r * .5, '#3a3027', 5, false); this.b.cyl(x, y, z, r, r * .28, r * .55, color, 16); this.l.cyl(x, y + .02, z, r * .86, r * .25, r * .4, glow, 14); }
}
