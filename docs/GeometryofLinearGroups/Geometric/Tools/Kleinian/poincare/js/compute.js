/**
 * The computation behind the page: canonical domain → Poincaré certificate
 * (and, when it fails, a search for a proof of non-discreteness) →
 * invariants (and, on request, the Ford domain of a cusp). Plain data in,
 * plain data out, so the same code runs in the Web Worker (domainWorker.js)
 * or, where workers are unavailable, on the main thread.
 *
 * Frames. The page conjugates the generators so that the Dirichlet centre
 * sits at the ball origin (`gens` = B⁻¹·g·B for the basepoint isometry B);
 * everything returned for the Dirichlet domain is in that HOME frame. The
 * Ford domain is computed in its own frame, with the chosen cusp at ∞ (`Kf`).
 */
import { computeDelaunayDomain, planarHome, packDual } from './delaunay.js';
import { prepareArithmetic } from './arithmetic.js';
import { auditGeometry } from './audit.js';
import { Matrix2x2, translationTowards, Complex, pslKey, applyMatrixToBall } from './math.js';
import { computeCanonicalDomain, computeFordDomain, completeDirichlet } from './canonical.js';
import { certifyDomain, transportBoundary } from './certifier.js';
import { stabilizerOracle } from './stabilizer.js';
import { deserializeExactContext } from './exact.js';
import { deserializeTowerContext } from './tower.js';
import { polyhedronVolume } from './polyhedron.js';
import {
    abelianization, abelianizationString, simplifyPresentation,
    presentationInInputGenerators, tidyRelators
} from './presentation.js';
import { lengthSpectrum, invariantTraceField, horoballPacking, domainVolume } from './invariants.js';
import { findNondiscreteness } from './nondiscrete.js';
import { classicalDiscreteness } from './classical.js';

// ---------------- plain-data conversions ----------------

export const matToArr = (m) => [m.a.re, m.a.im, m.b.re, m.b.im, m.c.re, m.c.im, m.d.re, m.d.im, m.anti ? 1 : 0];
export const arrToMat = (a) => new Matrix2x2(
    new Complex(a[0], a[1]), new Complex(a[2], a[3]),
    new Complex(a[4], a[5]), new Complex(a[6], a[7]), !!a[8]);
const v3 = (p) => (p ? [p.x, p.y, p.z] : null);
const cx = (z) => (z ? [z.re, z.im] : null);

function serializeDomain(D) {
    return {
        mode: D.mode || 'dirichlet',
        walls: D.walls.map(w => ({
            cov: [w.cov.x, w.cov.y, w.cov.z, w.cov.w],
            elem: matToArr(w.elem), word: w.word, kind: w.kind, isParabolic: !!w.isParabolic,
            pairing: w.pairing ? {
                alg: matToArr(w.pairing.alg), word: w.pairing.word,
                partner: w.pairing.partner, residual: w.pairing.residual
            } : null
        })),
        stabilizer: { order: D.stabilizer.order, capped: D.stabilizer.capped, arithmetic: D.stabilizer.arithmetic, checked: D.stabilizer.checked },
        q0: v3(D.q0), conePoint: v3(D.conePoint), basepoint: v3(D.basepoint), ref: v3(D.ref),
        notes: D.notes || [], maxRadius: D.maxRadius ?? null, z0: cx(D.z0)
    };
}

function serializeRef(ref) {
    if (!ref) return undefined;
    const out = { ...ref };
    if (ref.points) out.points = ref.points.map(v3);
    return out;
}

function serializeReport(rep) {
    return {
        ok: rep.ok, status: rep.status, log: rep.log,
        entries: (rep.entries || []).map(e => ({ kind: e.kind, text: e.text, ref: serializeRef(e.ref) })),
        edgeCycles: (rep.edgeCycles || []).map(c => ({
            edges: c.edges, pairs: c.pairs, m: c.m, ok: c.ok, degenerate: !!c.degenerate,
            method: c.method, angleOk: c.angleOk, orderOk: c.orderOk, residual: c.residual,
            reason: c.reason, angleSum: c.angleSum, word: c.word
        })),
        pairingChecks: rep.pairingChecks || [],
        hasCusps: !!rep.hasCusps, cuspResolved: rep.cuspResolved !== false, exactUsed: !!rep.exactUsed, arithmetic: rep.arithmetic,
        presentation: rep.presentation || null,
        membership: rep.membership || [],
        cusps: (rep.cusps || []).map(c => ({
            id: c.id, point: v3(c.point), vertices: c.vertices,
            loops: c.loops.map(l => ({ word: l.word, type: l.type, method: l.method, ok: l.ok })),
            shape: c.shape ? {
                rank: c.shape.rank, shape: cx(c.shape.shape),
                translations: (c.shape.translations || []).map(cx)
            } : null
        })),
        structure: rep.structure || null,
        nondiscrete: rep.nondiscrete || null,
        classical: rep.classical || null
    };
}

