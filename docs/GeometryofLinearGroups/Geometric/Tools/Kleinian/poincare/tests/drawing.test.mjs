import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Vector4, Scene, PerspectiveCamera } from 'three';
import { hidden, splitCurve, visiblePolygon, mathLabel } from '../js/illustration.js';
import { createDualDepth, polygonTriangles } from '../js/dualDepth.js';

test('SVG scripts use positioned, ordinary digits for cusp and inverse pairing indices', () => {
    assert.match(mathLabel('v10'), /^v<tspan dy="4"[^>]*>10<\/tspan>$/);
    assert.match(mathLabel('s₁₂⁻¹'), /^s<tspan dy="4"[^>]*>12<\/tspan><tspan dy="-10"[^>]*>−1<\/tspan>$/);
    assert.equal(mathLabel('5'),'5');
});

const point = (x,y=0,z=0) => new Vector3(x,y,z);
test('a ray ending on a near wall is clear, but a ray through the domain is blocked', () => {
    // The two walls meet the x axis at ±1/2 in the ball.
    const walls = [-1,1].map(x => ({cov:new Vector4(x,0,0,.8)}));
    for (const sign of [-1,1]) {
        const eye = point(2*sign);
        assert.equal(hidden(point(.5*sign),eye,walls),false);
        assert.equal(hidden(point(-.5*sign),eye,walls),true);
        assert.equal(hidden(point(0),eye,walls),true);
        assert.equal(hidden(point(.8*sign),eye,walls),false);
    }
});

test('hidden strokes split at the silhouette and polygon fill respects the same cut', () => {
    const inside = p => p.x < .25;
    const runs = splitCurve([point(0),point(.5),point(0)],inside);
    assert.deepEqual(runs.map(r => r.back),[true,false,true]);
    assert.equal(runs[0].run.at(-1),runs[1].run[0]);
    assert.ok(Math.abs(runs[1].run[0].x-.25)<.001);
    const poly = visiblePolygon([point(0),point(.5),point(.5,1)],inside);
    assert.equal(poly.length,4);
    assert.ok(poly.every(p => p.x >= .249));
    assert.deepEqual(visiblePolygon([point(0),point(.1),point(.2)],inside),[]);
});

test('live dual writes depth for strokes and nodes, with no invisible occluders', () => {
    const scene = new Scene(), camera = new PerspectiveCamera();
    camera.position.z = 3;
    camera.updateMatrixWorld();
    const depth = createDualDepth(scene);
    const points = [point(0),point(.5),point(0,.5)];
    const triangles = polygonTriangles({points,links:[[0,1],[1,2],[2,0]]},p => p,2);
    assert.equal(triangles.length,12);
    const area = triangles.reduce((s,[a,b,c]) => s+b.clone().sub(a).cross(c.clone().sub(a)).length()/2,0);
    assert.ok(Math.abs(area-.125)<1e-10);
    const data = {points,triangles,marked:[],vertex:[],arcs:[points],primal:'#ffffff',secondary:'#00ffff',alpha:1};
    depth.draw(data,camera,800,1);
    const group = scene.children[0];
    const solids = group.children.filter(m => m.isInstancedMesh);
    assert.equal(solids.length,2);
    assert.ok(solids.every(m => m.visible && m.material.depthWrite && m.material.depthTest));
    assert.ok(group.children.some(m => !m.isInstancedMesh && m.material.depthTest && !m.material.depthWrite));
    depth.draw({...data,alpha:0},camera,800,1);
    assert.ok(group.children.every(m => !m.visible));
    depth.hide();
    assert.equal(group.visible,false);
});
