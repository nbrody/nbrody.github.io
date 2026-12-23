/** A deliberately compact, stylized nighttime Las Vegas basin. */
import * as THREE from 'three';
import { sampleElevation } from '../geography/elevation.js';
export const VEGAS_CENTER = { lat: 36.1182, lon: -115.1714 };
const LAT_METERS = 111000;
const LON_METERS = LAT_METERS * Math.cos(VEGAS_CENTER.lat * Math.PI / 180);
export function gpsToLocal(lat, lon) { return { x: (lon - VEGAS_CENTER.lon) * LON_METERS, z: -(lat - VEGAS_CENTER.lat) * LAT_METERS }; }
export function localToGps(x, z) { return { lat: VEGAS_CENTER.lat - z / LAT_METERS, lon: VEGAS_CENTER.lon + x / LON_METERS }; }
export function getElevation(lat, lon) { return sampleElevation('vegas', lat, lon) ?? 0; }
export class VegasTerrain {
    constructor(scene) { this.scene = scene; this.objects = []; this.addedObjects = this.objects; }
    async generate() {
        const geometry = new THREE.PlaneGeometry(10000, 10000, 128, 128);
        const positions = geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) positions.setZ(i, this.getElevationAtLocal(positions.getX(i), -positions.getY(i)));
        geometry.computeVertexNormals();
        const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x40393b, roughness: 1 }));
        ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.userData.noCollision = true;
        this.terrainMesh = ground; this.add(ground);
        const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 24, 12), new THREE.ShaderMaterial({
            side: THREE.BackSide, depthWrite: false,
            vertexShader: 'varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
            fragmentShader: 'varying vec3 vPos; void main(){float h=clamp(normalize(vPos).y*1.5,0.0,1.0); gl_FragColor=vec4(mix(vec3(.35,.19,.27),vec3(.018,.027,.09),h),1.0);}'
        }));
        this.skyMesh = sky; this.add(sky);
        this.add(new THREE.HemisphereLight(0xb0c9ff, 0x7c554f, 1.3));
        this.add(new THREE.AmbientLight(0xffe0cb, 0.5));
        const moon = new THREE.DirectionalLight(0x9ebcfa, 1.2); moon.position.set(-200, 400, 120); this.add(moon);
    }
    add(object) { this.scene.add(object); this.objects.push(object); }
    getElevationAtLocal(x, z) {
        const gps = localToGps(x, z);
        const sampled = getElevation(gps.lat, gps.lon);
        // Existing hand-authored city streets are flat. Keep their footprint
        // at the measured origin and blend smoothly to the sampled terrain.
        const base = getElevation(VEGAS_CENTER.lat, VEGAS_CENTER.lon);
        const t = THREE.MathUtils.clamp((Math.hypot(x, z) - 400) / 400, 0, 1);
        const blend = t * t * (3 - 2 * t);
        return base * (1 - blend) + sampled * blend;
    }
    dispose() {
        for (const object of this.objects) {
            this.scene.remove(object); object.geometry?.dispose();
            if (Array.isArray(object.material)) object.material.forEach(m => m.dispose()); else object.material?.dispose();
            object.dispose?.();
        }
        this.objects = [];
    }
}
