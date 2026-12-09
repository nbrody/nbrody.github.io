# ── 6. Step 2 at a real place: Dirichlet domains in H², certified by Poincaré's theorem ────────
#
# Points of H² are positive-definite symmetric matrices X up to positive scale (z = x + iy ↔
# (1/y)[[x² + y², x], [x, 1]]); g ∈ GL₂(ℝ) acts by X ↦ g X gᵀ, holomorphically or not according to
# the sign of det g. cosh d(X, Y) = B(X, Y)/√(det X det Y) with B the polarization of det, so the
# Dirichlet half-plane {d(X, p) ≤ d(X, g p)} is the LINEAR condition B(X, gpgᵀ)/|det g| ≥ B(X, p):
# the Dirichlet domain is a convex polygon of the Klein disk cut out by lines with coefficients in F.
# Every vertex, incidence and side pairing is computed exactly in F (signs at the real embedding are
# certified with arb). Angle sums are certified by interval arithmetic plus an exact argument:
# a cycle transformation h of exact order m rotates by a multiple of 2π/m, so an enclosure of the
# angle sum of width < 2π/m pins it down.
#
# Poincaré's polygon theorem then says: the side pairings generate a discrete group with this
# fundamental domain, presented by the cycle relations. Reducing each input generator into the
# domain proves it lies in that group, so Γ itself is discrete, with the presentation.

from .arithmetic import Undecidable, element_order, free_reduce, inverse_word, word_text
from .cgt import GroupPresentation, substitute_all

from fractions import Fraction
import math
import flint



class Stop(Exception):
    pass


class H2:
    def __init__(self, F, place, basepoint=(Fraction(1), Fraction(1, 7), Fraction(15, 13))):
        self.F, self.pl = F, place
        self.p = tuple(self._c(x) for x in basepoint)       # (X11, X12, X22)

    def _c(self, x):
        F = self.F
        return Fraction(x) if F.is_Q else F.elt(str(Fraction(x)))

    # exact signs at the real place
    def sign(self, x):
        F = self.F
        if F.is_Q:
            return (x > 0) - (x < 0)
        return F.sign(x, self.pl)

    def zero(self, x):
        return x == 0 if self.F.is_Q else self.F.is_zero(x)

    # the action on symmetric matrices
    def act_sym(self, g, X):
        a, b, c, d = self.F.entries(g)
        x11, x12, x22 = X
        # g X gᵀ
        m11 = a * x11 + b * x12
        m12 = a * x12 + b * x22
        m21 = c * x11 + d * x12
        m22 = c * x12 + d * x22
        return (m11 * a + m12 * b, m11 * c + m12 * d, m21 * c + m22 * d)

    def absdet(self, g):
        d = self.F.det(g)
        return d if self.sign(d) > 0 else -d

    def line_of(self, g):
        """(α, β, γ): the half-plane α + βu + γv ≥ 0 containing p, in the Klein chart."""
        q = self.act_sym(g, self.p)
        D = self.absdet(g)
        N = (q[0] / D - self.p[0], q[1] / D - self.p[1], q[2] / D - self.p[2])
        return (N[0] + N[2], N[2] - N[0], -2 * N[1]), N

    @staticmethod
    def B(X, Y):
        return (X[0] * Y[2] + X[2] * Y[0] - 2 * X[1] * Y[1]) / 2

    def chart(self, X):
        t = X[0] + X[2]
        return ((X[0] - X[2]) / t, 2 * X[1] / t)

    def unchart(self, P):
        u, v = P
        return ((1 + u) / 2, v / 2, (1 - u) / 2)

    def act_pt(self, g, P):
        return self.chart(self.act_sym(g, self.unchart(P)))

    def disk(self, P):
        """+1 inside, 0 on the circle, −1 outside."""
        return self.sign(1 - P[0] * P[0] - P[1] * P[1])


def _ev(L, P):
    return L[0] + L[1] * P[0] + L[2] * P[1]


