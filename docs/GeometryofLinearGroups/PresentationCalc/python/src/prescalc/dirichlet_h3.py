# ── 6b. Step 2 at a complex place: Dirichlet polyhedra in H³, certified by Poincaré's theorem ─
#
# Points of H³ are positive-definite Hermitian matrices X up to positive scale, g acts by X ↦ g X g*,
# and cosh d(X, Y) = B(X, Y)/√(det X det Y) with B the polarization of det. As in H² the Dirichlet
# half-space {d(X, p) ≤ d(X, g p)} is the linear condition B(X, gpg*/|det g|) ≥ B(X, p), so the
# Dirichlet domain is a convex polyhedron of the Klein ball.
#
# Exactness: let σ: F → ℂ be the embedding and M = σ(F)·σ(F)‾ ⊂ ℂ, a number field closed under
# complex conjugation c (PARI's polcompositum). Hermitian matrices have entries in M; with
# η = σ(w) − σ(w)‾ (purely imaginary) every x₁₂ = u + vη with u, v real, so a point is (s, u, v) ∈
# (M ∩ ℝ)³ in the chart tr X = 1. Every vertex, incidence and pairing is exact in M; signs of real
# elements of M are certified with arb. We need |σ(det gᵢ)| ∈ M for the generators (true when the
# determinants are ±1, roots of unity, positive rationals, …); otherwise the place stays undecided.
#
# Poincaré's polyhedron theorem in dimension 3 needs: the faces paired (g⁻¹ maps the face of g onto
# the face of g⁻¹), every edge cycle with angle sum 2π/n and cycle transformation of order n, and at
# each ideal vertex a Euclidean (non-loxodromic) holonomy. A face paired to itself by an involution
# contributes g² (its axis is an edge of angle π). Then the face pairings generate a discrete group
# with this fundamental domain, presented by the cycle relations; each input generator is reduced
# into the domain to prove it lies in that group.

from .arithmetic import Undecidable, element_order, free_reduce, gp, inverse_word, word_text
from .cgt import GroupPresentation, substitute_all
from .dirichlet_h2 import _enumerate

from fractions import Fraction
import math
import flint
from cypari import pari



