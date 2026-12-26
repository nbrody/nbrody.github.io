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

function shrub(b,x,z,color,r=.52) {
    for(let j=0;j<6;j++) b.sphere(x+.58*r*Math.sin(j*2.4),-.22+r*(.55+.11*j),
        z+.48*r*Math.cos(j*2.4),r*.73,j%2?color:shade(color,.86),8,.95);
}

function railing(b,x,y,z,width,color) {
    b.box(x,y+.96,z,width,.07,.09,color);
    for(let i=0;i<=Math.ceil(width/.18);i++)
        b.box(x-width/2+i*width/Math.ceil(width/.18),y,z,.04,.96,.04,color);
}

function heights(b,a) {
    const {door,accent,trim,roof,wall}=a;
    // Split-level frontage. The porch and treads use matching walkable tops below.
    for(let i=0;i<81;i++) b.box(-7.12+i*.178,0,.03,.021,4.52,.04,shade(wall,.83));
    for(const x of [-5.51,-2.51]) {
        panels(b,x,2.78,'#cec8b7');
        b.box(x,2.55,.12,3,.14,.18,trim);
    }
    b.box(-4,2.82,.09,6.4,.14,.21,trim);
    sash(b,-4,3.09,.11,2.74,1.03,trim);
    for(const x of [-5.7,-2.3,2.04,5.04]) {
        b.box(x,3.02,.19,.49,1.24,.1,accent);
        for(let j=0;j<9;j++) b.box(x,3.1+j*.123,.25,.42,.03,.05,'#6281aa');
    }
    sash(b,3.55,2.36,.12,2.23,1.69,trim);
    b.gable(-4,4.53,-1.9,4.2,5.9,.94,roof,Math.PI/2,.24,wall);
    b.box(2.88,-1,.86,8.44,2.27,1.73,'#8d5946');
    for(let j=0;j<14;j++) b.box(2.88,1.2-j*.133,1.73,8.44,.014,.024,'#c2947b');
    for(let i=0;i<18;i++) b.box(2.88,1.26,.05+.098*i,8.52,.09,.091,'#9e765c');
    railing(b,4.32,1.35,1.7,5.5,'#403b37');
    for(let i=0;i<9;i++) b.box(door,-1,1.93+i*.32,1.84,2.15-i*.2,.33,'#99634b');
    for(const x of [door-.9,door+.9]) {
        b.beam([x,2.28,1.75],[x,.37,4.64],.05,.06,'#302e2c');
        for(let j=0;j<5;j++) b.box(x,1.12-j*.4,1.87+j*.64,.04,1.12,.04,'#302e2c');
    }
    b.box(door,3.86,.96,2.64,.15,2.27,roof);
    // A broad timber deck and open carport along the garden side.
    b.box(0,1.16,-20.15,11.4,.19,4.1,'#966e51');
    railing(b,0,1.35,-22.14,11.4,trim);
    for(const x of [-5.5,0,5.5]) b.box(x,-2,-22,.16,3.24,.16,trim);
    b.box(-11.34,2.6,-5.4,8.3,.18,5.8,roof);
    for(const x of [-7.58,-10.1,-12.64,-15.14]) for(const z of [-8,-2.83])
        b.box(x,-1,z,.13,3.6,.13,trim);
    b.at(0,1.35,0,0,q=>entry(q,door,.18,accent,trim));
    for(const x of [2.55,3.91,5.1,6.52]) shrub(b,x,2.6,'#566040',x===5.1?1.2:.72);
}