// ---------------- non-discreteness ----------------

/** Words the domain search met that are worth testing: stabilizer, walls, nearest orbit points. */
function searchWords(D) {
    const words = [];
    for (const h of D.stabilizer.elements || []) if (h.word && h.word.length) words.push(h.word);
    for (const w of D.walls) if (w.word) words.push(w.word);
    for (const o of (D.orbit || []).slice(0, 200)) words.push(o.word);
    return words;
}

/**
 * The Poincaré certificate failed: look for a proof that the group is not
 * discrete (nondiscrete.js). An exact one makes the status 'nondiscrete';
 * numerical evidence (floating-point entries) only adds a warning. The
 * finding goes first in the certificate log.
 */
function attachNondiscreteness(rep, gens, exactData, D) {
    let nd;
    try {
        // A fresh copy of the field: the search may adjoin complex conjugates.
        const ctx = !exactData ? null
            : exactData.kind === 'tower' ? deserializeTowerContext(exactData) : deserializeExactContext(exactData);
        nd = findNondiscreteness(gens, ctx, { words: searchWords(D), allowConj: true });
    } catch (e) {
        return;
    }
    if (!nd.found) return;
    rep.nondiscrete = { exact: nd.exact, kind: nd.kind, headline: nd.headline, lines: nd.lines, words: nd.words };
    const kind = nd.exact ? 'fail' : 'warn';
    // Fixed points on the sphere at infinity, lit up by clicking a line ({x,y,z}, like the certifier's refs).
    const ref = nd.points && nd.points.length ? { points: nd.points.map(([x, y, z]) => ({ x, y, z })) } : null;
    const head = nd.exact ? '— NOT discrete: an exact certificate —' : '— Probably NOT discrete (numerical evidence) —';
    rep.entries = [
        { kind: 'head', text: head },
        ...nd.lines.map(text => (ref ? { kind, text, ref } : { kind, text })),
        ...(rep.entries || [])
    ];
    rep.log = rep.entries.map(e => e.text);
    if (nd.exact) rep.status = 'nondiscrete';
}

/**
 * Poincaré's conditions are not all resolved (typically a cusp where two
 * walls only touch, as for Γ(2)) and nothing proves the group non-discrete:
 * a classical criterion may still prove it discrete (classical.js). The
 * status stays as the certifier left it; the proof goes first in the log.
 */
function attachClassical(rep, exactCtx) {
    let cl = null;
    try { cl = classicalDiscreteness(exactCtx); } catch (e) { return; }
    if (!cl) return;
    rep.classical = { kind: cl.kind, headline: cl.headline, lines: cl.lines };
    rep.entries = [
        { kind: 'head', text: '— Discrete: a classical certificate —' },
        ...cl.lines.map(text => ({ kind: 'ok', text })),
        ...(rep.entries || [])
    ];
    rep.log = rep.entries.map(e => e.text);
}

// ---------------- invariants ----------------

// The invariant trace field only depends on the original exact group.
// Its arithmeticity flag also depends on finite covolume. Keep one entry
// per worker, never reuse the domain-dependent presentation or volume.
let lastField = null;
function computeInvariants(D, rep, k, exactCtx, data) {
    const out = { finiteVolume: !!D.poly.finiteVolume };
    try {
        out.volume = D.poly.finiteVolume ? polyhedronVolume(D.poly) : null;
    } catch (e) { out.volume = null; }
    const P = rep.presentation;
    const orders = (rep.edgeCycles || []).filter(c => c.ok && c.m > 1).map(c => c.m);
    // A face paired with itself is swapped by an involution (s² = 1): an
    // order-2 rotation, or a reflection, whose axis need not lie on an edge.
    if (P && P.generators.some(g => g.walls[0] === g.walls[1])) orders.push(2);
    out.torsion = [...new Set(orders)].sort((a, b) => a - b);
    if (P) {
        const pres = { n: P.generators.length, relators: P.relatorsEnc };
        const ab = abelianization(pres);
        out.h1 = { free: ab.free, torsion: ab.torsion.map(String) };
        out.h1String = abelianizationString(ab);
        out.h1Tex = abelianizationString(ab, { tex: true });
        const simp = simplifyPresentation(pres);
        out.simplified = {
            n: simp.n, relators: simp.relators, kept: simp.kept,
            // Each surviving generator s_k is a face pairing: its word in g's.
            words: simp.kept.map(g => P.generators[g - 1].word)
        };
        const user = presentationInInputGenerators(P, k);
        out.inUser = user ? { n: user.n, relators: tidyRelators(user.relators) } : null;
        out.presentationComplete = P.complete !== false;
    }
    try {
        out.spectrum = lengthSpectrum(D.orbit, { max: 12 }).map(c => ({
            length: [c.length.re, c.length.im], word: c.word, count: c.count
        }));
    } catch (e) { out.spectrum = []; }
    if (exactCtx) {
        try {
            const key = JSON.stringify([data, out.finiteVolume]);
            if (lastField?.key !== key) {
                const tf = invariantTraceField(exactCtx, { finiteVolume: out.finiteVolume });
                lastField = { key, value:JSON.stringify(tf || null) };
            }
            out.traceField = JSON.parse(lastField.value);
        } catch (e) {
            out.traceField = { note: `trace field: ${e.message}` };
        }
    }
    return out;
}

