import { experimentClient } from '../poincare/js/experimentClient.js';
import { decimal,metricValue } from './model.js';

const el=id=>document.getElementById(id);
const verdicts={Verified:'#4cccb0',Classical:'#4cccb0',Numerical:'#f6d994',Nondiscrete:'#ee876e',Unresolved:'#68688f'};
const ramp=t=>'hsl('+(250-t*82)+' 59% '+(31+33*t)+'%)';
const round=x=>Number(x.toPrecision(4));
export function parameterMap({move,source,word}) {
    const canvas=el('map'), ctx=canvas.getContext('2d'), size=canvas.width;
    const worker=experimentClient(), scan=el('scan');
    let center,radius,real,point,path,epoch=0,running=false,cells=[],n,metric,low,high;
    const toX=x=>size*(.5+(x-center.re)/(2*radius));
    const toY=y=>size*(.5-(y-center.im)/(2*radius));
    const from=(x,y)=>({re:decimal(center.re+(2*x-1)*radius),im:real ? 0 : decimal(center.im+(1-2*y)*radius)});
    function draw() {
        ctx.fillStyle='#091220';ctx.fillRect(0,0,size,size);
        const h=real ? size : size/n;
        for (const {x,y,v} of cells) {
            if (v==null) continue;
            const scale=x=>metric==='trace' ? Math.log1p(x) : x;
            ctx.fillStyle=verdicts[v] || ramp((scale(v)-scale(low))/(scale(high)-scale(low) || 1));
            ctx.fillRect(x*size/n,y*h,size/n+1,h+1);
        }
        ctx.lineWidth=2;
        ctx.font='500 26px Inter, sans-serif';
        ctx.fillStyle='#fff';
        ctx.shadowBlur=4;ctx.shadowColor='#091220';
        for (let i=0;i<5;i++) {
            const pos=size*(1+2*i)/10, p=from(pos/size,pos/size);
            ctx.strokeStyle='#ffffff24';ctx.beginPath();
            ctx.moveTo(pos,0);ctx.lineTo(pos,size);
            if (!real) {ctx.moveTo(0,pos);ctx.lineTo(size,pos);}
            ctx.stroke();
            ctx.textAlign='center';
            ctx.fillText(round(p.re),pos,size-16,136);
            if (!real) {ctx.textAlign='left';ctx.fillText(round(p.im)+'i',12,pos+6,130);}
        }
        ctx.shadowBlur=0;
        ctx.setLineDash([9,9]);ctx.lineWidth=4;ctx.strokeStyle='#ffffffa8';
        ctx.beginPath();
        for (const p of path) ctx.lineTo(toX(p.re),toY(p.im));
        ctx.stroke();ctx.setLineDash([]);
        for (const p of path) {
            ctx.fillStyle='#ffcf8d';ctx.beginPath();ctx.arc(toX(p.re),toY(p.im),8,0,7);ctx.fill();
        }
        const x=toX(point.re),y=toY(point.im);
        ctx.beginPath();ctx.arc(x,y,16,0,7);
        ctx.lineWidth=12;ctx.strokeStyle='#061321';ctx.stroke();
        ctx.lineWidth=6;ctx.strokeStyle='#fff';ctx.stroke();
    }
    function cancel() {
        epoch++;running=false;worker.cancel();scan.textContent='Scan';
    }
    function clear() {
        cancel();cells=[];low=Infinity;high=-Infinity;
        el('legend').replaceChildren();
        el('progress').textContent='Drag the ring or use the arrow keys.';
        draw();
    }
    function legend() {
        const node=el('legend');
        if (metric==='status') {
            node.innerHTML='<span style="color:#4cccb0">Discrete</span> · <span style="color:#f6d994">Numeric</span> · <span style="color:#ee876e">Nondiscrete</span> · <span style="color:#aaaad3">Open</span>';
        } else if (low<=high) {
            const bar=document.createElement('i');
            bar.style.background='linear-gradient(90deg,'+[0,.5,1].map(t=>ramp(high===low ? 0 : t)).join(',')+')';
            node.replaceChildren(String(round(low)),bar,String(round(high)),metric==='trace' ? ' log' : '');
        }
    }
    async function run() {
        clear();
        el('progress').textContent='Sampling…';
        const id=epoch;
        metric=el('metric').value;
        const traceOnly=metric==='trace', preview=metric==='faces';
        n=traceOnly ? 44 : preview ? 14 : 8;
        if (real) n*=3;
        const total=real ? n : n*n;
        running=true;scan.textContent='Stop';
        let last=0, missing=0;
        for (let i=0;i<total;i++) {
            const x=i%n, y=Math.floor(i/n);
            const p=from((x+.5)/n,(y+.5)/n);
            let input;
            try { input=source(p); } catch { /* outside numerical range */ }
            const reply=input ? await worker.request({source:input,preview,traceOnly,word:word()}) : {};
            if (id!==epoch) return;
            const v=metricValue(metric,reply.result);
            if (v==null) missing++;
            if (typeof v==='number') {low=Math.min(low,v);high=Math.max(high,v);}
            cells.push({x,y,v});
            if (performance.now()-last>75 || i===total-1) {
                last=performance.now();draw();legend();
                el('progress').textContent=(i+1)+' / '+total+' samples'+(preview?' · preview':'')+(missing?' · '+missing+' unavailable':'');
            }
        }
        cancel();
    }
    scan.onclick=()=>{
        if (!running) return run();
        cancel();el('progress').textContent+=' · stopped';
    };
    el('metric').onchange=run;
    function zoom(factor) {
        center=point;radius=Math.min(1e6,Math.max(1e-5,radius*factor));sync();run();
    }
    el('in').onclick=()=>zoom(.5);
    el('out').onclick=()=>zoom(2);
    const pick=e=>{
        const b=canvas.getBoundingClientRect();
        move(from((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height));
    };
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pick(e);};
    canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)) pick(e);};
    canvas.onkeydown=e=>{
        const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
        if (!delta) return;
        e.preventDefault();
        const step=radius/(e.shiftKey ? 10 : 100);
        move({re:decimal(point.re+step*delta[0]),im:real ? 0 : decimal(point.im+step*delta[1])});
    };
    el('real-slider').oninput=e=>move(from(+e.target.value/1000,0));
    function sync() {
        el('real-slider').hidden=!real;
        el('real-slider').value=1000*toX(point.re)/size;
        draw();
    }
    return {
        run, clear, sampled:()=>running || cells.length>0,
        setup(p,ends,line,range) {
            point=center=p;path=ends;real=line;radius=range;
            clear();sync();
        },
        position(p,ends) {
            point=p;path=ends;
            if (Math.max(Math.abs(p.re-center.re),Math.abs(p.im-center.im))>radius*1.02) {
                center=p;clear();
            }
            sync();
        }
    };
}
