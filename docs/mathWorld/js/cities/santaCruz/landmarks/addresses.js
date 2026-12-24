import { Batch, shade } from '../kit.js';
import { addresses, front, circle } from '../addresses.js';
import { landmark } from '../landmark.js';
import { regions } from '../regions.js';
import { regionAt } from '../../../city/regions.js';

const glass = '#445e68', ivory = '#eee8da';

export function sash(b,x,y,z,w,h,trim=ivory) {
    b.box(x,y,z,w+.15,h+.15,.14,trim);
    b.box(x,y+.075,z+.07,w,h,.07,glass);
    b.box(x,y+.075,z+.11,.055,h,.04,trim);
    b.box(x,y+h*.61,z+.11,w,.045,.04,trim);
    b.box(x,y-.025,z+.07,w+.23,.08,.23,trim);
}

export function entry(b,x,z,color,trim=ivory) {
    b.box(x,0,z,1.26,2.36,.17,trim);
    b.box(x,0,z+.08,1.04,2.24,.10,color);
    b.box(x,1.33,z+.14,.75,.65,.04,glass);
    for (const s of [-1,1]) b.box(x+s*.21,.2,z+.14,.34,.96,.04,shade(color,.74));
    b.sphere(x+.38,1.04,z+.22,.055,'#deb675');
    b.box(x,-.17,z+.26,1.65,.21,.64,'#b4a893');
}

function balcony(b,x,w,y,trim) {
    b.box(x,y,.75,w,.19,1.65,trim);
    b.box(x,y+1.2,1.51,w,.09,.13,trim);
    for(let i=0;i<=Math.ceil(w/.15);i++) b.box(x-w/2+i*w/Math.ceil(w/.15),y,1.51,.048,1.2,.055,trim);
    for(const side of [-1,1]) b.box(x+side*(w/2-.11),-.45,1.45,.19,y+1.65,.2,trim);
}

function panels(b,x,w,color) {
    b.box(x,0,.07,w,2.55,.1,color);
    for(let i=1;i<7;i++) b.box(x,i*.37,.13,w,.024,.025,shade(color,.62));
}

