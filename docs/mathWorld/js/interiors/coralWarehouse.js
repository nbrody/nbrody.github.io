import * as THREE from 'three';
import { InteriorBase } from './interiorBase.js';

// Procedural paint and textiles. No personal media is needed at runtime.
function painted(w,h,draw) {
    const canvas=document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    draw(canvas.getContext('2d'),w,h);
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4;
    return new THREE.MeshStandardMaterial({map});
}

function mural(c,w,h) {
    c.fillStyle='#eaa430'; c.fillRect(0,0,w,h);
    const bands=['#bf3843','#fac038','#50ad91','#e5db86','#686ab6','#ef865d','#9ac1c4','#d94250','#f2c63c'];
    for(let j=0;j<bands.length;j++) {
        c.fillStyle=bands[j]; c.beginPath(); c.moveTo(0,h);
        for(let i=0;i<=900;i++) {
            const a=i/900*30;
            const wave=.12*Math.sin(a)+.084*Math.sin(a*2.17+j*.31)+.09*Math.sin(a*.48+j*.48);
            c.lineTo(i*w/900+32*Math.sin(a*1.4+j*.8),h*((j-.7)/8+wave));
        }
        c.lineTo(w,h); c.fill();
    }
}

function rug(c,w,h) {
    c.fillStyle='#773c35'; c.fillRect(0,0,w,h);
    const tones=['#e0ba88','#382e32','#bd7156','#eacb9f','#395054'];
    for(let i=0;i<8;i++) {
        c.strokeStyle=tones[i%5]; c.lineWidth=i===4?16:4;
        c.strokeRect(6+i*7,6+i*7,w-12-i*14,h-12-i*14);
    }
    for(let x=96;x<w-60;x+=80) for(let y=96;y<h-60;y+=80) {
        c.save(); c.translate(x,y); c.rotate(Math.PI/4);
        for(let i=0;i<5;i++) {
            const a=26-5*i;
            c.fillStyle=tones[(i+Math.floor(x/80)+Math.floor(y/80))%5];
            c.fillRect(-a,-a,2*a,2*a);
        }
        c.restore();
    }
}

export class CoralWarehouse extends InteriorBase {
    constructor(group) {
        super(group);
        this.name='375 Coral St · Warehouse with loft';
        this.spawnZ=5.6;
    }

