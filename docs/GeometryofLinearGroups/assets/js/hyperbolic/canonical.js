/**
 * Canonical Dirichlet domain pipeline.
 *
 * Given generators of a subgroup G < PSL(2,C) (orientation-reversing elements
 * allowed) and a view isometry V, we compute:
 *
 *  1. The orbit of the basepoint under G out to a word-length / beam budget.
 *     A child's distance d(p, g·s·p) = d(g⁻¹·p, s·p) is known from two stored
 *     points before the product is formed, so only the children that can make
 *     the beam are multiplied out and keyed.
 *  2. The basepoint stabilizer H = G ∩ Stab(p), closed up into a finite group.
 *  3. If H is nontrivial, a generically perturbed basepoint q = p + ε·v.
 *     ALL walls are then built as bisectors Bis(q, g·q) at q:
 *       - for h ∈ H the wall Bis(q, hq) passes EXACTLY through p (h fixes p),
 *         so these are the walls of a fundamental cone for H at p;
 *       - for other g the wall is the Dirichlet bisector at p up to O(ε).
 *     This makes the domain an EXACT convex fundamental polyhedron (it is the
 *     Dirichlet domain at q), so every face pairs facewise via g^{-1} — no
 *     piecewise corrections — while converging to "Dirichlet domain at p
 *     ∩ fundamental cone for H" as ε → 0.
 *  4. The wall closure. Walls are accepted incrementally by an EXACT face test:
 *     in the Klein model the domain is a Euclidean polyhedron, and a candidate
 *     bisector contributes a face iff its half-space is violated at a vertex of
 *     the current domain or on the part of the sphere at infinity the domain
 *     still reaches. (A test that samples points on the candidate wall can miss
 *     a small face; a wall it rejects is never reconsidered, which once left
 *     the FLMS manifold's domain two faces short.) The candidates are the
 *     walls themselves: H, the generators and the nearest orbit elements seed
 *     the domain, then every product of two walls (or of a wall and a
 *     generator) is tested, round after round, until no product cuts. Then the
 *     generators are reduced into the domain: a generator outside the group of
 *     the face pairings leaves a remainder whose orbit point lies in the
 *     domain, so its wall cuts. Then a joint pruning pass.
 *  5. Face-pairing assignment: wall of g pairs to the wall of g^{-1} via g^{-1},
 *     with words in the user's generators — plus completion passes that add
 *     walls revealed by transporting vertices through the pairings. For a
 *     compact domain, a Dirichlet check over every element that could reach it
 *     follows, unless the caller defers it (`dirichletCheck: false`) to run
 *     `completeDirichlet` only when the Poincaré certificate fails: a verified
 *     certificate already proves the domain is the Dirichlet domain.
 */
// Relative (not the bare 'three' specifier) so the engine also loads in a Web
// Worker, where import maps do not apply. Same URL as the pages' import maps.
import * as THREE from '../../../Geometric/Tools/Kleinian/vendor/three/three.module.js';
import {
    Complex, Matrix2x2, pslKey, distFromIdentityPSL,
    imageOfOriginUHS, uhsToBall, ballToUHS, applyMatrixToBall, applyMatrixToUHS,
    hypDistProxy, hypDist, bisectorCov, covToGeom, wallSD,
    projectToWall, reduceWord, invertWord, lorentzMatrix, lorentzApply
} from './math.js';
import { buildPolyhedron, kleinToBall, ballToKlein } from './polyhedron.js';

// A resource bound, never a classification of finite groups. Cyclic and
// dihedral point stabilizers have no uniform order bound.
const STABILIZER_CAP = 256;
function fixesBasepoint(oracle, word, pt) {
    const d2 = pt.lengthSq();
    if (!(d2 < 1e-7)) return false; // generous candidate filter only
    return oracle?.fixes(word) ?? (d2 < 1e-16);
}
const CUT_TOL = 1e-10;            // Klein residual that counts as cutting the domain
const ON_DOMAIN_TOL = 1e-8;       // Klein residual still counted as "in the domain"

// Deterministic generic direction for the cone-defining perturbation.
const GENERIC_DIR = new THREE.Vector3(0.5320397, 0.3141593, 0.7853982).normalize();
const PERTURB_EPS = 0.12;
const ORIGIN = new THREE.Vector3(0, 0, 0);

// ---------------- Phase 1: orbit search ----------------

/**
 * Beam search over the group, collecting orbit elements sorted by distance.
 * Returns { orbit: [{matrix, word, orbitPt, dist}], stabilizers: [{matrix, word}],
 *           words: Map(pslKey → shortest word found) }.
 */
function searchOrbit(generators, { maxDepth, beamWidth, maxOrbit, oracle }) {
    // Everything here is in the BASEPOINT FRAME: the beam starts at the
    // identity, the basepoint is the ball origin (image of (0,0,1) ∈ UHS),
    // and all elements are pure words in the user's generators. The view
    // matrix only enters later, when geometry is built.
    const origin = new THREE.Vector3(0, 0, 0);
    const numGens = generators.length;
    const genPts = generators.map(g => uhsToBall(imageOfOriginUHS(g)));
    const words = new Map([[pslKey(Matrix2x2.identity()), []]]);
    const orbit = [];
    const stabilizers = [];

    // `back` is g⁻¹·p: the child g·s lies at d(p, g·s·p) = d(g⁻¹·p, s·p).
    let beam = [{ matrix: Matrix2x2.identity(), word: [], lastGenIdx: -1, back: origin }];

    for (let depth = 1; depth <= maxDepth; depth++) {
        // Rank every step by the distance of the child it would make, then
        // form children nearest first until the beam is full: a step that
        // carries the basepoint on past where g already took it is never
        // multiplied out. (The sort is stable, so ties keep beam order and
        // the first word found for an element is still a shortest one.)
        const steps = [];
        for (let e = 0; e < beam.length; e++) {
            const entry = beam[e];
            for (let i = 0; i < numGens; i++) {
                // Generators interleaved [g1, g1^-1, g2, g2^-1, ...]; skip backtracking
                if (entry.lastGenIdx >= 0 && i === (entry.lastGenIdx ^ 1)) continue;
                steps.push({ e, i, d: hypDistProxy(entry.back, genPts[i]) });
            }
        }
        steps.sort((a, b) => a.d - b.d);
        const candidates = [];
        for (const { e, i } of steps) {
            if (candidates.length >= beamWidth) break;
            const entry = beam[e];
            const next = entry.matrix.mul(generators[i]);
            const key = pslKey(next);
            if (words.has(key)) continue;
            const base = (i >> 1) + 1;
            const genIdx = (i & 1) === 0 ? base : -base;
            const word = [...entry.word, genIdx];
            words.set(key, word);          // BFS by depth: first word is shortest

            const orbitPt = uhsToBall(imageOfOriginUHS(next));
            const dist = hypDistProxy(origin, orbitPt);
            candidates.push({ matrix: next, word, lastGenIdx: i, orbitPt, dist });
        }
        if (candidates.length === 0) break;
        candidates.sort((a, b) => a.dist - b.dist);
        beam = candidates;

        for (const entry of beam) {
            entry.back = uhsToBall(imageOfOriginUHS(entry.matrix.inv()));
            if (fixesBasepoint(oracle, entry.word, entry.orbitPt)) {
                stabilizers.push({ matrix: entry.matrix, word: entry.word });
            } else if (orbit.length < maxOrbit) {
                orbit.push(entry);
            }
        }
    }

    orbit.sort((a, b) => a.dist - b.dist);
    return { orbit, stabilizers, words };
}

