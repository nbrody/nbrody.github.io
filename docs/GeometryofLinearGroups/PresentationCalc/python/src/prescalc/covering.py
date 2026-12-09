# ── 7f. FlashBeam covering certificate (covering.js, adelic.js) ────────────────────────────

import math
from fractions import Fraction
from itertools import product as _itertools_product
from math import gcd as _mgcd, lcm as _mlcm
from time import monotonic

import flint
from cypari import pari

from .arithmetic import Group, RationalPrime, free_reduce, gp
from .algebra import F_prime_above
from .dirichlet_h2 import dirichlet
from .dirichlet_h3 import dirichlet3
from .sarith_q_cosets import _det, _vpi, arithmetic_index_Q
from .sarith_q_orbits import FlashBeam, TreeP, _concat_words, _invert_word
from .cusps import cusp_certificate, cusp_certificate_pool, infinite_order_word, vaserstein_applies
from .bianchi import bianchi_ring, index_in_bianchi

_BIG_VALENCE = 2000


class _FastFRing:
    """Fast pure-Python polynomial-tuple arithmetic in F = ℚ[y]/(F.Q) for CoveringProblem hot loops."""

    def __init__(self, F):
        self.F = F
        self.is_Q = F.is_Q
        if F.is_Q:
            self.n = 1
            self.one_el = (1,)
            self.zero_el = (0,)
            self.identity = (1, 0, 0, 1)
            return
        self.n = F.degree
        n = self.n
        self.one_el = (1,) + (0,) * (n - 1)
        self.zero_el = (0,) * n
        self.identity = (self.one_el, self.zero_el, self.zero_el, self.one_el)
        # Multiplication table for powers y^a * y^b mod F.Q (integral coefficients * den)
        self._mul_tab = [[None] * n for _ in range(n)]
        for a in range(n):
            for b in range(n):
                prod = gp('lift')(gp('Mod')(pari(f'y^{a + b}'), F.Q))
                qs = [Fraction(str(gp('polcoeff')(prod, k, 'y'))) for k in range(n)]
                L = 1
                for q in qs:
                    L = _mlcm(L, q.denominator)
                self._mul_tab[a][b] = (tuple(int(q * L) for q in qs), L)
        self._mul_den1 = all(self._mul_tab[a][b][1] == 1 for a in range(n) for b in range(n))

    def from_F_el(self, x):
        if self.is_Q:
            return Fraction(x)
        lf = gp('lift')(x)
        qs = [Fraction(str(gp('polcoeff')(lf, k, 'y'))) for k in range(self.n)]
        L = 1
        for q in qs:
            L = _mlcm(L, q.denominator)
        return (tuple(int(q * L) for q in qs), L)

    def to_F_el(self, x):
        if self.is_Q:
            return x
        v, d = x
        terms = '+'.join(f'({c})*y^{i}' for i, c in enumerate(v) if c) or '0'
        return gp('Mod')(pari(f'({terms})/({d})'), self.F.Q)

    def from_F_mat(self, M):
        if self.is_Q:
            return tuple(int(e) for e in M)
        # Matrix M stored as 4 tuples (c_0, ..., c_{n-1}) sharing a rational denominator cleared over ℤ:
        qs_all = []
        L = 1
        for e in self.F.entries(M):
            lf = gp('lift')(e)
            qs = [Fraction(str(gp('polcoeff')(lf, k, 'y'))) for k in range(self.n)]
            for q in qs:
                L = _mlcm(L, q.denominator)
            qs_all.append(qs)
        es = tuple(tuple(int(q * L) for q in qs) for qs in qs_all)
        return self.norm_mat(es)

    def to_F_mat(self, M):
        if self.is_Q:
            return self.F.from_entries(M)
        return self.F.from_entries([self.to_F_el((e, 1)) for e in M])

    def el_mul(self, a, b):
        if self.is_Q:
            return a * b
        n = self.n
        if self._mul_den1:
            acc = [0] * n
            for i in range(n):
                ai = a[i]
                if not ai:
                    continue
                row = self._mul_tab[i]
                for j in range(n):
                    bj = b[j]
                    if not bj:
                        continue
                    pij = row[j][0]
                    p = ai * bj
                    for k in range(n):
                        if pij[k]:
                            acc[k] += p * pij[k]
            return tuple(acc)
        acc = [Fraction(0)] * n
        for i in range(n):
            if not a[i]:
                continue
            for j in range(n):
                if not b[j]:
                    continue
                pv, pd = self._mul_tab[i][j]
                f = Fraction(a[i] * b[j], pd)
                for k in range(n):
                    if pv[k]:
                        acc[k] += f * pv[k]
        L = 1
        for q in acc:
            L = _mlcm(L, q.denominator)
        assert L == 1, 'non-integral product in O_y'
        return tuple(int(q) for q in acc)

    def el_add(self, a, b):
        return a + b if self.is_Q else tuple(x + y for x, y in zip(a, b))

    def el_sub(self, a, b):
        return a - b if self.is_Q else tuple(x - y for x, y in zip(a, b))

    def el_neg(self, a):
        return -a if self.is_Q else tuple(-x for x in a)

    def el_zero(self, a):
        return a == 0 if self.is_Q else all(x == 0 for x in a)

    def norm_mat(self, M):
        if self.is_Q:
            g = 0
            for x in M:
                g = _mgcd(g, abs(x))
            g = g or 1
            for x in M:
                if x:
                    if x < 0:
                        g = -g
                    break
            return tuple(x // g for x in M)
        g = 0
        for e in M:
            for c in e:
                if c:
                    g = _mgcd(g, abs(c))
                    if g == 1:
                        break
            if g == 1:
                break
        g = g or 1
        for e in M:
            for c in e:
                if c:
                    if c < 0:
                        g = -g
                    return M if g == 1 else tuple(tuple(t // g for t in ee) for ee in M)
        return M

    def mmul(self, A, B):
        if self.is_Q:
            M = (A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3],
                 A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3])
            return self.norm_mat(M)
        m, ad = self.el_mul, self.el_add
        M = (
            ad(m(A[0], B[0]), m(A[1], B[2])),
            ad(m(A[0], B[1]), m(A[1], B[3])),
            ad(m(A[2], B[0]), m(A[3], B[2])),
            ad(m(A[2], B[1]), m(A[3], B[3])),
        )
        return self.norm_mat(M)

    def adj(self, A):
        return (A[3], self.el_neg(A[1]), self.el_neg(A[2]), A[0])

    def det(self, A):
        return self.el_sub(self.el_mul(A[0], A[3]), self.el_mul(A[1], A[2]))

    def is_scalar(self, A):
        return self.el_zero(A[1]) and self.el_zero(A[2]) and A[0] == A[3]

    def mat_key(self, A):
        if self.is_Q:
            return A
        s = ';'.join(','.join(map(str, e)) for e in A)
        if len(s) <= 200:
            return s
        return hash(s)

    def mat_bits(self, A):
        if self.is_Q:
            return max((abs(x).bit_length() for x in A), default=0)
        return max((abs(c).bit_length() for e in A for c in e), default=0)


class _QTreePlace:
    """Canonical Bruhat–Tits tree adapter over ℚ wrapping TreeP(p)."""

    def __init__(self, FR, fp):
        self.FR = FR
        self.F = FR.F
        self.fp = fp
        self.p = int(fp.p)
        self.q = int(fp.p)
        self.T = TreeP(self.p)
        self.o = (0, 0, 0)
        self.big = (self.q + 1) > _BIG_VALENCE

    def id(self, vt):
        return vt

    def dist(self, u, v):
        return self.T.dist(u, v)

    def act(self, M, vt):
        return self.T.act(M, vt)

    def parent(self, vt):
        return self.T.parent(vt)

    def child(self, vt, i):
        return self.T.neighbour(vt, i)

    def neighbors(self, vt):
        if self.big:
            raise RuntimeError('residue field too large to list neighbors')
        return [self.T.neighbour(vt, self.p)] + [self.T.neighbour(vt, i) for i in range(self.p)]

    def disp(self, M):
        p = self.p
        es = [x for x in M if x != 0]
        m = min(_vpi(x, p) for x in es)
        return _vpi(_det(M), p) - 2 * m


class _NFTreePlace:
    """Bruhat–Tits tree over number field F with fast Hensel p-adic path when e = f = 1."""

    def __init__(self, FR, fp):
        self.FR = FR
        self.F = FR.F
        self.fp = fp
        self.p = int(fp.p)
        self.q = int(fp.q)
        self.pr = fp.pr
        self.val = fp.val
        self.big = (self.q + 1) > _BIG_VALENCE
        self.fast = None
        if fp.e == 1 and fp.f == 1:
            self.fast = self._build_hensel()
        if self.fast is not None:
            self.T = TreeP(self.p)
            self.o = (0, 0, 0)
        else:
            self._init_exact()

    def _build_hensel(self):
        F, p = self.F, self.p
        n = F.degree
        N = max(24, int(math.ceil(256.0 / math.log2(p))))
        # Check Q is monic integral in y
        Q_lift = gp('lift')(gp('Mod')(pari('y^%d' % n) - pari('y^%d' % n) + F.Q, F.Q)) if False else F.Q
        cs = [Fraction(str(gp('polcoeff')(F.Q, k, 'y'))) for k in range(n + 1)]
        if any(q.denominator != 1 for q in cs) or cs[-1] != 1:
            return None
        f_int = [int(q) for q in cs]
        a0 = next((r for r in range(p) if self.val(F.w if False else (gp('Mod')(pari(f'y - {r}'), F.Q))) > 0), -1)
        if a0 < 0:
            return None
        evd0 = sum(i * f_int[i] * pow(a0, i - 1, p) for i in range(1, n + 1)) % p
        if evd0 == 0:
            return None
        PN = p ** N
        pow_p = [1]
        for _ in range(N):
            pow_p.append(pow_p[-1] * p)
        # Hensel lift root a mod PN
        a, am = a0, p
        while am < PN:
            am2 = min(PN, am * am)
            ev_a = 0
            evd_a = 0
            for c in reversed(f_int):
                ev_a = (ev_a * a + c) % am2
            for i in range(n, 0, -1):
                evd_a = (evd_a * a + i * f_int[i]) % am2
            a = (a - ev_a * pow(evd_a, -1, am2)) % am2
            am = am2
        a_pows = [1]
        for _ in range(1, n):
            a_pows.append((a_pows[-1] * (a % PN)) % PN)
        # Verify FR._mul_den1
        if not self.FR._mul_den1:
            return None
        # Check uniformizer of norm ±p for dividing out common powers of π
        unif_inv = None
        if n <= 4:
            B_u = 3 if n <= 3 else 2
            unit_vecs = [tuple(1 if j == i else 0 for j in range(n)) for i in range(n)]
            found_pi = None
            for vec in _itertools_product(range(-B_u, B_u + 1), repeat=n):
                if all(c == 0 for c in vec):
                    continue
                im0 = sum(c * a for c, a in zip(vec, a_pows)) % PN
                if im0 == 0 or _vpi(im0, p) != 1:
                    continue
                cols = [self.FR.el_mul(vec, uv) for uv in unit_vecs]
                M_fl = flint.fmpz_mat([[cols[j][i] for j in range(n)] for i in range(n)])
                if abs(int(M_fl.det())) == p:
                    found_pi = M_fl
                    break
            if found_pi is not None:
                inv_q = flint.fmpq_mat(found_pi).inv()
                unif_inv = [[Fraction(int(inv_q[i, j].p), int(inv_q[i, j].q)) for j in range(n)] for i in range(n)]
        return dict(p=p, N=N, PN=PN, pow_p=pow_p, a_pows=a_pows, unif_inv=unif_inv)

    def divide_pi(self, M):
        """Divide out common powers of uniformizer π from all 4 entries of M when integral."""
        fs = self.fast
        if fs is None or fs['unif_inv'] is None:
            return M
        uinv = fs['unif_inv']
        n = self.F.degree
        p = self.p
        cur = M
        for _ in range(16):
            if any(all(c == 0 for c in e) for e in cur):
                # Check nonzero entries divisible by p in image
                if any((not all(c == 0 for c in e)) and (self._fast_img(e) % p != 0) for e in cur):
                    break
            elif any(self._fast_img(e) % p != 0 for e in cur):
                break
            nxt = []
            ok = True
            for e in cur:
                ne = []
                for row in uinv:
                    q = sum(row[j] * e[j] for j in range(n))
                    if q.denominator != 1:
                        ok = False
                        break
                    ne.append(int(q))
                if not ok:
                    break
                nxt.append(tuple(ne))
            if not ok:
                break
            cur = tuple(nxt)
        return self.FR.norm_mat(cur) if cur is not M else M

    def _fast_img(self, e):
        fs = self.fast
        PN = fs['PN']
        ap = fs['a_pows']
        s = 0
        for c, a in zip(e, ap):
            if c:
                s += c * a
        return s % PN

    def _fast_val_exact(self, e):
        im = self._fast_img(e)
        if im != 0:
            return _vpi(im, self.p)
        if all(c == 0 for c in e):
            return 10**9
        return self.val(self.FR.to_F_el((e, 1)))

    def _init_exact(self):
        F, fp = self.F, self.fp
        if fp.e == 1:
            self.pi = F.elt(str(self.p))
        else:
            self.pi = gp('Mod')(gp('lift')(gp('nfbasistoalg')(F.nf, fp.pr[1])), F.Q)
        self.pi_inv = F.one / self.pi
        self._pi_pow_cache = {0: F.one, 1: self.pi, -1: self.pi_inv}
        self.modpr = gp('nfmodprinit')(F.nf, self.pr)
        self._digit_cache = {}
        self.o = (0, F.zero)
        self._reps = None
        if not self.big:
            one_m = gp('nfmodpr')(F.nf, F.one, self.modpr)
            gen = gp('ffgen')(one_m) if fp.f > 1 else None
            reps = []
            for digits in _itertools_product(range(self.p), repeat=fp.f):
                e = 0 * one_m
                for i, dg in enumerate(digits):
                    e = e + dg * (gen ** i if gen is not None else one_m)
                lift = gp('nfmodprlift')(F.nf, e, self.modpr)
                el = gp('Mod')(gp('lift')(gp('nfbasistoalg')(F.nf, lift)), F.Q)
                reps.append(el)
                self._digit_cache[str(e)] = el
            self._reps = reps

    def _pi_pow(self, k):
        if k in self._pi_pow_cache:
            return self._pi_pow_cache[k]
        res = (self.pi ** k) if k >= 0 else (self.pi_inv ** (-k))
        self._pi_pow_cache[k] = res
        return res

    def _canon_exact(self, k, x):
        F = self.F
        if F.is_zero(x):
            return (k, F.zero)
        v = self.val(x)
        if v >= k:
            return (k, F.zero)
        acc = F.zero
        cur = x
        for t in range(v, k):
            if F.is_zero(cur):
                break
            u = cur * self._pi_pow(-t)
            r = gp('nfmodpr')(F.nf, u, self.modpr)
            rs = str(r)
            if rs != '0':
                rlift = self._digit_cache.get(rs)
                if rlift is None:
                    lift = gp('nfmodprlift')(F.nf, r, self.modpr)
                    rlift = gp('Mod')(gp('lift')(gp('nfbasistoalg')(F.nf, lift)), F.Q)
                    self._digit_cache[rs] = rlift
                term = rlift * self._pi_pow(t)
                acc = acc + term
                cur = cur - term
        return (k, acc)

    def id(self, vt):
        if self.fast is not None:
            return vt
        return (vt[0], str(gp('lift')(vt[1])))

    def dist(self, u, v):
        if self.fast is not None:
            return self.T.dist(u, v)
        k1, x1 = u
        k2, x2 = v
        if self.F.is_zero(x1 - x2):
            m = min(k1, k2)
        else:
            m = min(k1, k2, self.val(x1 - x2))
        return k1 + k2 - 2 * m

    def act(self, M, vt):
        if self.fast is not None:
            PN = self.fast['PN']
            im = tuple(self._fast_img(e) for e in M)
            a, b, c, d = im
            dt = (a * d - b * c) % PN
            if dt != 0 and (c != 0 or all(t == 0 for t in M[2])):
                k, r, m = vt
                p = self.p
                s = self.fast['pow_p'][m]
                # vt represents [[p^k * s, r * cc], [0, s * cc]] / p^m; scale cols by p^m:
                if k >= 0:
                    x1 = (a * (self.fast['pow_p'][k] if k <= self.fast['N'] else pow(p, k, PN)) * s) % PN
                    z1 = (c * (self.fast['pow_p'][k] if k <= self.fast['N'] else pow(p, k, PN)) * s) % PN
                    x2 = (a * r + b * s) % PN
                    z2 = (c * r + d * s) % PN
                else:
                    pk = pow(p, -k, PN)
                    x1 = (a * s) % PN
                    z1 = (c * s) % PN
                    x2 = (a * r * pk + b * s * pk) % PN
                    z2 = (c * r * pk + d * s * pk) % PN
                det_g = (dt * (pow(p, k + 2 * m, PN) if k >= 0 else pow(p, -k + 2 * m, PN))) % PN
                if det_g != 0:
                    if z2 != 0 and (z1 == 0 or _vpi(z2, p) <= _vpi(z1, p)):
                        Y, T_den = x2, z2
                    else:
                        Y, T_den = x1, z1
                    if T_den != 0:
                        k_out = _vpi(det_g, p) - 2 * _vpi(T_den, p)
                        # Check precision enough
                        vt_out = self.T.canon(k_out, Y, T_den)
                        if vt_out[0] + vt_out[2] < self.fast['N']:
                            return vt_out
            # Fallback to exact M over F
            M_F = self.FR.to_F_mat(M)
            frame_F = self.FR.to_F_mat(self.T.frame(vt))
            G_F = self.F.mmul(M_F, frame_F)
            x1, x2, z, w = G_F
            df = self.F.det(G_F)
            if not self.F.is_zero(w) and (self.F.is_zero(z) or self.val(w) <= self.val(z)):
                Y_F, T_F = x2, w
            else:
                Y_F, T_F = x1, z
            k_out = self.val(df) - 2 * self.val(T_F)
            E = k_out + max(0, -self.val(Y_F / T_F)) if not self.F.is_zero(Y_F) else k_out
            if E <= 0:
                return (k_out, 0, 0)
            p = self.p
            q_val = Y_F / T_F
            v_q = 0 if self.F.is_zero(q_val) else self.val(q_val)
            m_out = max(0, -v_q)
            r_F = q_val * (p ** m_out)
            # r mod p^(m_out + k_out) via integer residue mod p^N (exact for e=f=1)
            md = p ** (m_out + k_out)
            modpr_tmp = gp('idealhnf')(self.F.nf, self.pr)
            r_int = int(gp('centerlift')(gp('nfmodpr')(self.F.nf, r_F, gp('nfmodprinit')(self.F.nf, self.pr))))
            # For multi-digit exactness: lift step by step modulo p
            cur_F = r_F
            acc_int = 0
            mp_init = gp('nfmodprinit')(self.F.nf, self.pr)
            p_pow = 1
            for _ in range(m_out + k_out):
                dig = int(gp('lift')(gp('nfmodpr')(self.F.nf, cur_F, mp_init))) % p
                acc_int += dig * p_pow
                cur_F = (cur_F - dig) / p
                p_pow *= p
            return self.T.canon(k_out, acc_int % md, self.p ** m_out)

        # General exact action
        a, b, c, d = self.FR.to_F_mat(M)
        k, x = vt
        F = self.F
        cx_d = c * x + d
        v_det = self.val(a * d - b * c)
        vc = 10**9 if F.is_zero(c) else self.val(c) + k
        vd = 10**9 if F.is_zero(cx_d) else self.val(cx_d)
        if vc < vd:
            k_out = v_det - k - 2 * self.val(c)
            x_out = a / c
        else:
            k_out = v_det + k - 2 * vd
            x_out = (a * x + b) / cx_d
        return self._canon_exact(k_out, x_out)

    def parent(self, vt):
        if self.fast is not None:
            return self.T.parent(vt)
        return self._canon_exact(vt[0] - 1, vt[1])

    def child(self, vt, i):
        if self.fast is not None:
            return self.T.neighbour(vt, i)
        return self._canon_exact(vt[0] + 1, vt[1] + self._reps[i] * self._pi_pow(vt[0]))

    def neighbors(self, vt):
        if self.big:
            raise RuntimeError('residue field too large to list neighbors')
        if self.fast is not None:
            return [self.T.neighbour(vt, self.p)] + [self.T.neighbour(vt, i) for i in range(self.p)]
        return [self._canon_exact(vt[0] - 1, vt[1])] + [self.child(vt, i) for i in range(self.q)]

    def disp(self, M):
        if self.fast is not None:
            m = min(self._fast_val_exact(e) for e in M if not all(c == 0 for c in e))
            dt = self.FR.det(M)
            return self._fast_val_exact(dt) - 2 * m
        M_F = self.FR.to_F_mat(M)
        m = min(self.val(e) for e in self.F.entries(M_F) if not self.F.is_zero(e))
        return self.val(self.F.det(M_F)) - 2 * m


def _make_tree_place(FR, fp):
    return _QTreePlace(FR, fp) if FR.is_Q else _NFTreePlace(FR, fp)


class _ArchPlace:
    """Archimedean displacement d(o_∞, g·o_∞) using arbitrary-precision FLINT acb or fast floats."""

    def __init__(self, FR, inf_pl):
        self.FR = FR
        self.F = FR.F
        self.inf_pl = inf_pl
        self.kind = 'real' if inf_pl.real else 'complex'
        t0 = 1.0987
        s = math.sqrt(t0)
        z0 = 0.1234 if inf_pl.real else complex(0.1234, 0.0567)
        self.B = (s, z0 / s, 0.0, 1.0 / s)
        self.Bi = (1.0 / s, -z0 / s, 0.0, s)
        if not self.F.is_Q:
            z = complex(inf_pl.value)
            self._z_pows = [z ** k for k in range(self.F.degree)]

    def disp(self, M):
        # Fast float64 path with fallback to FLINT acb for huge entries
        bits = self.FR.mat_bits(M)
        if bits < 400:
            if self.FR.is_Q:
                cs = [complex(float(e)) for e in M]
            else:
                zp = self._z_pows
                cs = [sum(c * zk for c, zk in zip(e, zp)) for e in M]
            Bi, B = self.Bi, self.B
            def cmm(X, Y):
                return (X[0] * Y[0] + X[1] * Y[2], X[0] * Y[1] + X[1] * Y[3],
                        X[2] * Y[0] + X[3] * Y[2], X[2] * Y[1] + X[3] * Y[3])
            g = cmm(cmm(Bi, cs), B)
            n2 = sum(x.real * x.real + x.imag * x.imag for x in g)
            dv = abs(cs[0] * cs[3] - cs[1] * cs[2])
            if dv > 0 and math.isfinite(n2) and math.isfinite(dv):
                ratio = n2 / (2.0 * dv)
                if ratio <= 1.0:
                    return 0.0
                return math.acosh(ratio)
        # Extended precision fallback
        old_prec = flint.ctx.prec
        flint.ctx.prec = 96
        try:
            M_F = self.FR.to_F_mat(M)
            cs = [flint.acb(int(e)) for e in M_F] if self.F.is_Q else [self.F.acb_of(e, self.inf_pl, 96) for e in M_F]
            B = [flint.acb(self.B[0].real, self.B[0].imag if isinstance(self.B[0], complex) else 0),
                 flint.acb(self.B[1].real, self.B[1].imag if isinstance(self.B[1], complex) else 0),
                 flint.acb(0),
                 flint.acb(self.B[3].real, self.B[3].imag if isinstance(self.B[3], complex) else 0)]
            Bi = [flint.acb(self.Bi[0].real, self.Bi[0].imag if isinstance(self.Bi[0], complex) else 0),
                  flint.acb(self.Bi[1].real, self.Bi[1].imag if isinstance(self.Bi[1], complex) else 0),
                  flint.acb(0),
                  flint.acb(self.Bi[3].real, self.Bi[3].imag if isinstance(self.Bi[3], complex) else 0)]

            def acb_mm(X, Y):
                return (
                    X[0] * Y[0] + X[1] * Y[2], X[0] * Y[1] + X[1] * Y[3],
                    X[2] * Y[0] + X[3] * Y[2], X[2] * Y[1] + X[3] * Y[3],
                )

            g = acb_mm(acb_mm(Bi, cs), B)
            n2 = sum((abs(x) ** 2) for x in g)
            dv = abs(cs[0] * cs[3] - cs[1] * cs[2])
            if dv.lower() <= 0:
                return float('nan')
            ratio = n2 / (2 * dv)
            val = float(flint.arb(ratio.real).mid())
            if not math.isfinite(val):
                log_r = float((n2.abs_upper() / (2 * dv.abs_lower())).log())
                return log_r + math.log(2.0)
            if val <= 1.0:
                return 0.0
            return math.acosh(val)
        finally:
            flint.ctx.prec = old_prec


def _choose_places(F, K, G, S_k):
    """Map S_k (trace field primes) to one prime of F per prime of k, checking local degree 1."""
    if not S_k:
        return [], []
    if F.is_Q:
        return [RationalPrime(F, p) for p in S_k], []
    if F.degree == K.degree:
        return [F_prime_above(F, K, pr) for pr in S_k], []
    by_p = {}
    for pr in S_k:
        by_p.setdefault(K.prime_p(pr), []).append(pr)
    words = list(G)
    for i in range(len(G)):
        for j in range(i + 1, len(G)):
            words.append(F.mmul(G[i], G[j]))
            words.append(F.mmul(G[i], F.adj(G[j])))
    taus = [F.tau(w) for w in words]
    places, notes = [], []
    for p, ks in by_p.items():
        if len(ks) > 1:
            return None, f'k has {len(ks)} unbounded primes above {p} with F ≠ k'
        want_ef = 1 if isinstance(ks[0], int) else int(ks[0][2]) * int(ks[0][3])
        cands = []
        for pr_F in F.primes_above(p):
            mt = min((pr_F.val(t) for t in taus if not F.is_zero(t)), default=0)
            if mt < 0:
                cands.append(pr_F)
        if not cands:
            return None, f'no prime of F above {p} sees Γ unbounded'
        ok = [c for c in cands if c.e * c.f == want_ef]
        if not ok:
            return None, f'local degree > 1 above {p} (proper subtree preserved)'
        places.append(ok[0])
        if len(cands) > 1:
            notes.append(f'over {p}, picked one of {len(cands)} primes of F')
    return places, notes


class CoveringProblem:
    """FlashBeam problem searching for a verified vertex-orbit covering on ∏_{𝔭∈S} T_𝔭."""

    def __init__(self, F, f_primes, gens, archs=(), metric='log', max_reps=24,
                 stab_cap=300, archive_cap=12000, rep_radius=3, orbit_radius=5,
                 collisions=6, orbit_cap=200000, rep_stab_cap=48, max_word=512):
        self.F = F
        self.FR = _FastFRing(F)
        self.f_primes = list(f_primes)
        self.places = [_make_tree_place(self.FR, fp) for fp in self.f_primes]
        self.orig_gens = list(gens)
        self.gens = [self.FR.from_F_mat(g) for g in gens]
        self.one = self.FR.identity
        self.archs = list(archs)
        self.weights = [1.0 if metric == 'unit' else math.log(pl.q) for pl in self.places]
        self.certify = len(self.places) > 0
        self.max_reps = max_reps
        self.stab_cap = stab_cap
        self.archive_cap = archive_cap
        self.rep_radius = rep_radius
        self.orbit_radius = orbit_radius
        self.collisions = collisions
        self.orbit_cap = orbit_cap
        self.rep_stab_cap = rep_stab_cap
        self.max_word = max_word

        self.deadline = float('inf')
        self.exploring = False
        self.harvesting = False
        self.registry = {}
        self.registry_cap = 200000
        self.low_pool = []
        self.low_cap = 1500
        self.rel_set = set()
        self.relations = []
        self.o = tuple(pl.o for pl in self.places)
        self.reps = []
        self.rep_index = {}
        self.orbit = {}
        self.targets = {}
        self.stab = []
        self.stab_keys = set()
        self.rep_stab = []
        self.archive = []
        self.max_rep_dist = 0
        self.new_cover = 0
        self._closure_seen = {}

        self.big_mode = any(pl.big for pl in self.places)
        self._add_rep(self.o)
        if not self.big_mode:
            for t in self._parity_reps():
                self._add_rep(t)

    def _tuple_id(self, t):
        return tuple(pl.id(vt) for pl, vt in zip(self.places, t))

    def _dist_o(self, t):
        return sum(pl.dist(o_j, vt) for pl, o_j, vt in zip(self.places, self.o, t))

    def _act(self, M, t):
        return tuple(pl.act(M, vt) for pl, vt in zip(self.places, t))

    def _parity_reps(self):
        s = len(self.places)
        if s == 0:
            return []
        vecs = []
        for g in self.orig_gens:
            d = self.F.det(g)
            vecs.append([pl.fp.val(d) & 1 for pl in self.places])
        span = {0}
        for v in vecs:
            m = sum((b << j) for j, b in enumerate(v))
            span |= {x ^ m for x in span}
        out = []
        seen = set()
        for c in range(1 << s):
            best = min((c ^ x for x in span), key=lambda y: (y.bit_count(), y))
            if best == 0 or best in seen:
                continue
            seen.add(best)
            out.append(tuple(self.places[j].child(self.o[j], 0) if ((best >> j) & 1) else self.o[j] for j in range(s)))
        return out

    def _add_rep(self, tup):
        tid = self._tuple_id(tup)
        if tid in self.rep_index:
            return False
        i = len(self.reps)
        d0 = self._dist_o(tup)
        self.reps.append(dict(tuple=tup, id=tid, dist=d0))
        self.max_rep_dist = max(self.max_rep_dist, d0)
        self.rep_index[tid] = i
        self.rep_stab.append([])
        if tid not in self.orbit:
            self.orbit[tid] = dict(word=(), rep=i, state=self.one, tuple=tup, closure=False)
        if not self.big_mode:
            for j, vt in enumerate(tup):
                for u in self.places[j].neighbors(vt):
                    nt = list(tup)
                    nt[j] = u
                    nt = tuple(nt)
                    ntid = self._tuple_id(nt)
                    if ntid not in self.targets:
                        self.targets[ntid] = dict(tuple=nt, from_rep=i, place=j, dist=self._dist_o(nt))
        for node in self.archive:
            self._record_images(node, (i,))
        return True

    @property
    def radius(self):
        return max(self.orbit_radius, self.max_rep_dist + 2)

    def _displacements(self, M):
        tree = [pl.disp(M) for pl in self.places]
        arch = [ap.disp(M) for ap in self.archs]
        h2 = sum((w * d) ** 2 for w, d in zip(self.weights, tree)) + sum(d * d for d in arch if math.isfinite(d))
        return tree, arch, math.sqrt(h2) if all(math.isfinite(d) for d in arch) else float('nan')

    def _node(self, M, word):
        tree, arch, h = self._displacements(M)
        stratum = sum(tree)
        score = (h if math.isfinite(h) else 1e9) + 0.0005 * len(word)
        return dict(state=M, word=tuple(word), key=self.FR.mat_key(M),
                    disp=tree, arch=arch, stratum=stratum, h=h, bits=self.FR.mat_bits(M), score=score)

    def identity(self):
        return self._node(self.one, ())

    def generators(self):
        out = []
        for i, g in enumerate(self.gens):
            out.append(self._node(g, (i + 1,)))
            out.append(self._node(self.FR.norm_mat(self.FR.adj(g)), (-(i + 1),)))
        return out

    def _norm_full(self, M):
        for pl in self.places:
            if getattr(pl, 'fast', None) is not None and pl.fast.get('unif_inv') is not None:
                M = pl.divide_pi(M)
        return M

    def multiply(self, a, b):
        if len(a['word']) + len(b['word']) > self.max_word:
            return None
        w = _concat_words(a['word'], b['word'])
        return self._node(self._norm_full(self.FR.mmul(a['state'], b['state'])), w)

    def is_identity(self, n):
        return self.FR.is_scalar(n['state'])

    def _keep_stab(self, node):
        if node['key'] in self.stab_keys:
            return
        self.stab_keys.add(node['key'])
        self.stab.append(dict(word=node['word'], M=node['state'], key=node['key'], h=node['h'], bits=node['bits']))
        if len(self.stab) > 2 * self.stab_cap:
            self.stab.sort(key=lambda e: (e['bits'], len(e['word']), e['h']))
            self.stab = self.stab[:self.stab_cap]

    def _same_image(self, h, g, i):
        w = _concat_words(_invert_word(h['word']), g['word'])
        if not w:
            return
        if h['rep'] == i:
            M = self._norm_full(self.FR.mmul(self.FR.adj(h['state']), g['state']))
            if self.FR.is_scalar(M):
                return
            if i == 0:
                _, _, hh = self._displacements(M)
                self._keep_stab(dict(word=w, state=M, key=self.FR.mat_key(M), h=hh, bits=self.FR.mat_bits(M)))
            elif len(self.rep_stab[i]) < self.rep_stab_cap:
                self.rep_stab[i].append(dict(word=w, M=M))

    def _collide(self, h, g, i, V):
        hinv = self.FR.adj(h['state'])
        T = self._act(hinv, V)
        tid = self._tuple_id(T)
        old = self.orbit.get(tid)
        word = _concat_words(_invert_word(h['word']), g['word'])
        if old is not None and not old['closure'] and len(old['word']) <= len(word):
            return
        if old is None and tid in self.targets:
            self.new_cover += 1
        self.orbit[tid] = dict(word=word, rep=i, state=self._norm_full(self.FR.mmul(hinv, g['state'])), tuple=T, closure=False)

    def _record_images(self, node, rep_idxs):
        Rm = self.radius
        for i in rep_idxs:
            r = self.reps[i]
            if node['stratum'] > Rm + r['dist']:
                continue
            V = self._act(node['state'], r['tuple'])
            dV = self._dist_o(V)
            if dV > Rm:
                continue
            ids = [pl.id(vt) for pl, vt in zip(self.places, V)]
            vid = tuple(ids)
            same = self.orbit.get(vid)
            if same is not None and not same['closure']:
                if same['word'] and same['word'] != node['word']:
                    self._same_image(same, node, i)
                if len(same['word']) <= len(node['word']):
                    continue
            budget = self.collisions
            if budget > 0 and not self.big_mode:
                for j, vt in enumerate(V):
                    if budget <= 0:
                        break
                    pl = self.places[j]
                    deg = pl.q + 1
                    start = (len(node['word']) * 7 + i) % deg
                    for t in range(min(deg, 32)):
                        if budget <= 0:
                            break
                        idx_n = (start + t) % deg
                        u = pl.parent(vt) if idx_n == 0 else pl.child(vt, idx_n - 1)
                        saved = ids[j]
                        ids[j] = pl.id(u)
                        e = self.orbit.get(tuple(ids))
                        ids[j] = saved
                        if e is None or e['closure']:
                            continue
                        budget -= 1
                        self._collide(e, node, i, V)
            if len(self.orbit) < self.orbit_cap or dV <= self.max_rep_dist + 1:
                if same is None and vid in self.targets:
                    self.new_cover += 1
                self.orbit[vid] = dict(word=node['word'], rep=i, state=node['state'], tuple=V, closure=False)

    def visit(self, node):
        if len(self.registry) < self.registry_cap:
            self.registry.setdefault(node['key'], node['word'])
        if self.is_identity(node):
            if node['word']:
                self._record_rel(node['word'])
            return
        self.low_pool.append(node)
        if len(self.low_pool) > 2 * self.low_cap:
            self.low_pool.sort(key=lambda x: (x['h'] if math.isfinite(x['h']) else 1e9, len(x['word'])))
            self.low_pool = self.low_pool[:self.low_cap]
        if not self.certify:
            return
        if node['stratum'] == 0:
            self._keep_stab(node)
        if node['stratum'] <= self.radius + self.max_rep_dist:
            self._record_images(node, range(len(self.reps)))
            self.archive.append(node)
            if len(self.archive) > 2 * self.archive_cap:
                self.archive.sort(key=lambda x: x['score'])
                self.archive = self.archive[:self.archive_cap]

    def collide(self, node):
        old = self.registry.get(node['key'])
        if old is None:
            return
        if len(node['word']) < len(old):
            self.registry[node['key']] = node['word']
        self._record_rel(_concat_words(node['word'], _invert_word(old)))

    def _record_rel(self, w):
        w = free_reduce(w)
        if len(w) <= 1 or len(self.relations) >= 64:
            return
        lw = list(w)
        while len(lw) > 1 and lw[0] == -lw[-1]:
            lw = lw[1:-1]
        if not lw:
            return
        cw = tuple(lw)
        if cw not in self.rel_set:
            M = self.one
            for s in cw:
                M = self.FR.mmul(M, self.gens[s - 1] if s > 0 else self.FR.adj(self.gens[-s - 1]))
            if self.FR.is_scalar(M):
                self.rel_set.add(cw)
                self.relations.append(cw)

    def done(self):
        return monotonic() > self.deadline or (not self.harvesting and not self.exploring and self.certify and self.complete())

    def close_under_stabilizers(self, max_gens=24):
        if self.big_mode:
            return 0
        added = 0
        for i, r in enumerate(self.reps):
            S = (sorted(self.stab, key=lambda e: (e['bits'], len(e['word']), e['h']))[:max_gens]
                 if i == 0 else self.rep_stab[i][:max_gens])
            if not S:
                continue
            ids = []
            for j, vt in enumerate(r['tuple']):
                for u in self.places[j].neighbors(vt):
                    nt = list(r['tuple'])
                    nt[j] = u
                    ids.append(self._tuple_id(tuple(nt)))
            reached = [tid for tid in ids if tid in self.orbit]
            sig = (len(S), len(reached))
            if self._closure_seen.get(i) == sig or len(reached) == len(ids):
                self._closure_seen[i] = sig
                continue
            gens = []
            for s in S:
                gens.append((s['word'], s['M']))
                gens.append((_invert_word(s['word']), self.FR.adj(s['M'])))
            queue = list(reached)
            seen = set(reached)
            while queue:
                e = self.orbit[queue.pop()]
                for gw, gM in gens:
                    T = self._act(gM, e['tuple'])
                    tid = self._tuple_id(T)
                    if tid in seen:
                        continue
                    seen.add(tid)
                    if tid not in self.orbit:
                        self.orbit[tid] = dict(word=_concat_words(gw, e['word']), rep=e['rep'],
                                               state=self.FR.mmul(gM, e['state']), tuple=T, closure=True)
                        if tid in self.targets:
                            self.new_cover += 1
                            added += 1
                    queue.append(tid)
            self._closure_seen[i] = (len(S), sum(1 for tid in ids if tid in self.orbit))
        return added

    def covered_count(self):
        return sum(1 for tid in self.targets if tid in self.orbit)

    def complete(self):
        return (not self.big_mode) and all(tid in self.orbit for tid in self.targets)

    def promote(self):
        if self.big_mode or len(self.reps) >= self.max_reps:
            return None
        un = [(tid, t) for tid, t in self.targets.items() if tid not in self.orbit and t['dist'] <= self.rep_radius]
        if not un:
            return None
        un.sort(key=lambda it: (it[1]['dist'], it[1]['place'], str(it[0])))
        self._add_rep(un[0][1]['tuple'])
        return un[0][1]

    def stabilizer_elements(self, k=24):
        s = sorted(self.stab, key=lambda e: (e['bits'], len(e['word']), e['h']))
        out, seen = [], set()
        for e in s:
            invk = self.FR.mat_key(self.FR.norm_mat(self.FR.adj(e['M'])))
            if e['key'] in seen or invk in seen:
                continue
            w = e['word']
            is_pow = False
            for f in out:
                u = f['word']
                if u and len(w) % len(u) == 0:
                    v = u if w[0] == u[0] else (_invert_word(u) if w[0] == -u[-1] else None)
                    if v is not None and all(w[t] == v[t % len(v)] for t in range(len(w))):
                        is_pow = True
                        break
            if is_pow:
                continue
            seen.add(e['key'])
            out.append(e)
            if len(out) >= k:
                break
        return out

    def certificate(self):
        witnesses = []
        for tid, t in self.targets.items():
            hit = self.orbit.get(tid)
            if hit is not None:
                witnesses.append(dict(target=tid, from_rep=t['from_rep'], place=t['place'],
                                      word=hit['word'], rep=hit['rep']))
        return dict(reps=[r['tuple'] for r in self.reps], witnesses=witnesses)

    def verify(self, cert):
        reps = cert['reps']
        rep_ids = {self._tuple_id(t) for t in reps}
        need = set()
        for t in reps:
            for j, vt in enumerate(t):
                for u in self.places[j].neighbors(vt):
                    nt = list(t)
                    nt[j] = u
                    need.add(self._tuple_id(tuple(nt)))
        by_target = {w['target']: w for w in cert['witnesses']}
        G_grp = Group(self.F, self.orig_gens)
        failures = []
        checked = 0
        for tid in need:
            if tid in rep_ids and tid not in by_target:
                checked += 1
                continue
            w = by_target.get(tid)
            if w is None:
                failures.append(f'{tid}: no witness')
                continue
            M_F = G_grp.eval(w['word'])
            M_fast = self.FR.from_F_mat(M_F)
            img = self._tuple_id(self._act(M_fast, reps[w['rep']]))
            if img != tid:
                failures.append(f'{tid}: witness word gives {img}')
            else:
                checked += 1
        return dict(ok=(len(failures) == 0), checked=checked, failures=failures)


def run_covering(problem, seconds=12.0, beam_width=350, flash_size=24, max_iterations=120,
                 patience=3, extra_iterations=2):
    beam = FlashBeam(problem, beam_width=beam_width, flash_size=flash_size, strata=[0.3, 0.3, 0.2, 0.2],
                     two_sided=True, flash_split=lambda n: 'stab' if n['stratum'] == 0 else 'move')
    t0 = monotonic()
    problem.deadline = t0 + seconds * 1.1
    no_trees = not problem.certify
    status = 'none' if no_trees else 'budget'
    after = 0
    stall = 0
    beam.start()
    problem.exploring = True
    if not no_trees:
        problem.close_under_stabilizers()
        if problem.complete():
            status = 'covered'
    while True:
        if status == 'covered' or no_trees:
            if after >= extra_iterations:
                break
            after += 1
            beam.beam_width = min(beam.beam_width, 400)
        if monotonic() - t0 > seconds or beam.iteration >= max_iterations:
            if status != 'covered' and not no_trees:
                status = 'budget'
            break
        problem.new_cover = 0
        st = beam.step()
        if not no_trees and status != 'covered':
            problem.close_under_stabilizers()
            if problem.complete():
                status = 'covered'
            else:
                stall = 0 if problem.new_cover else stall + 1
                if stall >= patience:
                    problem.promote()
                    stall = 0
        if st['exhausted']:
            if status != 'covered' and not no_trees:
                status = 'exhausted'
            break
    problem.exploring = False
    problem.deadline = float('inf')
    out = dict(status=status, problem=problem, beam=beam)
    if status == 'covered':
        out['verify'] = problem.verify(problem.certificate())
    return out


def harvest_covering(problem, beam, seconds=4.0, max_iterations=16):
    problem.harvesting = True
    beam.strata = [0.6, 0.2, 0.1, 0.1]
    before = len(problem.stab)
    problem.deadline = monotonic() + seconds
    it = 0
    while monotonic() < problem.deadline and it < max_iterations:
        st = beam.step()
        it += 1
        if st['exhausted']:
            break
    problem.harvesting = False
    problem.deadline = float('inf')
    return len(problem.stab) - before


def covering_certificate(F, K, A, G, S_k, inf_pls, seconds=12.0, beam_width=350, flash_size=24,
                         stab_seconds=8.0, cusp_seconds=8.0):
    """Run FlashBeam covering + stabilizer covolume / cusp check; returns dict with verdict hint."""
    places, notes = _choose_places(F, K, G, S_k)
    if places is None:
        return dict(ok=False, error=notes)
    arch_split = [pl for pl in inf_pls if not pl.ramified]
    archs = [_ArchPlace_wrap(F, pl.F_inf) for pl in arch_split if pl.F_inf is not None] if False else []
    prob = CoveringProblem(F, places, G, archs=())
    archs = [_ArchPlace(prob.FR, pl.F_inf) for pl in arch_split if pl.F_inf is not None]
    prob.archs = archs
    res = run_covering(prob, seconds=seconds, beam_width=beam_width, flash_size=flash_size)

    covered = (res['status'] == 'covered') and res.get('verify', {}).get('ok', False)
    auto = None
    if not covered and prob.certify and (F.degree == K.degree) and prob.stab:
        auto = infinite_order_word(F, G, [e['word'] for e in prob.stab[:400]])

    out = dict(
        ok=False,
        status='covered' if covered else ('auto' if auto else res['status']),
        reps=len(prob.reps),
        covered=prob.covered_count(),
        targets=len(prob.targets),
        auto=auto,
        relations=prob.relations[:8],
    )

    if covered or auto is not None:
        split_n = len(arch_split)
        if split_n == 0:
            out['ok'] = True
            out['method'] = 'covering' if covered else 'auto-covering'
            return out
        if split_n == 1:
            pl_a = arch_split[0]
            if pl_a.kind == 'real' and not pl_a.F_inf.real:
                out['error'] = 'A splits at real place of k, but F has only a complex embedding there'
                return out
            for rnd in range(2):
                if rnd > 0:
                    harvest_covering(prob, res['beam'], seconds=min(4.0, stab_seconds / 2), max_iterations=12)
                stabs = prob.stabilizer_elements(32)
                if not stabs:
                    continue
                stab_mats = [prob.FR.to_F_mat(e['M']) for e in stabs]
                if F.is_Q and pl_a.kind == 'real':
                    try:
                        if all(abs(_det(M)) == 1 for M in stab_mats):
                            ir = arithmetic_index_Q(stab_mats, [], seconds=3, max_cosets=200000, want_presentation=False)
                            if ir and ir.get('index'):
                                out['ok'] = True
                                out['method'] = f'covering + PGL₂(ℤ) stabilizer index {ir["index"]}'
                                return out
                    except Exception:
                        pass
                bi = bianchi_ring(F)
                if bi is not None and pl_a.kind == 'complex':
                    try:
                        bmats = [bi['mat_to_O'](m) for m in stab_mats]
                        br = index_in_bianchi(bi['d'], bmats, seconds=4, max_cosets=200000)
                        if br and br.get('index'):
                            out['ok'] = True
                            out['method'] = f'covering + Bianchi stabilizer index {br["index"]}'
                            return out
                    except Exception:
                        pass
                for sz in (12, 24, 32):
                    sub = stab_mats[:sz]
                    if len(sub) < 2:
                        continue
                    try:
                        if pl_a.kind == 'real':
                            dr = dirichlet(F, pl_a.F_inf, sub, depth=5, cap=3000, seconds=min(4.0, stab_seconds))
                            if dr.status == 'discrete' and dr.info and dr.info.get('finite_area'):
                                out['ok'] = True
                                out['method'] = 'covering + H² Dirichlet finite-area stabilizer'
                                return out
                        else:
                            dr = dirichlet3(F, pl_a.F_inf, sub, depth=4, cap=2000, seconds=min(5.0, stab_seconds))
                            if dr.status == 'discrete' and dr.info and dr.info.get('finite_volume'):
                                out['ok'] = True
                                out['method'] = 'covering + H³ Dirichlet finite-volume stabilizer'
                                return out
                    except Exception:
                        pass
        else:
            pl_c = arch_split[0].F_inf if arch_split[0].F_inf is not None else F.places_inf[0]
            for rnd in range(2):
                if rnd > 0:
                    harvest_covering(prob, res['beam'], seconds=min(4.0, stab_seconds / 2), max_iterations=16)
                stab_mats = [prob.FR.to_F_mat(e['M']) for e in prob.stabilizer_elements(150)]
                if len(stab_mats) >= 2:
                    c_res = cusp_certificate(F, stab_mats, S_F=[], place=pl_c, max_elements=40000, seconds=min(8.0, cusp_seconds))
                    if c_res.get('found'):
                        out['ok'] = True
                        out['method'] = f'covering + stabilizer cusp at {c_res["cusp"]}'
                        out['cusp'] = c_res
                        return out
            S_F = places
            pool_w = [e['word'] for e in prob.stab] + [e['word'] for e in sorted(prob.low_pool, key=lambda x: x['h'])[:1500]]
            if pool_w:
                c_res = cusp_certificate_pool(F, G, pool_w, S_F=S_F, max_elements=len(pool_w), seconds=cusp_seconds)
                if c_res.get('found'):
                    out['ok'] = True
                    out['method'] = f'covering + cusp at {c_res["cusp"]}'
                    out['cusp'] = c_res
                    return out

    if vaserstein_applies(F, K, A, S_k) and prob.low_pool:
        S_F = places if places else [RationalPrime(F, p) if F.is_Q else F_prime_above(F, K, pr) for pr in S_k]
        pool_w = [e['word'] for e in sorted(prob.low_pool, key=lambda x: x['h'])[:1500]]
        c_res = cusp_certificate_pool(F, G, pool_w, S_F=S_F, max_elements=len(pool_w), seconds=cusp_seconds)
        if c_res.get('found'):
            out['ok'] = True
            out['method'] = f'FlashBeam cusp at {c_res["cusp"]}'
            out['cusp'] = c_res
            return out

    return out
