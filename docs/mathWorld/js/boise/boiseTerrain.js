/** Public DEM-based Boise terrain, with a simplified local Boise River. */
import * as THREE from 'three';
import { interpolateElevation } from '../geography/elevation.js';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { BOISE_ELEVATION_GRID as grid } from './elevationData.js';

// Public OSM centroid of the Interactive Learning Center.
export const BOISE_CENTER = Object.freeze({lat:43.60488,lon:-116.20634});
const LAT=111000, LON=LAT*Math.cos(BOISE_CENTER.lat*Math.PI/180);
export const gpsToLocal=(lat,lon)=>({x:(lon-BOISE_CENTER.lon)*LON,z:-(lat-BOISE_CENTER.lat)*LAT});
export const localToGps=(x,z)=>({lat:BOISE_CENTER.lat-z/LAT,lon:BOISE_CENTER.lon+x/LON});
let samples;
export function getElevation(lat,lon){
    if(!samples){const b=atob(grid.data);samples=new Int16Array(grid.rows*grid.cols);for(let i=0;i<samples.length;i++){const v=b.charCodeAt(i*2)|(b.charCodeAt(i*2+1)<<8);samples[i]=v<32768?v:v-65536;}}
    return interpolateElevation(grid,samples,THREE.MathUtils.clamp(lat,grid.south,grid.north),THREE.MathUtils.clamp(lon,grid.west,grid.east));
}
// Generalized channel along the Boise River north of campus, not surveyed banks.
export const riverZ=x=>-260+.13*x;
export const RIVER_LEVEL=819;
export class BoiseTerrain {
    constructor(scene){this.scene=scene;this.objects=[];this.size=12000;this.resolution=256;}
    add(o){this.scene.add(o);this.objects.push(o);}
    getElevationAtLocal(x,z){const p=localToGps(x,z),h=getElevation(p.lat,p.lon),d=Math.abs(z-riverZ(x));return THREE.MathUtils.lerp(RIVER_LEVEL-1.5,h,smoothstep(25,58,d));}
    getRenderedElevationAtLocal(x,z){return heightOnGrid(this.terrainMesh?.geometry.getAttribute('position'),this.size,this.resolution,x,z)??this.getElevationAtLocal(x,z);}
    async generate(){
        const geo=new THREE.PlaneGeometry(this.size,this.size,this.resolution,this.resolution),p=geo.attributes.position,colors=new Float32Array(p.count*4),c=new THREE.Color();
        for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i),h=this.getElevationAtLocal(x,z);p.setZ(i,h);c.set(h>950?0x9e9d76:0x95a37a);colors.set([c.r,c.g,c.b,1],i*4);}
        geo.setAttribute('color',new THREE.BufferAttribute(colors,4));geo.computeVertexNormals();
        this.terrainMesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,alphaTest:.01,roughness:1}));
        this.terrainMesh.name='Boise regional terrain';this.terrainMesh.rotation.x=-Math.PI/2;this.terrainMesh.userData.noCollision=true;this.terrainMesh.receiveShadow=true;this.add(this.terrainMesh);
        const shape=new THREE.Shape();shape.moveTo(-6000,-riverZ(-6000)-25);for(let x=-6000;x<=6000;x+=100)shape.lineTo(x,-riverZ(x)-25);for(let x=6000;x>=-6000;x-=100)shape.lineTo(x,-riverZ(x)+25);shape.closePath();
        const water=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshStandardMaterial({color:0x729b9c,roughness:.48,side:THREE.DoubleSide}));water.name='Boise River';water.rotation.x=-Math.PI/2;water.position.y=RIVER_LEVEL;water.userData.noCollision=true;this.add(water);
        this.add(new THREE.HemisphereLight(0xd9e9ff,0x807c65,1.55));this.add(new THREE.AmbientLight(0xffffff,.35));const sun=new THREE.DirectionalLight(0xffefd8,1.5);sun.position.set(-300,500,200);this.add(sun);
    }
    setDetailMask(mask){const p=this.terrainMesh.geometry.attributes.position,col=this.terrainMesh.geometry.attributes.color;for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i),d=mask?mask.halfSize-Math.max(Math.abs(x-mask.x),Math.abs(z-mask.z)):0;col.setW(i,mask?1-smoothstep(0,mask.blend,d):1);}col.needsUpdate=true;}
    dispose(){for(const o of this.objects){this.scene.remove(o);o.geometry?.dispose();o.material?.dispose();}this.objects=[];}
}
