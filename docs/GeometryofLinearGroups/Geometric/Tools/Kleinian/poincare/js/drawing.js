/** Vector figures in the ball model. All curves start in Klein coordinates
 * and are reprojected after each camera or scene change. No canvas snapshot
 * is used for either export. */
import * as THREE from 'three';
import { lorentzMatrix, lorentzApply, wallOutwardNormal } from './math.js';
import { kleinToBall } from './polyhedron.js';
import { app, sceneMatrix } from './app.js';
import { faceColors } from './domain.js';
import { camera, renderer, view, material, scene } from './scene.js';
import { faceLabelText, inspect } from './inspector.js';
import { createDualDepth, polygonTriangles } from './dualDepth.js';
import { hidden, mathLabel, splitCurve, visiblePolygon } from './illustration.js';

const byId = id => document.getElementById(id);
const fmt = n => Number(n.toFixed(2));
const xy = p => fmt(p.x) + ',' + fmt(p.y);
const path = pts => 'M' + pts.map(xy).join('L');
const line = (d, color, width, attrs='') => d ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" ${attrs}/>` : '';
const dot = (p,r,ink,fill) => `<circle cx="${fmt(p.x)}" cy="${fmt(p.y)}" r="${r}" fill="${fill}" stroke="${ink}" stroke-width="1.6"/>`;
const textAt = (p, t) => `<text x="${fmt(p.x)}" y="${fmt(p.y)}" font-family="Georgia,serif" font-style="italic" font-size="15" text-anchor="middle" fill="#162740" stroke="white" stroke-width="3" paint-order="stroke">${mathLabel(t)}</text>`;

// Follow the polygon boundary rather than sorting the projected vertices.
// A concave face in the picture need not be star-shaped.
function boundary(face, edges, paths) {
    const left = new Set(face.edges), points = [];
    let v = edges[face.edges[0]]?.a;
    while (left.size) {
        const i = [...left].find(k => edges[k].a === v || edges[k].b === v);
        if (i === undefined) return [];
        const e = edges[i], forward = e.a === v;
        points.push(...(forward ? paths[i] : paths[i].slice().reverse()));
        v = forward ? e.b : e.a;
        left.delete(i);
    }
    return points;
}