// ---------------- the Ford frame ----------------

/** Boundary coordinate (C ∪ ∞) of a ball boundary point. */
function ballToC(p) {
    const D = p.x * p.x + p.y * p.y + (1 - p.z) * (1 - p.z);
    if (D < 1e-14) return null;
    return new Complex(2 * p.x / D, 2 * p.y / D);
}

/**
 * Cusp points of the group in ORIGINAL coordinates: certified cusps first,
 * then fixed points of parabolic face pairings (rank-1 cusps), deduplicated.
 */
function cuspPoints(D, rep, B) {
    const pts = [];
    const push = (p) => {
        const q = transportBoundary(B, p);           // home frame → original
        if (!pts.some(r => r.distanceTo(q) < 1e-6)) pts.push(q);
    };
    for (const c of rep.cusps || []) push(c.point);
    // One point per certified cusp class; fall back to parabolic fixed points
    // (rank-1 cusps, e.g. the modular group's) only when none were certified.
    if (pts.length) return pts;
    for (const w of D.walls) {
        if (!w.isParabolic || !w.pairing) continue;
        const m = w.pairing.alg.normalized();
        if (Math.sqrt(m.c.normSq()) < 1e-9) { push({ x: 0, y: 0, z: 1 }); continue; }
        const z = m.a.sub(m.d).div(m.c.mul(2));
        const n = z.re * z.re + z.im * z.im;
        push({ x: 2 * z.re / (n + 1), y: 2 * z.im / (n + 1), z: (n - 1) / (n + 1) });
    }
    return pts;
}

/**
 * K sends the cusp ξ to ∞ and scales so the shortest translation of its
 * stabilizer is 1 (a unit-sized cusp lattice looks the same for every group).
 */
function fordFrame(origGens, xi) {
    const z = ballToC(xi);
    let C = z === null ? Matrix2x2.identity()
        : new Matrix2x2(new Complex(0), new Complex(1), new Complex(1), z.mul(-1)).normalized();
    const conj = (m) => C.mul(m).mul(C.inv()).normalized();
    const gens = origGens.map(conj);
    // Shortest translation among short words.
    const letters = gens.flatMap(g => [g, g.inv().normalized()]);
    let best = null;
    let layer = letters.map(m => m);
    const seen = new Set();
    for (let len = 1; len <= 5; len++) {
        const next = [];
        for (const m of layer) {
            const key = pslKey(m);
            if (seen.has(key)) continue;
            seen.add(key);
            if (!m.anti && Math.sqrt(m.c.normSq()) < 1e-9) {
                const r = m.a.div(m.d);
                if (Math.abs(r.re - 1) < 1e-8 && Math.abs(r.im) < 1e-8) {
                    const t = m.b.div(m.d);
                    if (Math.sqrt(t.normSq()) > 1e-9 && (!best || t.normSq() < best.normSq())) best = t;
                }
            }
            if (len < 5 && next.length < 3000) for (const g of letters) next.push(m.mul(g).normalized());
        }
        layer = next;
    }
    if (best) {
        // z ↦ z/τ, i.e. diag(τ^{-1/2}, τ^{1/2}).
        const r = Complex.sqrt(best);
        const S = new Matrix2x2(new Complex(1).div(r), new Complex(0), new Complex(0), r);
        C = S.mul(C).normalized();
    }
    return C;
}

let deferred = null, nearby = null;

