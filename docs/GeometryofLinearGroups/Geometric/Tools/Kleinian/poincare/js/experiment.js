import { buildGroup } from './matrixInput.js';
import { Matrix2x2, lorentzMatrix } from './math.js';
import { serializeTowerContext } from './tower.js';
import { matToArr, runCompute } from './compute.js';
import { parseWord } from './word.js';

export function projectiveTrace(matrices, text) {
    let m=Matrix2x2.identity();
    for (const letter of parseWord(text,matrices.length)) {
        const g=matrices[Math.abs(letter)-1];
        m=m.mul(letter<0 ? g.inv() : g).normalized();
    }
    if (m.anti) throw Error('Use an orientation-preserving word for the trace.');
    const t=m.a.add(m.d), z=t.mul(t).div(m.det());
    if (!Number.isFinite(z.re+z.im)) throw Error('Word exceeds numerical precision.');
    return z;
}

export function experiment({source,preview=false,word='a',traceOnly=false,requireExact=false}) {
    const {matrices,exactCtx,read}=buildGroup(source, {numerical:preview || traceOnly});
    if (!matrices.length) throw Error('Add a generator first.');
    if (requireExact && !exactCtx) throw Error(read.reason || 'Exact reconstruction failed.');
    let trace,wordError;
    try { trace=projectiveTrace(matrices,word); }
    catch (err) { wordError=err.message; }
    if (traceOnly) return {trace,wordError};
    const gens=matrices.map(matToArr);
    const input={gens,origGens:gens,B:matToArr(Matrix2x2.identity()),maxFaces:Math.min(256,Math.max(4,Number(source.faces)||96)),
        maxDepth:Math.min(24,Math.max(1,Number(source.depth)||8)),fullDirichlet:false,
        exact:exactCtx ? serializeTowerContext(exactCtx) : null,preview};
    const {domain,report:r,invariants:inv}=runCompute(input);
    return {domain,trace,wordError,hint:requireExact ? fixedSpaceHint(matrices) : '',exact:!!exactCtx,reason:read.reason,
        status:preview ? 'Preview' : r.status==='verified' ? 'Verified' : r.status==='nondiscrete' ? 'Nondiscrete' :
            r.classical ? 'Classical' : 'Unresolved',
        detail:r?.nondiscrete?.lines?.[0] || r?.classical?.headline,
        volume:r?.status==='verified' ? inv?.volume : null,
        length:inv?.spectrum?.[0]?.length[0], homology:inv?.presentationComplete ? inv.h1String : null};
}

// Numerical hints only. A common timelike fixed vector gives a fixed point
// in H³, a spacelike one gives a preserved hyperbolic plane. Project the
// time axis onto the common kernel of L_g - I using Euclidean row reduction.
export function fixedSpaceHint(matrices) {
    const basis=[];
    const project=v=>{
        for (let pass=0;pass<2;pass++) for (const u of basis) {
            const d=u.reduce((s,x,i)=>s+x*v[i],0);
            v=v.map((x,i)=>x-d*u[i]);
        }
        return v;
    };
    for (const m of matrices) {
        const L=lorentzMatrix(m);
        if (!L.every(Number.isFinite)) return '';
        for (let i=0;i<4;i++) {
            const row=Array.from(L.slice(4*i,4*i+4));
            row[i]--;
            const v=project(row), n=Math.hypot(...v);
            if (n>1e-8*Math.max(1,Math.hypot(...row))) basis.push(v.map(x=>x/n));
        }
    }
    const time=project([0,0,0,1])[3];
    if (time>.500001) return 'Possible compact image (common fixed point)';
    if (basis.length<=2 || (basis.length===3 && time<.499999)) return 'Possible invariant plane';
    return '';
}
