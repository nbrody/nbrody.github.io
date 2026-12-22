/** Barbuda island terrain and coastline; local +X is east and -Z is north. */
import * as THREE from 'three';
import { interpolateElevation } from '../geography/elevation.js';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { BARBUDA_ELEVATION_GRID as grid } from './barbudaElevationData.js';
import { ISLAND_COAST } from './coastline.js';

// Public GeoNames coordinate for Cocoa Point Beach, not photo metadata.
export const BARBUDA_CENTER = Object.freeze({ lat: 17.549845, lon: -61.766146 });
const LAT_METERS = 111000, LON_METERS = LAT_METERS * Math.cos(BARBUDA_CENTER.lat * Math.PI / 180);
export const gpsToLocal = (lat, lon) => ({ x: (lon - BARBUDA_CENTER.lon) * LON_METERS, z: -(lat - BARBUDA_CENTER.lat) * LAT_METERS });
export const localToGps = (x, z) => ({ lat: BARBUDA_CENTER.lat - z / LAT_METERS, lon: BARBUDA_CENTER.lon + x / LON_METERS });
let samples;
export function getElevation(lat, lon) {
    if (!samples) {
        const encoded = atob(grid.data); samples = new Int16Array(grid.rows * grid.cols);
        for (let i = 0; i < samples.length; i++) {
            const n = encoded.charCodeAt(i * 2) | encoded.charCodeAt(i * 2 + 1) << 8;
            samples[i] = n < 32768 ? n : n - 65536;
        }
    }
    return interpolateElevation(grid, samples, THREE.MathUtils.clamp(lat, grid.south, grid.north),
        THREE.MathUtils.clamp(lon, grid.west, grid.east));
}

// Simplified OSM island coastline, in local metres. Small breaks across
// mapped channels are joined for a continuous low-poly island outline.
const polygon = ISLAND_COAST.map(([lat, lon]) => gpsToLocal(lat, lon));
export function coastInfo(x, z) {
    let inside = false, nearest2 = Infinity;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const a = polygon[j], b = polygon[i], dx = b.x - a.x, dz = b.z - a.z;
        if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
        const denom = dx * dx + dz * dz;
        const t = denom ? THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / denom, 0, 1) : 0;
        const ex = x - a.x - t * dx, ez = z - a.z - t * dz;
        nearest2 = Math.min(nearest2, ex * ex + ez * ez);
    }
    return { inside, distance: Math.sqrt(nearest2) };
}

export class BarbudaTerrain {
    constructor(scene) { this.scene = scene; this.objects = []; this.resolution = 220; this.size = 34000; }
    add(object) { this.scene.add(object); this.objects.push(object); }
    getElevationAtLocal(x, z) {
        const coast = coastInfo(x, z);
        if (!coast.inside) return -2;
        const gps = localToGps(x, z), measured = Math.max(.65, getElevation(gps.lat, gps.lon));
        // The source grid is coarser than the beach. Smooth its shoreward
        // edge to a thin strip at sea level, retaining sampled inland relief.
        const regional = THREE.MathUtils.lerp(.12, measured, smoothstep(0, 30, coast.distance));
        // The DEM averages the narrow peninsula with adjacent water. A gentle
        // local beach grade makes the shore walkable, fading into the DEM.
        const local = 1 - smoothstep(900, 1300, Math.hypot(x, z));
        const beach = THREE.MathUtils.lerp(.12 + Math.min(coast.distance, 120) * .009, regional,
            smoothstep(100, 220, coast.distance));
        return THREE.MathUtils.lerp(regional, beach, local);
    }
    getRenderedElevationAtLocal(x, z) {
        return heightOnGrid(this.terrainMesh?.geometry.getAttribute('position'), this.size, this.resolution, x, z)
            ?? this.getElevationAtLocal(x, z);
    }
    async generate() {
        const geo = new THREE.PlaneGeometry(this.size, this.size, this.resolution, this.resolution);
        const p = geo.attributes.position, colors = new Float32Array(p.count * 4), color = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), z = -p.getY(i), coast = coastInfo(x, z), height = this.getElevationAtLocal(x, z);
            p.setZ(i, height); color.set(coast.inside && coast.distance < 130 ? 0xdccbb0 : 0x8d9c70);
            colors.set([color.r, color.g, color.b, 1], i * 4);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 4)); geo.computeVertexNormals();
        const mat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, alphaTest: .01, roughness: 1 });
        const ground = new THREE.Mesh(geo, mat); ground.name = 'Barbuda regional terrain';
        ground.rotation.x = -Math.PI / 2; ground.userData.noCollision = true; ground.receiveShadow = true;
        this.terrainMesh = ground; this.add(ground);
        const water = new THREE.Mesh(new THREE.PlaneGeometry(this.size, this.size),
            new THREE.MeshStandardMaterial({ color: 0x4c98a3, roughness: .46, metalness: .06, side: THREE.DoubleSide }));
        water.name = 'Caribbean Sea'; water.rotation.x = -Math.PI / 2; water.userData.noCollision = true;
        this.waterMesh = water; this.add(water);
        this.add(new THREE.HemisphereLight(0xffedcb, 0x6e775c, 1.55));
        this.add(new THREE.AmbientLight(0xffe6c5, .38));
        const sun = new THREE.DirectionalLight(0xffd0a2, 1.55); sun.position.set(-700, 420, 500); this.add(sun);
    }
    setDetailMask(mask) {
        const mesh = this.terrainMesh, p = mesh?.geometry.attributes.position, color = mesh?.geometry.attributes.color;
        if (!p || !color) return;
        for (let i = 0; i < p.count; i++) {
            const distance = mask ? mask.halfSize - Math.max(Math.abs(p.getX(i) - mask.x), Math.abs(-p.getY(i) - mask.z)) : -1;
            color.setW(i, mask ? 1 - smoothstep(0, mask.blend, distance) : 1);
        }
        color.needsUpdate = true;
    }
    dispose() { for (const object of this.objects) { this.scene.remove(object); object.geometry?.dispose(); object.material?.dispose(); } this.objects = []; }
}