// Rebuild each sampled frame directly from the original generators.
export function atPoint(input, point) {
    const r = Math.hypot(...point);
    const B = r ? translationTowards({x:point[0]/r, y:point[1]/r, z:point[2]/r},2*Math.atanh(r)) : Matrix2x2.identity();
    const Bi = B.inv();
    return { ...input, basepointBall:point, B:matToArr(B),
        gens:input.origGens.map(a => matToArr(Bi.mul(arrToMat(a)).mul(B).normalized())) };
}

// A fingerprint, not a claim of combinatorial isomorphism.
export function cellSignature(poly) {
    const tags = poly.vertices.map(v => (v.ideal ? 'i' : 'f') + v.walls.length);
    return poly.faces.map(f => f.edges.length + '/' + f.vertices.map(i => tags[i]).sort().join('')).sort().join('|');
}
function previewSeeds(input, key, gens) {
    if (!nearby || nearby.key !== key || !input.basepointBall ||
        Math.hypot(...nearby.point.map((x,i) => x-input.basepointBall[i])) > 0.28) return [];
    return nearby.words.map(word => ({
        word, matrix:word.reduce((M,l) => M.mul(gens[2*(Math.abs(l)-1)+(l<0?1:0)]).normalized(), Matrix2x2.identity())
    }));
}

// ---------------- entry point ----------------

/**
 * @param input {
 *   gens: [arr],        computational-frame generators (B-conjugated)
 *   origGens: [arr],    the generators as typed (for the Ford frame)
 *   basepointBall: [x,y,z], preview: boolean, // optional geometry-only pass
 *   B: arr,             basepoint isometry (home frame → original)
 *   maxFaces, maxDepth, fullDirichlet, exact: serialized exact context | null,
 *   ford: { cusp: index } | null
 * }
 */
