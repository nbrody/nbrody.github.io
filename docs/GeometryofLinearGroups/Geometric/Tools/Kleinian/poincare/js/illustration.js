// Intersect the open sight segment with the interior of the domain. A ball
// wall restricts a ray by A t²+B t+C ≤ 0. For an exterior half-space there
// can be TWO intervals, so testing just the incident normals is insufficient.
export function hidden(p, eye, walls) {
    const d = eye.clone().sub(p), dd = d.lengthSq(), pd = p.dot(d), pp = p.lengthSq();
    if (!dd) return false;
    const end = (-pd + Math.sqrt(Math.max(0,pd*pd+dd*(1-pp)))) / dd;
    let spans = [[1e-6,Math.min(1,end)]];
    for (const {cov:w} of walls) {
        const a = -w.w*dd;
        const b = w.x*d.x+w.y*d.y+w.z*d.z-w.w*pd;
        const c = 2*(w.x*p.x+w.y*p.y+w.z*p.z)-w.w*(1+pp);
        const det = b*b-a*c;
        if (det <= 0) {
            if (a > 0 || (a === 0 && c > 0)) return false;
            continue;
        }
        const q = -b - (b < 0 ? -1 : 1)*Math.sqrt(det);
        const u = q/a, v = c/q;
        const lo = Math.min(u,v), hi = Math.max(u,v);
        const next = [];
        const keep = (x,y) => { if (y > x+1e-9) next.push([x,y]); };
        for (const [x,y] of spans) {
            if (a === 0) {
                if (b > 0) keep(x,Math.min(y,v)); else keep(Math.max(x,v),y);
            } else if (a > 0) keep(Math.max(x,lo),Math.min(y,hi));
            else { keep(x,Math.min(y,lo)); keep(Math.max(x,hi),y); }
        }
        if (!next.length) return false;
        spans = next;
    }
    return spans.some(([x,y]) => y > x);
}

// Normalize both v12 and the inspector's s₁₂⁻¹. Explicit offsets work
// with ordinary digits even in SVG readers without script glyphs.
export function mathLabel(text) {
    const plain = text.normalize('NFKC');
    if (/^\d+$/.test(plain)) return plain;
    const match = /^([sv])(\d+)(−1)?$/.exec(plain);
    if (!match) return '';
    const [,base,index,inverse] = match;
    const script = (dy,t) => `<tspan dy="${dy}" font-style="normal" font-size="11">${t}</tspan>`;
    return base + script(4,index) + (inverse ? script(-10,inverse) : '');
}

// Bisect the short sampled chord at a silhouette. Use the same point for
// both runs so a dashed line always meets its solid continuation.
function crossing(visible,covered,occluded) {
    const a = visible.clone(), b = covered.clone();
    for (let i=0; i<9; i++) {
        const mid = a.clone().lerp(b,.5);
        if (occluded(mid)) b.copy(mid); else a.copy(mid);
    }
    return a.lerp(b,.5);
}

export function splitCurve(points,occluded) {
    let back = occluded(points[0]), run = [points[0]];
    const runs = [{back,run}];
    for (let i=1; i<points.length; i++) {
        const p = points[i], prev = points[i-1];
        if (occluded(p) !== back) {
            const cut = back ? crossing(p,prev,occluded) : crossing(prev,p,occluded);
            run.push(cut);
            back = !back;
            run = [cut];
            runs.push({back,run});
        }
        run.push(p);
    }
    return runs;
}

// Clip a triangle of the curved polygon against the domain silhouette.
export function visiblePolygon(triangle,occluded) {
    const clipped = [];
    let a = triangle[2], back = occluded(a);
    for (const b of triangle) {
        const next = occluded(b);
        if (back !== next) clipped.push(back ? crossing(b,a,occluded) : crossing(a,b,occluded));
        if (!next) clipped.push(b);
        a = b;
        back = next;
    }
    return clipped;
}
