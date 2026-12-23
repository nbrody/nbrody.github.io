/** A compact, stylized setting for Old Montréal and its waterfront. */
import * as THREE from 'three';
import { sampleElevation } from '../geography/elevation.js';
export const MONTREAL_CENTER = { lat: 45.50472, lon: -73.55722 };
const LAT_METERS = 111000;
const LON_METERS = LAT_METERS * Math.cos(MONTREAL_CENTER.lat * Math.PI / 180);
export function gpsToLocal(lat, lon) { return { x: (lon - MONTREAL_CENTER.lon) * LON_METERS, z: -(lat - MONTREAL_CENTER.lat) * LAT_METERS }; }
export function localToGps(x, z) { return { lat: MONTREAL_CENTER.lat - z / LAT_METERS, lon: MONTREAL_CENTER.lon + x / LON_METERS }; }
export function getElevation(lat, lon) { return sampleElevation('montreal', lat, lon) ?? 0; }
export class MontrealTerrain {
    constructor(scene) { this.scene = scene; this.objects = []; this.addedObjects = this.objects; }
    async generate() {
        const geometry = new THREE.PlaneGeometry(10000, 10000, 128, 128);
        const positions = geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) positions.setZ(i, this.getElevationAtLocal(positions.getX(i), -positions.getY(i)));
        geometry.computeVertexNormals();
        const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x9a9e86, roughness: 1 }));
        ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.userData.noCollision = true; this.terrainMesh = ground; this.add(ground);
        const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 24, 12), new THREE.ShaderMaterial({
            side: THREE.BackSide, depthWrite: false,
            vertexShader: 'varying vec3 vPos; void main(){vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
            fragmentShader: 'varying vec3 vPos; void main(){float h=clamp(normalize(vPos).y*1.35,0.0,1.0); gl_FragColor=vec4(mix(vec3(.85,.80,.72),vec3(.33,.58,.75),h),1.0);}'
        })); this.skyMesh = sky; this.add(sky);
        this.add(new THREE.HemisphereLight(0xe4efff, 0x9c8d70, 1.35));
        this.add(new THREE.AmbientLight(0xfff4e5, 0.4));
        const sun = new THREE.DirectionalLight(0xffe1bb, 1.25); sun.position.set(-150, 300, -100); this.add(sun);
    }
    add(object) { this.scene.add(object); this.objects.push(object); }
    getElevationAtLocal(x, z) {
        const gps = localToGps(x, z);
        const sampled = getElevation(gps.lat, gps.lon);
        // Existing hand-authored city streets are flat. Keep their footprint
        // at the measured origin and blend smoothly to the sampled terrain.
        const base = getElevation(MONTREAL_CENTER.lat, MONTREAL_CENTER.lon);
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