class ConjField:
    """M = σ(F)·σ(F)‾ with its complex conjugation, as polmods in x. F-elements embed through
    y ↦ a, and c swaps a and b (the two roots of F's polynomial in M)."""

    def __init__(self, F, place):
        self.F = F
        Qx = gp('subst')(F.Q, 'y', 'x')
        facs = gp('polcompositum')(Qx, Qx, 1)
        yv = complex(F.nf[5][place.index])
        best = None
        for fac in facs:
            R, a, b, k = fac[0], fac[1], fac[2], int(fac[3])
            P = flint.fmpz_poly([int(c) for c in gp('Vecrev')(R)])
            for z, m in P.complex_roots():
                zc = complex(z)
                av = complex(gp('subst')(gp('lift')(a), 'x', pari(f'{zc.real}+{zc.imag}*I')))
                bv = complex(gp('subst')(gp('lift')(b), 'x', pari(f'{zc.real}+{zc.imag}*I')))
                err = abs(av - yv) + abs(bv - yv.conjugate())
                if best is None or err < best[0]:
                    best = (err, R, a, b, k, z)
        err, R, a, b, k, z = best
        if err > 1e-6:
            raise Undecidable('conjugation field')
        self.R, self.a, self.b, self.k = R, a, b, k
        th = gp('Mod')(pari('x'), R)
        if th == b + k * a:
            self.cth = a + k * b
        elif th == a + k * b:
            self.cth = b + k * a
        else:
            raise Undecidable('compositum generator')
        self.P = flint.fmpz_poly([int(c) for c in gp('Vecrev')(R)])
        self.root_mid = complex(z)
        self.deg = int(gp('poldegree')(R))
        self._root_cache = {}
        self.zero = gp('Mod')(0, R)
        self.one = gp('Mod')(1, R)
        self.eta = a - b
        self.nf = None

    def from_F(self, x):
        return gp('subst')(gp('lift')(x), 'y', self.a) if not isinstance(x, Fraction) else gp('Mod')(pari(str(x)), self.R)

    def conj(self, x):
        return gp('subst')(gp('lift')(x), 'x', self.cth)

    def re(self, x):
        return (x + self.conj(x)) / 2

    def _root(self, prec):
        r = self._root_cache.get(prec)
        if r is None:
            old = flint.ctx.prec
            flint.ctx.prec = prec
            try:
                roots = [z for z, m in self.P.complex_roots()]
            finally:
                flint.ctx.prec = old
            r = min(roots, key=lambda z: abs(complex(z) - self.root_mid))
            self._root_cache[prec] = r
        return r

    def arb(self, x, prec=128):
        """The (real) value of a real element of M, as an arb."""
        L = gp('lift')(x)
        if L == 0:
            return flint.arb(0)
        coeffs = [flint.fmpq(int(gp('numerator')(c)), int(gp('denominator')(c))) for c in gp('Vecrev')(L)]
        old = flint.ctx.prec
        flint.ctx.prec = prec
        try:
            z = self._root(prec)
            acc = flint.acb(0)
            for c in reversed(coeffs):
                acc = acc * z + flint.acb(flint.arb(c))
            return acc.real
        finally:
            flint.ctx.prec = old

    def sign(self, x):
        L = gp('lift')(x)
        if L == 0:
            return 0
        if int(gp('poldegree')(L)) == 0:
            v = Fraction(str(L))
            return (v > 0) - (v < 0)
        prec = 64
        while prec < 1 << 15:
            v = self.arb(x, prec)
            if v > 0:
                return 1
            if v < 0:
                return -1
            prec *= 2
        raise Undecidable('sign in M')

    def sqrt_real(self, x):
        """√x ∈ M for a positive real x ∈ M (the positive root), or None."""
        L = gp('lift')(x)
        if int(gp('poldegree')(L)) <= 0:
            v = Fraction(str(L))
            from math import isqrt
            n, d = isqrt(v.numerator), isqrt(v.denominator)
            if n * n == v.numerator and d * d == v.denominator:
                return gp('Mod')(pari(str(Fraction(n, d))), self.R)
        if self.nf is None:
            self.nf = gp('nfinit')(self.R)
            self.tvar = pari('varhigher("t")')
        rts = gp('nfroots')(self.nf, self.tvar ** 2 - L)
        for r in rts:
            m = gp('Mod')(r, self.R)
            if self.sign(m) > 0:
                return m
        return None


