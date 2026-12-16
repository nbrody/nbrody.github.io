import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix2x2 as M, Complex as C, pslKey, getCayleyGraph, applyMatrixToBall } from '../js/math.js';
import { readBoundedInteger } from '../js/controlPanel.js';

import { Vector3, Vector4, Ray, Group } from 'three';
import { cellMaterial, focusFaces, pickBallFace } from '../js/cellMaterial.js';
import { geodesicPoints, drawCayley } from '../js/cayley.js';

const T = new M(1, 1, 0, 1);
const S = new M(0, -1, 1, 0);
const gens = [T, T.inv(), S, S.inv()];
const negative = m => new M(...[m.a,m.b,m.c,m.d].map(z => z.mul(-1)), m.anti);

test('PSL keys identify signs and sub-precision signed zero', () => {
    assert.equal(pslKey(S), pslKey(negative(S)));
    assert.equal(pslKey(new M(1, new C(-1e-7, 1e-7), 0, 1)), pslKey(M.identity()));
    assert.equal(pslKey(new M(new C(-1e-7), -1, 1, 0)), pslKey(S));
    assert.equal(pslKey(new M(new C(1e-7), -1, 1, 0)), pslKey(S));
    assert.notEqual(pslKey(new M(1, 0, 0, 1, true)), pslKey(M.identity()));
    assert.notEqual(pslKey(T), pslKey(M.identity()));
});

test('modular Cayley graph closes relations and honors budgets', () => {
    const graph = getCayleyGraph(gens, 2);
    assert.equal(graph.points.length, 10);
    assert.ok(graph.edges.every(e => e.u < 10 && e.v < 10 && e.u !== e.v));
    assert.equal(getCayleyGraph(gens, 8, M.identity(), 7).points.length, 7);
    assert.equal(getCayleyGraph(gens, 0).points.length, 1);
    assert.deepEqual(getCayleyGraph([], 5), { points: [], edges: [] });
});

test('view changes preserve topology and transform every orbit point', () => {
    const graph = getCayleyGraph(gens, 4);
    for (const view of [new M(1, new C(0.3, 0.2), 0, 1), new M(1, 0, 0, 1, true)]) {
        const moved = getCayleyGraph(gens, 4, view);
        assert.deepEqual(moved.edges, graph.edges);
        graph.points.forEach((p, i) => assert.ok(applyMatrixToBall(view, p).distanceTo(moved.points[i]) < 1e-10));
    }
});

test('cached graph skips enumeration, survives caller mutations, and invalidates changed generators', () => {
    const graph = getCayleyGraph(gens, 5);
    const mul = M.prototype.mul;
    let calls = 0;
    M.prototype.mul = function (m) { calls++; return mul.call(this, m); };
    try {
        const cached = getCayleyGraph(gens, 5, T);
        assert.equal(calls, graph.points.length, 'only project cached matrices');
        cached.edges[0].u = -10;
        cached.points[0].set(5, 5, 5);
        assert.deepEqual(getCayleyGraph(gens, 5).edges, graph.edges);
    } finally { M.prototype.mul = mul; }
    const changed = gens.map(m => new M(m.a, m.b, m.c, m.d, m.anti));
    changed[0].b = new C(2);
    assert.notDeepEqual(getCayleyGraph(changed, 5), graph);
});

test('search inputs clamp finite integer limits and recover from blank/invalid input', () => {
    for (const [value, expected] of [['100000',14], ['-5',1], ['3.8',3], ['',8], ['Infinity',8], ['NaN',8]]) {
        const input = {value, min:'1', max:'14'};
        assert.equal(readBoundedInteger(input, 8), expected);
        assert.equal(input.value, String(expected));
    }
    assert.equal(readBoundedInteger({value:'999',min:'1',max:'256'},96),256);
});

test('canonical domains keep their face pairings for modular and figure-eight groups', async () => {
    const { computeCanonicalDomain } = await import('../js/canonical.js');
    const { certifyDomain } = await import('../js/certifier.js');
    for (const [base, faces, stabilizer] of [
        [[T,S],5,2],
        [[new M(1,new C(-.5,Math.sqrt(3)/2),0,1),new M(1,0,1,1)],12,1]
    ]) {
        const generators = base.flatMap(g => [g,g.inv().normalized()]);
        const domain = computeCanonicalDomain(generators);
        assert.equal(domain.count, faces);
        assert.equal(domain.stabilizer.order, stabilizer);
        assert.equal(domain.walls.filter(w => w.pairing).length, faces);
        assert.ok(domain.walls.every(w => w.cov.toArray().every(Number.isFinite)));
        if (faces === 12) assert.equal(certifyDomain(domain.walls,domain.conePoint).ok, true);
    }
});

test('cell selection follows the first clipped wall and keeps independent proof marks', () => {
    const ray = new Ray(new Vector3(2,0,0),new Vector3(-1,0,0));
    const wall = new Vector4(1.25,0,0,.75), plane = new Vector4(-1,0,0,0);
    const hit = pickBallFace(ray,[plane,wall]);
    assert.equal(hit.index,1);
    assert.ok(Math.abs(hit.point.x-1/3)<1e-10);
    assert.equal(pickBallFace(ray,[plane]).index,0);
    assert.equal(pickBallFace(new Ray(new Vector3(2,2,0),ray.direction),[plane,wall]).index,-1);
    const m = cellMaterial(), u=m.uniforms;
    focusFaces(m,new Map([[0,1],[1,2]]));
    focusFaces(m,new Map([[1,1],[2,1]]),true);
    focusFaces(m,new Map());
    assert.deepEqual(u.u_faceColor.value.slice(0,3).map(c=>c.w),[0,4,4]);
    focusFaces(m,new Map(),true);
    assert.equal(u.u_focus.value,false);
});

test('Cayley strokes follow orthogonal circles in both models and retain fine branches', () => {
    const a=new Vector3(1,0,0), b=new Vector3(0,0,1);
    const center=new Vector3(1,0,1);
    for (const p of geodesicPoints(a,b,null)) assert.ok(Math.abs(p.distanceTo(center)-1)<1e-10);
    const straight=geodesicPoints(a,new Vector3(-.5,1e-11,0),8);
    assert.ok(straight[4].distanceTo(new Vector3(.25,0,0))<1e-9);
    const u=new Vector3(-1,1,0),v=new Vector3(1,1,0);
    for (const p of geodesicPoints(u,v,null,true)) assert.ok(Math.abs(p.lengthSq()-2)<1e-10);
    const group=new Group();
    drawCayley(group,{points:[new Vector3(),a,b,new Vector3(.001,0,0)],
        edges:[{u:0,v:1,type:0},{u:0,v:3,type:0}]},{colors:[0x00ffff],bg:0});
    assert.ok(group.children.some(m=>m.isLineSegments));
    assert.ok(group.children.some(m=>m.isMesh && !m.isInstancedMesh));
    for (const child of group.children) assert.ok(child.geometry.attributes.position.array.every(Number.isFinite));
});