// ---------------- Phase 2: stabilizer closure ----------------

/**
 * Close the found stabilizer elements into a group (BFS over products).
 * Returns { elements: [{matrix, word}], capped: bool }.
 * elements[0] is the identity. A capped enumeration is only a lower bound.
 */
function closeStabilizer(stabGens, oracle) {
    const identity = { matrix: Matrix2x2.identity(), word: [] };
    if (!stabGens.length) return { elements: [identity], capped: false };
    const exact = oracle?.available ? oracle : null;
    const initial = exact?.element([]);
    const seen = new Map([[exact ? exact.key(initial) : pslKey(identity.matrix), identity]]);
    const products = new Map([[identity, initial]]);
    const queue = [identity];
    let capped = false;
    // The beam often supplies every member of H. Grow a generating set
    // incrementally, closing only the new column and the newly added rows.
    // This avoids doing |H|² exact products to check a two-generator group.
    const basis = [];
    for (const g of stabGens) {
        const seed = exact?.element(g.word);
        const id = exact ? exact.key(seed) : pslKey(g.matrix);
        const prior = seen.get(id);
        if (prior) {
            if (g.word.length < prior.word.length) prior.word = g.word.slice();
            continue;
        }
        basis.push({g,seed});
        const old = queue.length;
        for (let h = 0; h < queue.length && !capped; h++) {
            const cur = queue[h];
            for (let i = h < old ? basis.length - 1 : 0; i < basis.length; i++) {
                const step = basis[i];
                const next = cur.matrix.mul(step.g.matrix).normalized();
                const product = exact && products.get(cur).mul(step.seed);
                const key = exact ? exact.key(product) : pslKey(next);
                if (seen.has(key)) continue;
                if (seen.size >= STABILIZER_CAP) { capped = true; break; }
                const entry = { matrix: next, word: reduceWord([...cur.word, ...step.g.word]) };
                seen.set(key, entry);
                if (exact) products.set(entry, product);
                queue.push(entry);
            }
        }
        if (capped) break;
    }
    return { elements: [...seen.values()], capped };
}

// ---------------- exact domain geometry ----------------

/**
 * How far the half-space of covector W is violated on the closed domain
 * `poly`: the maximum of (n·k − c)/|n| over the closure of the domain in the
 * closed Klein ball. A linear function on a compact convex set peaks at an
 * extreme point — a vertex (finite or ideal), or a point of the sphere at
 * infinity the domain reaches: the pole of n if the domain reaches it, else a
 * point on one of the free arcs bounding that region. `null` poly = whole ball.
 */
export function maxViolation(poly, W) {
    const n = new THREE.Vector3(W.x, W.y, W.z), c = W.w, nl = n.length();
    if (!poly || poly.planes.length === 0) return (nl - c) / nl;
    let best = -Infinity;
    for (const v of poly.vertices) best = Math.max(best, n.dot(v.k) - c);
    if (poly.freeArcs.length) {
        // The pole of n on the sphere, if the domain's closure contains it.
        const pole = n.clone().multiplyScalar(1 / nl);
        if (poly.planes.every(P => P.n.dot(pole) - P.c <= ON_DOMAIN_TOL * P.n.length())) {
            best = Math.max(best, nl - c);
        }
        // Otherwise on a free arc: maximise n·(center + ρ(u cosθ + v sinθ)).
        for (const fa of poly.freeArcs) {
            const A = fa.rho * n.dot(fa.u), B = fa.rho * n.dot(fa.v);
            const base = n.dot(fa.center) - c;
            const peak = Math.atan2(B, A);
            for (const [a, b] of fa.arcs) {
                const cands = [a, b];
                for (const t of [peak, peak + 2 * Math.PI, peak - 2 * Math.PI]) {
                    if (t > a && t < b) cands.push(t);
                }
                for (const t of cands) best = Math.max(best, base + A * Math.cos(t) + B * Math.sin(t));
            }
        }
    }
    return best / nl;
}

/** Is the ball point p in the closed domain (Klein half-spaces, tolerance)? */
function outsideWall(p, walls) {
    const k = ballToKlein(p);
    let worst = ON_DOMAIN_TOL, idx = -1;
    for (let j = 0; j < walls.length; j++) {
        const W = walls[j].cov;
        const r = (W.x * k.x + W.y * k.y + W.z * k.z - W.w) / Math.hypot(W.x, W.y, W.z);
        if (r > worst) { worst = r; idx = j; }
    }
    return idx;          // -1: inside (within tolerance)
}

/**
 * Interior points of face i (ball model): the centroid of its boundary points
 * (vertices and free-arc points), and points halfway from it to each of them.
 */
function facePoints(poly, i, maxCount = 12) {
    const f = poly.faces[i];
    const bdry = f.vertices.map(v => poly.vertices[v].k);
    const fa = poly.freeArcs.find(x => x.wall === i);
    if (fa) {
        for (const [a, b] of fa.arcs) {
            for (const t of [a, 0.5 * (a + b), b]) {
                bdry.push(fa.center.clone().addScaledVector(fa.u, fa.rho * Math.cos(t))
                    .addScaledVector(fa.v, fa.rho * Math.sin(t)));
            }
        }
    }
    if (bdry.length === 0) return [];
    const g = bdry.reduce((acc, p) => acc.add(p), new THREE.Vector3()).multiplyScalar(1 / bdry.length);
    // Push g onto the wall's plane (it is already there up to rounding).
    const P = poly.planes[i], nn = P.n.lengthSq();
    g.addScaledVector(P.n, (P.c - P.n.dot(g)) / nn);
    const out = [kleinToBall(g)];
    for (const q of bdry) {
        if (out.length >= maxCount) break;
        const m = g.clone().lerp(q, 0.5);
        if (m.lengthSq() < 1 - 1e-9) out.push(kleinToBall(m));
    }
    return out;
}

