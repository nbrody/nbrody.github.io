import { Matrix2x2, lorentzMatrix, lorentzApply } from './math.js';
import { complexStr, wordText } from './format.js';
import { startUnwrap, stopUnwrap } from './unwrap.js';

const el = id=>document.getElementById(id);
const pi = a=>(a/Math.PI).toFixed(4)+'π';
const num = z=>complexStr(z.re,z.im,3);
const matrix = M=>'['+num(M.a)+'   '+num(M.b)+']\n['+num(M.c)+'   '+num(M.d)+']'+(M.anti?' ∘ conjugation':'');
const svg = content=>'<svg viewBox="0 0 280 118" aria-hidden="true">'+content+'</svg>';
const polygon = (points,fill)=>'<polygon points="'+points.join(' ')+'" stroke="currentColor" stroke-width="1" fill="'+fill+'"/>';
const colors=['#29c5c8','#8e88f8','#edab55','#d26093','#559fea'];

// Draw the two Klein faces in their own planes. Project corresponding vertices
// with the actual pairing, including ideal vertices (homogeneous coordinates).
function pairingFigure(home,i,j) {
    const {poly,walls}=home, face=poly.faces[i], M=walls[i].pairing.alg;
    const L=lorentzMatrix(M), pts=face.vertices.map(v=>poly.vertices[v].k);
    const mapped=pts.map(p=>{
        const q=lorentzApply(L,{x:p.x,y:p.y,z:p.z,w:1});
        return p.clone().set(q.x/q.w,q.y/q.w,q.z/q.w);
    });
    function project(points,id,cx) {
        const {x,y,z}=walls[id].cov, n=points[0].clone().set(x,y,z).normalize();
        const u=n.clone().cross(n.clone().set(0,Math.abs(n.z)>.8?1:0,Math.abs(n.z)>.8?0:1)).normalize();
        const v=n.clone().cross(u);
        const center=points.reduce((s,p)=>s.add(p),n.clone().set(0,0,0)).divideScalar(points.length);
        const scale=43/Math.max(1e-8,...points.map(p=>p.distanceTo(center)));
        return points.map(p=>{
            const d=p.clone().sub(center);
            return [cx+d.dot(u)*scale,50+d.dot(v)*scale];
        });
    }
    let content='<path d="M121 50h37m-8 -6 8 6-8 6" fill="none" stroke="currentColor"/>';
    if (pts.length>=3) {
        const a=project(pts,i,60), b=project(mapped,j,220);
        const order=a.map((_,k)=>k).sort((k,l)=>Math.atan2(a[k][1]-50,a[k][0]-60)-Math.atan2(a[l][1]-50,a[l][0]-60));
        for (const arr of [a,b]) content+=polygon(order.map(k=>arr[k]),'#5687eb35');
        a.forEach(([x,y],k)=>{
            const [u,v]=b[k], color=colors[k%colors.length];
            for (const [cx,cy] of [a[k],b[k]]) content+='<circle cx="'+cx+'" cy="'+cy+'" r="3" fill="'+color+'"/>';
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
                content+='<circle r="3" fill="'+color+'"><animate attributeName="cx" values="'+x+';'+u+';'+u+'" dur="2.4s" repeatCount="indefinite"/><animate attributeName="cy" values="'+y+';'+v+';'+v+'" dur="2.4s" repeatCount="indefinite"/></circle>';
        });
    }
    return svg(content+'<text x="60" y="112">Wall '+i+'</text><text x="220" y="112">Wall '+j+'</text>');
}

function sectors(angles,m) {
    const point=a=>[140+51*Math.sin(a),59-51*Math.cos(a)];
    let a=0, content='<circle cx="140" cy="59" r="51" stroke="currentColor" fill="none" opacity=".3"/>';
    angles.forEach((angle,k)=>{
        const p=point(a); a+=angle;
        content+='<path d="M140 59 L'+p+' A51 51 0 '+(angle>Math.PI?1:0)+' 1 '+point(a)+'Z" fill="'+colors[k%colors.length]+'" stroke="var(--bg)"/>';
    });
    if (m>=1) content+='<path d="M140 59 L'+point(2*Math.PI/m)+'" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2"/>';
    return svg(content);
}

