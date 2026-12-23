/** A walk through the public coastal preserve, with mapped headland trails. */
import * as THREE from 'three';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';
import { createSign } from '../../devTools/signStudio/signs.js';
import { gpsToLocal, coastInfo } from './malibuTerrain.js';
import { COAST_GPS, TRAILS_GPS } from './coastAndTrails.js';

// Shared junction of mapped public footways, facing toward the headland.
export const MALIBU_SPAWN = Object.freeze({x:-229.4811,z:-38.7390,yaw:-2.67});
const trails=Object.values(TRAILS_GPS).map(line=>line.map(([lat,lon])=>gpsToLocal(lat,lon)));
function distanceToTrail(x,z) {
    let best=Infinity;
    for(const line of trails)for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z,t=THREE.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);best=Math.min(best,Math.hypot(x-a.x-t*dx,z-a.z-t*dz));}
    return best;
}
export class PointDume {
    constructor(group,terrainHeightFn=null,regionalTerrain=null){this.group=group;this.terrainHeightFn=terrainHeightFn;this.regionalTerrain=regionalTerrain;this.worldSize=1200;this.resolution=200;this.trees=createTreeNursery();}
    rawHeight(x,z){let h=this.terrainHeightFn?.(x,z)??0;const edge=this.worldSize/2-Math.max(Math.abs(x),Math.abs(z));if(this.regionalTerrain?.getRenderedElevationAtLocal&&edge<100){const regional=this.regionalTerrain.getRenderedElevationAtLocal(this.group.position.x+x,this.group.position.z+z)-this.group.position.y;h=THREE.MathUtils.lerp(regional,h,smoothstep(0,100,edge));}return h;}
    getTerrainHeight(x,z){return heightOnGrid(this.ground?.geometry.attributes.position,this.worldSize,this.resolution,x,z)??(this.terrainHeightFn?.(x,z)??0);}
    async generate(){
        const geo=new THREE.PlaneGeometry(this.worldSize,this.worldSize,this.resolution,this.resolution),p=geo.attributes.position,colors=new Float32Array(p.count*3),color=new THREE.Color();
        for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i),c=coastInfo(x,z),h=this.rawHeight(x,z);p.setZ(i,h);color.set(!c.inside||c.distance<27?0xdac69f:c.distance<55?0xbbbe8b:0x9eac7c);colors.set([color.r,color.g,color.b],i*3)}
        geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.computeVertexNormals();this.ground=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));this.ground.name='Point Dume ground';this.ground.rotation.x=-Math.PI/2;this.ground.userData.noCollision=true;this.ground.receiveShadow=true;this.group.add(this.ground);
        this.createTrails();this.createCoastalPlants();this.createArrivalFlowers();this.createRocks();this.createLookout();this.createSunset();
    }
    createTrails(){
        for(let k=0;k<trails.length;k++){const line=trails[k],verts=[],indices=[];
            for(let i=0;i<line.length-1;i++){const a=line[i],b=line[i+1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(!len)continue;const steps=Math.max(1,Math.ceil(len/2)),nx=-dz/len*1.8,nz=dx/len*1.8,base=verts.length/3;
                for(let j=0;j<=steps;j++){const t=j/steps,x=THREE.MathUtils.lerp(a.x,b.x,t),z=THREE.MathUtils.lerp(a.z,b.z,t);for(const s of [-1,1]){const px=x+s*nx,pz=z+s*nz;verts.push(px,this.getTerrainHeight(px,pz)+.09,pz);}if(j<steps){const n=base+j*2;indices.push(n,n+1,n+2,n+1,n+3,n+2)}}}
            const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xd5c5a4,roughness:1,side:THREE.DoubleSide}));m.name=k===3?'Coreopsis Trail':k===5?'Poppy Trail':'Point Dume footpath';m.userData.noCollision=true;this.group.add(m);}
    }
    createCoastalPlants(){
        const count=420,branches=new THREE.InstancedMesh(new THREE.SphereGeometry(1,7,5),new THREE.MeshStandardMaterial({color:0x738d5d,roughness:1}),count);
        const blossoms=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),new THREE.MeshStandardMaterial({color:0xdaa950,roughness:1}),count);
        const dummy=new THREE.Object3D();let n=0;
        for(let i=0;i<1200&&n<count;i++){const x=((i*173)%1000)-500,z=((i*337)%1000)-500,c=coastInfo(x,z);if(!c.inside||c.distance<20||distanceToTrail(x,z)<8||Math.hypot(x-MALIBU_SPAWN.x,z-MALIBU_SPAWN.z)<20)continue;
            const y=this.getTerrainHeight(x,z),size=1+(i%6)*.27;dummy.position.set(x,y+size*.35,z);dummy.scale.set(size*1.35,size*.6,size);dummy.rotation.y=i;dummy.updateMatrix();branches.setMatrixAt(n,dummy.matrix);
            dummy.position.set(x,y+size*.95,z);dummy.scale.set(size*.32,size*.22,size*.32);dummy.updateMatrix();blossoms.setMatrixAt(n,dummy.matrix);n++;}
        branches.count=blossoms.count=n;branches.name='Coastal sage and coreopsis';branches.userData.noCollision=true;blossoms.userData.noCollision=true;branches.instanceMatrix.needsUpdate=blossoms.instanceMatrix.needsUpdate=true;this.group.add(branches,blossoms);
        const trees=[];for(let i=0;i<36;i++){const x=-450+(i*181)%900,z=-500+(i*79)%400,c=coastInfo(x,z);if(!c.inside||c.distance<140||distanceToTrail(x,z)<20)continue;trees.push({x,z,y:this.getTerrainHeight(x,z),species:'coastLiveOak',seed:`dume-${i}`,height:5+i%4})}this.group.add(this.trees.createForest(trees,{cellSize:100}));
    }
    createArrivalFlowers(){
        // Low native coastal scrub and coreopsis frame the overlook path.
        const foliage=new THREE.MeshStandardMaterial({color:0x718657,roughness:1}),flowers=new THREE.MeshStandardMaterial({color:0xe6b74e,roughness:1});
        for(const [x,z] of [[-240,-28],[-215,-32],[-236,-16],[-209,-21],[-228,-2],[-198,-10],[-219,8],[-193,3]]){
            const c=coastInfo(x,z);if(!c.inside||distanceToTrail(x,z)<4)continue;
            const y=this.getTerrainHeight(x,z),bush=new THREE.Mesh(new THREE.IcosahedronGeometry(1.7,1),foliage);bush.position.set(x,y+.7,z);bush.scale.set(1.2,.55,.9);bush.userData.noCollision=true;this.group.add(bush);
            for(let n=0;n<4;n++){const flower=new THREE.Mesh(new THREE.IcosahedronGeometry(.32,0),flowers);flower.position.set(x+Math.cos(n*1.57)*.8,y+1.65+(n%2)*.18,z+Math.sin(n*1.57)*.65);flower.userData.noCollision=true;this.group.add(flower);}
        }
    }
    createRocks(){
        const material=new THREE.MeshStandardMaterial({color:0x6c716d,roughness:1}),foam=new THREE.MeshStandardMaterial({color:0xe4e5d9,roughness:1,transparent:true,opacity:.7,side:THREE.DoubleSide});
        // Small rounded coastal rocks and surf details near the public shore.
        const coast=COAST_GPS.map(([lat,lon])=>gpsToLocal(lat,lon));
        for(let i=15;i<Math.min(coast.length-12,75);i+=3){const p=coast[i],dx=p.x-MALIBU_SPAWN.x,dz=p.z-MALIBU_SPAWN.z;if(Math.hypot(dx,dz)>520)continue;const rock=new THREE.Mesh(new THREE.IcosahedronGeometry(1,1),material);rock.position.set(p.x,this.getTerrainHeight(p.x,p.z)+.2,p.z);rock.scale.set(4+i%4,3.6+i%4,3+i%5);rock.rotation.y=i;rock.name='Coastal rock';rock.userData.noCollision=true;this.group.add(rock);
            const surf=new THREE.Mesh(new THREE.RingGeometry(4,4.5,18),foam);surf.rotation.x=-Math.PI/2;surf.position.set(p.x,.06,p.z);surf.userData.noCollision=true;this.group.add(surf);}
    }
    createLookout(){
        const x=-31,z=92,y=this.getTerrainHeight(x,z),sign=createSign({title:'POINT DUME',subtitle:'Coastal overlook',preset:'park',width:3.6,height:.8,postHeight:1.4});sign.position.set(x,y,z);sign.rotation.y=Math.PI;sign.userData={...sign.userData,name:'Point Dume overlook',type:'landmark',isInteractable:true,interactionType:'Explore',description:'A coastal headland with trails, bluffs and views across the Pacific.'};this.group.add(sign);
    }
    createSunset(){
        const disk=new THREE.Mesh(new THREE.CircleGeometry(155,24),new THREE.MeshBasicMaterial({color:0xffd79f,transparent:true,opacity:.8,depthWrite:false,fog:false,side:THREE.DoubleSide}));disk.name='Pacific sunset';disk.position.set(-2900,450,4000);disk.rotation.y=-.63;disk.userData.noCollision=true;this.group.add(disk);
    }
    dispose(){this.trees.dispose();}
}
