import { cellView } from '../poincare/js/cellView.js';
import { createPleatedSurface } from './pleated.js';
import { Matrix2x2 } from '../poincare/js/math.js';
import { encodeState,decodeState } from '../poincare/js/permalink.js';
import { complexStr } from '../poincare/js/format.js';
import { experimentClient } from '../poincare/js/experimentClient.js';
import { families,parameters,initial,sample,normalize,decimal } from './model.js';
import { parameterMap } from './map.js';

const el=id=>document.getElementById(id);
const view=cellView(el('globe')), pleated=createPleatedSurface(view.scene);
const worker=experimentClient();
const label=p=>complexStr(p.re,p.im,4);
const word=()=>el('word').value.trim() || 'a';
let base, param, origin, point, ends, roots, bend, mode='both', last, timer, playing;
let epoch=0, previewing=false, pending=null;
const source=p=>sample(base,param,p);
const map=parameterMap({move,source,word});
const shown=n=>n==null ? '—' : Number(n.toPrecision(6));

function shape() {
    const on=bend && el('pleat').checked;
    pleated.setEnabled(on);
    if (on) {
        pleated.setDepth(+el('pieces').value);
        pleated.setOpacity(.42);
        pleated.update({theta:point.im,twist:point.re,viewMat:Matrix2x2.identity(),
            toWorld:p=>p,colors:[0x48d5c3,0xd197fc]});
    }
    view.draw();
}
el('pieces').onchange=el('pleat').onchange=shape;
function render() {
    view.show(last?.domain.walls || [],{mode});
}
function setMode(next) {
    mode=next;
    for (const b of el('modes').children) b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
    render();
}
for (const b of el('modes').children) b.onclick=()=>setMode(b.dataset.mode);
el('reset-view').onclick=view.reset;

function status(text,method='',detail='') {
    el('verdict').textContent=text;
    el('verdict').dataset.warn=String(['Nondiscrete','Unresolved','Error'].includes(text));
    el('method').textContent=method;
    el('detail').textContent=detail;
}
function readings(r) {
    el('walls').textContent=r?.domain.walls.length ?? '—';
    for (const key of ['length','volume']) el(key).textContent=shown(r?.[key]);
    el('homology').textContent=r?.homology || '—';
    el('trace').textContent=r?.trace ? label(r.trace) : '—';
}
function error(message) {
    last=null;render();readings(null);
    el('open').removeAttribute('href');
    status('Error','',message);
}
async function check(id) {
    if (epoch!==id) return;
    pending=null;
    const s=source(point);
    status('Checking','Domain and relations');
    const response=await worker.request({source:s,word:word()});
    if (id!==epoch || response.stale) return;
    if (response.error) return error(response.error);
    const r=last=response.result;
    render();readings(r);
    const exact=r.exact ? 'Exact input · numerical geometry' : 'Numerical input and geometry';
    status(!r.exact && r.status==='Verified' ? 'Numerical pass' : r.status,exact,r.wordError || r.detail || r.reason ||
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
    el('endpoints').textContent=ends.map(label).join('   →   ');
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
    el('re').value=decimal(p.re);el('im').value=decimal(p.im);
    el('root').value=p.root==null ? '' : p.root;
    if (bend) {
        for (const [name,value,min] of [['theta',p.im,3.141],['twist',p.re,3]]) {
            const control=el(name);
            const bound=Math.max(min,Math.ceil(Math.abs(value)*1000)/1000);
            control.min=-bound;control.max=bound;control.value=value;
        }
    }
    updatePath();shape();
    readings(null);
    el('open').removeAttribute('href');
    status('Preview','Waiting for checks');
    if (immediate) return check(id);
    pending={id,data:{source:source(p),word:word(),preview:true}};
    preview();
    if (!animate) timer=setTimeout(()=>check(id),350);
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
for (const key of ['re','im']) el(key).onchange=()=>{
    const re=el('re').valueAsNumber,im=el('im').valueAsNumber;
    if (![re,im].every(v=>Number.isFinite(v)&&Math.abs(v)<1e8)) return move(point);
    move({re,im});
};
for (const key of ['theta','twist']) el(key).oninput=()=>move({re:+el('twist').value,im:+el('theta').value});
el('root').onchange=e=>{
    const i=+e.target.value;
    if (e.target.value!=='') move({...roots[i],root:i},false,true);
};
el('word').onchange=()=>{
    if (el('metric').value==='trace') map.run();
    move(point,false,true);
};
function range() {return bend ? 3.15 : Math.max(1.35,Math.hypot(point.re,point.im)*.6);}
function setLine(real) {
    el('real').checked=real;
    el('im').disabled=el('theta').disabled=real;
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

function choose(index=0,saved=null) {
    const item=families[+el('family').value];
    param=parameters(base)[index];el('param').value=index;
    bend=!!item.bend && index===0;
    el('bend').hidden=!bend;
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
    if (['trace','faces'].includes(el('metric').value)) map.run();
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
    el('hint').textContent=item.hint || item.desc || 'Change one constant or add an offset to any matrix entry.';
    el('param').replaceChildren(...params.map((p,k)=>new Option(item.bend && !k ? 'q = t + iθ' : p.name,k)));
    el('word').value=saved?.word || (item.bend ? 'ac' : base.mats.length===1 ? 'a' : 'ab');
    el('metric').value=saved?.metric || 'trace';
    setMode(saved?.mode || (item.bend ? 'limit' : 'both'));
    choose(saved?.index || 0,saved);
}
families.forEach((f,i)=>el('family').add(new Option(f.name,i)));
el('family').onchange=e=>load(+e.target.value);
function restore(s) {
    if (!s) throw Error('Paste a valid Poincaré link.');
    const saved=s.lab;
    const valid=p=>p && [p.re,p.im].every(x=>Number.isFinite(x) && Math.abs(x)<1e8);
    if (saved && (!valid(saved.point) || !Array.isArray(saved.ends) ||
        saved.ends.length!==2 || !saved.ends.every(valid) || !Number.isInteger(saved.index)))
        throw Error('Cannot read this lab path.');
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
    const lab={index:+el('param').value,point,ends,progress:+el('path').value,mode,real:el('real').checked,
        word:word(),metric:el('metric').value,pleat:el('pleat').checked,pieces:el('pieces').value};
    const url=location.href.split('#')[0]+encodeState({...base,lab});
    try {
        await navigator.clipboard.writeText(url);
        el('share').textContent='Copied';
        setTimeout(()=>el('share').textContent='Copy link',1500);
    } catch { prompt('Copy this lab link',url); }
};
try {
    if (location.hash) restore(decodeState(location.hash));
    else load(0);
} catch(err) {load(0);el('detail').textContent=err.message;}