// ---------------- Phase 3+4: wall assembly ----------------

function makeWall(cov, cand) {
    const tr = cand.matrix.a.add(cand.matrix.d);
    const tr2m4 = tr.mul(tr).sub(new Complex(4));
    return {
        cov, geom: covToGeom(cov),
        elem: cand.matrix, word: cand.word,
        kind: cand.kind,
        // Parabolic ⇔ tr² = 4 (det 1, non-identity, orientation-preserving —
        // the trace test does not classify anti elements)
        isParabolic: cand.kind === 'face' && !cand.matrix.anti && tr2m4.normSq() < 1e-12
    };
}

const covClose = (a, b) =>
    Math.abs(a.x - b.x) < 1e-7 && Math.abs(a.y - b.y) < 1e-7 &&
    Math.abs(a.z - b.z) < 1e-7 && Math.abs(a.w - b.w) < 1e-7;

/**
 * Remove walls that contribute no face — no edge and no free arc on the
 * sphere at infinity — rebuilding the polyhedron until stable. Returns it.
 */
function pruneWalls(walls, onStep) {
    let poly = buildPolyhedron(walls);
    for (let pass = 0; pass < 20; pass++) {
        const keep = walls.map((_, i) =>
            poly.faces[i].edges.length > 0 || poly.freeArcs.some(fa => fa.wall === i));
        if (keep.every(Boolean)) break;
        for (let i = walls.length - 1; i >= 0; i--) if (!keep[i]) walls.splice(i, 1);
        onStep?.('prune', walls);
        poly = buildPolyhedron(walls);
    }
    return poly;
}

// ---------------- Phase 4: the wall closure ----------------

const SEED_WALLS = 200;         // nearest orbit elements that seed the closure
const CLOSURE_ROUNDS = 60;

const letterOf = (i) => ((i & 1) === 0 ? (i >> 1) + 1 : -((i >> 1) + 1));

/**
 * The walls of the Dirichlet domain at q0, closed up under products: the walls
 * found so far are the search moves. Seeds go in nearest first; then each
 * round multiplies every pair of walls (and every wall by a generator), at
 * least one of them new, and accepts the products whose bisectors cut the
 * domain, by the exact face test. A product a·b can cut a compact domain of
 * radius R only if d(q, a·b·q) = d(a⁻¹·q, b·q) < 2R, which is known before the
 * product is formed. When no product cuts, the generators are reduced into
 * the domain; a nontrivial remainder is a generator outside the group of the
 * face pairings, and its orbit point lies in the domain, so its wall cuts.
 *
 * Elements are in the basepoint frame, walls displayed through viewMat (as in
 * computeCanonicalDomain). Returns { walls, poly, tried, stab }: `tried` is
 * every element tested (they extend the orbit), `stab` the ones found fixing p,
 * the unperturbed basepoint.
 */
function closeWalls(seeds, generators, ctx) {
    const { viewMat, q0, conePoint, maxFaces, wordCap, words } = ctx;
    const ptOf = (m) => applyMatrixToBall(viewMat.mul(m).normalized(), q0);
    const walls = [];
    // Optional observer for the construction player. A stabilizer discovered
    // during closure can restart the search with a different cone point.
    ctx.onStep?.('start', walls, conePoint);
    let phase = 'seed';
    let poly = buildPolyhedron(walls);
    const known = new Map();            // key → element tested (null: the identity)
    const wallOf = new Map();           // key → its wall, while it is one
    const tried = [], stab = [];

    // An element is settled once it is tested with a word within the cap. Met
    // again, it keeps the shorter word: every wall turns up as many different
    // products, and the walls carry their words to the exact certificate.
    const consider = (matrix, word) => {
        const m = matrix.normalized();
        const key = pslKey(m);
        const seen = known.get(key);
        if (seen !== undefined) {
            if (seen && word.length < 3 * seen.word.length) {
                const r = reduceWord(word);
                if (r.length < seen.word.length) {
                    seen.word = r;
                    words.set(key, r);
                    const w = wallOf.get(key);
                    if (w) w.word = r.slice();
                }
            }
            return null;
        }
        if (distFromIdentityPSL(m) < 1e-7) { known.set(key, null); return null; }
        const w0 = words.get(key);
        const wd = w0 && w0.length <= word.length ? w0 : reduceWord(word);
        if (!w0 || w0.length > wd.length) words.set(key, wd);
        if (wd.length > wordCap) return null;      // may come back with a shorter word
        const pt = ptOf(m);
        const el = { matrix: m, word: wd, key, pt, dist: hypDistProxy(conePoint, pt) };
        known.set(key, el);
        tried.push(el);
        el.fixes = fixesBasepoint(ctx.oracle, wd, uhsToBall(imageOfOriginUHS(m)));
        if (el.fixes) stab.push(el);
        return el;
    };
    const tryAdd = (el) => {
        if (walls.length >= maxFaces) return false;
        const cov = bisectorCov(conePoint, el.pt);
        if (!cov || walls.some(w => covClose(w.cov, cov))) return false;
        if (maxViolation(poly, cov) <= CUT_TOL) return false;
        const isStab = el.fixes;
        const wall = makeWall(cov, { matrix: el.matrix, word: el.word.slice(), kind: isStab ? 'cone' : 'face' });
        walls.push(wall);
        ctx.onStep?.(phase, walls, el.pt);
        wallOf.set(el.key, wall);
        poly = buildPolyhedron(walls);
        return true;
    };
    // Poincaré reduction of g·q into the domain: while g·q lies past the wall
    // of t (nearer t·q than q), replace g by t⁻¹·g; d(q, g·q) drops each step.
    const reduceIntoDomain = (matrix, word) => {
        let g = matrix.normalized(), w = word;
        const pts = walls.map(t => ptOf(t.elem));
        for (let it = 0; it < 400; it++) {
            const x = ptOf(g);
            let best = -1, bd = hypDistProxy(conePoint, x) * (1 - 1e-9);
            for (let j = 0; j < walls.length; j++) {
                const d = hypDistProxy(pts[j], x);
                if (d < bd) { bd = d; best = j; }
            }
            if (best < 0) break;
            g = walls[best].elem.inv().mul(g).normalized();
            w = reduceWord([...invertWord(walls[best].word), ...w]);
        }
        return { g, word: w };
    };

    const start = [], inStart = new Set();
    for (const s of seeds) {
        const el = consider(s.matrix, s.word) || known.get(pslKey(s.matrix.normalized()));
        if (el && !inStart.has(el.key)) { inStart.add(el.key); start.push(el); }
    }
    start.sort((a, b) => a.dist - b.dist);
    for (const el of start) tryAdd(el);
    poly = pruneWalls(walls, ctx.onStep);

    const letters = generators.map((m, i) => ({ m, word: [letterOf(i)], key: pslKey(m.normalized()), pt: ptOf(m) }));
    phase = 'closure';
    let fresh = new Set(walls.map(w => pslKey(w.elem)));
    for (let round = 0; round < CLOSURE_ROUNDS && walls.length < maxFaces; round++) {
        let reach = Infinity;
        if (poly.finiteVolume && poly.vertices.length && poly.vertices.every(v => !v.ideal)) {
            reach = 0;
            for (const v of poly.vertices) reach = Math.max(reach, hypDist(kleinToBall(v.k), conePoint));
            reach = 2 * reach + 1e-6;
        }
        const moves = [...walls.map(w => ({ m: w.elem, word: w.word, key: pslKey(w.elem), pt: ptOf(w.elem) })), ...letters];
        const cands = [];
        for (const a of walls) {
            const aNew = fresh.has(pslKey(a.elem));
            const back = ptOf(a.elem.inv());            // a⁻¹·q
            for (const b of moves) {
                if (!aNew && !fresh.has(b.key)) continue;   // tested in an earlier round
                if (reach < Infinity && hypDist(back, b.pt) > reach) continue;
                const el = consider(a.elem.mul(b.m), [...a.word, ...b.word]);
                if (el) cands.push(el);
            }
            if (aNew) {
                const el = consider(a.elem.inv(), invertWord(a.word));
                if (el) cands.push(el);
            }
        }
        cands.sort((x, y) => x.dist - y.dist);
        const before = new Set(walls.map(w => pslKey(w.elem)));
        let added = 0;
        for (const el of cands) if (tryAdd(el)) added++;
        if (!added) {
            for (const s of letters) {
                const { g, word } = reduceIntoDomain(s.m, s.word);
                if (distFromIdentityPSL(g) < 1e-7) continue;
                const el = known.get(pslKey(g)) || consider(g, word);
                if (el && tryAdd(el)) added++;
            }
        }
        if (!added) break;
        poly = pruneWalls(walls, ctx.onStep);
        fresh = new Set(walls.map(w => pslKey(w.elem)).filter(k => !before.has(k)));
        if (fresh.size === 0) break;
    }
    return { walls, poly, tried, stab };
}

