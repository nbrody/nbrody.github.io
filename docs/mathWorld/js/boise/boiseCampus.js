/** Interpretive campus walk around Boise State's Interactive Learning Center. */
import * as THREE from 'three';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';
import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';
import { createSign } from '../../devTools/signStudio/signs.js';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { gpsToLocal } from './boiseTerrain.js';

const sites=[
    {id:'ilc',name:'Interactive Learning Center',lat:43.60488,lon:-116.20634,w:54,d:38,h:17,floors:4,style:'modernGlass',color:0xb6b5a8},
    {id:'math',name:'Mathematics Building',lat:43.60445,lon:-116.20567,w:39,d:33,h:11,floors:3,style:'campusConcrete',color:0xb8a48b},
    {id:'admin',name:'Administration Building',lat:43.60371,lon:-116.20476,w:50,d:24,h:13,floors:3,style:'civicStone',color:0xaa6b57},
    {id:'library',name:'Albertsons Library',lat:43.60424,lon:-116.20334,w:55,d:45,h:20,floors:4,style:'campusConcrete',color:0xaa7966},
    {id:'classrooms',name:'Multipurpose Classroom Building',lat:43.60511,lon:-116.20701,w:40,d:27,h:11,floors:3,style:'campusConcrete',color:0xa99f92}
].map(s=>Object.freeze({...s,...gpsToLocal(s.lat,s.lon)}));
export const BOISE_SITES=Object.freeze(sites);
export const BOISE_SPAWN=Object.freeze({x:-10,z:58,yaw:0});

