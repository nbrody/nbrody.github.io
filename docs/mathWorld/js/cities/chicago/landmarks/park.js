/** Millennium and Grant Parks, the museums and Navy Pier. */
import * as THREE from 'three';
import sites from '../sites.js';
import { decodeLine } from '../../../city/data.js';
import { model, box, ngon, colonnade, steps, Batch, placed } from './tools.js';

const MARBLE = '#e8e3d5';
const slab = (x, z, w, d) => [x - w / 2, z - d / 2, x + w / 2, z - d / 2, x + w / 2, z + d / 2, x - w / 2, z + d / 2];

/** The Bean, with a live reflection of the skyline and of whatever stands around it. */
function cloudGate(kit) {
    const { group, world, solids, origin } = kit, q = model(kit), g = new THREE.SphereGeometry(1, 96, 64), p = g.attributes.position, P = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {              // 20 m long, 10 m high, 13 m wide; it stands on its two ends, over a hollow "omphalos"
        P.fromBufferAttribute(p, i); const { x, y, z } = P, u = Math.abs(x), c = Math.sqrt(Math.max(0, 1 - x * x)) || 1e-6, k = .74;
        const top = 4.6 + 5.4 * Math.sqrt(Math.max(0, 1 - u ** 2.5)), low = u < k ? 3.7 * (1 - (u / k) ** 2) ** 1.5 : 4.6 * (1 - Math.sqrt(Math.max(0, 1 - ((u - k) / (1 - k)) ** 2)));
        p.setXYZ(i, -z / c * 6.4 * Math.sqrt(Math.max(0, 1 - u ** 2.6)), (top + low) / 2 + (top - low) / 2 * y / c, x * 10.05);
    }
    g.computeVertexNormals(); const rt = new THREE.WebGLCubeRenderTarget(384, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cams = new THREE.CubeCamera(.3, 9000, rt);
    const mat = new THREE.MeshBasicMaterial({ envMap: rt.texture, color: '#e4eaee', fog: false }), bean = new THREE.Mesh(g, mat); bean.name = 'Cloud Gate sculpture'; group.add(bean); q.b.prism(slab(0, 0, 40, 34), .02, .1, '#c5c1b8'); q.done();
    for (const s of [-1, 1]) solids.cylinder(origin.x, origin.z + s * 7.4, 2.9, origin.y - 1, origin.y + 4); solids.segment(origin.x + 5.4, origin.z - 5, origin.x + 5.4, origin.z + 5, origin.y + 2.2, origin.y + 8); solids.segment(origin.x - 5.4, origin.z - 5, origin.x - 5.4, origin.z + 5, origin.y + 2.2, origin.y + 8);
    let face = 0, wait = 0, passes = 0;
    return { update(dt, time, eye) {                  // one cube face per frame, refreshed every few seconds while somebody is near
        const r = world.renderer, d = Math.hypot(eye.x - origin.x, eye.z - origin.z); if (!r || d > 140 || r.xr?.isPresenting && passes) return; if ((wait -= dt) > 0) return;
        if (!cams.ready) { cams.coordinateSystem = r.coordinateSystem; cams.updateCoordinateSystem(); group.getWorldPosition(cams.position); cams.position.y += 3.4; cams.updateMatrixWorld(true); cams.ready = true; }
        const old = r.getRenderTarget(), xr = r.xr?.enabled, sm = r.shadowMap.autoUpdate; bean.visible = false; if (r.xr) r.xr.enabled = false; r.shadowMap.autoUpdate = false; rt.texture.generateMipmaps = face === 5; r.setRenderTarget(rt, face); r.clear(); r.render(world.scene, cams.children[face]); r.setRenderTarget(old); if (r.xr) r.xr.enabled = xr; r.shadowMap.autoUpdate = sm; bean.visible = true;
        if (++face === 6) { face = 0; passes++; wait = d < 60 ? 5 : 14; }
    } };
}

function crownFountain(kit) {
    const q = model(kit), { group, solids, origin } = kit, faces = []; q.b.prism(slab(0, 0, 15, 71), .02, .12, '#33383b'); q.g.prism(slab(0, 0, 14.4, 70), .12, .16, '#54707c');
    for (const s of [-1, 1]) {
        q.g.box(0, 0, s * 32.5, 7, 15.2, 4.9, '#8fa4a8'); for (let y = .6; y < 15; y += .6) q.b.box(0, y, s * 32.5, 7.06, .05, 4.96, '#6c7f83'); solids.box(origin.x, origin.z + s * 25.5, 7, 4.2, 0, origin.y - 1, origin.y + 15.2);
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 14.4), new THREE.MeshBasicMaterial({ color: '#ffffff' })); screen.material.onBeforeCompile = m => { m.uniforms.uT = kit.world.time; m.uniforms.uS = { value: s }; m.vertexShader = m.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=uv;').replace('#include <uv_vertex>', '#include <uv_vertex>'); m.fragmentShader = m.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;uniform float uT,uS;').replace('#include <color_fragment>', `{vec2 q=vQ*vec2(6.,14.);vec2 c=floor(q*4.)/4.;float a=sin(c.x*.9+uT*.35+uS)+sin(c.y*.55-uT*.5)+sin((c.x+c.y)*.4+uT*.2);vec3 k=.5+.5*cos(vec3(0.,1.6,3.4)+a*.9+uT*.07+uS*1.7);float d=smoothstep(.02,.12,min(fract(q.x*4.),fract(q.y*4.)));diffuseColor.rgb=mix(vec3(.05),k*vec3(.95,.8,.75),d*.9);}`); }; screen.material.defines = { USE_UV: '' };
        screen.position.set(0, 7.6, s * 30); if (s > 0) screen.rotation.y = Math.PI; group.add(screen); faces.push(screen);
        const fall = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 15, 1, 1), kit.world.sheet ||= waterSheet(kit.world)); fall.position.set(0, 7.6, s * 29.9); fall.rotation.y = s > 0 ? Math.PI : 0; fall.renderOrder = 3; group.add(fall);
    }
    return q.done();
}
const waterSheet = world => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: world.time }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vU;uniform float uT;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float s=n(vec2(vU.x*60.,vU.y*5.+uT*3.))*.6+n(vec2(vU.x*140.,vU.y*9.+uT*5.))*.4;gl_FragColor=vec4(.86,.93,.96,smoothstep(.45,.95,s)*.55);}' }); return m; };

