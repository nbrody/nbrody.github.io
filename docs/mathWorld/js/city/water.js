/** Sea, rivers, lakes. The sea bed encodes distance from shore, which drives color, shoaling and surf. */
import * as THREE from 'three';
import { decodeLine, pointInRing } from './data.js';

export const DEFAULT_WATER = { deep: '#1f4a5c', shallow: '#4f8f8f', foam: 1, surf: 1, wave: 1, lake: '#4b5d4c', lakeWave: .35 };

function waterMaterial(world, sea, o) {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .13, metalness: 0, transparent: true, envMapIntensity: 1.15 }), f = world.field; m.userData.t = world.time;
    m.onBeforeCompile = s => {
        Object.assign(s.uniforms, { uT: world.time, uBed: { value: world.bedTexture }, uBox: { value: new THREE.Vector4(f.x0 + world.root.position.x, f.z0 + world.root.position.z, f.x1 - f.x0, f.z1 - f.z0) }, uDeep: { value: new THREE.Color(sea ? o.deep : o.lake) }, uShal: { value: new THREE.Color(sea ? o.shallow : o.lake).multiplyScalar(sea ? 1 : 1.25) }, uP: { value: new THREE.Vector4(sea ? o.wave : o.lakeWave, sea ? o.surf : 0, o.foam, 0) } });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
            varying vec3 vW;uniform float uT;uniform sampler2D uBed;uniform vec4 uBox,uP;uniform vec3 uDeep,uShal;float gFoam;
            float wh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
            float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
            float wv(vec2 p){return wn(p*.11+uT*.07)*2.2+wn(p*.31-uT*vec2(.13,.09))*.9+wn(p*.9+uT*vec2(-.2,.24))*.34+wn(p*2.7+uT*vec2(.5,.3))*.1;}
            vec2 bed(vec2 p){vec2 u=(p-uBox.xy)/uBox.zw,m=min(u,1.-u)*uBox.zw;float e=min(m.x,m.y);if(e<0.)return vec2(-45.,0.);vec2 b=texture2D(uBed,u).rg;return vec2(mix(-45.,b.r,smoothstep(4.,160.,e)),b.g*smoothstep(60.,260.,e));}   // height, exposure to swell`)
            .replace('#include <map_fragment>', `vec2 bd=bed(vW.xz); float dep=max(0.,vW.y-bd.x); float dl=length(vW-cameraPosition); gFoam=0.;
                if(uP.y>0.){float shore=(-.035+sqrt(.001225+.00048*max(dep-.25,0.)))/.00024; float a=wn(vW.xz*.021)*9.+wn(vW.xz*.09)*2.; float ph=shore*.105+uT*.42+a; float crest=pow(.5+.5*sin(ph),7.); float zone=smoothstep(95.,18.,shore)*uP.y*bd.y;
                  float lace=smoothstep(.42,.72,wn(vW.xz*1.1+uT*.12)*.6+wn(vW.xz*3.7-uT*.2)*.4); gFoam=clamp(crest*zone*1.25*(.35+.65*lace)+smoothstep(7.,0.,shore)*(.12+.88*bd.y)*(.45+.4*sin(uT*.5+a))*lace,0.,1.)*uP.z;}
                else gFoam=smoothstep(.45,.0,dep)*.18*uP.z;
                float cap=smoothstep(1.02,1.2,wn(vW.xz*.06+uT*.05)*.65+wn(vW.xz*.6+uT*.3)*.62)*uP.x*step(4.,dep)*.35*step(-40.,bd.x)*mix(.15,1.,max(bd.y,smoothstep(5.,8.,dep))); gFoam=max(gFoam,cap*smoothstep(900.,60.,dl));
                diffuseColor.rgb=mix(uShal,uDeep,1.-exp(-dep*.24)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.96,.96),gFoam); diffuseColor.a=mix(clamp(.42+dep*.4,0.,.97),1.,gFoam);`)
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.1+smoothstep(60.,1600.,dl)*.32,.95,gFoam);')
            .replace('#include <normal_fragment_maps>', `{float e=.18+dl*.004; vec2 q=vW.xz; float a=wv(q),b=wv(q+vec2(e,0.)),c=wv(q+vec2(0.,e)); float k=.2*uP.x/(1.+dl*.0035); vec3 nn=normalize(vec3(-(b-a)/e*k,1.,-(c-a)/e*k)); normal=normalize((viewMatrix*vec4(nn,0.)).xyz);}`);
    };
    m.customProgramCacheKey = () => 'city-water'; return m;
}

export class Water {
    constructor(world, list, sea) {
        this.world = world; this.group = new THREE.Group(); this.group.name = 'water'; const o = { ...DEFAULT_WATER, ...(world.config.water || {}) }; this.bodies = [];
        if (sea) { const g = new THREE.PlaneGeometry(1, 1, 1, 1); g.rotateX(-Math.PI / 2); g.scale(9e4, 1, 9e4); this.sea = new THREE.Mesh(g, waterMaterial(world, true, o)); this.sea.renderOrder = 2; this.sea.frustumCulled = false; this.sea.userData.noCollision = true; this.sea.name = 'sea'; this.group.add(this.sea); }
        this.lakeMat = waterMaterial(world, false, o);
        for (const w of list) {
            const p = decodeLine(w.p), hs = (w.h || []).map(decodeLine), V = q => { const a = []; for (let i = 0; i < q.length; i += 2) a.push(new THREE.Vector2(q[i], q[i + 1])); return a; }; let c = V(p); if (THREE.ShapeUtils.isClockWise(c)) c.reverse(); const h = hs.map(q => { const a = V(q); if (!THREE.ShapeUtils.isClockWise(a)) a.reverse(); return a; });
            const f = THREE.ShapeUtils.triangulateShape(c, h), all = c.concat(...h), pos = new Float32Array(all.length * 3), nor = new Float32Array(all.length * 3); all.forEach((q, i) => { pos.set([q.x, w.y, q.y], 3 * i); nor[3 * i + 1] = 1; }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(f.flatMap(t => [t[0], t[2], t[1]]));
            const m = new THREE.Mesh(g, this.lakeMat); m.renderOrder = 1; m.userData.noCollision = true; m.name = w.n || w.k; this.group.add(m); this.bodies.push({ ...w, p, h: hs });
        }
    }
    levelAt(x, z) { for (const b of this.bodies) if (pointInRing(b.p, x, z) && !b.h.some(h => pointInRing(h, x, z))) return b.y; return this.sea && this.world.field.at(x, z) < 0 ? 0 : -Infinity; }
    dispose() { this.group.children.forEach(m => { m.geometry.dispose(); }); this.sea?.material.dispose(); this.lakeMat.dispose(); }
}