class H3:
    def __init__(self, F, place, M, base):
        self.F, self.pl, self.M = F, place, M
        self.p = base       # Hermitian (x11, x12, x22), x11, x22 real
        self._absdet = {}

    # Hermitian matrices
    def mat(self, g):
        M = self.M
        return [M.from_F(e) for e in self.F.entries(g)]

    def act(self, gm, X):
        """g X g* for g given by its M-entries."""
        M = self.M
        a, b, c, d = gm
        x11, x12, x22 = X
        x21 = M.conj(x12)
        # Y = g X
        y11 = a * x11 + b * x21
        y12 = a * x12 + b * x22
        y21 = c * x11 + d * x21
        y22 = c * x12 + d * x22
        ca, cb, cc, cd = M.conj(a), M.conj(b), M.conj(c), M.conj(d)
        # Y g*: g* = [[ā, c̄], [b̄, d̄]]
        z11 = y11 * ca + y12 * cb
        z12 = y11 * cc + y12 * cd
        z22 = y21 * cc + y22 * cd
        return (z11, z12, z22)

    def B(self, X, Y):
        M = self.M
        return (X[0] * Y[2] + X[2] * Y[0] - X[1] * M.conj(Y[1]) - M.conj(X[1]) * Y[1]) / 2

    def det(self, X):
        return X[0] * X[2] - X[1] * self.M.conj(X[1])

    def absdet(self, gm):
        M = self.M
        d = gm[0] * gm[3] - gm[1] * gm[2]
        N = d * M.conj(d)
        k = str(N)
        r = self._absdet.get(k)
        if r is None:
            r = M.sqrt_real(N)
            if r is None:
                raise Undecidable('|det| not in the coordinate field')
            self._absdet[k] = r
        return r

    # chart coordinates (s, u, v): X = ((1+s)/2, u + vη, (1−s)/2)
    def X_of(self, P):
        s, u, v = P
        return ((1 + s) / 2, u + v * self.M.eta, (1 - s) / 2)

    def chart(self, X):
        M = self.M
        t = X[0] + X[2]
        s = (X[0] - X[2]) / t
        z = X[1] / t
        v = (z - M.conj(z)) / (2 * M.eta)
        u = z - v * M.eta
        return (s, u, v)

    def act_pt(self, gm, P):
        return self.chart(self.act(gm, self.X_of(P)))

    def functional(self, N):
        """L(s, u, v) = B(X(s, u, v), N) as coefficients (c0, c1, c2, c3)."""
        Mf = self.M
        z, o = Mf.zero, Mf.one
        c0 = self.B(self.X_of((z, z, z)), N)
        c1 = self.B(self.X_of((o, z, z)), N) - c0
        c2 = self.B(self.X_of((z, o, z)), N) - c0
        c3 = self.B(self.X_of((z, z, o)), N) - c0
        return (c0, c1, c2, c3)

    def half_space(self, gm):
        q = self.act(gm, self.p)
        D = self.absdet(gm)
        N = (q[0] / D - self.p[0], q[1] / D - self.p[1], q[2] / D - self.p[2])
        return self.functional(N), N

    def ball(self, P):
        """sign of det X(P): +1 inside, 0 on the sphere, −1 outside."""
        return self.M.sign(self.det(self.X_of(P)))


def _ev3(L, P):
    return L[0] + L[1] * P[0] + L[2] * P[1] + L[3] * P[2]


def _key3(P):
    return (str(P[0]), str(P[1]), str(P[2]))