/** Gehry's steel ribbons around a warm wood stage, and the speaker trellis over the Great Lawn. */
function pritzker(kit) {
    const q = model(kit), { solids, origin } = kit, S = ['#c9d2d6', '#dfe5e7', '#b4bfc4'], wood = '#b27d4c'; q.b.box(0, 0, 0, 46, 1.2, 20, '#8a7a66'); solids.box(origin.x, origin.z, 46, 20, 0, origin.y - 1, origin.y + 1.2); solids.box(origin.x, origin.z - 11, 52, 6, 0, origin.y - 1, origin.y + 24, false);
    for (let i = -7; i <= 7; i++) { const a = i / 7, z = -8 + Math.abs(a) * Math.abs(a) * 8; q.b.box(a * 21, 1.2, z, 3.1, 15 - Math.abs(a) * 2.5, .5, i % 2 ? wood : '#9c6a3e', -a * .7); q.b.box(a * 20, 15.8 - Math.abs(a) * 2, z + 6, 3, .4, 13, wood); } q.b.box(0, 0, -12, 50, 17, 5, '#7d7466'); q.g.box(0, 1.2, -7.7, 26, 9, .3, '#3c4649');
    // Each ribbon peels away from the proscenium, twisting as it goes out
    for (const [x, y, w, h, lean, curl, side] of [[0, 17, 26, 13, .5, 8, 0], [-13, 15, 18, 17, .7, 10, -1], [13, 15, 18, 17, .7, 10, 1], [-24, 10, 15, 18, .5, 12, -1], [24, 10, 15, 18, .5, 12, 1], [-30, 4, 12, 15, .3, 9, -1], [30, 4, 12, 15, .3, 9, 1], [-7, 22, 15, 11, .9, 9, -1], [8, 23, 15, 10, .9, 9, 1]]) {
        const N = 9, M = 6, V = (i, j) => { const u = i / N, v = j / M, bend = Math.sin(u * 2.4), X = x + (side || Math.sin(v * 3 - 1.5) * .3) * bend * curl * .55 + (v - .5) * w * (1 - u * .18), Y = y + h * u - bend * 1.4 * Math.cos(v * 5 + x), Z = -5 + 9 * bend * lean + Math.cos((v - .5) * 2.6) * 4 * u + Math.sin(v * 4 + x) * 1.1; return [X, Y, Z]; };
        for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) q.s.face([V(i, j), V(i, j + 1), V(i + 1, j + 1), V(i + 1, j)], S[(i + j + (x | 0) + 99) % 3]);
    }
    const L = 95, wide = 46, H = 17; for (let i = 0; i <= 8; i++) { const z = 16 + i * L / 8, P = []; for (let k = 0; k <= 14; k++) { const a = Math.PI * k / 14; P.push([-Math.cos(a) * wide, Math.sin(a) * H, z]); } q.m.tube(P, .26, '#aebabf', 6); } for (let k = 1; k < 14; k += 2) { const a = Math.PI * k / 14, P = []; for (let i = 0; i <= 8; i++) P.push([-Math.cos(a) * wide, Math.sin(a) * H + (i % 2 ? .4 : 0), 16 + i * L / 8]); q.m.tube(P, .2, '#aebabf', 5); }
    for (let r = 0; r < 16; r++) { const z = 14 + r * 1.35, n = 26 + r; for (const s of [-1, 1]) q.b.box(s * (n * .28 + 1.6), .02 + r * .03, z, n * .56, .46, .5, '#7f2f2b'); } q.b.prism(slab(0, 74, 86, 72), .02, .07, '#6f9450'); return q.done();
}

