// The pleated surface of a bent genus-2 representation.
//
// Bending along γ leaves a ρ_τ-equivariant pleated surface in H³: totally
// geodesic on each piece, bent along the translates of the axis of γ. Each
// piece is the convex hull of the limit set of a handle group — a convex
// cocompact Fuchsian group — so it lies in a single copy of H².
//
// Two facts from the normalization make this cheap to draw:
//
//  1. ⟨A,B⟩ is untouched by bending and has real entries, so it preserves the
//     plane P₀ over ℝ. Its limit set is a Cantor set contained in the POSITIVE
//     reals (verified numerically: no negative fixed points), so the gap
//     bounded by the axis of γ = the geodesic 0↔∞ is exactly the negative real
//     axis, and every other gap is a ⟨A,B⟩-translate w·(−∞,0).
//
//  2. Handle 2 is (Eσ)·handle 1·(Eσ)⁻¹ where σ: z ↦ −1/z and E acts on ∂H³ as
//     z ↦ e^τ·z. So the SECOND piece is just J·(first piece) for J = E·σ, and
//     P_θ = J·P₀ is the plane over the line e^{iθ}ℝ. Both planes contain the
//     geodesic 0↔∞, meeting along it at dihedral angle θ — the bending line.
//
// Consequently every piece of the pleated surface is t·(base piece) for a
// single base piece and t ranging over Γ̃ = ⟨A, B, J⟩ modulo the stabilizer
// ⟨A,B⟩. (J² = −I is the identity in PSL₂(ℂ), so J is an involution swapping
// the two handles and Γ̃ contains Γ with index 2.) That means we mesh ONE
// region and then only push matrices at it.

import * as THREE from 'three';
import { Matrix2x2, Complex, uhsToBall, applyMatrixToBall, ballToMinkowski, pslKey } from '../poincare/js/math.js';
import { BASE } from './bending.js';

// ---------------------------------------------------------------------------
// The base piece: convex hull of Λ(⟨A,B⟩) inside P₀
// ---------------------------------------------------------------------------

/** Möbius image of ∞ and 0: a/c and b/d. Real group, so these are reals. */
const imgInf = (m) => m.a.re / m.c.re;
const imgZero = (m) => m.b.re / m.d.re;
const imgAt = (m, x) => (m.a.re * x + m.b.re) / (m.c.re * x + m.d.re);

const TAU = 2 * Math.PI;

/** Fold any angle into [0, τ). Also normalizes −0, where atan2 returns −π. */
const norm = (a) => ((a % TAU) + TAU) % TAU;

/**
 * Boundary of P₀ (ℝ ∪ ∞) as the unit circle, via the Cayley map
 * ω = (z − i)/(z + i) of the upper half-plane onto the disk. Angles come back
 * in [0, τ): ∞ ↦ 0, 0 ↦ π, the negative reals sweep (0, π) and the positive
 * reals sweep (π, τ).
 */
function angleOf(x) {
    if (!isFinite(x)) return 0;
    const d = x * x + 1;
    return norm(Math.atan2(-2 * x / d, (x * x - 1) / d));
}

/** Ccw sweep from a to b, in [0, τ). */
const ccw = (a, b) => norm(b - a);

/**
 * Enumerate the gaps of Λ(⟨A,B⟩) as arcs on the circle. Each reduced word w
 * carries the base gap (−∞, 0) to a gap w·(−∞,0), whose endpoints are w(∞) and
 * w(0); w(−1) is an interior point, which tells us which of the two arcs
 * between those endpoints is the gap.
 */
