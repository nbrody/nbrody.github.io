/** Offline coastal terrain for Point Dume; +X is east and -Z north, in metres. */
import * as THREE from 'three';
import { interpolateElevation } from '../geography/elevation.js';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { MALIBU_ELEVATION_GRID as grid } from './malibuElevationData.js';
import { COAST_GPS } from './coastAndTrails.js';

// USGS GNIS Natural Preserve center; see refs/README.md.
export const MALIBU_CENTER = Object.freeze({ lat: 34.0023179, lon: -118.8062573 });
const LAT_M = 111000, LON_M = LAT_M * Math.cos(MALIBU_CENTER.lat * Math.PI / 180);
export const gpsToLocal = (lat, lon) => ({ x: (lon - MALIBU_CENTER.lon) * LON_M, z: -(lat - MALIBU_CENTER.lat) * LAT_M });
export const localToGps = (x, z) => ({ lat: MALIBU_CENTER.lat - z / LAT_M, lon: MALIBU_CENTER.lon + x / LON_M });
let samples;
export function getElevation(lat, lon) {
    if (!samples) {
        const bytes = atob(grid.data); samples = new Int16Array(grid.rows * grid.cols);
        for (let i = 0; i < samples.length; i++) { const n = bytes.charCodeAt(2*i) | bytes.charCodeAt(2*i+1) << 8; samples[i] = n < 32768 ? n : n - 65536; }
    }
    return interpolateElevation(grid, samples, THREE.MathUtils.clamp(lat, grid.south, grid.north), THREE.MathUtils.clamp(lon, grid.west, grid.east));
}
const shore = COAST_GPS.map(([lat,lon]) => gpsToLocal(lat,lon));
// Extend the ends of the mapped shore toward the far regional boundary.
const polygon = [{x:-5000,z:-5000}, ...shore, {x:5000,z:-5000}];
export function coastInfo(x,z) {
    let inside = false, nearest2 = Infinity;
    for (let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
        const a=polygon[j], b=polygon[i], dx=b.x-a.x, dz=b.z-a.z;
        if ((a.z>z)!==(b.z>z) && x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x) inside=!inside;
        // Exclude synthetic far-boundary segments from coastal distance.
        if (j===0 || i===0 || i===polygon.length-1) continue;
        const t=THREE.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz || 1),0,1);
        nearest2=Math.min(nearest2,(x-a.x-t*dx)**2+(z-a.z-t*dz)**2);
    }
    return { inside, distance: Math.sqrt(nearest2) };
}
export class MalibuTerrain {
    constructor(scene) { this.scene=scene;this.objects=[];this.size=10000;this.resolution=200; }
    add(o) { this.scene.add(o);this.objects.push(o); }
    getElevationAtLocal(x,z) {
        const c=coastInfo(x,z); if (!c.inside) return -2;
        const p=localToGps(x,z), measured=getElevation(p.lat,p.lon);
        return THREE.MathUtils.lerp(.25, Math.max(.4,measured), smoothstep(0,45,c.distance));
    }
    getRenderedElevationAtLocal(x,z) { return heightOnGrid(this.terrainMesh?.geometry.attributes.position,this.size,this.resolution,x,z) ?? this.getElevationAtLocal(x,z); }
    async generate() {
        const geo=new THREE.PlaneGeometry(this.size,this.size,this.resolution,this.resolution), p=geo.attributes.position, colors=new Float32Array(p.count*4), color=new THREE.Color();
        for(let i=0;i<p.count;i++) { const x=p.getX(i),z=-p.getY(i),c=coastInfo(x,z),h=this.getElevationAtLocal(x,z);p.setZ(i,h);color.set(c.distance<45?0xd4c19b:h>80?0x85936e:0x9ca576);colors.set([color.r,color.g,color.b,1],i*4); }
        geo.setAttribute('color',new THREE.BufferAttribute(colors,4));geo.computeVertexNormals();
        this.terrainMesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,alphaTest:.01,roughness:1}));
        this.terrainMesh.name='Point Dume regional terrain';this.terrainMesh.rotation.x=-Math.PI/2;this.terrainMesh.userData.noCollision=true;this.terrainMesh.receiveShadow=true;this.add(this.terrainMesh);
        const water=new THREE.Mesh(new THREE.PlaneGeometry(this.size,this.size),new THREE.MeshStandardMaterial({color:0x5e929f,roughness:.48,metalness:.06,side:THREE.DoubleSide}));
        water.name='Pacific Ocean';water.rotation.x=-Math.PI/2;water.userData.noCollision=true;this.add(water);
        this.add(new THREE.HemisphereLight(0xffe8c8,0x7b795f,1.5));this.add(new THREE.AmbientLight(0xffe8d4,.38));const sun=new THREE.DirectionalLight(0xffd6a8,1.5);sun.position.set(-700,450,700);this.add(sun);
    }
    setDetailMask(mask) { const p=this.terrainMesh.geometry.attributes.position,c=this.terrainMesh.geometry.attributes.color;for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i),d=mask?mask.halfSize-Math.max(Math.abs(x-mask.x),Math.abs(z-mask.z)):0;c.setW(i,mask?1-smoothstep(0,mask.blend,d):1)}c.needsUpdate=true; }
    dispose() { for(const o of this.objects){this.scene.remove(o);o.geometry?.dispose();o.material?.dispose()}this.objects=[]; }
}
