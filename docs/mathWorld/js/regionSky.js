/**
 * Sun, clouds, reflections and shadows for the hand-built regions, shared with the real-data cities (js/city/sky.js).
 * It takes over from the lights and the dome that a region's terrain class creates, so those classes stay usable alone.
 * A region without an entry here (Las Vegas, which is always night) keeps its own sky.
 */
import * as THREE from 'three';
import { Sky } from './city/sky.js';

export const REGION_SKIES = {
    santaCruz:    { tone: 1.1, azimuth: 225, elevation: 40, clouds: .3 },
    bayArea:      { tone: 1.3, azimuth: 235, elevation: 38, clouds: .3, horizon: '#c6d8e2', haze: '#d5dfe4' },
    laBasin:      { tone: 1.75, azimuth: 210, elevation: 44, clouds: .16, zenith: '#3b74b0', horizon: '#d8dcd6', haze: '#e0dccb', sun: '#ffe9c6' },
    sedona:       { tone: 1.45, azimuth: 245, elevation: 34, clouds: .22, zenith: '#2a62a8', horizon: '#d3dbe0', haze: '#e6d3bd', sun: '#ffdfb4', ground: '#a8714e' },
    malibu:       { tone: 1.6, azimuth: 235, elevation: 40, clouds: .16, sun: '#ffe9c8', haze: '#dfe3df' },
    boise:        { tone: 1.35, azimuth: 220, elevation: 42, clouds: .34 },
    singapore:    { tone: 1.5, azimuth: 300, elevation: 58, clouds: .52, zenith: '#4680b8', horizon: '#d0dfe4', haze: '#dbe5e4', ground: '#7d8768' },
    russianRiver: { tone: 1.35, azimuth: 225, elevation: 46, clouds: .2, ground: '#8a8562' },
    chillicothe:  { tone: 1.15, azimuth: 230, elevation: 44, clouds: .42, ground: '#87895f' },
    barbuda:      { tone: 1.2, azimuth: 266, elevation: 13, clouds: .3, zenith: '#3f82bd', horizon: '#e8dcc8', haze: '#f3dcbf', sun: '#ffd9a6', ground: '#c9b894' }
};

const isDome = o => o.isMesh && o.geometry?.type === 'SphereGeometry' && [].concat(o.material)[0]?.side === THREE.BackSide;

/** `tone` above 1 deepens pale ground colors that were picked for dimmer lights.
 *  Plain colored ground gets soft patches and fine grain, fading with distance, so that large flat areas read as surfaces. */
function weather(mesh, tone = 1) {
    for (const m of [].concat(mesh.material)) {
        if (!m?.isMeshStandardMaterial || m.map || m.userData.weathered || m.transparent || m.metalness > .3 || m.roughness < .6) continue;
        m.userData.weathered = true;
        const before = m.onBeforeCompile, key = m.customProgramCacheKey?.();
        m.onBeforeCompile = (s, r) => {
            before?.call(m, s, r);
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWeatherP;varying float vWeatherUp;')
                .replace('#include <project_vertex>', `#include <project_vertex>
                    { vec4 wp=vec4(transformed,1.); vec3 wn=objectNormal;
                    #ifdef USE_INSTANCING
                      wp=instanceMatrix*wp; wn=mat3(instanceMatrix)*wn;
                    #endif
                    vWeatherP=(modelMatrix*wp).xyz; vWeatherUp=normalize(mat3(modelMatrix)*wn).y; }`);
            s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
                varying vec3 vWeatherP;varying float vWeatherUp;
                float wHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
                float wNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wHash(i),wHash(i+vec2(1,0)),f.x),mix(wHash(i+vec2(0,1)),wHash(i+vec2(1,1)),f.x),f.y);}`)
                .replace('#include <color_fragment>', `#include <color_fragment>
                { vec2 q=mod(vWeatherP.xz,4096.); float up=smoothstep(.5,.9,vWeatherUp), d=length(vWeatherP-cameraPosition), near=1.-smoothstep(8.,70.,d);
                  float n=(wNoise(q*.045)-.5)*.2+(wNoise(q*.32+7.)-.5)*.14+((wNoise(q*2.1)-.5)*.12+(wNoise(q*11.)-.5)*.16+(wNoise(q*43.)-.5)*.14)*near;
                  diffuseColor.rgb=mix(diffuseColor.rgb,pow(max(diffuseColor.rgb,0.),vec3(${tone.toFixed(3)})),up)*(1.+n*up); }`);
        };
        m.customProgramCacheKey = () => `weathered${tone}${key || ''}`;
        m.needsUpdate = true;
    }
}

export class RegionSky {
    constructor({ scene, renderer, terrain, region, lite = false }) {
        this.scene = scene; this.terrain = terrain; this.tone = REGION_SKIES[region]?.tone;
        this.sky = new Sky({ config: { id: region, sky: { ambient: .75, sunPower: 2.7, ...REGION_SKIES[region] } }, lowQuality: lite,
            field: { at: (x, z) => terrain.getElevationAtLocal(x, z) } });
        // The terrain still owns, and later disposes of, whatever it made.
        for (const object of terrain.addedObjects || terrain.objects || []) {
            if (object.isLight || object === terrain.skyMesh || isDome(object)) scene.remove(object);
            else if (object.isMesh) weather(object, this.tone);
        }
        terrain.skyMesh = this.sky.dome; // the Atlas fades it with height
        this.env = this.sky.environment(renderer);
        scene.add(this.sky.group);
        this.setVisible(true);
    }
    get haze() { return this.sky.o.haze; }
    /** Solid things in a destination cast shadows; flat paving and see-through things only receive them. */
    dress(group) {
        const box = new THREE.Box3(), size = new THREE.Vector3();
        group.updateMatrixWorld(true);
        group.traverse(o => {
            if (o.name === 'Sunset' || o.name === 'Sunset clouds') { o.visible = false; return; } // painted before this sky existed
            if (!o.isMesh || !o.geometry?.attributes?.position) return;
            const m = [].concat(o.material)[0];
            if (!m || m.isMeshBasicMaterial || m.isShaderMaterial) return;
            o.receiveShadow = true; weather(o, this.tone);
            if (m.transparent && m.opacity < .9) return;
            if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
            box.copy(o.geometry.boundingBox); if (!o.isInstancedMesh) box.applyMatrix4(o.matrixWorld);
            box.getSize(size);
            if (size.y > .35 && Math.max(size.x, size.z) < 400) o.castShadow = true;
        });
    }
    setVisible(v) {
        this.sky.group.visible = v;
        if (v) this.scene.environment = this.env;
        else if (this.scene.environment === this.env) this.scene.environment = null;
    }
    update(eye, time) { this.sky.update(eye, time); }
    dispose() { this.setVisible(false); this.scene.remove(this.sky.group); this.sky.dispose(); }
}
