/**
 * Glass Marble rendering: encases hyperbolic space (the Poincaré ball) in a
 * crystal-clear, perfectly smooth refractive glass marble with the fundamental
 * polyhedron cast in smooth colored glass suspended inside.
 *
 * Optics in real time:
 *   1. Analytic ray–sphere entry into the clear soda-lime glass marble
 *      (R = 1.02, IOR = 1.52) with Schlick Fresnel studio reflection and
 *      subpixel-antialiased silhouette.
 *   2. Refracted raymarch through the clear outer glass to the colored-glass
 *      Dirichlet polyhedron (IOR = 1.58) and through its interior, accumulating
 *      Beer–Lambert colored-glass absorption, luminous jewel translucency,
 *      facet reflections, and internal refraction.
 *   3. Analytic exit at the far wall of the marble with internal Fresnel /
 *      total internal reflection, subtle soda-lime aqua rim absorption, and
 *      backlit studio caustic bounce.
 *
 * Walls arrive as normalized Minkowski covectors, as in shaders.js.
 */
import { MAX_FACES, focusInk, ballDistance } from './shaders.js';

export const marbleDefaults = {
    marbleRadius: 1.02,
    marbleIor: 1.52,
    glassIor: 1.58,
};

export const marbleFragmentShader = `
    precision highp float;
    varying vec3 vWorldPosition;
    varying vec4 vClipPos;
    uniform vec3 u_cameraPos;
    uniform vec4 u_faces[${MAX_FACES}];
    uniform vec4 u_faceColor[${MAX_FACES}];
    uniform int u_faceCount;
    uniform float u_time;
    uniform float u_opacity;
    uniform float u_edgeLines;
    uniform float u_lightMode;
    uniform vec3 u_bgColor;
    uniform mat4 projectionMatrix;
    uniform mat4 modelViewMatrix;

    const float MARBLE_R = 1.02;
    const float DOMAIN_R = 0.992;
    const float IOR_MARBLE = 1.52;
    const float IOR_GLASS = 1.58;
    const int MAX_STEPS = 128;
    const int MAX_IN_STEPS = 112;
    const float EPSILON = 0.001;
    const float PLANE_EPS = 1e-6;

    float sdWall(vec3 p, vec4 W) {
        ${ballDistance}
    }

    vec2 mapDomain(vec3 p) {
        float d = length(p) - DOMAIN_R;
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

    vec3 wallNormal(vec3 p, int faceIdx) {
        if (faceIdx < 0) return normalize(p);
        vec4 W = u_faces[faceIdx];
        return normalize(W.xyz - W.w*p);
    }

    float edgeGapAt(vec3 p, int faceIdx) {
        float d2 = length(p) - DOMAIN_R;
        for (int i = 0; i < ${MAX_FACES}; i++) {
            if (i >= u_faceCount) break;
            if (i == faceIdx) continue;
            d2 = max(d2, sdWall(p, u_faces[i]));
        }
        return abs(sdWall(p, u_faces[faceIdx]) - d2);
    }

    // Rich, jewel-toned colored glass hue for face idx (free faces stay clear pale aqua).
    vec3 glassFaceColor(int idx) {
        if (idx < 0) return vec3(0.84, 0.94, 0.97);
        vec3 c = clamp(u_faceColor[idx].rgb, vec3(0.015), vec3(1.0));
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        return clamp(mix(vec3(lum), c, 1.38), vec3(0.015), vec3(1.0));
    }

    float fresnelSchlick(float cosTheta, float n1, float n2) {
        float r0 = (n1 - n2) / (n1 + n2);
        r0 *= r0;
        float x = clamp(1.0 - cosTheta, 0.0, 1.0);
        float x2 = x * x;
        return r0 + (1.0 - r0) * (x2 * x2 * x);
    }

    // High-contrast studio environment: crystal-clear core with crisp curved window highlights,
    // cool horizon refraction bands, and a bright backlit caustic table glow underneath.
    vec3 sampleMarbleEnv(vec3 dir, bool forReflection) {
        vec3 d = normalize(dir);
        vec3 keyDir = normalize(vec3(-0.52, 0.74, 0.42));
        vec3 rimDir = normalize(vec3(0.72, 0.28, -0.64));
        vec3 botDir = normalize(vec3(0.18, -0.92, 0.35));

        vec3 darkSky = vec3(0.045, 0.065, 0.11);
        vec3 darkHorizon = vec3(0.14, 0.20, 0.30);
        vec3 darkFloor = vec3(0.06, 0.085, 0.14);

        vec3 lightSky = vec3(0.95, 0.97, 1.00);
        vec3 lightHorizon = vec3(0.60, 0.72, 0.84);
        vec3 lightFloor = vec3(0.88, 0.93, 0.98);

        vec3 skyCol = mix(darkSky, lightSky, u_lightMode);
        vec3 horCol = mix(darkHorizon, lightHorizon, u_lightMode);
        vec3 flrCol = mix(darkFloor, lightFloor, u_lightMode);

        float band = exp(-pow(d.y * 4.5, 2.0));
        vec3 env = d.y >= 0.0
            ? mix(horCol, skyCol, smoothstep(0.0, 0.55, d.y))
            : mix(horCol, flrCol, smoothstep(0.0, 0.55, -d.y));
        float darkBand = exp(-pow((d.y + 0.14) * 7.5, 2.0));
        env = mix(env, vec3(0.32, 0.44, 0.56), darkBand * 0.48 * u_lightMode);
        env += horCol * band * mix(0.28, 0.06, u_lightMode);

        // Overhead-left studio window / softbox highlight
        float kDot = max(0.0, dot(d, keyDir));
        float softbox = smoothstep(0.84, 0.96, kDot);
        float crisp = pow(kDot, 110.0);
        float glint = pow(kDot, 480.0);
        float keyGain = forReflection ? 1.0 : 0.65;
        env += vec3(1.00, 0.99, 0.97) * keyGain * (softbox * mix(1.35, 0.85, u_lightMode) + crisp * 1.6 + glint * 3.2);

        // Secondary cool rim catchlight
        float rDot = max(0.0, dot(d, rimDir));
        env += vec3(0.70, 0.88, 1.00) * keyGain * (smoothstep(0.88, 0.985, rDot) * 0.8 + pow(rDot, 72.0) * 0.9);

        // Bright luminous caustic bounce from the surface underneath the marble
        float bDot = max(0.0, dot(d, botDir));
        env += vec3(0.82, 0.95, 1.00) * pow(bDot, 4.5) * mix(0.55, 0.48, u_lightMode);

        return env;
    }

    // Exact exit distance from an interior point p (|p| <= MARBLE_R) along unit ray d.
    float sphereExit(vec3 p, vec3 d) {
        float b = dot(p, d);
        float c = dot(p, p) - MARBLE_R * MARBLE_R;
        return max(0.0, -b + sqrt(max(0.0, b * b - c)));
    }

    // March from inside the clear marble to the outer surface of the colored-glass polyhedron.
    bool marchToDomain(vec3 ro, vec3 rd, float tMax, out float tHit, out int faceId) {
        float t = 0.002;
        faceId = -1;
        for (int i = 0; i < MAX_STEPS; i++) {
            vec3 q = ro + rd * t;
            vec2 res = mapDomain(q);
            if (res.x < EPSILON) {
                tHit = t;
                faceId = int(res.y);
                return true;
            }
            t += max(res.x, EPSILON * 0.5);
            if (t >= tMax) return false;
        }
        return false;
    }

    // March through the interior of the colored-glass polyhedron to its exit face.
    bool marchExitDomain(vec3 ro, vec3 rd, float tMax, out float tHit, out int faceId) {
        float t = 0.003;
        faceId = -1;
        for (int i = 0; i < MAX_IN_STEPS; i++) {
            vec3 q = ro + rd * t;
            vec2 res = mapDomain(q);
            if (res.x > -EPSILON) {
                tHit = t;
                faceId = int(res.y);
                return true;
            }
            t += max(-res.x * 0.9, EPSILON * 0.5);
            if (t >= tMax) return false;
        }
        tHit = tMax;
        return false;
    }

    // Evaluate exit through the back wall of the clear marble sphere.
    vec3 traceMarbleExit(vec3 pStart, vec3 rd, float clearDist) {
        float tOut = sphereExit(pStart, rd);
        vec3 pExit = pStart + rd * tOut;
        vec3 nExit = normalize(pExit);
        float totalClear = clearDist + tOut;
        // Subtle uniform soda-lime clear-glass aqua absorption along thick chords.
        vec3 clearTint = exp(-vec3(0.095, 0.032, 0.022) * totalClear);

        float cosExit = clamp(dot(-nExit, -rd), 0.0, 1.0);
        vec3 rdOut = refract(rd, -nExit, IOR_MARBLE);
        vec3 reflDir = reflect(rd, -nExit);
        vec3 internalRefl = sampleMarbleEnv(reflDir, true);

        vec3 col;
        if (dot(rdOut, rdOut) < 0.001) {
            col = internalRefl * 0.95;
        } else {
            float F_exit = fresnelSchlick(cosExit, IOR_MARBLE, 1.0);
            vec3 transmitted = sampleMarbleEnv(rdOut, false);
            float caustic = smoothstep(0.05, -0.92, pExit.y) * pow(max(0.0, -rdOut.y), 1.5);
            transmitted += vec3(0.68, 0.88, 0.98) * caustic * mix(0.42, 0.38, u_lightMode);
            col = mix(transmitted, internalRefl, F_exit);
        }
        return col * clearTint;
    }

    vec3 tonemapMarble(vec3 x) {
        vec3 a = x * (x * 2.51 + 0.03);
        vec3 b = x * (x * 2.43 + 0.59) + 0.14;
        return clamp(a / b, 0.0, 1.0);
    }

    ${focusInk}
    void main() {
        vec3 rd = normalize(vWorldPosition - u_cameraPos);
        vec3 ro = u_cameraPos;
        float pixAngle = max(length(dFdx(rd)), length(dFdy(rd)));

        // ---- 1. Analytic ray-sphere intersection with the outer glass marble ----
        float b = dot(ro, rd);
        float ro2 = dot(ro, ro);
        float h = sqrt(max(0.0, ro2 - b * b));
        float aaWidth = max(0.0005, max(0.2, -b) * pixAngle);

        bool camInside = ro2 < MARBLE_R * MARBLE_R;
        if (!camInside && (b > 0.0 || h > MARBLE_R + 0.65 * aaWidth)) discard;

        float coverage = camInside ? 1.0 : clamp(0.5 + (MARBLE_R - h) / (1.3 * aaWidth), 0.0, 1.0);
        if (coverage < 0.002) discard;

        float disc = max(0.0, b * b - (ro2 - MARBLE_R * MARBLE_R));
        float tEnter = camInside ? 0.0 : max(0.0, -b - sqrt(disc));
        vec3 pEnter = ro + rd * tEnter;
        vec3 nEnter = camInside ? -rd : normalize(pEnter);

        float cosEnter = clamp(dot(nEnter, -rd), 0.0, 1.0);
        float F_enter = camInside ? 0.0 : fresnelSchlick(cosEnter, 1.0, IOR_MARBLE);
        vec3 envRefl = camInside ? vec3(0.0) : sampleMarbleEnv(reflect(rd, nEnter), true);

        // Refract into the clear glass marble.
        vec3 rdIn = camInside ? rd : refract(rd, nEnter, 1.0 / IOR_MARBLE);
        if (dot(rdIn, rdIn) < 0.001) rdIn = rd;
        rdIn = normalize(rdIn);

        float tMarbleExit = sphereExit(pEnter, rdIn);

        // ---- 2. March inside the clear marble to the colored-glass polyhedron ----
        float tPoly = 0.0;
        int fFront = -1;
        bool hitPoly = marchToDomain(pEnter, rdIn, tMarbleExit, tPoly, fFront);

        vec3 interiorCol;
        vec3 keyDir = normalize(vec3(-0.52, 0.74, 0.42));

        if (hitPoly) {
            vec3 pFront = pEnter + rdIn * tPoly;
            vec3 nFront = wallNormal(pFront, fFront);
            if (dot(nFront, rdIn) > 0.0) nFront = -nFront;

            vec3 cFront = glassFaceColor(fFront);
            if (fFront >= 0 && u_faceColor[fFront].w > 0.5)
                cFront = focusInk(u_faceColor[fFront].w);
            float cosFront = clamp(dot(nFront, -rdIn), 0.0, 1.0);
            float F_front = fresnelSchlick(cosFront, IOR_MARBLE, IOR_GLASS);

            // Subtle refractive edge highlight along the curved polyhedron ridges.
            float edge = 0.0;
            if (fFront >= 0) {
                float gap = edgeGapAt(pFront, fFront);
                float ew = max(0.003, 1.5 * tPoly * pixAngle);
                edge = 1.0 - smoothstep(0.0, ew * mix(1.3, 2.2, u_edgeLines), gap);
            }

            // Refract into the colored-glass polyhedron.
            vec3 rdPoly = refract(rdIn, nFront, IOR_MARBLE / IOR_GLASS);
            if (dot(rdPoly, rdPoly) < 0.001) rdPoly = rdIn;
            rdPoly = normalize(rdPoly);

            float tMaxIn = sphereExit(pFront, rdPoly);
            float tThick = 0.0;
            int fBack = fFront;
            bool hitBack = marchExitDomain(pFront, rdPoly, tMaxIn, tThick, fBack);
            tThick = max(tThick, 0.015);
            vec3 pBack = pFront + rdPoly * tThick;
            vec3 nBack = wallNormal(pBack, fBack);
            if (dot(nBack, rdPoly) < 0.0) nBack = -nBack;
            vec3 cBack = glassFaceColor(fBack);

            // Refract back out of the colored glass into the clear outer marble.
            vec3 rdAfter = refract(rdPoly, -nBack, IOR_GLASS / IOR_MARBLE);
            if (dot(rdAfter, rdAfter) < 0.001) rdAfter = rdPoly;
            rdAfter = normalize(rdAfter);

            // Trace the rest of the clear glass behind the polyhedron out the far marble wall.
            vec3 behindPoly = traceMarbleExit(pBack, rdAfter, tPoly);

            // Rich Beer-Lambert colored-glass transmission.
            vec3 blendCol = mix(cFront, cBack, 0.32);
            vec3 sigma = -log(clamp(blendCol, vec3(0.02), vec3(0.99))) * 2.4;
            vec3 beer = exp(-sigma * clamp(tThick, 0.10, 1.85));
            vec3 faceTint = pow(cFront, vec3(0.65));
            vec3 transmittedGlass = behindPoly * mix(faceTint, beer * faceTint, 0.78);

            // Smooth jewel-glass body luminance so faces read clearly in dark and light themes.
            float diffFront = 0.28 + 0.72 * max(0.0, dot(nFront, keyDir));
            float diffBack = 0.22 + 0.78 * max(0.0, dot(-nBack, keyDir));
            float bodyDensity = 1.0 - exp(-tThick * 2.5);
            vec3 bodyGlow = mix(cFront, cBack, 0.24) * (diffFront * 0.68 + diffBack * 0.22 + 0.10)
                * bodyDensity * mix(0.95, 0.62, u_lightMode);

            // Crisp internal facet reflections and specular glints.
            vec3 reflFront = sampleMarbleEnv(reflect(rdIn, nFront), true);
            float specFront = pow(max(0.0, dot(reflect(rdIn, nFront), keyDir)), 48.0);
            float specBack = pow(max(0.0, dot(reflect(rdPoly, -nBack), keyDir)), 28.0);

            interiorCol = transmittedGlass + bodyGlow;
            interiorCol = mix(interiorCol, reflFront * mix(vec3(1.0), cFront, 0.45), clamp(F_front * 2.2, 0.0, 0.42));
            interiorCol += mix(vec3(1.0), cFront, 0.40) * (specFront * 0.55 + specBack * 0.20 * beer);
            interiorCol += mix(cFront, vec3(1.0), 0.65) * edge * mix(0.20, 0.56, u_edgeLines);

            // Uniform clear-glass soda-lime absorption before hitting the polyhedron.
            interiorCol *= exp(-vec3(0.095, 0.032, 0.022) * tPoly);
        } else {
            // Pure clear-glass chord through the outer marble.
            interiorCol = traceMarbleExit(pEnter, rdIn, 0.0);
        }

        // ---- 3. Combine outer marble Fresnel reflection + refracted glass interior ----
        float rimGlow = pow(1.0 - cosEnter, 3.6);
        vec3 sodaRim = mix(vec3(0.55, 0.84, 0.86), vec3(0.42, 0.66, 0.70), u_lightMode) * rimGlow * mix(0.32, 0.22, u_lightMode);
        float edgeContrast = smoothstep(0.45, 0.06, cosEnter) * smoothstep(0.0, 0.14, cosEnter);
        interiorCol *= mix(1.0, 0.68, edgeContrast * u_lightMode);

        // Crisp overhead glass highlight on the outer marble skin.
        float outerSpec = pow(max(0.0, dot(reflect(rd, nEnter), keyDir)), 180.0);
        vec3 col = mix(interiorCol, envRefl, clamp(F_enter * 1.12, 0.0, 0.90)) + sodaRim + vec3(1.0, 0.99, 0.98) * outerSpec * 1.05;

        col = mix(tonemapMarble(col * 1.15), clamp(col, 0.0, 1.0), 0.35 * u_lightMode);

        // Depth write from the outer marble entry (or first interior hit if camera is inside).
        vec3 depthPt = camInside ? (pEnter + rdIn * (hitPoly ? tPoly : tMarbleExit)) : pEnter;
        vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(depthPt, 1.0);
        gl_FragDepth = (clipPos.z / clipPos.w + 1.0) * 0.5;

        gl_FragColor = vec4(col, u_opacity * coverage);
    }
`;
