/**
 * Every tree found in the canopy-height data, at its real position and height.
 * Within ~95 m trees are full models; beyond that they are impostors photographed from the same models at start-up.
 */
import * as THREE from 'three';
import { mergeGeometries } from './merge.js';
import { rng, SpatialIndex } from './data.js';

/** habit: how the crown is built. crown = [bottom fraction, width relative to height]. */
export const TREES = {
    broadleaf: { habit: 'round', crown: [.28, .72], leaf: '#5d7a3c', dark: '#3c5527', bark: '#6b5a48', cards: 189, shape: 'leaf' },
    oak:       { habit: 'round', crown: [.2, 1.0], leaf: '#4c6233', dark: '#2f4120', bark: '#5b5044', cards: 210, shape: 'small' },
    maple:     { habit: 'round', crown: [.26, .74], leaf: '#5b8038', dark: '#3a5a26', bark: '#6a6055', cards: 210, shape: 'leaf' },
    redwood:   { habit: 'cone', crown: [.14, .2], leaf: '#3c5a35', dark: '#22381f', bark: '#7a4a35', cards: 252, shape: 'needle', trunk: 1.5 },
    conifer:   { habit: 'cone', crown: [.08, .34], leaf: '#3f5e3a', dark: '#263d24', bark: '#5c4a3c', cards: 231, shape: 'needle' },
    cypress:   { habit: 'flat', crown: [.3, .95], leaf: '#3f5836', dark: '#273a22', bark: '#7d7266', cards: 210, shape: 'needle' },
    eucalyptus:{ habit: 'open', crown: [.34, .46], leaf: '#6b7d55', dark: '#475a3c', bark: '#b5a48e', cards: 210, shape: 'droop' },
    palmFan:   { habit: 'palm', crown: [.86, .2], leaf: '#6b7c3f', dark: '#46552a', bark: '#8b7a66', fan: true },
    palmDate:  { habit: 'palm', crown: [.6, .75], leaf: '#64783f', dark: '#43542b', bark: '#77664f', trunk: 2 },
    pine:      { habit: 'open', crown: [.34, .55], leaf: '#48633a', dark: '#2c4124', bark: '#6b5040', cards: 210, shape: 'needle' },
    birch:     { habit: 'open', crown: [.24, .42], leaf: '#7d9a48', dark: '#557034', bark: '#ddd8cc', cards: 168, shape: 'small' },
    shrub:     { habit: 'bush', crown: [0, 1.2], leaf: '#667846', dark: '#43542f', bark: '#6b5a48', cards: 71, shape: 'small' },
    willow:    { habit: 'round', crown: [.12, .95], leaf: '#7f9a4c', dark: '#587034', bark: '#6b5a48', cards: 210, shape: 'droop' },
    sycamore:  { habit: 'open', crown: [.22, .72], leaf: '#7b9048', dark: '#52682f', bark: '#c4b8a2', cards: 200, shape: 'leaf' },
    jacaranda: { habit: 'round', crown: [.3, .95], leaf: '#7a70b8', dark: '#4e6638', bark: '#6b5f52', cards: 189, shape: 'small' },
    olive:     { habit: 'round', crown: [.2, .95], leaf: '#84906d', dark: '#59664a', bark: '#75695b', cards: 168, shape: 'small' },
};
const NEAR = 95, MOST = 480, DETAIL = 34, CELL = 128, BLOCK = 320;