function collectGaps(wordDepth) {
    const A = BASE.A, B = BASE.B;
    const gens = [A, B, A.inv().normalized(), B.inv().normalized()];
    const gaps = [];
    // w and w·γᵏ carry the base gap to the SAME gap (γ stabilizes it), and the
    // word enumeration hits many such w. Without this the "gaps" overlap, their
    // widths sum past τ, and the hull polygon self-intersects into spikes.
    const seen = new Set();
    const push = (m) => {
        const a = angleOf(imgInf(m)), b = angleOf(imgZero(m)), mid = angleOf(imgAt(m, -1));
        const width = ccw(a, b), toMid = ccw(a, mid);
        const [start, end, w] = toMid < width ? [a, b, width] : [b, a, TAU - width];
        if (!(w > 1e-9 && w < TAU - 1e-9)) return;
        const k = `${start.toFixed(7)},${end.toFixed(7)}`;
        if (seen.has(k)) return;
        seen.add(k);
        gaps.push({ start, end, width: w });
    };
    push(Matrix2x2.identity());               // the base gap itself: (−∞, 0)
    let frontier = gens.map((m, i) => ({ m, last: i }));
    frontier.forEach(f => push(f.m));
    for (let d = 1; d < wordDepth; d++) {
        const next = [];
        for (const f of frontier) {
            for (let i = 0; i < 4; i++) {
                if (i === (f.last + 2) % 4) continue;      // no immediate cancellation
                const m = f.m.mul(gens[i]).normalized();
                next.push({ m, last: i });
                push(m);
            }
        }
        frontier = next;
    }
    return gaps;
}

/** Disk point → ball point of H³ lying in P₀. z = i(1+ω)/(1−ω), then y = 0. */
function diskToBall(re, im) {
    const dr = 1 - re, di = -im;
    const nr = 1 + re, ni = im;
    const den = dr * dr + di * di;
    // z = i·(nr + i·ni)/(dr + i·di)
    const qr = (nr * dr + ni * di) / den;
    const qi = (ni * dr - nr * di) / den;
    return uhsToBall({ x: -qi, y: 0, t: qr });     // i·q = −qi + i·qr
}

/** Klein disk → ball. Klein → Poincaré is k/(1+√(1−|k|²)), then into P₀. */
function kleinToBall(kx, ky) {
    const s = 1 + Math.sqrt(Math.max(0, 1 - kx * kx - ky * ky));
    return diskToBall(kx / s, ky / s);
}

/**
 * Sample the POINCARÉ geodesic between two ideal points, returning Klein
 * coordinates. The geodesic is the circle orthogonal to the unit circle:
 * centre e^{i(α+β)/2}/cos h, radius |tan h| for h = (β−α)/2; the arc inside the
 * disk is the minor one, since that centre lies outside.
 *
 * Sampling happens along the ARC, not along the Klein chord: the two carry the
 * same curve, but uniform steps along the chord bunch up once mapped, which
 * leaves long sides visibly faceted. Converting back with k = 2p/(1+|p|²) puts
 * the samples on the chord anyway, so the hull stays convex in Klein and the
 * fan still cannot fold over.
 */
function arcSamplesKlein(alpha, beta, n, out) {
    const push = (px, py) => {
        const f = 2 / (1 + px * px + py * py);       // Poincaré → Klein
        out.push([px * f, py * f]);
    };
    // Fold the angular difference into (−π, π] ONCE, and derive both the
    // half-angle and the midpoint from it. Folding h alone leaves m pointing at
    // the opposite side of the disk whenever the pair wraps past τ, which puts
    // the centre on the wrong side and sends the samples across the disk.
    let d = beta - alpha;
    while (d > Math.PI) d -= TAU;
    while (d <= -Math.PI) d += TAU;
    const h = d / 2, m = alpha + h;
    const ch = Math.cos(h);
    if (Math.abs(ch) < 1e-7) {                        // antipodal: a diameter
        const bx = Math.cos(alpha + d), by = Math.sin(alpha + d);
        for (let s = 0; s < n; s++) {
            const u = s / n;
            push(Math.cos(alpha) * (1 - u) + bx * u, Math.sin(alpha) * (1 - u) + by * u);
        }
        return;
    }
    const cx = Math.cos(m) / ch, cy = Math.sin(m) / ch, r = Math.abs(Math.tan(h));
    const a0 = Math.atan2(Math.sin(alpha) - cy, Math.cos(alpha) - cx);
    const a1 = Math.atan2(Math.sin(beta) - cy, Math.cos(beta) - cx);
    let sweep = a1 - a0;
    while (sweep > Math.PI) sweep -= 2 * Math.PI;
    while (sweep < -Math.PI) sweep += 2 * Math.PI;
    for (let s = 0; s < n; s++) {
        const t = a0 + sweep * (s / n);
        push(cx + r * Math.cos(t), cy + r * Math.sin(t));
    }
}

