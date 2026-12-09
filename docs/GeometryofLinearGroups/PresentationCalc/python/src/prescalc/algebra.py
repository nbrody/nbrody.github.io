# ── 4. The trace field k, the quaternion algebra A = kΓ⁽²⁾, and the places where Γ is unbounded ─
#
# PGL₂(ℂ) = PSL₂(ℂ), so Maclachlan–Reid applies to Γ ⊂ PGL₂(F) with τ(g) = tr(g)²/det(g) = tr(ĝ)²:
#   k = ℚ(τ(gᵢ), tᵢtⱼtᵢⱼ/(δᵢδⱼ), tᵢtⱼtₖtᵢⱼₖ/(δᵢδⱼδₖ))        (Lemma 3.5.9; t = trace, δ = det)
#   A = ( τ_g(τ_g − 4), tr[ĝ, ĥ] − 2 )_k   for ĝ = g²/det g, ĥ = h²/det h ∈ Γ⁽²⁾,  (Thm 3.6.2)
# with g not parabolic and ⟨ĝ, ĥ⟩ irreducible. Γ lies in PGL₁(A)(k), so its places are those of k.
#   · Γ is unbounded at a prime 𝔭 of k iff some gᵢ or gᵢgⱼ has v_𝔭(τ) < 0 (Serre's lemma on the
#     tree: if all gᵢ and gᵢgⱼ are elliptic the group fixes a point). Then A splits at 𝔭.
#   · Γ is unbounded at a place at ∞ iff A splits there (a dense Γ is not relatively compact in the
#     noncompact PGL₂(ℝ) or PGL₂(ℂ); at a ramified real place PGL₁(A)(ℝ) ≅ SO(3) is compact).

from .arithmetic import Group, InfinitePlace, RationalField, Undecidable, free_reduce, gp, make_field, pdeg
from .zariski import _qcoords, _rank

from fractions import Fraction
from itertools import combinations
import flint
from cypari import pari