/**
 * Assign face pairings.
 * The wall of g is Bis(q, gq); s = g^{-1} maps it to Bis(g^{-1}q, q), the wall
 * of g^{-1}. (An order-2 elliptic pairs a wall with itself: partner === i.)
 * Mutates walls, setting wall.pairing = {matrix, alg, word, partner, residual}
 * (or null). Algebra lives in the basepoint frame; the GEOMETRIC pairing on the
 * displayed walls is the conjugate V·g^{-1}·V^{-1}.
 */
function assignPairings(walls, poly, vMat, vInv) {
    const keyToWall = new Map(walls.map((w, j) => [pslKey(w.elem), j]));
    const wallOfElement = (m) => {
        const j = keyToWall.get(pslKey(m));
        if (j !== undefined) return j;
        let best = -1, bestD = 1e-6;
        for (let k = 0; k < walls.length; k++) {
            const d = distFromIdentityPSL(m.mul(walls[k].elem.inv()).normalized());
            if (d < bestD) { bestD = d; best = k; }
        }
        return best;
    };

    for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        const sAlg = w.elem.inv().normalized();
        const sGeom = vMat.mul(sAlg).mul(vInv).normalized();
        const partner = wallOfElement(sAlg);
        if (partner < 0) { w.pairing = null; continue; }

        // The image of the face must lie on the partner wall, inside the domain.
        const samples = facePoints(poly, i, 8);
        let worst = 0, ok = samples.length > 0;
        for (const p of samples) {
            const q = applyMatrixToBall(sGeom, p);
            if (q.lengthSq() >= 1) { ok = false; break; }
            const onPartner = Math.abs(wallSD(q, walls[partner].geom));
            let maxSd = -Infinity;
            for (let j = 0; j < walls.length; j++) maxSd = Math.max(maxSd, wallSD(q, walls[j].geom));
            worst = Math.max(worst, maxSd, onPartner);
            if (maxSd > 1e-4 || onPartner > 1e-4) { ok = false; break; }
        }
        if (!ok) { w.pairing = null; continue; }
        w.pairing = { matrix: sGeom, alg: sAlg, word: reduceWord(invertWord(w.word)), partner, residual: worst };
    }
}

/**
 * Completion: transport points of each face through its pairing s = g^{-1}.
 * For a genuine Dirichlet domain the image of the face is the partner face.
 * An image that escapes past wall k reveals the missing wall of g·k: for x on
 * the wall of g, d(x, g·k·q) < d(x, q). A missing partner wall is the wall of
 * g^{-1} itself. A vertex whose image lands inside the domain but on no vertex
 * means some wall through the source vertex is missing; the orbit supplies it.
 * Returns the proposals (not yet added).
 */
function transportProposals(walls, poly, ctx) {
    const { vMat, vInv, propose, orbitCandidates, q0, wallKeys } = ctx;
    for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        const sAlg = w.elem.inv().normalized();
        const sGeom = vMat.mul(sAlg).mul(vInv).normalized();
        const pts = facePoints(poly, i, 10);
        // Missing partner wall.
        if (!wallKeys.has(pslKey(sAlg)) && pts.length) {
            propose(sAlg, invertWord(w.word));
        }
        // Finite vertices of the face first: they are where a missing wall
        // must cut, since a half-space that cuts a polytope cuts off a vertex.
        const verts = poly.faces[i].vertices
            .filter(v => !poly.vertices[v].ideal)
            .map(v => kleinToBall(poly.vertices[v].k));
        for (const x of [...verts, ...pts]) {
            const y = applyMatrixToBall(sGeom, x);
            if (y.lengthSq() >= 1) continue;
            const k = outsideWall(y, walls);
            if (k >= 0) propose(w.elem.mul(walls[k].elem), [...w.word, ...walls[k].word]);
        }
        for (const x of verts) {
            const y = applyMatrixToBall(sGeom, x);
            if (y.lengthSq() >= 1 || outsideWall(y, walls) >= 0) continue;
            const ky = ballToKlein(y);
            if (poly.vertices.some(v => v.k.distanceToSquared(ky) < 1e-10)) continue;
            // Image is not a vertex: scan the orbit for a wall cutting x.
            const dq = hypDist(x, applyMatrixToBall(vMat, q0));
            for (const c of orbitCandidates) {
                const gq = applyMatrixToBall(vMat.mul(c.matrix).normalized(), q0);
                if (hypDist(x, gq) < dq - 1e-9) { propose(c.matrix, c.word); break; }
            }
        }
    }
}

