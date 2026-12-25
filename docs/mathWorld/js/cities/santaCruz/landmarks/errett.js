import { Batch } from '../kit.js';
import { circle } from '../addresses.js';
import { sash, entry } from './addresses.js';

// Alternative 2, 111 Errett Circle. Bearings and dimensions estimated from
// landscape sheet L1. The detached houses are illustrative, not approved designs.
const [cx,cz]=circle;
const lotBearings=[98,130,163,196,226,255,285,316,346,13];
const paints=['#e8d3a0','#a9b7a2','#e2b091','#b0c3cb','#e9e1cb'];
const trim='#f6f0db', path='#cfbf9e';
const radial=(bearing,r)=>[cx+r*Math.sin(bearing*Math.PI/180),cz-r*Math.cos(bearing*Math.PI/180)];
function disk(x,z,r) {
    return Array.from({length:80},(_,i)=>[x+r*Math.cos(i*Math.PI/40),z+r*Math.sin(i*Math.PI/40)]).flat();
}

export function gardenDecals() {
    const patches=[];
    const fill=(p,color)=>patches.push({p,draw:'fill',color});
    const stroke=(p,w,color=path)=>patches.push({p,draw:'stroke',w,color,cap:'round'});
    fill(disk(cx,cz,50.3),'#97a268');
    stroke(disk(cx,cz,47.8),1.6);
    fill(disk(cx,cz,16.5),'#77894b');
    fill(disk(cx,cz,14.6),path);
    fill(disk(cx,cz+8.6,6),'#86ab55');
    stroke([cx,cz+13,cx,cz+54],3.3);
    for(const a of lotBearings) {
        stroke([...radial(a,15),...radial(a,47)],1.3);
        stroke([...radial(a+5,37),...radial(a+5,53)],3.25,'#beb7a7');
        stroke([...radial(a-14,17),...radial(a-14,46)],.5,'#596e3c');
    }
    stroke([cx+9,cz-9,cx+38,cz-38],4.8,'#c6bfb0');
    return patches;
}

function house(b,x,y,z,angle,w,d,wall,index,condo=false) {
    const roof=index%2?'#6f716a':'#7d756c', door=index%2?'#854436':'#3a5c64';
    const h=condo?5.75:5.34, side=index%2?1:-1;
    b.at(x,y,z,angle,q=>{
        q.box(0,-2,0,w,h+2,d,wall);
        q.gable(0,h,0,w,d,1.44,roof,0,.32,wall);
        const bay=side*w*.21;
        q.box(bay,2.87,d/2+.38,w*.43,h-2.87,1.1,wall);
        q.gable(bay,h,d/2-.13,2.37,w*.43,.86,roof,Math.PI/2,.19,wall);
        sash(q,bay,3.44,d/2+.97,1.91,1.35);
        sash(q,-bay,3.51,d/2,1.83,1.19);
        q.box(0,2.73,d/2+.58,w*.94,.15,1.45,trim);
        q.box(0,-.49,d/2+.6,w*.92,.53,1.43,'#aba38f');
        for(const s of [-1,1]) {
            q.box(s*w*.42,0,d/2+1.17,.15,2.76,.15,trim);
            q.at(s*w/2,0,0,s*Math.PI/2,r=>{
                for(const k of [-.25,.25]) for(const t of [.87,3.58]) sash(r,d*k,t,0,1.33,1.16);
            });
        }
        entry(q,-bay,d/2,door);
        sash(q,bay,.75,d/2,2.08,1.42);
        q.at(0,0,-d/2,Math.PI,r=>{
            for(const s of [-1,1]) for(const t of [.87,3.58]) sash(r,s*w*.23,t,0,1.64,1.26);
        });
    });
}

export function buildCircle({field,group,solids,world},materials,signs) {
    const b=new Batch(), ground=(x,z)=>field.at(x,z);
    const add=(x,z,angle,w,d,color,i,condo)=>{
        const y=ground(x,z)+.22;
        house(b,x,y,z,angle,w,d,color,i,condo);
        solids.box(x,z,w,d,angle,y-2,y+5.7);
    };
    lotBearings.forEach((a,i)=>{
        const [x,z]=radial(a,32);
        add(x,z,Math.PI-a*Math.PI/180,10+(i%3)*.5,13,paints[i%paints.length],i,false);
    });
    // Identical three-unit rows face one another across the northeast lane.
    for(const side of [-1,1]) for(let i=0;i<3;i++) {
        const u=21+i*8.4, v=side*7.2;
        add(cx+(u+v)*Math.SQRT1_2,cz+(v-u)*Math.SQRT1_2,Math.PI/4+(side>0?Math.PI:0),
            8.34,9.2,side>0?'#b9c9ce':'#edd9a6',i,true);
    }
    // Orchard, raised beds, a covered common table and southern pedestrian path.
    for(let i=0;i<32;i++) {
        const a=i*11.25+6;
        if(a>171 && a<189 || a>32 && a<57) continue;
        const [x,z]=radial(a,45), y=ground(x,z);
        b.cyl(x,y-.25,z,.22,.13,3.7,'#725641');
        b.sphere(x,y+4,z,2.22,['#788341','#776080','#98704f','#587944'][Math.floor(a/90)],10,1.17);
        solids.cylinder(x,z,.2,y,y+3);
    }
    for(let i=0;i<18;i++){
        const x=cx+(i<12?-10+2.25*(i%4):3.5), z=cz+(i<12?-7+3.4*Math.floor(i/4):19+3.8*(i-12));
        const y=ground(x,z);
        b.box(x,y-.22,z,1.48,.65,2.77,'#925e40',.33);
        b.box(x,y+.44,z,1.28,.08,2.56,'#583627',.33);
        for(let j=-1;j<=1;j++) b.sphere(x+j*.27,y+.54,z+j*.79,.52,j?'#697f42':'#84a358',8,.65);
    }
    const px=cx+4,pz=cz-5,y=ground(px,pz);
    b.at(px,y,pz,Math.PI/4,q=>{
        for(const x of [-4,4]) for(const z of [-2.4,2.4]) q.box(x,-.55,z,.23,3.52,.23,'#79533f');
        q.hip(0,2.95,0,8.6,5.4,1.4,'#6c7b72');
        for(const z of [-1,1]) q.box(0,.36,z,5.1,.17,.43,'#946343');
        q.box(0,.82,0,5.1,.15,1.2,'#ab7651');
        for(const x of [-2,2]) q.box(x,-.15,0,.16,1,2.2,'#65432f');
    });
    const sx=cx+2.4,sz=cz+40,sy=ground(sx,sz);
    b.box(sx,sy-.4,sz,.17,2.14,.17,'#664733');
    signs.board('ERRETT CIRCLE   /   PLAN 2',sx,sy+1.6,sz+.12,3.4,.47,0,{bg:'#30594e',px:46});
    world.addPlace({name:'Errett Circle · Alternative 2',x:sx,y:sy+1.5,z:sz,radius:10,
        description:'A proposed neighborhood around a shared garden. The city plan sets out ten detached lots and six condos. The individual houses here are illustrative.'});
    group.add(b.mesh(materials.matte));
}