function facade(b,a,h) {
    const {width:w,trim,wall,accent,door,id,roof}=a;
    const window=(x,y,width=1.45)=>sash(b,x,y,.09,width,1.25,trim);
    b.box(0,-.55,.02,w,.6,.16,shade(wall,.67));
    b.box(0,h-.16,.06,w+.28,.19,.3,trim);
    if(a.height) return streetFront(b,a,h);
    if (id==='prospectHeights') return heights(b,a);
    if (id==='prospectCt') {
        for(let i=0;i<27;i++) b.box(0,.16+i*.2,.028,w,.018,.048,shade(wall,.73));
        panels(b,-5.68,5.15,'#345677');
        for(const x of [-7.2,-4.42,-1.65,1.28,4.3,7.12]) window(x,3.2,1.96);
        balcony(b,.55,16.9,2.68,trim);
        for(const x of [-1.83,3.88,6.84]) window(x,.81,1.76);
        for(const x of [-2.68,2.62,5.61]) b.box(x,-.9,1.41,.16,3.72,.17,trim);
        for(let i=0;i<4;i++) b.box(door,-1,.47+i*.36,2.24,1-i*.15,.37,'#ae9a7d');
        for(const x of [-1.55,4.24,6.22,7.7]) shrub(b,x,2.23,'#486342',.85);
    } else if (id==='coral') {
        for(let i=-38.5;i<=39;i+=7) b.box(i,-.65,.08,.38,h+.65,.28,trim);
        b.box(0,4.65,.09,87,.35,.22,trim);
        b.box(0,0,.08,87,.32,.24,trim);
        for(let i=-42;i<40;i+=7) {
            b.box(i,0,.09,4.4,3.98,.16,'#8d9e99');
            for(let j=1;j<12;j++) b.box(i,j*.33,.19,4.4,.025,.05,'#637674');
        }
        b.box(door,2.55,.55,2.5,.15,1.3,trim);
        for(let x=-39;x<44;x+=7) {
            b.box(x,4.93,.14,4.2,1.12,.08,glass);
            for(let j=-2;j<=2;j++) b.box(x+j,4.93,.21,.044,1.12,.05,trim);
            b.box(x,2.97,.29,.56,.12,.43,'#e5e1c2');
        }
        for(const x of [door-2.1,door+1.6]) b.cyl(x,-.5,1.25,.1,.1,1.38,'#dbac40');
    } else if (id==='thirtieth') {
        for(let x=-w/2;x<w/2;x+=.18) b.box(x,0,.03,.032,h,.055,shade(wall,.77));
        panels(b,-2.8,4.9,'#777e81'); panels(b,3.4,3.65,'#858b8c');
        for(const x of [-2.83,2.83]) { window(x,3.43,2.7); balcony(b,x,5.35,2.83,trim); }
        for(const x of [-5.45,5.45]) b.box(x,0,1.45,.21,h,.26,trim);
        b.box(0,h-.2,.8,w+.24,.28,1.74,trim);
        for(const x of [-6.5,6.42]) shrub(b,x,2.8,'#56764b',1.2);
    } else if (id==='phelan') {
        b.box(-3.85,-1,.05,4.29,3.48,.38,wall);
        b.box(-3.85,0,.27,3.91,2.32,.15,'#c59d67');
        for(let i=0;i<16;i++) b.box(-5.7+i*.245,0,.37,.021,2.29,.06,'#916143');
        for(let i=-33;i<=33;i++) b.beam([i*.19,2.92,.04],[i*.19,2.5,1.11],.17,.16,i%2?'#ab5936':'#b76b44');
        for(const x of [-6,4.9]) shrub(b,x,2.8,'#743f36',1.22);
        for(let i=0;i<5;i++) shrub(b,2.1+i*.72,2.5,'#849143',.43);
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
        sash(b,-.63,.76,.14,1.21,1.47,ivory);
        for(let i=-7;i<=7;i++) b.beam([door+i*.124,2.59,.09],[door+i*.124,2.43,.84],.115,.065,trim);
        for(let i=0;i<17;i++) b.box(-5.1+i*.158,-.62,1.37,.15,2.51,.11,'#a46340');
        b.box(door,0,.56,1.67,.08,1.23,'#aaa79c');
    } else if (id==='firstAve') {
        panels(b,-1.17,3.42,'#596669'); balcony(b,-.2,6.16,2.65,trim);
        window(-1.47,3.11,2.15); window(1.54,3.11);
        railing(b,-2.5,-.12,4.51,4.9,'#262626');
        for(const x of [-3.9,-2.8,-1.65,-.55]) shrub(b,x,3.85,'#485c32',.66);
        b.cyl(-2.7,-.4,3.45,.22,.14,4,'#79614d');
        for(let i=0;i<9;i++) b.sphere(-2.7+Math.cos(i*2),3.6+.42*Math.sin(i*3),3.45+Math.sin(i*2),1.42,i%2?'#38542d':'#456336',9);
    } else if (id==='poplar') {
        for(let i=0;i<16;i++) b.box(0,.12+i*.18,.038,w,.019,.052,shade(wall,.8));
        for(const x of [-1.55,.17]) window(x,.84,1.16);
        b.gable(door,2.57,.86,2.12,2.08,.72,roof,Math.PI/2,.18,wall);
        for(const x of [door-.87,door+.87]) b.box(x,-.45,1.67,.11,3.02,.11,trim);
        for(const x of [-2.81,-1.74,-.57,.39]) shrub(b,x,1.12,'#617241',.52);
    } else if (id==='almar') {
        for(let i=0;i<18;i++) b.box(0,i*.162,.04,w,.012,.06,shade(wall,.74));
        for(const x of [-4.87,-2.41,-1.27,-.13,4.75]) window(x,.96,.94);
        b.hip(door,2.62,.84,3.23,2.35,.55,roof);
        for(const x of [door-1.39,door+1.39]) {
            b.box(x,-.44,.94,.15,3.14,1.94,wall);
            b.box(x,1.02,.94,.19,1.5,1.81,trim);
            b.box(x,1.11,.94,.21,1.32,1.54,glass);
        }
        for(let i=0;i<22;i++) b.box(-7.53+i*.15,-.55,2.38,.14,2.08,.12,'#86463f');
        b.box(-1.7,3,-4,.72,2.31,.82,'#8e5644');
    }
    entry(b,door,.18,accent,trim);
}