class TraceField:
    """k ⊂ F with a primitive element θ. Elements of k are PARI polmods on k's own polredbest model."""

    def __init__(self, F, gens_in_F):
        self.F = F
        if F.is_Q:
            self.degree = 1
            self.is_Q = True
            self.nf = gp('nfinit')(pari('y'))
            self.pol = pari('y')
            return
        self.is_Q = False
        xs = [x for x in gens_in_F]
        d = F.degree
        coords = lambda x: gp('Colrev')(gp('lift')(x), d)
        import random
        rng = random.Random(1)
        best = None
        for attempt in range(40):
            cs = [rng.randint(-3, 3) if attempt else (i + 1) for i in range(len(xs))]
            theta = sum((c * x for c, x in zip(cs, xs)), F.zero)
            mp = gp('minpoly')(theta)
            e = int(gp('poldegree')(mp))
            if best is not None and e <= best[1]:
                continue
            # basis 1, θ, …, θ^{e-1} in F-coordinates
            cols, pw = [], F.one
            for j in range(e):
                cols.append(coords(pw))
                pw = pw * theta
            B = gp('matconcat')(gp('Vec')(cols)) if e > 1 else gp('Mat')(cols[0])
            ok = True
            for x in xs:
                sol = gp('matinverseimage')(B, coords(x))
                if len(sol) == 0:
                    ok = False
                    break
            if ok:
                best = (theta, e, B, mp)
                break
            best = (theta, e, B, mp) if best is None or e > best[1] else best
        theta, e, B, mp = best
        self.degree = e
        if e == 1:
            self.is_Q = True
            self.nf = gp('nfinit')(pari('y'))
            self.pol = pari('y')
            return
        red = gp('polredbest')(gp('subst')(mp, mp.variable(), pari('x')), 1)
        self.pol = gp('subst')(red[0], 'x', 'y')
        self.nf = gp('nfinit')(self.pol)
        # θ = red[1](y') in k's model; keep θ_F and the matrix B to convert F → k
        self.theta_k = gp('Mod')(gp('subst')(gp('lift')(red[1]), 'x', 'y'), self.pol)
        self.theta_F = theta
        self.B = B
        sig = self.nf[1]
        self.r1, self.r2 = int(sig[0]), int(sig[1])

    def from_F(self, x):
        """x ∈ F known to lie in k, as an element of k."""
        if self.is_Q:
            if self.F.is_Q:
                return Fraction(x)
            # constant polmod
            v = gp('lift')(x)
            if pdeg(v) > 0:
                raise ValueError('not in k = ℚ')
            return Fraction(str(v))
        d = self.F.degree
        sol = gp('matinverseimage')(self.B, gp('Colrev')(gp('lift')(x), d))
        if len(sol) == 0:
            raise ValueError('not in k')
        acc = gp('Mod')(0, self.pol)
        pw = gp('Mod')(1, self.pol)
        for j in range(self.degree):
            acc = acc + sol[j] * pw
            pw = pw * self.theta_k
        return acc

    def tex(self):
        if self.is_Q:
            return r'\mathbb{Q}'
        return r'\mathbb{Q}(\theta)'

    def __repr__(self):
        return 'ℚ' if self.is_Q else 'ℚ(θ), ' + str(self.pol).replace('y', 'θ') + ' = 0'

    # primes and places of k
    def primes_of(self, x):
        """Prime ideals of k in the support of x ∈ k (with valuations)."""
        if self.is_Q:
            x = Fraction(x)
            out = []
            for n in (x.numerator, x.denominator):
                if abs(n) > 1:
                    for q, _ in flint.fmpz(abs(n)).factor():
                        out.append(int(q))
            return sorted(set(out))
        fa = gp('idealfactor')(self.nf, x)
        nr = int(gp('matsize')(fa)[0])
        return [fa[i, 0] for i in range(nr)]

    def val(self, x, pr):
        if self.is_Q:
            x = Fraction(x)
            if x == 0:
                return 10**9
            v, n, d = 0, x.numerator, x.denominator
            while n % pr == 0:
                n //= pr
                v += 1
            while d % pr == 0:
                d //= pr
                v -= 1
            return v
        return int(gp('nfeltval')(self.nf, x, pr))

    def prime_label(self, pr):
        if self.is_Q:
            return str(pr)
        p, e, f = int(pr[0]), int(pr[2]), int(pr[3])
        if e * f == self.degree:
            return f'({p})' if e == 1 else f'𝔭|{p}'
        return f'𝔭|{p} (e={e}, f={f})' if len(gp('idealprimedec')(self.nf, p)) > 1 else f'𝔭|{p}'

    def prime_p(self, pr):
        return pr if self.is_Q else int(pr[0])


def _tau_k(K, F, M):
    return K.from_F(F.tau(M))


def _ad3(F, A):
    """Ad(A) on 𝔰𝔩₂ (basis E, H, F), normalized by det so that tr Ad(A) = τ(A) − 1."""
    a, b, c, d = F.entries(A)
    det = a * d - b * c

    def conj(X):
        p, q, r, s = X
        m = (a * p + b * r, a * q + b * s, c * p + d * r, c * q + d * s)
        n = (m[0] * d - m[1] * c, -m[0] * b + m[1] * a, m[2] * d - m[3] * c, -m[2] * b + m[3] * a)
        return [n[1] / det, n[0] / det, n[2] / det]
    z, o = F.zero, F.one
    cols = [conj((z, o, z, z)), conj((o, z, z, -o)), conj((z, z, o, z))]
    return [cols[j][i] for i in range(3) for j in range(3)]


