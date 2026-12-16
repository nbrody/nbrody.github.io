/** Offline replay. Run from poincare with
 * node --import ./tests/register.mjs verify.mjs poincare-certificate.json
 * A match reproduces a report, including failures. Numerical tests are not proofs.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { buildGroup } from './js/matrixInput.js';
import { serializeTowerContext } from './js/tower.js';
import { ExactMat, Frac } from './js/exact.js';
import { atPoint, matToArr, runCompute } from './js/compute.js';
import { deserializeDomain } from './js/domain.js';
import { auditGeometry, incidence } from './js/audit.js';

const plain=x=>JSON.parse(JSON.stringify(x));
function compare(a,b,path) {
    if (typeof a==='number' && typeof b==='number' && (!Number.isInteger(a) || !Number.isInteger(b)) &&
        Math.abs(a-b)<1e-9*Math.max(1,Math.abs(a))) return;
    if (a && b && typeof a==='object' && typeof b==='object') {
        assert.equal(Array.isArray(a),Array.isArray(b),path);
        assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),path);
        for (const k of Object.keys(a)) compare(a[k],b[k],path+'.'+k);
    } else assert.equal(a,b,path);
}

export function verify(data) {
    assert.equal(data.schema,'poincare/1');
    const {input,source,report,domain}=data;
    const {matrices,exactCtx}=buildGroup(source);
    const {maxFaces,maxDepth,fullDirichlet,basepointBall:p}=input;
    assert.ok(p.length===3 && p.every(Number.isFinite) && Math.hypot(...p)<1);
    assert.ok(Number.isInteger(maxFaces) && maxFaces>=1 && maxFaces<=256);
    assert.ok(Number.isInteger(maxDepth) && maxDepth>=1 && maxDepth<=32);
    const reconstructed=atPoint({origGens:matrices.map(matToArr),maxFaces,maxDepth,fullDirichlet,
        exact:exactCtx?serializeTowerContext(exactCtx):null,ford:null},p);
    for (const k of ['exact','origGens','gens','B']) compare(plain(reconstructed[k]),input[k],k);
    // Preserve the exported rounding after checking the frame. Even a last-bit
    // change can reorder tied orbit points in symmetric examples.
    const replay=runCompute({...reconstructed,gens:input.gens,deferInvariants:true});
    const poly=incidence(deserializeDomain(replay.domain).poly);
    if ('arithmetic' in data) compare(plain(replay.arithmetic),data.arithmetic,'arithmetic');
    compare(plain(replay.domain),domain,'domain');
    compare(plain(replay.report),report,'report');
    compare(plain(poly),data.poly,'incidences');
    if (data.geometry) compare(plain(auditGeometry(reconstructed,replay.domain,poly)),data.geometry,'geometry');

    // Independent of the search, prefix trie, and the reduced words in the
    // report. Derive products from the wall sequence, multiplying right to left.
    let exact=0;
    const wall=i=>domain.walls[i].pairing.word;
    function product(letters) {
        const {field,gens}=exactCtx;
        let P=ExactMat.identity(field);
        for (const l of [...letters].reverse()) {
            const g=gens[Math.abs(l)-1];
            P=(l<0?g.invProj():g).mul(P);
        }
        exact++;
        return P;
    }
    const passed=c=>c.method==='exact' && c.ok;
    for (const c of report.pairingChecks.filter(passed))
        assert.ok(product([...wall(c.i),...wall(c.j)]).isProjectiveIdentity(),'inverse pair');
    for (const c of report.edgeCycles.filter(passed)) {
        const P=product([...c.pairs].reverse().flatMap(([a])=>wall(a)));
        let Q=ExactMat.identity(exactCtx.field);
        for (let i=1;i<=c.m;i++) {
            Q=P.mul(Q);
            assert.equal(Q.isProjectiveIdentity(),i===c.m,'cycle order');
        }
    }
    for (const c of report.membership.filter(passed))
        assert.ok(product([...c.walls].reverse().flatMap(wall).concat(c.index+1)).isProjectiveIdentity(),'membership');
    for (const cusp of report.cusps) for (const c of cusp.loops.filter(passed)) {
        const P=product(c.word);
        if (c.type==='identity') assert.ok(P.isProjectiveIdentity(),'cusp identity');
        else {
            assert.equal(c.type,'parabolic');
            assert.ok(!P.anti && !P.isProjectiveIdentity() &&
                P.a.add(P.d).pow(2).equals(P.det().mul(exactCtx.field.fromFrac(new Frac(4)))),'cusp translation');
        }
    }
    return {status:report.status,exact,conflicts:data.geometry?.conflicts,unresolved:data.geometry?.unresolved};
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
    const summary=verify(JSON.parse(readFileSync(process.argv[2],'utf8')));
    console.log('Report reproduced. Geometry includes numerical checks.',summary);
    if (summary.conflicts || summary.status!=='verified') process.exitCode=2;
}
