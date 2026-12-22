/** Stanford Main Quad and Hoover Tower, with map-based offsets in metres. */
import * as THREE from 'three';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';
import { createSign } from '../../devTools/signStudio/signs.js';

// OSM Stanford Memorial Church way 836474103; Hoover Tower from Stanford's
// published strong-motion site coordinates. +X east, -Z north.
export const STANFORD_CENTER = Object.freeze({ lat: 37.42692, lon: -122.17052 });
export const HOOVER_TOWER = Object.freeze({ lat: 37.4275, lon: -122.1669 });
const LON_METERS = 111000 * Math.cos(STANFORD_CENTER.lat * Math.PI / 180);
const local = (lat, lon) => ({ x: (lon - STANFORD_CENTER.lon) * LON_METERS, z: (STANFORD_CENTER.lat - lat) * 111000 });
export const HOOVER_LOCAL = Object.freeze(local(HOOVER_TOWER.lat, HOOVER_TOWER.lon));
// The church faces Memorial Court across the Quad along its NE–SW axis.
const court = local(37.42750, -122.17028);
export const STANFORD_AXIS = Math.atan2(court.x, court.z);
export const STANFORD_SPAWN = Object.freeze({ x: Math.sin(STANFORD_AXIS) * 105, z: Math.cos(STANFORD_AXIS) * 105, yaw: STANFORD_AXIS });
const axisPoint = (x, z) => ({ x: Math.cos(STANFORD_AXIS) * x + Math.sin(STANFORD_AXIS) * z,
    z: -Math.sin(STANFORD_AXIS) * x + Math.cos(STANFORD_AXIS) * z });
const blend = t => { const x = THREE.MathUtils.clamp(t, 0, 1); return x * x * (3 - 2 * x); };

// Draw an original low-poly mosaic evoking the church's golden pediment; it
// is decorative interpretation, rather than a reproduction of a photograph.
function createChurchMosaic() {
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256;
    const c = canvas.getContext('2d');
    c.clearRect(0,0,1024,256); c.save();
    c.beginPath(); c.moveTo(512,10); c.lineTo(995,246); c.lineTo(29,246); c.closePath(); c.clip();
    c.fillStyle='#c29b4d'; c.fillRect(0,0,1024,256);
    // Small uneven tesserae provide texture without a separate mesh per tile.
    const colors=['#d8bd71','#c8a657','#e4cb81','#b28c44','#d4ad5d'];
    for(let y=0;y<256;y+=9) for(let x=0;x<1024;x+=10) {
        c.fillStyle=colors[(x*13+y*7+(x*y)%11)%colors.length]; c.fillRect(x+(y%2)*2,y,8,7);
    }
    // A central halo and a procession of simple robed figures read as a
    // mosaic at a distance without purporting to depict the actual artwork.
    for(let i=-5;i<=5;i++) {
        const center=512+i*70, height=i===0?105:66+Math.abs(i)*2, top=226-height;
        c.fillStyle=i===0?'#e8d89f':'#d7c692'; c.beginPath();c.arc(center,top,11,0,Math.PI*2);c.fill();
        if(i===0){c.strokeStyle='#f2dfa0';c.lineWidth=5;c.beginPath();c.arc(center,top,17,0,Math.PI*2);c.stroke();}
        c.fillStyle=i%2?'#864f42':'#596c77';c.beginPath();c.moveTo(center,top+10);c.lineTo(center-21,225);c.lineTo(center+21,225);c.closePath();c.fill();
    }
    c.fillStyle='#8f7041';c.fillRect(20,230,984,16);c.restore();
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
    return texture;
}