function facade(b,a,h) {
    const {width:w,trim,wall,accent,door,id,roof}=a;
    const window=(x,y,width=1.45)=>sash(b,x,y,.09,width,1.25,trim);
    b.box(0,-.55,.02,w,.6,.16,shade(wall,.67));
    b.box(0,h-.16,.06,w+.28,.19,.3,trim);
    if(a.height) return streetFront(b,a,h);
    if (id==='coral') {
        for(let i=-40;i<=42;i+=7) b.box(i,-.65,.08,.38,h+.65,.28,trim);
        b.box(0,3.3,.09,87,.35,.22,trim);
        b.box(0,0,.08,87,.32,.24,trim);
        for(let i=-35;i<7;i+=7) panels(b,i+2,3.85,'#aab9af');
        b.box(door,2.55,.55,2.5,.15,1.3,trim);
    } else if (id==='thirtieth') {
        for(let x=-w/2;x<w/2;x+=.18) b.box(x,0,.03,.032,h,.055,shade(wall,.77));
        panels(b,-2.8,4.9,'#777e81'); panels(b,3.4,3.65,'#858b8c');
        for(const x of [-2.83,2.83]) { window(x,3.43,2.7); balcony(b,x,5.35,2.83,trim); }
    } else if (id==='phelan') {
        b.box(0,-.75,.6,3.25,h+.97,1.4,wall);
        b.gable(0,h+.22,.46,2.4,3.4,.72,roof,Math.PI/2,.23,wall);
        for(const s of [-1,1]) {
            b.box(s*.48,3.6,1.33,.47,.99,.1,'#342824');
            window(3.7*s,.93,1.8); window(s*3.7,3.54,1.4);
            b.cyl(s*1.22,-.5,1.53,.18,.18,2.9,wall);
        }
        for(let i=0;i<20;i++){
            const t=Math.PI*(i+.5)/20;
            b.box(1.2*Math.cos(t),2.12+.59*Math.sin(t),1.33,.21,.19,.33,wall);
        }
        b.box(0,0,1.31,2.21,2.35,.08,'#54352a');
        for(let i=0;i<4;i++) b.box(0,-.18*(i+1),2.1+i*.34,2.55,.18,.43,'#d3b195');
        entry(b,door,1.42,accent,'#67422e');
        return;
    } else if (id==='clay') {
        // Broad paired windows to the left and a white porch over a brick plinth.
        for(const x of [-1.65,-.37]) window(x,.68,1.1);
        b.box(0,-.52,.28,w,.55,.68,'#975945');
        b.hip(0,2.8,.67,w,1.65,.52,roof);
        for(const x of [-2.2,.2,2.22]) b.cyl(x,0,1.3,.11,.095,2.8,ivory);
        window(-1.13,3.4,1.65); window(1.37,3.4,1.05);
        for(let i=0;i<3;i++)b.box(1.87+i*.23,1.19,.16,.19,.25,.12,'#282d34');
    } else if (id==='firstAve') {
        panels(b,-1.17,3.42,'#596669'); balcony(b,-.2,6.16,2.65,trim);
        window(-1.47,3.11,2.15); window(1.54,3.11);
    } else {
        for(let y=.17;y<h-.25;y+=.22) b.box(0,y,.032,w,.015,.06,shade(wall,.72));
        const positions = {
            prospectCt:[-7,-4,-1,4,7], prospectHeights:[-5,1.2,4.7],
            poplar:[-1.55,.17], almar:[-4.1,-1.97,.42,4.5]
        };
        for (const x of positions[id]) window(x,.84,id==='poplar'?1.16:1.58);
        if (id==='prospectCt') {
            balcony(b,0,14,2.62,'#66503d');
            for (let i=-6;i<=6;i+=3) window(i,3.05,1.98);
        } else {
            b.box(door,2.48,.52,2.6,.13,1.34,trim);
            for(const s of [-1,1]) b.box(door+s*1.1,-.46,1.03,.13,3,.13,trim);
        }
        if (id==='almar') {
            for(let i=0;i<19;i++) b.box(-5.7+i*.22,-.55,2.4,.21,1.98,.12,'#80634d');
            for(let i=0;i<8;i++) b.sphere(-4.5+i*.76,.3,2.95,.54,i%2?'#718242':'#9b9b59',8,.86);
        }
    }
    entry(b,door,.18,accent,trim);
}

function build(a,{group,footprint,field,world,solids},materials,signs) {
    const f=footprint(a.building), b=new Batch();
    const double=['prospectCt','thirtieth','clay','firstAve','phelan'].includes(a.id);
    const h=a.height ?? (double?5.55:a.id==='coral'?4.28:3.04);
    const [x,z]=front(a,a.door,.5), y=field.at(x,z)+.12;
    b.prism(f.p,Math.min(y,f.y)-2.5,y+h,a.wall,a.roof);
    solids.ring(f.p,Math.min(y,f.y)-3,y+h,true);
    for(const [cx,cz,w,d,r] of a.flat ? [] : f.R || []) {
        const rise=Math.min(d*.015,Math.max(.58,f.t-f.y-h));
        if(['clay','almar','thirtieth','firstAve'].includes(a.id)) b.hip(cx/10,y+h,cz/10,w/10,d/10,rise,a.roof,-r,.24);
        else b.gable(cx/10,y+h,cz/10,w/10,d/10,rise,a.roof,-r,.27,a.wall);
    }
    // Continue the window rhythm along side and rear walls.
    for(let i=0;i<f.p.length;i+=2) {
        const j=(i+2)%f.p.length, dx=f.p[j]-f.p[i], dz=f.p[j+1]-f.p[i+1], len=Math.hypot(dx,dz);
        const rot=Math.atan2(dz,-dx);
        if(Math.cos(rot-a.angle)>.8 || a.id==='coral') continue;
        const count=Math.floor(len/3.45);
        b.at(f.p[j],y,f.p[j+1],rot,q=>{
            if(['evansHall','webster','catalinaNorth'].includes(a.id)) {
                q.at(len/2,0,0,0,side=>towerWall(side,a,len,h));
                return;
            }
            for(let k=0;k<count;k++) for(let floor=0;floor<(a.floors ?? (double?2:1));floor++)
                sash(q,(k+.5)*len/count,.92+floor*(a.height ? h/a.floors : 2.63),.04,1.28,1.14,a.trim);
        });
    }
    b.at(a.x,y,a.z,a.angle,q=>facade(q,a,h));
    const tower=['evansHall','webster','catalinaNorth'].includes(a.id);
    const depth=tower?1.32:a.id==='phelan'?1.65:.4;
    const [sx,sz]=front(a,a.door,depth);
    const labels={webster:'1717 WEBSTER', evansHall:'EVANS HALL', catalinaNorth:'SANTA CATALINA NORTH'};
    signs.board(labels[a.id] || a.name.split(' ')[0],sx,y+(tower?3.06:2.46),sz,tower?4.6:.63,tower ? .63 : .23,a.angle,{bg:a.accent,fg:'#fff',px:32});
    group.add(b.mesh(materials.matte));
    world.addPlace({name:a.name,x:sx,z:sz,y:y+1.12,verb:'Enter',radius:6.6,interiorId:a.id,type:'entrance'});
}

