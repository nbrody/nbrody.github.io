/** Santa Monica Pier: public geography with interpretive architectural detail. */
import * as THREE from 'three';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';
import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';
import { createSign } from '../../devTools/signStudio/signs.js';
import { gpsToLocal, coastDistance } from './santaMonicaTerrain.js';

export const WHEEL_GPS = Object.freeze({ lat: 34.008236, lon: -118.497843 });
export const WHEEL_LOCAL = Object.freeze(gpsToLocal(WHEEL_GPS.lat, WHEEL_GPS.lon));
const A = .62, B = Math.sqrt(1-A*A), ANGLE = -Math.asin(A);
export const pierPoint = (s,t=0) => ({ x:-A*s+B*t, z:B*s+A*t });
export const pierCoords = (x,z) => ({s:-A*x+B*z,t:B*x+A*z});
export const SANTA_MONICA_SPAWN = Object.freeze({ ...pierPoint(24,0), yaw: Math.PI-Math.asin(A) });


export class SantaMonicaPier {
    constructor(group, terrainHeightFn=null, regionalTerrain=null) {
        this.group=group; this.terrainHeightFn=terrainHeightFn; this.regionalTerrain=regionalTerrain;
        this.worldSize=1200; this.resolution=240; this.trees=createTreeNursery(); this.buildings=createBuildingStudio(); this.interactables=[];
    }
    deckY(s) {
        const start = this.approachHeight ?? 11;
        return s < 100 ? start + (6-start) * smoothstep(0,100,s) : 6;
    }
    regionalRendered(x,z){ const h=this.regionalTerrain?.getRenderedElevationAtLocal?.(this.group.position.x+x,this.group.position.z+z); return Number.isFinite(h)?h-this.group.position.y:(this.terrainHeightFn?.(x,z)??0); }
    rawHeight(x,z){ let source=this.terrainHeightFn?.(x,z)??0; const {s,t}=pierCoords(x,z);
        // The shore-side entrance rises from the bluff; once over the beach,
        // the deck is a separate elevated surface with open space below it.
        const entrance=(1-smoothstep(38,85,s))*(1-smoothstep(13,30,Math.abs(t)))*smoothstep(-20,0,s);
        source=THREE.MathUtils.lerp(source,this.deckY(s)-.04,entrance);
        const edge=this.worldSize/2-Math.max(Math.abs(x),Math.abs(z));
        return edge<100?THREE.MathUtils.lerp(this.regionalRendered(x,z),source,smoothstep(0,100,edge)):source; }
    groundHeight(x,z){return heightOnGrid(this.ground?.geometry.attributes.position,this.worldSize,this.resolution,x,z)??(this.terrainHeightFn?.(x,z)??0);}
    getTerrainHeight(x,z){return this.groundHeight(x,z);}
    // VR supports elevated surfaces separately; the floor system only uses
    // this when the user's current floor is already close to the deck.
    getBridgeSurfaceHeight(x,z){const {s,t}=pierCoords(x,z); let top=-Infinity;
        if(s>=0&&s<=370&&Math.abs(t)<=14) top=this.deckY(s);
        if(s>=125&&s<=285&&t>=-14&&t<=50) top=6;
        if(s>=100&&s<=165&&t>=-40&&t<=-14) top=6;
        // Beach access ramp from the north edge of the approach.
        if(s>=65&&s<=79&&t>=14&&t<=44){const p=pierPoint(72,44);top=THREE.MathUtils.lerp(this.deckY(s),this.groundHeight(p.x,p.z),(t-14)/30);}
        return Number.isFinite(top)?top:null;
    }
    getInteractables(){return this.interactables;}
    async generate(){const geo=new THREE.PlaneGeometry(this.worldSize,this.worldSize,this.resolution,this.resolution), p=geo.attributes.position;
        const colors=new Float32Array(p.count*3),c=new THREE.Color(); for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i),d=coastDistance(x,z);p.setZ(i,this.rawHeight(x,z));c.set(d<210?0xe2cfaa:0x9ba887);colors.set([c.r,c.g,c.b],i*3);}
        geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.computeVertexNormals();this.ground=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));this.ground.name='Santa Monica beach ground';this.ground.rotation.x=-Math.PI/2;this.ground.userData.noCollision=true;this.ground.receiveShadow=true;this.group.add(this.ground);
        this.makeDeck();this.makeWheel();this.makeEntrance();this.makeShops();this.makeAmusements();this.makeBeach();
    }
    makeDeck(){
        const wood=new THREE.MeshStandardMaterial({color:0xa88059,roughness:.95}), dark=new THREE.MeshStandardMaterial({color:0x68543f,roughness:1});
        // Deck aligned with the publicly mapped entrance and wheel.
        const pier=new THREE.Group();pier.name='Santa Monica Pier';pier.rotation.y=ANGLE;this.group.add(pier);
        const deckSection=(s0,s1,t0,t1,h0,h1)=>{const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute([t0,h0,s0,t1,h0,s0,t0,h1,s1,t1,h1,s1],3));geo.setIndex([0,2,1,1,2,3]);geo.computeVertexNormals();const m=new THREE.Mesh(geo,wood);m.material.side=THREE.DoubleSide;m.name='Pier decking';pier.add(m);};
        // Cross-section follows the same slope as the collision surface.
        for(let s=0;s<100;s+=5)deckSection(s,s+5,-14,14,this.deckY(s),this.deckY(s+5));deckSection(100,370,-14,14,6,6);deckSection(125,285,14,50,6,6);deckSection(100,165,-40,-14,6,6);
        // Planks and railings give depth without blocking the route.
        const planks=new THREE.InstancedMesh(new THREE.BoxGeometry(27.8,.035,.08),dark,72), dummy=new THREE.Object3D();
        for(let i=0;i<72;i++){let s=5+i*5;dummy.position.set(0,this.deckY(s)+.02,s);dummy.updateMatrix();planks.setMatrixAt(i,dummy.matrix);}planks.userData.noCollision=true;planks.instanceMatrix.needsUpdate=true;pier.add(planks);
        const support=(s,t,top)=>{const p=pierPoint(s,t),ground=this.groundHeight(p.x,p.z),h=top-ground;if(h<=.1)return;const post=new THREE.Mesh(new THREE.CylinderGeometry(.3,.35,h,8),dark);post.name='Pier piling';post.position.set(t,ground+h/2,s);post.userData.noCollision=true;pier.add(post);};
        for(let s=35;s<=360;s+=12)for(const t of [-12,12])support(s,t,this.deckY(s));
        for(let s=105;s<=160;s+=12)support(s,-35,6);
        for(let s=130;s<=280;s+=18)for(const t of [28,46])support(s,t,6);
        const railMat=new THREE.MeshStandardMaterial({color:0xd0c3a6,roughness:.9});
        for(const t of [-14,14]){const rail=new THREE.Mesh(new THREE.BoxGeometry(.17,.2,255),railMat);rail.position.set(t,7.1,242.5);rail.userData.noCollision=true;pier.add(rail);}
        // Access ramp joins deck down to actual sand rather than floating.
        const s0=65,s1=79,t0=14,t1=44, p0=pierPoint(72,t1),bottom=this.groundHeight(p0.x,p0.z);
        const rampGeo=new THREE.BufferGeometry();rampGeo.setAttribute('position',new THREE.Float32BufferAttribute([t0,this.deckY(s0),s0,t0,this.deckY(s1),s1,t1,bottom,s0,t1,bottom,s1],3));rampGeo.setIndex([0,1,2,1,3,2]);rampGeo.computeVertexNormals();const ramp=new THREE.Mesh(rampGeo,wood);ramp.name='Beach access ramp';ramp.material.side=THREE.DoubleSide;pier.add(ramp);
    }
    makeWheel(){const {s,t}=pierCoords(WHEEL_LOCAL.x,WHEEL_LOCAL.z); const root=new THREE.Group();root.name='Pacific Wheel';root.rotation.y=ANGLE;root.position.set(WHEEL_LOCAL.x,6,WHEEL_LOCAL.z);
        root.userData={name:'Pacific Wheel',type:'landmark',isInteractable:true,interactionType:'Explore',description:'Pacific Park’s Ferris wheel rises above the Santa Monica Pier.'};this.interactables.push(root);this.group.add(root);
        const white=new THREE.MeshStandardMaterial({color:0xe9e6ce,roughness:.65}), blue=new THREE.MeshStandardMaterial({color:0x306c91}),yellow=new THREE.MeshStandardMaterial({color:0xf3c35c}),red=new THREE.MeshStandardMaterial({color:0xc9584b});
        const beam=(a,b,r,mat,parent=root)=>{const dir=new THREE.Vector3().subVectors(b,a), mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,dir.length(),8),mat);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());mesh.userData.noCollision=true;parent.add(mesh);};
        for(const x of [-8,8])for(const z of [-3,3]) beam(new THREE.Vector3(x,0,z),new THREE.Vector3(0,19,0),.32,white);
        const wheel=new THREE.Group();wheel.position.y=19;root.add(wheel);this.wheel=wheel;this.cabins=[];
        for(const z of [-1.6,1.6]){const ring=new THREE.Mesh(new THREE.TorusGeometry(16,.28,8,64),white);ring.position.z=z;ring.userData.noCollision=true;wheel.add(ring);for(let i=0;i<12;i++){const q=i*Math.PI/6;beam(new THREE.Vector3(0,0,z),new THREE.Vector3(Math.cos(q)*16,Math.sin(q)*16,z),.10,i%2?blue:yellow,wheel);}}
        for(let i=0;i<12;i++){let a=i*Math.PI/6;const cabin=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.7,3),[red,yellow,blue][i%3]);cabin.position.set(Math.cos(a)*16,Math.sin(a)*16,0);cabin.userData.noCollision=true;wheel.add(cabin);this.cabins.push(cabin);}
        const hub=new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.2,4,12),yellow);hub.rotation.x=Math.PI/2;hub.userData.noCollision=true;wheel.add(hub);
    }
    makeEntrance(){const pier=new THREE.Group();pier.name='Santa Monica Pier entrance';pier.rotation.y=ANGLE;const p=pierPoint(9,0);pier.position.set(p.x,this.deckY(9),p.z);this.group.add(pier);
        const blue=new THREE.MeshStandardMaterial({color:0x245e85}),gold=new THREE.MeshStandardMaterial({color:0xecc967});for(const t of [-11,11]){const pole=new THREE.Mesh(new THREE.BoxGeometry(.8,8,.8),blue);pole.position.set(t,4,0);pier.add(pole);}const bar=new THREE.Mesh(new THREE.BoxGeometry(23,2.6,.8),blue);bar.position.y=7.6;pier.add(bar);
        const sign=createSign({title:'SANTA MONICA',subtitle:'PIER · YACHT HARBOR',preset:'neon',mount:'wall',width:17,height:2.1});sign.position.set(0,7.7,-.45);sign.rotation.y=Math.PI;pier.add(sign);
        const finial=new THREE.Mesh(new THREE.SphereGeometry(.6,8,6),gold);finial.position.set(0,9.3,0);finial.userData.noCollision=true;pier.add(finial);
    }
    makeShops(){
        for(const [s,t,w,depth,height,color,title] of [[123,-28,18,14,8,0xf0cd98,'PIER ARCADE'],[150,-27,17,12,7,0xe8ad83,'SOUVENIRS'],[147,37,15,11,6,0xeed6a6,'ICE CREAM']]){
            const pos=pierPoint(s,t),b=this.buildings.createBuilding({style:'coastalStucco',width:w,depth,height,floors:1,color,seed:`santa-monica-${title}`});b.name=`Pier pavilion · ${title}`;b.rotation.y=ANGLE;b.position.set(pos.x,6,pos.z);this.group.add(b);
            const awning=new THREE.Mesh(new THREE.BoxGeometry(w-.8,.2,2),new THREE.MeshStandardMaterial({color:title==='ICE CREAM'?0x74a8a5:0xc9524c,roughness:1}));awning.position.set(0,4,-depth/2-.8);awning.userData.noCollision=true;b.add(awning);
            const sign=createSign({title,subtitle:'SANTA MONICA PIER',preset:'neon',mount:'wall',width:w*.75,height:1.1});sign.position.set(0,5.5,-depth/2-.1);sign.rotation.y=Math.PI;b.add(sign);
        }
    }
    makeAmusements(){const root=new THREE.Group();root.rotation.y=ANGLE;root.name='Pier midway';this.group.add(root);
        const bright=[0xe75d50,0xf1bd53,0x55a5a8,0x4b78a8], white=new THREE.MeshStandardMaterial({color:0xf4ead0,roughness:.8});
        // Cheerful flags frame the approach without narrowing the deck.
        for(let s=50;s<=165;s+=20)for(const side of [-1,1]){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.10,.10,5.8,6),white);pole.position.set(side*13,this.deckY(s)+2.9,s);pole.userData.noCollision=true;root.add(pole);const flag=new THREE.Mesh(new THREE.PlaneGeometry(2.3,1.3),new THREE.MeshStandardMaterial({color:bright[(s/20+(side+1)/2|0)%4],side:THREE.DoubleSide}));flag.position.set(side*11.8,this.deckY(s)+5,s);flag.userData.noCollision=true;root.add(flag);}
        // A small pavilion and a loosely interpreted West Coaster track give
        // the midway its unmistakable silhouettes without claiming a survey.
        const pavilion=new THREE.Group();pavilion.position.set(38,6,194);pavilion.name='Midway pavilion';root.add(pavilion);
        const base=new THREE.Mesh(new THREE.CylinderGeometry(7,7,.6,12),white);base.position.y=.3;pavilion.add(base);
        for(let i=0;i<8;i++){const a=i*Math.PI/4,col=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,5,8),white);col.position.set(Math.cos(a)*6.3,2.8,Math.sin(a)*6.3);col.userData.noCollision=true;pavilion.add(col);}
        const canopy=new THREE.Mesh(new THREE.ConeGeometry(8,4,12),new THREE.MeshStandardMaterial({color:0xd86755,roughness:.8}));canopy.position.y=7;pavilion.add(canopy);
        const railMat=new THREE.MeshStandardMaterial({color:0xe9ae4c,roughness:.65});const points=[];for(let i=0;i<=80;i++){const s=165+i*1.4,t=43+Math.sin(i*Math.PI/40)*4,y=13+4*Math.sin(i*Math.PI/16);points.push(new THREE.Vector3(t,y,s));}
        const track=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),160,.22,6,false),railMat);track.name='West Coaster silhouette';track.userData.noCollision=true;root.add(track);
        for(let i=0;i<points.length;i+=8){const p=points[i],pillar=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,p.y-6,6),white);pillar.position.set(p.x,(p.y+6)/2,p.z);pillar.userData.noCollision=true;root.add(pillar);}
    }
    makeBeach(){const plants=[];for(let i=0;i<30;i++){const x=60+(i%3)*24,z=-440+i*28;if(coastDistance(x,z)<100)continue;plants.push({x,z,y:this.groundHeight(x,z),species:'mexicanFanPalm',height:9+(i%4),seed:`santa-monica-palm-${i}`});}
        this.group.add(this.trees.createForest(plants,{cellSize:100}));
        // Volleyball courts on the broad beach; painted lines stay close to ground.
        const sandMat=new THREE.MeshStandardMaterial({color:0xf2e6cc,roughness:1});for(let i=0;i<3;i++){const p=pierPoint(130+i*50,85);const g=new THREE.Group();g.position.set(p.x,this.groundHeight(p.x,p.z),p.z);g.rotation.y=ANGLE;const net=new THREE.Mesh(new THREE.BoxGeometry(16,.06,.08),sandMat);net.position.y=2.4;g.add(net);for(const t of [-8,8]){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,2.5,6),sandMat);pole.position.set(t,1.25,0);g.add(pole);}g.traverse(o=>o.userData.noCollision=true);this.group.add(g);}
    }
    update(dt) {
        if (!this.wheel) return;
        this.wheel.rotation.z += dt*.08;
        for (const cabin of this.cabins) cabin.rotation.z = -this.wheel.rotation.z;
    }
    dispose(){this.trees.dispose();this.buildings.dispose();}
}
