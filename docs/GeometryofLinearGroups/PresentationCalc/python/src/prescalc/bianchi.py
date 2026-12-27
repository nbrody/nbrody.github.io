# ── 7d. Coset enumeration in PGL₂(O[1/S]) over Euclidean Bianchi rings (bianchi.js) ───────

# O = ℤ[w] with w² = p·w + q
from fractions import Fraction
from time import monotonic

from .arithmetic import free_reduce, gp, phi
from .cgt import coset_index, subgroup_presentation
from .sarith_q_orbits import _log2_big, flash_words

_BIANCHI_RINGS = {
    1: dict(p=0, q=-1, poly='w^2+1', rpoly='x^2+1', name='ℤ[i]'),
    2: dict(p=0, q=-2, poly='w^2+2', rpoly='x^2+2', name='ℤ[√−2]'),
    3: dict(p=1, q=-1, poly='w^2-w+1', rpoly='x^2-x+1', name='ℤ[ω]'),
}


def _o_add(x, y):
    return (x[0] + y[0], x[1] + y[1])


def _o_sub(x, y):
    return (x[0] - y[0], x[1] - y[1])


def _o_neg(x):
    return (-x[0], -x[1])


def _o_is_zero(x):
    return x[0] == 0 and x[1] == 0


def _o_mul(d, x, y):
    r = _BIANCHI_RINGS[d]
    return (
        x[0] * y[0] + r['q'] * x[1] * y[1],
        x[0] * y[1] + x[1] * y[0] + r['p'] * x[1] * y[1],
    )


def _o_conj(d, x):
    p = _BIANCHI_RINGS[d]['p']
    return (x[0] + p * x[1], -x[1])


def _o_norm(d, x):
    return _o_mul(d, x, _o_conj(d, x))[0]


def _o_divmod(d, a, g):
    num = _o_mul(d, a, _o_conj(d, g))
    N = _o_norm(d, g)
    x0, y0 = num[0] // N, num[1] // N
    best = None
    for dx in (0, 1):
        for dy in (0, 1):
            k = (x0 + dx, y0 + dy)
            r = _o_sub(a, _o_mul(d, k, g))
            n = _o_norm(d, r)
            if best is None or n < best[2]:
                best = (k, r, n)
    return best  # (k, r, N(r))


