/**
 * Raymarching shader for the domain.
 *
 * Walls arrive as normalized Minkowski covectors W = (w1,w2,w3,w0):
 *   |w0| > eps : Euclidean sphere, center W.xyz/w0, radius 1/|w0|;
 *                domain side is OUTSIDE when w0 > 0, INSIDE when w0 < 0.
 *   |w0| ≈ 0  : Euclidean plane through the origin, normal W.xyz;
 *                domain side is where dot(p, n) < 0.
 * Colours come per face (u_faceColor), chosen on the CPU so that paired
 * faces share a hue.
 */
export const MAX_FACES = 256;

export const vertexShader = `
    varying vec3 vWorldPosition;
    varying vec4 vClipPos;
    void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        vClipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = vClipPos;
    }
`;

// Rationalize (1 - |W.xyz - W.w p|) / W.w using the unit
// Minkowski norm. Unlike centre-radius subtraction this is regular at w=0.
export const ballDistance = `return (2.0*dot(W.xyz,p) - W.w*(1.0+dot(p,p))) /
            (1.0 + length(W.xyz - W.w*p));`;

export const focusInk = `
    vec3 focusInk(float mark) {
        float role = mod(mark,4.0);
        return role > 2.5 ? vec3(1.0,0.66,0.08) :
                    role > 1.5 ? vec3(1.0,0.28,0.62) : vec3(0.05,0.75,1.0);
    }
`;