def trace_field(F, gens):
    """k = ℚ(τ(γ) : γ ∈ Γ) = the trace field of Ad Γ, generated (rigorously) by τ of the words
    b_l b_m, b_i b_j b_m and g_i b_m, where Ad b_1 … Ad b_9 span the algebra of Ad Γ: the structure
    constants and the coordinates of the Ad g_i are rational in those traces (the trace form of a
    central simple algebra is nondegenerate)."""
    if F.is_Q:
        return TraceField(F, [])
    G = Group(F, gens)
    r = len(gens)
    letters = [i for i in range(1, r + 1)] + [-i for i in range(1, r + 1)]
    basis_words, rows = [], []
    frontier = [()]
    seen = {()}
    def try_add(w):
        v = _ad3(F, G.eval(w))
        cand = rows + [v]
        M = pari.matrix(len(cand), 9, [x for row in cand for x in row])
        if int(gp('matrank')(M)) > len(rows):
            rows.append(v)
            basis_words.append(w)
    try_add(())
    for depth in range(6):
        nxt = []
        for w in frontier:
            for x in letters:
                if w and w[-1] == -x:
                    continue
                ww = w + (x,)
                if ww in seen:
                    continue
                seen.add(ww)
                nxt.append(ww)
                if len(rows) < 9:
                    try_add(ww)
        frontier = nxt
        if len(rows) == 9:
            break
    words = set()
    for wl in basis_words:
        for wm in basis_words:
            words.add(wl + wm)
            for wj in basis_words:
                words.add(wl + wj + wm)
        for i in range(1, r + 1):
            words.add((i,) + wl)
    xs = []
    seenx = set()
    for w in words:
        t = F.tau(G.eval(free_reduce(w)))
        k = str(t)
        if k not in seenx:
            seenx.add(k)
            xs.append(t)
    return TraceField(F, xs)


def _sl2_square(F, M):
    """ĝ = M²/det M ∈ SL₂(F) as a plain entry list."""
    a, b, c, d = F.entries(M)
    det = a * d - b * c
    return [(a * a + b * c) / det, (a * b + b * d) / det, (c * a + d * c) / det, (c * b + d * d) / det]


def _mul4(A, B):
    return [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3]]


def _inv4(A):
    return [A[3], -A[1], -A[2], A[0]]


class QuaternionAlgebra:
    def __init__(self, K, a, b, ram_real, ram_finite, k_places):
        self.K, self.a, self.b = K, a, b
        self.ram_real = ram_real          # indices of real places of k where A ramifies
        self.ram_finite = ram_finite      # prime ideals of k (or ints over ℚ)
        self.k_places = k_places

    @property
    def split(self):
        return not self.ram_real and not self.ram_finite

    def __repr__(self):
        if self.split:
            return 'M₂(k)'
        parts = [f'∞{i}' for i in self.ram_real] + [self.K.prime_label(p) for p in self.ram_finite]
        return 'ramified at ' + ', '.join(parts)