function leafTexture(shape) {
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = rng(shape.length * 31 + 7); g.clearRect(0, 0, N, N);
    const n = { leaf: 380, small: 560, needle: 260, droop: 330, palm: 0 }[shape];
    for (let i = 0; i < n; i++) {
        const a = r() * 6.283, d = Math.sqrt(r()) * 104, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * (shape === 'needle' ? .62 : .94), v = 120 + r() * 135 | 0; g.fillStyle = g.strokeStyle = `rgb(${v},${v},${v})`; g.save(); g.translate(x, y); g.rotate(shape === 'droop' ? 1.35 + (r() - .5) * .7 : shape === 'needle' ? a + (r() - .5) * .6 : r() * 6.283);
        if (shape === 'needle') { g.lineWidth = 1.7; for (let k = -4; k < 5; k++) { g.beginPath(); g.moveTo(k * 3.4, 0); g.lineTo(k * 3.4 + 5, 8); g.moveTo(k * 3.4, 0); g.lineTo(k * 3.4 + 5, -8); g.stroke(); } g.lineWidth = 2.2; g.beginPath(); g.moveTo(-15, 0); g.lineTo(18, 0); g.stroke(); }
        else { const L = { leaf: 9.5, small: 6.5, droop: 15 }[shape], w = { leaf: 5.2, small: 3.8, droop: 2.7 }[shape]; g.beginPath(); g.ellipse(0, 0, L, w, 0, 0, 7); g.fill(); g.strokeStyle = `rgba(40,40,40,.35)`; g.lineWidth = .8; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke(); }
        g.restore();
    }
    return alphaTexture(c);
}
function frondTexture(fan) {
    const N = fan ? 256 : 512, c = document.createElement('canvas'); c.width = N; c.height = N; const g = c.getContext('2d'); if (!fan) g.scale(2, 2);
    if (fan) for (let i = 0; i < 40; i++) { const a = -2.5 + i / 39 * 5, v = 150 + (i * 53 % 90); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 7; g.beginPath(); g.moveTo(40, 128); g.lineTo(40 + Math.cos(a) * (170 + (i % 3) * 14), 128 + Math.sin(a) * 118); g.stroke(); }
    else { g.lineWidth = 2.1; g.lineCap = 'round'; for (let i = 0; i < 66; i++) { const x = i / 65 * 222 + 6, v = 135 + (i * 47 % 110), l = Math.sin(Math.min(1, i / 65 * 1.05 + .13) * 3) * 98 + 12 + i * 29 % 11; g.strokeStyle = `rgb(${v},${v},${v})`; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + 8, 128 + s * l * .5, x + 27, 128 + s * l); g.stroke(); } } g.strokeStyle = '#ddd'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 128); g.lineTo(250, 128); g.stroke(); }
    return alphaTexture(c);
}
/** Bleed color into transparent texels so mipmaps do not get dark fringes. */
function alphaTexture(c) {
    const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = d[i + 1] = d[i + 2] = 165; d[i + 3] = 0; } 
    const t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), c.width, c.height); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const col = (g, a, b, f) => { const n = g.attributes.position.count, c = new Float32Array(n * 3), A = new THREE.Color(a), B = new THREE.Color(b), C = new THREE.Color(); for (let i = 0; i < n; i++) { C.lerpColors(B, A, f(i)); c.set([C.r, C.g, C.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
function limb(a, b, r0, r1, seg = 5) { const d = new THREE.Vector3().subVectors(b, a), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, true); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return g; }

/** Unit-height tree: {wood, leaves}; scaled per instance to the measured height. */
export function treeGeometry(def, seed) {
    const r = rng(seed), wood = [], leaves = [], V = (x, y, z) => new THREE.Vector3(x, y, z), tr = .018 * (def.trunk || 1), [cb, cw] = def.crown, R = cw / 2;
    const card = (p, s, up, tint, flat) => { const g = new THREE.PlaneGeometry(s, s * (flat || 1)); g.rotateZ(r() * 6.283); g.rotateX((r() - .5) * 2.2); g.rotateY(r() * 6.283); g.translate(p.x, p.y, p.z); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, up.x, up.y, up.z); col(g, def.leaf, def.dark, () => tint * (.75 + r() * .5)); leaves.push(g); };
    if (def.habit === 'palm') {
        const lean = V((r() - .5) * .05, 0, (r() - .5) * .05); let a = V(0, -.03, 0); const top = def.crown[0] + .03;
        const RINGS = 16; for (let i = 1; i <= RINGS; i++) { const t = i / RINGS, b = V(lean.x * t * t, top * t, lean.z * t * t); wood.push(limb(a, b, tr * (1.04 - .25 * (i - 1) / RINGS), tr * (1.12 - .25 * t), 7)); a = b; }   // overlapping leaf scars
        const n = def.fan ? 26 : 48, len = def.fan ? .1 : R * 1.05;
        for (let i = 0; i < n; i++) {
            const az = i * 2.39996, el = def.fan ? 1.3 - i / n * 2.5 : 1.32 - i / n * 1.95, L = len * (.85 + r() * .3), W = L * (def.fan ? .95 : .4), g = new THREE.PlaneGeometry(L, W, 5, 1); g.translate(L / 2, 0, 0); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
            for (let k = 0; k < p.count; k++) { const x = p.getX(k) / L; p.setY(k, p.getY(k) - x * x * L * (def.fan ? .25 : .72) + (Math.abs(p.getZ(k)) > 1e-4 ? -W * .12 : 0)); }
            g.rotateZ(el); g.rotateY(az); g.translate(a.x, a.y, a.z); const nn = g.attributes.normal, u = V(Math.cos(az) * .5, .8, -Math.sin(az) * .5).normalize(); for (let k = 0; k < nn.count; k++) nn.setXYZ(k, u.x, u.y, u.z); col(g, def.leaf, def.dark, () => .35 + (el + 1.2) * .28 + r() * .1); leaves.push(g);
        }
        if (def.fan) for (let i = 0; i < 12; i++) { const g = new THREE.PlaneGeometry(.05, .13); g.translate(.03, -.06, 0); g.rotateY(i * .55); g.translate(a.x, a.y, a.z); col(g, '#9c8a63', '#6e5e40', () => r()); leaves.push(g); }
    } else {
        const top = V((r() - .5) * .05, .93, (r() - .5) * .05), forkY = def.habit === 'bush' ? .05 : Math.max(.12, cb * .9);
        if (def.habit !== 'bush') { wood.push(limb(V(0, -.03, 0), V(top.x * .3, forkY, top.z * .3), tr * 1.25, tr * .85, 8)); wood.push(limb(V(top.x * .3, forkY, top.z * .3), top, tr * .85, tr * .12, 6)); }
        const N = def.cards; const branch = def.habit === 'cone' ? 0 : def.habit === 'bush' ? 0 : 8;
        for (let i = 0; i < branch; i++) { const az = i * 2.4 + r(), y = forkY + (i / branch) * (.8 - forkY) * .7, h = y + .1 + r() * .16, q = R * (.55 + r() * .3); wood.push(limb(V(top.x * y, y, top.z * y), V(Math.cos(az) * q, Math.min(.9, h), Math.sin(az) * q), tr * .5 * (1 - y * .6), tr * .1, 4)); }
        for (let i = 0; i < N; i++) {
            const t = (i + .5) / N, az = i * 2.39996 + r() * .4; let p, s;
            if (def.habit === 'cone') { const y = cb + (1 - cb) * Math.pow(t, .85), q = R * Math.pow(1 - (y - cb) / (1 - cb), .8) * (.45 + .6 * r()); p = V(Math.cos(az) * q, y - q * .25, Math.sin(az) * q); s = (R * .74 * (1 - .62 * t) + .03); }
            else if (def.habit === 'flat') { const y = cb + (1 - cb) * (.35 + .65 * Math.sqrt(t)), q = R * Math.sqrt(r()) * (y > .8 ? 1 : .85); p = V(Math.cos(az) * q + .08 * R, y - .16 * (q / R) * r(), Math.sin(az) * q); s = R * .36; }
            else { const w = Math.acos(1 - 2 * t), rr = Math.cbrt(.35 + .65 * r()), cy = (cb + 1) / 2, hh = (1 - cb) / 2, lump = def.habit === 'open' ? .72 + .42 * Math.sin(az * 2.1 + w * 5) : .9 + .14 * Math.sin(az * 3 + w * 4); p = V(Math.sin(w) * Math.cos(az) * R * rr * lump, cy + Math.cos(w) * hh * rr * .94, Math.sin(w) * Math.sin(az) * R * rr * lump); s = Math.min(R, hh) * (def.habit === 'open' ? .44 : .5); }
            const up = V(p.x / R, (p.y - (cb + 1) / 2) / ((1 - cb) / 2) * .8 + .45, p.z / R).normalize(); card(p, s, up, .2 + .75 * THREE.MathUtils.clamp((p.y - cb) / (1 - cb) * .6 + Math.hypot(p.x, p.z) / R * .45, 0, 1), def.shape === 'needle' ? .7 : 1);
        }
    }
    const W = wood.length ? mergeGeometries(wood) : new THREE.BufferGeometry(); if (wood.length) { const palm = def.habit === 'palm', a = new THREE.Color(def.bark), b = a.clone().multiplyScalar(.8); col(W, a, b, i => palm ? (i % 16 < 8 ? 1 : .15) : 1); } return { wood: W, leaves: mergeGeometries(leaves), fewer: def.habit === 'palm' ? null : mergeGeometries(leaves.filter((g, i) => i % 3 === 0).map(g => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(V(0, 0, 0)); return g.clone().translate(-c.x, -c.y, -c.z).scale(1.62, 1.62, 1.62).translate(c.x, c.y, c.z); })) };
}

export class Vegetation {
    constructor(world, trees) {
        this.world = world; this.trees = trees; this.group = new THREE.Group(); this.group.name = 'vegetation'; this.names = world.meta.species; this.center = new THREE.Vector3(1e9, 0, 0); this.uniforms = { uNear: { value: new THREE.Vector3(1e9, 0, 0) }, uR: { value: NEAR }, uTime: { value: 0 } };
        this.defs = this.names.map(n => ({ ...TREES[n], ...(world.config.trees?.[n] || {}) })); this.trunks = new SpatialIndex(16); this.build();
    }
    build() {
        // One atlas per city. Later regions may contain species absent at the arrival point.
        const T = this.trees, used = this.world.config.regions ? this.names.map((_, i) => i) : [...new Set(T.sp)];
        T.y = new Float32Array(T.n);
        this.leafTex = {}; this.kits = new Map();
        for (const s of used) {
            const d = this.defs[s], k = d.habit === 'palm' ? (d.fan ? 'fan' : 'feather') : d.shape; this.leafTex[k] ||= d.habit === 'palm' ? frondTexture(d.fan) : leafTexture(d.shape);
            const g = treeGeometry(d, 100 + s * 17), wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: .3 }), leaf = new THREE.MeshStandardMaterial({ vertexColors: true, map: this.leafTex[k], alphaTest: .38, side: THREE.DoubleSide, roughness: .85, envMapIntensity: .35 });
            leaf.onBeforeCompile = sh => { sh.uniforms.uTime = this.uniforms.uTime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec3 ip=vec3(instanceMatrix[3].x,0.,instanceMatrix[3].z); float sw=sin(uTime*1.3+ip.x*.13+position.x*9.+position.y*5.)*.006*position.y; transformed.x+=sw; transformed.z+=sw*.6;\n#endif`);
                // Leaves are lit from both sides: undo the back-face normal flip.
                sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=1.45; { vec3 fn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))); if(abs(dot(fn,normalize(vViewPosition)))<.24) discard; }'); };
            leaf.customProgramCacheKey = () => 'city-leaf'; const cap = this.world.lowQuality ? 200 : MOST, mk = (geo, m) => { const x = new THREE.InstancedMesh(geo, m, cap); x.count = 0; x.castShadow = x.receiveShadow = true; x.frustumCulled = false; x.userData.noCollision = true; this.group.add(x); return x; };
            this.kits.set(s, { d, g, cap, wood: g.wood.attributes.position ? mk(g.wood, wood) : null, leaves: mk(g.leaves, leaf), fewer: g.fewer ? mk(g.fewer, leaf) : null });
        }
        if (this.world.renderer) this.photograph(used);
        this.cells = new Map();
        this.impostors = [];
        this.indexRange(0);
    }
    append(batch) {
        const T = this.trees, first = T.n, count = first + batch.n;
        if (count > T.x.length) {
            const capacity = Math.max(count, this.world.meta.trees);
            for (const key of ['x', 'y', 'z', 'r', 'h', 'sp', 'seed']) {
                const next = new T[key].constructor(capacity);
                next.set(T[key]);
                T[key] = next;
            }
        }
        for (const key of ['x', 'z', 'r', 'h', 'sp', 'seed']) T[key].set(batch[key], first);
        T.n = count;
        this.indexRange(first);
        this.center.set(1e9, 0, 0);
    }
    indexRange(first) {
        const T = this.trees, cells = this.cells, blocks = new Map(), f = this.world.field;
        for (let i = first; i < T.n; i++) { T.y[i] = f.at(T.x[i], T.z[i]); const k = `${Math.floor(T.x[i] / CELL)},${Math.floor(T.z[i] / CELL)}`; let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(i); const e = `${Math.floor(T.x[i] / BLOCK)},${Math.floor(T.z[i] / BLOCK)}`; let q = blocks.get(e); if (!q) blocks.set(e, q = []); q.push(i); if (this.defs[T.sp[i]].habit !== 'bush') this.trunks.add(i, T.x[i], T.z[i], T.x[i], T.z[i]); }
        if (this.atlas) for (const [k, list] of blocks) this.impostor(k, list);
    }
    /** Render each species once from the side into an atlas (color only; lighting is applied when drawn). */
    photograph(used) {
        const R = this.world.renderer, n = used.length, W = 256, H = 256, cols = 4, rows = Math.ceil(n / cols), rt = new THREE.WebGLRenderTarget(cols * W, rows * H, { colorSpace: THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4 });
        const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-.5, .5, 1, 0, -3, 3); cam.position.set(0, 0, 1); const old = { rt: R.getRenderTarget(), tm: R.toneMapping, xr: R.xr.enabled, a: R.getClearAlpha(), c: R.getClearColor(new THREE.Color()), sh: R.shadowMap.enabled, ac: R.autoClear }; R.toneMapping = THREE.NoToneMapping; R.xr.enabled = false; R.shadowMap.enabled = false; R.setRenderTarget(rt); R.setClearColor(0x4a5a38, 0); R.autoClear = false; R.clear(); this.slot = new Map();
        used.forEach((s, i) => {
            const k = this.kits.get(s), w = Math.max(.24, k.d.crown[1] * 1.12), grp = new THREE.Group(); if (k.wood) grp.add(new THREE.Mesh(k.g.wood, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
            const lm = new THREE.MeshBasicMaterial({ vertexColors: true, map: k.leaves.material.map, alphaTest: .35, side: THREE.DoubleSide, color: 0xffffff }); grp.add(new THREE.Mesh(k.g.leaves, lm)); sc.add(grp);
            cam.left = -w / 2; cam.right = w / 2; cam.top = 1.06; cam.bottom = -.02; cam.updateProjectionMatrix(); const cx = i % cols, cy = Math.floor(i / cols); rt.viewport.set(cx * W, cy * H, W, H); rt.scissor.set(cx * W, cy * H, W, H); rt.scissorTest = true; R.setRenderTarget(rt); R.render(sc, cam); sc.remove(grp); grp.children.forEach(m => m.material.dispose());
            this.slot.set(s, { u: cx / cols, v: cy / rows, w });
        });
        this.atlasSize = [1 / cols, 1 / rows]; this.atlas = rt; rt.scissorTest = false; R.setRenderTarget(old.rt); R.setClearColor(old.c, old.a); R.toneMapping = old.tm; R.xr.enabled = old.xr; R.shadowMap.enabled = old.sh; R.autoClear = old.ac;
        const m = new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: .4, side: THREE.DoubleSide }); this.impMat = m;
        m.onBeforeCompile = sh => {
            Object.assign(sh.uniforms, this.uniforms, { uSlot: { value: new THREE.Vector2(...this.atlasSize) } });
            sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iPos;attribute vec4 iTex;uniform vec3 uNear;uniform float uR;uniform vec2 uSlot;varying vec3 vTint;varying float vQ;')
                .replace('#include <beginnormal_vertex>', `vec2 toC=cameraPosition.xz-(modelMatrix*vec4(iPos.xyz,1.)).xz; toC=normalize(toC+vec2(1e-4)); vec3 rt=vec3(toC.y,0.,-toC.x); vec3 objectNormal=normalize(vec3(toC.x,0.,toC.y)*.55+rt*position.x*1.5+vec3(0.,.55+position.y*.5,0.));`)
                .replace('#include <begin_vertex>', `float H=iPos.w; vec3 transformed=iPos.xyz+rt*position.x*H*iTex.z+vec3(0.,position.y*H*1.06,0.); float dN=distance(iPos.xz,uNear.xz); if(dN<uR) transformed=vec3(0.,-1e5,0.); vTint=vec3(iTex.w); vQ=position.y;`)
                .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=iTex.xy+vec2(position.x+.5,position.y)*uSlot;');
            sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;varying float vQ;').replace('#include <map_fragment>', 'vec4 tx=texture2D(map,vMapUv,-.6); diffuseColor.a*=tx.a; diffuseColor.rgb*=tx.rgb/max(tx.a,.25)*vTint*mix(.8,1.12,vQ);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);');
        };
        m.customProgramCacheKey = () => 'city-impostor'; const q = new THREE.PlaneGeometry(1, 1); q.translate(0, .5, 0); this.quad = q;
    }
    impostor(k, list) {
        const T = this.trees, n = list.length, a = new Float32Array(n * 4), t = new Float32Array(n * 4), r = rng(n * 7 + 3); let lo = 1e9, hi = -1e9;
        list.sort((p, q) => T.seed[p] - T.seed[q]);        // random order: drawing a prefix thins the stand evenly
        list.forEach((i, j) => { const s = this.slot.get(T.sp[i]); a.set([T.x[i], T.y[i] - .15, T.z[i], T.h[i]], 4 * j); t.set([s.u, s.v, s.w * this.spread(i), .82 + r() * .36], 4 * j); lo = Math.min(lo, T.y[i]); hi = Math.max(hi, T.y[i] + T.h[i]); });
        const g = new THREE.InstancedBufferGeometry(); g.index = this.quad.index; g.setAttribute('position', this.quad.attributes.position); g.setAttribute('uv', this.quad.attributes.uv); g.setAttribute('normal', this.quad.attributes.normal); g.setAttribute('iPos', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iTex', new THREE.InstancedBufferAttribute(t, 4)); g.instanceCount = n;
        const [ci, cj] = k.split(',').map(Number), x = (ci + .5) * BLOCK, z = (cj + .5) * BLOCK; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, (lo + hi) / 2, z), Math.hypot(BLOCK * .75, (hi - lo) / 2 + 4)); const m = new THREE.Mesh(g, this.impMat); m.userData.noCollision = true; m.matrixAutoUpdate = false; this.group.add(m); this.impostors.push({ m, n, x, z });
    }
    /** Measured crown radius relative to the model's, kept within believable limits. */
    spread(i) { const T = this.trees, d = this.defs[T.sp[i]]; return THREE.MathUtils.clamp(2 * T.r[i] / (T.h[i] * d.crown[1]), .78, 1.5); }
    update(cam, time) {
        this.uniforms.uTime.value = time; const R = this.world.lowQuality ? 45 : NEAR; this.uniforms.uR.value = this.reach ?? R;
        for (const c of this.impostors) { const d = Math.hypot(c.x - cam.x, c.z - cam.z), q = this.world.lowQuality ? .5 : 1; c.m.geometry.instanceCount = Math.max(1, Math.ceil(c.n * Math.min(1, q * 1100 / Math.max(1100, d)))); c.m.visible = d < (this.world.lowQuality ? 2500 : 7000); }
        if (Math.hypot(cam.x - this.center.x, cam.z - this.center.z) < 8) return; this.center.set(cam.x, 0, cam.z); this.uniforms.uNear.value.copy(this.center);
        const T = this.trees, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), near = []; for (const k of this.kits.values()) k.count = 0;
        for (let i = Math.floor((cam.x - R) / CELL); i <= Math.floor((cam.x + R) / CELL); i++) for (let j = Math.floor((cam.z - R) / CELL); j <= Math.floor((cam.z + R) / CELL); j++) for (const t of this.cells.get(`${i},${j}`) || []) { const d = Math.hypot(T.x[t] - cam.x, T.z[t] - cam.z); if (d < R) near.push([d, t]); }
        // In dense stands the full-geometry radius shrinks, so the pictures of trees take over without leaving gaps.
        near.sort((a, b) => a[0] - b[0]); const most = this.world.lowQuality ? 200 : MOST; if (near.length > most) { this.uniforms.uR.value = this.reach = near[most][0]; near.length = most; } else this.reach = R; let full = 0;
        for (const k of this.kits.values()) k.full = k.less = 0;
        for (const [d, t] of near) {
            const k = this.kits.get(T.sp[t]), h = T.h[t], w = h * this.spread(t); Q.setFromAxisAngle(Y, T.seed[t] * .0246); M.compose(P.set(T.x[t], T.y[t] - .1, T.z[t]), Q, S.set(w, h, w)); C.setScalar(.82 + (T.seed[t] * 37 % 256) / 256 * .36);
            const rich = !k.fewer || d < DETAIL && full++ < 45, m = rich ? k.leaves : k.fewer, n = rich ? k.full++ : k.less++; m.setMatrixAt(n, M); m.setColorAt(n, C); k.wood?.setMatrixAt(k.count++, M);
        }
        for (const k of this.kits.values()) for (const [m, n] of [[k.wood, k.count], [k.leaves, k.full], [k.fewer, k.less]]) if (m) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
    /** Trunk radius check for the player. */
    blocked(x, z, r, y) { for (let i = -1; i < 2; i += 2) for (let j = -1; j < 2; j += 2) for (const t of this.trunks.cellAt(x + i * 1.2, z + j * 1.2)) { const T = this.trees, d = this.defs[T.sp[t]], q = .022 * (d.trunk || 1) * T.h[t] * .9 + r; if (Math.abs(T.x[t] - x) < q && Math.abs(T.z[t] - z) < q && y < T.y[t] + T.h[t] && Math.hypot(T.x[t] - x, T.z[t] - z) < q) return t; } return -1; }
    dispose() { for (const k of this.kits.values()) for (const m of [k.wood, k.leaves, k.fewer]) if (m) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } Object.values(this.leafTex).forEach(t => t.dispose()); for (const c of this.impostors) c.m.geometry.dispose(); this.impMat?.dispose(); this.atlas?.dispose(); this.quad?.dispose(); }
}
