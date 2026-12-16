import { Matrix2x2 as Matrix, Complex, distFromIdentityPSL } from '../poincare/js/math.js';
import { buildGroup } from '../poincare/js/matrixInput.js';
import { bending, BASE, BASE_LATEX } from './bending.js';

const [A,B]=buildGroup(bending).exactCtx.gens;
const sigma=new Matrix(0,-1,1,0);
const entries=m=>[m.a,m.b,m.c,m.d];
const gcd=(a,b)=>b ? gcd(b,a%b) : a;

export const presets={
    seam:['Separating seam γ',1,'0',0,'0',0],
    a:['A · first handle',0,'0',1,'0',0],
    b:['B · first handle',0,'1/0',1,'0',0],
    c:['C · second handle',0,'0',0,'0',1],
    d:['D · second handle',0,'0',0,'1/0',1],
    pants:['γ + A + DC',.5,'0',1,'1',.7],
    golden:['Golden slope · first handle',0,((1+Math.sqrt(5))/2).toFixed(14),1,'0',0]
};
export function preset(name) {
    const [,seam,left,lw,right,rw]=presets[name];
    const config={seam,left,lw,right,rw,limit:21,unit:name==='golden'};
    if (config.unit) config.input={left:'\\frac{1+\\sqrt{5}}{2}'};
    return config;
}

// Coordinates (m,n) mean m[A]+n[B]. A fraction specifies a single
// primitive curve. A decimal requests the closest direction in a finite
// Farey fan, using angular distance so that the vertical axis is included.
export function slope(text,limit) {
    const s=String(text).trim().replace('−','-');
    if (s==='∞') return [0,1];
    const match=/^([+-]?\d+)(?:\/(\d+))?$/.exec(s);
    if (match) {
        const n=Number(match[1]), m=Number(match[2]??1);
        if (!Number.isSafeInteger(n) || !Number.isSafeInteger(m) || !(m || n))
            throw Error('Use a nonzero integer pair for each slope.');
        const d=gcd(Math.abs(n),m);
        if ((m+Math.abs(n))/d>55) throw Error('Use at most 55 letters or enter a decimal slope for an approximation.');
        return m ? [m/d,n/d] : [0,1];
    }
    if (!/^[+-]?(?:\d+\.\d*|\.\d+)$/.test(s) || !Number.isFinite(+s))
        throw Error('Enter a slope such as −2/3, 1/0 or 1.618.');
    let best, error=Infinity;
    for (let i=1;i<=limit;i++) for (let m=0;m<=i;m++) {
        const n=i-m, e=Math.abs(m*Math.abs(+s)-n)/Math.hypot(m,n);
        if (e<error && gcd(m,n)===1) {error=e;best=[m,m && +s<0 ? -n : n];}
    }
    return best;
}

// X^2=I, tr X=0, with +1 on the attracting line. Do the potentially
// ill-conditioned word products and conjugations exactly in Q(√5).
function axis(w) {
    const [a,b,c,d]=entries(w).map(x=>x.embedHP(256).re);
    const delta=Math.sign(a+d)*Math.sqrt((a+d)**2-4);
    return new Matrix((a-d)/delta,2*b/delta,2*c/delta,(d-a)/delta);
}
const inverse=word=>word.slice().reverse().map(i=>-i);
function substitute(word,key,replacement) {
    const out=[];
    for (const i of word) {
        for (const j of i===key ? replacement : i===-key ? inverse(replacement) : [i]) {
            if (out.at(-1)===-j) out.pop();
            else out.push(j);
        }
    }
    return out;
}

// Each right Nielsen move fixes [U,V] literally. Record A and B in
// the new basis too. Once the requested curve is U (or V), change
// V to V exp(q X_U/2) (or U to U exp(-q X_V/2)), preserving [U,V].
// Push the exponentials to the left to get the ordered crossing lists
// for the original marking. Only these short lists are needed per frame.
export function handle(m,n) {
    const sign=n<0 ? -1 : 1;
    n=Math.abs(n);
    const basis=[A,B], words=[[1],[2]];
    let back=[[1],[2]];
    while (m && n) {
        const i=m>=n ? 1 : 0, j=1-i;
        basis[i]=basis[i].mul(sign>0 ? basis[j] : basis[j].adj());
        words[i].push(...(sign>0 ? words[j] : inverse(words[j])));
        back=back.map(w=>substitute(w,i+1,[i+1,-sign*(j+1)]));
        if (i) m-=n; else n-=m;
    }
    const fixed=m ? 0 : 1, target=2-fixed;
    const lists=back.map(word=>{
        let prefix=A.mul(A.adj());
        const list=[];
        for (const i of word) {
            const g=basis[Math.abs(i)-1];
            if (i>0) prefix=prefix.mul(g);
            if (Math.abs(i)===target) {
                const w=prefix.mul(basis[fixed]).mul(prefix.adj());
                list.push(axis((i>0)===!!m ? w : w.adj()));
            }
            if (i<0) prefix=prefix.mul(g.adj());
        }
        return list;
    });
    return {word:words[fixed],lists};
}

