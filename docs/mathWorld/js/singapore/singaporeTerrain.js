/** Kent Ridge terrain from offline georeferenced elevation. +X east, -Z north. */
import * as THREE from 'three';
import { interpolateElevation } from '../geography/elevation.js';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { SINGAPORE_ELEVATION_GRID as grid } from './elevationData.js';

// Public historical NUS campus-map coordinates, not photo metadata.
export const SINGAPORE_CENTER = Object.freeze({ lat: 1.292851966, lon: 103.7796155 });
const LAT = 111000, LON = LAT * Math.cos(SINGAPORE_CENTER.lat * Math.PI / 180);
export const gpsToLocal = (lat, lon) => ({ x:(lon-SINGAPORE_CENTER.lon)*LON, z:-(lat-SINGAPORE_CENTER.lat)*LAT });
export const localToGps = (x, z) => ({ lat:SINGAPORE_CENTER.lat-z/LAT, lon:SINGAPORE_CENTER.lon+x/LON });
let samples;
export function getElevation(lat,lon) {
    if (!samples) {
        const bytes=atob(grid.data); samples=new Int16Array(grid.rows*grid.cols);
        for(let i=0;i<samples.length;i++){const v=bytes.charCodeAt(i*2)|(bytes.charCodeAt(i*2+1)<<8);samples[i]=v<32768?v:v-65536;}
    }
    return interpolateElevation(grid,samples,THREE.MathUtils.clamp(lat,grid.south,grid.north),THREE.MathUtils.clamp(lon,grid.west,grid.east));
}
export class SingaporeTerrain {
    constructor(scene){this.scene=scene;this.objects=[];this.size=9000;this.resolution=256;}
    add(o){this.objects.push(o);this.scene.add(o);}
    getElevationAtLocal(x,z){const p=localToGps(x,z);return getElevation(p.lat,p.lon);}
    getRenderedElevationAtLocal(x,z){return heightOnGrid(this.terrainMesh?.geometry.attributes.position,this.size,this.resolution,x,z)??this.getElevationAtLocal(x,z);}
    async generate(){
        const geo=new THREE.PlaneGeometry(this.size,this.size,this.resolution,this.resolution),p=geo.attributes.position, colors=new Float32Array(p.count*4),c=new THREE.Color();
        for(let i=0;i<p.count;i++){let h=this.getElevationAtLocal(p.getX(i),-p.getY(i));p.setZ(i,h);c.set(h>75?0x729369:0x89a975);colors.set([c.r,c.g,c.b,1],i*4);}
        geo.setAttribute('color',new THREE.BufferAttribute(colors,4));geo.computeVertexNormals();
        const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,alphaTest:.01,roughness:1}));
        mesh.name='Kent Ridge regional terrain';mesh.rotation.x=-Math.PI/2;mesh.userData.noCollision=true;mesh.receiveShadow=true;this.terrainMesh=mesh;this.add(mesh);
        this.add(new THREE.HemisphereLight(0xddeefd,0x738765,1.5));this.add(new THREE.AmbientLight(0xffffff,.4));
        const sun=new THREE.DirectionalLight(0xffefcf,1.5);sun.position.set(-300,500,250);this.add(sun);
    }
    setDetailMask(mask){const p=this.terrainMesh?.geometry.attributes.position,c=this.terrainMesh?.geometry.attributes.color;if(!p||!c)return;for(let i=0;i<p.count;i++){const d=mask?mask.halfSize-Math.max(Math.abs(p.getX(i)-mask.x),Math.abs(-p.getY(i)-mask.z)):0;c.setW(i,mask?1-smoothstep(0,mask.blend,d):1);}c.needsUpdate=true;}
    dispose(){for(const o of this.objects){this.scene.remove(o);o.geometry?.dispose();o.material?.dispose();}this.objects=[];}
}
