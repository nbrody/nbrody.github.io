// Compact orbitable ball using the same wall shader as the main viewport.
// All inputs here are ordinary serialized worker results.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { cellMaterial, focusFaces, pickBallFace } from './cellMaterial.js';
import { createLimitSet } from './limitSet.js';
import { arrToMat } from './compute.js';

const colors=[0x52d7c8,0x829aff,0xf19a80,0xcb99ef,0xffce71,0x5fbfee,0xdc739a,0x9cdd92];
const color=i=>colors[i%colors.length];
const vec=a=>new T.Vector3().fromArray(a);

// Draw only the far hemisphere's parallels and meridians. The grid
// provides depth cues without putting triangulation over a selected wall.
function globeGrid() {
    const lines=[];
    function ring(point) {
        let prev=point(0);
        for (let i=1;i<=128;i++) {
            const p=point(2*Math.PI*i/128);
            lines.push(prev,p);
            prev=p;
        }
    }
    for (let i=-3;i<=3;i++) {
        const a=i*Math.PI/8;
        ring(t=>new T.Vector3(Math.cos(a)*Math.cos(t),Math.sin(a),Math.cos(a)*Math.sin(t)));
    }
    for (let i=0;i<8;i++) {
        const phi=i*Math.PI/8;
        ring(a=>new T.Vector3(Math.sin(a)*Math.cos(phi),Math.cos(a),Math.sin(a)*Math.sin(phi)));
    }
    return new T.BufferGeometry().setFromPoints(lines);
}