/**
 * Dirichlet check for a COMPACT domain of radius R about q: any wall that cuts
 * the domain comes from an element with d(q, gq) < 2R, and every such element
 * is a product of face pairings whose partial products stay within 3R (the
 * tiles crossed by the geodesic from q to gq). Walk that ball of the Cayley
 * graph and propose every element whose bisector beats q at some vertex. A
 * step's distance d(q, g·s·q) = d(g⁻¹·q, s·q) is known before the product is
 * formed, so steps that leave the ball cost a distance, not a product and a key.
 */
function dirichletProposals(walls, poly, ctx) {
    const { vMat, q0, propose } = ctx;
    const qV = applyMatrixToBall(vMat, q0);
    const verts = poly.vertices.map(v => kleinToBall(v.k));
    if (verts.length === 0) return;
    const R = Math.max(...verts.map(v => hypDist(v, qV)));
    if (!Number.isFinite(R) || R > 6) return;          // large domains: skip
    const ptOf = (m) => applyMatrixToBall(vMat.mul(m).normalized(), q0);
    const moves = walls.filter(w => w.pairing).map(w => ({ m: w.pairing.alg, word: w.pairing.word, pt: ptOf(w.pairing.alg) }));
    const seen = new Set([pslKey(Matrix2x2.identity())]);
    let frontier = [{ m: Matrix2x2.identity(), word: [], back: qV }];
    const LIMIT = 20000;
    const ball = 3 * R + 1e-6;
    for (let depth = 0; depth < 40 && frontier.length && seen.size < LIMIT; depth++) {
        const next = [];
        for (const f of frontier) {
            for (const mv of moves) {
                const d = hypDist(f.back, mv.pt);
                if (d > ball) continue;
                const g = f.m.mul(mv.m).normalized();
                const key = pslKey(g);
                if (seen.has(key)) continue;
                seen.add(key);
                const word = reduceWord([...f.word, ...mv.word]);
                next.push({ m: g, word, back: ptOf(g.inv()) });
                if (d < 2 * R) {
                    const gq = ptOf(g);
                    if (verts.some(v => hypDist(v, gq) < hypDist(v, qV) - 1e-9)) propose(g, word);
                }
            }
        }
        frontier = next;
    }
}

// ---------------- Public entry point ----------------

// Pre-allocated 256-covector buffer for the shader
const _paddedBuffer = new Array(256);
for (let i = 0; i < 256; i++) _paddedBuffer[i] = new THREE.Vector4(0, 0, 0.099, 0.0995);
const EMPTY_WALL = new THREE.Vector4(0.0, 0.0, 100.0, 99.995);  // far-away sphere ≈ no-op

/**
 * Compute the canonical Dirichlet domain.
 *
 * @param {Matrix2x2[]} generators - interleaved [g1, g1^-1, g2, g2^-1, ...], det 1
 * @param {Matrix2x2} viewMat - view isometry (det 1); walls are built in its frame
 * @param {number} maxFaces - cap on accepted walls
 * @param {Object} options - { maxDepth, beamWidth, maxOrbit, skipPairings, fullDirichlet, dirichletCheck }
 * @returns {{
 *   facesBuffer: THREE.Vector4[], count: number,
 *   walls: Array, stabilizer: { elements, capped, order },
 *   basepoint: THREE.Vector3, conePoint: THREE.Vector3, q0: THREE.Vector3,
 *   poly, orbit, words, notes: string[]
 * }}
 *   `poly` is the exact polyhedron (polyhedron.js) in the frame of viewMat;
 *   `orbit` the elements found by the search, `words` a table of the shortest
 *   word found for each element (keyed by pslKey).
 */
