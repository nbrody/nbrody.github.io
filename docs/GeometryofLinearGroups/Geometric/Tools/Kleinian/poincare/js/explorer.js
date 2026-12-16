import { createDomainService } from './domainService.js';
import { wordText } from './format.js';
const el = id=>document.getElementById(id);
const axes = 'xyz';
const key = input=>JSON.stringify([input.origGens,input.exact,input.maxDepth,input.maxFaces,input.fullDirichlet]);

export function setupExplorer({app,input,move,ready,mark,prepare}) {
    const button = el('explore-point'), panel = el('explorer'), canvas = el('map');
    const ctx = canvas.getContext('2d'), size = canvas.width;
    const worker = createDomainService({version:window.APP_VERSION});
    let epoch = 0, running = false, plane, radius, center, source, signature, min, sym;
    let samples = [], previous, drag, cached = new Map();
    function colorFor({faces,signature,paired}) {
        if (!paired) return '#243049';
        // A stable ramp by face count, with shading for different incidences.
        let h=0;
        for (const c of signature) h=(h*31+c.charCodeAt(0))>>>0;
        return 'hsl('+(182+Math.min(112,faces*3.4))+' 59% '+(39+h%18)+'%)';
    }
    const position = p=>p.map(x=>Number(x.toFixed(4))).join(', ');
    function coords(p) {
        return plane.map((i,j)=>0.5+(p[i]-center[i])*(j?-1:1)/(2*radius));
    }
    function point(x,y) {
        const p = center.slice();
        plane.forEach((i,j)=>p[i]=Math.round((center[i]+(j?0.5-y:x-0.5)*2*radius)*10000)/10000);
        return p;
    }
    const inside = p=>Math.hypot(...p)<=0.95 && p.every(x=>Math.abs(x)<=0.9);
    function paint() {
        ctx.fillStyle = '#0c1425'; ctx.fillRect(0,0,size,size);
        for (const {x,y,w,color} of samples) {
            ctx.fillStyle = color;
            ctx.fillRect((x-w/2)*size,(y-w/2)*size,w*size+1,w*size+1);
        }
        ctx.lineWidth=1.5;
        ctx.strokeStyle='#ffffff66';
        const [a,b]=coords([0,0,0]);
        ctx.beginPath(); ctx.moveTo(size*a,0); ctx.lineTo(size*a,size);
        ctx.moveTo(0,size*b); ctx.lineTo(size,size*b); ctx.stroke();
        for (const {x,y,result} of samples) if (result?.order>1) {
            ctx.fillStyle='white'; ctx.beginPath(); ctx.arc(x*size,y*size,4,0,2*Math.PI); ctx.fill();
        }
        const [x,y]=coords(app.basepointBall);
        ctx.beginPath(); ctx.arc(x*size,y*size,12,0,2*Math.PI);
        ctx.lineWidth=9; ctx.strokeStyle='#071322'; ctx.stroke();
        ctx.lineWidth=5; ctx.strokeStyle='white'; ctx.stroke();
        el('map-position').textContent='('+position(app.basepointBall)+') · '+el('map-plane').value+' slice';
    }
    function stop() {
        epoch++;
        if (running) worker.cancel();
        running = false;
        el('map-scan').textContent='Scan';
    }
    function updateStatus(msg) {
        el('map-status').textContent=msg+' · '+samples.length+' samples · '+new Set(samples.map(s=>s.result?.signature).filter(Boolean)).size+' patterns';
    }
    async function scan() {
        stop();
        if (!ready()) { el('map-status').textContent='Apply the group and wait for the domain.'; return; }
        const run=epoch;
        running=true;
        source=input();
        signature=key(source);
        plane=[...el('map-plane').value].map(c=>axes.indexOf(c));
        radius=Number(el('map-radius').value);
        center=app.basepointBall.slice();
        if (radius===0.9) plane.forEach(i=>center[i]=0);
        samples=[]; min=sym=null;
        for (const [id,title] of [['map-min','Fewest faces'],['map-sym','Symmetry']]) {
            el(id).disabled=true; el(id).textContent=title;
        }
        el('map-scan').textContent='Stop';
        paint();

        let failed=0;
        async function sample(x,y,w) {
            const p=point(x,y);
            if (!inside(p) || run!==epoch) return;
            const id=signature+'|'+p.join(',');
            let result=cached.get(id);
            if (!result) {
                const res=await worker.request({...source,task:'sample',point:p});
                if (run!==epoch) return;
                result=res.result;
                if (result) {
                    if (cached.size>=1024) cached.delete(cached.keys().next().value);
                    cached.set(id,result);
                } else failed++;
            }
            if (!result) return;
            samples.push({x,y,w,result,color:colorFor(result)});
            if (result.faces && result.paired && (!min || min.faces>result.faces)) {
                min={...result,p}; el('map-min').disabled=false; el('map-min').textContent='Fewest · '+min.faces+' faces';
            }
            if (result.order>1 && (!sym || sym.order<result.order)) {
                sym={...result,p}; el('map-sym').disabled=false;
                el('map-sym').textContent='|H| '+(sym.capped?'≥ ':'= ')+sym.order+(sym.exact?' · exact':'');
            }
            if (samples.length%3===1) { paint(); updateStatus(w<1/13?'Refining boundaries':'Sampling'); }
            return result.signature;
        }
        const n=13, grid=[];
        for (let j=0;j<n && run===epoch;j++) for (let k=0;k<n && run===epoch;k++) {
            const i=j%2?n-1-k:k;
            grid[i+n*j]=await sample((i+0.5)/n,(j+0.5)/n,1/n);
        }
        // Refine only cells adjacent to a change in the fingerprint.
        for (let i=0;i<n*n && run===epoch;i++) {
            if (!grid[i] || ![-n,n,...(i%n?[ -1 ]:[]),...(i%n<n-1?[1]:[])].some(d=>grid[i+d] && grid[i+d]!==grid[i])) continue;
            for (const u of [0.25,0.75]) for (const v of [0.25,0.75])
                await sample((i%n+u)/n,(Math.floor(i/n)+v)/n,0.5/n);
        }
        if (run!==epoch) return;
        stop(); paint();
        updateStatus(failed?failed+' failed':'Sampled previews');
    }
    function choose(p) {
        if (!inside(p)) return;
        move(p); paint();
    }
    function pick(e) {
        const r=canvas.getBoundingClientRect();
        const x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
        if (x>=0 && x<=1 && y>=0 && y<=1) choose(point(x,y));
    }
    canvas.onpointerdown=e=>{ if (e.isPrimary && plane) { drag=e.pointerId; canvas.setPointerCapture(drag); pick(e); } };
    canvas.onpointermove=e=>{
        if (drag===e.pointerId) return pick(e);
        const x=e.offsetX/canvas.clientWidth, y=e.offsetY/canvas.clientHeight;
        const cell=samples.findLast(s=>Math.max(Math.abs(x-s.x),Math.abs(y-s.y))<=s.w/2);
        if (cell) el('map-position').textContent='Sample ('+position(point(cell.x,cell.y))+') · '+cell.result.faces+' faces · |H| '+(cell.result.capped?'≥ ':'= ')+cell.result.order;
    };
    canvas.onpointerleave=()=>{ if (plane) paint(); };
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onkeydown=e=>{
        if (!plane || !e.key.startsWith('Arrow')) return;
        e.preventDefault();
        const [x,y]=coords(app.basepointBall), step=e.shiftKey?0.05:0.005;
        choose(point(x+step*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),y+step*((e.key==='ArrowDown')-(e.key==='ArrowUp'))));
    };
    el('map-min').onclick=()=>choose(min.p);
    el('map-sym').onclick=()=>choose(sym.p);
    el('map-scan').onclick=()=>{ if (!running) scan(); else {stop(); updateStatus('Stopped');} };
    el('map-plane').onchange=el('map-radius').onchange=scan;
    function changed(event) {
        if (panel.hidden || !app.home || !plane) return;
        const data=input();
        if (key(data)!==signature || center.some((x,i)=>!plane.includes(i) && x!==data.basepointBall[i])) {
            previous=null; scan(); return;
        }
        paint();
        const walls=app.home.walls, words=new Set(walls.map(w=>w.word.join(',')));
        const added=walls.flatMap((w,i)=>previous && !previous.has(w.word.join(','))?[i]:[]);
        const lost=previous?[...previous].filter(w=>!words.has(w)):[];
        el('map-change').textContent=walls.length+' faces · '+app.home.poly.vertices.length+' vertices'+
            (added.length || lost.length?' · dual neighbors +'+added.length+' / −'+lost.length+
            (added.length?' · new '+added.slice(0,3).map(i=>wordText(walls[i].word,6)).join(', '):''):'');
        if (added.length) mark({walls:added});
        if (event?.type!=='poincare:preview') previous=words;
    }
    button.onclick=()=>{
        panel.hidden=!panel.hidden;
        button.setAttribute('aria-expanded',!panel.hidden);
        if (panel.hidden) {stop(); mark(null); previous=null;}
        else {
            if (el('bp-y').disabled) el('map-plane').value='xz';
            prepare();
            scan(); changed();
        }
    };
    window.addEventListener('poincare:preview',changed);
    window.addEventListener('poincare:refreshed',changed);
    window.addEventListener('poincare:edit',()=>{ if (!panel.hidden) button.click(); });
}