function build(a,{group,footprint,field,world,solids},materials,signs) {
    const f=footprint(a.building), b=new Batch();
    const double=['prospectCt','thirtieth','firstAve','phelan'].includes(a.id);
    const h=a.height ?? (double?5.55:a.id==='coral'?6.7:a.id==='prospectHeights'?4.53:3.04);
    const [x,z]=front(a,a.door,.5), y=field.at(x,z)+.12;
    b.prism(f.p,Math.min(y,f.y)-2.5,y+h,a.wall,a.roof);
    solids.ring(f.p,Math.min(y,f.y)-3,y+h,true);
    if(a.id==='prospectHeights') {
        solids.box(...front(a,2.88,.86),8.44,1.73,a.angle,y-1,y+1.35);
        for(let i=0;i<9;i++) solids.box(...front(a,a.door,1.93+i*.32),1.84,.33,a.angle,y-1,y+1.15-i*.2);
    }
    for(const [cx,cz,w,d,r] of a.flat ? [] : f.R || []) {
        const rise=a.id==='clay'?Math.min(1.4,d*.017):Math.min(d*.015,Math.max(.58,f.t-f.y-h));
        if(['prospectHeights','almar','thirtieth','firstAve'].includes(a.id)) b.hip(cx/10,y+h,cz/10,w/10,d/10,rise,a.roof,-r,.24);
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
    const raised=a.id==='prospectHeights'?1.35:0;
    signs.board(labels[a.id] || a.name.split(' ')[0],sx,y+raised+(tower?3.06:2.46),sz,tower?4.6:.63,tower ? .63 : .23,a.angle,{bg:a.accent,fg:'#fff',px:32});
    group.add(b.mesh(materials.matte));
    world.addPlace({name:a.name,x:sx,z:sz,y:y+raised+1.12,verb:'Enter',radius:6.6,interiorId:a.id,type:'entrance'});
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
