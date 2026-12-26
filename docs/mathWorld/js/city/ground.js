/** Quadtree terrain: 48 m leaf tiles near the player, painted by paintWorker.js; coarse tiles and a 90 km backdrop beyond. */
import * as THREE from 'three';
import { plainMaterial } from './depth.js';

const LEAF = 48, segments = (l, cell) => (l ? 2 : 1) * LEAF / cell;      // the finest tiles have half the quads so every level lands on height samples

/** Grain for close-up ground; the imagery itself is 1 m per pixel. */
function detailTexture() {
    const N = 256, d = new Uint8Array(N * N * 4), v = new Float32Array(N * N);
    let s = 12345; const r = () => (s = Math.imul(s, 1664525) + 1013904223 | 0, (s >>> 0) / 4294967296);
    for (const [f, a] of [[8, .22], [16, .2], [32, .2], [64, .22], [128, .26], [256, .3]]) {
        const g = Array.from({ length: f * f }, r), st = N / f;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const fx = x / st, fy = y / st, i = fx | 0, j = fy | 0, u = fx - i, w = fy - j, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w), G = (p, q) => g[(q % f) * f + p % f];
            v[y * N + x] += a * ((G(i, j) * (1 - su) + G(i + 1, j) * su) * (1 - sw) + (G(i, j + 1) * (1 - su) + G(i + 1, j + 1) * su) * sw - .5);
        }
    }
    for (let i = 0; i < N * N; i++) { const q = Math.max(0, Math.min(255, 128 + v[i] * 260)); d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = q; d[4 * i + 3] = 255; }
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export class Ground {
    constructor(world) {
        this.world = world; this.field = world.field; this.group = new THREE.Group(); this.group.name = 'ground';
        this.detail = detailTexture(); this.tiles = new Map(); this.queue = []; this.inFlight = 0; this.serial = 0; this.waiting = new Map(); this.visible = new Set();
        const f = this.field; this.rootLevel = Math.ceil(Math.log2(Math.max(f.x1 - f.x0, f.z1 - f.z0) / LEAF));
        this.uniforms = { uDetail: { value: this.detail } };
        this.index = [0, 1].map(l => { const idx = [], n = segments(l, f.cell) + 3; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
            return new THREE.BufferAttribute(new Uint16Array(idx), 1); });
    }
    startWorker(url, message) {
        const n = this.world.lowQuality || this.world.config.section || this.world.config.id === 'eastBay' ? 1 : Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) >> 2)); this.workers = Array.from({ length: n }, () => new Worker(url, { type: 'module' }));
        return Promise.all(this.workers.map(w => new Promise((resolve, reject) => {
            w.busy = 0; w.onerror = e => reject(new Error(e.message || 'Ground painter failed to start'));
            w.onmessage = ({ data }) => { if (data.type === 'ready') resolve(); else if (data.type === 'error') reject(new Error(data.message)); else { w.busy--; this.onTile(data); } };
            w.postMessage(message);
        })));
    }
    key(l, i, j) { return `${l}/${i}/${j}`; }
    tile(l, i, j) {
        const k = this.key(l, i, j); let t = this.tiles.get(k);
        if (!t) { const size = LEAF * 2 ** l; t = { k, l, i, j, size, x: this.field.x0 + i * size, z: this.field.z0 + j * size, state: 'new', used: 0 }; this.tiles.set(k, t); }
        return t;
    }
    request(t, priority) {
        if (t.state === 'ready' || t.state === 'loading') return;
        t.priority = priority; if (t.state !== 'queued') { t.state = 'queued'; this.queue.push(t); }
    }
    pump() {
        if (!this.queue.length || this.inFlight >= this.workers.length * 2) return;
        this.queue.sort((a, b) => a.priority - b.priority);
        while (this.queue.length && this.inFlight < this.workers.length * 2) {
            const t = this.queue.shift(); if (this.frame - t.wanted > 90) { t.state = 'new'; continue; }   // no longer near the player
            t.state = 'loading'; this.inFlight++; const id = ++this.serial; this.waiting.set(id, t);
            const px = t.l < 2 ? (this.world.lowQuality ? 512 : 1024) : 512; const w = this.workers.reduce((a, b) => b.busy < a.busy ? b : a); w.busy++; w.postMessage({ type: 'tile', id, x0: t.x, z0: t.z, size: t.size, px });
        }
    }
    onTile({ id, bmp, error }) {
        const t = this.waiting.get(id); this.waiting.delete(id); this.inFlight--;
        if (!t || this.disposed) { bmp?.close(); return; }
        if (error) { console.warn('Ground tile failed', t.k, error); t.state = 'failed'; return; }
        const tex = new THREE.Texture(bmp); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = t.l < 3 ? 8 : 4; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.needsUpdate = true; tex.onUpdate = () => { bmp.close(); tex.onUpdate = null; };
        t.tex = tex; t.mesh = new THREE.Mesh(this.geometry(t), this.material(tex)); t.mesh.receiveShadow = true; t.mesh.visible = false; t.mesh.frustumCulled = true; t.mesh.userData.noCollision = true; t.mesh.matrixAutoUpdate = false;
        this.group.add(t.mesh); t.state = 'ready';
    }
    /** Grid of 32x32 quads plus a skirt ring that hides cracks between levels. */
    geometry(t) {
        const f = this.field, SEG = segments(t.l, f.cell), st = t.size / SEG, q = Math.round(st / f.cell), i0 = Math.round((t.x - f.x0) / f.cell), j0 = Math.round((t.z - f.z0) / f.cell), n = SEG + 3, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), skirt = 1 + t.size * .03;
        let lo = 1e9, hi = -1e9;
        for (let b = 0, k = 0; b < n; b++) for (let a = 0; a < n; a++, k++) {
            const ca = Math.min(SEG, Math.max(0, a - 1)), cb = Math.min(SEG, Math.max(0, b - 1)), edge = ca !== a - 1 || cb !== b - 1, i = i0 + ca * q, j = j0 + cb * q, h = f.node(i, j);
            lo = Math.min(lo, h); hi = Math.max(hi, h);
            const X = Math.min(f.x1, t.x + ca * st), Z = Math.min(f.z1, t.z + cb * st);
            pos[3 * k] = X; pos[3 * k + 1] = edge ? h - skirt : h; pos[3 * k + 2] = Z; uv[2 * k] = (X - t.x) / t.size; uv[2 * k + 1] = (Z - t.z) / t.size;
            const dx = (f.node(i + q, j) - f.node(i - q, j)) / (2 * st), dz = (f.node(i, j + q) - f.node(i, j - q)) / (2 * st), L = Math.hypot(dx, 1, dz); nor[3 * k] = -dx / L; nor[3 * k + 1] = 1 / L; nor[3 * k + 2] = -dz / L;
        }
        const g = new THREE.BufferGeometry(); g.setIndex(this.index[t.l ? 1 : 0]); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(t.x + t.size / 2, (lo + hi) / 2, t.z + t.size / 2), Math.hypot(t.size * .71, (hi - lo) / 2 + skirt)); t.lo = lo; t.hi = hi; return g;
    }
    material(map) {
        const m = new THREE.MeshStandardMaterial({ map, roughness: .96, metalness: 0, envMapIntensity: .35 });
        m.onBeforeCompile = s => {
            s.uniforms.uDetail = this.uniforms.uDetail;
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.0)).xyz;');
            s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform sampler2D uDetail;').replace('#include <map_fragment>', `#include <map_fragment>
                { float dist=length(vW-cameraPosition), near=1.0-smoothstep(25.0,160.0,dist);
                  vec3 c=diffuseColor.rgb; float veg=clamp((c.g-max(c.r,c.b))*14.0+.25,0.0,1.0), dry=clamp((c.r-c.b)*5.0,0.0,1.0);
                  float a=texture2D(uDetail,vW.xz*.42).r-.5, b=texture2D(uDetail,vW.xz*.071+.3).r-.5, f=texture2D(uDetail,vW.xz*1.7).r-.5;
                  float k=mix(.18,1.05,max(veg,dry*.75)); diffuseColor.rgb*=1.0+near*k*(a*.9+f*.8)+b*.35*k; }`);
        };
        // The source rasters overlap. Only draw this section's part of each tile.
        const section = this.world.config.section;
        if (section) {
            const compile = m.onBeforeCompile;
            const inside = section.boxes.map(([a,b,c,d]) =>
                `(vW.x>=${a}.0 && vW.z>=${b}.0 && vW.x<${c}.0 && vW.z<${d}.0)`).join(' || ');
            m.onBeforeCompile = shader => {
                compile(shader);
                shader.fragmentShader = shader.fragmentShader.replace('void main() {', `void main() { if (!(${inside})) discard;`);
            };
        }
        m.customProgramCacheKey = () => 'city-ground' + (section?.id || ''); return plainMaterial(m);
    }
    update(cam) {
        this.frame = (this.frame || 0) + 1; const f = this.field, show = new Set(), split = this.world.lowQuality ? 1.25 : 1.9;
        const visit = (l, i, j) => {
            const size = LEAF * 2 ** l, x = f.x0 + i * size, z = f.z0 + j * size; if (x >= f.x1 - 1 || z >= f.z1 - 1) return true;
            const t = this.tile(l, i, j), dx = Math.max(x - cam.x, 0, cam.x - x - size), dz = Math.max(z - cam.z, 0, cam.z - z - size), dy = Math.max(0, cam.y - (t.hi ?? f.at(Math.min(f.x1, Math.max(f.x0, cam.x)), Math.min(f.z1, Math.max(f.z0, cam.z))))), d = Math.hypot(dx, dz, dy);
            t.wanted = this.frame;
            if (l > 0 && d < size * (l === 1 ? split * .22 : split)) {
                const keep = [...show]; let ok = true; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) ok = visit(l - 1, 2 * i + a, 2 * j + b) && ok;
                if (ok) return true;
                for (const s of [...show]) if (!keep.includes(s)) show.delete(s);          // children still loading: draw this tile instead
            }
            if (t.state !== 'ready') { this.request(t, d / size - l * .15); return false; }
            show.add(t); return true;
        };
        visit(this.rootLevel, 0, 0);
        for (const t of this.visible) if (!show.has(t)) t.mesh.visible = false;
        for (const t of show) t.mesh.visible = true;
        this.visible = show; this.pump();
        if (this.frame % 120 === 0) for (const [k, t] of this.tiles) if (this.frame - t.wanted > 600 && t.state === 'ready' && !show.has(t)) { this.free(t); this.tiles.delete(k); }
    }
    get settled() { return this.queue.length === 0 && this.inFlight === 0 && this.visible.size > 0; }
    free(t) { if (t.mesh) { this.group.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.dispose(); t.tex.dispose(); } }

    /** Low-detail land out to the horizon. The city rectangle is cut out in the shader. */
    addBackdrop(h, n, R, map, sea) {
        const g = new THREE.PlaneGeometry(2 * R, 2 * R, n - 1, n - 1); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, sea && h[i] < .8 ? -12 : h[i]); g.computeVertexNormals();
        map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map, roughness: 1, envMapIntensity: .3 }), f = this.field;
        // One distant landscape surrounds all currently visible coastal grids.
        const cuts = this.world.config.cuts || [new THREE.Vector4(f.x0 + 4, f.z0 + 4, f.x1 - 4, f.z1 - 4)];
        m.onBeforeCompile = s => {
            s.uniforms.uCuts = { value: cuts };
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
            s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
                varying vec2 vW; uniform vec4 uCuts[${cuts.length}];`).replace('void main() {', `void main() {
                for(int i=0;i<${cuts.length};i++) {
                    vec4 b=uCuts[i];
                    if (vW.x>=b.x && vW.y>=b.y && vW.x<b.z && vW.y<b.w) discard;
                }`)
                .replace('#include <map_fragment>', `#include <map_fragment>
                { vec3 q=pow(diffuseColor.rgb,vec3(.4545)); float wet=${sea ? '0.' : 'smoothstep(.012,.05,q.b-q.g)*smoothstep(.5,.4,q.g)'}; q=mix(vec3(dot(q,vec3(.3,.59,.11))),q,.92); q=pow(q,vec3(.78))*1.08; diffuseColor.rgb=mix(pow(q,vec3(2.2)),vec3(.3,.42,.47),wet*.85); }`);
        };
        m.customProgramCacheKey = () => 'city-far' + this.world.id + cuts.length; const mesh = new THREE.Mesh(g, m); mesh.userData.noCollision = true; mesh.frustumCulled = false; mesh.name = 'backdrop'; this.group.add(mesh); this.backdrop = mesh;
    }
    dispose() { this.disposed = true; this.workers?.forEach(w => w.terminate()); for (const t of this.tiles.values()) this.free(t); this.tiles.clear(); this.detail.dispose(); if (this.backdrop) { this.backdrop.geometry.dispose(); this.backdrop.material.map.dispose(); this.backdrop.material.dispose(); } }
}