class Domain:
    """The polygon Π = ∩ half-planes (clipped to a box) and its sides inside the disk."""

    def __init__(self, H, elements):
        self.H = H
        two = H._c(2)
        z = H._c(0)
        # box [-2, 2]², CCW; edge i joins V[i] → V[i+1], label None for the box
        self.V = [(-two, -two), (two, -two), (two, two), (-two, two)]
        self.lab = [None] * 4
        self.lines = {}
        for key, (g, w) in elements.items():
            L, N = H.line_of(g)
            self.lines[key] = (L, N, g, w)
            self.clip(key, L)

    def clip(self, key, L):
        """Sutherland–Hodgman on a convex polygon; labels are on outgoing edges."""
        H = self.H
        V, lab = self.V, self.lab
        n = len(V)
        s = [H.sign(_ev(L, P)) for P in V]
        if all(x >= 0 for x in s):
            return
        out = []
        for i in range(n):
            j = (i + 1) % n
            P, Q = V[i], V[j]
            sp, sq = s[i], s[j]
            if sp >= 0:
                out.append((P, key if (sp == 0 and sq < 0) else lab[i]))
            if (sp > 0 and sq < 0) or (sp < 0 and sq > 0):
                fi, fj = _ev(L, P), _ev(L, Q)
                t = fi / (fi - fj)
                X = (P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1]))
                out.append((X, key if sp > 0 else lab[i]))
        res = []
        for P, l in out:
            if res and res[-1][0] == P:
                res[-1] = (P, l)
            else:
                res.append((P, l))
        while len(res) > 1 and res[0][0] == res[-1][0]:
            res[0] = (res[0][0], res[0][1])
            res.pop()
        self.V = [P for P, _ in res]
        self.lab = [l for _, l in res]

    # sides inside the disk
    def sides(self):
        """CCW list of sides: dict(key, a, b) with a, b = ('v', P) finite vertex, ('c', P) ideal,
        or ('f', P0, P1) a free end on the segment P0→P1 (P0 inside the disk or on the side)."""
        H = self.H
        V, lab = self.V, self.lab
        n = len(V)
        dk = [H.disk(P) for P in V]
        out = []
        for i in range(n):
            key = lab[i]
            if key is None:
                continue
            P, Q = V[i], V[(i + 1) % n]
            a, b = dk[i], dk[(i + 1) % n]
            d = (Q[0] - P[0], Q[1] - P[1])
            if a >= 0 and b >= 0:
                if a == 0 and b == 0 and P == Q:
                    continue
                out.append(dict(key=key, a=('v' if a > 0 else 'c', P), b=('v' if b > 0 else 'c', Q), seg=(P, Q)))
            elif a > 0 and b < 0:
                out.append(dict(key=key, a=('v', P), b=('f', P, Q), seg=(P, Q)))
            elif a < 0 and b > 0:
                out.append(dict(key=key, a=('f', Q, P), b=('v', Q), seg=(P, Q)))
            elif a == 0 and b < 0:
                # enters the disk from P iff q'(0) = 2 P·d < 0
                if H.sign(P[0] * d[0] + P[1] * d[1]) < 0:
                    out.append(dict(key=key, a=('c', P), b=('f', P, Q), seg=(P, Q)))
            elif a < 0 and b == 0:
                if H.sign(Q[0] * d[0] + Q[1] * d[1]) > 0:
                    out.append(dict(key=key, a=('f', Q, P), b=('c', Q), seg=(P, Q)))
            else:
                # both outside: the chord meets the open disk iff the quadratic |P + t d|² − 1 has a
                # negative minimum at some t ∈ (0, 1)
                A = d[0] * d[0] + d[1] * d[1]
                Bq = 2 * (P[0] * d[0] + P[1] * d[1])
                C = P[0] * P[0] + P[1] * P[1] - 1
                if H.sign(Bq) < 0 and H.sign(2 * A + Bq) > 0 and H.sign(Bq * Bq - 4 * A * C) > 0:
                    out.append(dict(key=key, a=('f', None, None), b=('f', None, None), seg=(P, Q), chord=True))
        # ideal vertices: a 'c' end shared with the neighbouring side is a cusp; otherwise free
        m = len(out)
        for i in range(m):
            s, t = out[i], out[(i + 1) % m]
            if s['b'][0] == 'c' and not (t['a'][0] == 'c' and t['a'][1] == s['b'][1]):
                s['b'] = ('f', s['b'][1], s['b'][1], 'ideal-free')
            if t['a'][0] == 'c' and not (s['b'][0] == 'c' and s['b'][1] == t['a'][1]):
                t['a'] = ('f', t['a'][1], t['a'][1], 'ideal-free')
        return out

    def contains(self, P, keys=None):
        """P in the closed polygon (checked against every stored line)."""
        H = self.H
        for k, (L, N, g, w) in self.lines.items():
            if keys is not None and k not in keys:
                continue
            if H.sign(_ev(L, P)) < 0:
                return False
        return True