/**
 * Mesh the base piece once. Returns ball-model vertices (index 0 is an interior
 * point used as the fan apex) plus triangle and boundary-line indices.
 *
 * `maxGaps` keeps only the widest gaps: gap widths fall off fast, and the
 * narrow ones are sub-pixel. `inset` pulls the ideal vertices just inside the
 * sphere at infinity so the mesh has area to shade instead of degenerating.
 */
export function buildBasePiece({ wordDepth = 7, maxGaps = 64, rings = 5, inset = 0.9992 } = {}) {
    // Keep the widest gaps: widths fall off fast and the rest are sub-pixel.
    const gaps = collectGaps(wordDepth)
        .sort((p, q) => q.width - p.width)
        .slice(0, maxGaps);

    // Ideal vertices of the hull: every gap endpoint, in circular order.
    const phis = [];
    for (const g of gaps) phis.push(g.start, g.end);
    phis.sort((a, b) => a - b);

    // Mesh in the KLEIN model. There geodesics are straight chords, so the
    // convex hull of ideal points is the ordinary convex polygon on them and a
    // fan from an interior point cannot fold over itself. (In the Poincaré
    // model it can: hyperbolic convexity is not Euclidean convexity there —
    // ideal sides bow inward — and straight fan edges escape the region,
    // producing overlapping triangles.) Mapping back at the end turns every
    // straight chord into the correct geodesic arc for free.
    // Long sides need more samples than slivers, so resolve each side in
    // proportion to how much of the circle it spans.
    const bnd = [];
    for (let i = 0; i < phis.length; i++) {
        const a = phis[i], b = phis[(i + 1) % phis.length];
        const spanned = Math.abs(((b - a) % TAU + TAU) % TAU);
        const n = Math.max(2, Math.min(24, Math.ceil(spanned / 0.04)));
        arcSamplesKlein(a, b, n, bnd);
    }
    // Pull the ideal vertices just inside the sphere at infinity. In Klein this
    // is a scaling of ~1, so it moves interior samples negligibly while the
    // endpoints land at Poincaré radius `inset`.
    const kIn = 2 * inset / (1 + inset * inset);
    for (const q of bnd) { q[0] *= kIn; q[1] *= kIn; }

    let cx = 0, cy = 0;
    for (const [x, y] of bnd) { cx += x; cy += y; }
    cx /= bnd.length; cy /= bnd.length;

    // Concentric rings from the centroid out to the boundary. Radial
    // subdivision matters for the TRANSFORMED pieces: their planes are
    // spherical caps in the ball, so flat triangles chord across them.
    const N = bnd.length;
    const points = [kleinToBall(cx, cy)];
    for (let r = 1; r <= rings; r++) {
        const u = r / rings;
        for (const [x, y] of bnd) points.push(kleinToBall(cx + (x - cx) * u, cy + (y - cy) * u));
    }

    const at = (r, j) => 1 + (r - 1) * N + (j % N);
    const tris = [], lines = [];
    for (let j = 0; j < N; j++) tris.push(0, at(1, j), at(1, j + 1));
    for (let r = 1; r < rings; r++) {
        for (let j = 0; j < N; j++) {
            const a = at(r, j), b = at(r, j + 1), c = at(r + 1, j), d = at(r + 1, j + 1);
            tris.push(a, c, d, a, d, b);
        }
    }
    // Only the outer ring is drawn as a line: one outline per piece.
    for (let j = 0; j < N; j++) lines.push(at(rings, j), at(rings, j + 1));

    // Three interior points of P₀, used only to identify the piece's plane.
    // They need to be non-collinear and safely inside the ball; they do not
    // need to lie within the piece itself.
    const probes = [diskToBall(0, 0), diskToBall(0.5, 0), diskToBall(0, 0.5)];

    return { points, probes, tris, lines, gapCount: gaps.length };
}

