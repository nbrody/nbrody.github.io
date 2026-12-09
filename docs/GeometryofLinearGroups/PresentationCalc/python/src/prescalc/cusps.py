# ── 7c. Vaserstein / Benoist–Oh cusp certificate over number fields (cusps.js) ───────────────

from .arithmetic import Group, InfinitePlace, RationalField, RationalPrime, free_reduce, gp, inverse_word, pdeg
from .zariski import _qcoords, _rank

import cmath
import math
from fractions import Fraction
from time import monotonic
import flint


def vaserstein_applies(F, K, A, S):
    """A splits over the definition field F = k and O_S^× is infinite (S ≠ ∅, or r₁ + r₂ ≥ 2)."""
    if K.degree != F.degree or not A.split:
        return False
    return bool(S) or (not F.is_Q and (F.r1 + F.r2) > 1)


def infinite_order_word(F, G, words, max_words=400):
    """First word in `words` whose matrix has infinite order: exact parabolic (τ = 4), or
    certified |σ(τ) − 2| > 2 at some archimedean place σ via FLINT acb. Returns dict or None."""
    four = 4 if F.is_Q else 4 * F.one
    G_grp = Group(F, G)
    places = [InfinitePlace(F, 0, True, None)] if F.is_Q else F.places_inf
    for idx, w in enumerate(words[:max_words]):
        M = G_grp.eval(w)
        if F.is_scalar(M):
            continue
        t = F.tau(M)
        if t == four:
            return {'index': idx, 'word': tuple(w), 'why': 'parabolic'}
        for pl in places:
            if F.is_Q:
                if abs(Fraction(t) - 2) > 2:
                    return {'index': idx, 'word': tuple(w), 'why': 'loxodromic'}
            else:
                old = flint.ctx.prec
                try:
                    for prec in (128, 512):
                        flint.ctx.prec = prec
                        z = F.acb_of(t, pl, prec) - 2
                        if z.abs_lower() > 2:
                            return {'index': idx, 'word': tuple(w), 'why': 'loxodromic'}
                        if z.abs_upper() <= 2:
                            break
                finally:
                    flint.ctx.prec = old
    return None


def _unbounded_primes_F(F, G):
    """Primes of F where Γ = ⟨G⟩ is unbounded (for standalone cusp_certificate calls)."""
    words = list(G)
    for i in range(len(G)):
        for j in range(i + 1, len(G)):
            words.append(F.mmul(G[i], G[j]))
            words.append(F.mmul(G[i], F.adj(G[j])))
    taus = [F.tau(M) for M in words]
    if F.is_Q:
        ps = set()
        for g in G:
            d = Fraction(F.det(g))
            for n in (abs(d.numerator), d.denominator):
                if n > 1:
                    for q, _ in flint.fmpz(n).factor():
                        ps.add(int(q))
        out = []
        for p in sorted(ps):
            pr = RationalPrime(F, p)
            if any((not F.is_zero(t)) and pr.val(t) < 0 for t in taus):
                out.append(pr)
        return out
    ps = set()
    for g in G:
        ps.update(F.prime_divisors(F.det(g)))
    out = []
    for p in sorted(ps):
        for pr in F.primes_above(p):
            if any((not F.is_zero(t)) and pr.val(t) < 0 for t in taus):
                out.append(pr)
    return out


