/** Public-data terrain around Santa Monica; +X east, -Z north. */
import * as THREE from 'three';
import { interpolateElevation } from '../geography/elevation.js';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { SANTA_MONICA_ELEVATION_GRID as grid } from './elevationData.js';

// Landmark sign on Ocean Avenue, publicly mapped by the City of Santa Monica.
export const SANTA_MONICA_CENTER = Object.freeze({ lat: 34.009924, lon: -118.496405 });
const LAT = 111000, LON = LAT * Math.cos(SANTA_MONICA_CENTER.lat * Math.PI / 180);
export const gpsToLocal = (lat, lon) => ({ x: (lon - SANTA_MONICA_CENTER.lon) * LON, z: -(lat - SANTA_MONICA_CENTER.lat) * LAT });
export const localToGps = (x, z) => ({ lat: SANTA_MONICA_CENTER.lat - z / LAT, lon: SANTA_MONICA_CENTER.lon + x / LON });
let samples;
export function getElevation(lat, lon) {
    if (!samples) {
        const bytes = atob(grid.data); samples = new Int16Array(grid.rows * grid.cols);
        for (let i = 0; i < samples.length; i++) { const v = bytes.charCodeAt(i * 2) | bytes.charCodeAt(i * 2 + 1) << 8; samples[i] = v < 32768 ? v : v - 65536; }
    }
    return interpolateElevation(grid, samples, THREE.MathUtils.clamp(lat, grid.south, grid.north), THREE.MathUtils.clamp(lon, grid.west, grid.east));
}
// A generalized straight shoreline through two publicly documented UCLA
// water-sampling locations. The actual coast curves and changes seasonally.
export const coastX = z => 1.01858 * z - 153.534;
export const coastDistance = (x, z) => (x - coastX(z)) / Math.hypot(1, 1.01858);
export class SantaMonicaTerrain {
    constructor(scene) { this.scene = scene; this.objects = []; this.size = 10000; this.resolution = 256; }
    add(o) { this.objects.push(o); this.scene.add(o); }
    getElevationAtLocal(x, z) {
        const d = coastDistance(x, z), gps = localToGps(x, z), measured = getElevation(gps.lat, gps.lon);
        if (d < -12) return -2;
        if (d < 20) return THREE.MathUtils.lerp(-2, .45, smoothstep(-12, 20, d));
        // Gently raised sand becomes a bluff and reconnects to the DEM inland.
        const beach = 0.45 + Math.min(d - 20, 120) * .012;
        return THREE.MathUtils.lerp(beach, measured, smoothstep(140, 260, d));
    }
    getRenderedElevationAtLocal(x, z) { return heightOnGrid(this.terrainMesh?.geometry.getAttribute('position'), this.size, this.resolution, x, z) ?? this.getElevationAtLocal(x, z); }
    async generate() {
        const geo = new THREE.PlaneGeometry(this.size, this.size, this.resolution, this.resolution), p = geo.attributes.position;
        const colors = new Float32Array(p.count * 4), c = new THREE.Color();
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = -p.getY(i), h = this.getElevationAtLocal(x, z), d = coastDistance(x, z);
            p.setZ(i, h); c.set(d < 200 ? 0xdac7a1 : h > 45 ? 0x81966f : 0xa4ad84); colors.set([c.r,c.g,c.b,1],i*4); }
        geo.setAttribute('color',new THREE.BufferAttribute(colors,4)); geo.computeVertexNormals();
        this.terrainMesh = new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,alphaTest:.01,roughness:1}));
        this.terrainMesh.name = 'Santa Monica regional terrain'; this.terrainMesh.rotation.x=-Math.PI/2; this.terrainMesh.userData.noCollision=true; this.terrainMesh.receiveShadow=true; this.add(this.terrainMesh);
        const shape = new THREE.Shape(); shape.moveTo(-5000,5000); shape.lineTo(coastX(-5000),5000);
        for (let z=-4900;z<=5000;z+=100) shape.lineTo(coastX(z),-z); shape.lineTo(-5000,-5000); shape.closePath();
        const sea = new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshStandardMaterial({color:0x5e9baa,roughness:.45,metalness:.08,side:THREE.DoubleSide}));
        sea.name='Pacific Ocean'; sea.rotation.x=-Math.PI/2; sea.userData.noCollision=true; this.add(sea);
        this.add(new THREE.HemisphereLight(0xd9efff,0x9d927a,1.6)); this.add(new THREE.AmbientLight(0xffffff,.32));
        const sun=new THREE.DirectionalLight(0xffefcf,1.55); sun.position.set(-300,500,200); this.add(sun);
    }
    setDetailMask(mask) { const p=this.terrainMesh.geometry.attributes.position,c=this.terrainMesh.geometry.attributes.color;
        for(let i=0;i<p.count;i++){ const x=p.getX(i),z=-p.getY(i),d=mask?mask.halfSize-Math.max(Math.abs(x-mask.x),Math.abs(z-mask.z)):0; c.setW(i,mask?1-smoothstep(0,mask.blend,d):1); } c.needsUpdate=true; }
    dispose() { for(const o of this.objects){this.scene.remove(o);o.geometry?.dispose();o.material?.dispose();} this.objects=[]; }
}
