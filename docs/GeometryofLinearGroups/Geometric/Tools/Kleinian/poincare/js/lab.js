import { setupDiscovery } from './discovery.js';
import { setupProof } from './proof.js';
import { setupExplorer } from './explorer.js';
import { createDomainService } from './domainService.js';
import { incidence } from './audit.js';
const el=id=>document.getElementById(id);

export function setupLab(opts) {
    const {app,ready}=opts;
    const audit=createDomainService({version:window.APP_VERSION});
    const discovery=setupDiscovery(opts);
    const closeProof=setupProof(opts);
    setupExplorer(opts);
    el('explore-point').addEventListener('click',closeProof,true);
    el('play-proof').addEventListener('click',()=>{
        if (!el('explorer').hidden) el('explore-point').click();
    },true);
    const lab=el('proof').closest('.lab');
    const tab=el('tab-info');
    function layout() {
        const tool=lab.querySelector('section:not([hidden])');
        el('control-panel').dispatchEvent(new CustomEvent('lab-layout',{detail:!!tool && tab.classList.contains('active')}));
        if (tool) lab.scrollIntoView({block:'start'});
    }
    const observe=new MutationObserver(layout);
    for (const section of lab.querySelectorAll('section')) observe.observe(section,{attributes:true,attributeFilter:['hidden']});
    new MutationObserver(()=>{
        if (!tab.classList.contains('active')) {
            closeProof();
            if (!el('explorer').hidden) el('explore-point').click();
        }
    }).observe(tab,{attributes:true,attributeFilter:['class']});
    let record, job=0, busy=false;
    function refresh() {
        discovery();
        const stale=!ready() || !record || record.report!==app.report;
        for (const id of ['play-proof','download-checks','audit']) el(id).disabled=stale;
        el('explore-point').disabled=stale && el('explorer').hidden;
        if (stale) {
            closeProof();
            if (busy) cancelAudit();
            el('check-summary').textContent='Waiting for a current domain and certificate.';
            el('checks').replaceChildren();
            el('audit-summary').textContent=el('runtime').textContent='';
        } else if (el('methods').open) table();
    }
    function table() {
        if (!ready() || !record) return;
        const {report:r,geometry:g,timing:t}=record;
        const a=r.arithmetic, field=record.arithmetic;
        el('check-summary').textContent=a?a.exactCount+' / '+a.total+' pairing, cycle and generator relations checked exactly. '+a.fallbacks+' arithmetic fallbacks. Angles and the initial cell search are numerical.':'No relation checks for this domain.';
        if (field?.backend==='power') {
            el('check-summary').textContent+=' Exact products use BigInt coefficients. Input degree '+field.inputDegree+
                ', projective field degree '+field.degree+'.';
        } else if (field) {
            el('check-summary').textContent+=' Using the original exact tower. '+field.reason;
        }
        el('runtime').textContent=record.engine+' · '+Object.entries(t).map(([k,v])=>k+' '+(v==null?'pending':v+' ms')).join(' · ');
        const table=document.createElement('table');
        function row(...cells) {
            const tr=table.insertRow();
            for (const value of cells) tr.insertCell().textContent=value;
        }
        const check=(name,method,ok,detail='')=>row(name,method||'numerical',(ok==null?'Open':ok?'Pass':'Fail')+(detail?' · '+detail:''));
        row('Check','Method','Result');
        if (r.structure) check('Cell','numerical',r.structure.ok);
        for (const c of r.pairingChecks) check('Wall '+c.i+' ↔ '+(c.j??'?'),c.method,c.ok);
        r.edgeCycles.forEach((c,i)=>{
            check('Angle '+(i+1),'numerical',c.angleOk,c.angleSum?(c.angleSum/Math.PI).toFixed(5)+'π':c.reason);
            check('Order '+(i+1),c.method,c.orderOk,c.m?'m = '+c.m:'');
        });
        for (const c of r.cusps) for (const l of c.loops) check('Cusp '+c.id,l.method,l.ok,l.type);
        for (const c of r.membership) check('Generator '+(c.index+1),c.method,c.ok);
        if (g) for (const c of g.checks) check('v'+c.vertex+' · '+c.test,c.method,c.ok,c.detail);
        el('checks').replaceChildren(table);
        if (!busy) el('audit-summary').textContent=g?
            g.vertices+' vertices · '+g.checks.filter(c=>c.method==='exact').length+' exact · '+
            g.checks.filter(c=>c.method==='384-bit').length+' high-precision · '+g.conflicts+' conflicts · '+g.unresolved+' unresolved · '+g.filtered+' numerically filtered. High-precision signs are estimates.':
            'Refine tests vertex types, incidences and near cuts. The audit is separate from the numerical search.';
    }
    function cancelAudit() {
        job++; audit.cancel(); busy=false;
        el('audit').textContent='Refine geometry';
    }
    el('methods').ontoggle=()=>{
        if (el('methods').open) {
            refresh();
            el('methods').scrollIntoView({block:'start'});
        }
    };
    el('audit').onclick=async()=>{
        if (busy) { cancelAudit(); table(); return; }
        const id=++job;
        busy=true;
        el('audit').textContent='Cancel';
        el('audit-summary').textContent='Reconstructing bisectors over the input field…';
        const {result,error}=await audit.request({task:'audit',source:record.input,domain:record.domain,poly:record.poly});
        if (job!==id) return;
        busy=false;
        el('audit').textContent='Refine geometry';
        if (error) {el('audit-summary').textContent=error; return;}
        record.geometry=result; table();
    };
    el('download-checks').onclick=()=>{
        if (!ready() || record?.report!==app.report) return;
        const {timing,engine,...data}=record;
        const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
        const a=document.createElement('a');
        a.href=URL.createObjectURL(blob);
        a.download='poincare-certificate.json'; a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    };
    return {
        refresh,
        install(input,result,source,engine) {
            if (busy) cancelAudit();
            closeProof();
            record={schema:'poincare/1',version:window.APP_VERSION,source,input,domain:result.domain,
                report:result.report,arithmetic:result.arithmetic,poly:incidence(app.home.poly),geometry:null,timing:result.timing,engine};
            if (!result.invariants) record.timing.invariants=null;
            refresh();
        },
        elapsed(ms) { if (record) {record.timing.invariants=ms; refresh();} }
    };
}
