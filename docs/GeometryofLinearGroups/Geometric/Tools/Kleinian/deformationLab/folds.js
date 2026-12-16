import * as T from 'three';
import { Matrix2x2 as Matrix, Complex, applyMatrixToBall } from '../poincare/js/math.js';
import { BASE } from './bending.js';
import { motion } from './lamination.js';

const J=new Matrix(0,-1,1,0);
const handles=[BASE.A,BASE.B,J.mul(BASE.A).mul(J.inv()),J.mul(BASE.B).mul(J.inv())];
const steps=[...handles,...handles.map(g=>g.inv())].map(g=>[g,g.inv()]);
const colors=[0xffca72,0x50e5d4,0xc09aff];

// The ideal endpoints of X=[a,b;c,-a] bound the Klein chord
// 2a x - (b+c) z = c-b. Choose the sign so the origin is always
// on the near side. At the seam the first handle is the near side.
export function lifts(plan,depth) {
    const seen=new Map(), queue=[];
    function add(x,weight,kind,level) {
        if (!weight) return;
        let a=x.a.re,b=x.b.re,c=x.c.re;
        if (Math.abs(c-b)>2000) return;
        if (c-b>1e-8 || (Math.abs(c-b)<1e-8 && a<0)) {
            a=-a;b=-b;c=-c;
        }
        const key=[a,b,c].map(v=>Math.round(v*1e7)).join(',');
        if (seen.has(key)) {
            // Long runs around one generator can have several crossings
            // on the same chord at display precision. Retain their mass.
            if (level===0) seen.get(key).weight+=weight;
            return;
        }
        const normal=Math.atan2(b+c,-2*a), radius=Math.atan2(2,b-c);
        const line={axis:new Matrix(a,b,c,-a),radius,weight,kind,level,
            tips:[normal-radius,normal+radius].map(t=>(t+2*Math.PI)%(2*Math.PI))};
        seen.set(key,line);
        queue.push(line);
    }
    add(new Matrix(1,0,0,-1),plan.seam,0,0);
    plan.curves.forEach(({axes,weight},i)=>{
        for (const x of axes.flat()) add(x,weight,i+1,0);
    });
    for (const {axis,weight,kind,level} of queue) {
        if (level>=depth || seen.size>6000) break;
        for (const [g,inv] of steps) add(g.mul(axis).mul(inv),weight,kind,level+1);
    }
    const lines=queue.sort((a,b)=>b.radius-a.radius).slice(0,[0,32,80,160,320][depth]);
    // Long words can share an ideal endpoint to machine precision.
    // Resolve each such cluster in reverse order of the opposite tips
    // so rounding cannot turn nested leaves into crossing chords.
    const circle=2*Math.PI;
    const ends=lines.flatMap(({tips})=>tips.map((angle,i)=>({
        angle:angle>circle-1e-10 ? angle-circle : angle,
        other:(tips[1-i]-angle+circle)%circle,tips,i
    }))).sort((a,b)=>a.angle-b.angle);
    for (let start=0;start<ends.length;) {
        let end=start+1;
        while (end<ends.length && ends[end].angle-ends[end-1].angle<1e-10) end++;
        if (end>start+1) {
            const sorted=ends.slice(start,end).sort((a,b)=>b.other-a.other);
            sorted.forEach(({tips,i},k)=>{
                const angle=ends[start].angle+1e-10*(k+1)/(sorted.length+1);
                tips[i]=(angle+circle)%circle;
            });
        }
        start=end;
    }
    return lines;
}

