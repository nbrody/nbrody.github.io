/** Sampled Russian River terrain near Guerneville; +X east, -Z north. */
import * as THREE from 'three';
import { interpolateElevation } from '../geography/elevation.js';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { WINDSOR_ELEVATION_GRID as grid } from './elevationData.js';

// Public Guerneville River Park coordinate (see refs).
export const WINDSOR_CENTER = Object.freeze({ lat: 38.50000, lon: -122.99417 });
const LAT_METERS = 111000, LON_METERS = LAT_METERS * Math.cos(WINDSOR_CENTER.lat * Math.PI / 180);
export const gpsToLocal = (lat, lon) => ({ x: (lon - WINDSOR_CENTER.lon) * LON_METERS, z: -(lat - WINDSOR_CENTER.lat) * LAT_METERS });
export const localToGps = (x, z) => ({ lat: WINDSOR_CENTER.lat - z / LAT_METERS, lon: WINDSOR_CENTER.lon + x / LON_METERS });
let samples;
export function getElevation(lat, lon) {
    if (!samples) {
        const bytes = atob(grid.data); samples = new Int16Array(grid.rows * grid.cols);
        for (let i = 0; i < samples.length; i++) {
            const v = bytes.charCodeAt(2 * i) | bytes.charCodeAt(2 * i + 1) << 8;
            samples[i] = v < 32768 ? v : v - 65536;
        }
    }
    return interpolateElevation(grid, samples, THREE.MathUtils.clamp(lat, grid.south, grid.north), THREE.MathUtils.clamp(lon, grid.west, grid.east));
}
// A local, generalized channel from the county park map: water levels vary by
// season. Beyond this short reach the terrain returns to the sampled DEM.
export const RIVER_LEVEL = 9;
export const riverCenterZ = x => -110 - .22 * x;
export class WindsorTerrain {
    constructor(scene) { this.scene = scene; this.objects = []; this.resolution = 256; this.size = 12000; }
    add(object) { this.scene.add(object); this.objects.push(object); }
    getElevationAtLocal(x, z) {
        const p = localToGps(x, z), sampled = getElevation(p.lat, p.lon);
        const nearRiver = 1 - smoothstep(42, 85, Math.abs(z - riverCenterZ(x)));
        const nearReach = 1 - smoothstep(800, 1100, Math.abs(x));
        return THREE.MathUtils.lerp(sampled, RIVER_LEVEL - 1.2, nearRiver * nearReach);
    }
    getRenderedElevationAtLocal(x, z) {
        return heightOnGrid(this.terrainMesh?.geometry.getAttribute('position'), this.size, this.resolution, x, z)
            ?? this.getElevationAtLocal(x, z);
    }
    async generate() {
        const geo = new THREE.PlaneGeometry(this.size, this.size, this.resolution, this.resolution);
        const p = geo.attributes.position, colors = new Float32Array(p.count * 4), color = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
            const h = this.getElevationAtLocal(p.getX(i), -p.getY(i)); p.setZ(i, h);
            color.set(h > 200 ? 0x829b6b : h > 100 ? 0xa4ac73 : 0xb3b57c);
            colors.set([color.r, color.g, color.b, 1], i * 4);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 4)); geo.computeVertexNormals();
        const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, alphaTest: .01, roughness: 1 }));
        ground.name = 'Windsor regional terrain'; ground.rotation.x = -Math.PI / 2; ground.userData.noCollision = true; ground.receiveShadow = true;
        this.terrainMesh = ground; this.add(ground);
        const shape = new THREE.Shape();
        for (let x = -900; x <= 900; x += 40) {
            const z = riverCenterZ(x) - 42;
            if (x === -900) shape.moveTo(x, -z); else shape.lineTo(x, -z);
        }
        for (let x = 900; x >= -900; x -= 40) shape.lineTo(x, -(riverCenterZ(x) + 42));
        shape.closePath();
        const water = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: 0x6b9990, roughness: .4, metalness: .04, side: THREE.DoubleSide }));
        water.name = 'Russian River'; water.rotation.x = -Math.PI / 2; water.position.y = RIVER_LEVEL; water.userData.noCollision = true; this.add(water);
        this.add(new THREE.HemisphereLight(0xe7eeeb, 0x928360, 1.5));
        this.add(new THREE.AmbientLight(0xfff3dd, .4));
        const sun = new THREE.DirectionalLight(0xffe8c7, 1.5); sun.position.set(-400, 600, 300); this.add(sun);
    }
    setDetailMask(mask) {
        const p = this.terrainMesh?.geometry.attributes.position, color = this.terrainMesh?.geometry.attributes.color;
        if (!p || !color) return;
        for (let i = 0; i < p.count; i++) {
            const d = mask ? mask.halfSize - Math.max(Math.abs(p.getX(i) - mask.x), Math.abs(-p.getY(i) - mask.z)) : 0;
            color.setW(i, mask ? 1 - smoothstep(0, mask.blend, d) : 1);
        }
        color.needsUpdate = true;
    }
    dispose() { for (const object of this.objects) { this.scene.remove(object); object.geometry?.dispose(); object.material?.dispose(); } this.objects = []; }
}
