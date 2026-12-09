# ── 1. Exact arithmetic: the field F = ℚ(w), matrices in PGL₂(F), words ──────────────────────
#
# Over ℚ an element of PGL₂(ℚ) is stored as a primitive integer 4-tuple (a, b, c, d): coprime
# entries, first nonzero entry positive. That tuple is already a canonical projective key, and plain
# Python ints beat fmpz for these sizes (the call overhead dominates). Over a number field the entries
# are PARI polmods on a polredbest model of F; PARI does the arithmetic, the valuations and the prime
# decomposition. FLINT's arb/acb balls give certified signs and numerics at the places at ∞.

import re
from fractions import Fraction
from math import gcd
import flint
from cypari import pari

pari.allocatemem(2 * 10**9, silent=True) if hasattr(pari, 'allocatemem') else None
pari.set_real_precision(60)

_PF = {}
def gp(name):
    """A PARI function by name (cached)."""
    f = _PF.get(name)
    if f is None:
        f = pari(name)
        if f.type() != 't_CLOSURE':          # e.g. Mat, variable: all-optional arguments evaluate
            f = pari(f'(a) -> {name}(a)')
        _PF[name] = f
    return f


def implicit_mult(s):
    """'2w', '3(1+w)', '(1+w)w' → PARI syntax with explicit '*'."""
    s = s.strip().replace('**', '^')
    s = re.sub(r'(\d)\s*(?=[w(])', r'\1*', s)
    s = re.sub(r'\)\s*(?=[w\d(])', ')*', s)
    s = re.sub(r'w\s*(?=[w(\d])', 'w*', s)
    return s


def pdeg(x):
    """Degree of a PARI polynomial, −1 for 0."""
    return -1 if x == 0 else int(gp('poldegree')(x))


class Undecidable(Exception):
    """Raised when an exact test cannot be completed (not a verdict)."""


# ───────────────────────── words ─────────────────────────
# A word is a tuple of signed 1-based generator indices; the leftmost letter acts last.

def free_reduce(w):
    out = []
    for x in w:
        if out and out[-1] == -x:
            out.pop()
        else:
            out.append(x)
    return tuple(out)


def inverse_word(w):
    return tuple(-x for x in reversed(w))


def cyclic_reduce(w):
    w = free_reduce(w)
    i, j = 0, len(w) - 1
    while i < j and w[i] == -w[j]:
        i += 1
        j -= 1
    return w[i:j + 1]


def word_power(w, n):
    if n < 0:
        w, n = inverse_word(w), -n
    return free_reduce(w * n)


def word_text(w, names=None):
    """g1 g2^-1 … with runs collapsed: (1, 1, -2) → 'g1^2 g2^-1'."""
    if not w:
        return '1'
    out, i = [], 0
    while i < len(w):
        j = i
        while j < len(w) and w[j] == w[i]:
            j += 1
        g, e = abs(w[i]), (j - i) * (1 if w[i] > 0 else -1)
        nm = names[g - 1] if names else f'g{g}'
        out.append(nm if e == 1 else f'{nm}^{e}')
        i = j
    return ' '.join(out)


def word_tex(w, names=None):
    if not w:
        return '1'
    out, i = [], 0
    while i < len(w):
        j = i
        while j < len(w) and w[j] == w[i]:
            j += 1
        g, e = abs(w[i]), (j - i) * (1 if w[i] > 0 else -1)
        nm = names[g - 1] if names else f'g_{{{g}}}'
        out.append(nm if e == 1 else f'{nm}^{{{e}}}')
        i = j
    return ''.join(out)


# ───────────────────────── fields ─────────────────────────

def _vp_int(n, p):
    if n == 0:
        return 10**9
    v = 0
    n = abs(n)
    while n % p == 0:
        n //= p
        v += 1
    return v


