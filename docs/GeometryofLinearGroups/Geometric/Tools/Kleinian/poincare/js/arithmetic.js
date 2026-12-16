/**
 * Keep parsing, chosen embeddings and field extensions in the tower. For
 * repeated products use one integer polynomial and one denominator per entry.
 * No approximate root selection is used to decide projective equality.
 */
import { ExactMat, Frac, exactFromWord } from './exact.js';
import { deserializeTowerContext } from './tower.js';
import { powerBasis } from '../../../../../assets/js/hyperbolic/powerBasis.js';
import { normalizeMat, primitiveElement, clearDenominators, integralize } from '../../../../../assets/js/hyperbolic/projectiveField.js';

const entries = M => [M.a,M.b,M.c,M.d];
const matrix = (M,fn) => new ExactMat(...entries(M).map(fn),M.anti);
const lcm = (a,b) => {
    let x=a, y=b;
    while (y) [x,y]=[y,x%y];
    return a/x*b;
};

// Large decimal inputs can have enormous denominators. An integral generator
// suffices here, so avoid trial division of a large denominator.
function scalePolynomial(mp) {
    if (mp.every(x=>x.q<=100000000n)) return integralize(mp);
    const D=mp.reduce((s,x)=>lcm(s,x.q),1n);
    return {D,poly:mp.map((x,k)=>x.p*D**BigInt(mp.length-1-k)/x.q)};
}

function basisFor(K, normalized) {
    const elems=normalized.flatMap(entries);
    // A linear nonconstant entry already generates this entire simple field.
    // Reuse the input basis, particularly for high-degree Riley parameters.
    if (K.height===1 && K.levels[1].P.every(c=>c.q===1n) &&
        elems.some(x=>!x.c[1].isZero() && x.c.slice(2).every(c=>c.isZero()))) {
        return {degree:K.deg,theta:K.gen(1),D:1n,poly:K.levels[1].P.map(c=>c.p),coords:x=>x.c,direct:true};
    }
    return primitiveElement(elems, K.levels.slice(1).map((_,i)=>K.gen(i+1)), scalePolynomial);
}

// Adapter for ExactMat and the certificate's shared-prefix word evaluator.
class Entry {
    constructor(K,v) { this.K=K; this.v=v; }
    add(x) { return new Entry(this.K,this.K.ops.add(this.v,x.v)); }
    sub(x) { return new Entry(this.K,this.K.ops.sub(this.v,x.v)); }
    mul(x) { return new Entry(this.K,this.K.ops.mul(this.v,x.v)); }
    neg() { return new Entry(this.K,this.K.ops.neg(this.v)); }
    inv() { return new Entry(this.K,this.K.ops.inv(this.v)); }
    equals(x) { return this.K.ops.eq(this.v,x.v); }
    isZero() { return this.K.ops.isZero(this.v); }
    conj() { return this.K.conjugate(this); }
    get c() { return this.v.n.map(n=>new Frac(n,this.v.q)); }
}

function makeField(basis,label,conjugate) {
    const ops=powerBasis(basis.poly);
    const field={
        ops, deg:ops.d, describe:()=>label,
        fromFrac:x=>new Entry(field,ops.rat(x.p,x.q)),
        fromCoords(cs) {
            const q=cs.reduce((s,x)=>lcm(s,x.q),1n);
            return new Entry(field,ops.el(cs.map(x=>x.p*(q/x.q)),q));
        },
        conjugate(x) {
            if (!image) throw Error('Complex conjugation needs a field extension');
            if (ops.isRat(x.v)) return x;
            let result=zero;
            for (let k=ops.d-1;k>=0;k--) result=result.mul(image).add(new Entry(field,ops.rat(x.v.n[k],x.v.q)));
            return result;
        },
        zero:()=>zero, one:()=>one
    };
    const zero=new Entry(field,ops.zero), one=new Entry(field,ops.one);
    const image=conjugate ? field.fromCoords(conjugate) : null;
    return field;
}