function wrigleySquare(kit) {
    const q = model(kit), c = '#dcd5c4', R = 12; q.b.prism(slab(0, 4, 34, 30), .02, .1, '#c8c2b4'); for (let i = 0; i < 12; i++) { const a = Math.PI * (1.06 + .88 * i / 11), x = Math.cos(a), z = Math.sin(a); for (const r of [R, R + 3.4]) { q.b.box(x * r, .9, z * r, 1.5, .4, 1.5, c, -a); q.b.cyl(x * r, 1.3, z * r, .62, .52, 9, c, 14); q.b.box(x * r, 10.3, z * r, 1.5, .5, 1.5, c, -a); } }
    for (let i = 0; i < 16; i++) { const a = Math.PI * (1.03 + .94 * (i + .5) / 16); q.b.box(Math.cos(a) * (R + 1.7), .0, Math.sin(a) * (R + 1.7), 5.6, .9, 2.9, c, -a + 0); q.b.box(Math.cos(a) * (R + 1.7), 10.8, Math.sin(a) * (R + 1.7), 5.6, 1.7, 2.9, c, -a); }
    q.b.cyl(0, 0, 3, 6.4, 6.4, .6, c, 32); q.g.disc(0, .55, 3, 6, '#5f8792', 32); q.m.cyl(0, .5, 3, .3, .2, 1.4, '#6f7a5a', 8); jets(kit, [[0, 3, 5.5, .5]]); return q.done();
}

/** Water jets as instanced drops on ballistic arcs: [x, z, height, spread, y]. */
function jets(kit, list, per = 90) {
    const n = list.length * per, g = new THREE.IcosahedronGeometry(.11, 0), m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#f2f8fb', roughness: .2, transparent: true, opacity: .75, envMapIntensity: 1.4 }), n), M = new THREE.Matrix4(), rnd = Array.from({ length: n * 3 }, Math.random); m.frustumCulled = false; m.userData.noCollision = true; kit.group.add(m);
    const put = t => { for (let j = 0, k = 0; j < list.length; j++) { const [x, z, h, sp, y = .6, dx = 0, dz = 0] = list[j], T = 2 * Math.sqrt(2 * h / 9.8), v = 9.8 * T / 2; for (let i = 0; i < per; i++, k++) { const s = (rnd[3 * k] + t / T) % 1 * T, a = rnd[3 * k + 1] * 6.283, r = Math.sqrt(rnd[3 * k + 2]) * sp * s / T, q = 1 + s * .9; M.makeScale(q, q * 1.5, q); M.setPosition(x + Math.cos(a) * r + dx * s / T, y + v * s - 4.9 * s * s, z + Math.sin(a) * r + dz * s / T); m.setMatrixAt(k, M); } } m.instanceMatrix.needsUpdate = true; }; put(0);
    kit.world.updaters.push((dt, t, eye) => { m.visible = Math.hypot(eye.x - kit.origin.x, eye.z - kit.origin.z) < 500; if (m.visible) put(t); });
}

