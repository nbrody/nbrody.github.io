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