function lattice(shape) {
    if (!shape?.translations.length) return '';
    const [[x,y],[u,v]=[0,0]]=shape.translations;
    const scale=70/Math.max(1e-10,Math.hypot(x,y),Math.hypot(u,v));
    const p=(i,j)=>[140+scale*(x*i+u*j),59-scale*(y*i+v*j)];
    let content='';
    if (shape.rank===2) for (let i=-5;i<=5;i++) for (let j=-5;j<=5;j++)
        content+=polygon([p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)],!i&&!j?'#29c5c888':'#5687eb12');
    for (const q of [p(1,0),p(0,1)]) content+='<path d="M140 59 L'+q+'" stroke="#e99131" stroke-width="3"/>';
    return svg(content);
}

export function proofSteps(home,report) {
    const steps=[], {walls,poly}=home;
    const bad=report.entries.find(e=>e.kind==='fail');
    function add(step) { steps.push(step); }
    if (report.structure?.ok===false) add({label:'Cell structure',ok:false,text:report.structure.problems.join(' ')});
    for (const c of report.pairingChecks) {
        const {i,j}=c;
        if (c.ok && j<i) continue;
        const pair=walls[i].pairing;
        add({label:'Pair walls '+i+' ↔ '+(j>=0?j:'?'),ok:c.ok,ref:{walls:j>=0?[i,j]:[i]},
            text:!c.ok?'The pairing or its inverse failed the face test.':
                'Match the corners using '+wordText(pair.word)+'. The reverse pairing gives the identity ('+c.method+').',
            figure:()=>j>=0?pairingFigure(home,i,j):'',matrix:pair?.alg});
    }
    report.edgeCycles.forEach((c,i)=>{
        let P=Matrix2x2.identity(), sum=0;
        const angles=[];
        c.pairs.forEach(([a,b,id],k)=>{
            const pair=walls[a].pairing, angle=poly.edges[id].angle;
            if (pair) P=pair.alg.mul(P).normalized();
            angles.push(angle); sum+=angle;
            const last=k===c.pairs.length-1, prefix=angles.slice();
            add({label:'Cycle '+(i+1)+' · '+(k+1)+' / '+c.pairs.length,ref:{edges:[id],walls:[a]},edge:id,
                text:'Cross wall '+a+' at edge '+id+'. Sum '+pi(sum)+(c.m?' of 2π/'+c.m:'')+'. '+
                    (last?(c.reason || ('Cycle product to power '+c.m+(c.orderOk?' is identity':' failed or unresolved')+' ('+c.method+'). Angles are numerical.')):'Multiply the next pairing on the left.'),
                ok:last?c.ok:true,figure:()=>sectors(prefix,c.m),matrix:P});
        });
    });
    for (const c of report.cusps) {
        const loops=c.loops.map(l=>wordText(l.word,8)+' · '+(l.type || 'unresolved')+' ('+l.method+')');
        add({label:'Cusp '+c.id,ref:{points:[c.point]},ok:c.loops.every(l=>l.ok),
            text:(c.shape?.rank===2?'A horosphere looks Euclidean. The translation lattice tiles it by parallelograms. ':
                  'Check that each return map preserves a horosphere. ')+loops.join(' · '),figure:()=>lattice(c.shape)});
    }
    if (!report.cuspResolved) add({label:'Cusp completeness',ok:null,text:'Some cusp loops could not be checked.'});
    for (const c of report.membership) {
        const expr=c.expr?.map(l=>'s'+Math.abs(l)+(l<0?'⁻¹':'')).join(' · ') || 'e';
        const name='g'+(c.index+1), seq=c.walls||[];
        const rhs=c.expr?.map(l=>'s'+Math.abs(l)+(l<0?'⁻¹':''))||[];
        let P=Matrix2x2.identity();
        for (const [k,id] of seq.entries()) {
            const pair=walls[id].pairing;
            if (pair) P=pair.alg.mul(P).normalized();
            if (k+1<seq.length) add({label:'Generator '+name+' · fold '+(k+1),
                ok:true,ref:{walls:[id]},matrix:P,
                text:'Fold across wall '+id+'. '+name+' = '+rhs.slice(0,k+1).join(' · ')+' · remaining element. The matrix shows the folds so far.'});
        }
        add({label:'Generator '+name,ok:c.ok,ref:{walls:seq},
            text:c.ok?name+' = '+expr+'. Fold across walls '+(seq.join(' → ') || '(none)')+' to return to the identity ('+c.method+').':
                'The reduction did not verify this generator as a product of face pairings.'});
    }
    if (report.nondiscrete?.exact) steps.unshift({label:'Obstruction',ok:false,text:report.nondiscrete.headline});
    const failed=steps.find(s=>s.ok!==true);
    if (failed && bad) failed.text+=' '+bad.text;
    add({label:'Conclusion · '+report.status,ok:report.status==='verified',ref:bad?.ref,
        text:report.status==='verified'?'The recorded Poincaré checks pass. See Check methods for the numerical geometry and exact relations.':
            (report.nondiscrete?.headline || bad?.text || report.entries.find(e=>e.kind==='warn')?.text || report.log.at(-1))});
    return steps;
}

