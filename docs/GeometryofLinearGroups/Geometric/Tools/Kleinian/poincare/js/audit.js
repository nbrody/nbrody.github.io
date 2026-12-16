/** Secondary pass over the candidate cell. Numerical filters are explicitly
 * separate from exact equalities and high-precision sign estimates. */
import { ExactMat, fracFromNumber } from './exact.js';
import { geometryContext } from './arithmetic.js';

export function incidence(poly) {
    return {
        vertices:poly.vertices.map(v=>({k:v.k.toArray(), ideal:v.ideal, walls:v.walls})),
        edges:poly.edges.map(({a,b,i,j,angle})=>({a,b,i,j,angle})),
        faces:poly.faces.map(({edges,vertices})=>({edges,vertices}))
    };
}

function planeBuilder(input, domain) {
    if (input.exact?.kind !== 'tower') throw Error('Exact input field unavailable');
    const {field:K,evaluate,lift:toTower} = geometryContext(input.exact);
    const words = new Map();
    function element(word) {
        const key=word.join(',');
        if (!words.has(key)) words.set(key,toTower(evaluate(word)));
        return words.get(key);
    }
    const one = K.one(), zero = K.zero();
    let imaginary;
    const I = () => imaginary ??= K.adjoinRoot([one,zero,one],{re:0,im:1},{text:'i',tex:'i'});
    function translate(p) {
        const [x,y,z] = p.map(n=>K.fromFrac(fracFromNumber(n)));
        const iy = y.isZero() ? y : y.mul(I());
        return new ExactMat(one.add(z),x.add(iy),x.sub(iy),one.sub(z));
    }
    const B = translate(input.basepointBall || [0,0,0]), Q = translate(domain.q0);
    const bar = x => x.rational() ? x : x.conj();
    // Store a point as [x, iy, z, t] and its dual row as [a, -ib, c, d].
    // The off-diagonal difference of HH* already supplies ib. Only an
    // explicitly nonreal basepoint needs the separate generator i.
    function lift({a,b,c,d}) {
        const u = a.mul(bar(a)).add(b.mul(bar(b))), v = c.mul(bar(c)).add(d.mul(bar(d)));
        const z = a.mul(bar(c)).add(b.mul(bar(d))), y = z.sub(bar(z));
        return [z.add(bar(z)),y.neg(),u.sub(v),u.add(v)];
    }
    const q = lift(Q), scale = B.det().pow(2), cache = new Map();
    function plane(i) {
        if (cache.has(i)) return cache.get(i);
        const {word,cov} = domain.walls[i];
        const G = element(word), det = G.det();
        const norm = det.mul(bar(det));
        const abs = norm.equals(one) ? one : K.adjoinRoot([norm.neg(),zero,one],
            {re:Math.sqrt(norm.embedHP().re),im:0},{text:'|det|',tex:'|\\det|'});
        const H = B.adj().mul(G).mul(B).mul(Q);
        const row = lift(H).map((x,j)=>x.sub(q[j].mul(scale).mul(abs)));
        // Detect a frame/word mismatch before interpreting this exact row.
        const n = row.map((x,k)=>k===1?-x.embedHP().im:x.embedHP().re);
        const f = Math.hypot(...n)/Math.hypot(...cov);
        if (!(f>0) || !n.every((x,j)=>Math.abs(x/f-cov[j])<1e-5*Math.hypot(...cov)))
            throw Error('Wall '+i+' could not be matched to its exact bisector');
        cache.set(i,row);
        return row;
    }
    // For the near-coincidence test, represent a homogeneous Klein point
    // as a Hermitian matrix. An orientation reversing pairing conjugates X.
    const hermitian = ([x,iy,z,t]) => {
        return new ExactMat(t.add(z),x.add(iy),x.sub(iy),t.sub(z));
    };
    function mapsTo(word,point,targets) {
        const G=B.adj().mul(element(word)).mul(B);
        const {a,b,c,d}=G;
        const X=hermitian(point);
        const Y=new ExactMat(a,b,c,d).mul(G.anti?X.conjEntries():X)
            .mul(new ExactMat(bar(a),bar(c),bar(b),bar(d)));
        const T=Y.a.add(Y.d);
        if (T.isZero()) throw Error('Zero homogeneous image');
        return targets.find(([,v])=>{
            const Z=hermitian(v), t=Z.a.add(Z.d);
            return Y.a.mul(t).equals(Z.a.mul(T)) && Y.b.mul(t).equals(Z.b.mul(T));
        })?.[0];
    }
    return {plane,mapsTo};
}

