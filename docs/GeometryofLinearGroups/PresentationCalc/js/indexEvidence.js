// Serre, Le problème des groupes de congruence pour SL2, §2.
// With a finite prime inverted in Q the SL2 congruence kernel is trivial.
// For Γ already proved finite index, apply this to the inverse image of
// Γ ∩ PSL2 in SL2. The joint closure also records the determinant classes.
// Its exact index therefore gives [Λ : Γ]. No conclusion from Δ alone.
export function rationalCspIndex(degree, primes, finiteIndex, closure) {
    if (degree !== 1 || !primes?.length || !finiteIndex || closure?.status !== 'exact') return null;
    return Number.isSafeInteger(closure.index) && closure.index > 0 ? closure.index : null;
}

export function databaseCspIndex(r) {
    const s = r.sarith;
    if (s?.index != null || s?.kernelIndex > 1 || s?.quaternion || s?.ring) return null;
    return rationalCspIndex(r.degree, s?.S, r.verdict === 'sarith' && ['cusp', 'covered'].includes(s?.status),
        r.congruenceClosure);
}
