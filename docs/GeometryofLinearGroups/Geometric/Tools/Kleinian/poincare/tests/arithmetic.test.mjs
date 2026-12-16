import test from 'node:test';
import assert from 'node:assert/strict';
import { geometryContext, prepareArithmetic } from '../js/arithmetic.js';
import { exactFromWord } from '../js/exact.js';
import { runCompute } from '../js/compute.js';
import { verify } from '../verify.mjs';
import { certificate, example, inputFor, sourceFor } from './fixtures.mjs';

const preset = name => sourceFor(example(name));

test('Weeks audit avoids adjoining i, with independent verification of all relations',()=>{
    const data=certificate(preset('Weeks manifold (closed)'));
    assert.equal(data.arithmetic.degree,6);
    assert.equal(data.geometry.vertices,48);
    assert.equal(data.geometry.conflicts+data.geometry.unresolved,0);
    assert.equal(data.geometry.checks.filter(c=>c.method==='exact').length,288);
    assert.equal(data.geometry.checks.filter(c=>c.method==='384-bit').length,48);
    assert.equal(verify(data).status,'verified');
});

test('an eleventh-degree scalar is removed from a degree-22 figure-eight presentation',()=>{
    const original=preset('Figure eight knot group');
    const source={consts:[{name:'v',poly:'v^{11}-2',near:{re:1.06504,im:0}}],anti:[],
        mats:original.mats.map(m=>m.map(x=>'v('+x+')'))};
    const data=certificate(source);
    assert.equal(data.arithmetic.inputDegree,22);
    assert.equal(data.arithmetic.degree,2);
    assert.equal(data.geometry.conflicts+data.geometry.unresolved,0);
    assert.equal(data.geometry.checks.length,90);
    assert.equal(verify(data).status,'verified');
    data.arithmetic.degree=1;
    assert.throws(()=>verify(data),/arithmetic.degree/);
});

test('the prepared field is reused across frames, without sharing geometric extensions',()=>{
    for (const [name,d,e] of [['Surface group 2',2,1],['Dense circles',4,2],['(2,3,7) triangle group (cocompact Fuchsian)',12,6]]) {
        const input=inputFor(preset(name)), plan=prepareArithmetic(input.exact);
        assert.equal(plan.summary.backend,'power');
        assert.equal(plan.summary.inputDegree,d);
        assert.equal(plan.summary.degree,e);
        assert.equal(plan,prepareArithmetic(structuredClone(input.exact)));
        const a=plan.geometry(), b=plan.geometry();
        assert.notEqual(a.field,b.field);
        assert.equal(b.field.deg,e);
        assert.equal(runCompute(input).report.exactUsed,true);
    }
});

test('vector products agree exactly with tower products including inverses and conjugation',()=>{
    for (const source of [preset('P(13/21)'),preset('Meyerhoff manifold (closed)'),preset('P(8/13)'),
        {consts:[],mats:[['i','1','2','1'],['1','0','1+i','1']],anti:[true,false]}]) {
        const input=inputFor(source);
        const plan=prepareArithmetic(input.exact);
        assert.equal(plan.summary.backend,'power');
        const {field,gens,lift,evaluate}=geometryContext(input.exact);
        for (const word of [[1],[-1,2,-1],[1,2,-1,-2],[-1,2,2,-1,-2,1,1]]) {
            const actual=lift(evaluate(word)),expected=exactFromWord(word,gens,field);
            assert.equal(actual.anti,expected.anti);
            for (const key of ['a','b','c','d']) assert.ok(actual[key].equals(expected[key]),key);
        }
    }
});

test('nonzero imaginary basepoints still work and genuine field limits remain visible',()=>{
    const a=certificate(preset('Figure eight knot group'),[.01,.025,-.013]);
    assert.equal(a.geometry.conflicts+a.geometry.unresolved,0);
    assert.ok(a.geometry.checks.some(c=>c.test.startsWith('Pairing')));
    const b=certificate(preset('Meyerhoff manifold (closed)'));
    assert.equal(b.report.exactUsed,true);
    assert.ok(b.geometry.unresolved>0);
    assert.ok(b.geometry.checks.some(c=>c.ok===null && c.detail.includes('degree')));
});
