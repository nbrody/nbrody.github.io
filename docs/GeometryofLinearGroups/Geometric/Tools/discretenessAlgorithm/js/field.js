/**
 * field.js — the field of definition of Γ = ⟨g₁, …, g_r⟩ ⊂ PGL₂(ℚ̄) and its places.
 *
 * poincare's reader (expr.js) puts the entries in a tower K of number fields
 * with one chosen embedding K ↪ ℂ. K is often larger than it need be: in PGL₂
 * a matrix is only defined up to a scalar, and the user may have adjoined
 * numbers the entries do not use. So each generator is divided by its first
 * nonzero entry, and
 *
 *     F = ℚ(entries of the normalized generators)
 *
 * is the smallest field with Γ ⊂ PGL₂(F). Discreteness at a place of K is
 * discreteness at the place of F below it (PGL₂(F_v) is closed in PGL₂(K_w)),
 * so the places of F are the ones to test, each once.
 *
 * F is written as ℚ(w) for a primitive element w with a monic integral
 * minimal polynomial f, chosen among the entries and small combinations of
 * them so that f has small coefficients. Then
 *
 *   • the places at ∞ are the roots of f: one per real root, one per pair of
 *     complex conjugate roots (a conjugate group is a mirror image);
 *   • the finite places are the primes 𝔭 of F. Only finitely many can see Γ
 *     unbounded: those dividing a denominator of a coordinate of an entry, or
 *     the norm of a determinant (see `candidateNumbers`).
 *
 * Everything here is exact (Frac / TElem); only the roots of f are floats,
 * and they serve only to name the embeddings.
 */
import { Frac } from '../../Kleinian/poincare/js/exact.js';
import { complexRoots, sortRoots, nearestIndex } from '../../Kleinian/poincare/js/tower.js';

import { normalizeMat, primitiveElement, clearDenominators } from '../../../../assets/js/hyperbolic/projectiveField.js';
export { normalizeMat, primitiveElement };
export { integralize } from '../../../../assets/js/hyperbolic/projectiveField.js';

const F0 = new Frac(0n), F1 = new Frac(1n);
const babs = (x) => (x < 0n ? -x : x);

// ---------------- formatting ----------------

const fracTex = (c) => (c.q === 1n ? `${babs(c.p)}` : `\\frac{${babs(c.p)}}{${c.q}}`);
const fracSrc = (c) => (c.q === 1n ? `${babs(c.p)}` : `${babs(c.p)}/${c.q}`);

/**
 * Σ a_i w^i, highest power first, as
 *   'tex'  LaTeX for MathJax and MathQuill (read back by poincare's expr.js
 *          and by trees' latexToPlain): \frac{1}{2}w^{2} - 3w + 1
 *   'src'  plain text for ringEngine's parser: 1/2*w^2-3*w+1
 */
export function polyInW(coeffs, mode = 'tex', w = 'w') {
    const parts = [];
    for (let i = coeffs.length - 1; i >= 0; i--) {
        const c = coeffs[i];
        if (!c || c.isZero()) continue;
        const neg = c.p < 0n;
        const one = c.p === 1n || c.p === -1n;
        const mono = i === 0 ? '' : i === 1 ? w : mode === 'tex' ? `${w}^{${i}}` : `${w}^${i}`;
        let body;
        if (!mono) body = mode === 'tex' ? fracTex(c) : fracSrc(c);
        else if (one && c.q === 1n) body = mono;
        else body = mode === 'tex' ? `${fracTex(c)}${mono}` : `${fracSrc(c)}*${mono}`;
        if (!parts.length) parts.push(neg ? `-${body}` : body);
        else parts.push(neg ? ` - ${body}` : ` + ${body}`);
    }
    const s = parts.join('') || '0';
    return mode === 'src' ? s.replace(/ /g, '') : s;
}

/** The integral polynomial f(w) (BigInt, low → high) as LaTeX or source. */
export function intPolyString(poly, mode = 'tex', w = 'w') {
    return polyInW(poly.map((c) => new Frac(c)), mode, w);
}

// ---------------- norms ----------------

/** x·y mod f in the power basis (Frac[], length n). */
function mulMod(x, y, f) {
    const n = f.length - 1;
    const r = new Array(2 * n - 1).fill(F0);
    for (let i = 0; i < n; i++) {
        if (x[i].isZero()) continue;
        for (let j = 0; j < n; j++) if (!y[j].isZero()) r[i + j] = r[i + j].add(x[i].mul(y[j]));
    }
    for (let t = 2 * n - 2; t >= n; t--) {
        const c = r[t];
        if (c.isZero()) continue;
        for (let j = 0; j < n; j++) r[t - n + j] = r[t - n + j].sub(c.mul(new Frac(f[j])));
    }
    return r.slice(0, n);
}

/** Determinant of a square Frac matrix (fraction-free enough for small n). */
function detFrac(M) {
    const n = M.length;
    const A = M.map((r) => r.slice());
    let det = F1;
    for (let c = 0; c < n; c++) {
        let piv = c;
        while (piv < n && A[piv][c].isZero()) piv++;
        if (piv === n) return F0;
        if (piv !== c) { [A[c], A[piv]] = [A[piv], A[c]]; det = det.neg(); }
        det = det.mul(A[c][c]);
        const inv = F1.div(A[c][c]);
        for (let r = c + 1; r < n; r++) {
            if (A[r][c].isZero()) continue;
            const f = A[r][c].mul(inv);
            for (let k = c; k < n; k++) A[r][k] = A[r][k].sub(f.mul(A[c][k]));
        }
    }
    return det;
}

