import test from 'node:test';
import assert from 'node:assert/strict';
import Z from '../../Algebraic/Tools/zariskiClosure/zariskiInput.js';
import PG from '../../Algebraic/Tools/zariskiClosure/pgl2Engine.js';
import { congruenceClosure, fiveLink, primitiveRow, engineLevels, _index } from '../js/congruence.js';
import { geometricDetails, zariskiCard, congruenceSection, congruenceLine } from '../js/zariskiView.js';

const rows = s => s.split('|').map(g=>g.split(','));
function analyze(input, D=0, geometryOnly=false) {
    const r = Z.analyze({gens:rows(input),field:D ? {gen:'w',poly:'w^2+'+D,root:{re:0,im:Math.sqrt(D)}} : null},{geometryOnly});
    assert.ok(r.ok,r.error);
    assert.ok(!r.arith?.congruence?.error,r.arith?.congruence?.error);
    return r;
}
const pair = '0,1,-1,-3|2,-2,-1,-2';

test('geometric closure gives equations or representatives for every proper type',()=>{
    for(const [input,kind,size] of [
        ['3,0,0,3','trivial',1], ['0,1,-1,1','finite',3],
        ['0,1,1,0|1,0,0,-1','finite',4], ['0,1,-1,1|0,1,1,0','finite',6],
        ['1,0,0,2','torus'], ['0,1,1,0|2,0,0,1','normalizer'],
        ['1,0,2,1','unipotent'], ['1,0,1,1|-1,0,0,1','unipotent-ext'],
        ['1,1,0,1|2,0,0,1','borel'], [pair,'dense']
    ]){
        const r = analyze(input,0,true), C=r.closure;
        assert.equal(C.kind,kind,input);
        assert.equal(C.pointsTex?.length,size);
        if (kind!=='dense') {
            assert.ok(geometricDetails(C,x=>x).length);
            assert.match(zariskiCard(r,{degree:1}), /pmatrix/);
        }
    }
    const c=analyze('w,0,0,1|1,1,0,1',1,true).closure;
    assert.equal(c.kind,'unipotent-ext');
    assert.ok(c.equationsTex.includes('^{4}'));
});

test('exact projective order survives ill-conditioned conjugation',()=>{
    // trace 0 and determinant -1, though floating point gives zero determinant
    const g='10000000000000000,9999999999999999,-10000000000000001,-10000000000000000';
    assert.equal(analyze(g,0,true).closure.order,2);
    assert.equal(analyze('w,0,0,1',1,true).closure.order,4);
});

test('support by gcd with no prime factorization, and independent, proper and excluded at 5',()=>{
    const link=(k,S)=>fiveLink(rows(k).map(primitiveRow),S);
    assert.deepEqual(link(pair,[2,3]),{status:'linked',order:60,support:'11'});
    assert.equal(link('1,1,0,1|0,-1,1,0',[2]).status,'independent');
    assert.equal(link('1,5,0,1',[2]).status,'proper');
    assert.equal(link(pair,[2,3,5]).status,'unavailable');
    const C={checked:[{p:'7',status:'deficient',index:21,level:1}],complete:true};
    assert.ok(engineLevels(C,[2,3]).start.has(5));
    assert.ok(!engineLevels(C,[2,3],{status:'independent'}).start.has(5));
    assert.equal(engineLevels(C,[2,3],link(pair,[2,3])).certified,false);
    const other='1,7,0,1|1,0,1,1';
    assert.equal(link(other,[2,3]).status,'independent');
    assert.equal(_index(rows(other),[2,3],[7]).index,_index(rows(other),[2,3],[5,7]).index);
});

test('database regression: joint index at 7315 includes the central sign', {timeout:90000},()=>{
    const r=analyze(pair), C=r.arith.congruence;
    assert.equal(C.sixth.support,'1463');
    assert.deepEqual(Object.fromEntries(C.sixth.drops.map(x=>[x.block,x.rank])),{7:7,11:25,19:28});
    const J=congruenceClosure(rows(pair),[2,3],C,{seconds:80});
    assert.equal(J.status,'exact');
    assert.equal(J.index,4435200);
    assert.deepEqual(J.levels,[5,7,11,19]);
    assert.equal(J.link.support,'11');
    const html=congruenceSection({result:J},r.arith);
    assert.match(html,/Sixth symmetric power/);
    assert.match(html,/at 5 and 11/);
    assert.doesNotMatch(html,/undefined|NaN/);
});

test('prime-field span on both quadratic examples, with ramified primes checked locally',()=>{
    const a=analyze('1-w,1+7w,-1,0|2+w,-w,1,-w',10).arith.congruence;
    assert.equal(a.sixth.width,98);
    assert.deepEqual(Object.fromEntries(a.sixth.drops.map(x=>[x.block,x.rank])),{7:67,125117:77});
    const b=analyze('1,-1-w,0,-1|3,-1-w,-2+4w,-3|1,0,w,1+w',23).arith.congruence;
    assert.equal(b.sixth.support,'1');
    assert.ok(b.checked.some(x=>x.p==='23' && x.status==='deficient'));
    assert.equal(BigInt(b.sixth.excluded)%23n,0n);
});

test('composite pivot splits, fallback minor, and missing candidate data',()=>{
    const api=PG._internal;
    api.debug.keep=true;
    try {
        analyze(pair);
        const ctx=api.debug.ctx;
        assert.equal(api.sixthSupport(ctx,null).support,'1463');
        assert.equal(api.sixthSupport(ctx,7n*7n*11n*19n*13n).support,'1463');
        assert.equal(api.sixthSupport({...ctx,n:2},13n),null);
    } finally { api.debug.keep=false;delete api.debug.ctx; }
    assert.equal(congruenceLine({congruence:{complete:false,checked:[]}}).head,'Full where checked');
});

test('the same ideal HNF in two fields uses separate residue coordinates', async()=>{
    const {default: NR}=await import('../../Algebraic/Tools/numberRings/ringEngine.js');
    const X=NR._internal;
    const fields=[[1n,0n,1n],[-1n,-1n,1n]].map(poly=>X.maximalOrderFor(poly).O);
    const primes=fields.map(O=>X.primesAbove(O,3n)[0]);
    assert.deepEqual(primes[0].H,primes[1].H);
    const ring=i=>PG._internal.residueRing(fields[i],primes[i],1);
    const a=ring(0), b=ring(1);
    assert.notEqual(a,b);
    assert.equal(ring(0),a);
    assert.equal(ring(1),b);
});
