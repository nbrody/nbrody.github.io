import { databaseCspIndex } from '../js/indexEvidence.js';

// Congruence data concerns Δ, a supergroup of Γ. Even a complete
// computation of Δ alone does not prove how many cosets Γ has.
export function indexValue(r, p, kind = 'group') {
    const c = r.congruenceClosure;
    if (kind === 'closure') return c?.status === 'exact' ? c.index : null;
    if (kind === 'bound') return ['exact', 'lower'].includes(c?.status) ? c.index : null;
    // a discrete Γ proved arithmetic (js/discreteLattice.js): Λ = PGL₂(ℤ), up to conjugacy
    if (r.lattice?.kind === 'arith') return (r.lattice.kernelIndex > 1) === (kind === 'intersection') ? r.lattice.index : null;
    if (r.verdict !== 'sarith') return null;
    const s = r.sarith;
    const inferred = databaseCspIndex(r);
    if (inferred != null) return kind === 'group' ? inferred : null;
    const table = p?.pres;
    const proof = s?.index != null ? s :
        table && !table.error && table.tableFrom === 'coset enumeration' ? table : null;
    if (!proof || (proof.kernelIndex > 1) !== (kind === 'intersection')) return null;
    return proof.index ?? null;
}

export function verifiedPresentation(r, p) {
    const t = p?.pres;
    if (!t || t.error) return false;
    if (t.route === 'indexed') {
        const kind = t.kernelIndex > 1 ? 'intersection' : 'group';
        return t.index > 0 && indexValue(r, p, kind) === t.index;
    }
    return t.tableFrom !== 'congruence' || (t.index != null && indexValue(r, p) === t.index);
}