class Polyhedron:
    """A convex polyhedron in the chart: vertices (key → point) and faces (label → cyclic list of
    vertex keys). Box faces are labelled ('box', i)."""

    def __init__(self, H, R):
        self.H = H
        M = H.M
        r = [gp('Mod')(pari(str(x)), M.R) for x in R]
        pts = {}
        corners = []
        for i in (0, 1):
            for j in (0, 1):
                for k in (0, 1):
                    P = ((-r[0] if i == 0 else r[0]), (-r[1] if j == 0 else r[1]), (-r[2] if k == 0 else r[2]))
                    corners.append(P)
        keys = [_key3(P) for P in corners]
        self.V = {keys[i]: corners[i] for i in range(8)}
        idx = lambda i, j, k: keys[4 * i + 2 * j + k]
        self.faces = {
            ('box', 0): [idx(0, 0, 0), idx(0, 1, 0), idx(0, 1, 1), idx(0, 0, 1)],
            ('box', 1): [idx(1, 0, 0), idx(1, 0, 1), idx(1, 1, 1), idx(1, 1, 0)],
            ('box', 2): [idx(0, 0, 0), idx(0, 0, 1), idx(1, 0, 1), idx(1, 0, 0)],
            ('box', 3): [idx(0, 1, 0), idx(1, 1, 0), idx(1, 1, 1), idx(0, 1, 1)],
            ('box', 4): [idx(0, 0, 0), idx(1, 0, 0), idx(1, 1, 0), idx(0, 1, 0)],
            ('box', 5): [idx(0, 0, 1), idx(0, 1, 1), idx(1, 1, 1), idx(1, 0, 1)],
        }
        self.L = {}

    def clip(self, label, L):
        H = self.H
        sg = {k: H.M.sign(_ev3(L, P)) for k, P in self.V.items()}
        if all(x >= 0 for x in sg.values()):
            return False
        cut = {}

        def cutpt(a, b):
            e = frozenset((a, b))
            if e in cut:
                return cut[e]
            P, Q = self.V[a], self.V[b]
            fa, fb = _ev3(L, P), _ev3(L, Q)
            t = fa / (fa - fb)
            X = tuple(P[i] + t * (Q[i] - P[i]) for i in range(3))
            k = _key3(X)
            self.V[k] = X
            sg[k] = 0
            cut[e] = k
            return k
        newfaces = {}
        segs = []
        for f, cyc in self.faces.items():
            out = []
            n = len(cyc)
            for i in range(n):
                a, b = cyc[i], cyc[(i + 1) % n]
                if sg[a] >= 0:
                    out.append(a)
                if sg[a] * sg[b] < 0:
                    out.append(cutpt(a, b))
            if len(out) < 3:
                continue
            onp = [i for i, kk in enumerate(out) if sg[kk] == 0]
            if len(onp) == 2:
                segs.append((out[onp[0]], out[onp[1]]))
            elif len(onp) > 2:
                raise Undecidable('a face lies in a cutting plane')
            newfaces[f] = out
        # the new face: chain the segments
        if segs:
            adj = {}
            for a, b in segs:
                adj.setdefault(a, []).append(b)
                adj.setdefault(b, []).append(a)
            if any(len(v) != 2 for v in adj.values()):
                raise Undecidable('degenerate cut')
            start = segs[0][0]
            cyc = [start]
            prev, cur = None, start
            while True:
                nxts = [x for x in adj[cur] if x != prev]
                nxt = nxts[0] if nxts else adj[cur][0]
                if nxt == start:
                    break
                cyc.append(nxt)
                prev, cur = cur, nxt
                if len(cyc) > len(adj) + 1:
                    raise Undecidable('cut does not close')
            if len(cyc) != len(adj):
                raise Undecidable('cut has several components')
            if len(cyc) >= 3:
                newfaces[label] = cyc
        self.faces = newfaces
        used = {k for cyc in self.faces.values() for k in cyc}
        self.V = {k: P for k, P in self.V.items() if k in used}
        self.L[label] = L
        return True

    def edges(self):
        E = {}
        for f, cyc in self.faces.items():
            n = len(cyc)
            for i in range(n):
                e = frozenset((cyc[i], cyc[(i + 1) % n]))
                E.setdefault(e, []).append(f)
        return E

    def contains(self, P, labels=None):
        H = self.H
        for lab, L in self.L.items():
            if labels is not None and lab not in labels:
                continue
            if H.M.sign(_ev3(L, P)) < 0:
                return False
        return True


class H3Result:
    def __init__(self, status, reason, presentation=None, info=None):
        self.status, self.reason, self.presentation, self.info = status, reason, presentation, info or {}