export function setupProof({app,prepare,mark,invalidate}) {
    const button=el('play-proof'), panel=el('proof'), select=el('proof-step'), auto=el('proof-auto'), unwrap=el('proof-unwrap');
    let steps=[], index=0, timer, playing=false, unwrapped=false;
    function pause() { playing=false; clearTimeout(timer); auto.textContent='Play'; }
    function reset() {
        if (unwrapped) stopUnwrap({animate:false});
        unwrapped=false; unwrap.textContent='Unwrap in 3D';
        mark(null);
    }
    function close() {
        if (panel.hidden) return;
        pause(); reset(); panel.hidden=true; steps=[];
        button.setAttribute('aria-expanded','false');
    }
    function show(i) {
        clearTimeout(timer);
        reset(); index=i; select.selectedIndex=i;
        const step=steps[i], copy=el('proof-copy');
        mark(step.ref);
        el('proof-graphic').innerHTML=step.figure?.() || '';
        copy.textContent=(step.ok?'':'Stopped · ')+step.text;
        copy.classList.toggle('blocked',!step.ok);
        if (step.matrix) {
            const pre=document.createElement('pre');
            pre.textContent=matrix(step.matrix);
            copy.append(pre);
        }
        el('proof-prev').disabled=i===0;
        el('proof-next').disabled=i===steps.length-1;
        unwrap.hidden=step.edge==null;
        if (!step.ok || i===steps.length-1) pause();
        auto.disabled=!step.ok && i!==steps.length-1;
        if (playing) timer=setTimeout(()=>show(i+1),3600);
        auto.textContent=playing?'Pause':i===steps.length-1?'Replay':'Play';
    }
    button.onclick=()=>{
        if (!panel.hidden) return close();
        prepare();
        steps=proofSteps(app.home,app.report);
        select.replaceChildren(...steps.map((s,i)=>new Option((i+1)+' · '+s.label,i)));
        panel.hidden=false; button.setAttribute('aria-expanded','true');
        playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
        show(0);
    };
    select.onchange=()=>{pause();show(select.selectedIndex);};
    el('proof-prev').onclick=()=>{pause();show(index-1);};
    el('proof-next').onclick=()=>{pause();show(index+1);};
    auto.onclick=()=>{
        if (playing) return pause();
        playing=true; show(index===steps.length-1?0:index);
    };
    unwrap.onclick=()=>{
        pause();
        if (unwrapped) return show(index);
        mark(null);
        unwrapped=!!startUnwrap('edge',steps[index].edge,invalidate);
        if (unwrapped) unwrap.textContent='Return to proof';
        invalidate();
    };
    document.addEventListener('visibilitychange',()=>{if (document.hidden) pause();});
    return close;
}