export function computeCanonicalDomain(generators = [], viewMat = Matrix2x2.identity(), maxFaces = 96, options = {}) {
    const {
        maxDepth = 8,
        beamWidth = 600,
        maxOrbit = 6000,
        skipPairings = false,
        fullDirichlet = false,
        dirichletCheck = true
    } = options;

    const basepoint = uhsToBall(imageOfOriginUHS(viewMat));
    const notes = [];

    if (!generators || generators.length === 0) {
        for (let i = 0; i < 256; i++) _paddedBuffer[i].copy(EMPTY_WALL);
        return {
            facesBuffer: _paddedBuffer, count: 0, walls: [],
            stabilizer: { elements: [], capped: false, order: 1 },
            basepoint, conePoint: basepoint.clone(), q0: new THREE.Vector3(),
            poly: buildPolyhedron([]), orbit: [], words: new Map(), notes
        };
    }

    // Phase 1: orbit of the basepoint in the basepoint frame (pure words);
    // stabilizer elements fix the frame origin.
    const { orbit, stabilizers, words } = searchOrbit(generators, { maxDepth, beamWidth, maxOrbit, oracle: options.oracle });

    // Phase 2: stabilizer closure
    let { elements: H, capped } = closeStabilizer(stabilizers, options.oracle);

    // Phase 3: perturbed basepoint q0 (basepoint frame). If the stabilizer is
    // nontrivial, nudge in a fixed generic direction. All walls are bisectors
    // at q = V(q0), so the polyhedron is the exact (view-transformed)
    // Dirichlet domain at q0: stabilizer walls pass exactly through the
    // basepoint (forming a fundamental cone for H), the rest are the
    // basepoint-bisectors up to O(ε).
    const vInv = viewMat.inv().normalized();
    // fullDirichlet: render the full (symmetric) Dirichlet domain D(p) instead
    // of the canonical fundamental domain. We then DON'T perturb the basepoint
    // and DON'T add the stabilizer cone walls — at the true basepoint those
    // bisectors are degenerate (h·p = p), so D(p) is H-invariant and symmetric
    // (it is |H| copies of a fundamental domain).
    let q0, conePoint;
    const placeBasepoint = () => {
        const usePerturb = H.length > 1 && !fullDirichlet;
        q0 = usePerturb
            ? GENERIC_DIR.clone().multiplyScalar(PERTURB_EPS)
            : new THREE.Vector3(0, 0, 0);
        conePoint = applyMatrixToBall(viewMat, q0);
    };
    placeBasepoint();

    // Word lengths: a product of walls has the concatenated word, which can
    // double every round. Prefer the shortest word found for the same element,
    // and refuse elements whose word is still long — past this length the
    // float matrix is not trustworthy either.
    const wordCap = Math.max(24, 6 * maxDepth);

    // Phase 4: the wall closure, seeded by the stabilizer elements (their
    // walls bound the cone and pass through the basepoint), the generators and
    // the nearest orbit elements. Wall of word w (displayed): Bis(V·q0, V·w·q0).
    const generatorSeeds = generators.map((m, i) => ({ matrix: m, word: [letterOf(i)] }));
    const seedsWith = (extra) => [
        ...(fullDirichlet ? [] : H.filter(h => distFromIdentityPSL(h.matrix) >= 1e-7)),
        ...extra, ...generatorSeeds, ...orbit.slice(0, SEED_WALLS)
    ];
    const close = (extra) => closeWalls(seedsWith(extra), generators, { viewMat, q0, conePoint, maxFaces, wordCap, words, oracle: options.oracle, onStep: options.onStep });
    let closed = close(options.previewSeeds || []);
    if (H.length <= 1 && closed.stab.length && !fullDirichlet) {
        // An element fixing the basepoint that the beam did not reach (a
        // product of walls): perturb, and close again from the walls found.
        ({ elements: H, capped } = closeStabilizer(closed.stab.map(e => ({ matrix: e.matrix, word: e.word })), options.oracle));
        placeBasepoint();
        closed = close(closed.walls.map(w => ({ matrix: w.elem, word: w.word })));
    }
    const walls = closed.walls;
    if (walls.length >= maxFaces) notes.push(`face cap of ${maxFaces} reached`);

    // The orbit, for the invariants and the completion: the beam's elements
    // and every element the closure tested, by distance from p.
    const inOrbit = new Set(orbit.map(o => pslKey(o.matrix)));
    for (const el of closed.tried) {
        if (inOrbit.has(el.key)) continue;
        const orbitPt = uhsToBall(imageOfOriginUHS(el.matrix));
        if (el.fixes) continue;
        orbit.push({ matrix: el.matrix, word: el.word, orbitPt, dist: hypDistProxy(ORIGIN, orbitPt) });
    }
    orbit.sort((a, b) => a.dist - b.dist);
    if (orbit.length > maxOrbit) orbit.length = maxOrbit;

    // Phase 5: joint pruning (a later wall can make an earlier one redundant).
    let poly = pruneWalls(walls, options.onStep);

    // Phase 6: pairings, with completion — walls revealed by transporting the
    // faces through their pairings are added, then prune/pair again until
    // stable.
    const domain = {
        facesBuffer: _paddedBuffer, count: 0, walls,
        stabilizer: { elements: H, capped, order: H.length },
        basepoint, conePoint, q0, poly, orbit, words, notes,
        _complete: { viewMat, vInv, wordCap, maxFaces, oracle: options.oracle, onStep: options.onStep }
    };
    if (!skipPairings) completeWalls(domain, { dirichlet: dirichletCheck });
    loadFacesBuffer(domain);
    domain.count = Math.min(walls.length, 256);
    return domain;
}

/**
 * Completion passes on a domain (mutated): pairings, walls revealed by
 * transporting faces through them, and with `dirichlet` the Dirichlet check
 * of a compact domain, then prune and pair again until stable. Returns the
 * number of walls added.
 */
function completeWalls(domain, { dirichlet }) {
    const { walls, q0, orbit, words, notes } = domain;
    const { viewMat, vInv, wordCap, maxFaces, onStep } = domain._complete;
    const conePoint = applyMatrixToBall(viewMat, q0);
    const covFor = (m) => bisectorCov(conePoint, applyMatrixToBall(viewMat.mul(m).normalized(), q0));
    const shortest = (m, word) => {
        const w = words.get(pslKey(m));
        return w && w.length <= word.length ? w.slice() : reduceWord(word);
    };
    let poly = domain.poly;
    let total = 0;
    assignPairings(walls, poly, viewMat, vInv);
    onStep?.('pair', walls);
    const tooLong = new Set();
    for (let iter = 0; iter < 24; iter++) {
        const toAdd = new Map();
        const wallKeys = new Set(walls.map(w => pslKey(w.elem)));
        const propose = (matrix, word) => {
            const m = matrix.normalized();
            const key = pslKey(m);
            if (distFromIdentityPSL(m) < 1e-7 || toAdd.has(key) || wallKeys.has(key)) return;
            const wd = shortest(m, word);
            if (wd.length > wordCap) { tooLong.add(key); return; }
            toAdd.set(key, { matrix: m, word: wd });
        };
        const ctx = { vMat: viewMat, vInv, propose, orbitCandidates: orbit, q0, wallKeys };
        transportProposals(walls, poly, ctx);
        if (dirichlet && toAdd.size === 0 && poly.finiteVolume) dirichletProposals(walls, poly, ctx);
        let added = 0;
        for (const { matrix, word } of toAdd.values()) {
            if (walls.length >= maxFaces) { notes.push(`face cap of ${maxFaces} reached`); break; }
            const cov = covFor(matrix);
            if (!cov || walls.some(w => covClose(w.cov, cov))) continue;
            if (maxViolation(poly, cov) <= CUT_TOL) continue;
            const isStab = fixesBasepoint(domain._complete.oracle, word, uhsToBall(imageOfOriginUHS(matrix)));
            walls.push(makeWall(cov, { matrix, word, kind: isStab ? 'cone' : 'face' }));
            onStep?.('completion', walls, applyMatrixToBall(viewMat.mul(matrix).normalized(), q0));
            poly = buildPolyhedron(walls);
            added++;
        }
        if (added === 0) break;
        total += added;
        poly = pruneWalls(walls, onStep);
        assignPairings(walls, poly, viewMat, vInv);
        onStep?.('pair', walls);
    }
    if (tooLong.size) {
        notes.push(`${tooLong.size} completion proposal(s) skipped: words longer than ${wordCap} letters`);
    }
    domain.poly = poly;
    return total;
}

/**
 * The deferred Dirichlet check (computeCanonicalDomain with
 * `dirichletCheck: false`): for a compact domain, propose every element that
 * could still cut it, and complete again. Mutates the domain and refreshes the
 * shader buffer; returns true when walls were added. Call it before the
 * domain is retargeted to another view.
 */