/** N_{F/ℚ}(x) for x = Σ x_i w^i, f the monic integral minimal polynomial of w. */
export function normQ(x, f) {
    const n = f.length - 1;
    if (n === 1) return x[0];
    const cols = [];
    const unit = (j) => { const u = new Array(n).fill(F0); u[j] = F1; return u; };
    for (let j = 0; j < n; j++) cols.push(mulMod(x, unit(j), f));
    // matrix of multiplication by x: column j is x·w^j
    const M = Array.from({ length: n }, (_, i) => cols.map((col) => col[i]));
    return detFrac(M);
}

// ---------------- the model ----------------

/**
 * Everything the places need, from poincare's exact context { field, gens }.
 *
 *   degree, poly (f, BigInt[]), polyTex, polySrc
 *   mats: per generator, its entries in F as { coeffs, tex, src }: the
 *         entries as given when they lie in F, else the normalized ones
 *         with denominators cleared (the same element of PGL₂(F))
 *   roots: the embeddings of F (sorted as the root picker shows them)
 *   defaultIndex: the root that the user's embedding of K restricts to
 *   arch: the places at ∞ (one per real root, one per conjugate pair)
 *   numbers: integers whose prime factors include every prime where Γ may
 *            be unbounded (as decimal strings; factored by the worker)
 */
export function fieldModel(exactCtx) {
    const gens = exactCtx.gens.map(normalizeMat);
    const entries = gens.flatMap((M) => [M.a, M.b, M.c, M.d]);
    const K = exactCtx.field;
    const levelGens = [];
    for (let k = 1; k <= (K.height || 0); k++) levelGens.push(K.gen(k));
    const prim = primitiveElement(entries, levelGens);
    const { degree, poly } = prim;
    const mats = exactCtx.gens.map((M, g) => {
        let cs;
        try { cs = [M.a, M.b, M.c, M.d].map((x) => prim.coords(x)); }
        catch (e) { cs = clearDenominators([gens[g].a, gens[g].b, gens[g].c, gens[g].d].map((x) => prim.coords(x))); }
        return cs.map((coeffs) => ({ coeffs, tex: polyInW(coeffs, 'tex'), src: polyInW(coeffs, 'src') }));
    });

    // embeddings
    let roots = [{ re: 0, im: 0 }], defaultIndex = 0;
    if (degree > 1) {
        roots = sortRoots(complexRoots(poly.map((c) => ({ re: Number(c), im: 0 }))));
        const t = prim.theta.embed();
        const D = Number(prim.D);
        defaultIndex = nearestIndex(roots, { re: t.re * D, im: t.im * D });
    }
    const arch = [];
    const scale = Math.max(1, ...roots.map((r) => Math.hypot(r.re, r.im)));
    const used = new Set();
    roots.forEach((r, i) => {
        if (used.has(i)) return;
        if (r.im === 0) {
            used.add(i);
            arch.push({ kind: 'real', rootIndex: i, root: r, conjIndex: i });
            return;
        }
        // the conjugate root
        let j = -1, bd = Infinity;
        roots.forEach((s, k) => {
            if (k === i || used.has(k)) return;
            const d = Math.hypot(s.re - r.re, s.im + r.im);
            if (d < bd) { bd = d; j = k; }
        });
        used.add(i); if (j >= 0) used.add(j);
        // represent the pair by the user's embedding, else by Im > 0
        let rep = i;
        if (j >= 0 && (j === defaultIndex || (i !== defaultIndex && roots[j].im > roots[i].im))) rep = j;
        arch.push({ kind: 'complex', rootIndex: rep, root: roots[rep], conjIndex: rep === i ? j : i });
    });
    arch.forEach((a, k) => {
        a.isDefault = a.rootIndex === defaultIndex || a.conjIndex === defaultIndex;
        a.index = k;
    });
    // the user's embedding first
    arch.sort((x, y) => (y.isDefault - x.isDefault) || (x.index - y.index));
    arch.forEach((a, k) => { a.key = `inf${k + 1}`; a.n = k + 1; });

    // primes where Γ may be unbounded
    const numbers = new Set();
    const add = (b) => { b = babs(b); if (b > 1n) numbers.add(b.toString()); };
    for (const m of mats) {
        for (const e of m) for (const c of e.coeffs) add(c.q);
        const n = poly.length - 1;
        const pad = (x) => { const y = x.slice(); while (y.length < n) y.push(F0); return y; };
        const [a, b, c, d] = m.map((e) => pad(e.coeffs));
        const ad = mulMod(a, d, poly), bc = mulMod(b, c, poly);
        const N = normQ(ad.map((t, i) => t.sub(bc[i])), poly);
        add(N.p); add(N.q);
    }

    return {
        degree, D: prim.D, poly,
        polyTex: degree > 1 ? intPolyString(poly, 'tex') : '',
        polySrc: degree > 1 ? intPolyString(poly, 'src') : '',
        mats, roots, defaultIndex, arch,
        signature: [arch.filter((a) => a.kind === 'real').length, arch.filter((a) => a.kind === 'complex').length],
        numbers: [...numbers],
    };
}

// ---------------- states for the two tools ----------------

/**
 * poincare's input state for the place at ∞ given by root `root` of f: one
 * root row w and the normalized entries as polynomials in w. (For the user's
 * own embedding the page passes the user's state instead.)
 */
export function poincareStateFor(model, root) {
    const mats = model.mats.map((m) => m.map((e) => e.tex));
    const consts = model.degree > 1 ? [{ name: 'w', poly: model.polyTex, near: { re: root.re, im: root.im } }] : [];
    return { mats, anti: mats.map(() => false), consts };
}