def cusp_certificate(F, G, S_F=None, place=None, max_elements=40000, seconds=10.0, pool_words=None, collisions=True):
    """Search for a cusp c ∈ P¹(F) whose stabilizer in Γ = ⟨G⟩ contains a lattice of unipotents:
      · S_F = ∅: ℤ-rank of {α^k τ} equals d = [F : ℚ]
      · S_F ≠ ∅: translations alone have rank d (when O_F^× is infinite), or a multiplier α
        generates F over ℚ and every prime in S_F divides some multiplier's support."""
    t0 = monotonic()
    deadline = t0 + seconds
    d = F.degree
    if S_F is None:
        S_F = _unbounded_primes_F(F, G)
    units_inf = (not F.is_Q) and (F.r1 + F.r2 > 1)
    if place is None:
        place = InfinitePlace(F, 0, True, None) if F.is_Q else F.places_inf[F.root_index]

    if F.is_Q:
        ev = lambda x: complex(float(x))
    else:
        z_root = complex(place.value)
        z_pows = [z_root ** k for k in range(d)]

        def ev(x):
            v = gp('lift')(x)
            if pdeg(v) == 0:
                return complex(float(Fraction(str(v))))
            coeffs = gp('Vecrev')(v)
            acc = 0j
            for k, c in enumerate(coeffs):
                acc += float(Fraction(str(c))) * z_pows[k]
            return acc

    def cdiv(a, b):
        q = b.real * b.real + b.imag * b.imag
        return (a * b.conjugate()) / q

    def ckey(z):
        if z is None:
            return 'inf'
        return (round(z.real * 1e6), round(z.imag * 1e6))

    def key_of(M):
        try:
            v = [ev(e) for e in M]
            k = next((i for i, z in enumerate(v) if abs(z) > 1e-9), -1)
            if k < 0 or any(not (math.isfinite(z.real) and math.isfinite(z.imag)) for z in v):
                return F.pkey(M)
            vk = v[k]
            return tuple((round(z.real, 10), round(z.imag, 10)) for z in (cdiv(z, vk) for z in v))
        except Exception:
            return F.pkey(M)

    letters = []
    for i, g in enumerate(G):
        letters.append((g, i + 1))
        letters.append((F.adj(g), -(i + 1)))
    seen_key = {key_of(F.identity)}
    elements = []
    frontier = [(F.identity, -1, ())]
    while frontier and len(elements) < max_elements and monotonic() < deadline:
        nxt = []
        for M0, last, w0 in frontier:
            for idx_l, (lg, sym) in enumerate(letters):
                if last >= 0 and (idx_l ^ 1) == last:
                    continue
                M = F.mmul(M0, lg)
                k = key_of(M)
                if k in seen_key:
                    continue
                seen_key.add(k)
                w = w0 + (sym,)
                elements.append((M, w))
                nxt.append((M, idx_l, w))
                if len(elements) >= max_elements or monotonic() >= deadline:
                    break
            if len(elements) >= max_elements or monotonic() >= deadline:
                break
        frontier = nxt

    if pool_words:
        G_grp = Group(F, G)
        seen_w = {w for _, w in elements}
        for pw in pool_words:
            pw = tuple(pw)
            if not pw or pw in seen_w:
                continue
            seen_w.add(pw)
            M = G_grp.eval(pw)
            k = key_of(M)
            if k not in seen_key:
                seen_key.add(k)
                elements.append((M, pw))

    four = 4 if F.is_Q else 4 * F.one
    two = 2 if F.is_Q else 2 * F.one
    cusps = {}
    by_float = {}

    def exact_cusp_key(x, y):
        return 'inf' if F.is_zero(y) else (Fraction(x / y) if F.is_Q else F.key(x / y))

    def add_cusp_elem(x, y, M, w, is_par):
        ck = exact_cusp_key(x, y)
        c = cusps.get(ck)
        if c is None:
            z = None if F.is_zero(y) else cdiv(ev(x), ev(y))
            c = {'x': x, 'y': y, 'z': z, 'key': ck, 'words': [], 'collisions': 0}
            cusps[ck] = c
            by_float.setdefault(ckey(z), []).append(c)
        c['words'].append((w, M, is_par))

    for M, w in elements:
        if F.is_scalar(M):
            continue
        t = F.tr(M)
        D = F.det(M)
        if F.is_zero(t * t - four * D):
            x, y = (F.one, F.zero) if F.is_zero(M[2]) else (M[0] - M[3], two * M[2])
            add_cusp_elem(x, y, M, w, True)

    def fixed_float(M):
        a, b, c, dd = (ev(e) for e in M)
        if abs(c) < 1e-12:
            return [None, cdiv(b, dd - a) if abs(dd - a) > 1e-15 else None]
        B = dd - a
        disc = B * B + 4.0 * b * c
        sq = cmath.sqrt(disc)
        return [(-B + sq) / (2.0 * c), (-B - sq) / (2.0 * c)]

    # Parabolics from commutators of elements sharing a floating-point fixed point
    by_pt = {}
    for M, w in elements:
        if F.is_scalar(M):
            continue
        for z in fixed_float(M):
            if z is not None and not (math.isfinite(z.real) and math.isfinite(z.imag)):
                continue
            lst = by_pt.setdefault(ckey(z), [])
            if len(lst) < 12:
                lst.append((M, w))
    added_comm = 0
    for lst in by_pt.values():
        if added_comm > 400:
            break
        if len(lst) < 2:
            continue
        A0, w0 = lst[0]
        for B0, w1 in lst[1:]:
            C = F.mmul(F.mmul(A0, B0), F.mmul(F.adj(A0), F.adj(B0)))
            if F.is_scalar(C):
                continue
            t = F.tr(C)
            D = F.det(C)
            if F.is_zero(t * t - four * D):
                x, y = (F.one, F.zero) if F.is_zero(C[2]) else (C[0] - C[3], two * C[2])
                cw = free_reduce(w0 + w1 + inverse_word(w0) + inverse_word(w1))
                add_cusp_elem(x, y, C, cw, True)
                added_comm += 1
                break

    if not cusps:
        return {'found': False, 'S': [pr.label for pr in S_F], 'reason': 'no parabolic element found',
                'elements': len(elements), 'cusps': 0, 'ms': int(1000 * (monotonic() - t0))}

    def conj_at(c, A):
        if F.is_zero(c['y']):
            return A
        h = F.from_entries([F.zero, F.one, -c['y'], c['x']])
        return F.mmul(F.mmul(h, A), F.adj(h))

    def fixes(c, A):
        cx, cy = c['x'], c['y']
        return F.is_zero((A[0] * cx + A[1] * cy) * cy - (A[2] * cx + A[3] * cy) * cx)

    for M, w in elements:
        t = F.tr(M)
        D = F.det(M)
        if F.is_zero(t * t - four * D):
            continue
        for z in fixed_float(M):
            for c in by_float.get(ckey(z), ()):
                if fixes(c, M):
                    c['words'].append((w, M, False))

    # Cusp-orbit collisions modulo a parabolic translation τ
    if collisions:
        G_grp = Group(F, G)
        budget = 2000
        for c in list(cusps.values())[:8]:
            par = next((it for it in c['words'] if it[2]), None)
            if par is None or budget <= 0:
                continue
            B = conj_at(c, par[1])
            tau = B[1] / B[3]
            if F.is_zero(tau):
                continue
            table = {}
            found_c = 0
            for M, w in elements:
                if monotonic() - t0 > seconds * 1.5 or budget <= 0:
                    break
                E = conj_at(c, M)
                if F.is_zero(E[2]):
                    continue
                p_pt = E[0] / E[2]
                r_q = _qcoords(F, p_pt / tau)
                k0 = math.floor(r_q[0])
                key = (r_q[0] - k0,) + tuple(r_q[1:])
                hit = table.get(key)
                if hit is None:
                    table[key] = (w, k0)
                    continue
                s = k0 - hit[1]
                if abs(s) > 64:
                    continue
                pw = par[0]
                pow_par = (pw * (-s)) if s < 0 else (inverse_word(pw) * s)
                cand_w = free_reduce(inverse_word(hit[0]) + pow_par + w)
                Mc = G_grp.eval(cand_w)
                if F.is_scalar(Mc) or not fixes(c, Mc):
                    continue
                t2, D2 = F.tr(Mc), F.det(Mc)
                c['words'].append((cand_w, Mc, F.is_zero(t2 * t2 - four * D2)))
                found_c += 1
                budget -= 1
                if found_c > 400:
                    break
            c['collisions'] = found_c

    Q_f = RationalField()

    def generates_F(alpha):
        vs = []
        cur = F.one
        for _ in range(d):
            vs.append(_qcoords(F, cur))
            cur = cur * alpha
        return _rank(Q_f, vs) == d

    best = None
    if S_F:
        for c in cusps.values():
            trans, mult = [], []
            for w, M, is_par in c['words']:
                B = conj_at(c, M)
                if is_par:
                    trans.append((w, B[1] / B[3]))
                else:
                    mult.append((w, B[0] / B[3]))
            if trans and units_inf:
                rk = _rank(Q_f, [_qcoords(F, tau) for _, tau in trans[:600]])
                if rk == d:
                    return {'found': True, 'd': d, 'rank': d, 'S': [pr.label for pr in S_F],
                            'cusp': str(c['key']), 'parabolic': trans[0][0], 'other': None,
                            'by_translations': True, 'trans': len(trans), 'mult': len(mult),
                            'collisions': c['collisions'], 'elements': len(elements),
                            'cusps': len(cusps), 'ms': int(1000 * (monotonic() - t0))}
                if best is None or rk > best.get('trans_rank', 0):
                    best = dict(best or {}, trans_rank=rk)
            if not trans or not mult:
                if best is None or not best.get('cusp'):
                    best = dict(best or {}, rank=0, cusp=str(c['key']), trans=len(trans), mult=len(mult), covered=0)
                continue
            covered = [None] * len(S_F)
            gen = None
            for w, mv in mult[:300]:
                if gen is None and generates_F(mv):
                    gen = (w, mv)
                for i, pr in enumerate(S_F):
                    if covered[i] is None and (not F.is_zero(mv)) and pr.val(mv) != 0:
                        covered[i] = w
                if gen is not None and all(x is not None for x in covered):
                    break
            n_cov = sum(1 for x in covered if x is not None)
            if best is None or (n_cov + (1 if gen else 0)) > (best.get('covered', 0) + (1 if best.get('gen') else 0)):
                best = {'rank': d if gen else 0, 'cusp': str(c['key']), 'parabolic': trans[0][0],
                        'other': gen[0] if gen else None, 'trans': len(trans), 'mult': len(mult),
                        'covered': n_cov, 'gen': bool(gen)}
            if gen is not None and all(x is not None for x in covered):
                return {'found': True, 'd': d, 'rank': d, 'S': [pr.label for pr in S_F],
                        'cusp': str(c['key']), 'parabolic': trans[0][0], 'other': gen[0],
                        'covering': covered, 'trans': len(trans), 'mult': len(mult),
                        'elements': len(elements), 'cusps': len(cusps), 'ms': int(1000 * (monotonic() - t0))}
        return {'found': False, 'S': [pr.label for pr in S_F],
                'reason': (f"at best cusp, {best['trans']} translations and {best['mult']} multipliers: "
                           f"{'one generates F' if best.get('gen') else 'none generates F'}, "
                           f"{best.get('covered', 0)} of {len(S_F)} primes covered") if best and 'trans' in best else 'no cusp',
                'elements': len(elements), 'cusps': len(cusps), 'best': best, 'ms': int(1000 * (monotonic() - t0))}

    # S_F is empty: check rank of {α^k τ}
    for c in cusps.values():
        trans, mult = [], []
        for w, M, is_par in c['words']:
            B = conj_at(c, M)
            if is_par:
                trans.append((w, B[1] / B[3]))
            else:
                mult.append((w, B[0] / B[3]))
        if not trans:
            continue
        vecs = []
        for _, tau in trans[:40]:
            vecs.append(_qcoords(F, tau))
            for _, mv in mult[:6]:
                cur = tau
                for _ in range(1, d):
                    cur = cur * mv
                    vecs.append(_qcoords(F, cur))
        rk = _rank(Q_f, vecs)
        if best is None or rk > best.get('rank', 0):
            best = {'rank': rk, 'cusp': str(c['key']), 'parabolic': trans[0][0],
                    'other': mult[0][0] if mult else None, 'trans': len(trans), 'mult': len(mult)}
        if rk == d:
            break
    if best and best.get('rank') == d:
        return {'found': True, 'd': d, 'S': [], **best, 'elements': len(elements),
                'cusps': len(cusps), 'ms': int(1000 * (monotonic() - t0))}
    return {'found': False, 'S': [],
            'reason': f"unipotents at cusps found have rank {best['rank']} < {d}" if best else 'no cusp with a translation',
            'elements': len(elements), 'cusps': len(cusps), 'best': best, 'ms': int(1000 * (monotonic() - t0))}


def cusp_certificate_pool(F, G, pool_words, S_F=None, place=None, max_elements=20000, seconds=10.0):
    return cusp_certificate(F, G, S_F=S_F, place=place, max_elements=max_elements,
                            seconds=seconds, pool_words=pool_words)