export const fragmentShader = `
    precision highp float;
    varying vec3 vWorldPosition;
    varying vec4 vClipPos;
    uniform vec3 u_cameraPos;
    uniform vec4 u_faces[${MAX_FACES}];
    uniform vec4 u_faceColor[${MAX_FACES}];
    uniform bool u_focus;
    uniform int u_faceCount;
    uniform float u_time;
    uniform float u_opacity;
    uniform float u_edgeLines;    // 0: the edges are not drawn (Edges & Vertices off); 1: they are
    uniform bool u_uhs;
    // Upper half-space cutaway: everything above this height is removed, so a
    // camera above it looks straight down into the cusp (0 = off).
    uniform float u_ceiling;
    // Theme: u_lightMode is 0 (dark) or 1 (light); u_bgColor is what the
    // scene fades into at the ideal boundary, so the domain dissolves into
    // the page rather than into a black halo.
    uniform float u_lightMode;
    uniform vec3 u_bgColor;
    // Tie-Dye: fold each march point back into the domain by reflecting it
    // in the walls, so the ray meets every mirror image of every wall and the
    // ball fills with a kaleidoscope of the domain. A picture, not the group:
    // the reflections are in the walls, not the face pairings.
    uniform bool u_tieDye;
    uniform mat4 projectionMatrix;
    uniform mat4 modelViewMatrix;

    const float MAX_DIST = 30.0;
    const int MAX_STEPS = 160;
    const float EPSILON = 0.001;
    const float PLANE_EPS = 1e-6;

    // Signed Euclidean distance to a wall; negative on the domain side.
    // Ball model: walls are spheres / planes-through-origin (covector W).
    // UHS model: y is the height (domain y>0); the SAME covector reads as a
    // vertical plane when w3≈w0, else a hemisphere centred on the floor.
    float sdWall(vec3 p, vec4 W) {
        if (u_uhs) {
            float d = W.z - W.w;
            if (abs(d) < 1e-4) {
                float nl = length(W.xy);
                if (nl < 1e-9) return 1e9;
                return (W.x * p.x + W.y * p.z - 0.5 * (W.z + W.w)) / nl;
            }
            vec3 c = vec3(-W.x / d, 0.0, -W.y / d);
            float rr = dot(W.xy, W.xy) / (d * d) + (W.z + W.w) / d;
            if (rr <= 0.0) return 1e9;
            return sign(d) * (length(p - c) - sqrt(rr));
        }
        ${ballDistance}
    }

    // Hyperbolic reflection in a wall: inversion in its sphere, or a mirror.
    vec3 reflectThroughWall(vec3 p, vec4 W) {
        if (u_uhs) {
            float d = W.z - W.w;
            if (abs(d) < 1e-4) {
                float nl = length(W.xy);
                vec2 n = W.xy / nl;
                float off = 0.5 * (W.z + W.w) / nl;
                float s = (p.x * n.x + p.z * n.y) - off;
                return vec3(p.x - 2.0 * s * n.x, p.y, p.z - 2.0 * s * n.y);
            }
            vec3 c = vec3(-W.x / d, 0.0, -W.y / d);
            float rr = dot(W.xy, W.xy) / (d * d) + (W.z + W.w) / d;
            vec3 dd = p - c;
            float l2 = dot(dd, dd);
            if (l2 < 1e-6) return p;
            return c + (rr / l2) * dd;
        }
        if (abs(W.w) < PLANE_EPS) {
            vec3 n = normalize(W.xyz);
            return p - 2.0 * dot(p, n) * n;
        }
        vec3 c = W.xyz / W.w;
        float r = 1.0 / abs(W.w);
        vec3 d = p - c;
        float dist2 = dot(d, d);
        if (dist2 < 0.0001) return p;
        return c + (r * r / dist2) * d;
    }

    vec3 foldToDomain(vec3 p) {
        for (int iter = 0; iter < 24; iter++) {
            bool folded = false;
            for (int i = 0; i < ${MAX_FACES}; i++) {
                if (i >= u_faceCount) break;
                if (sdWall(p, u_faces[i]) > 0.001) {
                    p = reflectThroughWall(p, u_faces[i]);
                    folded = true;
                }
            }
            if (!folded) break;
        }
        return p;
    }

    vec2 map(vec3 p) {
        // Ideal boundary: unit sphere (ball) or the floor y=0 (UHS, domain y>0).
        float d = u_uhs ? -p.y : length(p) - 1.0;
        int bestId = -1;
        for (int i = 0; i < ${MAX_FACES}; i++) {
            if (i >= u_faceCount) break;
            float df = sdWall(p, u_faces[i]);
            if (df > d) {
                d = df;
                bestId = i;
            }
        }
        return vec2(d, float(bestId));
    }

    // Away from an edge the active constraint has an analytic gradient.
    vec3 wallNormal(vec3 p, int faceIdx) {
        if (faceIdx < 0) return u_uhs ? vec3(0.0, -1.0, 0.0) : normalize(p);
        vec4 W = u_faces[faceIdx];
        if (u_uhs) {
            float d = W.z - W.w;
            if (abs(d) < 1e-4) return normalize(vec3(W.x, 0.0, W.y));
            vec3 c = vec3(-W.x / d, 0.0, -W.y / d);
            return sign(d) * normalize(p - c);
        }
        return normalize(W.xyz - W.w*p);
    }

    // Tie-Dye shades with the gradient of the UNFOLDED distance, as poincare2
    // did: the swirls in the light come from the domain's own walls.
    vec3 mapNormal(vec3 p) {
        vec2 e = vec2(0.001, 0.0);
        return normalize(vec3(
            map(p + e.xyy).x - map(p - e.xyy).x,
            map(p + e.yxy).x - map(p - e.yxy).x,
            map(p + e.yyx).x - map(p - e.yyx).x
        ));
    }

    vec3 faceColor(int idx) {
        vec3 c = idx >= 0 ? u_faceColor[idx].rgb : vec3(0.6);
        // Light mode washes the hues toward pastel so they sit on paper.
        return mix(c, mix(c, vec3(1.0), 0.62), u_lightMode);
    }

    // Through the domain from t with the walls alone (the sphere at infinity
    // is no surface) to the wall the ray leaves by before tFar. A hit on
    // wall skip right at the start is the wall the ray came in by.
    bool marchThrough(vec3 ro, vec3 rd, inout float t, float tFar, int skip, out int id) {
        float t0 = t;
        id = -1;
        for (int i = 0; i < MAX_STEPS; i++) {
            vec3 q = ro + rd * t;
            float d = -1e9;
            int kb = -1;
            for (int k = 0; k < ${MAX_FACES}; k++) {
                if (k >= u_faceCount) break;
                float df = sdWall(q, u_faces[k]);
                if (df > d) { d = df; kb = k; }
            }
            if (abs(d) < EPSILON && !(kb == skip && t - t0 < 0.02)) { id = kb; return true; }
            t += max(abs(d), EPSILON * 0.5);
            if (t > tFar) return false;
        }
        return false;
    }

    // Distance along wall faceIdx from p to the nearest edge, counting the
    // wall's circle at infinity (where it meets a free face, or touches
    // another wall) as an edge too.
    float edgeGapAt(vec3 p, int faceIdx) {
        float d2 = u_uhs ? -p.y : length(p) - 1.0;
        for (int i = 0; i < ${MAX_FACES}; i++) {
            if (i >= u_faceCount) break;
            if (i == faceIdx) continue;
            d2 = max(d2, sdWall(p, u_faces[i]));
        }
        return abs(sdWall(p, u_faces[faceIdx]) - d2);
    }

    ${focusInk}
    // Light the curved surface in camera space as well as world space.
    // The soft fill keeps the shape visible on the unlit side of a wall.
    vec3 shade(vec3 p, vec3 n, vec3 rd, vec3 base, int id, float gapPx, bool behind) {
        vec3 key = normalize(vec3(0.65, 1.0, 0.8));
        float facing = clamp(dot(n, -rd), 0.0, 1.0);
        float rim = pow(1.0-facing, 3.0);
        float diffuse = smoothstep(-0.55, 1.0, dot(n, key));
        float light = mix(0.28, 0.84, diffuse) + 0.14*facing;
        float gloss = pow(max(0.0, dot(n, normalize(key-rd))), 26.0);
        vec3 col = base * mix(light, 0.60+0.40*light, u_lightMode);
        col += (0.23*rim + 0.13*gloss) * mix(1.0, 0.42, u_lightMode);
        float edge = 1.0-smoothstep(0.12, 1.35, gapPx);
        col += edge * mix(0.32, -0.25, u_lightMode) * u_edgeLines;
        if (behind) col = mix(col, u_bgColor, 0.18);
        float fog = u_uhs ? 0.64*(1.0-smoothstep(0.0,0.18,p.y)) : 0.54*smoothstep(0.8,1.0,length(p));
        col = mix(col, u_bgColor, fog * (1.0-0.6*edge*u_edgeLines));
        if (!u_focus || id < 0) return col;
        float mark = u_faceColor[id].w;
        if (mark < 0.5) return mix(col, u_bgColor, 0.20);
        vec3 tint = focusInk(mark);
        vec3 body = tint*(0.48+0.49*light) + 0.18*rim + 0.18*gloss;
        body = mix(body, mix(tint,vec3(1.0),0.48)*(.80+.20*light), u_lightMode);
        // A narrow contour over a softer inner band follows every cusp.
        vec3 ink = mix(mix(tint,vec3(1.0),0.64),tint*0.54,u_lightMode);
        float line = 1.0-smoothstep(0.75,2.25,gapPx);
        float band = 0.28*(1.0-smoothstep(0.0,9.0,gapPx));
        return mix(mix(col,body,0.87),ink,max(line,band));
    }

    // A wall seen from inside the domain, premultiplied, with its edges
    // sized from the pixel footprint (no derivatives off the main path).
    vec4 shadeInside(vec3 ro, vec3 rd, float t, int id, float pixAngle) {
        vec3 p = ro + rd * t;
        vec3 n = -wallNormal(p, id);
        float fp = t * pixAngle / max(0.2, abs(dot(n, rd)));
        float gapPx = edgeGapAt(p, id) / max(fp, 1e-6);
        return vec4(shade(p, n, rd, faceColor(id), id, gapPx, true), 1.0) * u_opacity;
    }

    float depthAt(vec3 p) {
        vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        return (clipPos.z / clipPos.w + 1.0) * 0.5;
    }

    void main() {
        vec3 rd = normalize(vWorldPosition - u_cameraPos);
        vec3 ro = u_cameraPos;
        // The angle one pixel spans, for footprints (taken while every pixel
        // of the quad is still running).
        float pixAngle = max(length(dFdx(rd)), length(dFdy(rd)));

        float t = 0.0;
        bool clip = u_uhs && u_ceiling > 0.0;
        bool inner = false;
        if (clip && ro.y > u_ceiling) {
            // Start on the cut: rays that enter the domain through it march
            // on inside and show the far walls and the floor.
            if (rd.y >= -1e-4) discard;
            t = (u_ceiling - ro.y) / rd.y + 1e-4;
            if (map(ro + rd * t).x < 0.0) inner = true;
        }

        vec2 res;
        bool hit = false;
        bool cap = false;
        for (int i = 0; i < MAX_STEPS; i++) {
            vec3 q = ro + rd * t;
            res = map(u_tieDye ? foldToDomain(q) : q);
            float d = res.x;
            if (clip && !inner) {
                float dc = q.y - u_ceiling;
                if (dc > d) { d = dc; res.y = -2.0; }
            }
            if (abs(d) < EPSILON) {
                hit = true;
                cap = res.y < -1.5;
                break;
            }
            // Folding is not an isometry of the Euclidean picture, so the
            // folded distance only bounds the step loosely: halve it.
            t += max(abs(d), EPSILON * 0.5) * (u_tieDye ? 0.5 : 1.0);
            if (t > MAX_DIST) break;
        }

        if (!hit) discard;

        // Ball, no Tie-Dye: the circles where walls meet the sphere at
        // infinity are silhouettes, smoothed by hand. A pixel there is part
        // wall, part view through the free face beside it.
        bool ideal = !u_uhs && !u_tieDye && !cap && !inner;
        float bq = dot(ro, rd);
        float tFar = -bq + sqrt(max(0.0, bq * bq - dot(ro, ro) + 1.0));

        // A free face (infinite volume) lies on the sphere at infinity and has
        // no surface: a ray entering the domain there carries on inside it to
        // the wall it leaves through, so walls are seen from behind too.
        if (ideal && res.y < -0.5 && dot(ro + rd * t, rd) < 0.0) {
            vec3 p0 = ro + rd * t;
            float t0 = t;
            vec4 back = vec4(0.0);
            float depth = 0.999;
            int id;
            if (marchThrough(ro, rd, t, tFar, -1, id)) {
                back = shadeInside(ro, rd, t, id, pixAngle);
                depth = depthAt(ro + rd * t);
            }
            // The nearest wall's circle at infinity may cross this pixel.
            float g = 1e9;
            int kn = -1;
            for (int k = 0; k < ${MAX_FACES}; k++) {
                if (k >= u_faceCount) break;
                float dk = -sdWall(p0, u_faces[k]);
                if (dk < g) { g = dk; kn = k; }
            }
            float fp0 = t0 * pixAngle / max(0.2, abs(dot(normalize(p0), rd)));
            float cover = kn >= 0 ? clamp(0.5 - g / fp0, 0.0, 1.0) : 0.0;
            vec4 col = back;
            if (cover > 0.0) {
                vec3 n0 = wallNormal(p0, kn);
                vec4 wall = vec4(shade(p0, n0, rd, faceColor(kn), kn, 0.0, false), 1.0) * u_opacity;
                col = mix(back, wall, cover);
                depth = min(depth, depthAt(p0));
            }
            if (col.a < 0.002) discard;      // out through another free face
            gl_FragDepth = depth;
            gl_FragColor = vec4(col.rgb / col.a, col.a);
            return;
        }

        vec3 p = ro + rd * t;
        int faceIdx = int(res.y);
        vec3 n = cap ? vec3(0.0, 1.0, 0.0) : u_tieDye ? mapNormal(p) : wallNormal(p, faceIdx);
        if (inner) n = -n;                       // seen from inside the domain

        vec3 baseCol = faceIdx >= 0 ? faceColor(faceIdx) : mix(vec3(0.05), u_bgColor * 0.92, u_lightMode);
        if (cap) baseCol = mix(vec3(0.55, 0.62, 0.8), vec3(0.8, 0.84, 0.95), u_lightMode);

        float edgeGap = faceIdx >= 0 ? edgeGapAt(p, faceIdx) : 1.0;
        // Pixel-scaled antialiasing keeps the edges legible while zooming.
        float fp = max(t * pixAngle, 1e-6);
        float edgeWidth = clamp(fwidth(edgeGap), 0.55*fp, 3.0*fp);
        float gapPx = faceIdx >= 0 ? edgeGap / edgeWidth : 1e5;
        vec3 col = shade(p, n, rd, baseCol, faceIdx, gapPx, false);
        float alpha = cap ? u_opacity * 0.35 : u_opacity;
        gl_FragDepth = depthAt(p);

        // A wall within half a pixel of its circle at infinity: blend in the
        // view past it, into the domain through the free face beside it.
        if (ideal && faceIdx >= 0) {
            float fp = t * pixAngle / max(0.2, abs(dot(n, rd)));
            float cover = clamp(0.5 + (1.0 - length(p)) / fp, 0.0, 1.0);
            if (cover < 1.0) {
                vec4 back = vec4(0.0);
                float tb = t + 2.0 * EPSILON;
                int id;
                if (marchThrough(ro, rd, tb, tFar, faceIdx, id)) back = shadeInside(ro, rd, tb, id, pixAngle);
                vec4 mixed = mix(back, vec4(col, 1.0) * alpha, cover);
                if (mixed.a < 0.002) discard;
                gl_FragColor = vec4(mixed.rgb / mixed.a, mixed.a);
                return;
            }
        }

        gl_FragColor = vec4(col, alpha);
    }
`;