// ---------------------------------------------------------------------------
// The Γ̃-orbit of the base piece
// ---------------------------------------------------------------------------

/** σ: z ↦ −1/z, the involution swapping the two sides of the bending axis. */
const SIGMA = new Matrix2x2(0, 1, -1, 0);

/** J = E(τ)·σ carries the base piece to the second handle's piece. */
export function handleSwap(theta, t = 0) {
    const half = Complex.exp(new Complex(t / 2, theta / 2));
    const E = new Matrix2x2(half, new Complex(0), new Complex(0), new Complex(1, 0).div(half));
    return E.mul(SIGMA).normalized();
}

/**
 * The Minkowski covector of the plane through three interior ball points, as a
 * rounded string key. A totally geodesic plane is a spherical cap in the ball,
 * not a Euclidean plane through the points, so this goes through the
 * hyperboloid: with u = (sp, −t) the pairing is the plain Euclidean dot
 * product, and the plane's covector is the ℝ⁴ nullvector of the three u's.
 */
function planeKey(p1, p2, p3) {
    const u = [p1, p2, p3].map(p => { const v = ballToMinkowski(p); return [v.sp.x, v.sp.y, v.sp.z, -v.t]; });
    const det3 = (m, c0, c1, c2) =>
        m[0][c0] * (m[1][c1] * m[2][c2] - m[1][c2] * m[2][c1]) -
        m[0][c1] * (m[1][c0] * m[2][c2] - m[1][c2] * m[2][c0]) +
        m[0][c2] * (m[1][c0] * m[2][c1] - m[1][c1] * m[2][c0]);
    let W = [det3(u, 1, 2, 3), -det3(u, 0, 2, 3), det3(u, 0, 1, 3), -det3(u, 0, 1, 2)];
    const n = Math.hypot(...W);
    if (n < 1e-12) return null;                       // points were collinear
    W = W.map(x => x / n);
    const lead = W.find(x => Math.abs(x) > 1e-9) ?? 1;
    if (lead < 0) W = W.map(x => -x);                 // planes are unoriented
    return W.map(x => Math.round(x*1e4)).join(',');
}

/**
 * One transform per piece of the pleated surface.
 *
 * Pieces correspond to PLANES, not to group elements: Piece1 is ⟨A,B⟩-invariant,
 * so A·Piece1 is the same region, and keying on a moving point would draw it
 * many times over. But those redundant elements are still needed as prefixes —
 * A·J is a genuinely new piece — so the search keeps a separate transform-level
 * seen set for the frontier and only emits when the plane is new.
 *
 * `flips` counts the J's; its parity says which handle, and colours the piece.
 */
export function pieceTransforms(theta, twist, depth, maxPieces, probes) {
    const J = handleSwap(theta, twist);
    const gens = [BASE.A, BASE.B, BASE.A.inv().normalized(), BASE.B.inv().normalized(), J];
    const I = Matrix2x2.identity();
    // A piece is its plane: for θ ≠ 0 the stabilizer of P₀ in Γ̃ is exactly
    // ⟨A,B⟩, so one plane carries exactly one piece. At θ = 0 that degenerates —
    // the whole group preserves P₀ and the surface is a single totally geodesic
    // plane — so there the pieces are distinguished by position instead, which
    // draws the flat surface tiled rather than collapsing it to one region.
    const flat = Math.abs(Math.sin(theta)) < 1e-9;
    const keyOf = (m) => {
        const k = planeKey(...probes.map(p => applyMatrixToBall(m, p)));
        if (k === null || !flat) return k;
        // J fixes the origin at zero twist. Probe off the seam.
        const q = applyMatrixToBall(m, probes[2]);
        return `${k}|${q.x.toFixed(4)},${q.y.toFixed(4)},${q.z.toFixed(4)}`;
    };

    const seenPlane = new Set(), seenTransform = new Set();
    const out = [];
    const consider = (entry) => {
        const k = keyOf(entry.m);
        if (k === null || seenPlane.has(k)) return;
        seenPlane.add(k);
        out.push(entry);
    };
    const root = { m: I, flips: 0 };
    consider(root);
    seenTransform.add(pslKey(I));

    let frontier = [root];
    for (let d = 0; d < depth && out.length < maxPieces; d++) {
        const next = [];
        for (const f of frontier) {
            for (let i = 0; i < gens.length; i++) {
                const m = f.m.mul(gens[i]).normalized();
                const tk = pslKey(m);
                if (seenTransform.has(tk)) continue;
                seenTransform.add(tk);
                const entry = { m, flips: f.flips + (i === 4 ? 1 : 0) };
                next.push(entry);
                // A word ending in A or B acts on the same base piece as
                // its prefix. In the flat case even probes move under these
                // stabilizers, so only emit when crossing a hinge via J.
                if (i===4 && out.length < maxPieces) consider(entry);
            }
        }
        frontier = next;
        if (!frontier.length) break;
    }
    return out;
}