def dirichlet3(F, place, gens, depth=5, cap=3000, rounds=5, seconds=60):
    from time import monotonic
    t0 = monotonic()
    names = [f'g{i + 1}' for i in range(len(gens))]
    try:
        M = ConjField(F, place)
    except Undecidable as e:
        return H3Result('unknown', str(e))
    last = 'no domain'
    eta_abs = abs(complex(gp('subst')(gp('lift')(M.eta), 'x', pari(f'{M.root_mid.real}+{M.root_mid.imag}*I'))))
    box = (Fraction(2), Fraction(1), Fraction(math.ceil(2 / eta_abs + 1)))
    bases = [(Fraction(1), (Fraction(1, 7), Fraction(1, 11)), Fraction(15, 13)),
             (Fraction(2), (Fraction(-3, 13), Fraction(2, 9)), Fraction(7, 5))]
    for b11, (bu, bv), b22 in bases:
        x12 = gp('Mod')(pari(str(bu)), M.R) + gp('Mod')(pari(str(bv)), M.R) * M.eta
        p = (gp('Mod')(pari(str(b11)), M.R), x12, gp('Mod')(pari(str(b22)), M.R))
        H = H3(F, place, M, p)
        if M.sign(H.det(p)) <= 0:
            continue
        elems = _enumerate(F, gens, depth, cap)
        mats = {}
        try:
            for k, (g, w) in elems.items():
                mats[k] = (g, w, H.mat(g))
                H.absdet(mats[k][2])
        except Undecidable as e:
            return H3Result('unknown', f'{e}: the H³ domain needs |det gᵢ| in the coordinate field')
        # generic basepoint
        imgs = set()
        bad = False
        for k, (g, w, gm) in mats.items():
            q = H.act(gm, p)
            D = H.absdet(gm)
            key = tuple(str(x / D) for x in q)
            if key in imgs or all(q[i] / D == p[i] for i in range(3)):
                bad = True
                break
            imgs.add(key)
        if bad:
            last = 'basepoint fixed by an element'
            continue
        W = dict(mats)
        for rnd in range(rounds):
            if monotonic() - t0 > seconds:
                return H3Result('unknown', 'time limit while building the Dirichlet polyhedron')
            try:
                P = Polyhedron(H, box)
                # nearest first: sort by B(p, g p)/|det g|
                order = sorted(W.items(), key=lambda kv: float(M.arb(H.B(p, H.act(kv[1][2], p)) / H.absdet(kv[1][2]), 64).mid()))
                N = {}
                for k, (g, w, gm) in order:
                    L, Nn = H.half_space(gm)
                    N[k] = Nn
                    P.clip(k, L)
                    if monotonic() - t0 > seconds:
                        return H3Result('unknown', 'time limit while building the Dirichlet polyhedron')
                res = _certify3(H, M, P, N, W, gens, names)
            except Undecidable as e:
                res = H3Result('unknown', str(e))
            if res.status == 'discrete':
                return res
            last = res.reason
            # refine with products of face elements
            fk = [f for f in P.faces if not (isinstance(f, tuple) and f and f[0] == 'box')]
            added = 0
            for k1 in fk:
                for k2 in fk:
                    g1, w1, _ = W[k1]
                    g2, w2, _ = W[k2]
                    y = F.mmul(g1, g2)
                    if F.is_scalar(y):
                        continue
                    ky = F.pkey(y)
                    if ky not in W:
                        W[ky] = (y, free_reduce(w1 + w2), H.mat(y))
                        added += 1
            if not added:
                break
        return H3Result('unknown', f'Poincaré’s conditions not verified ({last}).')
    return H3Result('unknown', f'Poincaré’s conditions not verified ({last}).')