def _prim_int(a, b, c, d):
    g = gcd(gcd(a, b), gcd(c, d))
    if g == 0:
        raise ZeroDivisionError('zero matrix')
    s = a or b or c or d
    if s < 0:
        g = -g
    if g != 1:
        return (a // g, b // g, c // g, d // g)
    return (a, b, c, d)


class RationalField:
    """F = ℚ. Matrices are primitive integer 4-tuples; field elements are Fractions."""
    is_Q = True
    degree = 1
    r1, r2 = 1, 0

    def __init__(self):
        self.poly_text = 'w'
        self.places_inf = [InfinitePlace(self, 0, True, None)]

    def __repr__(self):
        return 'ℚ'

    def tex(self):
        return r'\mathbb{Q}'

    # elements
    def elt(self, s):
        if isinstance(s, (int, Fraction)):
            return Fraction(s)
        if isinstance(s, str):
            v = pari(implicit_mult(s))
            return Fraction(str(v))
        return Fraction(s)

    zero = Fraction(0)
    one = Fraction(1)

    def is_zero(self, x):
        return x == 0

    def inv(self, x):
        return 1 / x

    def key(self, x):
        return x

    def fmt(self, x):
        return str(x)

    def fmt_tex(self, x):
        x = Fraction(x)
        if x.denominator == 1:
            return str(x.numerator)
        s = '-' if x < 0 else ''
        return rf'{s}\tfrac{{{abs(x.numerator)}}}{{{x.denominator}}}'

    # matrices
    def mat(self, rows):
        es = [self.elt(x) for r in rows for x in r]
        L = 1
        for e in es:
            L = L * e.denominator // gcd(L, e.denominator)
        m = _prim_int(*[int(e * L) for e in es])
        if m[0] * m[3] - m[1] * m[2] == 0:
            raise ValueError('singular matrix')
        return m

    identity = (1, 0, 0, 1)

    def mmul(self, A, B):
        a, b, c, d = A
        e, f, g, h = B
        return _prim_int(a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h)

    def adj(self, A):
        a, b, c, d = A
        return _prim_int(d, -b, -c, a)

    def det(self, A):
        return Fraction(A[0] * A[3] - A[1] * A[2])

    def tr(self, A):
        return Fraction(A[0] + A[3])

    def tau(self, A):
        a, b, c, d = A
        return Fraction((a + d) ** 2, a * d - b * c)

    def pkey(self, A):
        return A

    def is_scalar(self, A):
        return A[1] == 0 and A[2] == 0 and A[0] == A[3]

    def entries(self, A):
        return [Fraction(x) for x in A]

    def from_entries(self, es):
        L = 1
        for e in es:
            e = Fraction(e)
            L = L * e.denominator // gcd(L, e.denominator)
        return _prim_int(*[int(Fraction(e) * L) for e in es])

    def fmt_mat(self, A):
        return f'[[{A[0]}, {A[1]}], [{A[2]}, {A[3]}]]'

    # primes
    def primes_above(self, p):
        return [RationalPrime(self, p)]

    def prime_divisors(self, x):
        """Primes p with v_p(x) ≠ 0."""
        x = Fraction(x)
        out = set()
        for n in (x.numerator, x.denominator):
            out |= set(int(q) for q, _ in flint.fmpz(abs(n)).factor()) if abs(n) > 1 else set()
        return sorted(out)

    # numerics at ∞
    def arb_of(self, x, place, prec=128):
        return flint.arb(flint.fmpq(Fraction(x).numerator, Fraction(x).denominator))

    def acb_of(self, x, place, prec=128):
        return flint.acb(self.arb_of(x, place, prec))

    def sign(self, x, place):
        return (x > 0) - (x < 0)

    def subfield_of(self, elts):
        from .algebra import TraceField
        return TraceField(self, None, [Fraction(x) for x in elts])

    def minpoly_deg(self, x):
        return 1


class RationalPrime:
    def __init__(self, F, p):
        self.F, self.p, self.e, self.f = F, int(p), 1, 1
        self.q = self.p
        self.label = str(p)
        self.tex = str(p)

    def val(self, x):
        if isinstance(x, int):
            return _vp_int(x, self.p)
        x = Fraction(x)
        if x == 0:
            return 10**9
        return _vp_int(x.numerator, self.p) - _vp_int(x.denominator, self.p)

    def val_int(self, n):
        return _vp_int(n, self.p)

    def mat_vals(self, A):
        """(min valuation of the entries, valuation of det) for a primitive integer matrix."""
        return 0, _vp_int(A[0] * A[3] - A[1] * A[2], self.p)

    def residue(self, x):
        """x mod p as an int, for p-integral x."""
        x = Fraction(x)
        return x.numerator * pow(x.denominator, -1, self.p) % self.p

    def __repr__(self):
        return f'({self.p})'


class NumberField:
    """F = ℚ(w) given by an irreducible polynomial P(w). Internally a polredbest model ℚ[y]/(Q)."""
    is_Q = False

    def __init__(self, poly, root=None):
        ps = implicit_mult(str(poly))
        P = pari(f'my(P = {ps}); subst(P, variable(P), x)')
        if not gp('polisirreducible')(P):
            raise ValueError(f'{poly} is not irreducible')
        self.poly_text = str(gp('subst')(P, 'x', 'w'))
        red = gp('polredbest')(P, 1)
        Q = gp('subst')(red[0], 'x', 'y')
        self.Q = Q
        self.nf = gp('nfinit')(Q)
        self.degree = int(gp('poldegree')(Q))
        sig = self.nf[1]
        self.r1, self.r2 = int(sig[0]), int(sig[1])
        # w in the model: red[1] is Mod(a(x), Q(x)), the root of P
        self.w = gp('Mod')(gp('subst')(gp('lift')(red[1]), 'x', 'y'), Q)
        self.zero = gp('Mod')(0, Q)
        self.one = gp('Mod')(1, Q)
        self.identity = (self.one, self.zero, self.zero, self.one)
        self._qpoly = flint.fmpz_poly([int(c) for c in gp('Vecrev')(Q)])
        self._roots_cache = {}
        self._P = P
        self.places_inf = []
        roots = self.nf[5]
        for i in range(self.r1 + self.r2):
            self.places_inf.append(InfinitePlace(self, i, i < self.r1, complex(roots[i])))
        # the embedding the user picked (for display only): index into places_inf
        self.root_index = 0
        if root is not None:
            self.root_index = self._match_root(root)
        self._primes = {}

    def __repr__(self):
        return f'ℚ(w), {self.poly_text} = 0'

    def tex(self):
        return r'\mathbb{Q}(w)'

    def _match_root(self, root):
        if isinstance(root, int) and 0 <= root < len(self.places_inf):
            return root
        z = complex(root)
        best, bi = None, 0
        for i, pl in enumerate(self.places_inf):
            for s in (1, -1):
                wv = complex(self.acb_of(self.w, pl))
                if s == -1:
                    wv = wv.conjugate()
                d = abs(wv - z)
                if best is None or d < best:
                    best, bi = d, i
        return bi

    # elements
    def elt(self, s):
        if isinstance(s, Fraction):
            s = f'{s.numerator}/{s.denominator}'
        if not isinstance(s, str):
            s = str(s)
        v = pari(implicit_mult(s))
        if v.type() == 't_POLMOD':
            return v
        v = gp('subst')(v, 'w', self.w)
        return v if v.type() == 't_POLMOD' else gp('Mod')(v, self.Q)

    def is_zero(self, x):
        return bool(x == self.zero)

    def inv(self, x):
        return 1 / x

    def key(self, x):
        return str(gp('lift')(x))

    def fmt(self, x):
        y = gp('lift')(x)
        # print in terms of w when that is short (degree-1 change of variable), else y
        return str(self._to_w(x))

    def _to_w(self, x):
        # express x as a polynomial in w: solve in the power basis of w
        try:
            if not hasattr(self, '_winv'):
                # matrix of powers of w
                n = self.degree
                M = gp('matrix')(n, n)
                cols = []
                pw = self.one
                for j in range(n):
                    cols.append(gp('Colrev')(gp('lift')(pw), n))
                    pw = pw * self.w
                self._wmat = gp('matconcat')(gp('Vec')(cols)) if n > 1 else gp('Mat')(cols[0])
                self._winv = gp('matsolve')(self._wmat, gp('matid')(n)) if n > 1 else 1 / self._wmat
            v = self._winv * gp('Colrev')(gp('lift')(x), self.degree)
            pol = gp('Polrev')(gp('Vec')(v), 'w')
            return pol
        except Exception:
            return gp('lift')(x)

    def fmt_tex(self, x):
        s = str(self._to_w(x)).replace('*', '')
        return s

    # matrices: tuples of 4 polmods, scaled to rational-primitive integral coordinates
    def _prim(self, es):
        c = gp('content')([gp('lift')(e) for e in es])
        if c == 0:
            raise ZeroDivisionError('zero matrix')
        if c != 1:
            es = [e / c for e in es]
        return tuple(es)

    def mat(self, rows):
        es = [self.elt(x) for r in rows for x in r]
        A = self._prim(es)
        if self.is_zero(self.det(A)):
            raise ValueError('singular matrix')
        return A

    def mmul(self, A, B):
        a, b, c, d = A
        e, f, g, h = B
        return self._prim((a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h))

    def adj(self, A):
        a, b, c, d = A
        return (d, -b, -c, a)

    def det(self, A):
        return A[0] * A[3] - A[1] * A[2]

    def tr(self, A):
        return A[0] + A[3]

    def tau(self, A):
        t = A[0] + A[3]
        return t * t / self.det(A)

    def pkey(self, A):
        for e in A:
            if not self.is_zero(e):
                inv = 1 / e
                return tuple(str(gp('lift')(x * inv)) for x in A)
        raise ZeroDivisionError

    def is_scalar(self, A):
        return self.is_zero(A[1]) and self.is_zero(A[2]) and bool(A[0] == A[3])

    def entries(self, A):
        return list(A)

    def from_entries(self, es):
        return self._prim(list(es))

    def fmt_mat(self, A):
        return '[[' + ', '.join(self.fmt(x) for x in A[:2]) + '], [' + ', '.join(self.fmt(x) for x in A[2:]) + ']]'

    # primes
    def primes_above(self, p):
        p = int(p)
        if p not in self._primes:
            self._primes[p] = [NFPrime(self, pr, i) for i, pr in enumerate(gp('idealprimedec')(self.nf, p))]
        return self._primes[p]

    def prime_divisors(self, x):
        """Rational primes p below the primes 𝔭 with v_𝔭(x) ≠ 0."""
        if self.is_zero(x):
            return []
        N = gp('norm')(x)
        den = gp('denominator')(gp('lift')(x))
        out = set()
        for n in (gp('numerator')(N), gp('denominator')(N), den):
            n = abs(int(n))
            if n > 1:
                out |= set(int(q) for q, _ in flint.fmpz(n).factor())
        return sorted(out)

    # numerics at ∞ (certified, through acb)
    def _root_ball(self, idx, prec):
        k = (idx, prec)
        r = self._roots_cache.get(k)
        if r is None:
            old = flint.ctx.prec
            flint.ctx.prec = prec
            try:
                roots = [z for z, m in self._qpoly.complex_roots()]
            finally:
                flint.ctx.prec = old
            target = complex(self.nf[5][idx])
            r = min(roots, key=lambda z: abs(complex(z) - target))
            self._roots_cache[k] = r
        return r

    def acb_of(self, x, place, prec=128):
        old = flint.ctx.prec
        flint.ctx.prec = prec
        try:
            z = self._root_ball(place.index, prec)
            if place.real:
                z = flint.acb(z.real)
            coeffs = gp('Vecrev')(gp('lift')(x))
            acc = flint.acb(0)
            for c in reversed([flint.fmpq(int(gp('numerator')(c)), int(gp('denominator')(c))) for c in coeffs]):
                acc = acc * z + flint.acb(flint.arb(c))
            return acc
        finally:
            flint.ctx.prec = old

    def arb_of(self, x, place, prec=128):
        return self.acb_of(x, place, prec).real

    def sign(self, x, place):
        """The exact sign of σ(x) at a real place (x ≠ 0 is decided exactly first)."""
        if self.is_zero(x):
            return 0
        prec = 64
        while prec < 1 << 16:
            v = self.arb_of(x, place, prec)
            if v > 0:
                return 1
            if v < 0:
                return -1
            prec *= 2
        raise Undecidable('sign')

    def minpoly_deg(self, x):
        return int(gp('poldegree')(gp('minpoly')(x)))


class NFPrime:
    """A prime 𝔭 of F (PARI prid)."""
    def __init__(self, F, pr, i):
        self.F, self.pr, self.i = F, pr, i
        self.p = int(pr[0])
        self.e, self.f = int(pr[2]), int(pr[3])
        self.q = self.p ** self.f
        self._val = gp('nfeltval')
        self.tex = str(self.p) if F.degree == 1 else self._tex()
        self.label = self.tex

    def _tex(self):
        if self.e * self.f == self.F.degree:
            return f'𝔭|{self.p}' if self.e > 1 else f'({self.p})'
        g = gp('lift')(gp('nfbasistoalg')(self.F.nf, self.pr[1]))
        return f'({self.p}, {self.F.fmt(gp("Mod")(g, self.F.Q))})'

    def val(self, x):
        if self.F.is_zero(x):
            return 10**9
        return int(self._val(self.F.nf, x, self.pr))

    def mat_vals(self, A):
        return min(self.val(x) for x in A), self.val(self.F.det(A))

    def __repr__(self):
        return self.tex


class InfinitePlace:
    def __init__(self, F, index, real, value):
        self.F, self.index, self.real, self.value = F, index, real, value

    def __repr__(self):
        return ('ℝ' if self.real else 'ℂ') + str(self.index)


def make_field(poly=None, root=None):
    if poly is None or str(poly).strip() in ('', 'w', 'x', 'Q', 'QQ'):
        return RationalField()
    P = pari(implicit_mult(str(poly)))
    if int(gp('poldegree')(P)) == 1:
        return RationalField()
    return NumberField(poly, root)


# ───────────────────────── words → matrices; element orders ─────────────────────────

class Group:
    """Γ = ⟨g₁, …, g_r⟩ ⊂ PGL₂(F), with a cache of word values."""

    def __init__(self, F, mats):
        self.F = F
        self.gens = [m for m in mats]
        self.r = len(mats)
        self.ginv = [F.adj(m) for m in mats]
        self._cache = {(): F.identity}

    def letter(self, x):
        return self.gens[x - 1] if x > 0 else self.ginv[-x - 1]

    def eval(self, w):
        w = tuple(w)
        c = self._cache.get(w)
        if c is not None:
            return c
        F = self.F
        if len(w) > 1:
            h = len(w) // 2
            m = F.mmul(self.eval(w[:h]), self.eval(w[h:]))
        else:
            m = self.letter(w[0])
        if len(self._cache) < 200000:
            self._cache[w] = m
        return m

    def is_trivial(self, w):
        return self.F.is_scalar(self.eval(w))


def phi(m):
    r, n, p = m, m, 2
    while p * p <= n:
        if n % p == 0:
            while n % p == 0:
                n //= p
            r -= r // p
        p += 1
    if n > 1:
        r -= r // n
    return r


def max_element_order(deg):
    """The largest m with φ(m) ≤ 2[F:ℚ]: every finite order in PGL₂(F) is at most this."""
    best = 1
    for m in range(1, 8 * deg * deg + 13):
        if phi(m) <= 2 * deg:
            best = m
    return best


def element_order(F, A):
    """The order of A in PGL₂(F) (exact), or None if it is infinite.

    A has finite order m iff τ(A) = tr²/det = 4cos²(πj/m) = 2 + ζ + ζ⁻¹ for a root of unity ζ of
    order m (or A = 1). We test the powers directly up to the bound from φ(m) ≤ 2[F:ℚ].
    """
    if F.is_scalar(A):
        return 1
    t = F.tau(A)
    if F.is_Q:
        # τ ∈ {0, 1, 2, 3} ↔ orders 2, 3, 4, 6 (τ = 4 is parabolic)
        return {0: 2, 1: 3, 2: 4, 3: 6}.get(t) if t in (0, 1, 2, 3) else None
    M = max_element_order(F.degree)
    P = A
    for k in range(2, M + 1):
        P = F.mmul(P, A)
        if F.is_scalar(P):
            return k
    return None


def classify_element(F, A):
    """elliptic (finite order) / parabolic / other, exactly."""
    if F.is_scalar(A):
        return 'identity', 1
    o = element_order(F, A)
    if o is not None:
        return 'elliptic', o
    t = F.tau(A)
    if (F.is_Q and t == 4) or (not F.is_Q and bool(t == 4 * F.one)):
        return 'parabolic', None
    return 'infinite', None


def parse_group(mats, field=None, root=None):
    F = make_field(field, root)
    G = [F.mat(m) for m in mats]
    return F, G