export const homes=addressModels(addresses,regions);
export function addressModels(list,regions) {
    return list.map(a=>({
        ...landmark(a.name,a.id==='webster' ? [a.building,'w693595312','w693595309'] : [a.building],(...args)=>build(a,...args),256),
        region:regionAt(regions,a.x,a.z).id
    }));
}

export const clearEntrances = trees => clearPaths(trees,addresses,true);
export function clearPaths(trees,list,clearCircle=false) {
    let n=0;
    const keys=['x','z','h','r','sp','seed'];
    const paths=list.map(a=>front(a,a.door,3.6));
    for(let i=0;i<trees.n;i++){
        const x=trees.x[i],z=trees.z[i];
        if(clearCircle && (x-circle[0])**2+(z-circle[1])**2<50**2 || paths.some(([u,v])=>Math.abs(u-x)<4 && Math.abs(v-z)<4)) continue;
        if(n!==i) for(const k of keys) trees[k][n]=trees[k][i];
        n++;
    }
    for(const k of keys) trees[k]=trees[k].subarray(0,n);
    trees.n=n;
    return trees;
}

function towerWall(b,a,w,h) {
    const cal = a.id==='evansHall', dorm = a.id==='catalinaNorth';
    const count = Math.max(1,Math.round(w/(cal?3.12:dorm?3.4:2.1))), step=w/count;
    for(let i=0;i<a.floors;i++) {
        const y=i*h/a.floors, height=h/a.floors;
        b.box(0,y+.35,.1,w,height*(cal ? .48 : .68),.19,cal?'#455152':dorm?'#657884':'#263942');
        b.box(0,y+height-.36,.18,w,.36,.42,a.trim);
    }
    for(let i=0;i<=count;i++) {
        const x=-w/2+i*step;
        b.box(x,0,.23,dorm ? .49 : .12,h,.19,a.trim);
        if(cal && i%4===2) b.box(x,0,.42,1.05,h+.55,.96,a.wall);
    }
    if(dorm) b.box(0,h-.44,0,w+.38,.7,.85,a.roof);
}

