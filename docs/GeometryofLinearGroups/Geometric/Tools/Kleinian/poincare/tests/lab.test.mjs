import test from 'node:test';
import assert from 'node:assert/strict';
import { certificate, example, inputFor, loadPreset, sourceFor } from './fixtures.mjs';
import { certifyDomain } from '../js/certifier.js';
import { computeCanonicalDomain } from '../js/canonical.js';
import { Matrix2x2 } from '../js/math.js';
import { auditGeometry, incidence } from '../js/audit.js';
import { runCompute, atPoint } from '../js/compute.js';
import { deserializeDomain } from '../js/domain.js';
import { createDomainService } from '../js/domainService.js';
import { unpackDual } from '../js/delaunay.js';
import { verify } from '../verify.mjs';

const figureEight = sourceFor(example('Figure eight knot group'));

test('offline verification reconstructs a moved frame and rejects edited relations and incidence',()=>{
    const data=certificate(figureEight,[.009,0,0]);
    assert.ok(verify(data).exact>10);
    assert.equal(data.geometry.conflicts+data.geometry.unresolved,0);
    assert.ok(data.geometry.checks.some(c=>c.detail.startsWith('Maps to')));
    const edited=structuredClone(data);
    edited.report.edgeCycles[0].word.push(1);
    assert.throws(()=>verify(edited),/edgeCycles/);
    data.poly.vertices[0].walls.pop();
    assert.throws(()=>verify(data),/incidences/);
});

test('exact vertex tests include ideal points, perturbations and orientation reversal',()=>{
    for (const name of ['Figure eight knot group','PSL(2,Z[w])','Z[i] kaleidoscope (mirror box)']) {
        const data=certificate(sourceFor(example(name)));
        assert.equal(data.geometry.unresolved,0);
        assert.equal(data.geometry.conflicts,0);
        assert.ok(data.geometry.checks.some(c=>c.method==='exact' && c.detail==='Ideal'));
        assert.ok(verify(data).exact>0);
        data.poly.vertices[0].ideal=!data.poly.vertices[0].ideal;
        assert.ok(auditGeometry(data.input,data.domain,data.poly).conflicts>0);
    }
});

test('missing field leaves the audit unresolved without changing the numerical certificate',()=>{
    const input=inputFor(figureEight);
    input.exact=null;
    const {domain,report}=runCompute(input);
    const poly=incidence(deserializeDomain(domain).poly);
    assert.equal(report.exactUsed,false);
    assert.equal(report.status,'verified');
    assert.equal(auditGeometry(input,domain,poly).unresolved,poly.vertices.length);
});

test('an exact-word failure cannot mark the report exact',()=>{
    const {matrices,exactCtx}=loadPreset(example('Figure eight knot group'));
    const D=computeCanonicalDomain(matrices.flatMap(g=>[g,g.inv().normalized()]),Matrix2x2.identity(),96,{maxDepth:8});
    const rep=certifyDomain(D.walls,D.basepoint,{...exactCtx,gens:exactCtx.gens.slice(0,1)},{poly:D.poly,center:D.conePoint});
    assert.ok(rep.arithmetic.fallbacks>0);
    assert.ok(rep.arithmetic.exactCount>0);
    assert.equal(rep.exactUsed,false);
});

test('worker transport preserves the dual action and evaluates deferred invariants on demand',()=>{
    const input=inputFor(figureEight);
    const source={...input,dualDim:3,deferInvariants:true};
    const r=runCompute(source);
    assert.equal(r.invariants,null);
    const dual=unpackDual(structuredClone(r.dual));
    assert.ok(dual.ok);
    const g=dual.raw[0].el;
    assert.ok(g.mul(g.inv()).isIdentity());
    assert.ok(dual.vertices[0]);
    const inv=runCompute({task:'invariants',source}).invariants;
    assert.equal(inv.h1String,runCompute(input).invariants.h1String);
});

test('nearby points reuse seeds only in previews, and a sample can locate symmetry',()=>{
    const input=inputFor(sourceFor(example('PSL(2,Z[w])')));
    const sample=runCompute({...input,task:'sample',point:[0,0,0]});
    assert.ok(sample.order>1 && sample.exact);
    const moved=atPoint(input,[.04,.02,0]);
    assert.ok(runCompute({...moved,preview:true}).timing.reused>0);
    assert.equal(runCompute(moved).report.status,'verified');
    assert.equal(runCompute({...inputFor(figureEight),preview:true}).timing.reused,0);
});