def quaternion_algebra(F, K, gens):
    """A = (a, b)_k from Maclachlan–Reid Thm 3.6.2, and its ramification."""
    G = Group(F, gens)
    if K.is_Q and F.is_Q:
        return QuaternionAlgebra(K, None, None, [], [], [InfinitePlace(F, 0, True, None)])
    # search short words for g (non-parabolic in Γ⁽²⁾) and h with tr[ĝ, ĥ] ≠ 2
    words = [(i,) for i in range(1, G.r + 1)] + [(i, j) for i in range(1, G.r + 1) for j in range(-G.r, G.r + 1) if j and abs(j) != i]
    four = 4 * F.one if not F.is_Q else 4
    found = None
    for w1 in words:
        g = G.eval(w1)
        tg = F.tau(g)
        if F.is_scalar(g) or F.is_zero(tg - four) or F.is_zero(tg):
            continue
        sg = _sl2_square(F, g)
        for w2 in words:
            if w2 == w1:
                continue
            sh = _sl2_square(F, G.eval(w2))
            comm = _mul4(_mul4(sg, sh), _mul4(_inv4(sg), _inv4(sh)))
            t = comm[0] + comm[3]
            if not F.is_zero(t - 2 * F.one if not F.is_Q else t - 2):
                found = (tg, t)
                break
        if found:
            break
    if found is None:
        raise Undecidable('no irreducible pair in Γ⁽²⁾ among short words')
    tg, t = found
    a_F = tg * (tg - four)        # tr²ĝ − 4 with tr ĝ = τ_g − 2
    b_F = t - (2 * F.one if not F.is_Q else 2)
    a, b = K.from_F(a_F), K.from_F(b_F)
    if K.is_Q:
        a, b = Fraction(a), Fraction(b)
        ram_real = [0] if (a < 0 and b < 0) else []
        ram_fin = []
        cand = sorted(set([2] + K.primes_of(a) + K.primes_of(b)))
        for p in cand:
            if int(gp('hilbert')(pari(str(a)), pari(str(b)), p)) == -1:
                ram_fin.append(p)
        return QuaternionAlgebra(K, a, b, ram_real, ram_fin, None)
    ram_real = []
    for i in range(K.r1):
        if real_sign(K.pol, K.nf, i, a) < 0 and real_sign(K.pol, K.nf, i, b) < 0:
            ram_real.append(i)
    ram_fin = []
    seen = set()
    cands = list(gp('idealprimedec')(K.nf, 2)) + K.primes_of(a) + K.primes_of(b)
    for pr in cands:
        key = str(pr)
        if key in seen:
            continue
        seen.add(key)
        if int(gp('nfhilbert')(K.nf, a, b, pr)) == -1:
            ram_fin.append(pr)
    return QuaternionAlgebra(K, a, b, ram_real, ram_fin, None)


_ROOTS = {}


def real_sign(pol, nf, i, x):
    """The exact sign of x ∈ ℚ[y]/(pol) at the i-th real root (PARI's order), certified with arb."""
    if gp('lift')(x) == 0:
        return 0
    coeffs = [flint.fmpq(int(gp('numerator')(c)), int(gp('denominator')(c))) for c in gp('Vecrev')(gp('lift')(x))]
    target = float(nf[5][i])
    prec = 64
    old = flint.ctx.prec
    try:
        while prec < 1 << 15:
            flint.ctx.prec = prec
            key = (str(pol), i, prec)
            z = _ROOTS.get(key)
            if z is None:
                P = flint.fmpz_poly([int(c) for c in gp('Vecrev')(pol)])
                rr = [r for r, m in P.complex_roots() if r.imag.contains(0)]
                z = min(rr, key=lambda r: abs(float(r.real.mid()) - target)).real
                _ROOTS[key] = z
            v = flint.arb(0)
            for c in reversed(coeffs):
                v = v * z + flint.arb(c)
            if v > 0:
                return 1
            if v < 0:
                return -1
            prec *= 2
    finally:
        flint.ctx.prec = old
    raise Undecidable('sign')


# ───────────────────────── the places of k and the F-embeddings above them ─────────────────────────

class Place:
    """A place of k where Γ is unbounded (or a place at ∞), with an F-place above it to compute in."""

    def __init__(self, kind, label, k_prime=None, F_prime=None, F_inf=None, k_index=None):
        self.kind = kind          # 'finite' | 'real' | 'complex'
        self.label = label
        self.k_prime = k_prime
        self.F_prime = F_prime
        self.F_inf = F_inf        # an InfinitePlace of F above it (real if possible)
        self.k_index = k_index
        self.status = 'unknown'   # 'discrete' | 'nondiscrete' | 'unknown'
        self.headline = ''
        self.detail = ''
        self.presentation = None
        self.data = {}

    def __repr__(self):
        return f'{self.label}: {self.status} — {self.headline}'