def _certify3(H, M, P, N, W, gens, names):
    F = H.F
    E = P.edges()
    faces = [f for f in P.faces if not (isinstance(f, tuple) and f and f[0] == 'box')]
    if any(len(fs) != 2 for fs in E.values()):
        return H3Result('unknown', 'an edge without two faces')
    V = P.V
    bsign = {k: H.ball(Pt) for k, Pt in V.items()}
    # edges of P at each vertex (for the ideal-vertex test)
    nbr = {}
    for e in E:
        a, b = tuple(e)
        nbr.setdefault(a, []).append(b)
        nbr.setdefault(b, []).append(a)

    def deriv(a, b):
        Xa, Xb = H.X_of(V[a]), H.X_of(V[b])
        D = tuple(Xb[i] - Xa[i] for i in range(3))
        return M.sign(H.B(Xa, D))
    genuine = {}
    for k, s in bsign.items():
        if s == 0:
            genuine[k] = all(deriv(k, b) > 0 for b in nbr.get(k, []))
    # pieces: edges of P inside the open ball
    pieces = []
    for e, fs in E.items():
        if any(isinstance(f, tuple) and f and f[0] == 'box' for f in fs):
            # a box edge lies outside the ball (the box contains the ball)
            continue
        a, b = tuple(e)
        sa, sb = bsign[a], bsign[b]
        Pa, Pb = V[a], V[b]
        Xa, Xb = H.X_of(Pa), H.X_of(Pb)
        D = tuple(Xb[i] - Xa[i] for i in range(3))
        A2, B1, C0 = H.det(D), 2 * H.B(Xa, D), H.det(Xa)

        def endtype(k, s):
            if s > 0:
                return ('v', k)
            if s == 0 and genuine.get(k):
                return ('c', k)
            return ('f',)

        def at(t):
            return tuple(Pa[i] + t * (Pb[i] - Pa[i]) for i in range(3))
        if sa >= 0 and sb >= 0:
            if sa == 0 and sb == 0:
                M_pt = at(gp('Mod')(pari('1/2'), M.R))
            else:
                M_pt = at(gp('Mod')(pari('1/2'), M.R))
            ends = (endtype(a, sa), endtype(b, sb))
        elif sa > 0 or sb > 0:
            inner = 0 if sa > 0 else 1
            t = gp('Mod')(pari('1/2'), M.R)
            for _ in range(200):
                tt = t if inner == 0 else 1 - t
                Q = at(tt)
                if H.ball(Q) > 0:
                    break
                t = t / 2
            M_pt = Q
            ends = (endtype(a, sa), ('f',)) if inner == 0 else (('f',), endtype(b, sb))
        else:
            # both outside or ideal-outside: enters iff the concave quadratic det rises above 0 inside
            if M.sign(A2) >= 0:
                continue
            ts = -B1 / (2 * A2)
            if M.sign(ts) <= 0 or M.sign(1 - ts) <= 0:
                continue
            Q = at(ts)
            if H.ball(Q) <= 0:
                continue
            M_pt = Q
            ends = (endtype(a, sa), endtype(b, sb))
            ends = tuple(x if x[0] != 'v' else ('f',) for x in ends)
        pieces.append(dict(faces=tuple(fs), ends=ends, pt=M_pt, e=e))
    # present faces
    on_face = {f: [] for f in faces}
    for i, pc in enumerate(pieces):
        for f in pc['faces']:
            on_face[f].append(i)
    present = set()
    for f in faces:
        if on_face[f]:
            present.add(f)
            continue
        g, w, gm = W[f]
        q = H.act(gm, H.p)
        Dt = H.absdet(gm)
        mid = H.chart((H.p[0] + q[0] / Dt, H.p[1] + q[1] / Dt, H.p[2] + q[2] / Dt))
        if P.contains(mid):
            present.add(f)
    if not present:
        return H3Result('unknown', 'empty domain')
    # pairings
    pair = {}
    pmap = {}
    for f in present:
        g, w, gm = W[f]
        gi = F.adj(g)
        fi = F.pkey(gi)
        if fi not in present:
            return H3Result('unknown', f'face of {word_text(w)} unpaired')
        gim = H.mat(gi)
        if len(on_face[f]) != len(on_face[fi]):
            return H3Result('unknown', f'face of {word_text(w)} and its partner have different edges')
        for i in on_face[f]:
            pc = pieces[i]
            Q = H.act_pt(gim, pc['pt'])
            hit = None
            for j in on_face[fi]:
                pj = pieces[j]
                other = pj['faces'][0] if pj['faces'][1] == fi else pj['faces'][1]
                if M.sign(_ev3(P.L[fi], Q)) == 0 and M.sign(_ev3(P.L[other], Q)) == 0:
                    hit = j
                    break
            if hit is None:
                return H3Result('unknown', f'pairing of {word_text(w)} maps an edge off its partner face')
            # the ends must correspond
            mapped = []
            for en in pc['ends']:
                mapped.append(('f',) if en[0] == 'f' else (en[0], _key3(H.act_pt(gim, V[en[1]]))))
            tgt = list(pieces[hit]['ends'])
            def same(x, y):
                return x[0] == y[0] and (x[0] == 'f' or x[1] == y[1])
            if not ((same(mapped[0], tgt[0]) and same(mapped[1], tgt[1])) or (same(mapped[0], tgt[1]) and same(mapped[1], tgt[0]))):
                return H3Result('unknown', f'pairing of {word_text(w)} does not match edge ends')
            pmap[(i, f)] = hit
        pair[f] = dict(partner=fi, T=gi, Tm=gim, Tw=inverse_word(w), involution=(fi == f))
    # symbols
    sym = {}
    syms = []
    relators = []
    for f in sorted(present, key=str):
        if f in sym:
            continue
        syms.append(f)
        idx = len(syms)
        sym[f] = idx
        fi = pair[f]['partner']
        if fi != f:
            sym[fi] = -idx
        else:
            relators.append((idx, idx))
    # edge cycles
    visited = set()
    cycles = []
    for i, pc in enumerate(pieces):
        for f0 in pc['faces']:
            if (i, f0) in visited:
                continue
            states = []
            st = (i, f0)
            h = F.identity
            hw = ()
            steps = 0
            while st not in visited:
                visited.add(st)
                states.append(st)
                e, f = st
                h = F.mmul(pair[f]['T'], h)
                hw = (sym[f],) + hw
                e2 = pmap[(e, f)]
                f2 = pair[f]['partner']
                fs = pieces[e2]['faces']
                nxt = fs[0] if fs[1] == f2 else fs[1]
                st = (e2, nxt)
                steps += 1
                if steps > 4 * len(pieces) + 4:
                    return H3Result('unknown', 'edge cycle does not close')
            if st != (i, f0):
                return H3Result('unknown', 'edge cycle does not close at its start')
            for (e, f) in states:
                fs = pieces[e]['faces']
                visited.add((e, fs[0] if fs[1] == f else fs[1]))
            order = element_order(F, h)
            if order is None:
                return H3Result('unknown', 'an edge cycle transformation has infinite order')
            mult = None
            prec = 64
            for _ in range(8):
                old = flint.ctx.prec
                flint.ctx.prec = prec
                try:
                    total = flint.arb(0)
                    for (e, f) in states:
                        fa, fb = pieces[e]['faces']
                        Na, Nb = N[fa], N[fb]
                        c = M.arb(H.B(Na, Nb), prec) / (M.arb(H.B(Na, Na), prec) * M.arb(H.B(Nb, Nb), prec)).sqrt()
                        total += c.acos()
                    q = total * order / (2 * flint.arb.pi())
                    cand = round(float(q.mid()))
                    if (q - cand).abs_upper() < 0.5:
                        mult = cand
                        break
                finally:
                    flint.ctx.prec = old
                prec *= 2
            if mult is None:
                return H3Result('unknown', 'edge angle sum could not be certified')
            if mult < 1 or order % mult:
                return H3Result('unknown', f'edge angle sum {float(total.mid()):.5f} is not 2π/n')
            n = order // mult
            if n > 1:
                relators.append(hw * n)
            elif hw:
                relators.append(hw)
            cycles.append((hw, n))
    # ideal vertices: Euclidean holonomy
    ideal = {k for k in bsign if bsign[k] == 0 and genuine.get(k)}
    ideal_in = {k for k in ideal if any(k in P.faces[f] for f in present)}
    cusps = 0
    seen = set()
    for v0 in ideal_in:
        if v0 in seen:
            continue
        cusps += 1
        tree = {v0: F.identity}
        queue = [v0]
        loops = []
        while queue:
            v = queue.pop()
            seen.add(v)
            for f in present:
                if v not in P.faces[f]:
                    continue
                T = pair[f]['T']
                v2 = _key3(H.act_pt(pair[f]['Tm'], V[v]))
                if v2 not in ideal_in:
                    return H3Result('unknown', 'an ideal vertex is not mapped to an ideal vertex')
                h = F.mmul(T, tree[v])
                if v2 not in tree:
                    tree[v2] = h
                    queue.append(v2)
                else:
                    loops.append(F.mmul(F.adj(tree[v2]), h))
        Xv = H.X_of(V[v0])
        for h in loops:
            if F.is_scalar(h):
                continue
            hm = H.mat(h)
            Y = H.act(hm, Xv)
            # Y = μ X with μ² = |det h|²
            t = Xv[0] + Xv[2]
            mu = (Y[0] + Y[2]) / t
            if any(M.sign(Y[i] - mu * Xv[i]) != 0 for i in (0, 2)) or not (Y[1] - mu * Xv[1] == M.zero):
                return H3Result('unknown', 'a cusp loop does not fix its ideal vertex')
            d = hm[0] * hm[3] - hm[1] * hm[2]
            if not (mu * mu - d * M.conj(d) == M.zero):
                return H3Result('unknown', 'a cusp holonomy is loxodromic (incomplete cusp)')
    free = any(en[0] == 'f' for pc in pieces for en in pc['ends']) or any(not on_face[f] for f in present)
    # membership
    gsym = []
    face_list = sorted(present, key=str)
    for g in gens:
        r = _reduce3(H, M, F, P, face_list, pair, sym, g)
        if r is None:
            return H3Result('unknown', 'membership: an input generator does not reduce to 1')
        gsym.append(r)
    sym_words = [pair[f]['Tw'] for f in syms]
    rels_g = [substitute_all(r, sym_words) for r in relators]
    for i, u in enumerate(gsym):
        rels_g.append(free_reduce((-(i + 1),) + substitute_all(u, sym_words)))
    Pres = GroupPresentation(names, rels_g).simplified(keep_input=True)
    info = dict(faces=len(present), cusps=cusps, finite_volume=not free, H1=Pres.abelianization(),
                side_presentation=GroupPresentation([f'x{j + 1}' for j in range(len(syms))], relators))
    if not free:
        try:
            # Export hyperboloid basepoint and face-pairing walls for Bloch-Wigner volume computation
            def _mc(x):
                L = gp('lift')(x)
                if L == 0:
                    return 0j
                coeffs = [float(Fraction(str(c))) for c in gp('Vecrev')(L)]
                z = M.root_mid
                acc = 0j
                for c in reversed(coeffs):
                    acc = acc * z + c
                return acc

            x11, x12, x22 = _mc(H.p[0]).real, _mc(H.p[1]), _mc(H.p[2]).real
            dp = math.sqrt(max(1e-30, x11 * x22 - abs(x12) ** 2))
            x11, x12, x22 = x11 / dp, x12 / dp, x22 / dp
            info['basepoint'] = (x12.real, x12.imag, 0.5 * (x11 - x22), 0.5 * (x11 + x22))
            walls = []
            for f in face_list:
                # Neighbor cell across face f is g_f * D where g_f = T_f^{-1}
                g_f = F.adj(pair[f]['T'])
                w_f = inverse_word(pair[f]['Tw'])
                gm = tuple(_mc(e) for e in H.mat(g_f))
                walls.append({'elem': gm, 'word': w_f})
            info['walls'] = walls
        except Exception:
            pass
    what = 'infinite volume' if free else ('finite volume, ' + (f'{cusps} cusp{"s" if cusps != 1 else ""}' if cusps else 'cocompact'))
    return H3Result('discrete', f'Poincaré’s theorem holds for a Dirichlet polyhedron with {len(present)} faces ({what}); every input generator lies in the group generated by its face pairings.',
                    presentation=Pres, info=info)


def _reduce3(H, M, F, P, faces, pair, sym, g, max_steps=4000):
    y = g
    word = []
    Ls = [(f, P.L[f]) for f in faces]
    for _ in range(max_steps):
        ym = H.mat(y)
        q = H.act(ym, H.p)
        Q = H.chart(q)
        viol = None
        for f, L in Ls:
            if M.sign(_ev3(L, Q)) < 0:
                viol = f
                break
        if viol is None:
            if F.is_scalar(y):
                return tuple(-s for s in word)
            return None
        y = F.mmul(pair[viol]['T'], y)
        word.append(sym[viol])
    return None
