/** Public terrain data near Three Sisters Park; +X is east and -Z is north. */
import * as THREE from 'three';
import { interpolateElevation } from '../geography/elevation.js';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { CHILLICOTHE_ELEVATION_GRID as grid } from './elevationData.js';

export const CHILLICOTHE_CENTER = Object.freeze({ lat: 40.893847, lon: -89.503581 });
const LAT_METERS = 111000, LON_METERS = LAT_METERS * Math.cos(CHILLICOTHE_CENTER.lat * Math.PI / 180);
export const gpsToLocal = (lat, lon) => ({ x: (lon - CHILLICOTHE_CENTER.lon) * LON_METERS, z: -(lat - CHILLICOTHE_CENTER.lat) * LAT_METERS });
export const localToGps = (x, z) => ({ lat: CHILLICOTHE_CENTER.lat - z / LAT_METERS, lon: CHILLICOTHE_CENTER.lon + x / LON_METERS });
let samples;
export function getElevation(lat, lon) {
    if (!samples) {
        const bytes = atob(grid.data); samples = new Int16Array(grid.rows * grid.cols);
        for (let i = 0; i < samples.length; i++) { const v = bytes.charCodeAt(2 * i) | bytes.charCodeAt(2 * i + 1) << 8; samples[i] = v < 32768 ? v : v - 65536; }
    }
    return interpolateElevation(grid, samples, THREE.MathUtils.clamp(lat, grid.south, grid.north), THREE.MathUtils.clamp(lon, grid.west, grid.east));
}
// Generalized river centerline from publicly mapped channel, not surveyed banks.
// It is roughly 1.1 km east of the park; the linear extension is illustrative.
export const riverCenterX = z => 1081 - .35 * z;
export const RIVER_LEVEL = 135.5;
export class ChillicotheTerrain {
    constructor(scene) { this.scene = scene; this.objects = []; this.resolution = 256; this.size = 10000; }
    add(object) { this.scene.add(object); this.objects.push(object); }
    getElevationAtLocal(x, z) {
        const gps = localToGps(x, z), measured = getElevation(gps.lat, gps.lon);
        const d = Math.abs(x - riverCenterX(z));
        // Approximate channel width; blend the sampled terrain to the water bed.
        return THREE.MathUtils.lerp(RIVER_LEVEL - 2, measured, smoothstep(150, 230, d));
    }
    getRenderedElevationAtLocal(x, z) {
        return heightOnGrid(this.terrainMesh?.geometry.getAttribute('position'), this.size, this.resolution, x, z) ?? this.getElevationAtLocal(x, z);
    }
    async generate() {
        const geo = new THREE.PlaneGeometry(this.size, this.size, this.resolution, this.resolution);
        const p = geo.attributes.position, colors = new Float32Array(p.count * 4), color = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), z = -p.getY(i), h = this.getElevationAtLocal(x, z);
            p.setZ(i, h); color.set(h < 145 ? 0x799c6b : h > 185 ? 0x728e68 : 0x91aa70);
            colors.set([color.r, color.g, color.b, 1], i * 4);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 4)); geo.computeVertexNormals();
        this.terrainMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, alphaTest: .01, roughness: 1 }));
        this.terrainMesh.name = 'Chillicothe regional terrain'; this.terrainMesh.rotation.x = -Math.PI / 2; this.terrainMesh.receiveShadow = true;
        this.terrainMesh.userData.noCollision = true; this.add(this.terrainMesh);
        const shape = new THREE.Shape(); shape.moveTo(riverCenterX(-5000) - 150, 5000);
        for (let z = -5000; z <= 5000; z += 100) shape.lineTo(riverCenterX(z) - 150, -z);
        for (let z = 5000; z >= -5000; z -= 100) shape.lineTo(riverCenterX(z) + 150, -z);
        shape.closePath();
        const water = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: 0x658e8b, roughness: .46, metalness: .08, side: THREE.DoubleSide }));
        water.name = 'Illinois River'; water.rotation.x = -Math.PI / 2; water.position.y = RIVER_LEVEL; water.userData.noCollision = true; this.add(water);
        this.add(new THREE.HemisphereLight(0xd6eaff, 0x8b8066, 1.5)); this.add(new THREE.AmbientLight(0xffffff, .4));
        const sun = new THREE.DirectionalLight(0xffefcf, 1.6); sun.position.set(-300, 500, 200); this.add(sun);
    }
    setDetailMask(mask) {
        const p = this.terrainMesh.geometry.attributes.position, color = this.terrainMesh.geometry.attributes.color;
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), z = -p.getY(i), distance = mask ? mask.halfSize - Math.max(Math.abs(x - mask.x), Math.abs(z - mask.z)) : 0;
            color.setW(i, mask ? 1 - smoothstep(0, mask.blend, distance) : 1);
        }
        color.needsUpdate = true;
    }
    dispose() { for (const o of this.objects) { this.scene.remove(o); o.geometry?.dispose(); o.material?.dispose(); } this.objects = []; }
}
