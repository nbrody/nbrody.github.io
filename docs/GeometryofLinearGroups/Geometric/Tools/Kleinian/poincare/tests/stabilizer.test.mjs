import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGroup } from '../js/matrixInput.js';
import { serializeTowerContext } from '../js/tower.js';
import { stabilizerOracle } from '../js/stabilizer.js';
import { runCompute, matToArr } from '../js/compute.js';
import { Matrix2x2, translationTowards } from '../js/math.js';
import { exampleLibrary } from '../js/groupLibrary.js';

function input(mats, {anti = [], consts = [], point = [0,0,0]} = {}) {
    const {matrices,exactCtx} = buildGroup({mats,anti,consts});
    const r = Math.hypot(...point);
    const B = r ? translationTowards({x:point[0]/r,y:point[1]/r,z:point[2]/r}, 2*Math.atanh(r)) : Matrix2x2.identity();
    return {gens:matrices.map(g => matToArr(B.inv().mul(g).mul(B).normalized())),
        origGens:matrices.map(matToArr), B:matToArr(B), basepointBall:point, exact:serializeTowerContext(exactCtx),
        maxFaces:96,maxDepth:8};
}

test('projective scaling preserves the exact input and the numerical domain', () => {
    for (const x of ['1','0.0001','i/100000000','10000000000000']) {
        const data = input([[x,x,'0',x]]);
        const r = runCompute(data);
        assert.equal(r.report.status,'verified');
        assert.equal(r.domain.stabilizer.order,1);
        assert.equal(r.domain.walls.length,2);
        assert.equal(r.invariants.h1String,'ℤ');
    }
    assert.throws(() => input([['1','i','-i','1']]), /determinant 0/);
});
test('small translation fails the exact fixed-point test at j', () => {
    const data = input([['1','0.0001','0','1']]);
    const r = runCompute(data);
    assert.equal(r.report.status,'verified');
    assert.equal(r.domain.stabilizer.arithmetic,'exact');
    assert.equal(r.domain.stabilizer.order,1);
    assert.ok(r.domain.walls.every(w => w.kind !== 'cone'));
});
test('a projective elliptic and its inverse fix the same displaced point', () => {
    // B = [[1,i/5],[-i/5,1]], g = B diag(1,-1) B^-1.
    const mats = [['26','-10i','-10i','-26']];
    const at = input(mats,{point:[0,.2,0]});
    const check = stabilizerOracle(at);
    assert.equal(check.fixes([1]),true);
    assert.equal(check.fixes([-1]),true);
    assert.equal(stabilizerOracle(input(mats,{point:[0,.200000000001,0]})).fixes([1]),false);
    const r = runCompute(at);
    assert.equal(r.domain.stabilizer.order,2);
    assert.equal(r.domain.stabilizer.arithmetic,'exact');
});
test('conjugating generator with a non-real scalar fixes only the real plane', () => {
    const mats = [['i','0','0','i']];
    for (const y of [0,.000000001]) {
        const data = input(mats,{point:[.15,y,.1],anti:[true]});
        assert.equal(stabilizerOracle(data).fixes([-1]),y === 0);
    }
});
test('a rational symmetry in a degree 20 field requires no splitting extension', () => {
    const ex = exampleLibrary.find(e => e.name === 'P(13/21)');
    const {domain,report,invariants,preview} = runCompute({...input(ex.mats,ex),preview:true});
    assert.equal(preview,true);
    assert.equal(report,undefined);
    assert.equal(invariants,undefined);
    assert.equal(domain.stabilizer.arithmetic,'exact');
    assert.equal(domain.stabilizer.order,2);
});
test('the closure cap is a budget, not a bound on finite group orders', () => {
    for (const n of [131,300]) {
        const c=Math.cos(Math.PI/n),s=Math.sin(Math.PI/n);
        const r = runCompute({gens:[[c,s,0,0,0,0,c,-s,0]],maxDepth:8,maxFaces:96,preview:true});
        assert.equal(r.domain.stabilizer.capped,n===300);
        if (n===131) assert.equal(r.domain.stabilizer.order,n);
    }
});
