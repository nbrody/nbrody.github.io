import * as THREE from 'three';

// The centre of the orthogonal circle is offset from the chord midpoint
// along its perpendicular. Evaluate the arc relative to the chord to
// avoid subtracting very large radii on nearly straight geodesics.
export function geodesicPoints(a, b, segments = 16, uhs = false) {
    const axis = b.clone().sub(a);
    const d = axis.length() * .5;
    axis.normalize();
    const mid = a.clone().lerp(b, .5);
    // In upper half-space the centre lies on the floor. Sample there
    // directly: a short ball arc can expand into a large semicircle.
    const perp = uhs ? new THREE.Vector3(0,-1,0) : mid.clone();
    perp.addScaledVector(axis, -perp.dot(axis));
    const half = Math.atan2(d*perp.length(), uhs ? mid.y : (1-mid.lengthSq()+d*d)/2);
    const sag = d * Math.tan(half/2);
    // At most about half a pixel of sag per segment at typical zoom.
    const count = segments ?? Math.min(32, Math.max(2, Math.ceil(16*d), Math.ceil(Math.sqrt(900*sag))));
    perp.normalize();
    const points = [a.clone()];
    const r = half < 1e-8 ? 0 : d / Math.sin(half);
    for (let i = 1; i < count; i++) {
        const t = 2*i/count-1;
        if (half < 1e-8) points.push(a.clone().lerp(b, i/count));
        else {
            const y = -2*r*Math.sin((1+t)*half/2)*Math.sin((1-t)*half/2);
            points.push(mid.clone().addScaledVector(axis, r*Math.sin(t*half)).addScaledVector(perp,y));
        }
    }
    points.push(b.clone());
    return points;
}

