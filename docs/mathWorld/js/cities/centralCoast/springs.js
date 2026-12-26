import { decodeLine } from '../../city/data.js';

const stone='#c3b59c', cedar='#875a3f', beam='#513d33', water='#4faaa5';
const terrace = {x:7252,z:6307,y:23,angle:-.39};

// Cut a level shelf into the coarse cliff DEM. The downhill edge rests
// on piers, so the coast below the deck keeps its original elevation.
export function gradeBaths(f) {
    const {x,z,y,angle}=terrace, c=Math.cos(angle), s=Math.sin(angle);
    for(let j=Math.floor((z-30-f.z0)/f.cell);j<=(z+30-f.z0)/f.cell;j++) {
        for(let i=Math.floor((x-30-f.x0)/f.cell);i<=(x+30-f.x0)/f.cell;i++) {
            const u=f.x0+i*f.cell-x, v=f.z0+j*f.cell-z;
            const d=Math.max(Math.abs(u*c-v*s)-14,Math.abs(u*s+v*c)-11,0);
            const k=j*f.cols+i;
            if (d===0 && u*s+v*c<=1) f.h[k]=y;
            else if(d<10 && f.h[k]>y) f.h[k]=y+(f.h[k]-y)*d/10;
        }
    }
}

export function esalen(b,{solids},signs) {
    const {x,z,y,angle}=terrace, c=Math.cos(angle), s=Math.sin(angle);
    const pos=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
    b.at(x,y,z,angle,q=>{
        q.box(0,-.65,0,24,.73,16,stone);
        for(let i=-11;i<=11;i+=5.5) {
            q.cyl(i,-20,7,.52,.52,20,'#847e72');
            q.box(i,0,7.8,.12,1,.12,beam);
        }
        for(const h of [.44,.96]) q.box(0,h,7.8,24,.08,.1,beam);
        for(const side of [-1,1]) {
            q.box(9*side,0,-4,6,3.4,7,stone);
            solids.box(...pos(9*side,-4),6,7,angle,y-2,y+3.4,false);
            for(let i=0;i<16;i++) q.box(side*(6.2+i*.37),.08,-.44,.29,3.2,.13,cedar);
            for(const u of [3.7,9]) {
                const a=side*u;
                q.cyl(a,.08,3,2.03,2.08,.53,stone,36);
                q.disc(a,.62,3,1.82,'#366c6c',36);
                q.disc(a,.63,3,1.73,water,36);
                solids.cylinder(...pos(a,3),2,y,y+.61);
            }
            for(const u of [5.6,11.7]) q.cyl(side*u,0,5.9,.16,.16,3.5,beam);
            q.box(8.65*side,3.4,-.72,6.7,.25,14.6,cedar);
            for(let i=0;i<15;i++) q.box(8.65*side,3.18,i*.94-7,6.85,.24,.14,beam);
        }
        q.box(0,3.25,-6.7,12,.27,2.4,cedar);
    });
    solids.box(x,z,24,16,angle,y-1,y+.08);
    solids.segment(...pos(-12,7.8),...pos(12,7.8),y,y+1);
    const [a,d]=pos(0,-5.46);
    signs.board('E S A L E N',a,y+3.36,d,3.7,.52,angle,{bg:beam,fg:'#ffe8ca',double:true});
}

export function refuge(b,{field,world,solids},signs) {
    // Keep the irregular outlines of the mapped baths, including the four plunge pools.
    for(const area of world.doc.areas) {
        if(area.k!=='swimming_pool') continue;
        const p=decodeLine(area.p);
        if(p[0]<3683 || p[0]>3718 || p[1]<255 || p[1]>315) continue;
        let x=0,z=0,y=-Infinity;
        for(let i=0;i<p.length;i+=2) {
            x+=p[i]; z+=p[i+1]; y=Math.max(y,field.at(p[i],p[i+1]));
        }
        x/=p.length/2; z/=p.length/2;
        const inner=p.map((v,i)=>v*.87+.13*(i%2?z:x));
        b.prism(p,y-1,y+.27,'#88796a',stone);
        b.slab(inner,y+.29,area.a<15?'#397c90':water);
        solids.ring(p,y-1,y+.27,true);
    }
    for(const [x,z] of [[3709,258],[3709,267],[3706,280],[3702,292]]) {
        const y=field.at(x,z);
        for(let j=0;j<3;j++) for(let i=-2;i<=2;i++) {
            b.sphere(x+i*.84,y+.24+j*.61,z-.32*j,.66,(i+j)%2?'#817561':'#a99982',7,.86);
        }
        for(let i=-5;i<=5;i++) {
            const u=x+i*.13;
            b.beam([u,y+1.89,z-.15],[u,y+.33,z+.89],.135,.07,i%2?'#cae7dc':'#94c9c3');
            b.sphere(u,y+.36,z+.89,.16,'#e0f1ed',6,.5);
        }
        solids.box(x,z-.35,4.6,1.3,0,y-1,y+2,false);
    }
    for(const [x,z] of [[3691,274],[3690,297]]) {
        const y=field.at(x,z);
        b.cyl(x,y-.3,z,.98,1,.76,'#726250',20);
        b.disc(x,y+.47,z,.81,'#43382f',20);
        for(let i=0;i<10;i++) b.cyl(x+.43*Math.cos(i*2),y+.48,z+.43*Math.sin(i*2),.16,0,.24+i%3*.13,i%2?'#f09242':'#ffcc75');
        for(const s of [-1,1]) {
            for(let i=0;i<6;i++) b.box(x+s*(2+i*.12),y+.46,z,.11,.09,3,cedar);
            for(const t of [-1,1]) b.box(x+s*2.3,y-.45,z+t,.5,.91,.15,beam);
        }
    }
    // Low evergreen screens frame the bath garden without hiding the mountains.
    for (const [a,d,dx,dz,n] of [[3716,254,-.23,1,40],[3685,253,1,0,28],[3684,258,0,1,41]]) {
        for(let i=0;i<n;i++) {
            const x=a+i*dx+.32*Math.sin(i*7), z=d+i*dz+.36*Math.cos(i*5);
            const y=field.at(x,z);
            b.sphere(x,y+.62,z,1.14,i%3?'#536644':'#75834e',9,1.3+.42*Math.sin(i));
        }
    }
    for (const [x,z] of [[3698,268],[3699,282],[3694,288],[3706,295],[3692,304]]) {
        const y=field.at(x,z);
        for(let i=0;i<12;i++) {
            const a=x+.68*Math.cos(i*2.4), d=z+.48*Math.sin(i*2.4);
            b.sphere(a,y+.21,d,.35,i%2?'#799051':'#58794c',7);
            b.sphere(a,y+.54,d,.1,i%2?'#ba8bb1':'#f3deb4',6);
        }
    }
    const y=field.at(3698,256);
    for(const x of [3696,3700]) b.box(x,y-1,256,.2,3.4,.2,beam);
    signs.board('R E F U G E',3698,y+1.86,256,4,.9,0,{bg:'#3d5546',fg:'#fff1ce',double:true});
}