    async generate() {
        const W=8, D=15, H=5.9, deck=2.88;
        const mat=color=>new THREE.MeshStandardMaterial({color});
        const plaster=mat('#eee8de'), concrete=mat('#98928b'), oak=mat('#a96a40'), timber=mat('#69402a');
        const ply=mat('#d3a776'), dark=mat('#282429'), steel=mat('#676467'), green=mat('#92aa4b');
        const matShadow=mat('#550e22'), velvet=mat('#84142b'), rust=mat('#b73c35'), sage=mat('#82a79c'), ivory=mat('#fff4db');
        const brass=mat('#c49141'), light=new THREE.MeshBasicMaterial({color:'#fff9e6'});
        const cube=new THREE.BoxGeometry(), batches=new Map();
        const solid=(x,y,z,w,h,d,m)=>{
            const mesh=new THREE.Mesh(cube,m);
            mesh.position.set(x,y,z); mesh.scale.set(w,h,d);
            this.group.add(mesh);
            return mesh;
        };
        const detail=(x,y,z,w,h,d,m,angle=0)=>{
            const t=new THREE.Matrix4().makeRotationZ(angle);
            t.scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z);
            if(!batches.has(m)) batches.set(m,[]);
            batches.get(m).push(t);
        };
        const drum=(x,y,z,r,h,m,turn=false)=>{
            const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,32),m);
            mesh.position.set(x,y,z);
            if(turn) mesh.rotation.x=Math.PI/2;
            mesh.userData.noCollision=true;
            this.group.add(mesh);
        };
        const panel=(x,y,z,w,h,m,rotation)=>{
            const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);
            mesh.position.set(x,y,z); mesh.rotation.y=rotation;
            mesh.userData.noCollision=true; this.group.add(mesh);
            return mesh;
        };
        this.group.add(this._buildFloor(W,D,concrete),this._buildCeiling(W,D,H,timber),
            ...['N','E','W'].map(side=>this._buildWall(side,W,D,H,plaster)),
            this._buildWallWithDoorway('S',W,D,H,plaster,2.2,3.2),
            this._buildExitPortal({name:'Exit to 375 Coral St',signText:'EXIT',z:7.26,rotY:Math.PI}));
        this._addRoomLighting({height:5.35,points:[{x:-1,z:4},{x:-1,z:-3},{x:2.7,z:0}],
            ambientIntensity:.8,pointIntensity:36});
        this._addRoomLighting({height:2.7,points:[{x:2.4,z:3.7},{x:2.4,z:-2.4}],
            color:0xffcca4,ambientIntensity:0,pointIntensity:12});

        // Timber ceiling and paired fluorescent tubes, with a roll-up shutter at the entrance.
        for(let i=0;i<26;i++) detail(0,H-.11,-7.3+i*.58,W,.22,.1,i%5?timber:oak);
        for(const x of [-2.52,.1,2.76]) for(const z of [-5.5,-1.9,1.7,5.3]) {
            for(const s of [-1,1]) {
                detail(x,H-.34,z+s*.72,.018,.37,.018,steel);
                detail(x+s*.059,H-.56,z,.066,.058,1.94,light);
            }
            detail(x,H-.5,z,.24,.07,2,steel);
        }
        for(let i=0;i<14;i++) detail(-.65,4.02+i*.112,7.35,4.7,.102,.1,steel);
        for(const x of [-3,1.71]) detail(x,2.72,7.29,.1,5.44,.13,steel);

        // Narrow longitudinal loft to the right of the roll-up door.
        solid(2.55,deck-.09,-.72,2.9,.18,13.36,oak);
        detail(1.14,deck-.2,-.72,.16,.25,13.36,timber);
        for(let i=0;i<28;i++) detail(2.55,deck-.21,-7.23+.48*i,2.9,.19,.086,timber);
        for(const z of [-4.94,-1.4,2.1,5.8]) solid(1.22,deck/2,z,.15,deck,.15,oak);
        solid(1.16,deck+.56,.51,.12,1.12,10.9,plaster);
        solid(2.55,deck+.56,5.93,2.9,1.12,.12,plaster);
        detail(1.16,deck+1.14,.51,.16,.064,10.95,oak);
        detail(2.55,deck+1.14,5.93,2.9,.064,.16,oak);
        for(let j=0;j<9;j++) detail(1.16,4.85,-4.87+j*1.33,.1,1.78,.13,oak);
        for(const z of [-2.6,.9,4.4]) {
            solid(3.44,deck+.84,z,.95,.08,2.65,ply);
            for(const s of [-1,1]) solid(3.44,deck+.4,z+s*1.18,.84,.8,.08,timber);
            detail(3.57,deck+.94,z,.55,.13,1.22,ivory);
        }
        solid(3.37,deck+.43,-4.57,1.05,.86,1.18,green);
        for(const z of [-2.9,2.8]) {
            detail(2.23,deck+.36,z,.92,.09,.88,ply);
            detail(2.23,deck+.18,z,.1,.36,.1,steel);
        }

        for(let i=0;i<12;i++) detail(1.24+i*.235,deck+.004,-.72,.007,.008,13.3,timber);
        for(const z of [-3.7,2.3]) detail(2.6,5.12,z,.18,.05,4.12,light);
        detail(1.72,1.93,5.83,.86,.6,.055,oak);
        detail(1.72,2.45,5.83,.05,.54,.05,timber);

        // Stair runs across the back wall. The slot in the parapet lines up with its landing.
        const start=-2.8, run=.245, rise=deck/16, slope=Math.atan2(rise,run);
        for(let i=0;i<16;i++) {
            const x=start+(i+.5)*run, y=(i+1)*rise;
            solid(x,y-.052,-6.2,run+.003,.104,1.75,oak);
            detail(x-run/2,y-.09,-6.2,.035,.18,1.75,timber);
        }
        const span=Math.hypot(16*run,deck);
        for(const z of [-7.04,-5.36]) {
            solid(-.84,deck/2+.54,z,span+.04,.96,.11,plaster).rotation.z=slope;
            detail(-.84,deck/2+1.04,z,span+.04,.085,.15,oak,slope);
            detail(-.84,deck/2-.06,z,span+.04,.15,.15,timber,slope);
        }
        solid(1.15,deck+.52,-5.15,.12,1.04,.48,plaster);

        // Painted left wall and a patchwork of vintage rugs.
        const paint=painted(1536,384,mural), textile=painted(512,752,rug);
        panel(-3.845,.94,3.5,7.84,1.84,paint,Math.PI/2);
        panel(-3.845,1.66,-1.51,2.2,3.26,paint,Math.PI/2);
        for(const [x,z,w,d] of [[-1.29,3.1,3.7,3.65],[-1.26,-.63,4.45,3.66],[.48,-3.92,4.5,2.76]]) {
            panel(x,.013,z,w,d,textile,0).rotation.x=-Math.PI/2;
        }
        for(const [z,m] of [[1.33,rust],[-.06,sage],[-1.59,concrete]]) {
            solid(-3.2,.29,z,1.06,.55,1.21,m);
            solid(-3.63,.78,z,.25,.68,1.19,m);
            for(const s of [-1,1]) detail(-3.18,.61,z+s*.52,1.13,.32,.21,m);
            detail(-3.4,.77,z,.25,.44,.6,m===rust?sage:ply,-.19);
        }
        solid(-1.5,.38,-.45,1.05,.12,1.86,oak);
        for(const z of [-1.1,.2]) detail(-1.5,.19,z,.85,.38,.09,timber);

        // Paint table and café counter near the door.
        solid(-2.45,.95,4.03,2.48,.11,1.24,timber);
        for(const x of [-3.53,-2.48,-1.37]) solid(x,.45,4.03,.085,.9,1.17,ply);
        detail(-2.45,.11,4.03,2.24,.08,1.14,ply);
        for(let i=0;i<7;i++) {
            const x=-3.38+i*.29,z=4.1+.29*Math.sin(i*4);
            drum(x,1.12,z,.104,.23,ivory);
            drum(x,1.24,z,.096,.015,[rust,green,brass,sage][i%4]);
            detail(x,1.32,z,.024,.34,.02,oak,.24);
        }
        solid(2.85,.5,4.54,1.86,1,.88,oak);
        detail(2.85,1.03,4.54,2.04,.1,1.06,ply);
        for(let i=0;i<5;i++) drum(2.28+i*.25,1.16,4.72,.078,.16,ivory);
        const menu=painted(512,340,(c,w,h)=>{
            c.fillStyle='#e9d4ad'; c.fillRect(0,0,w,h);
            c.fillStyle='#493328'; c.textAlign='center'; c.font='italic 54px Georgia';
            c.fillText('Consent Café',w/2,78); c.font='32px Georgia';
            ['Espresso   ·   Latte','Cold brew   ·   Chai','Cookies   ·   Brownies'].forEach((s,i)=>c.fillText(s,w/2,160+i*60));
        });
        panel(1.72,1.93,5.9,.79,.53,menu,0);

        // Pleated curtain backdrop, star lanterns and the compact performance setup.
        for(let i=0;i<94;i++) {
            const x=-2.01+.063*i, h=Math.min(2.59,Math.max(.15,(x-start)*rise/run-.12));
            detail(x,h/2,-5.23+.04*Math.sin(i),.07,h,.09,i%3?velvet:matShadow);
        }
        for(let i=0;i<112;i++) detail(3.82+.045*Math.sin(i),1.31,-5.1+.079*i,.11,2.62,.086,i%3?velvet:matShadow);
        for(const z of [-3.62,1.39,4.84]) {
            for(let i=0;i<4;i++) {
                const ray=new THREE.Mesh(new THREE.OctahedronGeometry(1),rust);
                ray.scale.set(.13,.39,.09); ray.rotation.x=i*Math.PI/4;
                ray.rotation.y=-.18; ray.position.set(.94,deck+.52,z);
                ray.userData.noCollision=true; this.group.add(ray);
            }
        }
        solid(1.88,.91,-3.44,2.03,.15,.54,dark);
        for(let i=0;i<36;i++) {
            const x=.93+i*.054;
            detail(x,1,-3.34,.051,.042,.28,ivory);
            if(![2,6].includes(i%7)) detail(x+.026,1.04,-3.41,.032,.05,.16,dark);
        }
        for(const s of [-1,1]) detail(1.88,.45,-3.44,.066,1.43,.09,steel,s*.93);
        drum(-.15,.44,-4.16,.43,.6,dark,true);
        drum(-.15,.44,-3.85,.37,.025,ivory,true);
        for(const x of [-.78,.5]) {
            detail(x,.3,-4.24,.04,.6,.04,steel);
            drum(x,.74,-4.24,.245,.35,rust);
            drum(x,.92,-4.24,.25,.025,ivory);
            drum(x,1.28,-4.55,.33,.035,brass);
            detail(x,.64,-4.55,.027,1.28,.027,steel);
        }
        for(const x of [-1.76,3.16]) {
            solid(x,1.59,-3.85,.48,.71,.45,dark);
            detail(x,.63,-3.85,.054,1.26,.054,steel);
            drum(x,1.54,-3.61,.173,.04,steel,true);
        }
        for (const [m,transforms] of batches) {
            const mesh=new THREE.InstancedMesh(cube,m,transforms.length);
            transforms.forEach((t,i)=>mesh.setMatrixAt(i,t));
            mesh.userData.noCollision=true;
            this.group.add(mesh);
        }
    }
}
