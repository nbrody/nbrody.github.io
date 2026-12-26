import { esalen, refuge } from './springs.js';
import { Batch, lerp } from '../santaCruz/kit.js';
import { landmark } from '../santaCruz/landmark.js';

// Work in the local metres of each grid. The same geometry batch carries
// the masonry, roof tiles and architectural details in a single draw call.
function model(region,name,draw,replaces=[]) {
    const mark = landmark(name,replaces,(kit,materials,signs)=>{
        const b=new Batch();
        const update=draw(b,kit,signs);
        kit.group.add(b.mesh(materials.matte));
        return update;
    },512);
    return {...mark,region};
}
const tile='#a95332',plaster='#eee2c6',dark='#483530',sandstone='#caa77d';
function arch(b,x,y,z,r,h,color) {
    b.box(x,y,z,2*r,h,.09,color);
    for(let i=0;i<20;i++) {
        const u=(i+.5)/10-1;
        b.box(x+u*r,y+h,z,r*.102,r*Math.sqrt(1-u*u),.09,color);
    }
}

function mission(b,{footprint,field,solids}) {
    const f=footprint('w1251791840'), y=field.at(-1052,-1167);
    b.prism(f.p,y-4,y+8.9,sandstone,tile);
    solids.ring(f.p,y-5,y+9);
    b.at(-1053,y,-1168,2.015,q=>{
        q.gable(0,8.9,-25,51,14,3.8,tile,Math.PI/2,.53,sandstone);
        q.box(0,-3,-.9,14,12.5,2,sandstone);
        arch(q,0,0,.22,1.84,3.1,dark);
        for(let i=-6;i<=6;i++) q.box(i*.26,0,.32,.21,3.6,.09,'#794432');
        for(let j=0;j<8;j++) {
            const a=j*Math.PI/4;
            q.sphere(.82*Math.cos(a),7.05+.82*Math.sin(a),.23,.5,'#50392c',10);
        }
        q.sphere(0,7.05,.23,.91,'#352c26');
        for(const side of [-1,1]) {
            const x=side*7.15,h=side<0?15:11.4;
            q.box(x,-3,-1.5,4.8,h+3,5.8,sandstone);
            for(const level of [h-4.55,h-.4]) q.box(x,level,-1.5,5.12,.35,6.1,plaster);
            for(let i=0;i<4;i++) q.at(x,h-4.2,-1.5,i*Math.PI/2,w=>{
                const face=i%2?2.42:2.92;
                arch(w,0,.1,face,1.14,1.82,dark);
                w.cyl(0,.8,face+.2,.53,.23,.84,'#937346');
            });
            if(side<0) q.lathe([[2.4,0],[2.61,.88],[2.28,1.8],[1.1,2.7],[.2,3.4]],x,h,-1.5,24,'#c5aa7f');
            else q.hip(x,h,-1.5,4.9,5.9,1.3,tile);
        }
        q.box(0,12.3,-.22,.16,2.3,.16,dark);
        q.box(0,13.8,-.22,1.32,.16,.16,dark);
        for(const s of [-1,1]) for(let i=0;i<5;i++) {
            q.at(s*6.91,0,-8-i*7,s*Math.PI/2,v=>{
                v.box(-2,0,0,.7,8.9,1,sandstone);
                arch(v,0,4.2,.16,.63,1.74,dark);
            });
        }
    });
}