function streetFront(b,a,h) {
    const {id,width:w,door,accent,wall,trim,roof}=a;
    if(['evansHall','webster','catalinaNorth'].includes(id)) {
        towerWall(b,a,w,h);
        if(id==='webster') {
            b.box(0,0,.24,w,6,.5,'#363538');
            for(let i=0;i<6;i++) for(let j=0;j<2;j++) {
                const x=-16+i*2,y=.48+j*2;
                b.face([[x,y,.52],[x+2,y,.52],[x,y+2,.52]],(i+j)%2?'#d4d6cf':'#828688');
                b.face([[x+2,y,.52],[x+2,y+2,.52],[x,y+2,.52]],i%3?'#aeaead':'#f2efe4');
                b.sphere(x+.5,y+.52,.54,.11,'#212326');
            }
        }
        b.box(0,0,.69,7.5,3.9,.56,'#233237');
        for(let i=-3;i<=3;i++) b.box(i,0,.98,.08,3.6,.12,trim);
        b.box(0,3.7,1.3,8.4,.24,3.2,trim);
        // Paired glass leaves, metal stiles and a continuous transom.
        const metal = id==='webster' ? '#b59064' : '#acb6b3';
        for(const s of [-1,1]) {
            b.box(s*.64,0,1.07,1.28,2.58,.13,metal);
            b.box(s*.64,.18,1.15,1.16,2.32,.06,'#354d56');
            b.box(s*.64,.92,1.2,1.16,.07,.05,metal);
            b.box(s*.18,.77,1.23,.045,.7,.08,metal);
            b.box(s*2.44,.14,1.06,2.18,2.37,.06,'#405862');
            b.box(s*2.44,0,1.1,.08,2.55,.06,metal);
        }
        b.box(0,2.53,1.1,7.45,.09,.12,metal);
        b.box(0,-.25,1.46,7.7,.28,1.42,'#afa798');
        return;
    }
    if (id==='seville') {
        for(const s of [-1,1]) {
            b.box(s*8,0,5.16,9.8,h,.32,wall);
            for(const x of [5.2,8,10.8]) for(const y of [.82,3.8]) sash(b,x*s,y,5.33,1.75,1.45,trim);
            for(let i=0;i<14;i++) b.box(s*2.2,0,4.8-i*.31,1.55,(i+1)*.21,.34,'#afa397');
            for(let i=0;i<10;i++) b.sphere(s*(4+i*.92),.42,6.2,.7,'#53633a');
        }
        b.gable(0,5.65,3,6,6.35,1.1,roof,Math.PI/2,.2,wall);
    } else {
        for (let floor=0;floor<a.floors;floor++) {
            const count = Math.floor(w/2.8);
            for(let i=0;i<count;i++) {
                const x=w*((i+.5)/count-.5);
                if (!floor && Math.abs(x-door)<1.54) continue;
                sash(b,x,.78+floor*h/a.floors,.11,1.66,1.62,id==='trigo'?ivory:trim);
            }
        }
        if (id==='abrego' || id==='trigo') {
            for(let i=1;i<a.floors;i++) balcony(b,0,w,i*h/a.floors,trim);
            b.box(0,h-.32,.67,w+.35,.36,1.86,trim);
            if(id==='abrego') {
                b.box(0,-.1,14,9,.15,12,ivory);
                b.box(0,.052,14,8,.02,11,'#43aab9');
            }
        } else {
            for(let y=.15;y<h;y+=.23) b.box(0,y,.02,w,.016,.06,shade(wall,.7));
            b.box(0,3,.23,w+.34,.28,.68,trim);
            b.box(0,h,.17,w+.56,.22,.75,trim);
            if(id==='gardenSt') {
                b.box(0,2.61,.24,w,.64,.43,'#bbbdba');
                for(const x of [-7,-4,7]){
                    b.cyl(x,-1,3,.25,.16,11,'#876947');
                    for(let i=0;i<10;i++) b.at(x,10,3,i*.628,q=>{
                        q.face([[0,0,0],[-.48,.63,1.3],[0,-.7,2.9],[.48,.63,1.3]],i%2?'#596938':'#708449');
                    });
                }
            } else {
                for(let i=0;i<4;i++) b.box(door,-.19*(i+1),1.65+i*.32,2.4,.2,.42,'#bcb4a6');
                b.box(0,2.79,.86,w,.21,1.9,trim);
                for(const x of [-.46,-.16,.16,.46]) b.box(w*x,-.35,1.6,.2,3.2,.21,trim);
                if(id==='secondAve') {
                    for(const x of [-2.7,2.7]){
                        b.gable(x,h,.5,3.5,2.8,1.56,roof,Math.PI/2,.22,wall);
                        balcony(b,x,4.1,0,trim);
                    }
                } else if(id==='dwight') {
                    for(let i=0;i<=20;i++) b.box(door+Math.cos(i*Math.PI/20),2.09+.64*Math.sin(i*Math.PI/20),.25,.18,.17,.22,trim);
                    b.gable(0,h,0,4,w,2.25,roof,Math.PI/2,.24,wall);
                } else {
                    for(const s of [-1,1]) for(let i=0;i<5;i++) b.sphere(s*(2.89+.78*i),1.2,3,.79,'#43562b',9,2.65);
                }
            }
        }
    }
    entry(b,door,.18,accent,trim);
}
