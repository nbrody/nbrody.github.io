/** San Francisco's Ferry Building and Embarcadero, in mapped local metres. */
import * as THREE from 'three';
import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';
import { createSign } from '../../devTools/signStudio/signs.js';

// Center of OSM way 558731934. +X east and -Z north.
export const SF_FERRY_CENTER = Object.freeze({ lat: 37.7955487, lon: -122.3934746 });
export const SF_SPAWN = Object.freeze({ x: -105, z: 80, yaw: -.92 });
// The mapped long axis of the Ferry Building points southeast.
const BUILDING_YAW = -.94;
const C = Math.cos(BUILDING_YAW), S = Math.sin(BUILDING_YAW);
const smooth = t => { t = THREE.MathUtils.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const toWaterfront = (x, z) => ({ along: C*x - S*z, cross: S*x + C*z });
const toWorld = (along, cross) => ({ x: C*along + S*cross, z: -S*along + C*cross });
// An intentionally simplified seawall line; real pier outlines vary.
const shoreline = along => -22 + .08 * along;

export class SanFranciscoWaterfront {
    constructor(group, terrainHeightFn = null, regional = null) {
        this.group = group;
        this.terrainHeightFn = terrainHeightFn;
        this.regional = regional;
        this.worldSize = 800;
        this.resolution = 200; // four-metre terrain cells
        this.buildings = createBuildingStudio();
        this.trees = createTreeNursery();
        this.interactables = [];
        this._groundLevel = 0;
    }

    // Interpolate the actual coarse regional mesh so the local land patch
    // does not disappear beneath its triangles near the shore.
    renderedRegionalHeight(x, z) {
        const mesh = this.regional?.terrainMesh, geo = mesh?.geometry, p = geo?.parameters;
        if (!mesh || !p?.widthSegments || !p?.heightSegments) return this.terrainHeightFn?.(x, z) ?? 0;
        const X = this.group.position.x + x - mesh.position.x, Z = this.group.position.z + z - mesh.position.z;
        const dx = p.width / p.widthSegments, dz = p.height / p.heightSegments;
        const gx = (X + p.width/2)/dx, gz = (Z + p.height/2)/dz;
        const col = Math.floor(gx), row = Math.floor(gz);
        if (col < 0 || row < 0 || col >= p.widthSegments || row >= p.heightSegments) return this.terrainHeightFn?.(x, z) ?? 0;
        const tx = gx-col, tz = gz-row, pos = geo.attributes.position, stride = p.widthSegments+1;
        const a=pos.getZ(row*stride+col), b=pos.getZ((row+1)*stride+col);
        const c=pos.getZ((row+1)*stride+col+1), d=pos.getZ(row*stride+col+1);
        const height = tx+tz<=1 ? a*(1-tx-tz)+b*tz+d*tx : b*(1-tx)+c*(tx+tz-1)+d*(1-tz);
        return height + mesh.position.y - this.group.position.y;
    }

    terrainValue(x, z) {
        const sampled = this.terrainHeightFn?.(x,z) ?? 0;
        const rendered = this.renderedRegionalHeight(x,z);
        // The historic plaza and roadway are constructed level surfaces. A
        // smooth outer transition retains measured regional terrain beyond.
        const radius = Math.max(Math.abs(x), Math.abs(z));
        const weight = 1-smooth((radius-230)/150);
        const natural = THREE.MathUtils.lerp(sampled, rendered, smooth((radius-300)/100));
        return Math.max(THREE.MathUtils.lerp(natural, this._groundLevel, weight), rendered + .08);
    }

    getTerrainHeight(x, z) {
        const half=this.worldSize/2, step=this.worldSize/this.resolution;
        if (Math.abs(x)>half || Math.abs(z)>half) {
            const sampled=this.terrainHeightFn?.(x,z) ?? 0;
            const rendered=this.renderedRegionalHeight(x,z)+.08;
            return THREE.MathUtils.lerp(rendered,sampled,smooth((Math.max(Math.abs(x),Math.abs(z))-half)/100));
        }
        const col=Math.max(0,Math.min(this.resolution-1,Math.floor((x+half)/step)));
        const row=Math.max(0,Math.min(this.resolution-1,Math.floor((z+half)/step)));
        const x0=-half+col*step,z0=-half+row*step,tx=(x-x0)/step,tz=(z-z0)/step;
        const a=this.terrainValue(x0,z0),b=this.terrainValue(x0,z0+step);
        const c=this.terrainValue(x0+step,z0+step),d=this.terrainValue(x0+step,z0);
        return tx+tz<=1 ? a*(1-tx-tz)+b*tz+d*tx : b*(1-tx)+c*(tx+tz-1)+d*(1-tz);
    }

    async generate() {
        this._groundLevel = Math.max(0, ...[-200,-100,0,100,200].flatMap(x =>
            [-200,-100,0,100,200].map(z => Math.max(this.terrainHeightFn?.(x,z) ?? 0, this.renderedRegionalHeight(x,z))))) + .25;
        this.createLand();
        this.createWaterfront();
        this.createFerryBuilding();
        this.createContextBuildings();
        this.createStreetcar();
        this.createTrees();
    }

    createLand() {
        const geo=new THREE.PlaneGeometry(this.worldSize,this.worldSize,this.resolution,this.resolution);
        const pos=geo.attributes.position;
        for (let i=0;i<pos.count;i++) pos.setZ(i,this.terrainValue(pos.getX(i),-pos.getY(i)));
        // Trim the detail land mesh along the interpreted seawall. Otherwise
        // its raised plaza would cover the water despite the bay mesh below.
        const source=geo.index, kept=[];
        for(let i=0;i<source.count;i+=3){
            const a=source.getX(i),b=source.getX(i+1),c=source.getX(i+2);
            const x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3;
            const z=-(pos.getY(a)+pos.getY(b)+pos.getY(c))/3;
            const p=toWaterfront(x,z);
            if(p.cross>=shoreline(p.along)) kept.push(a,b,c);
        }
        geo.setIndex(kept);
        geo.computeVertexNormals();
        const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xa8a59a,roughness:.98}));
        mesh.name='Embarcadero ground'; mesh.rotation.x=-Math.PI/2; mesh.receiveShadow=true; mesh.userData.noCollision=true;
        this.group.add(mesh);
    }

    createWaterfront() {
        const water = new THREE.Group(); water.rotation.y=BUILDING_YAW;
        // Shape covers the bay side of the seawall, rather than an ocean
        // plane painted across streets. Far shoreline remains interpretive.
        const shape=new THREE.Shape(); shape.moveTo(-1500,1200); shape.lineTo(1500,1200);
        shape.lineTo(1500,-shoreline(1500));
        for(let x=1400;x>=-1500;x-=100) shape.lineTo(x,-shoreline(x));
        shape.closePath();
        const sea=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshStandardMaterial({color:0x56899c,roughness:.35,metalness:.12,side:THREE.DoubleSide}));
        sea.name='San Francisco Bay'; sea.rotation.x=-Math.PI/2;
        // With the regional terrain masked beneath this detail tile, the bay
        // can sit near sea level instead of floating at plaza height.
        sea.position.y=.25-this.group.position.y; sea.userData.noCollision=true; water.add(sea);
        this.group.add(water);

        const lane=new THREE.MeshStandardMaterial({color:0x565b5b,roughness:1});
        const paving=new THREE.MeshStandardMaterial({color:0xc0bdb1,roughness:.95});
        const quad=(name,w,d,x,z,mat,y=.08) => {
            const m=new THREE.Mesh(new THREE.BoxGeometry(w,.10,d),mat);
            m.name=name; m.position.set(x,this._groundLevel+y,z); m.userData.noCollision=true; m.receiveShadow=true; water.add(m);
        };
        quad('The Embarcadero roadway',700,27,0,70,lane);
        quad('Herb Caen waterfront promenade',700,15,0,47,paving,.10);
        quad('Ferry Building forecourt',255,40,0,28,paving,.12);
        // Foot of Market Street: aligned toward the historic clock tower.
        quad('Market Street approach',90,115,0,141,paving,.09);
        for(let x=-30;x<=30;x+=7) quad('Embarcadero crossing',3.2,22,x,70,paving,.14);
        for(let x=-315;x<=315;x+=28) {
            if(Math.abs(x)<38) continue;
            quad('Road center marking',13,.16,x,70,paving,.13);
        }
        const poles=new THREE.InstancedMesh(new THREE.CylinderGeometry(.09,.12,5.5,6),
            new THREE.MeshStandardMaterial({color:0x414f4e,roughness:.9}),12);
        const lamps=new THREE.InstancedMesh(new THREE.SphereGeometry(.34,8,6),
            new THREE.MeshStandardMaterial({color:0xe5dbc1,emissive:0x433b26,roughness:.8}),12);
        const post=new THREE.Object3D();
        for(let i=0;i<12;i++){
            const x=-300+i*55;post.position.set(x,this._groundLevel+2.75,92);post.updateMatrix();poles.setMatrixAt(i,post.matrix);
            post.position.y=this._groundLevel+5.55;post.updateMatrix();lamps.setMatrixAt(i,post.matrix);
        }
        poles.name='Embarcadero street lamps'; poles.userData.noCollision=true; lamps.userData.noCollision=true;
        poles.instanceMatrix.needsUpdate=true;lamps.instanceMatrix.needsUpdate=true;water.add(poles,lamps);
        // Low seawall protects the exposed shoreline but leaves the Ferry
        // Building and promenade open for walking around the landmark.
        const rail=new THREE.Mesh(new THREE.BoxGeometry(700,1.05,.28),new THREE.MeshStandardMaterial({color:0x7b807b,roughness:.9}));
        rail.name='Waterfront seawall'; rail.position.set(0,this._groundLevel+.5,-25); rail.rotation.y=-Math.atan(.08); water.add(rail);
    }

    createFerryBuilding() {
        const root=new THREE.Group(); root.name='Ferry Building';
        root.position.y=this._groundLevel; root.rotation.y=BUILDING_YAW;
        root.userData={name:'San Francisco Ferry Building',type:'landmark',isInteractable:true,interactionType:'Explore',
            description:'The 1898 Ferry Building anchors the Embarcadero, with its long arcaded façade and landmark clock tower at the foot of Market Street.'};
        this.interactables.push(root);
        const body=this.buildings.createBuilding({style:'civicStone',width:200,depth:40,height:20,floors:3,seed:'sf-ferry',color:0xc4c0b1});
        for(const child of [...body.children].slice(1)){body.remove(child);if(child.isInstancedMesh)child.dispose();}
        root.add(body);
        const pale=new THREE.MeshStandardMaterial({color:0xc6c3b6,roughness:.92});
        const dark=new THREE.MeshStandardMaterial({color:0x536767,roughness:.48,metalness:.08});
        const roofMat=new THREE.MeshStandardMaterial({color:0x777f77,roughness:.9});
        const block=(name,w,h,d,x,y,z,mat,collision=false) => {
            const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.name=name;mesh.position.set(x,y,z);
            mesh.receiveShadow=true;mesh.userData.noCollision=!collision;root.add(mesh);return mesh;
        };
        block('Ferry Building roof',200.5,1,40.5,0,20.2,0,roofMat);
        // Continuous, repeated windows and arched upper arcades are batched.
        const windowGeo=new THREE.BoxGeometry(5,5,.1);
        const arches=new THREE.InstancedMesh(windowGeo,dark,25*2),columns=new THREE.InstancedMesh(new THREE.BoxGeometry(.7,17,.7),pale,26);
        const archTop=new THREE.InstancedMesh(new THREE.TorusGeometry(2.5,.25,6,12,Math.PI),pale,25);
        const dummy=new THREE.Object3D();
        for(let i=0;i<25;i++){
            const x=-96+i*8;
            for(let f=0;f<2;f++) {dummy.position.set(x,4.7+f*7.2,20.07);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();arches.setMatrixAt(i*2+f,dummy.matrix);}
            dummy.position.set(x,14.7,20.2);dummy.updateMatrix();archTop.setMatrixAt(i,dummy.matrix);
        }
        for(let i=0;i<26;i++){dummy.position.set(-100+i*8,9,20.36);dummy.rotation.set(0,0,0);dummy.updateMatrix();columns.setMatrixAt(i,dummy.matrix);}
        for(const mesh of [arches,columns,archTop]){mesh.name='Ferry Building arcade';mesh.userData.noCollision=true;mesh.instanceMatrix.needsUpdate=true;root.add(mesh);}
        const tower=block('Ferry clock tower',13,51,13,0,45.5,0,pale,true); tower.castShadow=true;
        for(const y of [25,35,45,54,67]) block('Ferry tower stone bands',14,.55,14,0,y,0,pale);
        for(const x of [-4,0,4]) for(const y of [29.5,39.5,49.5]) {
            block('Ferry tower window',1.65,5,.1,x,y,6.56,dark);
        }
        block('Ferry tower upper cornice',16,1.1,16,0,70.8,0,pale);
        const roof=new THREE.Mesh(new THREE.ConeGeometry(11,5,4),roofMat);roof.name='Ferry tower roof';roof.position.set(0,74,0);roof.rotation.y=Math.PI/4;roof.userData.noCollision=true;root.add(roof);
        const faceGeo=new THREE.CircleGeometry(3.35,32),faceMat=new THREE.MeshBasicMaterial({color:0xe6e0cb,side:THREE.DoubleSide});
        const handsMat=new THREE.MeshBasicMaterial({color:0x3c4844});
        for(let side=0;side<4;side++){
            const clock=new THREE.Group();clock.position.set(Math.sin(side*Math.PI/2)*6.58,61,Math.cos(side*Math.PI/2)*6.58);clock.rotation.y=side*Math.PI/2;
            const face=new THREE.Mesh(faceGeo,faceMat);face.name='Ferry Building clock';face.userData.noCollision=true;clock.add(face);
            for(const [x,y,w,h,angle] of [[0,.8,.17,1.7,0],[.65,-.1,1.35,.17,-.23]]){
                const hand=new THREE.Mesh(new THREE.BoxGeometry(w,h,.05),handsMat);hand.position.set(x,y,.06);hand.rotation.z=angle;hand.userData.noCollision=true;clock.add(hand);
            }
            root.add(clock);
        }
        const sign=createSign({title:'FERRY BUILDING',preset:'civic',width:14,height:1.2,mount:'wall'});
        sign.position.set(0,17.3,20.45);root.add(sign);this.group.add(root);
    }

    createContextBuildings() {
        // A generic downtown streetwall makes the site legible without
        // pretending these are surveyed buildings.
        for(let i=0;i<8;i++){
            const building=this.buildings.createBuilding({style:i%2?'modernGlass':'civicStone',width:35,depth:30,
                height:35+(i%4)*12,floors:8+(i%4)*3,seed:`sf-embarcadero-${i}`});
            const p=toWorld(-175+i*50,200);building.position.set(p.x,this._groundLevel,p.z);building.rotation.y=BUILDING_YAW;this.group.add(building);
        }
    }

    createStreetcar() {
        const car=new THREE.Group();car.name='Historic streetcar';car.rotation.y=BUILDING_YAW;
        const p=toWorld(-100,70);car.position.set(p.x,this._groundLevel,p.z);
        car.userData={name:'Embarcadero streetcar',type:'landmark',isInteractable:true,interactionType:'Explore',
            description:'Historic streetcars run along the Embarcadero between the Ferry Building and Fisherman’s Wharf.'};
        const body=new THREE.Mesh(new THREE.BoxGeometry(14,3.4,3),new THREE.MeshStandardMaterial({color:0xa34338,roughness:.8}));body.position.y=1.9;car.add(body);
        const windows=new THREE.InstancedMesh(new THREE.BoxGeometry(2.15,1.15,.08),new THREE.MeshStandardMaterial({color:0x617977,roughness:.4}),10);
        const dummy=new THREE.Object3D();for(const side of [-1,1])for(let i=0;i<5;i++){dummy.position.set(-5.2+i*2.6,2.25,side*1.54);dummy.updateMatrix();windows.setMatrixAt((side===-1?0:5)+i,dummy.matrix);}
        windows.userData.noCollision=true;windows.instanceMatrix.needsUpdate=true;car.add(windows);
        this.interactables.push(car);this.group.add(car);
    }

    createTrees() {
        const plantings=[];
        for(let along=-260;along<=260;along+=34){
            for(const cross of [93,121]){
                if(Math.abs(along)<45 && cross===121) continue; // Market Street approach
                const p=toWorld(along,cross);plantings.push({...p,y:this.getTerrainHeight(p.x,p.z),species:'coastLiveOak',height:8,seed:`sf-embarcadero-${along}-${cross}`});
            }
        }
        this.group.add(this.trees.createForest(plantings,{cellSize:100}));
    }

    getInteractables() { return this.interactables; }
    dispose() { this.buildings.dispose(); this.trees.dispose(); }
}