// Lifts are disjoint. Cutting from the nearest outward means each
// chord separates one new polygon from a previously known face. Keep
// the fold tree and its undeformed ideal vertices across animation frames.
function cut(plan,depth) {
    const lines=lifts(plan,depth);
    const angles=Array.from({length:128},(_,i)=>2*Math.PI*(i+.5)/128);
    for (const line of lines) angles.push(...line.tips);
    const vertices=[...new Set(angles)].sort((a,b)=>a-b);
    const faces=[{vertices,parity:0}];
    for (const line of lines) {
        const [s,t]=line.tips;
        const parent=faces.find(f=>f.vertices.includes(s) && f.vertices.includes(t));
        if (!parent) continue; // indistinguishable endpoints at display precision
        const far=angle=>s<t ? angle>s && angle<t : angle>s || angle<t;
        const next=parent.vertices.filter(a=>a===s || a===t || far(a));
        if (next.length<3) next.splice(1,0,s+line.radius);
        parent.vertices=parent.vertices.filter(a=>!far(a));
        faces.push({parent,line,vertices:next,parity:1-parent.parity});
    }
    const ideal=a=>new T.Vector3(Math.cos(a),0,Math.sin(a)).multiplyScalar(1-1e-10);
    for (const face of faces) face.points=face.vertices.map(ideal);
    return faces;
}

export function createFolds(scene) {
    const group=new T.Group();
    scene.add(group);
    let previous,level,faces;
    const panels=[0x57cec8,0x9086ea].map(color=>new T.Mesh(new T.BufferGeometry(),
        new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.41,depthWrite:false})));
    const edges=colors.map(color=>new T.LineSegments(new T.BufferGeometry(),
        new T.LineBasicMaterial({color,transparent:true,opacity:.84,depthWrite:false})));
    group.add(...panels,...edges);
    const ball=v=>v.multiplyScalar(1/(1+Math.sqrt(Math.max(0,1-v.lengthSq()))));
    function update(plan,depth,point) {
        group.visible=!!plan;
        if (!plan) return;
        if (previous!==plan || level!==depth) {
            faces=cut(plan,depth);
            previous=plan;level=depth;
        }
        const q=new Complex(point.re,point.im);
        const pos=[[],[]],index=[[],[]],segments=[[],[],[]];
        for (const f of faces) {
            const {parent,line,parity}=f;
            f.g=parent ? parent.g.mul(motion(line.axis,q.mul(line.weight))).normalized() : Matrix.identity();
            // A twist slides points along a hinge. Transform the ideal
            // endpoints first, then mesh the common geodesic in Klein space.
            const pts=f.points.map(p=>applyMatrixToBall(f.g,p).normalize());
            if (pts.some(p=>!Number.isFinite(p.x+p.y+p.z))) continue;
            const center=pts.reduce((c,p)=>c.add(p),new T.Vector3()).divideScalar(pts.length);
            const P=pos[parity], I=index[parity], start=P.length/3;
            const rim=[];
            pts.forEach((p,i)=>{
                const end=pts[(i+1)%pts.length], count=Math.max(1,Math.ceil(22*p.distanceTo(end)));
                for (let j=0;j<count;j++) rim.push(p.clone().lerp(end,(1-Math.cos(Math.PI*j/count))/2));
            });
            const rings=8;
            for (let r=0;r<=rings;r++) rim.forEach((p,j)=>{
                const a=P.length/3, b=start+r*rim.length+(j+1)%rim.length;
                const v=ball(center.clone().lerp(p,1-(1-r/rings)**2));
                P.push(v.x,v.y,v.z);
                if (r) I.push(a,b,a-rim.length,b,b-rim.length,a-rim.length);
            });
            if (line) {
                const [a,b]=line.tips.map(t=>pts[f.vertices.indexOf(t)]);
                const seg=segments[line.kind];
                for (let i=0;i<=48;i++) {
                    const v=ball(a.clone().lerp(b,(1-Math.cos(Math.PI*i/48))/2));
                    if (i) seg.push(v.x,v.y,v.z);
                    if (i<48) seg.push(v.x,v.y,v.z);
                }
            }
        }
        function replace(obj,points,indices) {
            obj.geometry.dispose();
            obj.geometry=new T.BufferGeometry();
            obj.geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
            if (indices) obj.geometry.setIndex(indices);
        }
        panels.forEach((mesh,i)=>replace(mesh,pos[i],index[i]));
        edges.forEach((line,i)=>replace(line,segments[i]));
    }
    return {update};
}
