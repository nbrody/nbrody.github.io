import { bending } from './bending.js';
import { readGroup } from '../poincare/js/expr.js';
import { exampleLibrary } from '../poincare/js/groupLibrary.js';

export const families=[
    bending,
    {name:'Riley · translation & inversion', consts:[['w','1+i']], end:[1.529,.257],
        mats:[['1','w','0','1'],['0','-1','1','0']],
        hint:['Vary the translation ',['z\\mapsto z+w'],'. The other generator is inversion ',['z\\mapsto -1/z'],'.']},
    {name:'Punctured torus · Markov traces', consts:[['x','3'],['y','3'],
        ['t','(x y+\\sqrt{x^2 y^2-4(x^2+y^2)})/2'],['u','(t+\\sqrt{t^2-4})/2']], end:[3,.55],
        mats:[['x','-1','1','0'],['0','u','-1/u','y']],
        hint:['Vary ',['x'],' or ',['y'],' on the Markov surface ',['x^2+y^2+t^2=xyt'],', starting at ',['(3,3,6)'],'. The square roots use principal branches. Editing ',['t'],' or ',['u'],' independently breaks the constraint.']},
    {name:'Hecke · real translation',consts:[['w','2\\cos(\\pi/5)']],end:[2.35,0],real:true,
        mats:[['1','w','0','1'],['0','-1','1','0']],
        hint:['Move along the real slice through ',['H(5)'],'. Reset restores ',['2\\cos(\\pi/5)'],'.']},
    ...exampleLibrary.filter(e=>e.consts?.length)
];

const nameOf=row=>Array.isArray(row) ? row[0] : row.name;
export function normalize(source) {
    if (!source?.mats?.length || !source.mats.every(m=>Array.isArray(m) && m.length===4))
        throw Error('Expected a Poincaré group with four entries per matrix.');
    const consts=(source.consts || []).filter(row=>nameOf(row)?.trim()).map(row=>
        Array.isArray(row) || 'poly' in row ? row : [row.name,row.value]);
    return {v:1,mats:source.mats,anti:source.anti || [],consts,depth:source.depth||8,faces:source.faces||96};
}

export function parameters(source) {
    const names=source.consts.map(nameOf);
    const rows=names.map((name,i)=>({name,index:i}));
    source.mats.forEach((m,g)=>m.forEach((_,k)=>rows.push({
        name:'g'+(g+1)+' · '+'abcd'[k]+' offset',g,k
    })));
    return rows;
}

export function initial(source,param) {
    if ('g' in param) return {re:0,im:0,roots:[]};
    const read=readGroup({consts:source.consts,mats:[[param.name,'0','0','1']]},{numerical:true});
    const root=read.roots[param.index];
    return {...read.entries[0][0],roots:root?.roots || [],root:root?.index};
}

export const decimal=n=>Number(n.toFixed(8));
function value({re,im}) {
    if (![re,im].every(x=>Number.isFinite(x) && Math.abs(x)<1e10)) throw Error('Parameter outside display range.');
    const format=x=>decimal(x).toFixed(8).replace(/\.?0+$/,'');
    return format(re)+(im ? (im<0 ? '-' : '+')+format(Math.abs(im))+'i' : '');
}

// Reset and root selection preserve exact syntax. Free motion replaces only
// the selected row, so later constants are evaluated in dependency order.
export function sample(source,param,point) {
    if (point.original) return source;
    const s=value(point);
    if ('g' in param) {
        const mats=source.mats.map(m=>m.slice());
        const {g,k}=param;
        mats[g][k]='('+mats[g][k]+')+('+s+')';
        return {...source,mats};
    }
    const consts=source.consts.slice();
    consts[param.index]=point.root!=null ? {...consts[param.index],near:{re:point.re,im:point.im}} : [param.name,s];
    return {...source,consts};
}

export function metricValue(metric,r) {
    if (!r) return null;
    switch (metric) {
        case 'faces':return r.domain.walls.length;
        case 'status':return r.status==='Verified' && !r.exact ? 'Numerical' : r.status;
        case 'volume':return r.volume;
        case 'length':return r.length;
        case 'trace':return r.trace ? Math.hypot(r.trace.re-4,r.trace.im) : null;
    }
}