function buckingham(kit) {
    const q = model(kit), pink = '#d9b3a0', dark = '#c49c89', { solids, origin } = kit; q.b.lathe([[42.7, -.4], [42.7, .8], [41.6, .8], [41.6, .3]], 0, 0, 0, 64, pink); q.g.disc(0, .42, 0, 41.8, '#4f8791', 64);
    for (const [r, y, h] of [[15.7, .3, 3.2], [9.1, 3.2, 3.1], [3.7, 6.2, 1.9]]) { q.b.lathe([[r * .6, y - 1], [r * .72, y + h * .35], [r * .97, y + h * .72], [r, y + h], [r * .94, y + h], [r * .92, y + h - .35]], 0, 0, 0, 48, pink); q.g.disc(0, y + h - .25, 0, r * .93, '#5b939c', 48); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; q.b.box(Math.cos(a) * r * .86, y, Math.sin(a) * r * .86, r * .13, h * .8, r * .13, dark, -a); } } q.b.cyl(0, 6, 0, 1.2, .5, 3, pink, 12);
    for (let i = 0; i < 4; i++) q.b.at(0, 0, 0, i * Math.PI / 2 + Math.PI / 4, b => { for (const s of [-1, 1]) { b.sphere(27, 1.4, s * 3, 1, '#6d9483', 10, .9); b.beam([27, 1.6, s * 3], [28.6, 3.4, s * 3.2], .8, .8, '#6d9483').beam([28.6, 3.4, s * 3.2], [29.6, 3, s * 3.2], .6, .6, '#6d9483').tube([[26, 1.2, s * 3], [24.6, 1, s * 3.6], [23.8, 2, s * 3], [24.6, 2.6, s * 2.6]], .35, '#6d9483', 6); } });
    solids.cylinder(origin.x, origin.z, 42.7, origin.y - 1, origin.y + 1.1); const J = [[0, 0, 38, 2.4, 8]]; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; J.push([Math.cos(a) * 14.6, Math.sin(a) * 14.6, 5.5, .4, 3.4, -Math.cos(a) * 5, -Math.sin(a) * 5]); if (i % 2) J.push([Math.cos(a) * 38, Math.sin(a) * 38, 6, .4, .6, -Math.cos(a) * 18, -Math.sin(a) * 18]); } jets(kit, J, 64); return q.done();
}

function artInstitute(kit) {
    const q = model(kit), c = '#cfc4ab', o = { style: 'ashlar', color: c, roofColor: '#7f9a8c' }, x = -26; q.tier(box(4, 0, 44, 116), 0, 13, o); q.tier(box(0, 0, 40, 32), 0, 17.5, o); q.b.hip(4, 13, 0, 42, 112, 4, '#86907f', 0, .2);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = s * (21 + i * 7); q.b.box(-18.4, 2, z, .8, 8.6, .9, '#ded4bd'); q.g.box(-18.05, 7, z + s * 3.4, .1, 3.4, 4.2, '#454f52'); } q.b.box(-18.3, 11.6, 0, 1.6, 1.4, 117, '#ded4bd'); q.b.box(-20.3, 15.6, 0, 1.8, 1.9, 33, '#ded4bd');
    for (let i = -2; i <= 2; i++) { q.b.box(-21, 2.5, i * 6 + (i ? 0 : 0) - 3, 1.4, 11, 1.2, '#ded4bd'); if (i < 2) { q.g.box(-20.1, i === 0 || i === -1 ? 2.5 : 4, i * 6, .3, 8.4, 4.6, '#38413f'); } } q.b.box(-21, 12.2, 0, 2, 3, 30, '#ded4bd');
    for (let i = 0; i < 12; i++) q.b.box(x + i * .42 - 1.6 + 2.5, -.5, 0, 5 - i * .42, .5 + (i + 1) * .2, 26, '#c9c0ad'); q.tier(box(4, 0, 1, 1), 0, 1, { style: 'plain', color: c });
    for (const s of [-1, 1]) { q.b.box(-28, 0, s * 15.5, 4.6, 2.4, 2.4, '#c4b99f'); lion(q.b, -28, 2.4, s * 15.5, -Math.PI / 2, s); } for (const [t, s] of [['THE ART INSTITUTE OF CHICAGO', 0]]) q.signs.board(t, -22.1, 13.8, s, 26, 1.1, -Math.PI / 2, { bg: '#d9cfb8', fg: '#4b4538' }); return q.done();
}
/** Kemeys's bronze lions, green with age. */
function lion(b, x, y, z, rot, side) { const c = '#5f8a77', m = '#4c7463'; b.at(x, y, z, rot + Math.PI, q => { q.sphere(0, 1.25, .2, .62, c, 12, .95); q.sphere(0, 1.3, -.9, .66, c, 12, .95); q.beam([0, 1.3, -1], [0, 1.4, 1], 1, .95, c); q.sphere(0, 1.75, 1.15, .72, m, 12, 1.05); q.sphere(0, 1.9, 1.6, .42, c, 10); q.box(0, 1.6, 1.95, .34, .3, .36, c); for (const [px, pz, k] of [[-.32, 1, side], [.32, 1, -side], [-.34, -1.1, -side], [.34, -1.1, side]]) q.beam([px, 1.2, pz], [px, .05, pz + k * .28], .3, .32, c, true); q.tube([[0, 1.4, -1.4], [0, 1.2, -1.9], [.1, .7, -2.1], [.15, .4, -1.9]], .1, c, 6); }); }
function modernWing(kit) { const q = model(kit); q.tier(box(0, 0, 70, 40), 0, 17, { style: 'blueGlass', color: '#c2d1d5', bay: 3, floor: 5.5 }); q.m.box(0, 19.4, 0, 74, .5, 46, '#e4e7e7'); for (let i = -5; i <= 5; i++) for (const s of [-1, 1]) q.m.cyl(i * 7, 0, s * 21, .16, .16, 19.4, '#e4e7e7', 8); return q.done(); }