export function runCompute(input) {
    const t0 = Date.now();
    if (input.task === 'audit') return auditGeometry(input.source, input.domain, input.poly);
    if (input.task === 'invariants') {
        const inv = deferred?.key === JSON.stringify(input.source) ? deferred.compute()
            : runCompute({ ...input.source, deferInvariants:false, dualDim:0 }).invariants;
        deferred = null;
        return { invariants:inv, elapsed:Date.now()-t0 };
    }
    if (input.task === 'sample') input = { ...atPoint(input,input.point), preview:true };
    const gens = input.gens.map(arrToMat);
    const interleaved = gens.flatMap(g => [g, g.inv().normalized()]);
    // The Dirichlet check of a compact domain waits for the certificate: a
    // verified certificate already proves the walls complete.
    const oracle = stabilizerOracle(input);
    const groupKey = JSON.stringify([input.origGens || input.gens,input.exact,input.maxFaces,input.maxDepth,input.fullDirichlet]);
    const seeds = input.preview ? previewSeeds(input,groupKey,interleaved) : [];
    // Snapshot indices, not walls (pairings and words may change later).
    const trace = input.construction ? { walls:[], steps:[] } : null;
    const ids = trace && new Map();
    function record(phase, walls, point) {
        const active = walls.map(w => {
            if (!ids.has(w)) {
                ids.set(w,trace.walls.length);
                trace.walls.push({ cov:w.cov.toArray(), word:w.word.slice(), kind:w.kind });
            }
            return ids.get(w);
        });
        const partners = phase==='pair' ? walls.map(w=>w.pairing?.partner ?? -1) : null;
        trace.steps.push({phase, active, point:v3(point), partners});
    }
    const D = computeCanonicalDomain(interleaved, Matrix2x2.identity(), input.maxFaces, {
        onStep:trace ? record : null, oracle, previewSeeds:seeds, maxDepth: input.maxDepth, fullDirichlet: !!input.fullDirichlet, dirichletCheck: false
    });
    const describe = () => {
        D.stabilizer.arithmetic = !oracle?.available ? 'numerical' : oracle.checked ? 'exact' : 'filtered';
        D.stabilizer.checked = oracle?.checked || 0;
        return serializeDomain(D);
    };
    if (input.basepointBall) nearby = { key:groupKey, point:input.basepointBall.slice(),
        words:D.walls.map(w=>w.word).filter(w=>w?.length && w.length<=12).slice(0,48) };
    if (input.task === 'sample') return {
        signature:cellSignature(D.poly), faces:D.walls.length, order:D.stabilizer.order,
        exact:!!oracle?.available && !!oracle.checked, capped:D.stabilizer.capped,
        paired:D.walls.every(w=>w.pairing && w.pairing.partner>=0)
    };
    if (input.preview) return { preview:true, domain:describe(), timing:{domain:Date.now()-t0, reused:seeds.length} };
    deferred = null;
    const plan = prepareArithmetic(input.exact);
    const data = plan?.towerData || input.exact;
    // Invariants and obstruction searches need operations beyond word
    // products. Give them a separate tower in the projective field.
    const exactCtx = !data ? null
        : data.kind === 'tower' ? deserializeTowerContext(data) : deserializeExactContext(data);
    let t1 = Date.now();

    let rep;
    if (input.fullDirichlet && D.stabilizer.order > 1) {
        const k = D.stabilizer.order;
        const lines = [
            'Full Dirichlet domain at the basepoint.',
            `Basepoint stabilizer order |H| ${D.stabilizer.capped ? "≥" : "="} ${k}.`,
            'This polyhedron is H-invariant — it is |H| copies of a fundamental',
            'domain — so the Poincaré fundamental-domain conditions do not apply.',
            'Turn off "Full Domain" to certify the canonical fundamental domain.'
        ];
        rep = { ok: false, status: 'full', log: lines, entries: lines.map(text => ({ kind: 'info', text })) };
    } else {
        const certify = () => certifyDomain(D.walls, D.basepoint, plan?.relations || exactCtx, {
            poly: D.poly, center: D.conePoint,
            generators: gens.map((m, i) => ({ matrix: m, word: [i + 1] }))
        });
        rep = certify();
        if (rep.status !== 'verified') {
            const tc = Date.now();
            const grew = completeDirichlet(D);
            t1 += Date.now() - tc;                  // domain time, not certificate time
            if (grew) rep = certify();
        }
        // The movie needs the completion passes but no obstruction search.
        if (trace) return trace;
        // input.skipNondiscrete: the caller knows the group is discrete (PresentationCalc's vertex stabilizers)
        if (rep.status !== 'verified' && !input.skipNondiscrete) attachNondiscreteness(rep, gens, data, D);
        if (rep.status !== 'verified' && !(rep.nondiscrete && rep.nondiscrete.exact)) attachClassical(rep, exactCtx);
    }
    if (trace) return trace;
    const t2 = Date.now();
    const compute = () => computeInvariants(D, rep, gens.length, exactCtx, data);
    if (input.deferInvariants && rep.status !== 'full') deferred = { key:JSON.stringify(input), compute };
    const inv = rep.status === 'full' ? { finiteVolume:false } : deferred ? null : compute();
    const t3 = Date.now();

    let ford = null;
    if (input.ford && rep.status !== 'full') {
        try {
            const B = arrToMat(input.B);
            const cusps = cuspPoints(D, rep, B);
            if (cusps.length === 0) {
                ford = { error: 'The group has no cusp (no parabolic element), so there is no Ford domain.' };
            } else {
                const idx = Math.min(input.ford.cusp || 0, cusps.length - 1);
                const origGens = input.origGens.map(arrToMat);
                const Kf = fordFrame(origGens, cusps[idx]);
                const fgens = origGens.map(g => Kf.mul(g).mul(Kf.inv()).normalized());
                const F = computeFordDomain(fgens.flatMap(g => [g, g.inv().normalized()]), input.maxFaces, { maxDepth: input.maxDepth });
                const vol = F.poly.finiteVolume ? domainVolume(F.walls, F.ref) : null;
                const hb = horoballPacking(F.orbit, { window: 5, minDiameter: 0.015, max: 2500 });
                ford = {
                    domain: serializeDomain(F), Kf: matToArr(Kf), volume: vol,
                    cusps: cusps.map(p => [p.x, p.y, p.z]), cusp: idx,
                    horoballs: hb ? {
                        H: hb.H, lattice: hb.lattice.map(cx),
                        balls: hb.balls.map(b => [b.base.re, b.base.im, b.diameter])
                    } : null
                };
            }
        } catch (e) {
            ford = { error: e.message };
        }
    }
    const t4 = Date.now();
    let dual = null;
    if (input.dualDim && rep.status === 'verified') {
        const dim = input.dualDim;
        try {
            const {home, frame} = dim === 2 ? planarHome(D,gens,input) : {home:D};
            dual = packDual(computeDelaunayDomain(home,{dim,frame}));
        } catch (err) {
            dual = packDual({ok:false,reason:'error',message:err.message});
        }
    }

    return {
        domain: describe(),
        report: serializeReport(rep),
        arithmetic: plan?.summary,
        invariants: inv, dual,
        ford,
        timing: { domain: t1 - t0, certificate: t2 - t1, invariants: t3 - t2, ford: t4 - t3, dual: Date.now()-t4 }
    };
}
