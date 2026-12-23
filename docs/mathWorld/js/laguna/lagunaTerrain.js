/** Offline sampled Laguna Beach terrain; +X east and -Z north, metres. */
import * as THREE from 'three';
import { sampleElevation } from '../geography/elevation.js';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { LAGUNA_ELEVATION_GRID as grid } from './lagunaElevationData.js';

export const LAGUNA_CENTER = Object.freeze({ lat: 33.5427, lon: -117.7854 });
const LAT_METERS = 111000, LON_METERS = LAT_METERS * Math.cos(LAGUNA_CENTER.lat * Math.PI / 180);
export const gpsToLocal = (lat, lon) => ({ x: (lon - LAGUNA_CENTER.lon) * LON_METERS, z: -(lat - LAGUNA_CENTER.lat) * LAT_METERS });
export const localToGps = (x, z) => ({ lat: LAGUNA_CENTER.lat - z / LAT_METERS, lon: LAGUNA_CENTER.lon + x / LON_METERS });
export function getElevation(lat, lon) {
    return sampleElevation('laguna', THREE.MathUtils.clamp(lat, grid.south, grid.north),
        THREE.MathUtils.clamp(lon, grid.west, grid.east));
}

// Generalized Main Beach shoreline, anchored to Orange County's Main Beach
// water sampling point. This local straight line is not a surveyed coast.
export const coastX = z => .67 * z - 65;
export const coastDistance = (x, z) => (x - coastX(z)) / Math.hypot(1, .67);

export class LagunaTerrain {
    constructor(scene) { this.scene = scene; this.objects = []; this.resolution = 256; this.size = 10000; }
    add(object) { this.scene.add(object); this.objects.push(object); }
    getElevationAtLocal(x, z) {
        const d = coastDistance(x, z), gps = localToGps(x, z), measured = getElevation(gps.lat, gps.lon);
        if (d <= -10) return -2;
        if (d < 15) return THREE.MathUtils.lerp(-2, .6, smoothstep(-10, 15, d));
        if (d < 65) return THREE.MathUtils.lerp(.6, 1.8, (d - 15) / 50);
        // Protect the boardwalk and village approach; reconnect to measured
        // hills inland over a broad, smooth transition.
        return THREE.MathUtils.lerp(1.8, measured, smoothstep(170, 280, d));
    }
    getRenderedElevationAtLocal(x, z) {
        return heightOnGrid(this.terrainMesh?.geometry.getAttribute('position'), this.size, this.resolution, x, z)
            ?? this.getElevationAtLocal(x, z);
    }
    async generate() {
        const geo = new THREE.PlaneGeometry(this.size, this.size, this.resolution, this.resolution);
        const p = geo.attributes.position, colors = new Float32Array(p.count * 4);
        const color = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), z = -p.getY(i), h = this.getElevationAtLocal(x, z), d = coastDistance(x, z);
            p.setZ(i, h); color.set(d < 90 ? 0xc8b78f : h > 90 ? 0x718565 : 0x9aaf80);
            colors.set([color.r, color.g, color.b, 1], i * 4);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 4)); geo.computeVertexNormals();
        const mat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, alphaTest: .01, roughness: 1 });
        this.terrainMesh = new THREE.Mesh(geo, mat); this.terrainMesh.name = 'Laguna regional terrain';
        this.terrainMesh.rotation.x = -Math.PI / 2; this.terrainMesh.receiveShadow = true;
        this.terrainMesh.userData.noCollision = true; this.add(this.terrainMesh);
        const water = new THREE.Shape(); water.moveTo(-5000, 5000); water.lineTo(coastX(-5000), 5000);
        for (let z = -4900; z <= 5000; z += 100) water.lineTo(coastX(z), -z);
        water.lineTo(-5000, -5000); water.closePath();
        const ocean = new THREE.Mesh(new THREE.ShapeGeometry(water), new THREE.MeshStandardMaterial({ color: 0x598fa0, roughness: .42, metalness: .12, side: THREE.DoubleSide }));
        ocean.name = 'Pacific Ocean'; ocean.rotation.x = -Math.PI / 2; ocean.userData.noCollision = true; this.add(ocean);
        this.add(new THREE.HemisphereLight(0xd0e9ff, 0x8d8066, 1.6)); this.add(new THREE.AmbientLight(0xffffff, .4));
        const sun = new THREE.DirectionalLight(0xfff2d6, 1.6); sun.position.set(-300, 500, 200); this.add(sun);
    }
    setDetailMask(mask) {
        const mesh = this.terrainMesh, p = mesh.geometry.attributes.position, color = mesh.geometry.attributes.color;
        for (let i = 0; i < p.count; i++) {
            let alpha = 1;
            if (mask) {
                const x = p.getX(i), z = -p.getY(i);
                const distance = mask.halfSize - Math.max(Math.abs(x - mask.x), Math.abs(z - mask.z));
                alpha = 1 - smoothstep(0, mask.blend, distance);
            }
            color.setW(i, alpha);
        }
        color.needsUpdate = true;
    }
    dispose() {
        for (const object of this.objects) { this.scene.remove(object); object.geometry?.dispose(); object.material?.dispose(); }
        this.objects = [];
    }
}
