import * as THREE from 'three';

// In the Klein model the polygon is convex with straight sides. Subdivide
// there, before transforming to the ball, to retain the curved interior.
export function polygonTriangles({points, links}, ball, n = 12) {
    const mid = new THREE.Vector3();
    for (const p of points) mid.add(p);
    mid.divideScalar(points.length);
    const triangles = [];
    for (const [a,b] of links) {
        let row = [ball(mid)];
        for (let i = 1; i <= n; i++) {
            const next = [];
            for (let j = 0; j <= i; j++) {
                const edge = points[a].clone().lerp(points[b],j/i);
                next.push(ball(mid.clone().lerp(edge,i/n)));
                if (j) triangles.push([row[j-1],next[j-1],next[j]]);
                if (j && j < i) triangles.push([row[j-1],next[j],row[j]]);
            }
            row = next;
        }
    }
    return triangles;
}

// Share the domain's depth buffer. Draw the strokes after a solid domain,
// but before a translucent one so that its colour blends over deeper lines.
// Reuse the instance buffers as the camera moves.
export function createDualDepth(scene) {
    const group = new THREE.Group();
    group.name = 'Dirichlet–Delaunay duality';
    group.visible = false;
    scene.add(group);
    const axis = new THREE.Vector3(0,1,0), direction = new THREE.Vector3();
    const position = new THREE.Vector3(), scale = new THREE.Vector3();
    const rotation = new THREE.Quaternion(), matrix = new THREE.Matrix4();
    function batch(geometry) {
        const material = new THREE.MeshBasicMaterial({
            transparent:true, depthTest:true, depthWrite:true, toneMapped:false
        });
        let mesh;
        return (count,color,alpha) => {
            if (mesh) mesh.visible = count > 0 && alpha > 0;
            if (!count || !alpha) return null;
            if (!mesh || mesh.instanceMatrix.count < count) {
                if (mesh) { group.remove(mesh); mesh.dispose(); }
                mesh = new THREE.InstancedMesh(geometry,material,count);
                mesh.frustumCulled = false;
                mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
                group.add(mesh);
            }
            material.color.set(color);
            material.opacity = alpha;
            mesh.count = 0;
            mesh.instanceMatrix.needsUpdate = true;
            return mesh;
        };
    }
    const tubes = () => batch(new THREE.CylinderGeometry(1,1,1,10));
    const dots = () => batch(new THREE.SphereGeometry(1,18,12));
    const markedEdges = tubes(), markedVertex = dots(), links = tubes(), nodes = dots();
    const fill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
        transparent:true, side:THREE.DoubleSide, depthTest:true, depthWrite:false, toneMapped:false
    }));
    fill.material.forceSinglePass = true;
    fill.frustumCulled = false;
    fill.renderOrder = 1;
    group.add(fill);

    function draw(data,camera,height,opacity) {
        group.visible = true;
        group.renderOrder = opacity < 1 ? -2 : 1;
        const factor = 2 / (height * camera.projectionMatrix.elements[5]);
        const view = camera.matrixWorldInverse.elements;
        const pixel = p => factor * Math.abs(view[2]*p.x + view[6]*p.y + view[10]*p.z + view[14]);
        function strokes(batch,curves,color,width,alpha) {
            const mesh = batch(curves.reduce((n,c) => n+c.length-1,0),color,alpha);
            if (!mesh) return;
            for (const curve of curves) for (let i=1; i<curve.length; i++) {
                const a = curve[i-1], b = curve[i];
                const length = direction.subVectors(b,a).length();
                if (length < 1e-10) continue;
                rotation.setFromUnitVectors(axis,direction.normalize());
                position.lerpVectors(a,b,.5);
                const r = width*pixel(position)/2;
                scale.set(r,length+.08*r,r);
                mesh.setMatrixAt(mesh.count++,matrix.compose(position,rotation,scale));
            }
        }
        function markers(batch,points,color,radius,alpha) {
            const mesh = batch(points.length,color,alpha);
            if (!mesh) return;
            for (const p of points) {
                scale.setScalar(radius*pixel(p));
                mesh.setMatrixAt(mesh.count++,matrix.compose(p,rotation.identity(),scale));
            }
        }
        const {marked,vertex,arcs,points,triangles,primal,secondary,alpha} = data;
        strokes(markedEdges,marked,primal,3.6,1);
        markers(markedVertex,vertex,primal,5,1);
        strokes(links,arcs,secondary,2.8,alpha);
        markers(nodes,points,secondary,4.5,alpha);
        fill.visible = triangles.length > 0 && alpha > 0;
        if (!fill.visible) return;
        fill.material.color.set(secondary);
        fill.material.opacity = .2*alpha;
        const n = triangles.length*3;
        let attr = fill.geometry.getAttribute('position');
        if (!attr || attr.count < n) {
            fill.geometry.dispose();
            attr = new THREE.BufferAttribute(new Float32Array(n*3),3);
            fill.geometry.setAttribute('position',attr);
        }
        let i = 0;
        for (const triangle of triangles) for (const p of triangle) attr.setXYZ(i++,p.x,p.y,p.z);
        attr.needsUpdate = true;
        fill.geometry.setDrawRange(0,n);
    }
    return {draw, hide() { group.visible = false; }};
}
