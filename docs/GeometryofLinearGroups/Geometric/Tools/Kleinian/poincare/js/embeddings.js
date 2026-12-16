import { prepareArithmetic } from './arithmetic.js';
import { complexRoots, sortRoots, nearestIndex } from './tower.js';
import { clearDenominators } from '../../../../../assets/js/hyperbolic/projectiveField.js';

// Write an integral power basis element in the matrix editor's own syntax.
function expression(coeffs) {
    let text = '';
    for (let k=coeffs.length-1;k>=0;k--) {
        const n=BigInt(coeffs[k]);
        if (!n) continue;
        const abs=n<0n ? -n : n;
        text += (n<0n ? '-' : text ? '+' : '') + (k && abs===1n ? '' : String(abs));
        if (k) text += k===1 ? 'w' : 'w^{'+k+'}';
    }
    return text || '0';
}

const distance=(a,b)=>Math.hypot(a.re-b.re,a.im-b.im);
function rootsOf(poly) {
    const cs=poly.map(n=>({re:Number(n),im:0}));
    const roots=sortRoots(complexRoots(cs));
    // Root labels are numerical. Reject unresolved clusters and large residuals
    // instead of presenting two copies of the same embedding.
    for (const z of roots) {
        let x=0,y=0,bound=0;
        for (let k=cs.length-1;k>=0;k--) {
            [x,y]=[x*z.re-y*z.im+cs[k].re,x*z.im+y*z.re];
            bound=bound*Math.hypot(z.re,z.im)+Math.abs(cs[k].re);
        }
        if (!Number.isFinite(bound) || !(Math.hypot(x,y)<=1e-9*bound) ||
            roots.some(r=>r!==z && distance(z,r)<1e-8*(1+Math.hypot(z.re,z.im))))
            throw Error('The projective roots cannot be separated reliably at display precision.');
    }
    return roots;
}

export function embeddings(exact) {
    const plan=prepareArithmetic(exact);
    if (!plan) throw Error('Embeddings require algebraic matrix entries.');
    const {degree,polynomial,reason}=plan.summary;
    if (!degree) throw Error('Projective basis unavailable. '+reason);
    if (degree===1) throw Error('The projective matrices are rational. Only the identity embedding exists.');
    const near=plan.embedding(), roots=rootsOf(polynomial);
    const current=nearestIndex(roots,near);
    if (!(distance(roots[current],near)<1e-6*(1+Math.hypot(near.re,near.im))))
        throw Error('Could not identify the original embedding.');
    const {gens}=plan.relations;
    const mats=gens.map(m=>clearDenominators([m.a.c,m.b.c,m.c.c,m.d.c])
        .map(row=>expression(row.map(c=>c.p))));
    const anti=gens.map(g=>!!g.anti);
    const poly=expression(polynomial);
    // For semilinear generators σ must intertwine the original involution
    // with ordinary conjugation. Only offer the cases known automatically.
    const conjugate=nearestIndex(roots,{re:near.re,im:-near.im});
    const choices=roots.map((root,i)=>({
        root,
        allowed:!anti.some(Boolean) || i===current || i===conjugate ||
            (!roots[current].im && !root.im)
    }));
    return {poly,choices,current,conjugate,mats,anti};
}

export function conjugateSource(field,i,original) {
    const choice=field.choices[i];
    if (!choice?.allowed) throw Error('This embedding may not preserve complex conjugation for mirrors.');
    // Reuse known radicals for mirrors. Re-adjoining a single primitive
    // element plus its conjugate can exceed the tower's degree limit.
    if (original && field.anti.some(Boolean)) {
        if (i===field.current) return original;
        if (i===field.conjugate) return {...original,mats:original.mats.map(row=>
            row.map(x=>'\\overline{'+(x || '0')+'}'))};
    }
    return {mats:field.mats,anti:field.anti,consts:[{name:'w',poly:field.poly,near:choice.root}]};
}