export function cellView(host, onFace = null) {
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
    const canvas=renderer.domElement;
    host.append(canvas);
    const camera=new T.PerspectiveCamera(44,1,.01,50);
    camera.position.set(1.85,1.4,2.25);
    const controls=new OrbitControls(camera,canvas);
    controls.enablePan=false;
    controls.minDistance=1.12;
    controls.maxDistance=9;
    const scene=new T.Scene(), material=cellMaterial(), u=material.uniforms;
    const mesh=new T.Mesh(new T.BoxGeometry(2.5,2.5,2.5),material);
    u.u_edgeLines.value=1;
    mesh.renderOrder=-1;
    mesh.visible=false;
    scene.add(mesh);
    if (onFace) {
        let start;
        canvas.addEventListener('pointerdown',e=>{
            start=e.isPrimary ? [e.clientX,e.clientY] : null;
        });
        canvas.addEventListener('pointermove',e=>{
            if (start && Math.hypot(e.clientX-start[0],e.clientY-start[1])>5) start=null;
        });
        canvas.addEventListener('pointerup',e=>{
            if (!start || !mesh.visible || e.button!==0) return;
            start=null;
            const b=canvas.getBoundingClientRect(), ray=new T.Raycaster();
            ray.setFromCamera(new T.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height),camera);
            onFace(pickBallFace(ray.ray,u.u_faces.value.slice(0,u.u_faceCount.value)).index);
        });
    }
    const limit=createLimitSet(scene);
    limit.setOmega(.24);
    limit.setIterations(32);
    const shell=new T.Mesh(new T.SphereGeometry(1,80,50),
        new T.MeshBasicMaterial({color:0x75bafa,transparent:true,opacity:.075,depthWrite:false,side:T.BackSide}));
    scene.add(shell);
    const grid=new T.LineSegments(globeGrid(),new T.ShaderMaterial({
        transparent:true,depthWrite:false,
        vertexShader:`
            varying float alpha;
            void main(){
                alpha=0.12*smoothstep(0.,1.,dot(position,position-cameraPosition));
                gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`,
        fragmentShader:`
            varying float alpha;
            void main(){gl_FragColor=vec4(.51,.70,.93,alpha);}`
    }));
    scene.add(grid);
    const marks=new T.Group();
    scene.add(marks);
    function draw() {
        if (!host.clientWidth) return;
        u.u_cameraPos.value.copy(camera.position);
        renderer.render(scene,camera);
    }
    function resize() {
        const w=host.clientWidth,h=host.clientHeight;
        if (!w || !h) return;
        camera.aspect=w/h;
        camera.fov=2*Math.atan(Math.tan(22*Math.PI/180)/Math.min(1,w/h))*180/Math.PI;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(1.6,devicePixelRatio,1000/Math.max(w,h)));
        renderer.setSize(w,h,false);
        draw();
    }
    const observer=new ResizeObserver(resize);
    observer.observe(host);
    controls.addEventListener('change',draw);
    function clear() {
        for (const m of [...marks.children]) {
            marks.remove(m);
            m.geometry.dispose();
            m.material.dispose();
        }
    }
    function dot(p,tint) {
        const m=new T.Mesh(new T.SphereGeometry(.022,16,10),new T.MeshBasicMaterial({color:tint,depthTest:false}));
        m.position.copy(vec(p));
        m.material.transparent=true;
        m.renderOrder=5;
        marks.add(m);
    }
    function show(walls,{mode='domain',center,point,cut,highlight=-1,selected=-1,light=false,opacity=1}={}) {
        clear();
        mesh.visible=!!walls.length && mode!=='limit' && opacity>0;
        grid.visible=mode==='domain';
        u.u_faceCount.value=Math.min(walls.length,u.u_faces.value.length);
        for (let i=0;i<u.u_faceCount.value;i++) {
            const w=walls[i], j=w.pairing?.partner;
            const hex=color(j>=0 ? Math.min(i,j) : w.id ?? i);
            u.u_faceColor.value[i].set((hex>>16)/255,((hex>>8)&255)/255,(hex&255)/255,0);
            u.u_faces.value[i].fromArray(w.cov);
        }
        const focus=new Map();
        if (highlight>=0) focus.set(highlight,3);
        if (selected>=0 && walls[selected]) {
            const partner=walls[selected].pairing?.partner;
            if (partner>=0) focus.set(partner,2);
            focus.set(selected,1);
        }
        focusFaces(material,focus);
        u.u_opacity.value=opacity;
        u.u_lightMode.value=light ? 1 : 0;
        u.u_bgColor.value.setHex(light ? 0xeef1f8 : 0x05070f,T.LinearSRGBColorSpace);
        limit.setEnabled(mode!=='domain');
        if (mode!=='domain') limit.update({walls:walls.map(w=>({
            cov:new T.Vector4().fromArray(w.cov),pairing:w.pairing && {matrix:arrToMat(w.pairing.alg)}
        }))},(_,i)=>color(i));
        if (center) dot(center,0x56f4e0);
        if (point) dot(point,0xffb541);
        if (cut) {
            // In Klein coordinates the bisector is an ordinary disk. Map a
            // polar mesh back to the ball and tint the discarded boundary cap.
            const normal=vec(cut), offset=cut[3]/normal.length();
            normal.normalize();
            const radius=Math.sqrt(Math.max(0,1-offset*offset));
            const disk=new T.RingGeometry(0,radius,96,48);
            const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),normal);
            const pos=disk.attributes.position;
            for (let i=0;i<pos.count;i++) {
                const p=new T.Vector3().fromBufferAttribute(pos,i).applyQuaternion(q).addScaledVector(normal,offset);
                p.divideScalar(1+Math.sqrt(Math.max(0,1-p.lengthSq())));
                pos.setXYZ(i,p.x,p.y,p.z);
            }
            const tint=(geometry,opacity)=>new T.Mesh(geometry,new T.MeshBasicMaterial({
                color:0xffa441,transparent:true,opacity,side:T.DoubleSide,depthWrite:false
            }));
            const cap=tint(new T.SphereGeometry(1,72,36,0,2*Math.PI,0,Math.acos(Math.max(-1,Math.min(1,offset)))),.13);
            cap.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),normal);
            marks.add(tint(disk,.55),cap);
        }
        draw();
    }
    resize();
    return {scene,draw,show,reset:()=>controls.reset(),snapshot:()=>{
        draw();
        return canvas.toDataURL('image/webp',.7);
    }};
}