def unbounded_primes(F, K, gens):
    """The primes 𝔭 of k where Γ is unbounded (Serre's lemma): some gᵢ or gᵢgⱼ has v_𝔭(τ) < 0."""
    G = Group(F, gens)
    samples = [(i,) for i in range(1, G.r + 1)] + [(i, j) for i, j in combinations(range(1, G.r + 1), 2)]
    taus = [(w, K.from_F(F.tau(G.eval(w)))) for w in samples]
    out = []
    seen = set()
    for w, t in taus:
        if K.is_Q:
            t = Fraction(t)
            if t == 0:
                continue
            for p in K.primes_of(t):
                if K.val(t, p) < 0 and p not in seen:
                    seen.add(p)
                    out.append(p)
        else:
            if t == 0:
                continue
            for pr in K.primes_of(t):
                if K.val(t, pr) < 0 and str(pr) not in seen:
                    seen.add(str(pr))
                    out.append(pr)
    # witnesses: the hyperbolic sample at each prime
    wit = {}
    for pr in out:
        key = str(pr)
        best = None
        for w, t in taus:
            if (Fraction(t) != 0 if K.is_Q else t != 0) and K.val(t, pr) < 0:
                if best is None or K.val(t, pr) < best[1]:
                    best = (w, K.val(t, pr))
        wit[key] = best
    return out, wit


def F_prime_above(F, K, pr):
    """A prime 𝔓 of F over the prime pr of k (prefer e = f = 1)."""
    p = K.prime_p(pr)
    cands = F.primes_above(p)
    if K.is_Q:
        good = cands
    else:
        pi = K.F.elt('0')
        # the second generator of pr, mapped to F: k-element → F via θ_k ↦ θ_F
        g = gp('nfbasistoalg')(K.nf, pr[1])
        gF = _k_to_F(K, g)
        good = [P for P in cands if P.val(gF) > 0]
    good.sort(key=lambda P: (P.e * P.f, P.f))
    return good[0]


def _k_to_F(K, x):
    """Map x ∈ k (polmod in k's model) to F, through θ_k ↦ θ_F."""
    F = K.F
    if K.is_Q:
        return F.elt(str(x))
    # express x as a polynomial in θ_k: solve in the power basis of θ_k
    e = K.degree
    cols, pw = [], gp('Mod')(1, K.pol)
    for j in range(e):
        cols.append(gp('Colrev')(gp('lift')(pw), e))
        pw = pw * K.theta_k
    B = gp('matconcat')(gp('Vec')(cols))
    sol = gp('matsolve')(B, gp('Colrev')(gp('lift')(gp('Mod')(x, K.pol)), e))
    acc, pw = F.zero, F.one
    for j in range(e):
        acc = acc + sol[j] * pw
        pw = pw * K.theta_F
    return acc


def infinite_places(F, K, A):
    """The places of k at ∞, each with F-embeddings above it; flags split/ramified."""
    out = []
    if K.is_Q:
        ram = bool(A.ram_real)
        pl = Place('real', 'ℝ', F_inf=_pick_F_inf(F, K, 0, True), k_index=0)
        pl.ramified = ram
        out.append(pl)
        return out
    roots = K.nf[5]
    r1, r2 = K.r1, K.r2
    for i in range(r1 + r2):
        real = i < r1
        lab = ('ℝ' if real else 'ℂ') + (str(i + 1) if (r1 > 1 and real) else (str(i - r1 + 1) if (not real and r2 > 1) else ''))
        pl = Place('real' if real else 'complex', lab, F_inf=_pick_F_inf(F, K, i, real), k_index=i)
        pl.ramified = real and (i in A.ram_real)
        out.append(pl)
    return out


