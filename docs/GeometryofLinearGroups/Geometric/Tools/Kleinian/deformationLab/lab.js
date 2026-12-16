import { cellView } from '../poincare/js/cellView.js';
import { createPleatedSurface } from './pleated.js';
import { Group } from 'three';
import { drawCayley } from '../poincare/js/cayley.js';
import { buildGroup } from '../poincare/js/matrixInput.js';
import { arrToMat } from '../poincare/js/compute.js';
import { Matrix2x2, getCayleyGraph } from '../poincare/js/math.js';
import { encodeState,decodeState } from '../poincare/js/permalink.js';
import { experimentClient } from '../poincare/js/experimentClient.js';
import { families,parameters,initial,sample,normalize,decimal } from './model.js';
import { setupSheet } from '../poincare/js/controlPanel.js';
import { presets,preset,compile,bendSource } from './lamination.js';
import { createFolds } from './folds.js';
import { parameterMap } from './map.js';
import { el,formula,inline,realValue,slopeValue,fraction,bind,read,write,reflow,caption,libraryText } from './fields.js';

for (const node of document.querySelectorAll('[data-math]')) formula(node,node.dataset.math);
for (const id of ['re','im']) bind(id,editPoint);
for (const id of ['seam','left','lw','right','rw']) bind(id,editCurves);
bind('word',editWord);
const view=cellView(el('globe'),pickFace), pleated=createPleatedSurface(view.scene);
const worker=experimentClient();
function label(p) {
    const re=Number(p.re.toFixed(4)),im=Number(p.im.toFixed(4));
    if (!im) return String(re);
    return (re ? re+(im>0 ? '+' : '-') : im<0 ? '-' : '')+(Math.abs(im)===1 ? '' : Math.abs(im))+'i';
}
const word=()=>read('word').replaceAll('\\cdot','·') || 'a';
let base, param, origin, point, ends, roots, bend, mode='both', last, timer, playing;
let epoch=0, previewing=false, pending=null;
const folds=createFolds(view.scene);
let config,plan;
const source=p=>bend && (plan.custom || plan.seam!==1) ? bendSource(base,plan,p) : sample(base,param,p);
const map=parameterMap({move,source,word});
const shown=n=>n==null ? '—' : Number(n.toPrecision(6));

function shape() {
    const on=bend && el('pleat').checked;
    const useFolds=on && (plan.custom || !plan.seam);
    folds.update(useFolds ? plan : null,+el('pieces').value,point);
    pleated.setEnabled(on && !useFolds);
    if (on && !useFolds) {
        pleated.setDepth(+el('pieces').value);
        pleated.setOpacity(.42);
        pleated.update({theta:point.im*plan.seam,twist:point.re*plan.seam,viewMat:Matrix2x2.identity(),
            toWorld:p=>p,colors:[0x48d5c3,0xd197fc]});
    }
    view.draw();
}
el('pieces').onchange=el('pleat').onchange=shape;
const graph=new Group();
view.scene.add(graph);
let selected=-1, lastSource, graphKey;
function pickFace(index) {
    selected=index===selected ? -1 : index;
    render();
}
function graphLayer(walls,light) {
    const kind=el('graph').value;
    if (graphKey && graphKey.last===last && graphKey.kind===kind && graphKey.light===light) return;
    graphKey={last,kind,light};
    for (const obj of graph.children) {
        obj.geometry.dispose();
        obj.material.dispose();
        if (obj.isInstancedMesh) obj.dispose();
    }
    graph.clear();
    const note=el('graph-note');
    note.hidden=kind==='off' || !last;
    if (note.hidden) return;
    const generators=kind==='pairs' ? walls.flatMap((w,i)=>{
        const p=w.pairing;
        return p && p.partner>=i ? [arrToMat(p.alg)] : [];
    }) : buildGroup(lastSource,{numerical:true}).matrices;
    if (!generators.length) {
        note.textContent='No face pairings available at this point.';
        return;
    }
    const depth=generators.length>5 ? 2 : 3;
    const data=getCayleyGraph(generators.flatMap(g=>[g,g.inv().normalized()]),depth,Matrix2x2.identity(),1500);
    drawCayley(graph,data,{
        colors:light ? [0x0284c7,0xdb2777,0xb45309,0x15803d,0x7c3aed,0xe11d48] :
            [0x38bdf8,0xf472b6,0xfbbf24,0x22c55e,0xa78bfa,0xfb7185],
        light,bg:light ? 0xeef1f8 : 0x05070f,fast:last.status==='Preview'
    });
    note.textContent='Depth '+depth+' · '+data.points.length+' group elements. Lower domain opacity to see inside.';
}
function render() {
    const walls=last?.domain.walls || [], light=document.documentElement.classList.contains('light');
    const opacity=+el('opacity').value;
    el('opacity').disabled=mode==='limit';
    if (!walls[selected] || mode==='limit' || !opacity) selected=-1;
    const badge=el('picked');
    badge.hidden=selected<0;
    if (selected>=0) {
        const partner=walls[selected].pairing?.partner;
        const first=document.createElement('span');
        first.className='first'; first.textContent='Face '+(selected+1);
        badge.replaceChildren(first);
        if (partner>=0 && partner!==selected) {
            const other=document.createElement('span');
            other.className='partner'; other.textContent='Face '+(partner+1);
            badge.append(' ↔ ',other);
        } else badge.append(partner===selected ? ' · self-paired' : ' · unpaired');
        badge.append('  ×');
    }
    graphLayer(walls,light);
    view.show(walls,{mode,light,selected,opacity});
}
el('graph').onchange=render;
el('opacity').oninput=render;
el('picked').onclick=()=>pickFace(-1);
function setMode(next) {
    mode=next;
    for (const b of el('modes').children) {
        b.classList.toggle('active',mode===b.dataset.mode);
        b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
    }
    render();
}
for (const b of el('modes').children) b.onclick=()=>setMode(b.dataset.mode);
el('reset-view').onclick=view.reset;

