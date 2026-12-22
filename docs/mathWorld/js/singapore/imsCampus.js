/** An interpretation of the pre-2025 IMS campus at Prince George's Park. */
import * as THREE from 'three';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';
import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';
import { createSign } from '../../devTools/signStudio/signs.js';

export const SINGAPORE_SPAWN = Object.freeze({ x:0, z:31, yaw:0 });
export class IMSCampus {
    constructor(group,terrainHeightFn=null,regionalTerrain=null){this.group=group;this.terrainHeightFn=terrainHeightFn;this.regionalTerrain=regionalTerrain;this.worldSize=1000;this.resolution=250;this.trees=createTreeNursery();this.buildings=createBuildingStudio();this.interactables=[];}
    rawHeight(x,z){
        let measured=this.terrainHeightFn?.(x,z)??0;
        // A gently graded courtyard and foundations reconnect to the sampled hill.
        const grade=this.terrainHeightFn?.(0,0)??0, d=Math.hypot(x,z);
        measured=THREE.MathUtils.lerp(grade,measured,smoothstep(62,115,d));
        const edge=this.worldSize/2-Math.max(Math.abs(x),Math.abs(z));
        if(this.regionalTerrain?.getRenderedElevationAtLocal && edge<85){
            const regional=this.regionalTerrain.getRenderedElevationAtLocal(this.group.position.x+x,this.group.position.z+z)-this.group.position.y;
            measured=THREE.MathUtils.lerp(regional,measured,smoothstep(0,85,edge));
        }
        return measured;
    }
    getTerrainHeight(x,z){return heightOnGrid(this.ground?.geometry.attributes.position,this.worldSize,this.resolution,x,z)??(this.terrainHeightFn?.(x,z)??0);}
    getInteractables(){return this.interactables;}
    async generate(){
        const geo=new THREE.PlaneGeometry(this.worldSize,this.worldSize,this.resolution,this.resolution),p=geo.attributes.position,c=new THREE.Color(),colors=new Float32Array(p.count*3);
        for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i);p.setZ(i,this.rawHeight(x,z));c.set(Math.hypot(x,z)<75?0x9da984:0x7e9f70);colors.set([c.r,c.g,c.b],i*3);}
        geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.computeVertexNormals();
        this.ground=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));this.ground.name='IMS campus ground';this.ground.rotation.x=-Math.PI/2;this.ground.receiveShadow=true;this.ground.userData.noCollision=true;this.group.add(this.ground);
        this.makePaths();this.makeBuildings();this.makeForest();this.makeFurnishings();
    }
    path(points,width,name){
        const vertices=[],indices=[];
        for(let i=0;i<points.length-1;i++){const [ax,az]=points[i],[bx,bz]=points[i+1],len=Math.hypot(bx-ax,bz-az),steps=Math.ceil(len/2),base=vertices.length/3,nx=-(bz-az)/len*width/2,nz=(bx-ax)/len*width/2;
            for(let j=0;j<=steps;j++){const t=j/steps,x=THREE.MathUtils.lerp(ax,bx,t),z=THREE.MathUtils.lerp(az,bz,t);for(const s of [-1,1]){const xx=x+s*nx,zz=z+s*nz;vertices.push(xx,this.getTerrainHeight(xx,zz)+.07,zz);}if(j<steps){const n=base+j*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}}}
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xc1bcb0,roughness:1,side:THREE.DoubleSide}));m.name=name;m.userData.noCollision=true;this.group.add(m);
    }
    makePaths(){this.path([[0,180],[0,31],[0,12],[0,3]],3.4,'Campus arrival path');this.path([[-35,4],[-14,4],[0,4],[14,4],[35,4]],3,'Institute entrance path');this.path([[0,28],[22,28],[55,55],[100,80]],3,'Path to Prince George’s Park');}
    box(parent,w,h,d,x,y,z,mat,noCollision=true){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);o.userData.noCollision=noCollision;parent.add(o);return o;}
    makeBuildings(){
        const grade=this.getTerrainHeight(0,0),cream=new THREE.MeshStandardMaterial({color:0xe9e5d9,roughness:.92}),roof=new THREE.MeshStandardMaterial({color:0x8e5945,roughness:.95}),glass=new THREE.MeshStandardMaterial({color:0x547b79,roughness:.45});
        // Two close, light gabled structures and deep sheltered verandas echo
        // the public period photograph. Their footprints are interpretive.
        for(const [x,name,seed] of [[-12,'IMS House 3','house3'],[12,'IMS Auditorium','house4']]){
            const house=this.buildings.createBuilding({style:'coastalStucco',width:21,depth:17,height:8.3,floors:2,color:0xeae6da,seed});house.name=name;house.position.set(x,grade,-14);house.children.at(-1).material=roof;
            house.userData={...house.userData,name,type:'landmark',isInteractable:true,interactionType:'Explore',description:name==='IMS Auditorium'?'The former auditorium at the Institute for Mathematical Sciences, National University of Singapore.':'A historic bungalow at the former Institute for Mathematical Sciences.'};this.interactables.push(house);this.group.add(house);
            this.box(house,22,.3,4.8,0,4.35,10.4,roof);for(const xx of [-10,-5,5,10])this.box(house,.3,4.2,.3,xx,2.1,12.4,cream);
            this.box(house,17,1.55,.1,0,6.3,8.58,glass);for(const xx of [-6,-3,0,3,6])this.box(house,.1,1.6,.12,xx,6.3,8.65,cream);
            if(name==='IMS Auditorium'){const sign=createSign({title:'IMS AUDITORIUM',preset:'civic',mount:'wall',width:7.5,height:.9});sign.position.set(0,4.95,8.66);house.add(sign);}
        }
        // A separate, visible interaction target stands in front of the
        // auditorium entrance; it is not part of the building's collision.
        const entry=new THREE.Group();entry.name='IMS Auditorium entrance';entry.position.set(12,grade,1.7);
        entry.userData={name:'IMS Auditorium',description:'Enter the institute auditorium.',type:'interiorEntrance',isInteractable:true,interactionType:'Enter',interiorId:'imsAuditorium',noCollision:true};
        const border=new THREE.MeshStandardMaterial({color:0x375461,emissive:0x17333b,emissiveIntensity:.25}),door=new THREE.MeshStandardMaterial({color:0x365655});
        this.box(entry,2.6,3.3,.18,0,1.65,0,border);this.box(entry,2.2,2.9,.2,0,1.55,.12,door);
        const entrySign=createSign({title:'ENTER AUDITORIUM',preset:'civic',mount:'wall',width:3.2,height:.55});entrySign.position.set(0,3.65,.16);entry.add(entrySign);
        this.group.add(entry);this.interactables.push(entry);
    }
    makeForest(){
        const plants=[];for(let i=0;i<210;i++){const x=-450+(i*173%900),z=-440+(i*127%880);if(Math.hypot(x,z)<65||Math.abs(x)<10&&z>0&&z<185||Math.abs(z-7)<11&&Math.abs(x)<65)continue;
            const species=['tembusu','rainTree','coconutPalm'][i%3];plants.push({x,z,y:this.getTerrainHeight(x,z),species,seed:`ims-tree-${i}`,height:species==='coconutPalm'?10+i%4:14+i%10});}
        // Lush framing trees, set back from the arriving pedestrian path.
        for(const [i,x,z,species,height] of [[0,-17,24,'rainTree',17],[1,19,26,'tembusu',18],[2,-34,5,'coconutPalm',11],[3,34,4,'coconutPalm',12],[4,-30,18,'tembusu',15],[5,31,19,'rainTree',16]])plants.push({x,z,y:this.getTerrainHeight(x,z),species,seed:`ims-frame-${i}`,height});
        this.group.add(this.trees.createForest(plants,{cellSize:100}));
    }
    makeFurnishings(){
        const sign=createSign({title:'INSTITUTE FOR MATHEMATICAL SCIENCES',subtitle:'3 & 4 Prince George’s Park',preset:'civic',width:5.8,height:1.25,postHeight:1.4});sign.position.set(-7,this.getTerrainHeight(-7,19),19);this.group.add(sign);
        const benchMat=new THREE.MeshStandardMaterial({color:0x786b58,roughness:1});for(const [x,z] of [[-8,9],[23,9],[28,20]]){const b=new THREE.Group();b.name='Campus bench';b.position.set(x,this.getTerrainHeight(x,z),z);this.box(b,3,.14,.65,0,.5,0,benchMat);for(const xx of [-1.2,1.2])this.box(b,.16,.5,.5,xx,.25,0,benchMat);this.group.add(b);}
    }
    dispose(){this.trees.dispose();this.buildings.dispose();}
}