def _pick_F_inf(F, K, k_index, real):
    """An F-embedding above the k-place: one where θ_F evaluates to the k-root (or its conjugate),
    preferring a real embedding."""
    if F.is_Q:
        return F.places_inf[0]
    if K.is_Q:
        cands = F.places_inf
    else:
        target = complex(K.nf[5][k_index])
        cands = []
        # θ_k ↔ root target; θ_F = poly(θ_k) in k's model... compare numerically via the
        # minimal polynomial of θ_F: its value at each F-embedding
        thk = complex(gp('subst')(gp('lift')(K.theta_k), 'y', K.nf[5][k_index]))
        for pl in F.places_inf:
            v = complex(F.acb_of(K.theta_F, pl))
            if abs(v - thk) < 1e-8 * (1 + abs(thk)) or abs(v.conjugate() - thk) < 1e-8 * (1 + abs(thk)):
                cands.append(pl)
    reals = [pl for pl in cands if pl.real]
    return reals[0] if reals else (cands[0] if cands else None)


# ───────────────────────── Skolem–Noether descent when k = ℚ ─────────────────────────

def _quaternion_basis_A0(F, gens):
    """Find a ℚ-basis B = [I, x, y, xy] of A₀ = ℚΓ⁽²⁾ ⊂ M₂(F) with rational reduced norms."""
    if len(gens) < 2:
        return None
    def half(g):
        g2 = F.mmul(g, g)
        dt = F.det(g2)
        # g2^2 / det(g2)? Wait: h = g^2 / det(g), so we keep exact entries over F
        es = F.entries(F.mmul(g, g))
        dg = F.det(g)
        return tuple(e / dg for e in es)
    def r_mmul(A, B):
        return (A[0]*B[0] + A[1]*B[2], A[0]*B[1] + A[1]*B[3], A[2]*B[0] + A[3]*B[2], A[2]*B[1] + A[3]*B[3])
    def r_det(A):
        return A[0]*A[3] - A[1]*A[2]
    pool = []
    for i, g in enumerate(gens):
        pool.append(g)
        for j, h in enumerate(gens):
            if j != i:
                pool.append(F.mmul(g, h))
                pool.append(F.mmul(g, F.adj(h)))
    halves = [half(g) for g in pool]
    one = (F.one, F.zero, F.zero, F.one)
    flat_q = lambda A: [c for e in A for c in _qcoords(F, e)]
    for i in range(len(halves)):
        for j in range(i + 1, len(halves)):
            cand = [one, halves[i], halves[j], r_mmul(halves[i], halves[j])]
            # check ℚ-rank == 4
            if _rank(RationalField(), [flat_q(x) for x in cand]) == 4:
                return cand
    return None