export function compile(config) {
    const {seam,left,lw,right,rw,unit,limit}=config;
    if (![seam,lw,rw].every(w=>Number.isFinite(w) && w>=0 && w<=5))
        throw Error('Weights must be between 0 and 5.');
    if (![5,8,13,21,34,55].includes(limit)) throw Error('Unknown approximation limit.');
    const curves=[left,right].map((s,i)=>{
        const [m,n]=slope(s,limit), {word,lists}=handle(m,n);
        const weight=(i ? rw : lw)/(unit ? Math.hypot(m,n) : 1);
        const letters=i ? 'CD' : 'AB';
        const name=word.map(k=>letters[Math.abs(k)-1]+(k<0 ? '⁻¹' : '')).join('');
        const axes=i ? lists.map(row=>row.map(x=>sigma.mul(x).mul(sigma.inv()))) : lists;
        return {name,weight,axes,ratio:m ? n+'/'+m : '∞',approx:String(s).includes('.')};
    });
    return {seam,curves,custom:curves.some(c=>c.weight>0)};
}

export function motion(x,z) {
    const e=Complex.exp(z.mul(.5)), f=Complex.exp(z.mul(-.5));
    const c=e.add(f).mul(.5), s=e.sub(f).mul(.5);
    return new Matrix(c.add(s.mul(x.a)),s.mul(x.b),s.mul(x.c),c.add(s.mul(x.d)));
}

const originals=[BASE.A,BASE.B,...[BASE.A,BASE.B].map(g=>sigma.mul(g).mul(sigma.inv()))];
function number(x) {
    if (!Number.isFinite(x)) throw Error('Bend exceeds numerical precision. Reduce the twist or weight.');
    if (!x) return '0';
    const [a,b]=String(x).split('e');
    return b ? a+'\\cdot 10^{'+Number(b)+'}' : a;
}
const literal=z=>number(z.re)+(z.im ? (z.im>0 ? '+' : '')+number(z.im)+'i' : '');

// A point exported to Poincaré is a snapshot. Leave the leading
// exponential of each crossing product explicit, I+(exp(z)-1)(I+X)/2,
// so a rounded matrix is never treated as an exact algebraic group.
export function bendSource(base,plan,point) {
    const q=new Complex(point.re,point.im);
    if ((!q.re && !q.im) || (!plan.custom && !plan.seam)) return base;
    const numeric=originals.slice();
    const consts=[['w','\\sqrt{5}']], mats=BASE_LATEX.map(m=>m.slice());
    plan.curves.forEach(({axes,weight},h)=>{
        if (!weight) return;
        const z=q.mul(weight), v=h ? 'y' : 'x';
        consts.push([v,'e^{'+literal(z)+'}']);
        axes.forEach((row,i)=>{
            if (!row.length) return;
            const k=2*h+i;
            let r=originals[k];
            for (let j=row.length-1;j>0;j--) r=motion(row[j],z).mul(r);
            numeric[k]=motion(row[0],z).mul(r);
            const xr=entries(row[0].mul(r));
            mats[k]=entries(r).map((a,j)=>'('+literal(a)+')+('+v+'-1)('+literal(a.add(xr[j]).mul(.5))+')');
        });
    });
    if (plan.seam) {
        consts.push(['v','e^{'+literal(q.mul(plan.seam))+'}']);
        const v=Complex.exp(q.mul(plan.seam));
        for (const k of [2,3]) {
            const m=mats[k], g=numeric[k];
            numeric[k]=new Matrix(g.a,g.b.mul(v),g.c.div(v),g.d);
            m[1]='('+m[1]+')v';
            m[2]='('+m[2]+')/v';
        }
    }
    // A long, unnormalized twist can exhaust double precision well
    // before an entry overflows. Never forward an unreliable sample.
    const [a,b,c,d]=numeric;
    const comm=(u,v)=>u.mul(v).mul(u.inv()).mul(v.inv());
    const relator=comm(a,b).mul(comm(c,d));
    if (!(distFromIdentityPSL(relator)<1e-6))
        throw Error('Surface relation lost at numerical precision. Reduce twist or normalize the weights.');
    return {...base,mats,consts};
}