function classical(q, W, D, H, c) { q.tier(box(0, 0, W, D), 0, H, { style: 'ashlar', color: c, roofColor: '#8fa396' }); q.b.box(0, H - 1.6, 0, W + 1.6, 1.8, D + 1.6, c); }
function fieldMuseum(kit) {
    const q = model(kit), c = MARBLE; classical(q, 206, 90, 17, c); classical(q, 60, 98, 23, c); q.b.hip(0, 23, 0, 60, 96, 5, '#93a89a'); for (const s of [-1, 1]) { steps(q.b, 0, s > 0 ? 60 : -49, 46, 9, .3, .7, '#d8d2c3'); if (s < 0) q.b.at(0, 0, -60, Math.PI, b => steps(b, 0, 0, 46, 9, .3, .7, '#d8d2c3')); colonnade(q.b, -21, s * 51.5, 21, s * 51.5, 2.7, 15.4, 1, 8, c); q.b.box(0, 18.1, s * 51, 48, 2.4, 6, c); q.b.at(0, 20.5, s * 51, 0, b => b.gable(0, 0, 0, 48, 6, 0.01, c)); q.b.face(s > 0 ? [[-24, 20.5, 54], [24, 20.5, 54], [0, 26.6, 54]] : [[24, 20.5, -54], [-24, 20.5, -54], [0, 26.6, -54]], '#dad4c5'); q.b.face([[-24.5, 20.4, s * 54.4], [0, 27, s * 54.4], [0, 27, s * 44], [-24.5, 20.4, s * 44]], '#93a89a').face([[24.5, 20.4, s * 54.4], [0, 27, s * 54.4], [0, 27, s * 44], [24.5, 20.4, s * 44]], '#93a89a'); q.b.box(0, 0, s * 47, 46, 2.7, 10, '#d8d2c3'); for (const k of [-1, 1]) { colonnade(q.b, k * 40, s * 46.4, k * 98, s * 46.4, 3, 12, .75, 11, c); q.b.box(k * 69, 0, s * 46, 64, 3, 3, '#d5cfbf'); } q.g.box(0, 2.7, s * 49.1, 5, 9, .2, '#4a4438'); }
    q.signs.board('FIELD MUSEUM', 0, 19.3, -54.1, 26, 1.7, Math.PI, { bg: '#dcd6c7', fg: '#5a5447' }); return q.done();
}
function shedd(kit) {
    const q = model(kit), c = '#e6e0d1'; q.tier(ngon(0, 0, 44, 8, Math.PI / 8), 0, 13, { style: 'ashlar', color: c, roofColor: '#c9c4b7' }); q.b.lathe([[45, 11.6], [45, 13.4], [44, 13.4]], 0, 0, 0, 8, c, Math.PI / 8, Math.PI * 2.125); q.tier(ngon(0, 0, 18, 8, Math.PI / 8), 13, 21, { style: 'ashlar', color: c }); q.g.lathe([[16, 21], [15, 24], [12, 27], [7, 29.2], [1.6, 30]], 0, 0, 0, 24, '#8fb0b2'); q.b.cyl(0, 30, 0, 1.4, .2, 3, '#6f9a8d', 8);
    q.b.box(-43, 0, 0, 10, 2, 28, '#d8d2c3'); colonnade(q.b, -45, -11, -45, 11, 2, 10.5, .85, 6, c); q.b.box(-44, 12.5, 0, 6, 2, 26, c); q.b.face([[-47, 14.5, -13], [-47, 14.5, 13], [-47, 18.6, 0]], c); q.b.face([[-47.2, 14.4, 13.2], [-38, 14.4, 13.2], [-38, 18.8, 0], [-47.2, 18.8, 0]], '#9fb0a4').face([[-47.2, 14.4, -13.2], [-38, 14.4, -13.2], [-38, 18.8, 0], [-47.2, 18.8, 0]], '#9fb0a4'); q.b.at(-54, 0, 0, Math.PI / 2, b => steps(b, 0, 6, 26, 7, .28, .6, '#d8d2c3')); q.signs.board('SHEDD AQUARIUM', -47.15, 13.5, 0, 18, 1.4, -Math.PI / 2, { bg: '#dcd6c7', fg: '#5a5447' }); return q.done();
}
function adler(kit) { const q = model(kit), c = '#7a5a52'; q.tier(ngon(0, 0, 25, 12, Math.PI / 12), 0, 6, { style: 'ashlar', color: c }); q.tier(ngon(0, 0, 18.5, 12, Math.PI / 12), 6, 11, { style: 'ashlar', color: '#84635a' }); q.tier(ngon(0, 0, 13, 12, Math.PI / 12), 11, 15, { style: 'ashlar', color: c }); q.m.lathe([[12.6, 15], [12, 18.6], [9.4, 22.4], [5, 24.9], [.2, 25.8]], 0, 0, 0, 36, '#8fa096'); q.g.at(0, 0, 0, 0, b => b.lathe([[31, 0], [27, 5.6]], 0, 0, 0, 24, '#8fb3bd', 0, Math.PI)); q.b.at(-27, 0, 0, Math.PI / 2, b => steps(b, 0, 5, 12, 6, .25, .7, '#8f7a70')); return q.done(); }
function historyMuseum(kit) { const q = model(kit), c = '#8c4a39'; q.tier(box(0, 0, 44, 58), 0, 13, { style: 'brick', color: c, floor: 5 }); q.b.box(0, 13, 0, 45, 1, 59, '#e6ddc8'); colonnade(q.b, 23.4, -9, 23.4, 9, .6, 10, .7, 4, '#ebe3d0'); q.b.box(23.4, 10.6, 0, 3, 1.8, 22, '#ebe3d0'); q.b.at(23.4, 12.4, 0, Math.PI / 2, b => b.gable(0, 0, 0, 22, 3.2, .01, '#ebe3d0')); q.b.face([[25, 12.4, 11], [25, 12.4, -11], [25, 16.6, 0]], '#ebe3d0'); q.signs.board('CHICAGO HISTORY MUSEUM', 25.05, 11.5, 0, 15, 1, Math.PI / 2, { bg: '#e6ddc8', fg: '#5c3b30' }); return q.done(); }