export function completeDirichlet(domain) {
    if (!domain || !domain._complete || !domain.poly || !domain.poly.finiteVolume) return false;
    const added = completeWalls(domain, { dirichlet: true });
    loadFacesBuffer(domain);
    domain.count = Math.min(domain.walls.length, 256);
    return added > 0;
}

/**
 * Re-express an already-computed domain under a different view isometry.
 *
 * The wall SET is chosen entirely in the basepoint frame — searchOrbit walks
 * pure words, and the contribution/pruning tests run on the conjugated
 * configuration — so the polyhedron displayed under a view matrix M is exactly
 * M·D: the same walls moved rigidly. Rebuilding each covector as
 * Bis(M·q0, M·g·q0) from the stored group element is therefore EXACT, not an
 * approximation, and it skips the orbit search, the face-contribution tests
 * and the pairing completion — a full recompute becomes a few hundred matrix
 * products, which is what makes per-frame flight and animation affordable.
 *
 * Mutates `domain` in place (facesBuffer is the shared shader buffer) and
 * returns it. Combinatorics — pairing partners, words, wall kinds — are
 * view-independent and survive untouched; only the geometry is rebuilt, and
 * `domain.poly` (built in the old frame) is dropped.
 */
export function retargetDomain(domain, viewMat) {
    if (!domain || !domain.walls || domain.walls.length === 0) return domain;
    if (domain.mode === 'ford') return retargetByLorentz(domain, viewMat);
    const { q0 } = domain;
    if (!q0) return domain;
    const conePoint = applyMatrixToBall(viewMat, q0);
    if (conePoint.lengthSq() >= 1) return domain;      // numerically off the ball
    const vInv = viewMat.inv().normalized();
    for (const w of domain.walls) {
        const gq = applyMatrixToBall(viewMat.mul(w.elem).normalized(), q0);
        const cov = bisectorCov(conePoint, gq);
        if (!cov) continue;
        w.cov = cov;
        w.geom = covToGeom(cov);
        // pairing.alg is the basepoint-frame element; its geometric conjugate
        // moves with the view (see assignPairings).
        if (w.pairing) w.pairing.matrix = viewMat.mul(w.pairing.alg).mul(vInv).normalized();
    }
    domain.conePoint = conePoint;
    domain.basepoint = uhsToBall(imageOfOriginUHS(viewMat));
    domain.poly = null;
    const count = Math.min(domain.walls.length, 256);
    for (let i = 0; i < count; i++) _paddedBuffer[i].copy(domain.walls[i].cov);
    return domain;
}

/**
 * Retarget any domain whose walls are stored in a home frame (`cov0`): walls
 * move by the Lorentz matrix of the view, exactly like points (the Minkowski
 * form is invariant), and pairings by conjugation.
 */
function retargetByLorentz(domain, viewMat) {
    const L = lorentzMatrix(viewMat);
    const vInv = viewMat.inv().normalized();
    for (const w of domain.walls) {
        const W = lorentzApply(L, w.cov0);
        const n = Math.sqrt(Math.max(1e-300, W.x * W.x + W.y * W.y + W.z * W.z - W.w * W.w));
        w.cov = W.multiplyScalar(1 / n);
        w.geom = covToGeom(w.cov);
        if (w.pairing) w.pairing.matrix = viewMat.mul(w.pairing.alg).mul(vInv).normalized();
    }
    domain.conePoint = applyMatrixToBall(viewMat, domain.ref);
    domain.basepoint = domain.conePoint.clone();
    domain.poly = null;
    const count = Math.min(domain.walls.length, 256);
    for (let i = 0; i < count; i++) _paddedBuffer[i].copy(domain.walls[i].cov);
    return domain;
}

/**
 * A copy of a domain whose walls can be retargeted without disturbing the
 * original: combinatorics are shared, geometry (cov/geom/pairing.matrix) is
 * per copy. The copy writes into the shared shader buffer when retargeted.
 */
export function cloneDomain(domain) {
    if (!domain) return domain;
    const walls = domain.walls.map(w => ({
        ...w,
        cov: w.cov.clone(),
        geom: w.geom,
        pairing: w.pairing ? { ...w.pairing } : null
    }));
    return {
        ...domain, walls,
        conePoint: domain.conePoint.clone(),
        basepoint: domain.basepoint.clone()
    };
}

/** Write a domain's covectors into the shared shader buffer. */
export function loadFacesBuffer(domain) {
    const walls = domain ? domain.walls : [];
    const count = Math.min(walls.length, 256);
    for (let i = 0; i < 256; i++) {
        if (i < count) _paddedBuffer[i].copy(walls[i].cov);
        else _paddedBuffer[i].copy(EMPTY_WALL);
    }
    return { facesBuffer: _paddedBuffer, count };
}

// ---------------- Ford domains ----------------

/**
 * The Ford domain of a group with a cusp at ∞ (generators given in that frame).
 *
 * For g = (a b; c d) with c ≠ 0, the isometric sphere of g⁻¹ is the hemisphere
 * over g(∞) = a/c of radius 1/|c|; g⁻¹ carries it to the isometric sphere of
 * g. The Ford domain is the region above every isometric sphere, intersected
 * with a fundamental chimney for Stab(∞) — its Dirichlet domain on C at a
 * generic point z₀. It is the limit of Dirichlet domains as the centre rises
 * up the cusp: the classical picture seen from the cusp.
 *
 * Every element of a coset g·Stab(∞) shares one isometric sphere, so where the
 * chimney cuts a sphere, its pieces are paired by DIFFERENT elements h·g⁻¹.
 * One pairing per wall is then not well defined, and the Poincaré certificate
 * stays with the Dirichlet domain; the Ford domain is exact geometry for
 * display, with its volume as a cross-check. `pairingAt(i, p)` returns the
 * element pairing the piece of face i through the point p.
 *
 * Each hemisphere is written as the bisector of two points exchanged by the
 * inversion in it, (ζ, 2R) and (ζ, R/2): a normalised covector whose upper
 * side is the domain side.
 */
