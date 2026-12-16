import { cellView } from './cellView.js';
import { createDomainService } from './domainService.js';
import { experimentClient } from './experimentClient.js';
import { conjugateSource } from './embeddings.js';
import { complexStr, wordText } from './format.js';
import { encodeState } from './permalink.js';
import { frames } from './construction.js';

const el=id=>document.getElementById(id);
const label=z=>complexStr(z.re,z.im,5);
const narrative={
    start:['Start with the ball','The mint point is the Dirichlet center. Each orbit point can impose a new inequality.'],
    orbit:['Locate an orbit point','Apply the word to the center. Its image is marked in gold.'],
    bisect:['Draw the bisector','The gold disk separates the two points. The gold cap at infinity is on the far side.'],
    seed:['Cut the cell','Keep the side nearer the center. The new wall is gold.'],
    closure:['Close under products','A product or reduction discovered another cut. Intersect it with the existing cell.'],
    completion:['Complete the cell','A further check found a missing wall. The face pairings will be recomputed.'],
    prune:['Remove redundant walls','Later cuts left these inequalities with no exposed face. The cell stays the same.'],
    pair:['Identify face partners','Matching colors follow the pairing maps. A wall can also pair to itself.']
};
export function setupDiscovery({input,ready,original}) {
    const dialog=el('discovery'), message=el('discovery-message'), slider=el('cut-slider');
    const movie=createDomainService({version:window.APP_VERSION}), worker=experimentClient();
    const play=el('cut-play'), open=el('embedding-open');
    let view, timer, sequence, trace, generation=0;
    function stop() {
        clearTimeout(timer); timer=null; play.textContent='Play';
    }
    function cancel() {
        generation++; stop(); movie.cancel(); worker.cancel();
    }
    dialog.onclose=cancel;
    dialog.addEventListener('keydown',e=>e.stopPropagation());
    el('discovery-close').onclick=()=>dialog.close();
    el('cell-reset').onclick=()=>view.reset();
    function begin(title) {
        cancel();
        el('discovery-title').textContent=title;
        el('cut-controls').hidden=el('embedding-controls').hidden=true;
        open.hidden=true;
        dialog.showModal();
        view ??= cellView(el('cell-view'));
        view.reset();
        view.show([]);
        message.textContent='Computing…';
        return generation;
    }
    function step(i) {
        slider.value=String(i);
        const frame=sequence[+slider.value], {phase,active,center,point,partners,last}=frame;
        const cut=phase==='bisect' ? trace.walls[last].cov : null;
        const adding=['closure','seed','completion'].includes(phase);
        const walls=active.map((id,j)=>({...trace.walls[id],id,pairing:partners && {partner:partners[j]}}));
        view.show(walls,{center,point,cut,highlight:adding ? walls.length-1 : -1});
        const [title,caption]=narrative[phase];
        el('cut-title').textContent=title;
        el('cut-index').textContent=(+slider.value+1)+' / '+sequence.length+' · '+walls.length+' walls';
        el('cut-word').textContent=partners ? partners.filter(p=>p>=0).length+' of '+walls.length+' walls matched' :
            phase==='prune' ? frame.removed+' removed' :
            phase==='start' ? (i ? 'Stabilizer found · restart' : 'Initial cell') : wordText(trace.walls[last].word);
        message.textContent=caption;
        el('cut-prev').disabled=+slider.value===0;
        el('cut-next').disabled=+slider.value===+slider.max;
        if (el('cut-next').disabled) stop();
    }
    const seek=i=>{stop();step(i);};
    slider.oninput=()=>seek(+slider.value);
    el('cut-prev').onclick=()=>seek(+slider.value-1);
    el('cut-next').onclick=()=>seek(+slider.value+1);
    el('cut-rewind').onclick=()=>seek(0);
    play.onclick=()=>{
        if (timer) return stop();
        if (+slider.value===+slider.max) step(0);
        play.textContent='Pause';
        function tick() {
            step(+slider.value+1);
            if (+slider.value<+slider.max) schedule();
        }
        function schedule() { timer=setTimeout(tick,1100/Number(el('cut-speed').value)); }
        schedule();
    };
    el('play-construction').onclick=async()=>{
        if (!ready()) return;
        const id=begin('Build the Dirichlet domain');
        const reply=await movie.request({...input(),construction:true,ford:null});
        if (id!==generation || reply.stale) return;
        if (reply.error) { message.textContent=reply.error; return; }
        trace=reply.result;
        sequence=frames(trace);
        slider.max=sequence.length-1;
        el('cut-controls').hidden=false;
        step(0);
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) play.click();
    };
    el('embeddings').onclick=async()=>{
        if (!ready()) return;
        const id=begin('Galois conjugates');
        const data=input();
        if (!data.exact) {message.textContent='Apply exact algebraic inputs to explore embeddings.';return;}
        const reply=await worker.request({field:data.exact});
        if (id!==generation) return;
        if (reply.error) {message.textContent=reply.error;return;}
        const field=reply.result, list=el('embedding-list');
        list.replaceChildren();
        el('embedding-controls').hidden=false;
        const real=field.choices.filter(c=>!c.root.im).length;
        el('embedding-count').textContent=field.choices.length+' embeddings · '+real+' real · '+(field.choices.length-real)/2+' complex pairs';
        el('embedding-poly').textContent=field.poly.replace(/\^\{(\d+)\}/g,'^$1')+' = 0';
        el('embedding-caution').hidden=field.choices.every(c=>c.allowed);
        el('embedding-word').value=data.gens.length>=2 ? 'ab' : 'a';
        const all=el('embedding-all'), cache=new Map();
        let selected=field.current, job=0, scanning=false;
        const state=i=>({v:1,...conjugateSource(field,i,original()),depth:data.maxDepth,faces:data.maxFaces});
        function stopScan() {
            scanning=false;
            all.textContent='Compare all';
            job++;
            worker.cancel();
        }
        async function compute(i) {
            if (cache.has(i)) return cache.get(i);
            const out=await worker.request({source:state(i),word:el('embedding-word').value,requireExact:true});
            if (id!==generation || out.stale) return null;
            const button=list.children[i], sub=button.querySelector('small');
            if (out.error) {
                sub.textContent='Could not reconstruct';
                return out;
            }
            const r=out.result;
            view.show(r.domain.walls);
            sub.textContent=r.status+' · '+r.domain.walls.length+' walls'+(r.trace ? ' · '+complexStr(r.trace.re,r.trace.im,2) : '');
            button.querySelector('img').src=view.snapshot();
            cache.set(i,out);
            return out;
        }
        async function choose(i) {
            stopScan();
            const current=job;
            selected=i;
            [...list.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
            open.hidden=true;
            message.textContent='Checking embedding '+(i+1)+' at the origin…';
            view.show([]);
            const out=await compute(i);
            if (!out || current!==job || id!==generation) return;
            if (out.error) {message.textContent=out.error;return;}
            const r=out.result;
            view.show(r.domain.walls);
            message.textContent=[r.status,r.domain.walls.length+' walls',r.volume!=null && 'Vol ≈ '+r.volume.toFixed(6),
                r.trace ? 'tr²/det ≈ '+label(r.trace) : r.wordError,r.hint && r.hint+' · numerical',r.detail].filter(Boolean).join(' · ');
            open.href=encodeState(state(i));
            open.hidden=false;
        }
        all.textContent='Compare all';
        all.onclick=async()=>{
            if (scanning) return choose(selected);
            const current=++job;
            scanning=true;
            open.hidden=true;
            all.textContent='Stop';
            for (const [i,c] of field.choices.entries()) {
                if (!c.allowed || cache.has(i)) continue;
                message.textContent='Checking embedding '+(i+1)+' of '+field.choices.length+'…';
                await compute(i);
                if (current!==job || id!==generation) return;
            }
            choose(selected);
        };
        field.choices.forEach(({root,allowed},i)=>{
            const b=document.createElement('button');
            const img=document.createElement('img'); img.alt='';
            const text=document.createElement('span');
            text.textContent=(i===field.current?'Original · ':'')+label(root);
            const sub=document.createElement('small');
            sub.textContent=allowed ? (root.im ? 'Complex' : 'Real') : 'Mirror compatibility unknown';
            text.append(sub); b.append(img,text);
            b.disabled=!allowed;
            b.onclick=()=>choose(i);
            list.append(b);
        });
        el('embedding-word').onchange=()=>{
            cache.clear();
            for (const b of list.children) if (!b.disabled) b.querySelector('small').textContent='';
            choose(selected);
        };
        choose(field.current);
        list.children[field.current].scrollIntoView({block:'nearest'});
    };
    return ()=>{
        const stale=!ready();
        for (const name of ['embeddings','play-construction','deform']) el(name).disabled=stale;
        if (stale && dialog.open) dialog.close();
    };
}