// ---------------------------------------------------------------------------
// Scene layer
// ---------------------------------------------------------------------------

export function createPleatedSurface(scene) {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);

    let enabled = false;
    let base = null;
    let opacity = 0.55, showEdges = true, depth = 2, maxPieces = 24;

    const ensureBase = () => (base ||= buildBasePiece());

    function dispose() {
        for (const child of group.children.slice()) {
            child.geometry?.dispose();
            child.material?.dispose();
            group.remove(child);
        }
    }

    /**
     * Rebuild the whole layer. `viewMat` is the scene isometry — folded into
     * each piece's transform so the surface rides view changes like the rest
     * of the scene. `toWorld` maps a ball point into Three.js world space.
     */
    function update({ theta, twist, viewMat, toWorld, colors }) {
        dispose();
        if (!enabled) return 0;
        const B = ensureBase();
        const transforms = pieceTransforms(theta, twist, depth, maxPieces, B.probes);

        for (const { m, flips } of transforms) {
            const M = viewMat.mul(m).normalized();
            const pos = new Float32Array(B.points.length * 3);
            for (let i = 0; i < B.points.length; i++) {
                const w = toWorld(applyMatrixToBall(M, B.points[i]));
                pos[3 * i] = w.x; pos[3 * i + 1] = w.y; pos[3 * i + 2] = w.z;
            }
            const attr = new THREE.BufferAttribute(pos, 3);

            const geom = new THREE.BufferGeometry();
            geom.setAttribute('position', attr);
            geom.setIndex(B.tris);
            const color = colors[flips % 2];
            // Unlit: the piece is a spherical cap in the ball model, so lit
            // shading varies across what is intrinsically a flat plane, and the
            // fan triangulation shows up as radial streaks. A flat fill reads
            // as the totally geodesic surface it actually is.
            group.add(new THREE.Mesh(geom, new THREE.MeshBasicMaterial({
                color, transparent: true, opacity,
                side: THREE.DoubleSide, depthWrite: false,
            })));

            if (showEdges) {
                // Boundary geodesics: these are the pleating lines, where the
                // neighbouring piece hinges away into its own copy of H².
                const eg = new THREE.BufferGeometry();
                eg.setAttribute('position', attr);
                eg.setIndex(B.lines);
                group.add(new THREE.LineSegments(eg, new THREE.LineBasicMaterial({
                    color, transparent: true, opacity: Math.min(1, opacity + 0.35),
                })));
            }
        }
        return transforms.length;
    }

    return {
        update,
        dispose,
        isEnabled: () => enabled,
        setEnabled(v) { enabled = v; group.visible = v; if (!v) dispose(); },
        setOpacity(v) { opacity = v; },
        setEdges(v) { showEdges = v; },
        setDepth(v) { depth = v; },
        setMaxPieces(v) { maxPieces = v; },
        stats: () => ({ gapCount: base?.gapCount ?? 0, vertices: base?.points.length ?? 0 }),
    };
}