def descend_to_Q(F, gens, box=12):
    """Conjugate Γ ⊂ PGL₂(F) into PGL₂(ℚ) when k = ℚ and A₀ splits (Skolem–Noether).
    Returns (RationalField(), new_gens, C) or None."""
    from math import gcd, lcm
    if F.is_Q:
        return None
    B = _quaternion_basis_A0(F, gens)
    if B is None:
        return None
    r_add = lambda A, B_: tuple(a + b for a, b in zip(A, B_))
    r_scale = lambda A, k: tuple(a * k for a in A)
    r_mmul = lambda A, B_: (A[0]*B_[0] + A[1]*B_[2], A[0]*B_[1] + A[1]*B_[3], A[2]*B_[0] + A[3]*B_[2], A[2]*B_[1] + A[3]*B_[3])
    r_det = lambda A: A[0]*A[3] - A[1]*A[2]
    def rat_val(x):
        v = gp('lift')(x)
        if pdeg(v) > 0:
            return None
        return Fraction(str(v))
    q = [[Fraction(0)] * 4 for _ in range(4)]
    for i in range(4):
        di = rat_val(r_det(B[i]))
        if di is None:
            return None
        q[i][i] = di
    for i in range(4):
        for j in range(i + 1, 4):
            s = rat_val(r_det(r_add(B[i], B[j])))
            if s is None:
                return None
            q[i][j] = s - q[i][i] - q[j][j]
    L = 1
    for i in range(4):
        for j in range(i, 4):
            L = lcm(L, q[i][j].denominator)
    Q = [[int(q[i][j] * L) if j >= i else 0 for j in range(4)] for i in range(4)]
    iso = None
    for N in range(1, box + 1):
        for a in range(-N, N + 1):
            for b in range(-N, N + 1):
                for c in range(-N, N + 1):
                    for e in range(-N, N + 1):
                        if max(abs(a), abs(b), abs(c), abs(e)) != N:
                            continue
                        v = (a, b, c, e)
                        if sum(Q[i][j] * v[i] * v[j] for i in range(4) for j in range(i, 4)) == 0:
                            iso = v
                            break
                    if iso: break
                if iso: break
            if iso: break
        if iso: break
    if iso is None:
        # Exact fallback via PARI qfsolve on symmetric Gram matrix (2 * Q_sym)
        gram = [[0] * 4 for _ in range(4)]
        for i in range(4):
            gram[i][i] = 2 * Q[i][i]
            for j in range(i + 1, 4):
                gram[i][j] = Q[i][j]
                gram[j][i] = Q[i][j]
        Qm = pari.matrix(4, 4, [gram[i][j] for i in range(4) for j in range(4)])
        sol = gp('qfsolve')(Qm)
        if sol.type() != 't_COL':
            return None
        iso = tuple(int(sol[i]) for i in range(4))
    z = (F.zero, F.zero, F.zero, F.zero)
    for xi, Bi in zip(iso, B):
        if xi:
            z = r_add(z, r_scale(Bi, xi))
    if not F.is_zero(r_det(z)):
        return None
    col = (z[0], z[2]) if not (F.is_zero(z[0]) and F.is_zero(z[2])) else (z[1], z[3])
    if F.is_zero(col[0]) and F.is_zero(col[1]):
        return None
    C = None
    for Bk in B[1:]:
        w2 = (Bk[0] * col[0] + Bk[1] * col[1], Bk[2] * col[0] + Bk[3] * col[1])
        cand = (col[0], w2[0], col[1], w2[1])
        if not F.is_zero(r_det(cand)):
            C = cand
            break
    if C is None:
        return None
    C_mat = F.from_entries(list(C))
    Ci_mat = F.adj(C_mat)
    Q_field = RationalField()
    out = []
    for g in gens:
        cg = F.entries(F.mmul(F.mmul(Ci_mat, g), C_mat))
        piv = next(y for y in cg if not F.is_zero(y))
        inv = 1 / piv
        row = []
        for y in cg:
            v = gp('lift')(y * inv)
            if pdeg(v) > 0:
                return None
            row.append(Fraction(str(v)))
        out.append(Q_field.from_entries(row))
    return Q_field, out, C_mat