test('cancellation preempts old full jobs and ignores late replies',async t=>{
    const workers=[];
    const old=globalThis.Worker;
    t.after(()=>{if (old) globalThis.Worker=old; else delete globalThis.Worker;});
    globalThis.Worker=class {
        constructor() { workers.push(this); }
        postMessage({id}) { this.id=id; }
        terminate() { this.terminated=true; }
        reply() { this.onmessage({data:{id:this.id,result:this.id}}); }
    };
    const service=createDomainService();
    const first=service.request({}), second=service.request({preview:true});
    assert.ok(workers[0].terminated);
    assert.deepEqual(await first,{stale:true});
    workers[0].reply();
    assert.equal(service.busy,true);
    workers[1].reply();
    assert.deepEqual(await second,{result:2});
    assert.equal(service.busy,false);
});

test('construction follows actual cuts and pruning through the final pairing pass',async()=>{
    const {frames}=await import('../js/construction.js');
    for (const name of ['Jorgensen fibered (n=2)','P(13/21)','Modular group']) {
        const input=inputFor(sourceFor(example(name)));
        const trace=runCompute({...input,construction:true});
        const {domain}=runCompute(input);
        const movie=frames(trace), end=movie.at(-1);
        assert.equal(movie[0].phase,'start');
        assert.deepEqual(end.active.map(i=>trace.walls[i].cov),domain.walls.map(w=>w.cov),name);
        assert.deepEqual(end.partners,domain.walls.map(w=>w.pairing?.partner ?? -1));
        if (name.startsWith('Jorgensen')) assert.ok(movie.some(f=>f.phase==='prune' && f.removed>0));
        for (const [i,frame] of movie.entries()) if (frame.phase==='bisect') {
            assert.equal(movie[i-1].phase,'orbit');
            assert.deepEqual(movie[i+1].active,[...frame.active,frame.last]);
        }
    }
});

test('projective embeddings survive editor round trips, including a tower and a degree-20 field',async()=>{
    const {embeddings,conjugateSource}=await import('../js/embeddings.js');
    const {buildGroup}=await import('../js/matrixInput.js');
    const {distFromIdentityPSL}=await import('../js/math.js');
    for (const [name,degree] of [['Weeks manifold (closed)',6],['P(13/21)',20],['Jorgensen fibered (n=4)',16]]) {
        const src=sourceFor(example(name)),field=embeddings(inputFor(src).exact);
        assert.equal(field.choices.length,degree);
        const original=buildGroup(src).matrices;
        const restored=buildGroup(conjugateSource(field,field.current));
        assert.equal(restored.exactCtx.field.deg,degree);
        original.forEach((m,i)=>assert.ok(distFromIdentityPSL(m.mul(restored.matrices[i].inv()).normalized())<1e-7,name));
    }
    const f=embeddings(inputFor(figureEight).exact);
    const other=conjugateSource(f,1-f.current);
    assert.equal(runCompute(inputFor(other)).report.status,'verified');
    assert.throws(()=>embeddings(inputFor(sourceFor(example('Modular group'))).exact),/rational/);
    const mirror=embeddings(inputFor(sourceFor(example('Right-angled dodecahedron (12 mirrors)'))).exact);
    const blocked=mirror.choices.findIndex(c=>!c.allowed);
    assert.ok(blocked>=0);
    assert.throws(()=>conjugateSource(mirror,blocked),/conjugation/);
    const mirrorSource=sourceFor(example('Right-angled dodecahedron (12 mirrors)'));
    const otherMirror=conjugateSource(mirror,mirror.conjugate,mirrorSource);
    assert.ok(buildGroup(otherMirror).exactCtx);
    const {fixedSpaceHint}=await import('../js/experiment.js');
    assert.match(fixedSpaceHint(loadPreset(example('Modular group')).matrices),/plane/);
    assert.equal(fixedSpaceHint(loadPreset(example('Weeks manifold (closed)')).matrices),'');
});