function status(text,method='',detail='') {
    el('verdict').textContent=text;
    el('verdict').dataset.warn=String(['Nondiscrete','Unresolved','Error'].includes(text));
    el('method').textContent=method;
    inline(el('detail'),...libraryText(detail));
}
function readings(r) {
    formula('word-label',read('word') || 'a');
    el('walls').textContent=r?.domain.walls.length ?? '—';
    for (const key of ['length','volume']) el(key).textContent=shown(r?.[key]);
    const homology=r?.homology?.replaceAll('ℤ','\\Z').replaceAll('⊕','\\oplus ')
        .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,s=>'^{'+[...s].map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')+'}');
    formula('homology',homology || '\\cdots');
    formula('trace',r?.trace ? label(r.trace) : '\\cdots');
    el('word-error').textContent=r?.wordError || '';
}
function error(message) {
    last=null;render();readings(null);
    el('open').removeAttribute('href');
    status('Error','',message);
}
async function check(id,s) {
    if (epoch!==id) return;
    pending=null;

    status('Checking','Domain and relations');
    const response=await worker.request({source:s,word:word()});
    if (id!==epoch || response.stale) return;
    if (response.error) return error(response.error);
    lastSource=s;selected=-1;
    const r=last=response.result;
    render();readings(r);
    const exact=r.exact ? 'Exact input · numerical geometry' : 'Numerical input and geometry';
    status(!r.exact && r.status==='Verified' ? 'Numerical pass' : r.status,exact,r.wordError || r.detail ||
        (bend && !r.exact ? 'The displayed folds are a finite preview. The deformed matrices are evaluated numerically.' : r.reason) ||
        (r.status==='Verified' ? 'Shortest length found in this search. Volume is shown for verified finite-volume cells.' :
        'Open the group in Poincaré to inspect the checks. Lengths are provisional.'));
    el('open').href='../poincare/'+encodeState(s);
}

// One running preview and one replaceable request. A full computation can
// interrupt a preview and never inherits a verdict from a previous point.
async function preview() {
    if (previewing || !pending) return;
    previewing=true;
    const task=pending;
    pending=null;
    const out=await worker.request(task.data);
    previewing=false;
    if (out.result && (task.id===epoch || pending)) {
        lastSource=task.data.source;selected=-1;
        last=out.result;
        render();
        if (task.id===epoch) readings(last);
    }
    if (pending) preview();
}