function hacienda(b,{footprint,solids,field}) {
    const f=footprint('w204773079'), y=field.at(-519,-4991);
    b.prism(f.p,y-4,y+4.75,plaster,tile);
    solids.ring(f.p,y-5,y+4.75);
    b.at(-524,y,-4999,.11,q=>{
        for(const [x,z,w,d] of [[-7,0,9,37],[5,-12,17,11],[-12,18,13,12],[-2,-23,12,11]]) {
            q.hip(x,4.73,z,Math.max(w,d),Math.min(w,d),1.68,tile,w<d?Math.PI/2:0,.48);
        }
        // A terracotta gallery faces the lawn between the wings.
        q.box(-3.45,-2,4,1.9,6.74,19,plaster);
        q.box(-1.65,-2,4,3.8,2.1,19,"#c4ad8d");
        q.box(-1.8,3.51,4,4.3,.26,19,tile);
        for(let i=0;i<6;i++) {
            const z=-4.8+3.48*i;
            q.cyl(-.12,-1,z,.24,.2,4.53,plaster);
            q.box(-.12,3.15,z,.67,.32,.67,plaster);
            q.box(-2.87,0,z,1,2.94,1.49,dark);
            q.box(-2.31,.76,z,.12,1.86,1.22,'#52676b');
        }
        for(let i=0;i<5;i++) q.box(4,-.8,4,4.5-i*.5,1+i*.16,4.5-i*.5,'#c3ad8b');
        q.cyl(4,.84,4,1.44,1.55,.25,'#a1876e',20);
        q.disc(4,1.11,4,1.39,'#538c91',20);
        q.cyl(4,1,4,.17,.1,.92,'#a1876e');
        q.cyl(4,1.9,4,.27,.74,.19,'#cab390',16);
    });
}

// Retain Highway 1's curved road deck and collision strip. Sample its actual
// centreline and deck elevations to suspend the two open concrete arch ribs.
function bridge(b,{world,field}) {
    const {q,y}=world.structures.bridges.find(r=>r.i===120270844);
    const lengths=[0], concrete='#c4bbac';
    for(let i=2;i<q.length;i+=2) lengths.push(lengths.at(-1)+Math.hypot(q[i]-q[i-2],q[i+1]-q[i-1]));
    const point=(s,side,drop)=>{
        const k=lengths.findIndex(t=>t>=s), i=2*k;
        const len=lengths[k]-lengths[k-1], t=(s-lengths[k-1])/len;
        return [lerp(q[i-2],q[i],t)+side*(q[i+1]-q[i-1])/len,
            lerp(y[k-1],y[k],t)-drop,lerp(q[i-1],q[i+1],t)-side*(q[i]-q[i-2])/len];
    };
    const mid=lengths.at(-1)*.45;
    for(const side of [-3.6,3.6]) {
        let last;
        for(let i=-32;i<=32;i++) {
            const t=i/32, s=mid+t*56;
            const p=point(s,side,3.4+40*t*t);
            if(last) b.beam(last,p,1.5,2.1,concrete,true);
            if(i%4===0) b.beam(p,point(s,side,.8),.92,1.28,concrete);
            if(i%8===0 && side<0) b.beam(p,point(s,-side,3.4+40*t*t),.94,1.28,concrete);
            last=p;
        }
        for(const ds of [-88,-72,-56,56,72,88,104]) {
            const [x,h,z]=point(mid+ds,side,.4), bottom=field.at(x,z)-3;
            const main=Math.abs(ds)===56, w=main?3.4:1.3;
            b.box(x,bottom,z,w,Math.max(.2,h-bottom)+(main?2.5:0),w,concrete);
            if(main) b.box(x,h+1.75,z,3.85,.64,3.85,'#e1d9c6');
        }
    }
}

function lightstation(b,{footprint,field,solids}) {
    const p=footprint('w255390082').p,y=field.at(286,341);
    b.prism(p,y-14,y+5.5,'#ad9c8c','#616967');
    solids.ring(p,y-16,y+5.5);
    b.at(286,y,341,.79,q=>{
        q.gable(0,5.5,0,21,11,2.15,'#595f61',Math.PI/2,.35,'#ab9980');
        for(let i=-2;i<=2;i++) {
            q.box(i*2.28,1.5,10.51,1.22,2.2,.22,plaster);
            q.box(i*2.28,1.68,10.66,.99,1.89,.12,'#405359');
        }
        const iron='#333c41';
        q.cyl(0,-4,10,3.6,3.1,13.8,'#a59886',12);
        q.cyl(0,9.8,10,3.46,3.46,.42,iron,16);
        q.cyl(0,10.22,10,2,2,3.2,'#abcfd3',12);
        for(let i=0;i<12;i++) q.at(0,10.2,10,i*Math.PI/6,v=>{
            v.cyl(0,0,2,.075,.075,3.32,iron);
            v.cyl(0,0,3.21,.055,.055,1.12,iron);
        });
        q.tube(Array.from({length:24},(_,i)=>[3.21*Math.cos(i*Math.PI/12),11.32,10+3.21*Math.sin(i*Math.PI/12)]),.075,iron,6,true);
        q.cyl(0,13.4,10,2.55,.09,1.71,iron,12);
        q.cyl(0,15,10,.12,.04,1.12,iron);
    });
}