/** Navy Pier: headhouse, winter garden, the Centennial Wheel and the domed ballroom. Local +x runs out along the pier. */
function navyPier(kit) {
    const q = model(kit), { group, solids, origin, field } = kit, brick = '#a4573f', T = 14, BALL = 868, Z = -19; for (const s of [-1, 1]) { q.tier(box(16, s * 27.5, 12, 12), 0, 17, { style: 'brick', color: brick }); q.b.box(16, 17, s * 27.5, 13, 1, 13, '#e4d7bd'); q.tier(box(16, s * 27.5, 8, 8), 18, 28, { style: 'brick', color: brick }); q.b.hip(16, 28, s * 27.5, 8, 8, 5, '#7fa394'); q.m.cyl(16, 33, s * 27.5, .12, .05, 6, '#ddd', 6); }
    q.signs.board('NAVY PIER', 8, 13, 0, 24, 2.8, -Math.PI / 2, { bg: '#1f3c5c', fg: '#ffffff' }); for (const z of [-11, 0, 11]) q.m.box(8.6, 0, z, .3, 14.4, .3, '#e4e7e7');
    const W = { x: 200, y: 32, r: 27.5 }; for (const s of [-1, 1]) for (const k of [-1, 1]) q.m.beam([W.x + k * 15, 0, s * 7], [W.x, W.y, s * 2.6], .9, .9, '#e9ecee'); q.m.beam([W.x, W.y, -4], [W.x, W.y, 4], 2, 2, '#d5dadd'); q.b.box(W.x, 0, 0, 38, 1.4, 20, '#c9c3b6'); q.block(box(W.x, 0, 38, 20), -2, 1.4, true);
    const wheel = new THREE.Group(), rim = new Batch(), cars = new Batch(); wheel.position.set(W.x, W.y, 0); for (const z of [-2.2, 2.2]) { for (const r of [W.r, W.r - 2.4]) rim.tube(Array.from({ length: 63 }, (_, i) => [Math.cos(i / 63 * 6.2832) * r, Math.sin(i / 63 * 6.2832) * r, z]), .2, '#f1f3f4', 5, true); for (let i = 0; i < 21; i++) { const a = i / 21 * 6.2832; rim.beam([0, 0, z * .8], [Math.cos(a) * W.r, Math.sin(a) * W.r, z], .14, .14, '#e4e8ea'); } } for (let i = 0; i < 42; i++) { const a = i / 42 * 6.2832; rim.beam([Math.cos(a) * W.r, Math.sin(a) * W.r, -2.2], [Math.cos(a) * W.r, Math.sin(a) * W.r, 2.2], .14, .14, '#e4e8ea'); } wheel.add(rim.mesh(q.mats.metal)); group.add(wheel);
    cars.lathe([[.3, -1.5], [1.25, -1.2], [1.4, -.4]], 0, 0, 0, 14, '#1f4f8f').lathe([[1.36, -.4], [1.36, .7]], 0, 0, 0, 14, '#a8c4d2').lathe([[1.42, .7], [1, 1.2], [.1, 1.35]], 0, 0, 0, 14, '#f2f4f5'); const gondolas = new THREE.InstancedMesh(cars.geometry(), q.mats.gloss, 42), M = new THREE.Matrix4(); gondolas.frustumCulled = false; gondolas.castShadow = true; group.add(gondolas);
    const turn = t => { const a = -t * Math.PI * 2 / 440; wheel.rotation.z = a; for (let i = 0; i < 42; i++) { const b = a + i / 42 * 6.2832; gondolas.setMatrixAt(i, M.makeTranslation(W.x + Math.cos(b) * (W.r + 1.6), W.y + Math.sin(b) * (W.r + 1.6), 0)); } gondolas.instanceMatrix.needsUpdate = true; }; turn(0);
    q.tier(ngon(BALL, Z, 27, 20), 0, 14, { style: 'brick', color: brick, floor: 6 }); q.b.lathe([[28, 13.2], [28, 14.6], [26, 15], [23.5, 20], [17.5, 25], [9.5, 28], [1.8, 29]], BALL, 0, Z, 32, '#c4ccca'); for (const s of [-1, 1]) { q.tier(box(BALL - 34, Z + s * 18, 9, 9), 0, 25, { style: 'brick', color: brick }); q.b.hip(BALL - 34, 25, Z + s * 18, 9, 9, 6, '#7fa394'); }
    for (let i = 0; i < 34; i++) { const x = 40 + i * 25, z = 64, y = field.at(origin.x + x, origin.z + z + x * .021) - origin.y; if (y < -1.5) continue; q.m.cyl(x, y, z, .09, .06, 5, '#33403f', 6); q.l.sphere(x, y + 5.2, z, .26, '#fff2d2', 8); }
 q.done(); return { update: (dt, t, eye) => { if (Math.hypot(eye.x - origin.x, eye.z - origin.z) < 3000) turn(t); } };
}
function lighthouse(kit) { const q = model(kit); q.b.cyl(0, -4, 0, 17, 16, 6.5, '#b8b2a6', 24); q.tier(box(-7, 0, 9, 10), 2.4, 7.5, { style: 'stone', color: '#ece8de', open: true }); q.b.hip(-7, 7.5, 0, 9, 10, 2.6, '#9c3b30'); q.b.cyl(0, 2.4, 0, 2.9, 2.2, 16, '#f2efe8', 20); q.m.cyl(0, 18.4, 0, 3, 3, .4, '#3a3d3e', 20); q.g.cyl(0, 18.8, 0, 1.5, 1.5, 2.6, '#b9cbd0', 12); q.b.cyl(0, 21.4, 0, 2, .1, 1.8, '#9c3b30', 16); for (let i = -14; i <= 14; i++) if (Math.abs(i) > 1) q.b.box(i * 13, -4, Math.abs(i) * 1.2, 13.4, 5.6, 6, '#9f9a8f'); return q.done(); }