export class StanfordQuad {
    constructor(group, terrainHeightFn = null, regional = null) {
        this.group = group; this.terrainHeightFn = terrainHeightFn; this.regional = regional;
        this.worldSize = 720; this.terrainResolution = 240;
        this.buildings = createBuildingStudio(); this.trees = createTreeNursery();
        this.interactables = []; this._quadLevel = 0; this._towerLevel = 0;
    }
    // Sample the actually rendered Bay Area triangles to prevent the detail
    // tile sinking beneath the lower-resolution regional mesh.
    renderedRegionalHeight(x, z) {
        const mesh = this.regional?.terrainMesh, geo = mesh?.geometry, p = geo?.parameters;
        if (!mesh || !p?.widthSegments || !p?.heightSegments) return this.terrainHeightFn?.(x,z) ?? 0;
        const X = this.group.position.x + x - mesh.position.x, Z = this.group.position.z + z - mesh.position.z;
        const gx = (X + p.width/2) / (p.width/p.widthSegments), gz = (Z + p.height/2) / (p.height/p.heightSegments);
        const col = Math.floor(gx), row = Math.floor(gz);
        if (col < 0 || row < 0 || col >= p.widthSegments || row >= p.heightSegments) return this.terrainHeightFn?.(x,z) ?? 0;
        const tx=gx-col,tz=gz-row,pos=geo.attributes.position,stride=p.widthSegments+1;
        const a=pos.getZ(row*stride+col), b=pos.getZ((row+1)*stride+col), c=pos.getZ((row+1)*stride+col+1), d=pos.getZ(row*stride+col+1);
        return (tx+tz<=1 ? a*(1-tx-tz)+b*tz+d*tx : b*(1-tx)+c*(tx+tz-1)+d*(1-tz)) + mesh.position.y - this.group.position.y;
    }
    terrainValue(x,z) {
        const sampled = this.terrainHeightFn?.(x,z) ?? 0, rendered = this.renderedRegionalHeight(x,z);
        const edge = Math.max(Math.abs(x),Math.abs(z));
        let value = THREE.MathUtils.lerp(sampled,rendered,blend((edge-250)/110));
        // The Main Quad and tower bases are constructed/graded pads; the
        // rest follows sampled Bay Area topography and joins the region.
        const q = 1-blend((Math.hypot(x-court.x,z-court.z)-145)/30);
        const tower = 1-blend((Math.hypot(x-HOOVER_LOCAL.x,z-HOOVER_LOCAL.z)-16)/20);
        value = THREE.MathUtils.lerp(value,this._quadLevel,q);
        value = THREE.MathUtils.lerp(value,this._towerLevel,tower);
        return Math.max(value,rendered+.08);
    }
    getTerrainHeight(x,z) {
        const h = heightOnGrid(this._positions,this.worldSize,this.terrainResolution,x,z);
        if (h !== null) return h;
        return this.terrainHeightFn?.(x,z) ?? this.terrainValue(x,z);
    }
    mark(group,name,description) {
        group.userData = { name, description, type:'landmark', isInteractable:true, interactionType:'Explore' };
        this.interactables.push(group);
    }
    getInteractables() { return this.interactables; }
    async generate() {
        const values=[];
        for (let x=-150;x<=150;x+=30) for (let z=-180;z<=90;z+=30)
            values.push(this.terrainHeightFn?.(x,z) ?? 0,this.renderedRegionalHeight(x,z));
        this._quadLevel = Math.max(0,...values)+.25;
        const towerValues=[];
        for (let dx=-18;dx<=18;dx+=9) for (let dz=-18;dz<=18;dz+=9)
            towerValues.push(this.terrainHeightFn?.(HOOVER_LOCAL.x+dx,HOOVER_LOCAL.z+dz) ?? 0,this.renderedRegionalHeight(HOOVER_LOCAL.x+dx,HOOVER_LOCAL.z+dz));
        this._towerLevel = Math.max(...towerValues)+.25;
        this.createGround(); this.createMainQuad(); this.createTower(); this.createPaths(); this.createPalms();
    }
    createGround() {
        const geo = new THREE.PlaneGeometry(this.worldSize,this.worldSize,this.terrainResolution,this.terrainResolution);
        const pos=geo.attributes.position;
        for (let i=0;i<pos.count;i++) pos.setZ(i,this.terrainValue(pos.getX(i),-pos.getY(i)));
        this._positions=pos; geo.computeVertexNormals();
        const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x8c9b70,roughness:1}));
        mesh.name='Stanford campus terrain'; mesh.rotation.x=-Math.PI/2; mesh.receiveShadow=true; mesh.userData.noCollision=true; this.group.add(mesh);
    }
    createMainQuad() {
        const area=new THREE.Group(); area.name='Stanford Main Quad'; area.rotation.y=STANFORD_AXIS; area.position.y=this._quadLevel;
        this.mark(area,'Stanford Main Quad','Stanford’s historic quadrangle surrounds Memorial Church with sandstone arcades and red tile roofs.');
        this.group.add(area);
        const stone=new THREE.MeshStandardMaterial({color:0xcab58c,roughness:.95});
        const roof=new THREE.MeshStandardMaterial({color:0xa9573e,roughness:.93});
        const shade=new THREE.MeshStandardMaterial({color:0x67594a,roughness:.95});
        const paving=new THREE.MeshStandardMaterial({color:0xd2c8b4,roughness:1});
        const lawn=new THREE.MeshStandardMaterial({color:0x829f69,roughness:1});
        const tile=(name,w,d,x,z,material,dy=.10) => {const m=new THREE.Mesh(new THREE.BoxGeometry(w,.12,d),material);m.name=name;m.position.set(x,dy,z);m.userData.noCollision=true;m.receiveShadow=true;area.add(m);};
        tile('Inner Quad paving',112,91,0,63,paving);
        for (const x of [-34,34]) for(const z of [45,78]) tile('Quad garden',27,20,x,z,lawn,.18);
        tile('Memorial Court walk',20,55,0,125,paving);
        tile('Memorial Court lawn',42,38,-33,135,lawn,.18); tile('Memorial Court lawn',42,38,33,135,lawn,.18);
        const church=new THREE.Group();church.name='Stanford Memorial Church';
        this.mark(church,'Stanford Memorial Church','A sandstone and red-tile church facing the Main Quad, with its celebrated mosaic façade.');
        const body=this.buildings.createBuilding({style:'campusConcrete',width:36,depth:22,height:17,floors:2,color:0xcab58c,seed:'stanford-church'});
        for(const child of [...body.children].slice(1)){body.remove(child);if(child.isInstancedMesh)child.dispose();}
        church.add(body);
        const block=(parent,name,w,h,d,x,y,z,material,nonblocking=true) => {const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.name=name;m.position.set(x,y,z);m.userData.noCollision=nonblocking;m.receiveShadow=true;parent.add(m);return m;};
        // Pitched clay roof and a mosaic-like tympanum distinguish Memorial Church.
        for(const side of [-1,1]) {const slab=block(church,'Memorial Church red tile roof',20,.32,22.5,side*9,19,0,roof);slab.rotation.z=-side*.28;}
        // Three recessed-looking arched portals with sandstone archivolts.
        // The real building remains a solid exterior volume behind them.
        const doorShape=new THREE.Shape();doorShape.moveTo(-2.65,0);doorShape.lineTo(2.65,0);
        doorShape.lineTo(2.65,5.4);doorShape.absarc(0,5.4,2.65,0,Math.PI,false);doorShape.lineTo(-2.65,0);
        const doorGeometry=new THREE.ShapeGeometry(doorShape), archGeometry=new THREE.TorusGeometry(2.78,.22,8,24,Math.PI);
        const darkDoor=new THREE.MeshStandardMaterial({color:0x4b4640,roughness:.94});
        for(const x of [-9,0,9]) {
            const portal=new THREE.Mesh(doorGeometry,darkDoor);portal.name='Memorial Church arched portal';
            portal.position.set(x,.08,11.16);portal.userData.noCollision=true;church.add(portal);
            const arch=new THREE.Mesh(archGeometry,stone);arch.name='Memorial Church stone arch';
            arch.position.set(x,5.4,11.3);arch.userData.noCollision=true;church.add(arch);
            for(const side of [-1,1]) block(church,'Memorial Church arch pier',.40,5.5,.35,x+side*2.78,2.75,11.3,stone);
            block(church,'Memorial Church double-door seam',.10,4.8,.12,x,2.4,11.29,stone);
        }
        // Deep blue rose window, light sandstone surround, and radial muntins.
        const roseGlass=new THREE.Mesh(new THREE.CircleGeometry(2.1,24),new THREE.MeshStandardMaterial({color:0x45616a,roughness:.55}));
        roseGlass.name='Memorial Church stained glass';roseGlass.position.set(0,10.35,11.22);roseGlass.userData.noCollision=true;church.add(roseGlass);
        const rose=new THREE.Mesh(new THREE.TorusGeometry(2.35,.25,10,24),stone);rose.name='Memorial Church rose window';rose.position.set(0,10.35,11.3);rose.userData.noCollision=true;church.add(rose);
        for(let i=0;i<8;i++){const spoke=block(church,'Rose window tracery',.12,4.1,.12,0,10.35,11.34,stone);spoke.rotation.z=i*Math.PI/8;}
        // A sandstone gable and a triangular, gold-toned mosaic form the
        // unmistakable silhouette of the church in historic reference photos.
        const gableShape=new THREE.Shape();gableShape.moveTo(-15,0);gableShape.lineTo(15,0);gableShape.lineTo(0,6.8);gableShape.closePath();
        const gable=new THREE.Mesh(new THREE.ShapeGeometry(gableShape),stone);gable.name='Memorial Church gable';gable.position.set(0,16.8,11.15);gable.userData.noCollision=true;church.add(gable);
        const mosaic=new THREE.Mesh(new THREE.PlaneGeometry(28,6.5),new THREE.MeshBasicMaterial({map:createChurchMosaic(),transparent:true,depthWrite:false,side:THREE.DoubleSide}));
        mosaic.name='Memorial Church mosaic';mosaic.position.set(0,20.05,11.32);mosaic.userData.noCollision=true;church.add(mosaic);
        block(church,'Church gable cross',.32,2.4,.25,0,24.2,11.25,stone);
        block(church,'Church gable crossbar',1.4,.32,.25,0,24.35,11.25,stone);
        for(const side of [-1,1]) {block(church,'Church facade pier',2.4,17,2,side*16.8,8.5,10.2,stone);}
        area.add(church);
        // Double rows of low arcades are open on the courtyard side; solid
        // building backs sit behind them so walkers can explore the porticos.
        for(const side of [-1,1]) {
            const back=block(area,'Quad sandstone building',15,8,90,side*70,4,63,stone,false);
            back.userData.noCollision=false;
            block(area,'Quad red tile roof',19,.6,91,side*68,8.35,63,roof);
            const posts=new THREE.InstancedMesh(new THREE.CylinderGeometry(.48,.55,6,8),stone,10);
            posts.name='Stanford arcade columns'; const dummy=new THREE.Object3D();
            for(let i=0;i<10;i++){dummy.position.set(side*58,3,22+i*9);dummy.updateMatrix();posts.setMatrixAt(i,dummy.matrix);}posts.instanceMatrix.needsUpdate=true;area.add(posts);
            const arches=new THREE.InstancedMesh(new THREE.TorusGeometry(4.3,.32,6,20,Math.PI),stone,9);
            arches.name='Stanford sandstone arches';arches.userData.noCollision=true;
            for(let i=0;i<9;i++){dummy.position.set(side*58,6,26.5+i*9);dummy.rotation.set(0,Math.PI/2,0);dummy.updateMatrix();arches.setMatrixAt(i,dummy.matrix);}arches.instanceMatrix.needsUpdate=true;area.add(arches);
        }
        const sign=createSign({title:'STANFORD MAIN QUAD',subtitle:'Memorial Church · Hoover Tower',preset:'civic',width:4.2,height:.85,postHeight:1.5});
        sign.position.set(-13,0,112); area.add(sign);
    }
    createTower() {
        const group=new THREE.Group();group.position.set(HOOVER_LOCAL.x,this._towerLevel,HOOVER_LOCAL.z);group.name='Hoover Tower';
        this.mark(group,'Hoover Tower','Stanford’s 285-foot Hoover Tower rises east of the Main Quad.');
        const body=this.buildings.createBuilding({style:'campusConcrete',width:13,depth:13,height:72,floors:12,color:0xc2af8d,seed:'stanford-hoover'});
        group.add(body);
        const stone=new THREE.MeshStandardMaterial({color:0xc1ad87,roughness:.92});
        const tile=new THREE.MeshStandardMaterial({color:0xa5533b,roughness:.9});
        const upper=new THREE.Mesh(new THREE.BoxGeometry(15,6,15),stone);upper.position.y=75;group.add(upper);
        const gallery=new THREE.Mesh(new THREE.BoxGeometry(11,8,11),stone);gallery.position.y=82;group.add(gallery);
        const dome=new THREE.Mesh(new THREE.SphereGeometry(6.5,16,8,0,Math.PI*2,0,Math.PI/2),tile);dome.name='Hoover Tower tile dome';dome.position.y=86;group.add(dome);
        this.group.add(group);
    }
    createPaths() {
        const from=axisPoint(0,112), to={x:HOOVER_LOCAL.x-12,z:HOOVER_LOCAL.z+12};
        const segments=[[from,{x:120,z:-105}],[{x:120,z:-105},{x:230,z:-100}],[{x:230,z:-100},to]];
        const points=[], indices=[];
        for(const [a,b] of segments){const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),nx=-dz/len*2,nz=dx/len*2,steps=Math.ceil(len/3);let prev=-1;
            for(let i=0;i<=steps;i++){const t=i/steps,x=a.x+dx*t,z=a.z+dz*t,index=points.length/3;for(const side of [-1,1]){const px=x+nx*side,pz=z+nz*side;points.push(px,this.getTerrainHeight(px,pz)+.1,pz);}if(prev>=0)indices.push(prev,prev+1,index,prev+1,index+1,index);prev=index;}}
        const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals();
        const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xc6bcaa,roughness:1,side:THREE.DoubleSide}));mesh.name='Walk to Hoover Tower';mesh.userData.noCollision=true;this.group.add(mesh);
    }
    createPalms() {
        const plantings=[];
        for(const side of [-1,1]) for(let z=160;z<=280;z+=24){const p=axisPoint(side*21,z);plantings.push({x:p.x,y:this.getTerrainHeight(p.x,p.z),z:p.z,species:'canaryDatePalm',height:13,seed:`stanford-palm-${side}-${z}`});}
        // Low oaks sit in the planted quadrangle beds and frame the view
        // without obstructing the central approach to Memorial Church.
        for(const side of [-1,1]) for(const z of [45,80]) {const p=axisPoint(side*35,z);plantings.push({x:p.x,y:this.getTerrainHeight(p.x,p.z),z:p.z,species:'coastLiveOak',height:8,seed:`stanford-quad-oak-${side}-${z}`});}
        this.group.add(this.trees.createForest(plantings,{cellSize:120}));
    }
    dispose(){this.trees.dispose();this.buildings.dispose();}
}