export class BoiseCampus {
    constructor(group,terrainHeightFn=null,regionalTerrain=null){this.group=group;this.terrainHeightFn=terrainHeightFn;this.regionalTerrain=regionalTerrain;this.worldSize=1000;this.resolution=250;this.trees=createTreeNursery();this.buildings=createBuildingStudio();this.interactables=[];}
    rawHeight(x,z){let h=this.terrainHeightFn?.(x,z)??0;
        for(const s of sites){const dx=Math.max(0,Math.abs(x-s.x)-s.w/2),dz=Math.max(0,Math.abs(z-s.z)-s.d/2),dist=Math.hypot(dx,dz),base=this.terrainHeightFn?.(s.x,s.z)??0;h=THREE.MathUtils.lerp(base,h,smoothstep(1,14,dist));}
        const edge=this.worldSize/2-Math.max(Math.abs(x),Math.abs(z));if(this.regionalTerrain?.getRenderedElevationAtLocal&&edge<80){const r=this.regionalTerrain.getRenderedElevationAtLocal(this.group.position.x+x,this.group.position.z+z)-this.group.position.y;h=THREE.MathUtils.lerp(r,h,smoothstep(0,80,edge));}return h;}
    getTerrainHeight(x,z){return heightOnGrid(this.ground?.geometry.attributes.position,this.worldSize,this.resolution,x,z)??(this.terrainHeightFn?.(x,z)??0);}
    getInteractables(){return this.interactables;}
    async generate(){const geo=new THREE.PlaneGeometry(this.worldSize,this.worldSize,this.resolution,this.resolution),p=geo.attributes.position,colors=new Float32Array(p.count*3),c=new THREE.Color();
        for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i);p.setZ(i,this.rawHeight(x,z));c.set(x>40&&x<240&&z>45&&z<155?0x94a876:0xa4ad89);colors.set([c.r,c.g,c.b],3*i);}geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.computeVertexNormals();
        this.ground=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));this.ground.name='Boise campus ground';this.ground.rotation.x=-Math.PI/2;this.ground.userData.noCollision=true;this.group.add(this.ground);
        this.makePaths();this.makeBuildings();this.makeTrees();this.makeFurniture();}
    path(points,width,name){const vertices=[],indices=[];for(let i=0;i<points.length-1;i++){const [ax,az]=points[i],[bx,bz]=points[i+1],len=Math.hypot(bx-ax,bz-az),steps=Math.max(1,Math.ceil(len/2)),nx=-(bz-az)/len*width/2,nz=(bx-ax)/len*width/2,base=vertices.length/3;
        for(let j=0;j<=steps;j++){const t=j/steps,x=THREE.MathUtils.lerp(ax,bx,t),z=THREE.MathUtils.lerp(az,bz,t);for(const k of [-1,1]){const px=x+k*nx,pz=z+k*nz;vertices.push(px,this.getTerrainHeight(px,pz)+.06,pz);}if(j<steps){const n=base+j*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}}}
        const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xc7c2ac,roughness:1,side:THREE.DoubleSide}));m.name=name;m.userData.noCollision=true;this.group.add(m);}
    makePaths(){this.path([[-10,100],[-10,58],[-10,20]],9,'ILC entrance walk');this.path([[-10,58],[22,58],[25,85],[90,95],[135,115],[210,115],[241,95]],6,'ILC to Quad walk');this.path([[25,85],[25,140],[100,155],[135,145]],4,'Math Building route');this.path([[135,115],[135,40],[135,-90],[120,-200]],4,'Quad to Boise River walk');}
    makeBuildings(){for(const s of sites){const b=s.id==='ilc'?new THREE.Group():this.buildings.createBuilding({style:s.style,width:s.w,depth:s.d,height:s.h,floors:s.floors,color:s.color,seed:`boise-${s.id}`});b.name=s.name;b.position.set(s.x,this.getTerrainHeight(s.x,s.z),s.z);b.userData={...b.userData,name:s.name,type:'landmark',isInteractable:true,interactionType:'Explore',description:s.id==='ilc'?'Classrooms, shared study spaces and a lecture hall sit behind the glass facade of the Interactive Learning Center.':`A landmark on the Boise State campus: ${s.name}.`};this.interactables.push(b);this.group.add(b);
            if(s.id==='ilc')this.detailILC(b,s);if(s.id==='admin')this.detailAdmin(b,s);}}
    detailILC(b,s){const glass=new THREE.MeshStandardMaterial({color:0x407786,roughness:.31,metalness:.12}),light=new THREE.MeshStandardMaterial({color:0xe4e0d5,roughness:.83}),blue=new THREE.MeshStandardMaterial({color:0x315b71,roughness:.6}),brick=new THREE.MeshStandardMaterial({color:0xa76754,roughness:1});
        // The reference shows a lower glazed wing and a taller projecting
        // curtain-wall volume, framed by light vertical fins.
        const wing=this.buildings.createBuilding({style:'campusConcrete',width:24,depth:30,height:11.5,floors:3,color:0xd0cbbd,seed:'ilc-west-wing'});wing.position.set(-14,0,-2);b.add(wing);
        const tower=this.buildings.createBuilding({style:'modernGlass',width:28,depth:35,height:17,floors:4,color:0x759399,seed:'ilc-glass-tower'});tower.position.set(12,0,-1);b.add(tower);
        const block=(w,h,d,x,y,z,mat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.userData.noCollision=true;b.add(m);return m;};
        // Individual dark panes and white mullions read at pedestrian scale.
        for(const [x,width,top,front] of [[-14,23,11,13.15],[12,27,16.8,16.65]]){
            block(width,top-.8,.18,x,top/2+.25,front,glass);
            for(let px=x-width/2;px<=x+width/2+.01;px+=3.3)block(.17,top,.22,px,top/2,front+.14,light);
            for(let py=1;py<top;py+=3.6)block(width,.18,.22,x,py,front+.14,light);
        }
        // A glass return on the east end and white-clad upper shoulder give
        // the building the layered corner silhouette of the public photo.
        block(.2,15,29,26.1,8,0,glass);for(let z=-14;z<=14;z+=3.5)block(.26,15,.16,26.24,8,z,light);
        for(let y=1;y<16;y+=3.6)block(.26,.18,29,26.24,y,0,light);
        block(4,16,1,0,8,15.1,light);block(2,12,1,-25,6,12.5,brick);
        // Recessed-looking doors and a projecting canopy face the plaza.
        block(7.8,3.2,.22,-7,1.6,13.5,blue);for(const x of [-10.9,-7,-3.1])block(.12,3.2,.25,x,1.6,13.65,light);
        block(14,.32,4.2,-7,3.6,15.4,light);
        const sign=createSign({title:'INTERACTIVE LEARNING CENTER',subtitle:'Boise State University',preset:'civic',mount:'wall',width:13,height:1.4});sign.position.set(-7,5.2,13.55);b.add(sign);}
    detailAdmin(b,s){const warm=new THREE.MeshStandardMaterial({color:0xd6c2a4}),roof=new THREE.MeshStandardMaterial({color:0x746657});const cap=new THREE.Mesh(new THREE.BoxGeometry(12,2,7),warm);cap.position.set(0,s.h+1,0);cap.userData.noCollision=true;b.add(cap);const top=new THREE.Mesh(new THREE.BoxGeometry(14,.5,9),roof);top.position.set(0,s.h+2.2,0);top.userData.noCollision=true;b.add(top);}
    makeTrees(){const plants=[];for(let i=0;i<210;i++){const x=-450+(i*113%900),z=-430+(i*173%850);if(sites.some(s=>Math.abs(x-s.x)<s.w/2+15&&Math.abs(z-s.z)<s.d/2+15))continue;if(x>-30&&x<30&&z>5&&z<110)continue;if(x>10&&x<250&&z>65&&z<160&&i%3!==0)continue;const species=i%5===0?'ponderosaPine':i%5===1?'blackCottonwood':'silverMaple';plants.push({x,z,y:this.getTerrainHeight(x,z),species,height:species==='ponderosaPine'?18+i%8:12+i%8,seed:`boise-tree-${i}`});}
        // The photo reference shows trees framing the paved ILC plaza.
        for(const [i,x,z] of [[0,-31,40],[1,30,39],[2,-34,64],[3,35,65]])plants.push({x,z,y:this.getTerrainHeight(x,z),species:'silverMaple',height:10+i,seed:`boise-plaza-${i}`});this.group.add(this.trees.createForest(plants,{cellSize:100}));}
    makeFurniture(){const mat=new THREE.MeshStandardMaterial({color:0x7d6850,roughness:.95});for(const [x,z] of [[-23,43],[10,43],[42,100],[74,115],[110,132],[182,128]]){const g=new THREE.Group();g.position.set(x,this.getTerrainHeight(x,z),z);const seat=new THREE.Mesh(new THREE.BoxGeometry(3,.17,.8),mat);seat.position.y=.55;g.add(seat);for(const bx of [-1.1,1.1]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.14,.55,.6),mat);leg.position.set(bx,.27,0);g.add(leg);}this.group.add(g);}
        const edge=new THREE.MeshStandardMaterial({color:0xb6aa91,roughness:1}),plant=new THREE.MeshStandardMaterial({color:0x667e56,roughness:1});
        for(const [x,z] of [[-25,32],[24,30],[-25,52],[28,53]]){const g=new THREE.Group();g.position.set(x,this.getTerrainHeight(x,z),z);const planter=new THREE.Mesh(new THREE.BoxGeometry(4,.5,1.6),edge);planter.position.y=.25;g.add(planter);for(let i=0;i<3;i++){const shrub=new THREE.Mesh(new THREE.SphereGeometry(.55,8,5),plant);shrub.scale.set(1,.65,1);shrub.position.set(-1+i, .7, 0);shrub.userData.noCollision=true;g.add(shrub);}g.name='ILC plaza planter';this.group.add(g);}
        const sign=createSign({title:'BOISE STATE UNIVERSITY',subtitle:'Interactive Learning Center · The Quad',preset:'park',width:4.5,height:1,postHeight:1.5});sign.position.set(-20,this.getTerrainHeight(-20,54),54);this.group.add(sign);}
    dispose(){this.trees.dispose();this.buildings.dispose();}
}