def _o_div_exact(d, x, y):
    num = _o_mul(d, x, _o_conj(d, y))
    N = _o_norm(d, y)
    if num[0] % N != 0 or num[1] % N != 0:
        return None
    return (num[0] // N, num[1] // N)


def _o_gcd(d, x, y):
    while not _o_is_zero(y):
        x, y = y, _o_divmod(d, x, y)[1]
    return x


def _o_mm(d, A, B):
    return (
        _o_add(_o_mul(d, A[0], B[0]), _o_mul(d, A[1], B[2])),
        _o_add(_o_mul(d, A[0], B[1]), _o_mul(d, A[1], B[3])),
        _o_add(_o_mul(d, A[2], B[0]), _o_mul(d, A[3], B[2])),
        _o_add(_o_mul(d, A[2], B[1]), _o_mul(d, A[3], B[3])),
    )


def _o_adj(A):
    return (A[3], _o_neg(A[1]), _o_neg(A[2]), A[0])


def _o_det(d, A):
    return _o_sub(_o_mul(d, A[0], A[3]), _o_mul(d, A[1], A[2]))


def _o_is_scalar(A):
    return _o_is_zero(A[1]) and _o_is_zero(A[2]) and A[0] == A[3]


def _o_proj_eq(d, A, B):
    k = next((i for i, e in enumerate(A) if not _o_is_zero(e)), -1)
    if k < 0 or _o_is_zero(B[k]):
        return False
    return all(_o_mul(d, A[i], B[k]) == _o_mul(d, B[i], A[k]) for i in range(4))


def _o_primitive(d, A):
    g = (0, 0)
    for e in A:
        g = _o_gcd(d, e, g)
    if _o_is_zero(g):
        return tuple(A)
    return tuple(_o_div_exact(d, e, g) for e in A)


def _bianchi_units(d):
    all_u = []
    for a in range(-2, 3):
        for b in range(-2, 3):
            if _o_norm(d, (a, b)) == 1:
                all_u.append((a, b))
    sq = [any(_o_mul(d, v, v) == u for v in all_u) for u in all_u]
    return all_u, sq


def _prime_text(x):
    a, b = x
    if b == 0:
        return str(a)
    bw = 'w' if b == 1 else ('−w' if b == -1 else f'{"−" if b < 0 else ""}{abs(b)}w')
    if a == 0:
        return bw
    return f'{a}{"+" if b > 0 else ""}{bw}'


def bianchi_ring(F):
    """If F is ℚ(√−1), ℚ(√−2), or ℚ(√−3), return conversion descriptor to O = ℤ[w]; else None."""
    if F.is_Q or F.degree != 2:
        return None
    disc = int(gp('nfdisc')(F.Q))
    d = {(-4): 1, (-8): 2, (-3): 3}.get(disc)
    if d is None:
        return None
    rpoly = _BIANCHI_RINGS[d]['rpoly']
    roots = list(gp('nfroots')(F.nf, rpoly))
    if not roots:
        return None
    # pick the root w_ring = c0 + c1*y with c1 > 0 if possible (preserves standard orientation)
    parsed = []
    for r in roots:
        lr = gp('lift')(r)
        c0 = Fraction(str(gp('polcoeff')(lr, 0, 'y')))
        c1 = Fraction(str(gp('polcoeff')(lr, 1, 'y')))
        parsed.append((c0, c1, gp('Mod')(lr, F.Q)))
    chosen = next((t for t in parsed if t[1] > 0), parsed[0])
    c0, c1, w_in_F = chosen

    def el_to_q(e):
        lf = gp('lift')(e)
        x0 = Fraction(str(gp('polcoeff')(lf, 0, 'y')))
        x1 = Fraction(str(gp('polcoeff')(lf, 1, 'y')))
        # x = x0 + x1*y; w_ring = c0 + c1*y => y = (w_ring - c0)/c1
        return (x0 - x1 * c0 / c1, x1 / c1)

    def mat_to_O(M):
        from math import lcm
        qs = [el_to_q(e) for e in F.entries(M)]
        L = 1
        for a, b in qs:
            L = lcm(L, a.denominator, b.denominator)
        A = tuple((int(a * L), int(b * L)) for a, b in qs)
        return _o_primitive(d, A)

    def el_from_O(ab):
        return int(ab[0]) * F.one + int(ab[1]) * w_in_F

    def mat_from_O(A):
        return F.from_entries([el_from_O(e) for e in A])

    return dict(
        d=d,
        name=_BIANCHI_RINGS[d]['name'],
        w_in_F=w_in_F,
        el_to_q=el_to_q,
        mat_to_O=mat_to_O,
        el_from_O=el_from_O,
        mat_from_O=mat_from_O,
    )


# PSL₂(O) generators and Poincaré relators (1-based signed generators)
_BIANCHI_GENS = {
    1: dict(
        mats=[
            ((0, 0), (-1, 0), (1, 0), (0, 0)),
            ((1, 0), (1, 0), (0, 0), (1, 0)),
            ((1, 0), (0, 1), (0, 0), (1, 0)),
            ((0, -1), (0, 0), (0, 0), (0, 1)),
        ],
        rels=[
            ([-1], 2), ([-4], 2), ([-4, -1], 2), ([2, -4], 2), ([3, -4], 2),
            ([-4, -4, -1, -1], 1), ([4, 2, -4, 2], 1), ([3, 2, -4], 2),
            ([3, -4, 3, -4, -1, -1], 1), ([2, -1], 3), ([3, -4, -1], 3),
        ],
    ),
    2: dict(
        mats=[
            ((0, 0), (-1, 0), (1, 0), (0, 0)),
            ((1, 0), (1, 0), (0, 0), (1, 0)),
            ((1, 0), (0, 1), (0, 0), (1, 0)),
        ],
        rels=[
            ([-1], 2), ([3, 2, -3, -2], 1), ([3, -1, -1, -3, -1, -1], 1),
            ([2, -1], 3), ([-1, -3, -2, 3, 2, -1], 1), ([3, -1, -3, -1], 2),
            ([3, -1, -3, -2], 3),
        ],
    ),
    3: dict(
        mats=[
            ((0, 0), (-1, 0), (1, 0), (0, 0)),
            ((1, 0), (1, 0), (0, 0), (1, 0)),
            ((1, 0), (0, 1), (0, 0), (1, 0)),
            ((0, 1), (0, 0), (0, 0), (1, -1)),
        ],
        rels=[
            ([-1], 2), ([-4], 3), ([-4, -1], 2), ([-3, -4, -2, 4], 1),
            ([-4, -3, -4, -2, -4], 1), ([2, 4], 3), ([3, 4], 3), ([3, 4, -1], 3),
        ],
    ),
}

_BIANCHI_PGL = {
    1: dict(
        e=((0, 1), (0, 0), (0, 0), (1, 0)),
        rels=[
            ([-4], 2), ([-4, -5, -5], 1), ([-4, -1], 2), ([-5, -1], 2),
            ([2, -4], 2), ([-5], 4), ([-2, 5, -3, -5], 1), ([-5, -1, -4, -1, -5], 1),
            ([3, -5, 2, -4, -5], 1), ([2, -1], 3), ([3, -5], 4),
        ],
    ),
    2: dict(
        e=((-1, 0), (0, 0), (0, 0), (1, 0)),
        rels=[
            ([-1], 2), ([-4], 2), ([-4, -1], 2), ([2, -4], 2), ([3, -4], 2),
            ([-4, -4, -1, -1], 1), ([4, 2, -4, 2], 1), ([3, 2, -4], 2),
            ([3, -4, 3, -4, -1, -1], 1), ([3, 2, -4, 3, -4, -2], 1), ([2, -1], 3), ([3, -4, -1], 4),
        ],
    ),
    3: dict(
        e=((-1, 0), (0, 0), (0, 0), (1, 0)),
        rels=[
            ([-4, -1], 2), ([3, -5], 2), ([4, 4, -1, -4, -1], 1), ([-4, -3, -4, -2, -4], 1),
            ([4, 4, 5, 4, 5], 1), ([-5, 4, -1], 2), ([2, 4, 3, -5, -5, -4], 1), ([2, 4], 3),
            ([-1, -5, 4, -1, 4, 5], 1), ([-3, -4, -2, -5, -4, -5, -4], 1),
            ([3, -5, 3, 4, -1, -5, 4, -1], 1), ([3, 4, -1], 3), ([-5, -4], 6),
        ],
    ),
}


def _signed_rels(specs):
    return [tuple(enc) * m for enc, m in specs]


def _pgl_mats(d):
    return list(_BIANCHI_GENS[d]['mats']) + [_BIANCHI_PGL[d]['e']]


def _eval_word_O(d, gens, w):
    M = ((1, 0), (0, 0), (0, 0), (1, 0))
    for s in w:
        g = gens[abs(s) - 1]
        M = _o_mm(d, M, g if s > 0 else _o_adj(g))
    return M


def bianchi_word(d, A0, max_length=200000):
    """Word in PSL₂(O) generators (1-based signed) for A0 ∈ SL₂(O) up to sign; or None."""
    G = _BIANCHI_GENS[d]['mats']
    A = tuple(A0)
    applied = []  # 1-based signed: apply left by s

    def apply(s, n=1):
        if n > max_length or len(applied) + n > max_length:
            return False
        nonlocal A
        M = G[abs(s) - 1] if s > 0 else _o_adj(G[abs(s) - 1])
        for _ in range(n):
            A = _o_mm(d, M, A)
            applied.append(s)
        return True

    def power(gen_idx, m):
        return apply(gen_idx + 1, m) if m >= 0 else apply(-(gen_idx + 1), -m)

    guard = 0
    while not _o_is_zero(A[2]):
        guard += 1
        if guard > 4000:
            return None
        k = _o_divmod(d, A[0], A[2])[0]
        if not power(1, -k[0]) or not power(2, -k[1]):
            return None
        if not apply(1):
            return None

    ONE, NEG_ONE = (1, 0), (-1, 0)
    if A[0] != ONE and A[0] != NEG_ONE:
        if len(G) < 4:
            return None
        L = ONE
        j = 0
        while j < 12 and L != A[0] and L != _o_neg(A[0]):
            L = _o_mul(d, L, G[3][0])
            j += 1
        if j >= 12:
            return None
        if not apply(-4, j):
            return None

    b = _o_div_exact(d, A[1], A[0])
    if b is None:
        return None
    if abs(b[0]) + abs(b[1]) + len(applied) > max_length:
        return None
    tail = ([2] * b[0] if b[0] >= 0 else [-2] * (-b[0])) + ([3] * b[1] if b[1] >= 0 else [-3] * (-b[1]))
    word = tuple([-x for x in applied] + tail)
    M = _eval_word_O(d, G, word)
    if not _o_proj_eq(d, M, A0):
        raise RuntimeError('internal: bianchi_word does not multiply back to its matrix')
    return word


def pgl_word(d, A0, max_length=200000):
    """Word in PGL₂(O) generators (1-based signed) for A0 ∈ PGL₂(O); or None."""
    all_u, sq = _bianchi_units(d)
    A = _o_primitive(d, A0)
    dt = _o_det(d, A)
    k = next((i for i, u in enumerate(all_u) if u == dt), -1)
    if k < 0:
        return None
    nE = len(_BIANCHI_GENS[d]['mats']) + 1  # 1-based index of e
    prefix = ()
    if not sq[k]:
        A = _o_mm(d, _o_adj(_BIANCHI_PGL[d]['e']), A)
        prefix = (nE,)
    dt = _o_det(d, A)
    r = next(u for u in all_u if _o_mul(d, u, u) == dt)
    ri = next(u for u in all_u if _o_mul(d, u, r) == (1, 0))
    scaled = tuple(_o_mul(d, e, ri) for e in A)
    w = bianchi_word(d, scaled, max_length)
    return None if w is None else prefix + w


def _o_residues(d, pi):
    q = _o_norm(d, pi)
    divides = lambda x: _o_div_exact(d, x, pi) is not None
    is_prime_norm = q > 1 and all(q % f != 0 for f in range(2, int(q ** 0.5) + 1))
    if is_prime_norm:
        r = 0
        while not divides(_o_sub((0, 1), (r, 0))):
            r += 1
        to_idx = lambda x: (x[0] + x[1] * r) % q
        from_idx = lambda k: (k, 0)
        size = q
        qq = q
        inv = lambda x: (pow(to_idx(x), qq - 2, qq), 0)
    else:
        p = abs(pi[0])
        if pi[1] != 0:
            raise ValueError('internal: prime of composite norm is not rational')
        to_idx = lambda x: (x[0] % p) + p * (x[1] % p)
        from_idx = lambda k: (k % p, k // p)
        size = p * p
        qq = p
        inv = lambda x: _o_mul(d, _o_conj(d, x), (pow(_o_norm(d, x) % qq, qq - 2, qq), 0))
    return dict(q=size, divides=divides, to_idx=to_idx, from_idx=from_idx, inv=inv)


def _o_valuation(d, x, pi):
    v = 0
    y = x
    while True:
        z = _o_div_exact(d, y, pi)
        if z is None:
            return v
        y = z
        v += 1


def presentation_PGL2OS(d, S):
    """Bass–Serre presentation of PGL₂(O[1/S]) on signed 1-based generators."""
    P = dict(
        d=d,
        primes=[],
        gens=_pgl_mats(d),
        relators=_signed_rels(_BIANCHI_PGL[d]['rels']),
    )
    ONE = (1, 0)
    ZERO = (0, 0)
    for pi in S:
        W = (ZERO, ONE, pi, ZERO)
        n = len(P['gens'])
        w_gen = n + 1  # 1-based generator for W
        res = _o_residues(d, pi)
        q = res['q']

        def vec(t):
            return (ONE, ZERO) if t == q else (res['from_idx'](t), ONE)

        def act(G, t):
            v0, v1 = vec(t)
            x = _o_add(_o_mul(d, G[0], v0), _o_mul(d, G[1], v1))
            y = _o_add(_o_mul(d, G[2], v0), _o_mul(d, G[3], v1))
            return q if res['divides'](y) else res['to_idx'](_o_mul(d, x, res['inv'](y)))

        syms = [s for g in range(1, n + 1) for s in (g, -g)]
        base = q
        word_map = {base: ()}
        queue = [base]
        for t in queue:
            for s in syms:
                M = P['gens'][s - 1] if s > 0 else _o_adj(P['gens'][-s - 1])
                s2 = act(M, t)
                if s2 not in word_map:
                    word_map[s2] = (s,) + word_map[t]
                    queue.append(s2)
        if len(word_map) != q + 1:
            raise RuntimeError(f'not transitive on P¹(O/π) ({len(word_map)} of {q + 1})')

        schreier = []
        seen = set()
        for t, ut in word_map.items():
            for s in syms:
                M = P['gens'][s - 1] if s > 0 else _o_adj(P['gens'][-s - 1])
                t2 = act(M, t)
                sw = free_reduce(tuple(-x for x in reversed(word_map[t2])) + (s,) + ut)
                if not sw or sw in seen:
                    continue
                seen.add(sw)
                Sm = _eval_word_O(d, P['gens'], sw)
                if act(Sm, base) != base:
                    raise RuntimeError('internal: Schreier generator moves base point')
                schreier.append((sw, Sm))
        schreier.sort(key=lambda item: len(item[0]))
        chosen = schreier
        lo, hi = 1, len(schreier)
        # First try a quick pass to find the minimal generating prefix
        for k in range(1, len(schreier) + 1):
            idx, _ = coset_index(n, P['relators'], [sw for sw, _ in schreier[:k]], max_cosets=2000, seconds=0.15)
            if idx == q + 1:
                chosen = schreier[:k]
                break
        else:
            # Binary search with full budget if needed
            while lo < hi:
                mid = (lo + hi) // 2
                idx, _ = coset_index(n, P['relators'], [sw for sw, _ in schreier[:mid]], max_cosets=40000, seconds=1.5)
                if idx == q + 1:
                    hi = mid
                else:
                    lo = mid + 1
            chosen = schreier[:lo]
        new_rels = [(w_gen, w_gen)]
        for sw, Sm in chosen:
            phi = _o_primitive(d, _o_mm(d, _o_mm(d, W, Sm), _o_adj(W)))
            pw = word_in_PGL2OS(phi, P)
            new_rels.append((w_gen,) + sw + (-w_gen,) + tuple(-x for x in reversed(pw)))
        P['primes'].append(pi)
        P['gens'].append(W)
        P['relators'].extend(new_rels)
    return P


def word_in_PGL2OS(M0, P):
    """M0 ∈ PGL₂(O[1/S]) as a signed 1-based word in P['gens'], verified."""
    d = P['d']
    M = _o_primitive(d, M0)
    word = []
    n_base = len(_pgl_mats(d))
    ONE, ZERO = (1, 0), (0, 0)
    for i, pi in enumerate(P['primes']):
        res = _o_residues(d, pi)
        w_gen = n_base + i + 1
        W = P['gens'][n_base + i]
        for k in range(_o_valuation(d, _o_det(d, M), pi), 0, -1):
            col = (M[0], M[2]) if (not res['divides'](M[0]) or not res['divides'](M[2])) else (M[1], M[3])
            if not res['divides'](col[0]):
                h = (ONE, ZERO, _o_mul(d, col[1], res['inv'](col[0])), ONE)
            else:
                h = (ZERO, ONE, ONE, ZERO)
            hw = pgl_word(d, h)
            if hw is None:
                raise RuntimeError('internal: no word for tree step')
            word.extend(hw)
            word.append(w_gen)
            nxt = _o_primitive(d, _o_mm(d, _o_mm(d, _o_adj(W), _o_adj(h)), M))
            if _o_valuation(d, _o_det(d, nxt), pi) != k - 1:
                raise RuntimeError('internal: tree walk did not shorten')
            M = nxt
    rest = pgl_word(d, M)
    if rest is None:
        raise ValueError(f'not in PGL₂(O[1/S]): determinant {_o_det(d, M)}')
    W_word = free_reduce(tuple(word) + rest)
    back = _eval_word_O(d, P['gens'], W_word)
    if not _o_proj_eq(d, back, M0):
        raise RuntimeError('internal: word_in_PGL2OS mismatch')
    return W_word


def _bianchi_primes_above(d, p):
    out = []
    for a in range(p + 1):
        for b in range(-p, p + 1):
            x = (a, b)
            if _o_norm(d, x) == p and not any(_o_div_exact(d, x, y) is not None and _o_div_exact(d, y, x) is not None for y in out):
                out.append(x)
    if not out:
        out.append((p, 0))
    return out


def primes_of_determinants(d, prims):
    """Prime elements of O dividing det(A) for A in prims, one per prime ideal."""
    S = []
    for A in prims:
        dt = _o_det(d, A)
        n = abs(_o_norm(d, dt))
        f = 2
        primes_rat = []
        while f * f <= n:
            if n % f == 0:
                primes_rat.append(f)
                while n % f == 0:
                    n //= f
            f += 1
        if n > 1:
            primes_rat.append(n)
        for p in primes_rat:
            for pi in _bianchi_primes_above(d, p):
                if _o_div_exact(d, dt, pi) is not None:
                    if not any(_o_div_exact(d, pi, y) is not None and _o_div_exact(d, y, pi) is not None for y in S):
                        S.append(pi)
    return S


class _BianchiWordRing:
    one = ((1, 0), (0, 0), (0, 0), (1, 0))

    def __init__(self, d):
        self.d = d
        self.units, _ = _bianchi_units(d)

    def norm(self, M):
        return _o_primitive(self.d, M)

    def mul(self, A, B):
        return _o_primitive(self.d, _o_mm(self.d, A, B))

    def inv(self, A):
        return _o_primitive(self.d, _o_adj(A))

    def key(self, M):
        x = next(e for e in M if not _o_is_zero(e))
        best_u = max(self.units, key=lambda u: _o_mul(self.d, x, u))
        return tuple(_o_mul(self.d, e, best_u) for e in M)

    def is_identity(self, M):
        return _o_is_scalar(M)

    def height(self, M):
        return _log2_big(sum(_o_norm(self.d, e) for e in M))

    def fixes(self, M):
        return abs(_o_norm(self.d, _o_det(self.d, M))) == 1


def _bianchi_key_of(d, M):
    units, _ = _bianchi_units(d)
    P0 = _o_primitive(d, M)
    x = next(e for e in P0 if not _o_is_zero(e))
    best_u = max(units, key=lambda u: _o_mul(d, x, u))
    return tuple(_o_mul(d, e, best_u) for e in P0)


def _bianchi_ball(d, gens, L, cap=10000, seconds=1.0):
    ONE = ((1, 0), (0, 0), (0, 0), (1, 0))
    ball = {_bianchi_key_of(d, ONE): ()}
    layer = [(ONE, ())]
    step_mats = [(i + 1, _o_primitive(d, g)) for i, g in enumerate(gens)] + [(-(i + 1), _o_primitive(d, _o_adj(g))) for i, g in enumerate(gens)]
    deadline = monotonic() + seconds
    for _ in range(L):
        nxt = []
        for M, w in layer:
            for s, Gm in step_mats:
                if w and w[-1] == -s:
                    continue
                N = _o_primitive(d, _o_mm(d, M, Gm))
                k = _bianchi_key_of(d, N)
                if k not in ball:
                    nw = w + (s,)
                    ball[k] = nw
                    nxt.append((N, nw))
                    if len(ball) >= cap or monotonic() > deadline:
                        return ball
        layer = nxt
        if not layer:
            break
    return ball


def index_in_bianchi(d, mats, max_cosets=400000, seconds=4, max_word=100000):
    """[PSL₂(O) : Γ ∩ PSL₂(O)] for Γ ⊆ PGL₂(O) (all dets units), or {'limit': ...}."""
    all_u, sq = _bianchi_units(d)
    prim = []
    for A in mats:
        P = _o_primitive(d, A)
        dt = _o_det(d, P)
        k = next((i for i, u in enumerate(all_u) if u == dt), -1)
        if k >= 0:
            prim.append((P, sq[k]))
    if not prim:
        return dict(index=None, limit='no element with a unit determinant')
    odd = next((M for M, is_sq in prim if not is_sq), None)
    kernel = []
    for M, is_sq in prim:
        if is_sq:
            kernel.append(M)
            if odd is not None:
                kernel.append(_o_mm(d, _o_mm(d, odd, M), _o_adj(odd)))
        else:
            kernel.append(_o_mm(d, M, _o_adj(odd)))
            kernel.append(_o_mm(d, odd, M))
    words = []
    for M in kernel:
        M = _o_primitive(d, M)
        dt = _o_det(d, M)
        r = next((u for u in all_u if _o_mul(d, u, u) == dt), None)
        if r is None:
            return dict(index=None, limit='the determinant of a product is not the square of a unit')
        ri = next(u for u in all_u if _o_mul(d, u, r) == (1, 0))
        w = bianchi_word(d, tuple(_o_mul(d, e, ri) for e in M), max_length=max_word)
        if w is None:
            # leaving it out would give the index of a subgroup of Γ
            return dict(index=None, limit='a generator is too long as a word in the standard generators')
        words.append(w)
    rels = _signed_rels(_BIANCHI_GENS[d]['rels'])
    ngens = len(_BIANCHI_GENS[d]['mats'])
    idx, T = coset_index(ngens, rels, words, max_cosets=max_cosets, seconds=seconds)
    return dict(index=idx, reason=None if idx else T, used=len(words), table=T if idx else None)


def index_in_PGL2OS(d, mats_O, seconds=10, max_cosets=1_000_000, want_presentation=False, names=None, ring_info=None):
    """[PGL₂(O[1/S]) : Γ] by coset enumeration, optionally extracting a presentation."""
    prims = [_o_primitive(d, A) for A in mats_O]
    S = primes_of_determinants(d, prims)
    if not S:
        return dict(index=None, error='every determinant is a unit: Γ lies in PGL₂(O) (no S)', S=[])
    t0 = monotonic()
    try:
        P = presentation_PGL2OS(d, S)
        words = [word_in_PGL2OS(A, P) for A in prims]
    except Exception as e:
        return dict(index=None, error=str(e), S=[_prime_text(pi) for pi in S])
    ngens = len(P['gens'])
    idx, T = coset_index(ngens, P['relators'], words, max_cosets=max_cosets, seconds=seconds)
    out = dict(
        index=idx,
        S=[_prime_text(pi) for pi in S],
        ms=int(1000 * (monotonic() - t0)),
        ring=d,
        reason=None if idx else T,
    )
    if idx and want_presentation and idx * sum(map(len, P['relators'])) <= 40000:
        try:
            # BFS transversal matrices tw[c] for P['gens']
            tw = {0: ((1, 0), (0, 0), (0, 0), (1, 0))}
            order = [0]
            width = 2 * ngens
            for c in order:
                for x in range(width):
                    det_c_x = T[c][x]
                    if det_c_x not in tw:
                        gm = P['gens'][x >> 1]
                        if x & 1:
                            gm = _o_adj(gm)
                        tw[det_c_x] = _o_primitive(d, _o_mm(d, tw[c], gm))
                        order.append(det_c_x)

            def entry_mat(c, x):
                gm = P['gens'][x >> 1]
                if x & 1:
                    gm = _o_adj(gm)
                return _o_primitive(d, _o_mm(d, _o_mm(d, tw[c], gm), _o_adj(tw[T[c][x]])))

            ball_cache = [None]
            extra_words = {}

            def schreier_value(c, x):
                if (c, x) in extra_words:
                    return extra_words[(c, x)]
                if ball_cache[0] is None:
                    ball_cache[0] = _bianchi_ball(d, prims, 8, cap=10000, seconds=0.8)
                return ball_cache[0].get(_bianchi_key_of(d, entry_mat(c, x)))

            gnames = names or [f'g{i + 1}' for i in range(len(prims))]
            pres = subgroup_presentation(T, ngens, P['relators'], words, gnames, seconds=4, schreier_value=schreier_value)
            if pres is not None and getattr(pres, 'extra_entries', None):
                targets = [entry_mat(c, x) for c, x in pres.extra_entries]
                found = flash_words(prims, targets, _BianchiWordRing(d), seconds=3.0, beam_width=600)
                added = False
                for (c, x), tgt, w in zip(pres.extra_entries, targets, found):
                    if w is not None and _o_proj_eq(d, _eval_word_O(d, prims, w), tgt):
                        extra_words[(c, x)] = w
                        added = True
                if added:
                    pres = subgroup_presentation(T, ngens, P['relators'], words, gnames, seconds=4, schreier_value=schreier_value)
            if pres is not None and getattr(pres, 'extra_entries', None) and ring_info is not None:
                pres.extra = {f's{j + 1}': ring_info['mat_from_O'](entry_mat(c, x)) for j, (c, x) in enumerate(pres.extra_entries)}
            out['presentation'] = pres
        except Exception as e:
            out['presentation_error'] = str(e)
    return out


def bianchi_index_F(F, G, seconds=15, max_cosets=2_000_000, want_presentation=True, names=None):
    """High-level wrapper from NumberField F and matrices G over F."""
    info = bianchi_ring(F)
    if info is None:
        return None
    mats_O = [info['mat_to_O'](M) for M in G]
    return index_in_PGL2OS(info['d'], mats_O, seconds=seconds, max_cosets=max_cosets,
                           want_presentation=want_presentation, names=names, ring_info=info)
