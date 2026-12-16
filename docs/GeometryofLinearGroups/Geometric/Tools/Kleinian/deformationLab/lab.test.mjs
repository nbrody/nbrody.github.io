import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGroup } from '../poincare/js/matrixInput.js';
import { experiment,projectiveTrace } from '../poincare/js/experiment.js';
import { distFromIdentityPSL } from '../poincare/js/math.js';
import { families,normalize,parameters,sample,initial,metricValue } from './model.js';
import { buildBasePiece,pieceTransforms,handleSwap } from './pleated.js';

test('bending and twist preserve the gluing relation and match the drawn handle',()=>{
    const base=normalize(families[0]),param=parameters(base)[0];
    const {probes}=buildBasePiece();
    const comm=(a,b)=>a.mul(b).mul(a.inv()).mul(b.inv());
    const nearIdentity=m=>assert.ok(distFromIdentityPSL(m.normalized())<1e-7);
    for (const [re,im] of [[0,0],[.3,0],[0,-.8],[-.4,.9]]) {
        const source=sample(base,param,{re,im});
        const {matrices:[a,b,c,d],exactCtx}=buildGroup(source);
        const j=handleSwap(im,re);
        nearIdentity(comm(a,b).mul(comm(c,d)));
        nearIdentity(j.mul(a).mul(j.inv()).mul(c.inv()));
        nearIdentity(j.mul(b).mul(j.inv()).mul(d.inv()));
        assert.equal(!!exactCtx,!re && !im);
        assert.equal(pieceTransforms(im,re,1,10,probes).length,2);
        assert.equal(pieceTransforms(im,re,2,10,probes).length,6);
    }
});

test('family parameters, free motion, root selection and numerical maps',()=>{
    for (const family of families) {
        const base=normalize(family);
        for (const param of parameters(base)) {
            const start=initial(base,param);
            assert.equal(sample(base,param,{...start,original:true}),base);
            if (start.roots.length) {
                const other=(start.root+1)%start.roots.length;
                assert.equal(initial(sample(base,param,{...start.roots[other],root:other}),param).root,other);
            }
        }
    }
    const s=normalize(families[2]);
    const moved=sample(s,parameters(s)[0],{re:3,im:.2});
    assert.equal(s.consts[0][1],'3');
    const z=projectiveTrace(buildGroup(moved).matrices,'abAB');
    assert.ok(Math.hypot(z.re-4,z.im)<1e-7);
    const preview=experiment({source:moved,preview:true});
    assert.equal(preview.status,'Preview');
    assert.equal(metricValue('volume',preview),null);
    assert.equal(metricValue('faces',preview),preview.domain.walls.length);
    assert.equal(experiment({source:normalize(families[1])}).status,'Verified');
    const invalid=experiment({source:s,traceOnly:true,word:'z'});
    assert.match(invalid.wordError,/not a generator/);
});

import { compile, preset, bendSource, slope } from './lamination.js';
import { lifts, createFolds } from './folds.js';
import { Scene } from 'three';

test('marked bends, rational approximation and finite pleating use the same axes',()=>{
    const base=normalize(families[0]);
    assert.deepEqual(slope('−6/9',21),[3,-2]);
    assert.deepEqual(slope('1/0',21),[0,1]);
    assert.deepEqual(slope('1.61803398875',21),[8,13]);
    assert.deepEqual(slope('1.61803398875',55),[21,34]);
    for (const bad of ['0/0','-','1/55']) assert.throws(()=>slope(bad,21));
    assert.throws(()=>compile({...preset('a'),lw:-1}));
    const point={re:.24,im:-.68};
    const comm=(a,b)=>a.mul(b).mul(a.inv()).mul(b.inv());
    const scene=new Scene(),layer=createFolds(scene);
    for (const config of [preset('a'),preset('b'),preset('c'),preset('d'),preset('pants'),
        {...preset('pants'),left:'-2/3',right:'3/2'},
        {...preset('golden'),limit:55},{...preset('golden'),left:'-1/54'}]) {
        const plan=compile(config);
        assert.equal(bendSource(base,plan,{re:0,im:0}),base);
        const source=bendSource(base,plan,point);
        const {matrices:[a,b,c,d],exactCtx}=buildGroup(source);
        assert.ok(!exactCtx);
        assert.ok(distFromIdentityPSL(comm(a,b).mul(comm(c,d)))<1e-8);
        for (const [i,curve] of plan.curves.entries()) {
            const [m,n]=slope(i ? config.right : config.left,config.limit);
            assert.deepEqual(curve.axes.map(row=>row.length),[Math.abs(n),m]);
            if (curve.weight && m+Math.abs(n)<5) {
                const word=curve.name.replace(/([A-D])(⁻¹)?/g,(_,x,inv)=>inv ? x : x.toLowerCase());
                const trace=projectiveTrace([a,b,c,d],word);
                const start=projectiveTrace(buildGroup(base).matrices,word);
                assert.ok(Math.hypot(trace.re-start.re,trace.im-start.im)<1e-7);
            }
        }
        const lines=lifts(plan,2);
        for (const {tips:[s,t]} of lines) for (const {tips:[u,v]} of lines) {
            const inside=x=>Math.min(s,t)<x && x<Math.max(s,t);
            assert.equal(inside(u),inside(v),'lifts must be disjoint');
        }
        layer.update(plan,2,point);
        for (const mesh of scene.children[0].children)
            assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    }
    const extreme=compile({...preset('a'),left:'1/54'});
    assert.throws(()=>bendSource(base,extreme,{re:3,im:0}),/precision/);
});