function stop() {
    cancelAnimationFrame(playing);
    playing=0;el('play').textContent='Play';
}
function updatePath() {
    formula('endpoints',ends.map(label).join('\\to '));
    map.position(point,ends);
}
function move(p,animate=false,immediate=false) {
    if (![p.re,p.im].every(x=>Number.isFinite(x) && Math.abs(x)<1e8)) {
        stop();clearTimeout(timer);epoch++;pending=null;worker.cancel();
        return error('Parameter outside display range. Reset the slice to continue.');
    }
    if (!animate) stop();
    clearTimeout(timer);
    const id=++epoch;
    point=p;
    el('input-error').textContent='';
    write('re',p.input?.[0] ?? decimal(p.re));
    write('im',p.input?.[1] ?? decimal(p.im));
    el('root').value=p.root==null ? '' : p.root;
    if (roots.length) caption('root',...(p.root==null ? ['Free parameter'] : ['Root '+(p.root+1)+' · ',[label(p)]]));
    if (bend) {
        for (const [name,value,min] of [['theta',p.im,3.141],['twist',p.re,3]]) {
            const control=el(name);
            const bound=Math.max(min,Math.ceil(Math.abs(value)*1000)/1000);
            control.min=-bound;control.max=bound;control.value=value;
        }
    }
    formula('live',label(p));
    updatePath();
    let s;
    try {
        s=source(p);
        shape();
    } catch (err) {
        stop();pending=null;worker.cancel();
        folds.update(null);pleated.setEnabled(false);
        return error(err.message);
    }
    readings(null);
    el('open').removeAttribute('href');
    status('Preview','Waiting for checks');
    if (immediate) return check(id,s);
    pending={id,data:{source:s,word:word(),preview:true}};
    preview();
    if (!animate) timer=setTimeout(()=>check(id,s),350);
}
function endpoint(which) {
    stop();ends[which]=point;el('path').value=which*1000;
    updatePath();move(point);
}
el('from').onclick=()=>endpoint(0);
el('to').onclick=()=>endpoint(1);
function along(t,animate) {
    el('path').value=Math.round(t*1000);
    const [a,b]=ends;
    move(t===0 ? a : t===1 ? b : {re:decimal(a.re+(b.re-a.re)*t),im:decimal(a.im+(b.im-a.im)*t)},animate);
}
el('path').oninput=e=>along(+e.target.value/1000,false);
el('play').onclick=()=>{
    if (playing) return move(point);
    const progress=+el('path').value/1000;
    let start=performance.now()-(progress===1 ? 0 : progress)*6400, lastTick=0;
    el('play').textContent='Pause';
    const tick=now=>{
        if (now-start>=6400) {along(1,false);return;}
        if (now-lastTick>80) {along(Math.max(0,(now-start)/6400),true);lastTick=now;}
        playing=requestAnimationFrame(tick);
    };
    playing=requestAnimationFrame(tick);
};
function editPoint() {
    try {
        const input=[read('re'),read('im')];
        const re=realValue(input[0]),im=realValue(input[1]);
        if (Math.max(Math.abs(re),Math.abs(im))>=1e8) throw Error('Parameter outside display range.');
        move({re,im,input});
    } catch (err) {
        el('input-error').textContent=err.message+' Showing the last valid point.';
    }
}
for (const key of ['theta','twist']) el(key).oninput=()=>move({re:+el('twist').value,im:+el('theta').value});
el('root').onchange=e=>{
    const i=+e.target.value;
    if (e.target.value!=='') move({...roots[i],root:i},false,true);
};
function editWord() {
    if (el('metric').value==='trace') map.run();
    move(point,false,true);
};
function range() {return bend ? 3.15 : Math.max(1.35,Math.hypot(point.re,point.im)*.6);}
function setLine(real) {
    el('real').checked=real;
    el('im').inert=el('theta').disabled=real;
    el('root').hidden=real || !roots.length;
}
el('real').onchange=()=>{
    const real=el('real').checked;
    setLine(real);
    const project=p=>p.im ? {re:p.re,im:0} : p;
    if (real) {point=project(point);ends=ends.map(project);}
    map.setup(point,ends,real,range());
    move(point,false,true);map.run();
};