function det([a,b,c],[i,j,k]) {
    return a[i].mul(b[j].mul(c[k]).sub(b[k].mul(c[j])))
        .sub(a[j].mul(b[i].mul(c[k]).sub(b[k].mul(c[i]))))
        .add(a[k].mul(b[i].mul(c[j]).sub(b[j].mul(c[i]))));
}
function intersection(walls, plane) {
    for (let i=0;i<walls.length-2;i++) for (let j=i+1;j<walls.length-1;j++)
        for (let k=j+1;k<walls.length;k++) {
            const rows = [walls[i],walls[j],walls[k]].map(plane);
            const t = det(rows,[0,1,2]);
            if (!t.isZero()) return [det(rows,[3,1,2]),det(rows,[0,3,2]),det(rows,[0,1,3]),t];
        }
    throw Error('Fewer than three independent supporting planes');
}
function sign(x) {
    if (x.isZero()) return [0,'exact'];
    const q = x.rational();
    if (q) return [q.p>0n?1:-1,'exact'];
    const a = x.embedHP(192), b = x.embedHP(384);
    if (!Number.isFinite(b.re) || !b.re || Math.abs(a.re-b.re)+Math.abs(b.im)>1e-12*Math.abs(b.re))
        throw Error('Sign unresolved at 384 bits');
    return [Math.sign(b.re),'384-bit'];
}

export function auditGeometry(input, domain, poly) {
    const checks = [], points = new Map();
    let filtered = 0, build;
    const failures=new Map();
    function plane(i) {
        if (failures.has(i)) throw failures.get(i);
        try { return (build ??= planeBuilder(input,domain)).plane(i); }
        catch (err) { failures.set(i,err); throw err; }
    }
    const add = (vertex, test, method, ok, detail) => checks.push({vertex,test,method,ok,detail});
    for (const [i,v] of poly.vertices.entries()) {
        const near = [];
        for (const [j,{cov:[x,y,z,t]}] of domain.walls.entries()) {
            const f = (x*v.k[0]+y*v.k[1]+z*v.k[2]-t)/Math.hypot(x,y,z);
            if (f>=-1e-6 || v.walls.includes(j)) near.push(j);
            else filtered++;
        }
        try {
            const X = intersection(v.walls,plane), [x,y,z,t] = X;
            // Cramer's denominator t contains one -i column, so t² is
            // negative. Both sign predicates below multiply by -t².
            const [s,m] = sign(x.pow(2).sub(y.pow(2)).add(z.pow(2)).sub(t.pow(2)));
            add(i,'Vertex type',m,s>=0 && (s===0)===v.ideal,s<0?'Outside ball':s?'Finite':'Ideal');
            for (const j of near) {
                const [a,b,c,d] = plane(j);
                const f = x.mul(a).add(y.mul(b)).add(z.mul(c)).sub(t.mul(d));
                const [side,method] = sign(f.mul(t).neg());
                add(i,'Wall '+j,method,v.walls.includes(j)?side===0:side<0,side>0?'Cuts vertex':side?'Inside':'Incident');
            }
            for (const [j,Y] of points) {
                if (Math.hypot(...v.k.map((x,k)=>x-poly.vertices[j].k[k]))>1e-4) { filtered++; continue; }
                const distinct = X.slice(0,3).some((x,k)=>!x.mul(Y[3]).equals(t.mul(Y[k])));
                add(i,'Vertex '+j,'exact',distinct,distinct?'Distinct':'Coincident');
            }
            points.set(i,X);
        } catch (err) { add(i,'Geometry','unresolved',null,err.message); }
    }
    for (const [j,w] of domain.walls.entries()) {
        const pair=w.pairing;
        if (!pair || pair.partner<0) continue;
        const targets=poly.faces[pair.partner].vertices;
        for (const i of poly.faces[j].vertices) {
            if (!points.has(i) || !targets.every(k=>points.has(k))) continue;
            const test='Pairing '+j;
            try {
                const to=build.mapsTo(pair.word,points.get(i),targets.map(k=>[k,points.get(k)]));
                add(i,test,'exact',to!=null,to==null?'Image missing':'Maps to v'+to);
            } catch (err) { add(i,test,'unresolved',null,err.message); }
        }
    }
    return { checks, filtered, conflicts:checks.filter(c=>c.ok===false).length,
        unresolved:checks.filter(c=>c.ok===null).length, vertices:poly.vertices.length };
}
