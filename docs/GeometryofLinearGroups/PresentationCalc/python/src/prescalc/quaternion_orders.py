# ── 7e. Quaternion orders: coset enumeration in N(O[1/S])/k^× (quatOrders.js / quaternionIndex.js) ──

from fractions import Fraction
from time import monotonic

import flint
from cypari import pari

from .arithmetic import free_reduce, gp
from .cgt import EnumerationLimit, subgroup_presentation, to_letters, verify_table
from .algebra import _k_to_F, real_sign


def _raw_mul(F, X, Y):
    return [
        X[0] * Y[0] + X[1] * Y[2],
        X[0] * Y[1] + X[1] * Y[3],
        X[2] * Y[0] + X[3] * Y[2],
        X[2] * Y[1] + X[3] * Y[3],
    ]

from itertools import product as _itertools_product
from math import gcd as _mgcd, lcm as _mlcm, floor as _mfloor, ceil as _mceil


def _fgcd_list(xs):
    g = 0
    for x in xs:
        if x:
            g = _mgcd(g, abs(x))
            if g == 1:
                return 1
    return g


def _norm_flat(v, d):
    if d < 0:
        v = [-x for x in v]
        d = -d
    g = d
    for x in v:
        if x:
            g = _mgcd(g, abs(x))
            if g == 1:
                return (tuple(v), d)
    if g == 0:
        return (tuple(v), 1)
    return (tuple(x // g for x in v), d // g)


# ── Felsch coset enumeration for general signed relators ──

def _cyclic_reduce(w):
    w = list(free_reduce(w))
    while len(w) > 1 and w[0] == -w[-1]:
        w = w[1:-1]
    return tuple(w)


def enumerate_felsch(ngens, relators, subgroup, max_cosets=1_500_000, seconds=10):
    """Felsch Todd–Coxeter for general generators (signed 1-based words), verified via verify_table."""
    W = 2 * ngens
    if ngens == 0:
        return 1, [[]]
    deadline = monotonic() + seconds
    table = [[-1] * W]
    parent = [0]
    ded = []

    def find(c):
        while parent[c] != c:
            parent[c] = parent[parent[c]]
            c = parent[c]
        return c

    rels_cyc = [r for r in (_cyclic_reduce(rel) for rel in relators) if r]
    by_first = [[] for _ in range(W)]
    seen_rot = set()
    for r in rels_cyc:
        lw = to_letters(r)
        inv_lw = [x ^ 1 for x in reversed(lw)]
        for w in (lw, inv_lw):
            m = len(w)
            for i in range(m):
                rot = tuple(w[i:] + w[:i])
                if rot not in seen_rot:
                    seen_rot.add(rot)
                    by_first[rot[0]].append(rot)

    subs = [to_letters(free_reduce(w)) for w in subgroup]
    subs = [w for w in subs if w]

    def define(c, x):
        if len(table) >= max_cosets:
            raise EnumerationLimit('coset limit')
        d = len(table)
        table.append([-1] * W)
        parent.append(d)
        table[c][x] = d
        table[d][x ^ 1] = c
        ded.append((c, x))
        return d

    def coincidence(a, b):
        q = []

        def merge(u, v):
            u, v = find(u), find(v)
            if u == v:
                return
            if v < u:
                u, v = v, u
            parent[v] = u
            q.append(v)

        merge(a, b)
        head = 0
        while head < len(q):
            g = q[head]
            head += 1
            row = table[g]
            for x in range(W):
                dd = row[x]
                if dd < 0:
                    continue
                if table[dd][x ^ 1] == g:
                    table[dd][x ^ 1] = -1
                u, v = find(g), find(dd)
                if table[u][x] >= 0:
                    merge(v, table[u][x])
                elif table[v][x ^ 1] >= 0:
                    merge(u, table[v][x ^ 1])
                else:
                    table[u][x] = v
                    table[v][x ^ 1] = u
                    ded.append((u, x))

    def scan(a, word, fill):
        n = len(word)
        f, i, b, j = a, 0, a, n - 1
        while True:
            while i <= j and table[f][word[i]] >= 0:
                f = find(table[f][word[i]])
                i += 1
            if i > j:
                if f != a:
                    coincidence(f, a)
                return
            while j >= i and table[b][word[j] ^ 1] >= 0:
                b = find(table[b][word[j] ^ 1])
                j -= 1
            if j < i:
                coincidence(f, b)
                return
            if i == j:
                table[f][word[i]] = b
                table[b][word[i] ^ 1] = f
                ded.append((f, word[i]))
                return
            if not fill:
                return
            define(f, word[i])

    def process():
        while ded or subs:
            while ded:
                c0, x = ded.pop()
                c = find(c0)
                for w in by_first[x]:
                    if parent[c] != c:
                        break
                    scan(c, w, False)
                cc = find(c)
                d = table[cc][x]
                if d >= 0:
                    dd = find(d)
                    for w in by_first[x ^ 1]:
                        if parent[dd] != dd:
                            break
                        scan(dd, w, False)
            for w in subs:
                scan(find(0), w, False)
            if not ded:
                break

    try:
        for w in subs:
            scan(find(0), w, True)
        process()
        c, steps = 0, 0
        while c < len(table):
            if parent[c] == c:
                x = 0
                while x < W and parent[c] == c:
                    if table[c][x] < 0:
                        define(c, x)
                        process()
                    x += 1
                    steps += 1
                    if steps % 512 == 0 and monotonic() > deadline:
                        raise EnumerationLimit('time limit')
            c += 1
    except EnumerationLimit as e:
        return None, str(e)

    live = [c for c in range(len(table)) if parent[c] == c]
    num = {c: i for i, c in enumerate(live)}
    compact = [[num[find(table[c][x])] for x in range(W)] for c in live]
    err = verify_table(compact, relators, subgroup)
    if err:
        return None, f'verification: {err}'
    return len(compact), compact


# ── exact ℤ-lattices in ℚ^D via FLINT row-HNF ──

def _lat_from_vecs(vecs, D):
    if not vecs:
        return None
    den = 1
    for _, d in vecs:
        den = _mlcm(den, d)
    rows = [[c * (den // d) for c in v] for v, d in vecs]
    H_full = flint.fmpz_mat(rows).hnf().tolist()
    H = [tuple(int(x) for x in r) for r in H_full if any(x != 0 for x in r)]
    if len(H) < D:
        return None
    g = den
    for r in H:
        for x in r:
            if x:
                g = _mgcd(g, abs(x))
                if g == 1:
                    return (den, tuple(H))
    return (den // g, tuple(tuple(x // g for x in r) for r in H))


def _lat_elems(L):
    den, H = L
    return tuple((r, den) for r in H)


def _lat_eq(L, M):
    return L[0] == M[0] and L[1] == M[1]


def _lat_key(L):
    return L


def _lat_sum(L, M):
    return _lat_from_vecs(_lat_elems(L) + _lat_elems(M), len(L[1]))


def _lat_scale(L, k):
    k = int(k)
    return _lat_from_vecs([(tuple(c * k for c in v), d) for v, d in _lat_elems(L)], len(L[1]))


def _lat_scale_q(L, num, den=1):
    return _lat_from_vecs([(tuple(c * num for c in v), d * den) for v, d in _lat_elems(L)], len(L[1]))


def _lat_det(L):
    den, H = L
    D = len(H)
    num = 1
    for i in range(D):
        num *= H[i][i]
    return Fraction(num, den ** D)


def _lat_index(L, M):
    return _lat_det(L) / _lat_det(M)


def _lat_coords_in(L, x):
    den, H = L
    D = len(H)
    xv, xd = x
    out = [Fraction(0)] * D
    for j in range(D):
        val = Fraction(xv[j] * den, xd)
        for i in range(j):
            if H[i][j] and out[i]:
                val -= H[i][j] * out[i]
        out[j] = val / H[j][j]
    return out


def _lat_contains(L, x):
    return all(c.denominator == 1 for c in _lat_coords_in(L, x))


def _lat_contains_lat(L, M):
    return all(_lat_contains(L, x) for x in _lat_elems(M))


def _lat_dual(L):
    den, H = L
    D = len(H)
    X = [[Fraction(0)] * D for _ in range(D)]
    for j in range(D):
        for i in range(D - 1, -1, -1):
            s = Fraction(1 if i == j else 0)
            for k in range(i + 1, D):
                if H[i][k] and X[k][j]:
                    s -= H[i][k] * X[k][j]
            X[i][j] = s / H[i][i]
    elems = []
    for j in range(D):
        col = [X[i][j] * den for i in range(D)]
        dd = 1
        for q in col:
            dd = _mlcm(dd, q.denominator)
        elems.append((tuple(int(q * dd) for q in col), dd))
    return _lat_from_vecs(elems, D)


def _lat_intersect(L, M):
    return _lat_dual(_lat_sum(_lat_dual(L), _lat_dual(M)))


# ── Exact helper around trace field k = ℚ(θ) ──

class _KField:
    """Fast exact arithmetic in k = ℚ[y]/(pol), backed by PARI for O_k, bnfinit, ideals, and signs."""

    def __init__(self, pol, nf=None):
        self.pol = pari(pol) if not isinstance(pol, type(pari(1))) else pol
        self.n = int(gp('poldegree')(self.pol))
        self.is_Q = (self.n == 1)
        if self.is_Q:
            self.pol = pari('y')
            self.nf = nf or gp('nfinit')(self.pol)
            self.bnf = None
            self.disc = 1
            self.r1, self.r2 = 1, 0
            self.one = ((1,), 1)
            self.zero = ((0,), 1)
            self.ok_basis = (self.one,)
            self.ok_lat = _lat_from_vecs([self.one], 1)
            self.unit_classes = [((1,), 1), ((-1,), 1)]
            self._roots_f = [0.0]
            self._bnf_cache = {}
            return

        self.nf = nf or gp('nfinit')(self.pol)
        self.bnf = gp('bnfinit')(self.pol, 1)
        sig = self.nf[1]
        self.r1, self.r2 = int(sig[0]), int(sig[1])
        self.disc = int(gp('nfdisc')(self.pol))
        self.one = ((1,) + (0,) * (self.n - 1), 1)
        self.zero = ((0,) * self.n, 1)

        # Multiplication table of 1, y, ..., y^{n-1} mod pol
        n = self.n
        self._mul_tab = [[None] * n for _ in range(n)]
        for a in range(n):
            for b in range(n):
                prod = gp('Mod')(pari(f'y^{a + b}'), self.pol)
                lf = gp('lift')(prod)
                qs = [Fraction(str(gp('polcoeff')(lf, k, 'y'))) for k in range(n)]
                L = 1
                for q in qs:
                    L = _mlcm(L, q.denominator)
                self._mul_tab[a][b] = (tuple(int(q * L) for q in qs), L)

        # Traces Tr(y^k)
        self._tr_tab = []
        for k in range(n):
            tr = gp('trace')(gp('Mod')(pari(f'y^{k}'), self.pol))
            self._tr_tab.append(Fraction(str(tr)))

        # O_k integral basis via nfbasis(pol)
        zk = list(gp('nfbasis')(self.pol))
        self.ok_basis = tuple(self.from_pari(b) for b in zk)
        self.ok_lat = _lat_from_vecs(self.ok_basis, n)
        # Transition: O_k vector -> θ-coords (columns = ok_basis), for PARI nfbasistoalg
        self._roots_f = [float(gp('real')(r)) for r in gp('polrootsreal')(self.pol)]

        # Reliable access to B.clgp[1] and B.fu without fixed tuple indices:
        info = gp('B -> [B.clgp[1], B.fu]')(self.bnf)
        self.class_number = int(info[0])
        self.fu = [self.from_pari(u) for u in list(info[1])]
        self.unit_classes = []
        m_u = len(self.fu)
        for mask in range(1 << (m_u + 1)):
            u = self.one
            for i in range(m_u):
                if (mask >> i) & 1:
                    u = self.mul(u, self.fu[i])
            if (mask >> m_u) & 1:
                u = self.neg(u)
            self.unit_classes.append(u)

    def from_pari(self, x):
        lf = gp('lift')(x)
        qs = [Fraction(str(gp('polcoeff')(lf, k, 'y'))) for k in range(self.n)]
        L = 1
        for q in qs:
            L = _mlcm(L, q.denominator)
        return _norm_flat([int(q * L) for q in qs], L)

    def to_pari(self, x):
        v, d = x
        if self.is_Q:
            return pari(f'{v[0]}/{d}')
        terms = '+'.join(f'({c})*y^{i}' for i, c in enumerate(v) if c) or '0'
        return gp('Mod')(pari(f'({terms})/({d})'), self.pol)

    def is_zero(self, x):
        return all(c == 0 for c in x[0])

    def eq(self, x, y):
        return x == y

    def neg(self, x):
        return (tuple(-c for c in x[0]), x[1])

    def scale(self, x, num, den=1):
        return _norm_flat([c * int(num) for c in x[0]], x[1] * int(den))

    def add(self, x, y):
        xv, xd = x
        yv, yd = y
        return _norm_flat([xv[i] * yd + yv[i] * xd for i in range(self.n)], xd * yd)

    def sub(self, x, y):
        xv, xd = x
        yv, yd = y
        return _norm_flat([xv[i] * yd - yv[i] * xd for i in range(self.n)], xd * yd)

    def mul(self, x, y):
        if self.is_Q:
            return _norm_flat([x[0][0] * y[0][0]], x[1] * y[1])
        xv, xd = x
        yv, yd = y
        n = self.n
        acc = [Fraction(0)] * n
        for a in range(n):
            if not xv[a]:
                continue
            for b in range(n):
                if not yv[b]:
                    continue
                pv, pd = self._mul_tab[a][b]
                f = Fraction(xv[a] * yv[b], pd)
                for k in range(n):
                    if pv[k]:
                        acc[k] += f * pv[k]
        L = xd * yd
        for q in acc:
            L = _mlcm(L, q.denominator)
        # careful: acc already doesn't include 1/(xd*yd)
        L2 = 1
        for q in acc:
            L2 = _mlcm(L2, q.denominator)
        return _norm_flat([int(q * L2) for q in acc], L2 * xd * yd)

    def inv(self, x):
        if self.is_Q:
            return _norm_flat([x[1]], x[0][0])
        return self.from_pari(1 / self.to_pari(x))

    def div(self, x, y):
        return self.mul(x, self.inv(y))

    def trace(self, x):
        if self.is_Q:
            return Fraction(x[0][0], x[1])
        v, d = x
        return sum(v[k] * self._tr_tab[k] for k in range(self.n)) / d

    def norm(self, x):
        if self.is_Q:
            return Fraction(x[0][0], x[1])
        return Fraction(str(gp('norm')(self.to_pari(x))))

    def in_ok(self, x):
        if self.is_Q:
            return x[1] == 1
        return _lat_contains(self.ok_lat, x)

    def totally_positive(self, x, places=None):
        if self.is_Q:
            return x[0][0] * x[1] > 0
        px = self.to_pari(x)
        idxs = range(self.r1) if places is None else places
        for i in idxs:
            if real_sign(self.pol, self.nf, i, px) <= 0:
                return False
        return True

    def prime_desc(self, pr):
        """Given rational int p (for ℚ) or PARI prime ideal pr, return prime dict {p, N, L, inv, key, pr}."""
        if self.is_Q:
            p = int(pr)
            L = _lat_from_vecs([((p,), 1)], 1)
            inv = _lat_from_vecs([((1,), p)], 1)
            return dict(p=p, N=p, L=L, inv=inv, key=('Q', p), pr=p)
        p = int(pr[0])
        f = int(pr[3])
        N = p ** f
        def ideal_lat_from_hnf(H):
            vecs = []
            for j in range(self.n):
                acc = self.zero
                for i in range(self.n):
                    c = Fraction(str(H[i, j]))
                    if c:
                        acc = self.add(acc, self.scale(self.ok_basis[i], c.numerator, c.denominator))
                vecs.append(acc)
            return _lat_from_vecs(vecs, self.n)

        H = gp('idealhnf')(self.nf, pr)
        Hinv = gp('idealinv')(self.nf, pr)
        L = ideal_lat_from_hnf(H)
        inv = ideal_lat_from_hnf(Hinv)
        return dict(p=p, N=N, L=L, inv=inv, key=(p, _lat_key(L)), pr=pr)

    def primes_above(self, p):
        if self.is_Q:
            return [self.prime_desc(int(p))]
        return [self.prime_desc(pr) for pr in gp('idealprimedec')(self.nf, int(p))]

    def valuation(self, x, P):
        if self.is_Q:
            n, d = x[0][0], x[1]
            p = P['p']
            if n == 0:
                return 10**9
            v = 0
            while n % p == 0:
                n //= p
                v += 1
            while d % p == 0:
                d //= p
                v -= 1
            return v
        return int(gp('nfeltval')(self.nf, self.to_pari(x), P['pr']))

    def ideal_of(self, elems):
        gens = []
        for x in elems:
            if not self.is_zero(x):
                for w in self.ok_basis:
                    gens.append(self.mul(x, w))
        return _lat_from_vecs(gens, self.n)

    def ideal_mul(self, A, B):
        return _lat_from_vecs([self.mul(a, b) for a in _lat_elems(A) for b in _lat_elems(B)], self.n)

    def generator(self, L):
        if self.is_Q:
            return ((abs(L[1][0][0]),), L[0])
        den = L[0]
        Lint = _lat_scale(L, den) if den != 1 else L
        # Express Lint in O_k-basis columns for bnfisprincipal
        cols = []
        for e in _lat_elems(Lint):
            cs = _lat_coords_in(self.ok_lat, e)
            cols.append([int(c) for c in cs])
        M = pari.matrix(self.n, len(cols), [cols[j][i] for i in range(self.n) for j in range(len(cols))])
        H_zk = gp('mathnf')(M)
        bp = gp('bnfisprincipal')(self.bnf, H_zk, 3)
        g = self.from_pari(gp('nfbasistoalg')(self.nf, bp[1]))
        if den != 1:
            g = self.scale(g, 1, den)
        return g

    def positive_generators(self, L, places=None):
        g = self.generator(L)
        if g is None:
            return []
        return [x for x in (self.mul(g, u) for u in self.unit_classes) if self.totally_positive(x, places)]

    def logs(self, x):
        if self.is_Q:
            return []
        import math
        px = self.to_pari(x)
        # Use PARI nfeltembed at real places (precision floats)
        vals = gp('nfeltembed')(self.nf, px)
        return [math.log(abs(float(gp('real')(vals[i])))) for i in range(self.r1)] + [2.0 * math.log(abs(complex(float(gp('real')(vals[self.r1 + j])), float(gp('imag')(vals[self.r1 + j]))))) for j in range(self.r2)]

    def balance_unit(self, nu):
        if self.n <= 1 or self.r1 + self.r2 <= 1:
            return None
        U = self.fu
        if not U:
            return None
        v = self.logs(nu)
        w = [1 if i < self.r1 else 2 for i in range(self.r1 + self.r2)]
        mean = sum(w[i] * v[i] for i in range(len(v))) / self.n
        L = [self.logs(u) for u in U]
        t = [mean - x for x in v]
        m = len(L)
        # Solve normal equations m × m
        A = [[sum(4.0 * L[a][i] * L[b][i] for i in range(len(v))) for b in range(m)] for a in range(m)]
        rhs = [sum(2.0 * L[a][i] * t[i] for i in range(len(v))) for a in range(m)]
        for c in range(m):
            p = max(range(c, m), key=lambda i: abs(A[i][c]))
            A[c], A[p] = A[p], A[c]
            rhs[c], rhs[p] = rhs[p], rhs[c]
            if abs(A[c][c]) < 1e-15:
                return None
            for i in range(m):
                if i != c:
                    f = A[i][c] / A[c][c]
                    for j in range(c, m):
                        A[i][j] -= f * A[c][j]
                    rhs[i] -= f * rhs[c]
        ms = [round(rhs[i] / A[i][i]) for i in range(m)]
        if all(e == 0 for e in ms):
            return None
        u = self.one
        for e, b in zip(ms, U):
            base = b if e > 0 else self.inv(b)
            for _ in range(abs(e)):
                u = self.mul(u, base)
        return u


class _QAlgebra:
    """Exact A = (α, β)_k over _KField with flat ℚ^{4n}-coordinates and bilinear form Tr_{k/ℚ}∘nrd."""

    def __init__(self, K, alpha, beta):
        assert alpha[1] == 1 and beta[1] == 1, 'α, β must be integral'
        self.K, self.alpha, self.beta = K, alpha, beta
        self.n = n = K.n
        self.D = D = 4 * n
        self.ab = K.mul(alpha, beta)
        coef = (K.one, K.neg(alpha), K.neg(beta), self.ab)
        ent = []
        den = 1
        for c in range(4):
            for a in range(n):
                for b in range(n):
                    # θ^{a+b} via _mul_tab
                    if n == 1:
                        prod = ((1,), 1)
                    else:
                        prod = K._mul_tab[a][b]
                    tr = K.trace(K.mul(coef[c], prod))
                    ent.append((c * n + a, c * n + b, tr))
                    den = _mlcm(den, tr.denominator)
        G = [[0] * D for _ in range(D)]
        for i, j, tr in ent:
            G[i][j] = int(tr * den)
        self.G = G
        self.Gden = den

    def blocks(self, x):
        n = self.n
        v, d = x
        return [_norm_flat(v[c * n:(c + 1) * n], d) for c in range(4)]

    def from_blocks(self, bl):
        D_den = 1
        for b in bl:
            D_den = _mlcm(D_den, b[1])
        v = []
        for b in bl:
            f = D_den // b[1]
            v.extend(c * f for c in b[0])
        return _norm_flat(v, D_den)

    def one(self):
        return ((1,) + (0,) * (self.D - 1), 1)

    def mul(self, x, y):
        K, n = self.K, self.n
        X = self.blocks(x)
        Y = self.blocks(y)
        al, be, ab = self.alpha, self.beta, self.ab
        m = K.mul
        c0 = K.add(K.add(m(X[0], Y[0]), m(al, m(X[1], Y[1]))), K.sub(m(be, m(X[2], Y[2])), m(ab, m(X[3], Y[3]))))
        c1 = K.add(K.add(m(X[0], Y[1]), m(X[1], Y[0])), K.sub(m(be, m(X[3], Y[2])), m(be, m(X[2], Y[3]))))
        c2 = K.add(K.add(m(X[0], Y[2]), m(X[2], Y[0])), K.sub(m(al, m(X[1], Y[3])), m(al, m(X[3], Y[1]))))
        c3 = K.add(K.add(m(X[0], Y[3]), m(X[3], Y[0])), K.sub(m(X[1], Y[2]), m(X[2], Y[1])))
        return self.from_blocks((c0, c1, c2, c3))

    def conj(self, x):
        n = self.n
        v, d = x
        return (tuple(c if i < n else -c for i, c in enumerate(v)), d)

    def nrd(self, x):
        p = self.mul(x, self.conj(x))
        return _norm_flat(p[0][:self.n], p[1])

    def trd(self, x):
        return _norm_flat([2 * c for c in x[0][:self.n]], x[1])

    def bil(self, x, y):
        s = 0
        xv, xd = x
        yv, yd = y
        G = self.G
        for i, xi in enumerate(xv):
            if not xi:
                continue
            row = G[i]
            for j, yj in enumerate(yv):
                if yj and row[j]:
                    s += xi * row[j] * yj
        return Fraction(s, self.Gden * xd * yd)

    def scale_k(self, x, c):
        return self.from_blocks([self.K.mul(b, c) for b in self.blocks(x)])

    def conj_by(self, x, y):
        return self.scale_k(self.mul(self.mul(x, y), self.conj(x)), self.K.inv(self.nrd(x)))

    def key(self, x):
        bl = self.blocks(x)
        c = next(i for i, b in enumerate(bl) if not self.K.is_zero(b))
        t = self.K.inv(bl[c])
        return tuple(self.K.mul(b, t) for b in bl)

    def prim(self, x):
        if self.K.n > 1 and self.K.r1 + self.K.r2 > 1:
            u = self.K.balance_unit(self.nrd(x))
            if u is not None:
                x = self.scale_k(x, u)
        v = x[0]
        g = _fgcd_list(v) or 1
        for c in v:
            if c:
                if c < 0:
                    g = -g
                break
        return (tuple(c // g for c in v), 1)


def _short_vectors_gram(E, bil_fn, bound_frac):
    """Exact vectors x = ∑ c_i E[i] (c ∈ ℤ^m nonzero, up to ±) with bil(x, x) <= bound_frac via PARI qflll+qfminim."""
    m = len(E)
    qs = [[bil_fn(E[i], E[j]) for j in range(m)] for i in range(m)]
    gd = 1
    for r in qs:
        for q in r:
            gd = _mlcm(gd, q.denominator)
    M_int = [[int(qs[i][j] * gd) for j in range(m)] for i in range(m)]
    P_G = pari.matrix(m, m, [M_int[i][j] for i in range(m) for j in range(m)])
    U = gp('qflll')(P_G, 1)
    G_red = gp('mattranspose')(U) * P_G * U
    b_int = _mfloor(bound_frac * gd) + 1
    if b_int <= 0:
        return []
    res = gp('qfminim')(G_red, pari(str(b_int)), 400000, 2)
    V = U * res[2]
    nc = int(gp('matsize')(V)[1])
    out = []
    for col in range(nc):
        cs = [int(V[row, col]) for row in range(m)]
        v = [0] * len(E[0][0])
        d0 = E[0][1]
        for ci, (ev, ed) in zip(cs, E):
            if ci:
                # E[i] all share denominator after _lat_elems or scale
                for j, val in enumerate(ev):
                    v[j] += ci * val * (d0 // ed if d0 == ed else 1)
        # General linear combination if denominators differ:
        if any(e[1] != d0 for e in E):
            dl = 1
            for _, ed in E:
                dl = _mlcm(dl, ed)
            v = [0] * len(E[0][0])
            for ci, (ev, ed) in zip(cs, E):
                if ci:
                    f = ci * (dl // ed)
                    for j, val in enumerate(ev):
                        v[j] += f * val
            x = _norm_flat(v, dl)
        else:
            x = _norm_flat(v, d0)
        if bil_fn(x, x) <= bound_frac:
            out.append(x)
    return out


def _reduce_basis_Q(K, QA0, quats):
    """Find smaller LLL-reduced basis (1, I, J, IJ) for A = (α, β)_k."""
    n = K.n
    pool = list(quats)
    letters = list(quats) + [QA0.conj(x) for x in quats]
    for x in letters:
        for y in letters:
            pool.append(QA0.prim(QA0.mul(x, y)))
    gens = []
    for x in pool:
        p = _norm_flat((0,) * n + x[0][n:], x[1])
        if any(c != 0 for c in p[0]):
            for w in K.ok_basis:
                gens.append(QA0.scale_k(p, w))
    L = _lat_from_vecs([(x[0][n:], x[1]) for x in gens], 3 * n)
    if L is None:
        return None
    pad = lambda x: _norm_flat((0,) * n + x[0], x[1])
    E = [pad(e) for e in _lat_elems(L)]
    m = len(E)
    qs = [[QA0.bil(E[i], E[j]) for j in range(m)] for i in range(m)]
    gd = 1
    for r in qs:
        for q in r:
            gd = _mlcm(gd, q.denominator)
    P_G = pari.matrix(m, m, [int(qs[i][j] * gd) for i in range(m) for j in range(m)])
    U = gp('qflll')(P_G, 1)
    red = []
    for col in range(m):
        dl = 1
        for _, ed in E:
            dl = _mlcm(dl, ed)
        v = [0] * QA0.D
        for row in range(m):
            ci = int(U[row, col])
            if ci:
                f = ci * (dl // E[row][1])
                for j, val in enumerate(E[row][0]):
                    v[j] += f * val
        red.append(_norm_flat(v, dl))

    def ip(x, y):
        p = QA0.mul(x, QA0.conj(y))
        return _norm_flat(p[0][:n], p[1])

    def integral_pure(P):
        a0 = K.neg(QA0.nrd(P))
        m_d = a0[1]
        a_scaled = K.scale(a0, m_d * m_d)
        content = _fgcd_list(a_scaled[0]) or 1
        sq = 1
        if content > 1:
            for p, e in flint.fmpz(content).factor():
                sq *= int(p) ** (e // 2)
        a_clean = _norm_flat([c // (sq * sq) for c in a_scaled[0]], 1)
        P_new = _norm_flat([c * m_d for c in P[0]], P[1] * sq)
        return P_new, a_clean

    i0 = next((i for i, v in enumerate(red) if not K.is_zero(QA0.nrd(v))), -1)
    if i0 < 0:
        return None
    I_p, alpha = integral_pure(red[i0])
    best = None
    best_norm = None
    for i, v in enumerate(red):
        if i == i0:
            continue
        t = K.div(ip(v, I_p), ip(I_p, I_p))
        tI = QA0.scale_k(I_p, t)
        Jp = _norm_flat([v[0][j] * tI[1] - tI[0][j] * v[1] for j in range(QA0.D)], v[1] * tI[1])
        if all(c == 0 for c in Jp[0]) or K.is_zero(QA0.nrd(Jp)):
            continue
        J_p, beta = integral_pure(Jp)
        nm = abs(K.norm(beta))
        if best is None or nm < best_norm:
            best = (J_p, beta)
            best_norm = nm
    if best is None:
        return None
    J_p, beta = best
    K_p = QA0.mul(I_p, J_p)
    QA = _QAlgebra(K, alpha, beta)
    basis = [QA0.one(), I_p, J_p, K_p]
    norms = [ip(e, e) for e in basis]
    to_new = lambda x: QA.prim(QA.from_blocks([K.div(ip(x, e), norms[i]) for i, e in enumerate(basis)]))

    def back(y):
        acc = (tuple([0] * QA0.D), 1)
        for c, b in zip(QA.blocks(y), basis):
            t = QA0.scale_k(b, c)
            acc = _norm_flat([acc[0][j] * t[1] + t[0][j] * acc[1] for j in range(QA0.D)], acc[1] * t[1])
        return QA0.prim(acc)

    out = [to_new(q) for q in quats]
    for q_old, q_new in zip(quats, out):
        assert QA0.key(back(q_new)) == QA0.key(q_old), 'basis reduction mismatch'
    return dict(QA=QA, quats=out, basis=basis, back=back)


def quaternion_algebra_data(F, K, gens):
    """Build exact _KField, _QAlgebra, quaternion images of gens, and back-map to M₂(F)."""
    Kf = _KField(K.pol, None if K.is_Q else K.nf)
    G_f = list(gens)

    def to_K(a_F):
        try:
            x = K.from_F(a_F)
            return Kf.from_pari(x)
        except Exception:
            return None

    def k_to_F(x):
        if K.is_Q:
            q = Fraction(x[0][0], x[1])
            return q if F.is_Q else (q.numerator * F.one) / q.denominator
        px = Kf.to_pari(x)
        return _k_to_F(K, px) if not F.is_Q else Kf.to_pari(x)

    def half(g):
        g2 = _raw_mul(F, g, g)
        dt = F.det(g)
        return [e / dt for e in g2]

    pool = list(G_f)
    for i in range(len(G_f)):
        for j in range(len(G_f)):
            if j != i:
                pool.append(_raw_mul(F, G_f[i], G_f[j]))
                pool.append(_raw_mul(F, G_f[i], F.adj(G_f[j])))
    Hs = [half(g) for g in pool[:40]]

    def pure(M):
        t = to_K(M[0] + M[3])
        if t is None:
            return None
        sh = k_to_F(Kf.scale(t, 1, 2))
        return [M[0] - sh, M[1], M[2], M[3] - sh]

    def scaled_P(P):
        dt = P[0] * P[3] - P[1] * P[2]
        a0 = to_K(-dt)
        if a0 is None or Kf.is_zero(a0):
            return None
        m_d = a0[1]
        a_s = Kf.scale(a0, m_d * m_d)
        content = _fgcd_list(a_s[0]) or 1
        sq = 1
        if content > 1:
            for p, e in flint.fmpz(content).factor():
                sq *= int(p) ** (e // 2)
        a_clean = _norm_flat([c // (sq * sq) for c in a_s[0]], 1)
        sc = Fraction(m_d, sq)
        P_sc = [e * (sc.numerator * F.one if not F.is_Q else sc) / sc.denominator for e in P]
        return P_sc, a_clean

    cands = []
    for X in Hs:
        P = pure(X)
        if P is not None and any(not F.is_zero(e) for e in P):
            cands.append(P)
    best_I = None
    best_I_nm = None
    for P in cands:
        res = scaled_P(P)
        if res is None:
            continue
        nm = abs(Kf.norm(res[1]))
        if best_I is None or nm < best_I_nm:
            best_I, best_I_nm = res, nm
    if best_I is None:
        return None
    I_m, alpha = best_I

    best_J = None
    best_J_nm = None
    two_al_F = k_to_F(Kf.scale(alpha, 2))
    for P in cands:
        PI = _raw_mul(F, P, I_m)
        t = to_K(PI[0] + PI[3])
        if t is None:
            continue
        f_sh = k_to_F(t) / two_al_F
        J1 = [P[k] - f_sh * I_m[k] for k in range(4)]
        if all(F.is_zero(e) for e in J1):
            continue
        res = scaled_P(J1)
        if res is None:
            continue
        nm = abs(Kf.norm(res[1]))
        if best_J is None or nm < best_J_nm:
            best_J, best_J_nm = res, nm
    if best_J is None:
        return None
    J_m, beta = best_J
    K_m = _raw_mul(F, I_m, J_m)
    ONE_F = [F.one, F.zero, F.zero, F.one] if not F.is_Q else [1, 0, 0, 1]
    E_m = [ONE_F, I_m, J_m, K_m]
    QA0 = _QAlgebra(Kf, alpha, beta)
    sqs = [Kf.one, alpha, beta, Kf.neg(QA0.ab)]

    def coords(X):
        cs = []
        for i in range(4):
            XE = _raw_mul(F, X, E_m[i])
            t = to_K(XE[0] + XE[3])
            if t is None:
                return None
            cs.append(Kf.div(t, Kf.scale(sqs[i], 2)))
        Y = [F.zero if not F.is_Q else 0] * 4
        for ci, Ei in zip(cs, E_m):
            cf = k_to_F(ci)
            for k in range(4):
                Y[k] = Y[k] + cf * Ei[k]
        if any(not F.is_zero(Y[k] - X[k]) for k in range(4)):
            return None
        return cs

    def quat_of(g):
        tr = g[0] + g[3]
        dt = g[0] * g[3] - g[1] * g[2]
        if not F.is_zero(tr):
            sc = tr / dt
            cs = coords([e * sc for e in g])
            return QA0.prim(QA0.from_blocks(cs)) if cs else None
        for i in range(1, 4):
            y = _raw_mul(F, g, E_m[i])
            ty = y[0] + y[3]
            if F.is_zero(ty):
                continue
            dty = y[0] * y[3] - y[1] * y[2]
            cs = coords([e * (ty / dty) for e in y])
            if not cs:
                return None
            ei = [Kf.zero, Kf.zero, Kf.zero, Kf.zero]
            ei[i] = Kf.one
            return QA0.prim(QA0.mul(QA0.from_blocks(cs), QA0.from_blocks(ei)))
        return None

    quats0 = []
    for g in G_f:
        q = quat_of(g)
        if q is None:
            return None
        quats0.append(q)

    def to_F_raw(q):
        M = [F.zero if not F.is_Q else 0] * 4
        for c, Ei in zip(QA0.blocks(q), E_m):
            if not Kf.is_zero(c):
                cf = k_to_F(c)
                for k in range(4):
                    M[k] = M[k] + cf * Ei[k]
        return F.from_entries(M)

    if Kf.r2 == 0 and Kf.totally_positive(Kf.neg(alpha)) and Kf.totally_positive(Kf.neg(beta)):
        red = _reduce_basis_Q(Kf, QA0, quats0)
        if red is not None:
            back = red['back']
            return dict(K=Kf, QA=red['QA'], quats=red['quats'], to_F=lambda q: to_F_raw(back(q)))
    return dict(K=Kf, QA=QA0, quats=quats0, to_F=to_F_raw)


# ── Orders: discriminant, closure, index-q maximalization ──

def _disc_of(L, QA):
    E = _lat_elems(L)
    D = len(E)
    T = [[QA.bil(a, b) * 2 for b in E] for a in E]
    den = 1
    for r in T:
        for q in r:
            den = _mlcm(den, q.denominator)
    M_fl = flint.fmpz_mat([[int(q * den) for q in r] for r in T])
    det_int = abs(int(M_fl.det()))
    return Fraction(det_int, den ** D)


def _close_order(L, QA, min_disc=None, max_iter=40):
    D = QA.D
    for _ in range(max_iter):
        E = _lat_elems(L)
        more = list(E) + [QA.mul(x, y) for x in E for y in E]
        M = _lat_from_vecs(more, D)
        if M is None:
            return None
        if _lat_eq(M, L):
            return L
        L = M
        dsc = _disc_of(L, QA)
        if dsc.denominator != 1:
            return None
        if min_disc:
            dn = dsc.numerator
            for q, v in min_disc:
                vv = 0
                t = dn
                while t % q == 0:
                    t //= q
                    vv += 1
                if vv < v:
                    return None
    return None


def _vp_int(x, p):
    if x == 0:
        return 10**9
    v = 0
    x = abs(x)
    while x % p == 0:
        x //= p
        v += 1
    return v


def _kernel_mod_p(T_rows, p):
    """Basis of right kernel of integer matrix T over 𝔽_p."""
    n = len(T_rows)
    M = [[x % p for x in r] for r in T_rows]
    piv_cols = []
    row = 0
    for c in range(n):
        if row >= n:
            break
        p0 = next((i for i in range(row, n) if M[i][c] != 0), -1)
        if p0 < 0:
            continue
        M[row], M[p0] = M[p0], M[row]
        iv = pow(M[row][c], -1, p)
        M[row] = [(x * iv) % p for x in M[row]]
        for i in range(n):
            if i != row and M[i][c]:
                f = M[i][c]
                M[i] = [(M[i][k] - f * M[row][k]) % p for k in range(n)]
        piv_cols.append(c)
        row += 1
    piv_set = set(piv_cols)
    free = [c for c in range(n) if c not in piv_set]
    basis = []
    for fc in free:
        v = [0] * n
        v[fc] = 1
        for i, pc in enumerate(piv_cols):
            v[pc] = (-M[i][fc]) % p
        basis.append(v)
    return basis


def _index_q_overorders(L, QA, q, max_candidates=200000):
    K = QA.K
    E = _lat_elems(L)
    D = QA.D
    T = []
    for a in E:
        row = []
        for b in E:
            val = 2 * QA.bil(a, b)
            assert val.denominator == 1, 'internal: not an order'
            row.append(val.numerator)
        T.append(row)
    ker = _kernel_mod_p(T, q)
    k = len(ker)
    if k == 0:
        return
    total = q ** k
    if total > max_candidates:
        raise RuntimeError(f'order far from maximal at {q}')
    L_den, L_H = L
    seen = set()
    for idx in range(1, total):
        t = idx
        c = []
        for _ in range(k):
            c.append(t % q)
            t //= q
        top = k - 1
        while c[top] == 0:
            top -= 1
        if c[top] != 1:
            continue
        r = [sum(c[i] * ker[i][j] for i in range(k)) % q for j in range(D)]
        v = [sum(r[j] * L_H[j][l] for j in range(D)) for l in range(D)]
        x = _norm_flat(v, L_den * q)
        if not K.in_ok(QA.trd(x)) or not K.in_ok(QA.nrd(x)):
            continue
        M = _close_order(_lat_from_vecs(list(E) + [x], D), QA)
        if M is None:
            continue
        mk = _lat_key(M)
        if mk in seen:
            continue
        seen.add(mk)
        yield M


def _maximalize_at(L, QA, q, target=None):
    for _ in range(64):
        if target is not None and _vp_int(_disc_of(L, QA).numerator, q) <= target:
            return L
        nxt = next(_index_q_overorders(L, QA, q), None)
        if nxt is None:
            return L
        L = nxt
    raise RuntimeError(f'maximalization at {q} did not settle')


# ── Exact definite quaternion index and presentation ──

def definite_index_Q_NF(F, K, A, G, S_in, names=None, seconds=10, max_cosets=1_500_000,
                        max_norm=400, max_reps=48, build_seconds=25, want_presentation=True,
                        max_pres_size=20000):
    """Exact [Λ : Γ] for Λ = N(O[1/S])/k^× in a totally definite quaternion algebra, plus presentation."""
    t0 = monotonic()
    build_deadline = t0 + build_seconds
    S_raw = list(S_in or [])
    if not S_raw:
        return None
    if not K.is_Q and getattr(K, 'r2', 0) > 0:
        return None
    # Verify A is totally definite
    expected_r1 = 1 if K.is_Q else K.r1
    if len(A.ram_real) != expected_r1:
        return None

    QD = quaternion_algebra_data(F, K, G)
    if QD is None:
        return dict(index=None, error='could not construct quaternion algebra basis')
    Kf, QA, X0 = QD['K'], QD['QA'], QD['quats']
    n, D = Kf.n, QA.D
    if not Kf.totally_positive(Kf.neg(QA.alpha)) or not Kf.totally_positive(Kf.neg(QA.beta)):
        return None
    if not Kf.is_Q and Kf.class_number != 1:
        return dict(index=None, error='trace field has class number > 1')

    S = [Kf.prime_desc(pr) for pr in S_raw]
    if any(P['N'] > max_norm for P in S):
        return dict(index=None, error=f'prime in S has norm > {max_norm}')
    ram = [Kf.prime_desc(pr) for pr in A.ram_finite]
    in_S = {P['key'] for P in S}
    is_ram = {P['key'] for P in ram}
    if any(P['key'] in is_ram for P in S):
        return dict(index=None, error='A is ramified at a prime of S')

    ONE = QA.one()
    ONEKEY = QA.key(ONE)
    conj_lat = lambda x, L: _lat_from_vecs([QA.conj_by(x, b) for b in _lat_elems(L)], D)
    mul_lat = lambda L, M: _lat_from_vecs([QA.mul(a, b) for a in _lat_elems(L) for b in _lat_elems(M)], D)
    k_lat = lambda ks, L: _lat_from_vecs([QA.scale_k(b, c) for c in ks for b in _lat_elems(L)], D)
    idx_int = lambda L1, L2: _lat_index(L2, _lat_sum(L1, L2))

    # Parity kernel K_even at split primes outside S
    X = list(X0)
    bad = []
    seen_bad = set()
    for x in X:
        nm = Kf.norm(QA.nrd(x))
        for q_int in (nm.numerator, nm.denominator):
            if abs(q_int) <= 1:
                continue
            for p_rat, _ in flint.fmpz(abs(q_int)).factor():
                for P in Kf.primes_above(int(p_rat)):
                    if P['key'] in in_S or P['key'] in is_ram:
                        continue
                    if Kf.valuation(QA.nrd(x), P) % 2 != 0 and P['key'] not in seen_bad:
                        seen_bad.add(P['key'])
                        bad.append(P)

    kernel_index = 1
    k_given_words = [(i + 1,) for i in range(len(X))]
    parity_reps = None
    parity_of = None
    if bad:
        parity_of = lambda x: tuple(Kf.valuation(QA.nrd(x), P) % 2 for P in bad)
        zero_c = (0,) * len(bad)
        reps_p = {zero_c: (ONE, ())}
        queue_p = [zero_c]
        for rc in queue_p:
            rx, rw = reps_p[rc]
            for gi, g in enumerate(X):
                pg = parity_of(g)
                nc = tuple(rc[t] ^ pg[t] for t in range(len(bad)))
                if nc not in reps_p:
                    reps_p[nc] = (QA.prim(QA.mul(rx, g)), rw + (gi + 1,))
                    queue_p.append(nc)
        sch_x = []
        sch_w = []
        for rc, (rx, rw) in reps_p.items():
            for gi, g in enumerate(X):
                pg = parity_of(g)
                nc = tuple(rc[t] ^ pg[t] for t in range(len(bad)))
                tx, tw = reps_p[nc]
                y = QA.prim(QA.mul(QA.mul(rx, g), QA.conj(tx)))
                if QA.key(y) != ONEKEY:
                    sch_x.append(y)
                    sch_w.append(rw + (gi + 1,) + tuple(-l for l in reversed(tw)))
        kernel_index = len(reps_p)
        X = sch_x if sch_x else [ONE]
        k_given_words = sch_w if sch_x else [()]
        parity_reps = [(c, x, w) for c, (x, w) in reps_p.items()]

    # Neighbours of L at prime P
    seed = 12345

    def rnd(m):
        nonlocal seed
        seed = (seed * 1103515245 + 12345) % 2147483648
        return seed % m

    def neighbours(L, P):
        want = P['N'] + 1
        N2 = P['N'] * P['N']
        E = _lat_elems(L)
        pL = k_lat(_lat_elems(P['L']), L)
        pL_elems = _lat_elems(pL)
        R_b = min(P['p'], 7)

        def rand_el():
            v = [0] * D
            dl = 1
            for _, ed in E:
                dl = _mlcm(dl, ed)
            for ev, ed in E:
                ci = rnd(2 * R_b + 1) - R_b
                if ci:
                    f = ci * (dl // ed)
                    for j, val in enumerate(ev):
                        v[j] += f * val
            return _norm_flat(v, dl)

        def ideal(x):
            I = _lat_from_vecs([QA.mul(x, b) for b in E] + list(pL_elems), D)
            if I is None:
                return None
            ix = _lat_index(I, L)
            return I if ix == N2 else None

        z = None
        for _ in range(40000):
            x = rand_el()
            nr = QA.nrd(x)
            if Kf.is_zero(nr) or Kf.valuation(nr, P) < 1:
                continue
            if ideal(x) is not None:
                z = x
                break
        if z is None:
            raise RuntimeError(f'no zero divisor mod {P["p"]}')
        ideals = {}
        I0 = ideal(z)
        if I0 is not None:
            ideals[_lat_key(I0)] = I0
        for _ in range(80 * want):
            if len(ideals) >= want:
                break
            I = ideal(QA.mul(rand_el(), z))
            if I is not None:
                ideals.setdefault(_lat_key(I), I)
        if len(ideals) != want:
            raise RuntimeError(f'found {len(ideals)} of {want} neighbours at {P["p"]}')
        dL = _disc_of(L, QA)
        out = []
        p_inv_elems = _lat_elems(P['inv'])
        for I in ideals.values():
            Ib = _lat_from_vecs([QA.conj(b) for b in _lat_elems(I)], D)
            W = k_lat(p_inv_elems, mul_lat(I, Ib))
            dW = _disc_of(W, QA)
            adj = _lat_index(L, _lat_sum(L, W))
            assert dW == dL and adj == P['N'], 'internal: neighbour invalid'
            out.append((W, _lat_key(W)))
        return out

    # Maximal order O normalized by K_even outside S
    e4 = []
    for c in range(4):
        for w in Kf.ok_basis:
            bl = [Kf.zero, Kf.zero, Kf.zero, Kf.zero]
            bl[c] = w
            e4.append(QA.from_blocks(bl))
    O_ord = _lat_from_vecs(e4, D)
    Nd0 = 1
    for P in ram:
        Nd0 *= P['N']
    disc_max = (Kf.disc ** 4) * (Nd0 * Nd0)
    d0 = _disc_of(O_ord, QA).numerator
    if d0 > 1:
        for q_int, _ in flint.fmpz(d0).factor():
            q_i = int(q_int)
            O_ord = _maximalize_at(O_ord, QA, q_i, _vp_int(disc_max, q_i))

    gen_cache = {}

    def gen_of(P):
        pk = P['key']
        if pk not in gen_cache:
            gen_cache[pk] = Kf.generator(P['L'])
        return gen_cache[pk]

    def in_at(L, y, P):
        m = 1
        for c in _lat_coords_in(L, y):
            m = _mlcm(m, c.denominator)
        e = _vp_int(m, P['p'])
        if e == 0:
            return True
        s = Kf.one
        for P2 in Kf.primes_above(P['p']):
            if P2['key'] != P['key']:
                gp_el = gen_of(P2)
                e_val = 1 if Kf.is_Q else int(P2['pr'][2])
                for _ in range(e * e_val):
                    s = Kf.mul(s, gp_el)
        m2 = 1
        for c in _lat_coords_in(L, QA.scale_k(y, s)):
            m2 = _mlcm(m2, c.denominator)
        return _vp_int(m2, P['p']) == 0

    def normalizes_at(M, P):
        E_M = _lat_elems(M)
        return all(in_at(M, QA.conj_by(y, b), P) for x in X for y in (x, QA.conj(x)) for b in E_M)

    def bad_primes(L):
        qs = set()
        for x in X:
            for y in (x, QA.conj(x)):
                ix = _lat_index(L, _lat_sum(L, conj_lat(y, L)))
                for num in (ix.numerator, ix.denominator):
                    if abs(num) > 1:
                        for q_i, _ in flint.fmpz(abs(num)).factor():
                            qs.add(int(q_i))
        out = []
        for q_i in qs:
            for P in Kf.primes_above(q_i):
                if P['key'] not in in_S and P['key'] not in is_ram and not normalizes_at(L, P):
                    out.append(P)
        return out

    for P in bad_primes(O_ord):
        found = None
        seen_o = {_lat_key(O_ord)}
        queue_o = [O_ord]
        for cur in queue_o:
            if len(queue_o) > 400 or found is not None:
                break
            for wL, wk in neighbours(cur, P):
                if wk in seen_o:
                    continue
                seen_o.add(wk)
                if normalizes_at(wL, P):
                    found = wL
                    break
                queue_o.append(wL)
        if found is None:
            return dict(index=None, error=f'no invariant maximal order above {P["p"]}')
        O_ord = found

    assert _disc_of(O_ord, QA) == disc_max, 'internal: wrong order discriminant'
    assert not bad_primes(O_ord), 'internal: order not normalized outside S'

    # Reduced norm targets and exhaustive short-vector search
    ok_L = Kf.ok_lat
    d_ideals = []
    for mask in range(1 << len(ram)):
        L_id = ok_L
        for i, P in enumerate(ram):
            if (mask >> i) & 1:
                L_id = Kf.ideal_mul(L_id, P['L'])
        d_ideals.append(L_id)

    def targets_for(ideal_lat):
        out = []
        for dI in d_ideals:
            out.extend(Kf.positive_generators(Kf.ideal_mul(dI, ideal_lat)))
        return out

    unit_targets = targets_for(ok_L)

    def nrd_ideal(L):
        E = _lat_elems(L)
        gs = [QA.nrd(b) for b in E]
        for i in range(len(E)):
            for j in range(i + 1, len(E)):
                gs.append(QA.trd(QA.mul(E[i], QA.conj(E[j]))))
        return Kf.ideal_of(gs)

    def with_norms(L, targets, test_fn):
        if not targets:
            return None
        bound = max(Kf.trace(t) for t in targets)
        tset = set(targets)
        for x in _short_vectors_gram(_lat_elems(L), QA.bil, bound):
            if QA.nrd(x) not in tset:
                continue
            res = test_fn(x)
            if res is not None:
                return res
        return None

    def stabilizer(L):
        els = [ONE]
        keys = {ONEKEY: 0}

        def add_u(x):
            k = QA.key(x)
            if k not in keys:
                keys[k] = len(els)
                els.append(QA.prim(x))
                return True
            return False

        def _take_u(x):
            if _lat_eq(conj_lat(x, L), L):
                add_u(x)
            return None

        with_norms(L, unit_targets, _take_u)
        for a in list(els):
            for b in list(els):
                if add_u(QA.mul(a, b)):
                    raise RuntimeError('internal: stabilizer not closed')
        nU = len(els)
        umul = [[keys[QA.key(QA.mul(els[a], els[b]))] for b in range(nU)] for a in range(nU)]
        gensU = []
        span = {0}
        for a in range(1, nU):
            if len(span) >= nU:
                break
            if a in span:
                continue
            gensU.append(a)
            st = list(span)
            while st:
                x = st.pop()
                for s2 in gensU:
                    y = umul[x][s2]
                    if y not in span:
                        span.add(y)
                        st.append(y)
        # Signed 1-based local letters: u (1-based) -> u+1; table row for u_a in cosets uses (a+1)
        relsU = [(1,)]
        for s2 in gensU:
            for t in range(nU):
                relsU.append((s2 + 1, t + 1, -(umul[s2][t] + 1)))
        return dict(els=els, keys=keys, rels=relsU, tgens=gensU, order=nU,
                    word=lambda x: (keys[QA.key(x)] + 1,))

    def identify_with(Lw, Lr):
        I = mul_lat(Lw, Lr)
        tgts = targets_for(nrd_ideal(I))
        return with_norms(I, tgts, lambda x: x if _lat_eq(conj_lat(x, Lr), Lw) else None)

    # Vertex orbits BFS
    reps = []
    rep_of = {}

    def add_rep(L):
        idx_r = len(reps)
        r = dict(L=L, key=_lat_key(L), nbr=[{} for _ in S])
        rep_of[r['key']] = idx_r
        reps.append(r)
        return idx_r

    add_rep(O_ord)
    i = 0
    while i < len(reps):
        if monotonic() > build_deadline:
            return dict(index=None, error='building Λ took too long')
        r = reps[i]
        r['U'] = stabilizer(r['L'])
        for pi, P in enumerate(S):
            for wL, wk in neighbours(r['L'], P):
                j = rep_of.get(wk)
                lam = ONE
                if j is None:
                    for t in range(len(reps)):
                        x = identify_with(wL, reps[t]['L'])
                        if x is not None:
                            j = t
                            lam = QA.prim(x)
                            break
                    if j is None:
                        if len(reps) >= max_reps:
                            return dict(index=None, error=f'more than {max_reps} vertex orbits')
                        j = add_rep(wL)
                r['nbr'][pi][wk] = dict(L=wL, j=j, lam=lam, pi=pi, i=i)
        i += 1

    # Build generators & signed 1-based relators of Λ
    nGens = 0
    u_off = []
    for r in reps:
        u_off.append(nGens)
        nGens += len(r['U']['els'])
    letters = []
    for r in reps:
        for m_d in r['nbr']:
            for a in m_d.values():
                nGens += 1
                a['g'] = nGens  # 1-based generator id!
                letters.append(a)

    def el_of(s):
        g = abs(s) - 1
        for i, o in enumerate(u_off):
            if o <= g < o + len(reps[i]['U']['els']):
                x = reps[i]['U']['els'][g - o]
                return x if s > 0 else QA.conj(x)
        x = letters[g - (letters[0]['g'] - 1)]['lam']
        return x if s > 0 else QA.conj(x)

    def u_word(i, x):
        return tuple(u_off[i] + l for l in reps[i]['U']['word'](x))

    inv_s = lambda w: tuple(-l for l in reversed(w))
    rels = []
    for i, r in enumerate(reps):
        for w in r['U']['rels']:
            rels.append(tuple((u_off[i] + l) if l > 0 else -(u_off[i] - l) for l in w))
        for m_d in r['nbr']:
            for a in m_d.values():
                if QA.key(a['lam']) == ONEKEY:
                    rels.append((a['g'],))
                for s2 in r['U']['tgens']:
                    sx = r['U']['els'][s2]
                    a2 = m_d[_lat_key(conj_lat(sx, a['L']))]
                    assert a2['j'] == a['j']
                    uw = u_word(a['j'], QA.mul(QA.mul(QA.conj(a2['lam']), sx), a['lam']))
                    rels.append((u_off[i] + s2 + 1, a['g']) + inv_s(uw) + (-a2['g'],))
                back = reps[a['j']]['nbr'][a['pi']][_lat_key(conj_lat(QA.conj(a['lam']), r['L']))]
                assert back['j'] == i
                rels.append((a['g'], back['g']) + u_word(i, QA.mul(QA.conj(back['lam']), QA.conj(a['lam']))))

    for pi in range(len(S)):
        for qi in range(pi + 1, len(S)):
            for r in reps:
                for a in r['nbr'][pi].values():
                    for b in reps[a['j']]['nbr'][qi].values():
                        ab = QA.mul(a['lam'], b['lam'])
                        Oz = conj_lat(ab, reps[b['j']]['L'])
                        bp, bv = None, None
                        for y in r['nbr'][qi].values():
                            v = idx_int(y['L'], Oz)
                            if bv is None or v < bv:
                                bv, bp = v, y
                        assert bv == S[pi]['N'], 'square did not close'
                        ap = reps[bp['j']]['nbr'][pi][_lat_key(conj_lat(QA.conj(bp['lam']), Oz))]
                        assert ap['j'] == b['j']
                        uw = u_word(b['j'], QA.mul(QA.conj(QA.mul(bp['lam'], ap['lam'])), ab))
                        rels.append((a['g'], b['g']) + inv_s(uw) + (-ap['g'], -bp['g']))

    for w in rels:
        acc = ONE
        for l in w:
            acc = QA.prim(QA.mul(acc, el_of(l)))
        assert QA.key(acc) == ONEKEY, f'internal: relator {w} not 1'

    def word_of(g):
        i = 0
        mu = ONE
        T = conj_lat(g, reps[0]['L'])
        w = []
        for _ in range(100000):
            cur = idx_int(reps[i]['L'], T)
            if cur == 1:
                break
            best_a, best_v = None, None
            for m_d in reps[i]['nbr']:
                for a in m_d.values():
                    v = idx_int(a['L'], T)
                    if v < cur and (best_v is None or v < best_v):
                        best_v, best_a = v, a
            if best_a is None:
                raise RuntimeError('internal: no step closer')
            w.append(best_a['g'])
            mu = QA.prim(QA.mul(mu, best_a['lam']))
            T = conj_lat(QA.conj(best_a['lam']), T)
            i = best_a['j']
        assert i == 0
        w.extend(u_word(0, QA.mul(QA.conj(mu), g)))
        acc = ONE
        for l in w:
            acc = QA.prim(QA.mul(acc, el_of(l)))
        assert QA.key(acc) == QA.key(g)
        return tuple(w)

    words = [word_of(g) for g in X]
    tc0 = monotonic()
    idx, T_or_msg = enumerate_felsch(nGens, rels, words, max_cosets=max_cosets, seconds=seconds)
    out = dict(
        index=idx,
        kernel_index=kernel_index,
        bad=[str(P['p']) for P in bad],
        S=[str(P['p']) for P in S],
        disc=str(Nd0),
        reps=len(reps),
        stabilizers=[r['U']['order'] for r in reps],
        stabilizer=reps[0]['U']['order'],
        ms=int(1000 * (monotonic() - t0)),
        tc_ms=int(1000 * (monotonic() - tc0)),
        reason=None if idx else T_or_msg,
    )

    if idx and want_presentation and kernel_index == 1 and idx * len(rels) <= max_pres_size:
        try:
            gnames = names or [f'g{i + 1}' for i in range(len(X0))]
            # BFS transversal elements in Λ
            tw = {0: ONE}
            order = [0]
            width = 2 * nGens
            for c in order:
                for x in range(width):
                    d_cos = T_or_msg[c][x]
                    if d_cos not in tw:
                        s_let = (x // 2 + 1) if x % 2 == 0 else -(x // 2 + 1)
                        tw[d_cos] = QA.prim(QA.mul(tw[c], el_of(s_let)))
                        order.append(d_cos)

            def entry_q(c, x):
                s_let = (x // 2 + 1) if x % 2 == 0 else -(x // 2 + 1)
                return QA.prim(QA.mul(QA.mul(tw[c], el_of(s_let)), QA.conj(tw[T_or_msg[c][x]])))

            ball_cache = [None]

            def schreier_value(c, x):
                if ball_cache[0] is None:
                    ball = {QA.key(ONE): ()}
                    layer = [(ONE, ())]
                    steps = [(i + 1, QA.prim(g)) for i, g in enumerate(X0)] + [(-(i + 1), QA.prim(QA.conj(g))) for i, g in enumerate(X0)]
                    dl = monotonic() + 0.8
                    for _ in range(8):
                        nxt = []
                        for M, w in layer:
                            for s, Gm in steps:
                                if w and w[-1] == -s:
                                    continue
                                N = QA.prim(QA.mul(M, Gm))
                                k = QA.key(N)
                                if k not in ball:
                                    nw = w + (s,)
                                    ball[k] = nw
                                    nxt.append((N, nw))
                                    if len(ball) >= 10000 or monotonic() > dl:
                                        break
                            if len(ball) >= 10000 or monotonic() > dl:
                                break
                        layer = nxt
                        if not layer or len(ball) >= 10000 or monotonic() > dl:
                            break
                    ball_cache[0] = ball
                return ball_cache[0].get(QA.key(entry_q(c, x)))

            pres = subgroup_presentation(T_or_msg, nGens, rels, words, gnames, seconds=4, schreier_value=schreier_value)
            if pres is not None and getattr(pres, 'extra_entries', None):
                pres.extra = {f's{j + 1}': QD['to_F'](entry_q(c, x)) for j, (c, x) in enumerate(pres.extra_entries)}
            out['presentation'] = pres
        except Exception as e:
            out['presentation_error'] = str(e)
    return out