export function computeFordDomain(generators = [], maxFaces = 96, options = {}) {
    const { maxDepth = 8, beamWidth = 600, maxOrbit = 6000 } = options;
    const notes = [];
    const I = Matrix2x2.identity();
    if (!generators.length) {
        return { ...computeCanonicalDomain([], I, maxFaces), mode: 'ford', ref: new THREE.Vector3() };
    }
    const { orbit, stabilizers, words } = searchOrbit(generators, { maxDepth, beamWidth, maxOrbit, oracle: options.oracle });
    const elems = [];
    const seen = new Set([pslKey(I)]);
    const addElem = (m, word) => {
        const M = m.normalized(), key = pslKey(M);
        if (seen.has(key)) return;
        seen.add(key);
        elems.push({ matrix: M, word });
    };
    for (let i = 0; i < generators.length; i++) {
        const base = (i >> 1) + 1;
        addElem(generators[i], [(i & 1) ? -base : base]);
    }
    for (const e of orbit) addElem(e.matrix, e.word);
    // Elements fixing the search's basepoint j are not in `orbit` — but a
    // rotation about the vertical axis through 0 fixes both j and ∞, and the
    // chimney needs it (PSL(2,Z[ω]) has order-3 rotations there).
    for (const h of closeStabilizer(stabilizers).elements) addElem(h.matrix, h.word);

    const stab = [], rest = [];
    for (const e of elems) {
        if (e.matrix.anti) continue;                   // mirrors: isometric spheres need care
        if (Math.sqrt(e.matrix.c.normSq()) < 1e-9) {
            const r = e.matrix.a.div(e.matrix.d);
            if (Math.abs(Math.sqrt(r.normSq()) - 1) > 1e-6) {
                throw new Error('∞ is fixed by a loxodromic element, so it is not a cusp: no Ford domain');
            }
            stab.push(e);
        } else rest.push(e);
    }
    if (stab.length === 0) notes.push('no element fixes ∞: the domain is the exterior of all isometric spheres');

    let maxR = 0;
    for (const e of rest) maxR = Math.max(maxR, 1 / Math.sqrt(e.matrix.c.normSq()));
    if (!(maxR > 0)) maxR = 1;
    // A generic point of C for the chimney, and a reference point high above
    // every isometric sphere (inside the domain).
    const z0 = new Complex(0.1123, 0.0719);
    const ref = uhsToBall({ x: z0.re, y: z0.im, t: 2.5 * maxR });

    const isStabElem = (M) => Math.sqrt(M.c.normSq()) < 1e-9;
    const covFor = (m) => {
        const M = m.normalized();
        if (isStabElem(M)) {
            const p = { x: z0.re, y: z0.im, t: maxR };
            return bisectorCov(uhsToBall(p), uhsToBall(applyMatrixToUHS(M, p)));
        }
        const zeta = M.a.div(M.c), R = 1 / Math.sqrt(M.c.normSq());
        return bisectorCov(uhsToBall({ x: zeta.re, y: zeta.im, t: 2 * R }),
            uhsToBall({ x: zeta.re, y: zeta.im, t: R / 2 }));
    };

    const walls = [];
    let poly = buildPolyhedron(walls);
    const tryAdd = (cand) => {
        if (walls.length >= maxFaces) return false;
        const cov = covFor(cand.matrix);
        if (!cov || walls.some(w => covClose(w.cov, cov))) return false;
        if (maxViolation(poly, cov) <= CUT_TOL) return false;
        walls.push(makeWall(cov, { ...cand, kind: 'face' }));
        poly = buildPolyhedron(walls);
        return true;
    };
    [...stab].sort((a, b) => a.matrix.b.normSq() - b.matrix.b.normSq()).forEach(tryAdd);
    [...rest].sort((a, b) => a.matrix.c.normSq() - b.matrix.c.normSq()).forEach(tryAdd);
    poly = pruneWalls(walls);

    // Fold a ball point into the chimney by the vertical walls' elements.
    const vertical = () => walls.map((w, i) => (isStabElem(w.elem.normalized()) ? i : -1)).filter(i => i >= 0);
    const foldChimney = (y, M) => {
        const vIdx = vertical();
        for (let it = 0; it < 64; it++) {
            const ky = ballToKlein(y);
            let worst = 1e-9, k = -1;
            for (const j of vIdx) {
                const W = walls[j].cov;
                const r = (W.x * ky.x + W.y * ky.y + W.z * ky.z - W.w) / Math.hypot(W.x, W.y, W.z);
                if (r > worst) { worst = r; k = j; }
            }
            if (k < 0) break;
            const s = walls[k].elem.inv().normalized();
            y = applyMatrixToBall(s, y);
            M = s.mul(M).normalized();
        }
        return { y, M };
    };
    // Completion: a face point carried across by g⁻¹ and folded into the
    // chimney must land on the floor of isometric spheres; one that lands
    // strictly above it means some sphere covering that point is missing.
    const inside = (k) => walls.every(w => {
        const W = w.cov;
        return (W.x * k.x + W.y * k.y + W.z * k.z - W.w) / Math.hypot(W.x, W.y, W.z) < -1e-9;
    });
    for (let iter = 0; iter < 12; iter++) {
        let added = 0;
        for (let i = 0; i < walls.length; i++) {
            const w = walls[i];
            if (isStabElem(w.elem.normalized())) continue;
            const pts = facePoints(poly, i, 8);
            for (const p of pts) {
                const { y } = foldChimney(applyMatrixToBall(w.elem.inv().normalized(), p), I);
                if (!inside(ballToKlein(y))) continue;
                const u = ballToUHS(y);
                // Which element's isometric sphere I(k⁻¹) covers y? |c'z + d'|² + |c'|²t² < 1 for k⁻¹.
                for (const e of rest) {
                    const K = e.matrix.inv().normalized();
                    const cz = K.c.mul(new Complex(u.x, u.y)).add(K.d);
                    if (cz.normSq() + K.c.normSq() * u.t * u.t < 1 - 1e-9 && tryAdd(e)) { added++; break; }
                }
            }
        }
        if (!added) break;
        poly = pruneWalls(walls);
    }
    for (const w of walls) { w.cov0 = w.cov.clone(); w.pairing = null; }

    const count = Math.min(walls.length, 256);
    for (let i = 0; i < 256; i++) {
        if (i < count) _paddedBuffer[i].copy(walls[i].cov);
        else _paddedBuffer[i].copy(EMPTY_WALL);
    }
    return {
        mode: 'ford',
        facesBuffer: _paddedBuffer, count, walls,
        stabilizer: { elements: [], capped: false, order: 1 },
        basepoint: ref.clone(), conePoint: ref.clone(), q0: ref.clone(), ref,
        poly, orbit, words, notes, maxRadius: maxR, z0,
        /** The element pairing the piece of face i through ball point p. */
        pairingAt(i, p) {
            const w = walls[i];
            const s0 = w.elem.inv().normalized();
            if (isStabElem(w.elem.normalized())) return { matrix: s0, word: reduceWord(invertWord(w.word)) };
            const { M } = foldChimney(applyMatrixToBall(s0, p), I);
            return { matrix: M.mul(s0).normalized(), elem: M };
        }
    };
}