function prepare(data) {
    const {field:K,gens}=deserializeTowerContext(data);
    const normalized=gens.map(normalizeMat);
    const basis=basisFor(K,normalized);
    const {degree,theta,D,poly,coords}=basis;
    const reduced=degree<K.deg;
    const w=theta?.mul(K.fromFrac(new Frac(D)));
    const rows=gens.map((M,i)=>{
        // Keep small determinants when the input representatives already
        // belong to the projective field. Otherwise clear a common scale.
        if (reduced) {
            try { return entries(M).map(coords); }
            catch { return clearDenominators(entries(normalized[i]).map(coords)); }
        }
        return entries(M).map(coords);
    });
    let sigma=null;
    if (gens.some(g=>g.anti)) {
        if (!K.hasConj()) throw Error('Missing conjugation on the input field');
        // A projective subfield need not contain its complex conjugate.
        // In that case retain the original tower for all semilinear words.
        sigma=w ? coords(w.conj()) : [new Frac(0)];
    }
    const label=reduced ? (degree===1?'ℚ':'ℚ(α)') : K.describe();
    const field=makeField(basis,label,sigma);
    const relations={field,gens:rows.map((row,i)=>new ExactMat(...row.map(cs=>field.fromCoords(cs)),gens[i].anti))};

    // Express a product back in the original tower without recomputing its
    // letters. For a proper subfield, make a private one-level tower directly
    // from the proved minimal polynomial and the chosen embedding of D·θ.
    const pair=x=>[String(x.p),String(x.q)];
    let geometryData=data;
    if (reduced) {
        const value=w?.embedHP(256);
        if (w && ![value.re,value.im].every(Number.isFinite)) throw Error('Nonfinite embedding');
        geometryData={
            kind:'tower', levels:w?[{P:poly.map(n=>[[String(n),'1']]),value,text:'α',tex:'\\alpha'}]:[],
            sigma:w && sigma ? [sigma.map(pair)] : null, conjIsIdentity:!w,
            gens:rows.map(([a,b,c,d],i)=>({a:a.map(pair),b:b.map(pair),c:c.map(pair),d:d.map(pair),anti:gens[i].anti}))
        };
    }
    const powers=[];
    if (!basis.direct && !reduced) {
        let power=K.one();
        for (let j=0;j<degree;j++) {
            powers.push(power.c);
            if (j+1<degree) power=power.mul(w);
        }
    }
    function geometry() {
        const ctx=deserializeTowerContext(geometryData), L=ctx.field;
        const level=L.height;
        function lift(x) {
            let cs=x.c;
            if (powers.length) cs=Array.from({length:K.deg},(_,i)=>
                cs.reduce((sum,c,k)=>c.isZero()?sum:sum.add(c.mul(powers[k][i])),new Frac(0)));
            return L.wrap(L.levels[level].unflat(cs,0),level);
        }
        return {...ctx, lift:M=>matrix(M,lift)};
    }
    // Only the embedding explorer needs the value of the primitive element.
    const embedding=()=>w?.embedHP(256);
    return {relations,geometry,embedding,towerData:geometryData,summary:{
        backend:'power',inputDegree:K.deg,degree,polynomial:poly.map(String)
    }};
}

// One immutable group per worker. Each geometry caller owns its extensions.
let cached;
export function prepareArithmetic(data) {
    if (data?.kind!=='tower') return null;
    const key=JSON.stringify(data);
    if (cached?.key===key) return cached.value;
    let value;
    try { value=prepare(data); }
    catch (err) {
        const ctx=deserializeTowerContext(data);
        value={relations:ctx,geometry:()=>({...deserializeTowerContext(data),lift:M=>M}),
            summary:{backend:'tower',inputDegree:ctx.field.deg,reason:err.message}};
    }
    cached={key,value};
    return value;
}

export function geometryContext(data) {
    const plan=prepareArithmetic(data);
    const ctx=plan.geometry();
    const words=plan.summary.backend==='power'?plan.relations:ctx;
    const evaluate=word=>exactFromWord(word,words.gens,words.field);
    return {...ctx,words,evaluate};
}