for (const [id,[name]] of Object.entries(presets)) el('curve').add(new Option(name,id));
el('curve').add(new Option('Custom slopes & weights','custom'));
function configure(next) {
    const result=compile(next);
    config=next;
    plan=result;
    for (const key of ['seam','lw','rw','left','right']) write(key,config.input?.[key] ?? fraction(config[key]));
    el('limit').value=config.limit;
    el('unit').checked=config.unit;
    el('invalid').textContent='';
    el('curve').value=Object.keys(presets).find(id=>{
        const example=preset(id);
        return Object.keys(example).every(k=>k==='input' || example[k]===config[k]);
    }) || 'custom';
    const id=el('curve').value;
    const captions={seam:['Separating seam ',['\\gamma']],pants:[['\\gamma+A+DC']]};
    caption('curve',...(captions[id] || (id.length===1 ? [[id.toUpperCase()],presets[id][0].slice(1)] : [el('curve').selectedOptions[0].text])));
    const support=el('support');
    support.replaceChildren();
    function describe(parts,cls) {
        const node=document.createElement('div');
        node.className=cls;inline(node,...parts);
        support.append(node);
    }
    if (plan.seam) describe([['\\gamma=[A,B]'],' · weight ',[String(plan.seam)]],'gold');
    plan.curves.forEach(({name,ratio,weight,approx},i)=>{
        if (!weight) return;
        // Break long words only between factors. Consecutive equal
        // generators are displayed as powers.
        const letters=name.match(/[A-D](?:⁻¹)?/g);
        const chunks=[];
        for (let j=0;j<letters.length;) {
            const start=j, letter=letters[j++];
            while (letters[j]===letter) j++;
            const power=(j-start)*(letter.length>1 ? -1 : 1);
            const factor=letter[0]+(power===1 ? '' : '^{'+power+'}');
            if (!chunks.length || chunks.at(-1)[0].length>=10) chunks.push(['']);
            chunks.at(-1)[0]+=factor;
        }
        describe([[(approx ? '\\approx ' : '')+fraction(ratio)],' · ',...chunks,' · weight ',[String(shown(weight))]],i ? 'violet' : 'mint');
    });
    if (!support.children.length) describe(['All weights are zero. The group stays fixed.'],'');
}
function changeCurve(next) {
    try { configure(next); }
    catch (err) {
        el('invalid').textContent=err.message+' Showing the last valid settings.';
        return;
    }
    map.setup(point,ends,el('real').checked,range());
    move(point,false,true);
    autoScan();
}
el('curve').onchange=e=>{
    const id=e.target.value;
    if (id==='custom') {
        el('editor').open=true;
        reflow();el('left').MathQuill().focus();
        return;
    }
    changeCurve(preset(id));
    el('editor').open=id==='golden' || id==='pants';
};
function editCurves() {
    try {
        const keys=['seam','left','lw','right','rw'];
        const input=Object.fromEntries(keys.map(k=>[k,read(k)]));
        changeCurve({input,seam:realValue(input.seam),left:slopeValue(input.left),lw:realValue(input.lw),
            right:slopeValue(input.right),rw:realValue(input.rw),
            unit:el('unit').checked,limit:+el('limit').value});
    } catch (err) {
        el('invalid').textContent=err.message+' Showing the last valid settings.';
    }
}
el('editor').ontoggle=reflow;
el('unit').onchange=el('limit').onchange=editCurves;
function autoScan() {
    if (el('tab-map').classList.contains('active') && ['trace','faces'].includes(el('metric').value)) map.run();
}
function choose(index=0,saved=null) {
    const item=families[+el('family').value];
    param=parameters(base)[index];el('param').value=index;
    bend=!!item.bend && index===0;
    caption('param',...(bend ? [['q=t+i\\theta']] : 'g' in param ? [['g_{'+(param.g+1)+'}'],' · ',['abcd'[param.k]],' offset'] : [[param.name]]));
    el('bend').hidden=el('layer').hidden=el('layers-note').hidden=!bend;
    if (bend) {
        configure(saved?.lamination || config || preset('seam'));
        el('editor').open=el('curve').value==='custom' || el('curve').value==='golden' || el('curve').value==='pants';
    }
    const first=initial(base,param);
    roots=first.roots;
    origin={re:first.re,im:first.im,root:first.root,original:true};
    el('root').replaceChildren(new Option('Free parameter',''));
    for (const [i,z] of roots.entries()) el('root').add(new Option('Root '+(i+1)+' · '+label(z),i));
    const end=!index && item.end;
    point=saved?.point || origin;
    ends=saved?.ends || [origin,end ? {re:end[0],im:end[1]} : {re:origin.re+.6,im:origin.im}];
    const real=saved?.real ?? (!!item.real && !index);
    el('pleat').checked=saved?.pleat ?? true;
    el('pieces').value=saved?.pieces || '2';
    setLine(real);
    el('path').value=saved?.progress || 0;
    map.setup(point,ends,real,range());
    move(point,false,true);
    autoScan();
}
el('reset').onclick=()=>choose(+el('param').value);
el('param').onchange=e=>choose(+e.target.value);
function load(i,saved=null) {
    const item=families[i];
    const next=normalize(item);
    const params=parameters(next);
    initial(next,params[saved?.index || 0]);
    base=next;
    el('family').value=i;
    caption('family',...libraryText(el('family').selectedOptions[0].text));
    inline(el('hint'),...(item.hint || libraryText(item.desc || 'Change one constant or add an offset to any matrix entry.')));
    write('word',saved?.word || (item.bend ? 'abcd' : base.mats.length===1 ? 'a' : 'ab'));
    el('metric').value=saved?.metric || 'trace';
    metricCaption();
    el('graph').value=saved?.graph || 'off';
    el('opacity').value=saved?.opacity ?? 1;
    last=null;selected=-1;
    setMode(saved?.mode || (item.bend ? 'limit' : 'both'));
    choose(saved?.index || 0,saved);
}
function metricCaption() {
    const menu=el('metric');
    caption('metric',menu.value==='trace' ? ['\\left|\\mathrm{tr}^2/\\det-4\\right|'] : menu.selectedOptions[0].text);
}
el('metric').addEventListener('change',metricCaption);
families.forEach((f,i)=>el('family').add(new Option(f.name.replace('2<sup>1/3</sup>','∛2'),i)));
el('family').onchange=e=>load(+e.target.value);
function restore(s) {
    if (!s) throw Error('Paste a valid Poincaré link.');
    const saved=s.lab;
    const valid=p=>p && [p.re,p.im].every(x=>Number.isFinite(x) && Math.abs(x)<1e8);
    if (saved && (!valid(saved.point) || !Array.isArray(saved.ends) ||
        saved.ends.length!==2 || !saved.ends.every(valid) || !Number.isInteger(saved.index)))
        throw Error('Cannot read this lab path.');
    if (saved?.lamination) compile(saved.lamination);
    if (saved && !['1','2','3','4'].includes(String(saved.pieces || '2')))
        throw Error('Unknown surface depth.');
    const data=normalize(s);
    const candidates=parameters(data);
    if (!candidates[saved?.index || 0]) throw Error('Missing parameter.');
    initial(data,candidates[saved?.index || 0]);
    const i=families.findIndex(f=>JSON.stringify(normalize(f))===JSON.stringify(data));
    if (i!==-1) return load(i,saved);
    const k=families.length;
    families.push({...data,name:'Imported group'});
    el('family').add(new Option('Imported group',k));
    load(k,saved);
}
el('import').onclick=()=>el('import-box').showModal();
el('cancel').onclick=()=>el('import-box').close();
el('import-form').onsubmit=e=>{
    e.preventDefault();
    try {
        restore(decodeState(el('link').value));
        el('import-box').close();el('error').textContent='';
    } catch(err) {el('error').textContent=err.message;}
};
el('share').onclick=async()=>{
    const lab={lamination:bend ? config : undefined,index:+el('param').value,point,ends,progress:+el('path').value,mode,real:el('real').checked,
        graph:el('graph').value,opacity:+el('opacity').value,
        word:word(),metric:el('metric').value,pleat:el('pleat').checked,pieces:el('pieces').value};
    const url=location.href.split('#')[0]+encodeState({...base,lab});
    try {
        await navigator.clipboard.writeText(url);
        el('share').textContent='Copied';
        setTimeout(()=>el('share').textContent='Copy link',1500);
    } catch { prompt('Copy this lab link',url); }
};
const panel=el('control-panel');
setupSheet();
function collapse(hidden) {
    panel.classList.toggle('collapsed',hidden);
    el('collapse-btn').firstElementChild.textContent=hidden ? '+' : '×';
    el('collapse-btn').setAttribute('aria-label',hidden ? 'Show controls' : 'Collapse controls');
}
el('collapse-btn').onclick=()=>collapse(!panel.classList.contains('collapsed'));
function tab(name) {
    collapse(false);
    for (const btn of panel.querySelectorAll('[data-tab]')) {
        const active=btn.dataset.tab===name;
        btn.classList.toggle('active',active);
        btn.setAttribute('aria-pressed',active);
        el('tab-'+btn.dataset.tab).classList.toggle('active',active);
    }
    panel.querySelector('.panel-content').scrollTop=0;
    panel.dispatchEvent(new CustomEvent('lab-layout',{detail:name==='map'}));
    reflow();
    if (name==='map' && !map.sampled()) autoScan();
}
for (const btn of panel.querySelectorAll('[data-tab]')) btn.onclick=()=>tab(btn.dataset.tab);
el('verdict').onclick=()=>tab('info');
el('help-btn').onclick=()=>{ el('lab-guide').showModal();reflow(); };
el('theme-btn').onclick=el('theme').onclick=()=>{
    const light=document.documentElement.classList.toggle('light');
    const text=light ? 'Dark mode' : 'Light mode';
    el('theme').textContent=el('theme-btn').title=text;
    el('theme-btn').setAttribute('aria-label',text);
    render();
};
window.addEventListener('keydown',e=>{
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,select,textarea,dialog') || document.querySelector('dialog[open]')) return;
    if (e.key==='?') el('help-btn').click();
    if (e.key.toLowerCase()==='h') el('collapse-btn').click();
});
tab('group');
try {
    document.fonts.ready.then(reflow);
    if (location.hash) restore(decodeState(location.hash));
    else load(0);
} catch(err) {load(0);el('detail').textContent=err.message;}
