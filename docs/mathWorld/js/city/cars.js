/** Car bodies: lofted sheet metal below the belt line, a glazed cabin above it. Length runs along +x, wheels touch y = 0. */
import * as THREE from 'three';
import { mergeGeometries, tinted } from './merge.js';
import { boxAt } from './structures.js';

export const CAR_KINDS = {
    //        length width roof  belt  [x fraction, height above belt] from tail to nose           cabin: tail base, roof tail, roof nose, windshield base (x fractions)
    sedan:  { L: 4.7, W: 1.82, H: 1.44, belt: .9, line: [[-.5, -.2], [-.485, 0], [-.3, .05], [.2, .03], [.4, -.1], [.485, -.24], [.5, -.36]], cabin: [-.37, -.2, .045, .215], r: .33 },
    hatch:  { L: 4.1, W: 1.77, H: 1.52, belt: .95, line: [[-.5, -.2], [-.49, 0], [-.3, .02], [.24, .02], [.42, -.12], [.488, -.26], [.5, -.4]], cabin: [-.485, -.4, .06, .26], r: .33 },
    suv:    { L: 4.7, W: 1.92, H: 1.74, belt: 1.08, line: [[-.5, -.2], [-.49, 0], [-.3, .02], [.22, .02], [.44, -.08], [.49, -.24], [.5, -.42]], cabin: [-.488, -.42, .06, .23], r: .38 },
    van:    { L: 5, W: 1.98, H: 1.98, belt: 1.1, line: [[-.5, -.2], [-.495, 0], [-.3, .02], [.33, .02], [.44, -.12], [.49, -.3], [.5, -.46]], cabin: [-.493, -.455, .2, .36], r: .35 },
    pickup: { L: 5.6, W: 1.98, H: 1.84, belt: 1.1, line: [[-.5, -.14], [-.497, 0], [-.3, 0], [.24, .02], [.45, -.06], [.49, -.24], [.5, -.42]], cabin: [-.075, -.05, .12, .235], r: .4 }
};
/** Skin through a list of cross sections with equal point counts. */
function loft(rows, color) {
    const p = [], idx = [], n = rows[0].length; for (const r of rows) for (const q of r) p.push(...q);
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < n; k++) { const a = i * n + k, b = a + n; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return tinted(g, color);
}
function quad(a, b, c, d, color, out) {
    const V = q => new THREE.Vector3(...q), n = new THREE.Vector3().crossVectors(V(b).sub(V(a)), V(d).sub(V(a))).normalize(), flip = n.dot(out) < 0; if (flip) n.negate();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([n, n, n, n].flatMap(v => [v.x, v.y, v.z]), 3)); g.setIndex(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]); return tinted(g, color);
}
/** `far` leaves out trim and small parts for cars beyond the near range. */
export function carGeometry(kind, far = false) {
    const { L, W, H, belt, line, cabin, r } = CAR_KINDS[kind], g = [], w = W / 2, glass = '#141a1f', yb = .26, wb = [-.3, .31];
    // Lower body. The plan narrows toward the bumpers, the flanks bulge at mid height.
    const rows = line.map(([x, d]) => {
        const e = Math.abs(x) > .47 ? 1 - (Math.abs(x) - .47) * 5.4 : 1, h = belt + d, k = w * e, X = x * L;
        return [[X, yb + (e < 1 ? .08 : 0), k * .86], [X, yb + .1, k * .97], [X, h * .58, k], [X, h - .13, k * .98], [X, h - .03, k * .9], [X, h, k * .74], [X, h + .02, 0], [X, h, -k * .74], [X, h - .03, -k * .9], [X, h - .13, -k * .98], [X, h * .58, -k], [X, yb + .1, -k * .97], [X, yb + (e < 1 ? .08 : 0), -k * .86]];
    });
    g.push(loft(rows, '#ffffff'));
    for (const [row, s] of [[rows[0], -1], [rows.at(-1), 1]]) { const p = [[row[0][0], (belt + yb) / 2, 0], ...row, row[0]], i = []; for (let k = 1; k + 1 < p.length; k++) i.push(0, ...(s > 0 ? [k + 1, k] : [k, k + 1])); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); q.setIndex(i); q.computeVertexNormals(); g.push(tinted(q, '#ffffff')); }
    // Cabin: glass faces, painted roof and pillars.
    const [a, b, c, d] = cabin.map(q => q * L), y0 = belt + .015, y1 = H - .05, W0 = w * .87, W1 = w * .7, V = (x, y, z) => [x, y, z], out = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const s of [-1, 1]) g.push(quad(V(a, y0, s * W0), V(d, y0, s * W0), V(c, y1, s * W1), V(b, y1, s * W1), glass, out(0, .2, s)));
    g.push(quad(V(d, y0, W0), V(d, y0, -W0), V(c, y1, -W1), V(c, y1, W1), glass, out(1, .3, 0)), quad(V(a, y0, W0), V(a, y0, -W0), V(b, y1, -W1), V(b, y1, W1), glass, out(-1, .2, 0)));
    const roof = [b - .05, b + .12, (b + c) / 2, c - .1, c + .05].map((x, i) => { const h = H - (i === 0 || i === 4 ? .045 : i === 2 ? 0 : .01), k = W1 + (i === 0 || i === 4 ? .0 : .025); return [[x, y1 - .035, k], [x, h - .02, k * .96], [x, h, k * .7], [x, h + .012, 0], [x, h, -k * .7], [x, h - .02, -k * .96], [x, y1 - .035, -k]]; }); g.push(loft(roof, '#ffffff'));
    if (!far) {
    const strut = (x0, x1, t, col) => { for (const s of [-1, 1]) { const o = .012 * s; g.push(quad(V(x0 - t, y0, s * W0 + o), V(x0 + t, y0, s * W0 + o), V(x1 + t, y1, s * W1 + o), V(x1 - t, y1, s * W1 + o), col, out(0, .2, s))); } };
    strut(d - .02, c - .02, .045, '#ffffff'); strut(a + .06, b + .05, kind === 'sedan' ? .09 : .07, '#ffffff'); const m = (a + d) / 2; if (kind !== 'pickup') { strut(m + .05, (b + c) / 2 + .05, .04, '#1c1e20'); if (kind !== 'sedan') strut(a + (d - a) * .24, b + (c - b) * .16, .06, '#ffffff'); }
    if (kind === 'pickup') { g.push(boxAt((-.49 * L + a) / 2, belt + .012, 0, a + .47 * L, .03, W * .74, 0, '#1b1c1e')); for (const s of [-1, 1]) g.push(boxAt((-.49 * L + a) / 2, belt + .03, s * w * .86, a + .48 * L, .1, .12, 0, '#ffffff')); }
    }
    // Wheels, dark arches, lamps, grille, plates, mirrors.
    for (const q of wb) for (const s of [-1, 1]) {
        const x = q * L, cyl = (R, t, z, col, n = 18) => { const e = new THREE.CylinderGeometry(R, R, t, n); e.rotateX(Math.PI / 2); e.translate(x, r, z); e.deleteAttribute('uv'); g.push(tinted(e, col)); };
        if (far) { cyl(r, .22, s * (w - .085), '#1a1a1c', 8); continue; } cyl(r + .075, .05, s * (w * .985), '#141517'); cyl(r, .22, s * (w - .085), '#1a1a1c'); cyl(r * .66, .235, s * (w - .085), '#9a9da0', 12); cyl(r * .2, .25, s * (w - .085), '#4c4f52', 8);
    }
    if (!far) { const nose = L / 2, hN = belt + line.at(-2)[1]; for (const s of [-1, 1]) { g.push(boxAt(nose - .1, hN - .07, s * w * .66, .16, .13, .36, 0, '#eef0ea'), boxAt(-nose + .05, belt - .13, s * w * .72, .12, .17, .3, 0, '#8d1414'), boxAt(d - .16, belt + .1, s * (w + .06), .12, .13, .2, 0, '#ffffff')); }
    g.push(boxAt(nose - .06, hN - .2, 0, .14, .13, W * .5, 0, '#1c1d1f'), boxAt(nose - .03, .36, 0, .12, .13, W * .78, 0, '#202224'), boxAt(-nose + .03, .36, 0, .12, .14, W * .8, 0, '#202224'), boxAt(-nose - .005, belt - .3, 0, .03, .12, .32, 0, '#e9e9e2'), boxAt(0, .3, 0, L * .9, .16, W * .84, 0, '#121314')); }
    return mergeGeometries(g.map(q => { q.deleteAttribute('uv'); if (!q.index) q.setIndex([...Array(q.attributes.position.count).keys()]); return q; }));
}