// A camera-relative key light keeps narrow tubes round as the view turns.
// Output sRGB directly, like the cell shader. The graph writes depth before
// the transparent domain so its opacity controls the view of the far edges.
function graphMaterial(color, bg, light, uhs, lines = false) {
    const raw = hex => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);
    return new THREE.ShaderMaterial({
        uniforms: { ink:{value:raw(color)}, paper:{value:raw(bg)}, light:{value:+light} },
        defines: { ...(uhs && { HALF_SPACE: 1 }), ...(lines && { HAIRLINE: 1 }) },
        vertexShader: `
            varying vec3 N, eye;
            varying float fade;
            void main() {
                vec3 p = position;
                #ifdef USE_INSTANCING
                    p = (instanceMatrix * vec4(position,1.)).xyz;
                #endif
                #ifdef HALF_SPACE
                    fade = 1. - smoothstep(0.,.35,p.y);
                #else
                    fade = smoothstep(.57,1.,length(p));
                #endif
                N = normalMatrix * normal;
                vec4 mv = modelViewMatrix * vec4(p,1.);
                eye = -mv.xyz;
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: `
            uniform vec3 ink, paper;
            uniform float light;
            varying vec3 N, eye;
            varying float fade;
            void main() {
                #ifdef HAIRLINE
                    vec3 col = mix(ink,paper,.14+.57*fade);
                #else
                    vec3 n = normalize(N), v = normalize(eye);
                    vec3 key = normalize(vec3(-.40,.62,.82));
                    float diff = max(0.,dot(n,key));
                    float spec = pow(max(0.,dot(n,normalize(v+key))),22.);
                    float rim = pow(1.-clamp(dot(n,v),0.,1.),2.);
                    vec3 col = ink*(.62+.43*diff-.26*rim) + vec3(.38*spec);
                    col = mix(col,paper,(.56+.14*light)*fade);
                #endif
                gl_FragColor = vec4(col,1.);
            }`
    });
}

const identity = x => x;
const ballScale = p => Math.max(.065, 1 - p.lengthSq());
const halfSpaceScale = p => THREE.MathUtils.clamp(2*p.y, .06, 8);

export function drawCayley(group, {points,edges}, {
    colors, bg, light=false, fast=false, uhs=false, toWorld=identity
}) {
    const scale = uhs ? halfSpaceScale : ballScale;
    if (uhs) points = points.map(toWorld);
    const seen = new Set();
    const unique = points.filter(p => {
        const key = [p.x,p.y,p.z].map(x=>Math.round(x*1e6)).join(',');
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
    if (!unique.length) return;
    const nodes = new THREE.InstancedMesh(new THREE.SphereGeometry(.0165,12,8),
        graphMaterial(light ? 0x27364f : 0xeff7ff,bg,light,uhs),unique.length);
    const transform = new THREE.Matrix4();
    nodes.count = 0;
    for (const p of unique) {
        if (uhs && (p.y>18 || Math.abs(p.x)>18 || Math.abs(p.z)>18)) continue;
        const r = scale(p) * (p===points[0] ? 1.36 : 1);
        nodes.setMatrixAt(nodes.count++, transform.makeScale(r,r,r).setPosition(p));
    }
    group.add(nodes);

    // Budget detailed geometry per edge, not per graph. An extra layer
    // of very short peripheral strands shouldn't flatten the centre.
    const batches = colors.map(()=>({paths:[],lines:[]}));
    const budget = fast ? 160 : 2400;
    // Score by displayed chord length and thickness. Recompute after
    // an isometry so bringing a distant branch forward restores its detail.
    const ranked = [];
    for (const {u,v,type} of edges) {
        const a=points[u], b=points[v], length=a.distanceTo(b);
        if (!(length>1e-5 && Number.isFinite(length))) continue;
        ranked.push({a,b,type,score:length*Math.max(scale(a),scale(b))});
    }
    if (ranked.length > budget) ranked.sort((a,b)=>b.score-a.score);
    for (const [i,{a,b,type,score}] of ranked.entries()) {
        const batch=batches[type % batches.length];
        const curve=geodesicPoints(a,b,null,uhs);
        if (i<budget && score>(fast ? .04 : .006)) {
            batch.paths.push(curve);
        } else {
            for (let i=1;i<curve.length;i++) batch.lines.push(curve[i-1],curve[i]);
        }
    }
    batches.forEach(({paths,lines},i)=>{
        if (paths.length) {
            const geometry = tubeGeometry(paths,{radius:.0085,sides:fast ? 6 : 10,profile:scale});
            group.add(new THREE.Mesh(geometry,graphMaterial(colors[i],bg,light,uhs)));
        }
        if (lines.length) {
            const geometry = new THREE.BufferGeometry().setFromPoints(lines);
            group.add(new THREE.LineSegments(geometry,graphMaterial(colors[i],bg,light,uhs,true)));
        }
    });
}

/**
 * A tube swept along a polyline in model coordinates (rotation-minimising
 * frame), tapered toward the ideal boundary unless `taper` is false. A
 * `profile(p, i, m)` overrides the radius factor at sample i of m, and
 * `along` (one array of numbers per polyline) becomes the per-vertex
 * attribute `a_s`. Returns a BufferGeometry in the input coordinates.
 */
export function tubeGeometry(polylines, { radius = 0.011, sides = 7, taper = true, minScale = 0.07, profile = null, along = null } = {}) {
    const positions = [], normals = [], indices = [], attr = [];
    const perp = (t) => Math.abs(t.x) > 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    for (const [pi, path] of polylines.entries()) {
        const m = path.length;
        if (m < 2) continue;
        const base = positions.length / 3;
        let prevN = null;
        for (let i = 0; i < m; i++) {
            const p = path[i];
            const tan = (i === 0 ? path[1].clone().sub(path[0])
                : i === m - 1 ? path[i].clone().sub(path[i - 1])
                    : path[i + 1].clone().sub(path[i - 1]));
            if (tan.lengthSq() < 1e-14) tan.set(0, 0, 1);
            tan.normalize();
            let n = prevN ? prevN.clone().addScaledVector(tan, -prevN.dot(tan)) : perp(tan).addScaledVector(tan, -perp(tan).dot(tan));
            if (n.lengthSq() < 1e-12) n = perp(tan).addScaledVector(tan, -perp(tan).dot(tan));
            n.normalize();
            prevN = n;
            const b = new THREE.Vector3().crossVectors(tan, n);
            const r = profile ? radius * profile(p, i, m) : taper ? radius * Math.max(minScale, 1 - p.length()) : radius;
            for (let k = 0; k < sides; k++) {
                const a = (k / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
                const nx = n.x * ca + b.x * sa, ny = n.y * ca + b.y * sa, nz = n.z * ca + b.z * sa;
                positions.push(p.x + nx * r, p.y + ny * r, p.z + nz * r);
                normals.push(nx, ny, nz);
                if (along) attr.push(along[pi][i]);
            }
        }
        for (let i = 0; i < m - 1; i++) {
            for (let k = 0; k < sides; k++) {
                const k2 = (k + 1) % sides;
                const a = base + i * sides + k, b2 = base + i * sides + k2;
                const c = base + (i + 1) * sides + k2, d = base + (i + 1) * sides + k;
                indices.push(a, b2, c, a, c, d);
            }
        }
    }
    if (positions.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    if (along) g.setAttribute('a_s', new THREE.Float32BufferAttribute(attr, 1));
    g.setIndex(indices);
    return g;
}