export function createDrawing({ prepare, result, invalidate, warn, changed }) {
    const depth = createDualDepth(scene);
    const svg = byId('drawing'), select = byId('dual-feature'), mix = byId('dual-mix');
    let paper = false, dual = false, home = null, graph = null, focus = 'faces:0';
    let last = null, start = 0;
    function choose(value) {
        if (!graph) return;
        const [kind,raw] = value.split(':'), id = Number(raw);
        const g = graph[kind]?.[id];
        if (!g?.points) return;
        focus = select.value = value;
        const what = g.cusp ? 'infinite cusp star · nearest neighbors shown'
            : kind === 'faces' ? 'Delaunay edge' : kind === 'edges' ? 'Delaunay polygon' : 'Delaunay cell';
        byId('dual-caption').textContent = `${select.selectedOptions[0].textContent} ↔ ${what} · ${g.points.length} orbit points`;
        start = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : performance.now();
        invalidate();
    }
    function sync(value = focus) {
        home = app.home;
        graph = dual ? result()?.dual : null;
        if (dual && !graph) {
            dual = false;
            warn('Duality needs a verified, finite-volume 3D Dirichlet domain.');
        }
        if (paper && !home?.poly.finiteVolume) {
            paper = false;
            warn('Illustration needs a finite-volume 3D Dirichlet domain.');
        }
        if (graph) {
            select.replaceChildren();
            for (const [kind,label] of [['faces','Face'],['edges','Edge'],['vertices','Vertex']]) {
                const group = document.createElement('optgroup');
                group.label = kind[0].toUpperCase()+kind.slice(1);
                graph[kind].forEach((g,i) => group.append(new Option(label+' '+(i+1)+(g.cusp?' (ideal)':''),kind+':'+i)));
                select.append(group);
            }
            select.value = value;
            choose(select.value || 'faces:0');
        }
        document.documentElement.classList.toggle('paper',paper);
        svg.toggleAttribute('hidden', !(paper || dual));
        depth.hide();
        last = null;
        if (!paper) svg.replaceChildren();
        for (const [id,tools,on] of [['illustration','paper-tools',paper],['duality','dual-tools',dual]]) {
            byId(id).classList.toggle('active',on);
            byId(id).setAttribute('aria-pressed',String(on));
            byId(tools).hidden = !on;
        }
        invalidate();
    }
    function set(p,d,value) {
        if (p || d) {
            if (!app.home?.poly.finiteVolume) {
                warn('This tool needs a finite-volume 3D Dirichlet domain. Try the figure-eight knot or Weeks manifold.');
                return;
            }
            prepare();
        }
        paper = !!p; dual = !!d;
        sync(value);
    }
    byId('illustration').onclick = () => {set(!paper,dual); changed();};
    byId('duality').onclick = () => {set(paper,!dual); changed();};
    select.onchange = () => {choose(select.value); changed();};
    for (const id of ['dual-mix','paper-hidden','paper-cusps','paper-clear']) {
        byId(id).addEventListener('change',changed);
    }
    function paint() {
        if (home !== app.home) sync('faces:0');
        if (!home || !(paper || dual)) return;
        const {vertices, edges, faces} = home.poly, walls = app.scene.walls;
        const {clientWidth:w,clientHeight:h} = renderer.domElement;
        if (!w || !h) return;
        svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
        const L = lorentzMatrix(sceneMatrix());
        function ball(k) {
            const t = lorentzApply(L,{x:k.x,y:k.y,z:k.z,w:1});
            return kleinToBall(new THREE.Vector3(t.x,t.y,t.z).multiplyScalar(1/t.w));
        }
        function project(p) {
            const v = p.clone().project(camera);
            return { x:(1+v.x)*w/2, y:(1-v.y)*h/2 };
        }
        function arc(a,b) {
            const sample = t => ball(a.clone().lerp(b,(1-Math.cos(Math.PI*t))/2));
            const points = [sample(0)];
            function split(t, u, A, B, end, depth) {
                const mid = (t+u)/2, p = sample(mid), P = project(p);
                const dx = B.x-A.x, dy = B.y-A.y, len = Math.hypot(dx,dy);
                const sag = Math.abs((P.x-A.x)*dy-(P.y-A.y)*dx)/Math.max(1,len);
                // Bound chord lengths for hit testing and hidden-line transitions.
                if (depth < 2 || (depth < 9 && (len > 12 || sag > 0.32))) {
                    split(t,mid,A,P,p,depth+1);
                    split(mid,u,P,B,end,depth+1);
                } else points.push(end);
            }
            const end = sample(1);
            split(0,1,project(points[0]),project(end),end,0);
            return points;
        }
        const positions = vertices.map(v => ball(v.k));
        const vs = positions.map(project);
        // In live 3D only the highlighted edges need sampling each frame.
        // Defer the rest until a click or a full vector drawing needs them.
        const curves = [];
        function edgeCurve(i) {
            const e = edges[i];
            return curves[i] ??= arc(vertices[e.a].k,vertices[e.b].k);
        }
        const opacity = material.uniforms.u_opacity.value;
        const dashed = byId('paper-hidden').checked;
        const visibility = new WeakMap();
        function occluded(p) {
            if (!opacity) return false;
            if (!visibility.has(p)) visibility.set(p,hidden(p,camera.position,walls));
            return visibility.get(p);
        }
        last = {vs,positions,edges,edgeCurve,project,occluded};
        let feature;
        if (dual && graph) {
            const [kind,index] = focus.split(':'), id = Number(index);
            const part = graph[kind][id];
            const marked = kind === 'faces' ? faces[id].edges : kind === 'edges' ? [id] : [];
            const bright = paper || view.theme === 'light';
            const t = start ? Math.min(1,(performance.now()-start)/400) : 1;
            if (t < 1) invalidate();
            feature = {
                marked:marked.map(edgeCurve),
                vertex:kind === 'vertices' ? [positions[id]] : [],
                points:part.points.map(ball),
                arcs:part.links.map(([a,b]) => arc(part.points[a],part.points[b])),
                triangles:kind === 'edges' ? polygonTriangles(part,ball) : [],
                primal:bright ? '#bd3c19' : '#ffb64b',
                secondary:bright ? '#00648a' : '#55ebff',
                alpha:Number(mix.value)*t
            };
            if (!paper) {
                depth.draw(feature,camera,h,opacity);
                return;
            }
        }
        const paths = edges.map((_,i) => edgeCurve(i).map(project));
        let fills = '', labels = '', back = '', front = '';
        const colors = faceColors(app.scene);
        for (const f of faces) {
            if (!f.edges.length) continue;
            const k = new THREE.Vector3();
            for (const i of f.vertices) k.add(vertices[i].k);
            const mid = ball(k.divideScalar(f.vertices.length));
            const facing = wallOutwardNormal(mid, walls[f.wall].geom).dot(camera.position.clone().sub(mid)) > 0;
            const poly = boundary(f,edges,paths);
            if (!poly.length) continue;
            const color = colors[f.wall].map(x => Math.round(255*x)).join(',');
            const alpha = (facing ? .34 : .07)*opacity;
            fills += `<path d="${path(poly)}Z" fill="rgb(${color})" fill-opacity="${alpha}"/>`;
            if (facing && inspect.showLabels && !occluded(mid))
                labels += textAt(project(mid),faceLabelText(f.wall));
        }
        function stroke(curve,color,width,halo=false) {
            for (const {run,back:covered} of splitCurve(curve,occluded)) {
                const d = path(run.map(project));
                if (covered) {
                    if (dashed) back += line(d,color,width*.67,'stroke-dasharray="4 4" opacity=".58"');
                } else {
                    if (halo) front += line(d,'white',width+2.2,'opacity=".85"');
                    front += line(d,color,width);
                }
            }
        }
        function marker(p,r,color) {
            const mark = dot(project(p),r,color,'white');
            if (!occluded(p)) front += mark;
            else if (dashed) back += `<g opacity=".58" stroke-dasharray="2 2">${mark}</g>`;
        }
        for (const c of curves) {
            if (!feature?.marked.includes(c)) stroke(c,'#192e47',1.65);
        }
        let n = 0;
        vertices.forEach((v,i) => {
            if (!v.ideal || !byId('paper-cusps').checked) return;
            n++;
            if (!dashed && occluded(positions[i])) return;
            marker(positions[i],3.4,'#233a54');
            labels += textAt({x:vs[i].x,y:vs[i].y-10},'v'+n);
        });
        if (feature) {
            const {marked,vertex,primal} = feature;
            for (const c of marked) stroke(c,primal,3);
            for (const p of vertex) marker(p,5,primal);
        }
        if (feature?.alpha) {
            const {arcs,points,triangles,secondary,alpha} = feature;
            let area = '';
            for (const triangle of triangles) {
                const poly = visiblePolygon(triangle,occluded);
                if (poly.length) area += path(poly.map(project))+'Z';
            }
            if (area) fills += `<path d="${area}" fill="${secondary}" fill-opacity="${.2*alpha}"/>`;
            const group = `<g opacity="${alpha}">`;
            back += group;
            front += group;
            for (const c of arcs) stroke(c,secondary,2.4,true);
            for (const p of points) marker(p,4,secondary);
            back += '</g>';
            front += '</g>';
        }
        svg.innerHTML = `<g stroke-linejoin="round" stroke-linecap="round">${fills}${back}${front}${labels}</g>`;
    }

    // Handles the thin targets in the order vertex, edge, face. The standard
    // ray picker supplies a face when no projected vertex or edge is near.
    function pick(event,face) {
        if (!dual || !last || !graph) return false;
        const rect = svg.getBoundingClientRect();
        const dist = p => Math.hypot(p.x+rect.left-event.clientX,p.y+rect.top-event.clientY);
        // A projected target on the far side must not steal clicks from
        // the visible face. The selector can still reach all features.
        const gap = (p,world) => {
            const d = dist(p);
            return d < 12 && last.occluded(world) ? Infinity : d;
        };
        const nearest = last.vs.map((p,i) => gap(p,last.positions[i]));
        const d = Math.min(...nearest);
        if (d < 12) choose('vertices:'+nearest.indexOf(d));
        else {
            const gaps = last.edges.map((_,i) =>
                Math.min(...last.edgeCurve(i).map(p => gap(last.project(p),p))));
            const e = Math.min(...gaps);
            if (e < 7) choose('edges:'+gaps.indexOf(e));
            else if (face >= 0) choose('faces:'+face);
        }
        changed();
        return true;
    }
    async function save(png) {
        if (!paper) return;
        start = 0;
        paint();
        const box = svg.getBBox();
        if (!box.width || !box.height) return;
        const copy = svg.cloneNode(true);
        const pad = Math.max(22,Math.max(box.width,box.height)*.07);
        const x = box.x-pad, y = box.y-pad, w = box.width+2*pad, h = box.height+2*pad;
        const scale = 3200/Math.max(w,h);
        copy.setAttribute('viewBox',[x,y,w,h].join(' '));
        copy.setAttribute('width',Math.round(w*scale));
        copy.setAttribute('height',Math.round(h*scale));
        if (!byId('paper-clear').checked) copy.insertAdjacentHTML('afterbegin',`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="white"/>`);
        const data = new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'});
        const url = URL.createObjectURL(data);
        let href = url;
        try {
            if (png) {
                const img = new Image();
                img.src = url;
                await img.decode();
                const canvas = document.createElement('canvas');
                canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
                canvas.getContext('2d').drawImage(img,0,0);
                href = URL.createObjectURL(await new Promise(r => canvas.toBlob(r)));
            }
            const link = document.createElement('a');
            link.href = href; link.download = 'dirichlet-domain.'+(png?'png':'svg'); link.click();
        } catch (e) { warn('Could not export the illustration. '+e.message); }
        finally { setTimeout(() => { URL.revokeObjectURL(url); URL.revokeObjectURL(href); },30000); }
    }
    byId('save-svg').onclick = () => save(false);
    byId('save-png').onclick = () => save(true);
    return {
        get paper() { return paper; }, get active() { return paper || dual; },
        paint, pick, set,
        state: () => (paper||dual) ? {paper,feature:dual?focus:null,mix:Number(mix.value),
            hidden:byId('paper-hidden').checked,cusps:byId('paper-cusps').checked,clear:byId('paper-clear').checked} : undefined,
        restore(d) {
            mix.value = d.mix ?? .95;
            byId('paper-hidden').checked = d.hidden !== false;
            byId('paper-cusps').checked = d.cusps !== false;
            byId('paper-clear').checked = !!d.clear;
            set(d.paper,!!d.feature,d.feature);
        }
    };
}