def descend_to_real(F, gens, box=6):
    """When k = ℚ, F has no real place, and A₀ is an indefinite division algebra over ℚ,
    embed Γ into PGL₂(ℚ(√d)) via a real quadratic subfield ℚ(√a) ⊂ A₀.
    Returns (L_field, new_gens, d_sq) or None."""
    from math import gcd, isqrt, lcm
    if F.is_Q:
        return None
    B = _quaternion_basis_A0(F, gens)
    if B is None:
        return None
    one = (F.one, F.zero, F.zero, F.one)
    r_add = lambda A, B_: tuple(a + b for a, b in zip(A, B_))
    r_sub = lambda A, B_: tuple(a - b for a, b in zip(A, B_))
    r_scale = lambda A, k: tuple(a * k for a in A)
    r_mmul = lambda A, B_: (A[0]*B_[0] + A[1]*B_[2], A[0]*B_[1] + A[1]*B_[3], A[2]*B_[0] + A[3]*B_[2], A[2]*B_[1] + A[3]*B_[3])
    r_adj = lambda A: (A[3], -A[1], -A[2], A[0])
    r_det = lambda A: A[0]*A[3] - A[1]*A[2]
    r_tr = lambda A: A[0] + A[3]
    def rat_val(x):
        v = gp('lift')(x)
        if pdeg(v) > 0:
            return None
        return Fraction(str(v))
    def pure(A):
        t = rat_val(r_tr(A))
        if t is None:
            return None
        return r_sub(A, r_scale(one, F.elt(t / 2)))
    def is_sq(q):
        if q < 0:
            return False
        s1, s2 = isqrt(q.numerator), isqrt(q.denominator)
        return s1 * s1 == q.numerator and s2 * s2 == q.denominator
    X, a = None, None
    for N in range(1, box + 1):
        for c1 in range(-N, N + 1):
            for c2 in range(-N, N + 1):
                for c3 in range(-N, N + 1):
                    if max(abs(c1), abs(c2), abs(c3)) != N:
                        continue
                    Z = r_add(r_add(r_scale(B[1], c1), r_scale(B[2], c2)), r_scale(B[3], c3))
                    Xc = pure(Z)
                    if Xc is None:
                        continue
                    sq = rat_val(r_det(Xc))
                    if sq is None or sq == 0:
                        continue
                    av = -sq
                    if av <= 0 or is_sq(av):
                        continue
                    X, a = Xc, av
                    break
                if X: break
            if X: break
        if X: break
    if X is None:
        return None
    dtX = r_det(X)
    xinv = tuple(e / dtX for e in r_adj(X))
    Y = None
    for Z in B[1:]:
        Yc = r_sub(Z, r_mmul(r_mmul(X, Z), xinv))
        if any(not F.is_zero(e) for e in Yc):
            Y = Yc
            break
    if Y is None:
        return None
    bq = rat_val(r_det(Y))
    if bq is None:
        return None
    b = -bq
    XY = r_mmul(X, Y)
    E = [one, X, Y, XY]
    # Express each g in F-basis E via PARI 4x4 linear system over F
    Emat = pari.matrix(4, 4, [E[j][i] for i in range(4) for j in range(4)])
    # √a = (s / a.denominator) * √d_sq
    an = a.numerator * a.denominator
    s = 1
    p = 2
    while p * p <= an:
        while an % (p * p) == 0:
            an //= p * p
            s *= p
        p += 1
    d_sq = an
    sa = Fraction(s, a.denominator)
    L_field = make_field(f'w^2 - {d_sq}', root=float(d_sq) ** 0.5)
    out = []
    for g in gens:
        es = F.entries(g)
        rhs = pari.Col(es)
        mu = gp('matsolve')(Emat, rhs)
        j0 = next(j for j in range(4) if not F.is_zero(mu[j]))
        c = []
        for j in range(4):
            rv = rat_val(mu[j] / mu[j0])
            if rv is None:
                return None
            c.append(rv)
        # ρ(c0 + c1 X + c2 Y + c3 XY) = [[c0 + c1 √a, b(c2 + c3 √a)], [c2 - c3 √a, c0 - c1 √a]]
        ent_pairs = [
            (c[0], c[1] * sa),
            (b * c[2], b * c[3] * sa),
            (c[2], -c[3] * sa),
            (c[0], -c[1] * sa),
        ]
        den = 1
        for u, v in ent_pairs:
            den = lcm(den, u.denominator, v.denominator)
        ints = [(int(u * den), int(v * den)) for u, v in ent_pairs]
        g0 = 0
        for u, v in ints:
            g0 = gcd(g0, gcd(abs(u), abs(v)))
        g0 = g0 or 1
        ints = [(u // g0, v // g0) for u, v in ints]
        strs = [f'{u}' if v == 0 else f'{u}{"+" if v > 0 else "-"}{"" if abs(v) == 1 else abs(v)}w' for u, v in ints]
        out.append(L_field.mat([[strs[0], strs[1]], [strs[2], strs[3]]]))
    return L_field, out, d_sq