function keyhole(b,{solids}) {
    // Rough sandstone piers and lintel framing the opening to the west.
    b.at(-2796,0,6848,.84,q=>{
        for(const s of [-1,1]) {
            for(let i=0;i<13;i++) {
                const x=s*(7.8+i*.62), y=4+2*Math.sin(i*2.6);
                q.sphere(x,y,2*Math.cos(i),5.3,'#78695c',7,1.35);
            }
        }
        for(let i=0;i<11;i++) q.sphere(-10+i*2,10.6+.87*Math.cos(i),0,4.6,i%2?'#706458':'#8c7a63',8,1.3);
    });
    for(const s of [-1,1]) solids.cylinder(-2796+6.7*s,6848-7.45*s,6,-4,12);
}

function falls(b,{field,group,THREE}) {
    // A lip over the last steep stretch of the creek. The six-metre elevation
    // raster rounds off the cliff, so carry the stream out over a stone shelf.
    const lip=field.at(4050,2427), bottom=field.at(4020,2427);
    for(let i=-6;i<=6;i++) {
        const z=2427+i*3.4, x=4043+2*Math.sin(i*2);
        b.sphere(x,lip-12,z,8.4,i%2?'#997962':'#b38c69',8,1.52);
    }
    b.tube([[4050,lip+.4,2427],[4042,lip+.36,2427],[4034,lip+.25,2427]],1.35,'#a7d8df');
    const stream=t=>[4034-14*t,lip+.3-(lip+.3-bottom)*t*t,2427+.7*t];
    for(let i=-3;i<=3;i++) {
        b.tube(Array.from({length:25},(_,j)=>{
            const [x,y,z]=stream(j/24);
            return [x+.27*Math.cos(i),y,z+i*(.33+j*.008)];
        }),.27,i%2?'#daedf0':'#b6dfe8',6);
    }
    for(let i=0;i<13;i++) b.sphere(4020+2*Math.sin(i*3),bottom,2428+Math.cos(i)*2,1.55,'#f4fbf7',7,.45);
    const drops=new THREE.InstancedMesh(new THREE.SphereGeometry(.16,5,4),
        new THREE.MeshBasicMaterial({color:0xffffff}),144);
    drops.frustumCulled=false;
    group.add(drops);
    const matrix=new THREE.Matrix4();
    return {update(dt,time,eye) {
        drops.visible=!eye || Math.hypot(eye.x-4020,eye.z-2427)<520;
        if(!drops.visible) return;
        for(let i=0;i<drops.count;i++) {
            const t=(i*.618+time*.46)%1,[x,y,z]=stream(t);
            matrix.makeTranslation(x-.34,y+.23*Math.sin(i),z+Math.sin(i*32)*(1.37+t));
            drops.setMatrixAt(i,matrix);
        }
        drops.instanceMatrix.needsUpdate=true;
    }};
}

export const marks = {
    carmel:[model('mission','Carmel Mission Basilica',mission,['w1251791840']),model('river','Refuge',refuge)],
    santaLucia:[model('hacienda','The Hacienda',hacienda,['w204773079'])],
    bixby:[model('rockyCreek','Bixby Creek Bridge',bridge)],
    pointSur:[model('lightstation','Point Sur Lighthouse',lightstation,['w255390082'])],
    bigSur:[model('pfeifferBeach','Keyhole Arch',keyhole)],
    mcWay:[model('falls','McWay Falls',falls),model('falls','Esalen Baths',esalen,['w256309207','w256309245'])]
};
