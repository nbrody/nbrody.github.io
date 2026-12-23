/** Sun, sky dome, drifting clouds, shadows that follow the player, and an environment map for reflections. */
import * as THREE from 'three';
import { hash } from './data.js';
import { bakeClouds } from './clouds.js';

export const DEFAULT_SKY = { azimuth: 215, elevation: 42, sun: '#ffeccf', sunPower: 3.2, skyLight: '#c4d3e2', zenith: '#2f6db3', horizon: '#c3d9e6', haze: '#d9e3e6', ground: '#8d8672', ambient: 1.9, clouds: .35, cloudColor: '#ffffff', fog: [1800, 26000] };

export class Sky {
    constructor(world) {
        const o = this.o = { ...DEFAULT_SKY, ...(world.config.sky || {}) }; this.world = world; this.low = world.lowQuality; this.group = new THREE.Group(); this.group.name = 'sky';
        const a = o.azimuth * Math.PI / 180, e = o.elevation * Math.PI / 180; this.dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));   // azimuth clockwise from north
        this.uniforms = { uSun: { value: this.dir }, uZ: { value: new THREE.Color(o.zenith) }, uH: { value: new THREE.Color(o.horizon) }, uHz: { value: new THREE.Color(o.haze) }, uS: { value: new THREE.Color(o.sun) }, uG: { value: new THREE.Color(o.ground) }, uCl: { value: new THREE.Color(o.cloudColor) }, uC: { value: 0 }, uT: { value: 0 }, tCloud: { value: null } }; this.seed = hash(world.config?.id || 'city') % 97;
        const m = new THREE.ShaderMaterial({ uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
            vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
            fragmentShader: `varying vec3 vD;uniform vec3 uSun,uZ,uH,uHz,uS,uG,uCl;uniform float uC,uT;uniform sampler2D tCloud;
                void main(){vec3 d=normalize(vD);float y=d.y;vec3 c=mix(uH,uZ,pow(clamp(y,0.,1.),.52));c=mix(uHz,c,smoothstep(-.02,.14,y));c=mix(c,uG,smoothstep(0.,-.12,y));
                float s=max(dot(d,uSun),0.);c+=uS*(pow(s,7.)*.12+pow(s,90.)*.22);float veil=0.;
                if(y>.004&&uC>0.){float a=uT*.00022,ca=cos(a),sa=sin(a);vec2 q=mat2(ca,sa,-sa,ca)*d.xz;vec4 k=texture2D(tCloud,.5+.5*q/(1.+y));vec3 air=mix(c,k.rgb*uCl,smoothstep(.0,.3,y)*.55+.45);c=mix(c,air,k.a*.96);veil=k.a;}
                c+=uS*(smoothstep(.99955,.9998,s)*6.*pow(1.-veil,3.)+pow(s,60.)*veil*.12);gl_FragColor=vec4(c,1.);
                #include <colorspace_fragment>
                }` });
        this.dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), m); this.dome.frustumCulled = false; this.dome.renderOrder = -1000; this.dome.userData.noCollision = true; this.group.add(this.dome);
        const sun = this.sun = new THREE.DirectionalLight(o.sun, o.sunPower); sun.castShadow = true; const q = world.lowQuality ? 1024 : 2048, c = sun.shadow.camera; sun.shadow.mapSize.set(q, q); this.range = world.lowQuality ? 70 : 120; c.left = c.bottom = -this.range; c.right = c.top = this.range; c.near = 1; c.far = 700; sun.shadow.bias = -.0004; sun.shadow.normalBias = .12; this.group.add(sun, sun.target);
        this.hemi = new THREE.HemisphereLight(o.skyLight, o.ground, o.ambient); this.group.add(this.hemi);
    }
    /** Image-based light so glass, water and cars reflect this sky. */
    environment(renderer) {
        if (!renderer) return null; if (this.o.clouds > 0) { this.clouds = bakeClouds(renderer, { sun: this.dir, sunColor: this.o.sun, shade: this.o.skyLight, cover: this.o.clouds, seed: this.seed, size: this.low ? 768 : 1536 }); this.uniforms.tCloud.value = this.clouds.texture; this.uniforms.uC.value = 1; } const g = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), d = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), this.dome.material); s.add(d);
        const old = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; this.env = g.fromScene(s, 0, .1, 100); renderer.toneMapping = old; d.geometry.dispose(); g.dispose(); return this.env.texture;
    }
    update(cam, time) {
        this.uniforms.uT.value = time; this.dome.position.copy(cam);
        // Snap the shadow frustum to its texels so edges do not crawl as the player walks.
        const st = 2 * this.range / this.sun.shadow.mapSize.x * 8, x = Math.round(cam.x / st) * st, z = Math.round(cam.z / st) * st, y = Math.round(Math.min(cam.y, this.world.field.at(cam.x, cam.z) + 60) / 4) * 4;
        this.sun.target.position.set(x, y, z); this.sun.position.set(x, y, z).addScaledVector(this.dir, 350); this.sun.target.updateMatrixWorld();
    }
    dispose() { this.dome.geometry.dispose(); this.dome.material.dispose(); this.sun.dispose(); this.env?.dispose(); this.clouds?.dispose(); }
}