def _interior_point(H, side):
    """A point of the side strictly inside the disk."""
    P, Q = side['seg']
    a, b = side['a'], side['b']
    if a[0] == 'v' and b[0] == 'v':
        return ((P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2)
    # bisect from the inner end towards the other
    if a[0] == 'v':
        inner, outer = P, Q
    elif b[0] == 'v':
        inner, outer = Q, P
    else:
        # ideal or chord: the midpoint of the chord: minimize |P + t d|²
        d = (Q[0] - P[0], Q[1] - P[1])
        A = d[0] * d[0] + d[1] * d[1]
        t = -(P[0] * d[0] + P[1] * d[1]) / A
        M = (P[0] + t * d[0], P[1] + t * d[1])
        if H.disk(M) > 0:
            return M
        raise Undecidable('no interior point on a side')
    t = H._c(Fraction(1, 2))
    for _ in range(200):
        M = (inner[0] + t * (outer[0] - inner[0]), inner[1] + t * (outer[1] - inner[1]))
        if H.disk(M) > 0:
            return M
        t = t / 2
    raise Undecidable('no interior point on a side')


def _same_end(x, y):
    if x[0] != y[0]:
        return False
    if x[0] in ('v', 'c'):
        return x[1] == y[1]
    return True


class H2Result:
    def __init__(self, status, reason, presentation=None, info=None):
        self.status, self.reason, self.presentation, self.info = status, reason, presentation, info or {}


def _enumerate(F, gens, depth, cap):
    """Words up to `depth` (BFS on reduced words), deduplicated projectively."""
    letters = []
    for i, g in enumerate(gens):
        letters.append((g, i + 1))
        letters.append((F.adj(g), -(i + 1)))
    I = F.identity
    elems = {}
    frontier = [(I, ())]
    seen = {F.pkey(I)}
    for _ in range(depth):
        nxt = []
        for m, w in frontier:
            for g, s in letters:
                if w and w[-1] == -s:
                    continue
                y = F.mmul(m, g)
                k = F.pkey(y)
                if k in seen:
                    continue
                seen.add(k)
                ww = w + (s,)
                elems[k] = (y, ww)
                nxt.append((y, ww))
                if len(elems) >= cap:
                    return elems
        frontier = nxt
    return elems


def _nondiscrete_witness(H, F, elems):
    """An orientation-preserving elliptic of infinite order (τ ∈ (0, 4), not a root of unity)."""
    four = H._c(4)
    for k, (g, w) in elems.items():
        if H.sign(F.det(g)) <= 0:
            continue
        t = F.tau(g)
        if H.sign(t) > 0 and H.sign(four - t) > 0 and element_order(F, g) is None:
            return w
    return None


def _angle(H, Na, Nb, prec):
    F = H.F

    def ar(x):
        return F.arb_of(x, H.pl, prec) if not F.is_Q else flint.arb(flint.fmpq(Fraction(x).numerator, Fraction(x).denominator))
    old = flint.ctx.prec
    flint.ctx.prec = prec
    try:
        c = ar(H.B(Na, Nb)) / (ar(H.B(Na, Na)) * ar(H.B(Nb, Nb))).sqrt()
        return c.acos()
    finally:
        flint.ctx.prec = old


def dirichlet(F, place, gens, depth=6, cap=6000, rounds=6, seconds=30):
    """Try to certify Γ discrete at a real place by a Dirichlet domain. Returns H2Result with status
    'discrete' (presentation, area info), 'nondiscrete' (witness), or 'unknown'."""
    from time import monotonic
    t0 = monotonic()
    names = [f'g{i + 1}' for i in range(len(gens))]
    bases = [(Fraction(1), Fraction(1, 7), Fraction(15, 13)), (Fraction(2), Fraction(3, 11), Fraction(7, 9)),
             (Fraction(1), Fraction(-2, 9), Fraction(17, 5))]
    last = 'no domain'
    for bp in bases:
        H = H2(F, place, bp)
        elems = _enumerate(F, gens, depth, cap)
        wit = _nondiscrete_witness(H, F, elems)
        if wit is not None:
            return H2Result('nondiscrete', f'{word_text(wit)} is elliptic of infinite order at this place (an irrational rotation), so Γ is not discrete there.', info={'witness': wit})
        # generic basepoint: no element fixes p, and the images g·p are distinct
        imgs = {}
        bad = False
        for k, (g, w) in elems.items():
            q = H.act_sym(g, H.p)
            D = H.absdet(g)
            key = tuple(str(x / D) for x in q)
            if key in imgs or (all(H.zero(q[i] / D - H.p[i]) for i in range(3))):
                bad = True
                break
            imgs[key] = k
        if bad:
            last = 'basepoint fixed by an element'
            continue
        # sort by displacement and keep the nearest ones: they are the candidates for sides
        W = dict(elems)
        for rnd in range(rounds):
            if monotonic() - t0 > seconds:
                return H2Result('unknown', 'time limit while building the Dirichlet domain')
            D = Domain(H, W)
            res = _certify(H, F, D, gens, names)
            if res.status == 'discrete':
                return res
            last = res.reason
            # refine: add products of side elements
            sk = sorted(set(s['key'] for s in D.sides()))
            side_elems = [D.lines[k] for k in sk]
            added = 0
            for (L1, N1, g1, w1) in side_elems:
                for (L2, N2, g2, w2) in side_elems:
                    y = F.mmul(g1, g2)
                    if F.is_scalar(y):
                        continue
                    k = F.pkey(y)
                    if k not in W:
                        W[k] = (y, free_reduce(w1 + w2))
                        added += 1
            for extra in res.info.get('add', []):
                k = F.pkey(extra[0])
                if k not in W and not F.is_scalar(extra[0]):
                    W[k] = extra
                    added += 1
            if not added:
                break
            wit = _nondiscrete_witness(H, F, W)
            if wit is not None:
                return H2Result('nondiscrete', f'{word_text(wit)} is elliptic of infinite order at this place, so Γ is not discrete there.', info={'witness': wit})
        return H2Result('unknown', f'Poincaré’s conditions not verified ({last}).')
    return H2Result('unknown', f'Poincaré’s conditions not verified ({last}).')


def _certify(H, F, D, gens, names):
    sides = D.sides()
    if not sides:
        return H2Result('unknown', 'empty domain')
    keys = [s['key'] for s in sides]
    if len(set(keys)) != len(keys):
        return H2Result('unknown', 'a line contributes two sides')
    by_key = {s['key']: i for i, s in enumerate(sides)}
    side_keys = set(keys)
    # pairings
    pair = {}
    for i, s in enumerate(sides):
        L, N, g, w = D.lines[s['key']]
        gi = F.adj(g)
        ki = F.pkey(gi)
        if ki not in by_key:
            return H2Result('unknown', f'side of {word_text(w)} unpaired')
        j = by_key[ki]
        t = sides[j]
        # T = g⁻¹ maps s onto t
        ends = []
        for e in (s['a'], s['b']):
            if e[0] in ('v', 'c'):
                ends.append((e[0], H.act_pt(gi, e[1])))
            else:
                ends.append(('f',))
        tgt = [t['a'], t['b']]
        ok = (_same_end(ends[0], tgt[0]) and _same_end(ends[1], tgt[1])) or (_same_end(ends[0], tgt[1]) and _same_end(ends[1], tgt[0]))
        if not ok:
            return H2Result('unknown', f'pairing of {word_text(w)} does not match its partner')
        # direction check through an interior point
        try:
            M = _interior_point(H, s)
        except Undecidable:
            return H2Result('unknown', 'degenerate side')
        M2 = H.act_pt(gi, M)
        if not D.contains(M2, side_keys):
            return H2Result('unknown', f'pairing of {word_text(w)} maps its side off its partner')
        inv = F.pkey(g) == ki
        refl = inv and H.sign(F.det(g)) < 0
        pair[i] = dict(j=j, T=gi, Tw=inverse_word(w), involution=inv, reflection=refl)
        if inv and not refl:
            # an elliptic involution reverses its side: its ends must swap
            if not ((_same_end(ends[0], s['b']) and _same_end(ends[1], s['a']))):
                return H2Result('unknown', 'involution does not reverse its side')
        if refl:
            if not (_same_end(ends[0], s['a']) and _same_end(ends[1], s['b'])):
                return H2Result('unknown', 'reflection does not fix its side')
    # corners: vertex P between side i (ending at P) and side i+1 (starting at P)
    m = len(sides)
    corners = {}
    for i in range(m):
        s, t = sides[i], sides[(i + 1) % m]
        if s['b'][0] in ('v', 'c') and t['a'][0] == s['b'][0] and t['a'][1] == s['b'][1]:
            corners[(i, 'end')] = ((i + 1) % m, s['b'][0], s['b'][1])
    # lookup: (vertex, side) → the other side at that vertex
    at = {}
    for (i, _), (j, kind, P) in corners.items():
        at[(i, _key(P))] = (j, kind, P)
        at[(j, _key(P))] = (i, kind, P)
    # cycles
    visited = set()
    relators = []
    cusps = 0
    cycles = []
    sym_of = {}
    gens_syms = []
    for i in range(m):
        j = pair[i]['j']
        if i in sym_of:
            continue
        idx = len(gens_syms) + 1
        gens_syms.append(i)
        sym_of[i] = idx
        if j != i:
            sym_of[j] = -idx
        if pair[i]['involution']:
            relators.append((idx, idx))
    for (i, P0k), (j0, kind, P0) in at.items():
        state0 = (i, P0k)
        if state0 in visited:
            continue
        # cycle: at vertex P with side i: apply T_i, land on side pair[i].j at T_i(P), switch side
        seq, angle_terms, seq_states = [], [], []
        st = state0
        P = P0
        h = F.identity
        hw = ()
        steps = 0
        while True:
            if st in visited:
                break
            visited.add(st)
            seq_states.append(st)
            si, Pk = st
            other, kd, Pv = at[st]
            angle_terms.append((si, other, kd))
            T = pair[si]['T']
            h = F.mmul(T, h)
            hw = (sym_of[si],) + hw
            P2 = H.act_pt(T, Pv)
            sj = pair[si]['j']
            nxt = at.get((sj, _key(P2)))
            if nxt is None:
                return H2Result('unknown', 'a vertex is not mapped to a vertex')
            st = (nxt[0], _key(P2))
            steps += 1
            if steps > 4 * m + 4:
                return H2Result('unknown', 'cycle does not close')
        if st != state0:
            return H2Result('unknown', 'cycle does not close at its start')
        # the reverse traversal is the inverse cycle: mark it too
        for (si, other, kd), stt in zip(angle_terms, seq_states):
            visited.add((other, stt[1]))
        if kind == 'c':
            if H.sign(F.det(h)) < 0:
                return H2Result('unknown', 'orientation-reversing cusp cycle')
            t = F.tau(h)
            if F.is_scalar(h) or not H.zero(t - H._c(4)):
                return H2Result('unknown', 'cusp cycle transformation is not parabolic', info={'add': [(h, ())]})
            cusps += 1
            cycles.append(('cusp', hw, None))
            continue
        if H.sign(F.det(h)) < 0:
            return H2Result('unknown', 'orientation-reversing vertex cycle')
        order = element_order(F, h)
        if order is None:
            return H2Result('unknown', 'vertex cycle of infinite order', info={'add': [(h, ())]})
        # the angle sum, certified: it is a multiple of 2π/order; find which
        mult = None
        prec = 64
        for _ in range(8):
            old = flint.ctx.prec
            flint.ctx.prec = prec
            try:
                total = flint.arb(0)
                for (a, b, kd) in angle_terms:
                    total += _angle(H, D.lines[sides[a]['key']][1], D.lines[sides[b]['key']][1], prec)
                q = total * order / (2 * flint.arb.pi())
                cand = round(float(q.mid()))
                if (q - cand).abs_upper() < 0.5:
                    mult = cand
                    break
            finally:
                flint.ctx.prec = old
            prec *= 2
        if mult is None:
            return H2Result('unknown', 'angle sum could not be certified')
        if mult < 1 or order % mult:
            return H2Result('unknown', f'angle sum {float(total.mid()):.6f} is not 2π/n for the cycle', info={'add': [(h, ())]})
        n = order // mult
        if n > 1:
            relators.append(hw * n)
        elif hw:
            relators.append(hw)
        cycles.append(('vertex', hw, n))
    free_ends = sum(1 for s in sides for e in (s['a'], s['b']) if e[0] == 'f')
    # membership: reduce each generator into D through the side pairings
    gsym_words = []
    for g in gens:
        r = _reduce(H, F, D, sides, pair, sym_of, g)
        if r is None:
            return H2Result('unknown', 'membership: an input generator does not reduce to 1 (the side pairings may generate a proper subgroup)')
        gsym_words.append(r)
    # the presentation on the side-pairing symbols, then on the input generators
    k = len(gens_syms)
    sym_words = [pair[i]['Tw'] for i in gens_syms]     # symbol → word in the input generators
    Psym = GroupPresentation([f'x{j + 1}' for j in range(k)], relators)
    # Tietze: ⟨g | R(w(g)), gᵢ⁻¹ uᵢ(w(g))⟩
    rels_g = [substitute_all(r, sym_words) for r in relators]
    for i, u in enumerate(gsym_words):
        rels_g.append(free_reduce((-(i + 1),) + substitute_all(u, sym_words)))
    P = GroupPresentation(names, rels_g).simplified(keep_input=True)
    finite_area = free_ends == 0
    nvert = sum(1 for c in cycles)
    info = dict(sides=len(sides), cusps=cusps, finite_area=finite_area, free_ends=free_ends,
                side_presentation=Psym, cycles=cycles, H1=P.abelianization())
    if finite_area:
        tot = 0.0
        for (i, _), (j, kind, Pc) in corners.items():
            if kind == 'v':
                tot += float(_angle(H, D.lines[sides[i]['key']][1], D.lines[sides[j]['key']][1], 64).mid())
        info['area'] = (len(corners) - 2) * math.pi - tot
    what = ('finite area' + (f', {cusps} cusp{"s" if cusps != 1 else ""}' if cusps else ', cocompact')) if finite_area else 'infinite area'
    return H2Result('discrete', f'Poincaré’s theorem holds for a Dirichlet domain with {len(sides)} sides ({what}); every input generator lies in the group generated by its side pairings.',
                    presentation=P, info=info)


def _key(P):
    return (str(P[0]), str(P[1]))


def _reduce(H, F, D, sides, pair, sym_of, g, max_steps=4000):
    """Write g as a word in the side-pairing symbols, or None."""
    y = g
    word = []
    p = H.p
    lines = [(i, D.lines[s['key']][0], D.lines[s['key']][2]) for i, s in enumerate(sides)]
    for _ in range(max_steps):
        q = H.act_sym(y, p)
        P = H.chart(q)
        viol = None
        for i, L, h in lines:
            if H.sign(_ev(L, P)) < 0:
                viol = i
                break
        if viol is None:
            if F.is_scalar(y):
                # g = T_{s1}⁻¹ ⋯: word holds the symbols applied, last first
                out = []
                for s in word:
                    out.append(-s)
                return tuple(out)
            return None
        # y·p is closer to h·p than to p: replace y by T·y = h⁻¹ y
        T = pair[viol]['T']
        y = F.mmul(T, y)
        word.append(sym_of[viol])
    return None


# ───────────────────────── 2-generator Fuchsian exact test over ℚ ─────────────────────────

def fuchsian_pair_test(gens):
    """Exact real-place tests for Γ = ⟨g₁, g₂⟩ ⊂ PGL₂(ℚ) via Γ⁺ = ⟨A, B⟩:
    Hecke's parabolic+involution criterion, Fricke (tr[A, B] ≤ -2), Sanov two-parabolic
    (|ab| ≥ 4), and non-discrete elliptic/commutator witnesses."""
    from math import isqrt
    if len(gens) != 2:
        return None
    g = [tuple(int(x) for x in m) for m in gens]
    mul = lambda A, B: (A[0]*B[0] + A[1]*B[2], A[0]*B[1] + A[1]*B[3], A[2]*B[0] + A[3]*B[2], A[2]*B[1] + A[3]*B[3])
    adj = lambda A: (A[3], -A[1], -A[2], A[0])
    det = lambda A: A[0]*A[3] - A[1]*A[2]
    tr = lambda A: A[0] + A[3]
    if any(det(m) == 0 for m in g):
        return None

    def elliptic_inf(X):
        d = det(X)
        if d <= 0:
            return False
        t2 = tr(X) * tr(X)
        if t2 >= 4 * d or t2 == 0:
            return False
        return t2 not in (d, 2 * d, 3 * d)

    for i, X in enumerate(g):
        if elliptic_inf(X):
            return {'status': 'nondiscrete', 'reason': f'g{i + 1} is elliptic of infinite order (tr²/det = {tr(X)**2}/{det(X)})'}

    g1, g2 = g
    d1, d2 = det(g1), det(g2)
    if d1 > 0 and d2 > 0:
        P = (g1, g2)
    else:
        if d1 < 0 and d2 > 0:
            g1, g2 = g2, g1
        if det(g1) > 0 and det(g2) < 0:
            P = (g1, mul(mul(g2, g1), adj(g2))) if tr(g2) == 0 else None
        elif tr(g1) == 0:
            P = (mul(g2, g1), mul(g1, g2))
        elif tr(g2) == 0:
            P = (mul(g1, g2), mul(g2, g1))
        else:
            P = None
    if P is None:
        return None
    A, B = P
    for X in (A, B, mul(A, B), mul(A, adj(B))):
        if elliptic_inf(X):
            return {'status': 'nondiscrete', 'reason': f'Γ⁺ contains an elliptic of infinite order (tr²/det = {tr(X)**2}/{det(X)})'}
    parab = lambda X: tr(X) * tr(X) == 4 * det(X) and det(X) > 0
    invol = lambda X: tr(X) == 0 and det(X) > 0
    for Pp, E in ((A, B), (B, A)):
        if not parab(Pp) or not invol(E):
            continue
        lam2 = Fraction(tr(mul(Pp, E)) ** 2, det(Pp) * det(E))
        if lam2 >= 4:
            return {'status': 'discrete', 'free_plus': False,
                    'reason': f'Γ⁺ is generated by a parabolic and an involution with λ² = {lam2} ≥ 4 (Hecke): discrete'}
        if lam2 in (1, 2, 3):
            return {'status': 'discrete', 'free_plus': False,
                    'reason': f'Γ⁺ is generated by a parabolic and an involution with λ = 2cos(π/q), λ² = {lam2}: discrete'}
        if lam2 != 0:
            return {'status': 'nondiscrete',
                    'reason': f'Γ⁺ is generated by a parabolic and an involution with λ² = {lam2} < 4, not 2cos²(π/q)·4: not discrete (Hecke)'}
    kappa = Fraction(tr(mul(mul(A, B), mul(adj(A), adj(B)))), det(A) * det(B))
    if kappa == 2:
        return None
    if kappa <= -2:
        return {'status': 'discrete', 'free_plus': (d1 > 0 and d2 > 0),
                'reason': f'Γ⁺ = ⟨A, B⟩ with tr[A, B] = {kappa} ≤ −2: discrete and free (Fricke)'}
    if tr(A) ** 2 == 4 * det(A) and tr(B) ** 2 == 4 * det(B):
        D = det(A) * det(B)
        r_sq = isqrt(D) if D > 0 else -1
        if r_sq * r_sq == D:
            s = (1 if tr(A) > 0 else -1) * (1 if tr(B) > 0 else -1)
            t = Fraction(s * tr(mul(A, B)), r_sq)
            ab = t - 2
            if abs(ab) >= 4:
                return {'status': 'discrete', 'free_plus': (d1 > 0 and d2 > 0),
                        'reason': f'Γ⁺ is generated by two parabolics with |ab| = {abs(ab)} ≥ 4: discrete and free'}
    if -2 < kappa < 2 and kappa not in (-1, 0, 1):
        return {'status': 'nondiscrete',
                'reason': f"the commutator of Γ⁺'s generators has trace {kappa}, strictly between −2 and 2 and not 0 or ±1: an elliptic of infinite order"}
    return None