/** Serpentine footbridge in brushed steel shingles from the pavilion lawn over Columbus Drive. */
function bpBridge(kit) {
    const q = model(kit), { decks, field, origin, world } = kit, road = world.doc.roads.find(r => 'w' + r.i === sites.bpBridge.replaces[0]), line = decodeLine(road.p), raw = []; for (let i = 0; i < line.length; i += 2) raw.push([line[i] - origin.x, line[i + 1] - origin.z]);
    const s = [0]; for (let i = 1; i < raw.length; i++) s.push(s[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1])); const N = 64, P = Array.from({ length: N + 1 }, (_, k) => { const d = s[s.length - 1] * k / N; let i = 1; while (i < s.length - 1 && s[i] < d) i++; const t = (d - s[i - 1]) / (s[i] - s[i - 1] || 1); return [0, 1].map(c => raw[i - 1][c] + (raw[i][c] - raw[i - 1][c]) * t); });
    const ends = [P[0], P[N]].map(([x, z]) => field.at(origin.x + x, origin.z + z)), y = P.map(([x, z], i) => { const t = i / N; return Math.max(field.at(origin.x + x, origin.z + z) + .1, ends[0] + (ends[1] - ends[0]) * t + Math.sin(t * Math.PI) ** .7 * 3.6); });
    for (let i = 0; i < N; i++) { const [a, b] = [P[i], P[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, A = y[i] - origin.y, B = y[i + 1] - origin.y, V = (p, h, s, up) => [p[0] + nx * s, h + up, p[1] + nz * s]; q.b.face([V(a, A, -3, .04), V(b, B, -3, .04), V(b, B, 3, .04), V(a, A, 3, .04)], '#9c7a56'); for (const s of [-1, 1]) { const w = 1.5 * Math.sin(i / N * Math.PI); q.s.face([V(a, A, s * 3, 1.05), V(b, B, s * 3, 1.05), V(b, B, s * (3.6 + w), 0), V(a, A, s * (3.6 + w), 0)], i % 2 ? '#cfd6d9' : '#bcc6ca'); q.s.face([V(a, A, s * (3.6 + w), 0), V(b, B, s * (3.6 + w), 0), V(b, B, s * 1, -1.4 - w), V(a, A, s * 1, -1.4 - w)], i % 2 ? '#b4bfc4' : '#c9d1d5'); } }
    decks.strip(P.flatMap(([x, z]) => [origin.x + x, origin.z + z]), y.map(v => v + .05), 6); return q.done();
}

export default [
    { name: 'Cloud Gate', at: [41.8826813, -87.6233399], radius: 30, description: 'Anish Kapoor’s “Bean”: 168 stainless steel plates welded and polished until the seams vanished. Walk underneath to look up into the omphalos, where the reflection folds over on itself.', build: cloudGate },
    placed(sites.crownFountain, 'Crown Fountain', 'Jaume Plensa’s two glass-brick towers face each other over a sheet of water a few millimeters deep.', crownFountain, { radius: 34 }),
    placed(sites.pritzker, 'Jay Pritzker Pavilion', 'Frank Gehry’s bandshell. The steel trellis over the Great Lawn holds loudspeakers, timed so that the sound seems to come from the stage.', pritzker, { radius: 60 }),
    placed(sites.monument, 'Millennium Monument', 'A half circle of paired Doric columns, a replica of the peristyle that stood here from 1917 to 1953.', wrigleySquare, { radius: 28 }),
    placed(sites.bpBridge, 'BP Pedestrian Bridge', 'Frank Gehry’s first bridge winds over Columbus Drive to Maggie Daley Park.', bpBridge, { radius: 26 }),
    placed(sites.buckingham, 'Buckingham Fountain', 'Four pairs of sea horses for the four states around Lake Michigan, and a center jet that reaches 46 meters on the hour.', buckingham, { radius: 60 }),
    placed(sites.artInstitute, 'The Art Institute of Chicago', 'Edward Kemeys’s bronze lions have guarded the Michigan Avenue steps since 1894. The museum holds “Nighthawks” and Seurat’s “La Grande Jatte.”', artInstitute, { radius: 48 }),
    placed(sites.modernWing, 'Modern Wing', '', modernWing),
    placed(sites.fieldMuseum, 'Field Museum', 'Natural history behind a white marble Greek temple front: home of Sue, one of the largest and most complete Tyrannosaurus rex skeletons.', fieldMuseum, { radius: 120 }),
    placed(sites.shedd, 'Shedd Aquarium', 'An octagonal marble temple of 1930, with waves and shells carved where a Greek one would have leaves.', shedd, { radius: 64 }),
    placed(sites.adler, 'Adler Planetarium', 'The first planetarium in the Western Hemisphere, 1930, at the end of the point with the best view of the skyline.', adler, { radius: 44 }),
    placed(sites.navyPier, 'Navy Pier', 'A kilometer of pier built in 1916. The Centennial Wheel carries its gondolas 60 meters up.', navyPier, { radius: 70 }),
    { name: 'Chicago Harbor Light', at: [41.8894, -87.5906], y: 0, build: lighthouse }
];
export const northside = [
    placed(sites.historyMuseum, 'Chicago History Museum', 'The city’s own museum, at the south end of Lincoln Park.', historyMuseum, { radius: 44 })
];
