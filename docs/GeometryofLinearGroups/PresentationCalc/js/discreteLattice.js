/**
 * For a database record over ℚ, Zariski dense and discrete at a place: is Γ arithmetic, or of infinite
 * index in the arithmetic group Λ of its closure? (The page's discreteArith in main.js, for a record.)
 *
 *   · S ≠ ∅ (the primes where Γ is unbounded): Λ is an irreducible lattice in
 *     PGL₂(ℝ) × ∏_{p∈S} PGL₂(ℚ_p), so by strong approximation every subgroup of finite index is dense
 *     in each factor. Γ is discrete in one, so [Λ : Γ] = ∞. When Poincaré verifies finite area,
 *     Γ is a lattice in PGL₂(ℝ) all the same, a non-arithmetic one (Takeuchi).
 *   · S = ∅: Γ is bounded at every prime. Its subgroup K of even valuations (index `kernelIndex`; all
 *     of Γ when every determinant is a square times a unit) is conjugate into PGL₂(ℤ), and Stallings
 *     folding there gives [PGL₂(ℤ) : K] exactly, finite or infinite.
 *
 * Returns { kind: 'arith', index, kernelIndex } | { kind: 'infinite', lattice, method }, or null when it
 * does not apply.
 */
import { reduceToLambda } from './sarithIndex.js';
import { foldPGL2Z } from './stallings.js';

export function discreteLattice(r) {
    if (r.degree !== 1 || r.verdict !== 'discrete' || r.closure?.kind !== 'dense' || !Array.isArray(r.arith?.S)) return null;
    const disc = (r.places || []).filter((p) => p.status === 'discrete');
    if (!disc.length) return null;
    if (r.arith.S.length) {
        const lattice = disc.some((p) => p.kind === 'real' && p.finiteArea === true && /, finite area/.test(p.headline || ''));
        return { kind: 'infinite', method: 'irreducible', lattice };
    }
    const R = reduceToLambda(r.descended?.mats || r.mats || r.g, []);
    if (!R) return null;
    const F = foldPGL2Z(R.kernelGens), st = F.stats();
    if (!st.finiteIndex) return { kind: 'infinite', method: 'folding', lattice: false };
    return { kind: 'arith', index: st.vertices * (F.h0 ? 1 : 2), kernelIndex: R.reps.size };
}
