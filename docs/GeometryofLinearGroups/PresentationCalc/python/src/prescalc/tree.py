# ── 5. Step 2 at a prime: discreteness of Γ in PGL₂(F_𝔓) on the Bruhat–Tits tree ───────────
#
# A port of trees/js/discreteness.js (itself SO3DecisionAlgorithm's local stage). Every test is
# exact and uses only 𝔓-adic valuations of entries of global matrices:
#   · a vertex is the class of a lattice M·O² (M ∈ GL₂(F) any basis); d([M], [N]) = v(det X) − 2·min v(X)
#     for X = M⁻¹N, and g·[M] = [gM]. Neighbours of [M] are [M·(π r; 0 1)] (r over residue lifts) and
#     [M·(1 0; 0 π)].
#   · translation length ℓ(g) = max(0, −v(τ(g))), τ = tr²/det.
#  1. bounded (Serre: all gᵢ, gᵢgⱼ elliptic) ⇒ discrete iff finite (decided by enumeration);
#  2. an elliptic of infinite order lies in a compact open subgroup ⇒ not discrete;
#  3. two generators: Bass–Serre free products of cyclic groups, and Conder's Nielsen test;
#  4. Markowitz's Nielsen reduction with the N1–N3 certificate (free and discrete);
#  5. torsion: the normal closure of the rest of a reduced basis, then a torsion-free congruence kernel.
# Resource limits give 'unknown', never a verdict.

from .arithmetic import element_order, free_reduce, gp, inverse_word, max_element_order, word_text

from time import monotonic
from fractions import Fraction
from cypari import pari



class LimitReached(Exception):
    pass


class Budget:
    def __init__(self, seconds=6, products=400000):
        self.deadline = monotonic() + seconds
        self.limit = products
        self.products = 0

    def check(self):
        if monotonic() > self.deadline:
            raise LimitReached('time limit')
        if self.products >= self.limit:
            raise LimitReached('product limit')


class LocalPlace:
    """A prime 𝔓 of F, with a uniformizer and residue lifts (for walking the tree)."""

    def __init__(self, F, P, max_residue=400):
        self.F, self.P = F, P
        self.p, self.q = P.p, P.q
        self.val = P.val
        if F.is_Q:
            self.pi = Fraction(self.p)
            self.reps = [Fraction(r) for r in range(self.p)] if self.p <= max_residue else None
        else:
            # a uniformizer: p when e = 1, else PARI's second generator (valuation 1)
            pr = P.pr
            if P.e == 1:
                self.pi = F.elt(str(self.p))
            else:
                self.pi = gp('Mod')(gp('lift')(gp('nfbasistoalg')(F.nf, pr[1])), F.Q)
            if P.val(self.pi) != 1:
                raise ValueError('no uniformizer')
            self.reps = None
            if self.q <= max_residue:
                modpr = gp('nfmodprinit')(F.nf, pr)
                one = gp('nfmodpr')(F.nf, F.one, modpr)
                import itertools
                gen = gp('ffgen')(one) if P.f > 1 else None
                reps = []
                for digits in itertools.product(range(self.p), repeat=P.f):
                    e = 0 * one
                    for i, dg in enumerate(digits):
                        e = e + dg * (gen ** i if gen is not None else one)
                    lift = gp('nfmodprlift')(F.nf, e, modpr)
                    reps.append(gp('Mod')(gp('lift')(gp('nfbasistoalg')(F.nf, lift)), F.Q))
                self.reps = reps
        F_ = F
        self.o = F_.identity

    # geometry
    def mvals(self, X):
        es = self.F.entries(X)
        return min(self.val(e) for e in es), self.val(self.F.det(X))

    def disp(self, X):
        """d(o, X·o)."""
        m, d = self.mvals(X)
        return d - 2 * m

    def dist(self, M, N):
        return self.disp(self.F.mmul(self.F.adj(M), N))

    def same(self, M, N):
        return self.dist(M, N) == 0

    def ell(self, X):
        """Translation length max(0, −v(τ))."""
        F = self.F
        t = F.tau(X)
        if F.is_zero(t):
            return 0
        v = self.val(t)
        return max(0, -v)

    def neighbors(self, M):
        if self.reps is None:
            raise LimitReached('residue field too large to walk the tree')
        F = self.F
        out = [F.mmul(M, F.from_entries([self.pi, r, F.zero, F.one])) for r in self.reps]
        out.append(F.mmul(M, F.from_entries([F.one, F.zero, F.zero, self.pi])))
        return out

    def step(self, a, b):
        d = self.dist(a, b)
        for i, u in enumerate(self.neighbors(a)):
            if self.dist(u, b) == d - 1:
                return u, i
        raise RuntimeError('no step towards target')

    def toward(self, a, b, t):
        v = a
        for _ in range(t):
            v, _ = self.step(v, b)
        return v


# ───────────────────────── Markowitz and the N-certificate ─────────────────────────

class TreeGeometry:
    def __init__(self, place, budget):
        self.pl, self.budget = place, budget
        self.cache = {}

    def image(self, x):
        k = self.pl.F.pkey(x)
        r = self.cache.get(k)
        if r is None:
            self.budget.check()
            r = (self.pl.disp(x), self.pl.ell(x))
            if len(self.cache) > 50000:
                self.cache.clear()
            self.cache[k] = r
        return r

    def length(self, x):
        return self.image(x)[0]

    def half_path(self, x):
        """Indices of the first ⌊|x|/2⌋ steps of [o, x·o] (neighbour order from the walked reps)."""
        pl = self.pl
        L = self.length(x)
        t = L // 2
        v, out = pl.o, []
        target = x
        for _ in range(t):
            self.budget.check()
            v, i = pl.step(v, target)
            out.append(i)
        return tuple(out)

    def order_key(self, x):
        F = self.pl.F
        try:
            hp = sorted([self.half_path(x), self.half_path(F.adj(x))])
        except LimitReached:
            raise
        return (self.length(x), hp[0], hp[1])


def nielsen_certificate(F, basis, geo):
    """N1–N3 for the basis (list of (matrix, word)), or None. N-reduced ⇒ free on it and discrete."""
    dirs = []
    for i, (x, w) in enumerate(basis):
        dirs.append((x, 2 * i + 1))
        dirs.append((F.adj(x), 2 * i))
    keys = [F.pkey(d[0]) for d in dirs]
    if len(set(keys)) != len(keys):
        return None
    if any(F.is_scalar(d[0]) for d in dirs):
        return None
    lens = [geo.length(d[0]) for d in dirs]
    inc = [0] * len(dirs)
    out = [0] * len(dirs)
    for i in range(len(dirs)):
        for j in range(len(dirs)):
            if dirs[i][1] == j:
                continue
            geo.budget.check()
            geo.budget.products += 1
            L = geo.length(F.mmul(dirs[i][0], dirs[j][0]))
            if L < max(lens[i], lens[j]):
                return None                                  # N2
            c2 = lens[i] + lens[j] - L
            out[i] = max(out[i], c2)
            inc[j] = max(inc[j], c2)
    slack = [2 * lens[i] - inc[i] - out[i] for i in range(len(dirs))]
    if any(s <= 0 for s in slack):
        return None                                          # N3
    return {'lengths': lens[0::2], 'slack': slack[0::2]}


def markowitz(place, gens, words, budget, max_moves=3000, max_generators=600):
    """Nielsen-reduce; returns dict(outcome = free | elliptic | unresolved | limit, …).
    `dropped` collects words of the original generators that were found trivial (relators)."""
    F = place.F
    geo = TreeGeometry(place, budget)
    basis = [(x, tuple(w)) for x, w in zip(gens, words)]
    dropped = []
    moves = 0
    try:
        if len(basis) > max_generators:
            raise LimitReached('too many generators')
        while True:
            budget.check()
            if moves >= max_moves:
                raise LimitReached('Nielsen move limit')
            changed = False
            seen = {}
            for i, (x, w) in enumerate(basis):
                if F.is_scalar(x):
                    dropped.append(w)
                    basis.pop(i)
                    changed = True
                    break
                if geo.image(x)[1] == 0:
                    return dict(outcome='elliptic', x=x, w=w, basis=basis, dropped=dropped)
                k, ki = F.pkey(x), F.pkey(F.adj(x))
                if k in seen or ki in seen:
                    j = seen.get(k, seen.get(ki))
                    wj = basis[j][1]
                    dropped.append(free_reduce(w + inverse_word(wj)) if k in seen else free_reduce(w + wj))
                    basis.pop(i)
                    changed = True
                    break
                seen[k] = i
            if changed:
                moves += 1
                continue
            replaced = False
            for tie in (False, True):
                if tie:
                    cert = nielsen_certificate(F, basis, geo)
                    if cert:
                        return dict(outcome='free', basis=basis, certificate=cert, dropped=dropped)
                for i in range(len(basis)):
                    if replaced:
                        break
                    g, wg = basis[i]
                    lenG = geo.length(g)
                    keyG = geo.order_key(g) if tie else None
                    for j in range(len(basis)):
                        if i == j or replaced:
                            continue
                        h, wh = basis[j]
                        hi = F.adj(h)
                        cands = ((h, g, wh, wg), (g, hi, wg, inverse_word(wh)), (g, h, wg, wh), (hi, g, inverse_word(wh), wg))
                        for a, b, wa, wb in cands:
                            budget.check()
                            budget.products += 1
                            q = F.mmul(a, b)
                            lq = geo.length(q)
                            better = (lq == lenG and geo.order_key(q) < keyG) if tie else lq < lenG
                            if better:
                                basis[i] = (q, free_reduce(wa + wb))
                                moves += 1
                                replaced = True
                                break
                if replaced:
                    break
            if not replaced:
                return dict(outcome='unresolved', basis=basis, reason='no shortening move, yet the N-certificate failed', dropped=dropped)
    except LimitReached as e:
        return dict(outcome='limit', basis=basis, reason=str(e), dropped=dropped)


# ───────────────────────── Conder (two generators) ─────────────────────────

def conder(place, mats, budget):
    F = place.F
    x, y = mats
    wx, wy = (1,), (2,)
    for _ in range(4000):
        budget.check()
        lx, ly = place.ell(x), place.ell(y)
        if lx == 0 or ly == 0:
            w, e = (wx, x) if lx == 0 else (wy, y)
            return dict(outcome='elliptic', w=w, x=e, pair=[(x, wx), (y, wy)])
        if lx > ly:
            x, y, wx, wy, lx, ly = y, x, wy, wx, ly, lx
        budget.products += 2
        xy, xiy = F.mmul(x, y), F.mmul(F.adj(x), y)
        lxy, lixy = place.ell(xy), place.ell(xiy)
        if min(lxy, lixy) > ly - lx:
            return dict(outcome='free', words=[wx, wy], mats=[x, y], lengths=[lx, ly])
        if lxy <= lixy:
            y, wy = xy, free_reduce(wx + wy)
        else:
            y, wy = xiy, free_reduce(inverse_word(wx) + wy)
    return dict(outcome='limit')


# ───────────────────────── Bass–Serre for a pair with torsion ─────────────────────────

def bass_serre_pair(place, mats, budget, base=None):
    """A free product of two cyclic groups, certified by Bass–Serre (see trees/js/discreteness.js)."""
    F = place.F
    P0 = base or [(mats[0], (1,)), (mats[1], (2,))]
    pairs = [P0]
    for i, j in ((0, 1), (1, 0)):
        A, B = P0[i], P0[j]
        if place.ell(A[0]) != 0:
            continue
        n = element_order(F, A[0])
        if n is None or n > 12:
            continue
        ak = A
        for k in range(1, n):
            budget.products += 2
            for x, w in ((F.mmul(ak[0], B[0]), ak[1] + B[1]), (F.mmul(B[0], ak[0]), B[1] + ak[1])):
                pair = [A, (x, free_reduce(w))]
                pairs.append(pair if i == 0 else [pair[1], pair[0]])
            ak = (F.mmul(ak[0], A[0]), free_reduce(ak[1] + A[1]))
    for pair in pairs:
        r = _bass_serre_core(place, pair, budget)
        if r:
            return r
    return None


def _bass_serre_core(place, pair, budget):
    F = place.F
    o = place.o
    same = place.same

    class Gen:
        pass
    gens = []
    for i, (x, w) in enumerate(pair):
        g = Gen()
        g.i, g.w, g.x = i + 1, w, x
        g.ell = place.ell(x)
        g.act = (lambda m, x=x: F.mmul(x, m))
        xi = F.adj(x)
        g.actInv = (lambda m, xi=xi: F.mmul(xi, m))
        vdet = place.val(F.det(x)) - 2 * min(place.val(e) for e in F.entries(x))
        g.swap = g.ell == 0 and (vdet & 1) == 1
        gens.append(g)
    if all(g.ell > 0 for g in gens):
        return None
    for g in gens:
        if g.ell > 0:
            continue
        g.order = element_order(F, g.x)
        if g.order is None:
            return None
        if g.swap and g.order % 2:
            return None
        if g.swap and g.order > 2:
            return None
        w = g.act(o)
        d = place.dist(o, w)
        if g.swap:
            if d % 2 != 1:
                return None
            u = place.toward(o, w, (d - 1) // 2)
            u2 = g.act(u)
            if place.dist(u, u2) != 1:
                return None
            g.edge = [u, u2]
        else:
            if d % 2 != 0:
                return None
            x0 = place.toward(o, w, d // 2)
            if not same(g.act(x0), x0):
                return None
            g.x0 = x0

    def fixed(g, v):
        budget.products += 1
        return same(g.act(v), v)

    def descend(g, x, f):
        fx = f(x)
        for _ in range(400):
            budget.check()
            moved = False
            for u in place.neighbors(x):
                fu = f(u)
                if fu < fx and fixed(g, u):
                    x, fx, moved = u, fu, True
                    break
            if not moved:
                return x, fx
        return None

    def free_on(g_act, order, d):
        seen = [d]
        cur = d
        for _ in range(1, order):
            cur = g_act(cur)
            if any(same(cur, s) for s in seen):
                return None
            seen.append(cur)
        return seen

    def contains(lst, v):
        return any(same(v, s) for s in lst)

    A, B = gens
    factor = lambda g: 'ℤ' if g.ell > 0 else f'ℤ/{g.order}'

    def ok(why):
        rels = []
        for g in gens:
            if g.ell == 0:
                rels.append(tuple(g.w) * g.order)
        fp = f'{factor(A)} ∗ {factor(B)}'
        return dict(verdict='discrete', kind='virtually-free', method='bass-serre', free_product=fp,
                    relators=rels,
                    reason=f'Bass–Serre: {why} The map from the Bass–Serre tree of {fp} to the tree is locally injective, hence injective, so Γ ≅ {fp} acts with finite vertex stabilizers: discrete.')

    fin = [g for g in gens if g.ell == 0]
    hyp = [g for g in gens if g.ell > 0]
    if len(hyp) == 1:
        a, b = fin[0], hyp[0]
        if a.swap:
            u, u2 = a.edge
            du = (place.dist(u, b.act(u)) - b.ell) // 2
            du2 = (place.dist(u2, b.act(u2)) - b.ell) // 2
            if du == 0 and du2 == 0:
                return None
            x = u if du <= du2 else u2
            dz = min(du, du2)
            if dz == 0:
                ax = [place.step(x, b.act(x))[0], place.step(x, b.actInv(x))[0]]
                other = u2 if du <= du2 else u
                if contains(ax, other):
                    return None
                return ok(f'{word_text(a.w)} inverts an edge with one end on the axis of {word_text(b.w)}, leaving it.')
            return ok(f'{word_text(a.w)} inverts an edge at distance {dz} from the axis of {word_text(b.w)}.')
        to_axis = lambda z: (place.dist(z, b.act(z)) - b.ell) // 2
        m = descend(a, a.x0, to_axis)
        if not m:
            return None
        x, dz = m
        if dz == 0:
            dp = place.step(x, b.act(x))[0]
            dm = place.step(x, b.actInv(x))[0]
            sp = free_on(a.act, a.order, dp)
            sm = free_on(a.act, a.order, dm)
            if not sp or not sm:
                return None
            if any(contains(sm, k) for k in sp):
                return None
            return ok(f'{word_text(a.w)} fixes one point of the axis of {word_text(b.w)} and moves both axis directions there freely and off each other.')
        y = place.toward(x, b.act(x), dz)
        if not free_on(a.act, a.order, place.step(x, y)[0]):
            return None
        return ok(f'Fix({word_text(a.w)}) is at distance {dz} from the axis of {word_text(b.w)}, and {word_text(a.w)} moves the bridge freely.')

    # both finite
    def near(g, target):
        if g.swap:
            u, v = g.edge
            return u if place.dist(u, target) <= place.dist(v, target) else v
        m = descend(g, g.x0, lambda v: place.dist(v, target))
        return m[0] if m else None
    x = A.edge[0] if A.swap else A.x0
    z = B.edge[0] if B.swap else B.x0
    for _ in range(50):
        x2 = near(A, z)
        if x2 is None:
            return None
        z2 = near(B, x2)
        if z2 is None:
            return None
        if same(x2, x) and same(z2, z):
            break
        x, z = x2, z2
    d = place.dist(x, z)
    if A.swap and B.swap:
        if all(contains(A.edge, v) for v in B.edge):
            return None
        if A.order == 2 and B.order == 2:
            return ok('the two inverted edges are distinct.')
    if d == 0 and not A.swap and not B.swap:
        return None

    def dir_from(g, x, z):
        if place.dist(x, z) > 0:
            return place.step(x, z)[0]
        h = B if g is A else A
        return next(v for v in h.edge if not same(v, x))
    for g, xx, zz in ((A, x, z), (B, z, x)):
        h = B if g is A else A
        if g.swap and g.order == 2:
            continue
        if place.dist(xx, zz) == 0 and not h.swap:
            return None
        dd = dir_from(g, xx, zz)
        if g.swap:
            return None
        if not free_on(g.act, g.order, dd):
            return None
    return ok(f'the bridge between the cores of {word_text(A.w)} and {word_text(B.w)} has length {d}, and each finite factor moves its end of the bridge freely.')


# ───────────────────────── torsion closure and congruence kernels ─────────────────────────

def torsion_closure(place, rank, mk, order, budget):
    F = place.F
    a = (mk['x'], mk['w'], order)
    basis = mk['basis']
    index = 1
    for level in range(3):
        ka, kai = F.pkey(a[0]), F.pkey(F.adj(a[0]))
        rest = [b for b in basis if F.pkey(b[0]) not in (ka, kai)]
        if not rest:
            return None
        gens, words = [], []
        ai, aiw = F.identity, ()
        for i in range(a[2]):
            aii = F.adj(ai)
            for z, zw in rest:
                budget.products += 2
                gens.append(F.mmul(F.mmul(ai, z), aii))
                words.append(free_reduce(aiw + zw + inverse_word(aiw)))
            ai, aiw = F.mmul(ai, a[0]), free_reduce(aiw + a[1])
        index *= a[2]
        m = markowitz(place, gens, words, budget)
        if m['outcome'] == 'free':
            out = dict(verdict='discrete', kind='virtually-free', method='torsion-closure', free_rank=len(m['basis']),
                       reason=f'{word_text(a[1])} has order {a[2]}, and the normal closure of the rest of the reduced basis (index ≤ {index}) has an N-reduced basis of {len(m["basis"])} elements: it is free and discrete, hence so is Γ.')
            single = lambda w: len(w) == 1
            if (level == 0 and rank == 2 and len(basis) == 2 and len(rest) == 1 and single(a[1]) and single(rest[0][1])
                    and abs(a[1][0]) != abs(rest[0][1][0]) and len(m['basis']) == len(gens) and not m['dropped']):
                i = abs(a[1][0])
                out['relators'] = [(i,) * a[2]]
                out['free_product'] = f'ℤ/{a[2]} ∗ ℤ'
                out['reason'] += f' It is free on the {a[2]} conjugates of g{3 - i}, so Γ ≅ ℤ/{a[2]} ∗ ℤ.'
            return out
        if m['outcome'] != 'elliptic':
            return None
        o = element_order(F, m['x'])
        if o is None:
            return dict(verdict='nondiscrete', kind='elliptic', method='torsion-closure', witness=m['w'],
                        reason=f'The normal closure (index ≤ {index}) contains {word_text(m["w"])}, elliptic of infinite order.')
        a = (m['x'], m['w'], o)
        basis = m['basis']
    return None


SMALL_PRIMES = [3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47]


def _reducer(F, Q):
    """Reduction PGL₂(O_𝔮) → PGL₂(O/𝔮) as a hashable key, or None if not a unit at 𝔮."""
    if F.is_Q:
        ell = Q.p

        def red(x):
            a, b, c, d = x
            if (a * d - b * c) % ell == 0:
                return None
            vs = [v % ell for v in x]
            i = next(i for i, v in enumerate(vs) if v)
            inv = pow(vs[i], -1, ell)
            return tuple(v * inv % ell for v in vs)
        return red
    modpr = gp('nfmodprinit')(F.nf, Q.pr)
    nfmodpr = gp('nfmodpr')

    def red(x):
        es = F.entries(x)
        vs = [Q.val(e) for e in es]
        m = min(vs)
        if Q.val(F.det(x)) != 2 * m:
            return None
        i = vs.index(m)
        inv = 1 / es[i]
        return tuple(str(nfmodpr(F.nf, e * inv, modpr)) for e in es)
    return red


def congruence_kernel(F, mats, budget, avoid_p=None, max_image=3000):
    for ell in SMALL_PRIMES:
        if ell == avoid_p:
            continue
        for Q in F.primes_above(ell):
            if not Q.e < ell - 1:
                continue
            q = ell ** Q.f
            if q * (q * q - 1) > max_image * 4:
                continue
            red = _reducer(F, Q)
            if any(red(x) is None for x in mats):
                continue
            letters = []
            for i, x in enumerate(mats):
                letters.append((x, i + 1))
                letters.append((F.adj(x), -(i + 1)))
            I = F.identity
            reps = {red(I): (I, ())}
            queue = [red(I)]
            too_big = False
            qi = 0
            while qi < len(queue):
                budget.check()
                key = queue[qi]
                qi += 1
                t = reps[key]
                for x, s in letters:
                    budget.products += 1
                    y = F.mmul(t[0], x)
                    k2 = red(y)
                    if k2 not in reps:
                        if len(reps) >= max_image:
                            too_big = True
                            break
                        reps[k2] = (y, free_reduce(t[1] + (s,)))
                        queue.append(k2)
                if too_big:
                    break
            if too_big:
                continue
            gens, words, seen = [], [], set()
            for t in reps.values():
                for i, s in enumerate(mats):
                    budget.check()
                    ts = F.mmul(t[0], s)
                    u = reps[red(ts)]
                    h = F.mmul(ts, F.adj(u[0]))
                    if F.is_scalar(h):
                        continue
                    k, ki = F.pkey(h), F.pkey(F.adj(h))
                    if k in seen or ki in seen:
                        continue
                    seen.add(k)
                    gens.append(h)
                    words.append(free_reduce(t[1] + (i + 1,) + inverse_word(u[1])))
            return dict(prime=Q, ell=ell, index=len(reps), gens=gens, words=words)
    return None


def finite_closure(F, mats, budget):
    M = max_element_order(F.degree)
    cap = max(60, 2 * M)
    letters = []
    for i, x in enumerate(mats):
        letters.append((x, i + 1))
        letters.append((F.adj(x), -(i + 1)))
    I = F.identity
    seen = {F.pkey(I): (I, ())}
    queue = [seen[F.pkey(I)]]
    qi = 0
    while qi < len(queue):
        budget.check()
        t = queue[qi]
        qi += 1
        for x, s in letters:
            y = F.mmul(t[0], x)
            k = F.pkey(y)
            if k in seen:
                continue
            node = (y, free_reduce(t[1] + (s,)))
            seen[k] = node
            queue.append(node)
            if len(seen) > cap:
                for cand in seen.values():
                    if cand[1] and element_order(F, cand[0]) is None:
                        return dict(finite=False, cap=cap, witness=cand)
                return dict(finite=False, cap=cap, witness=None)
    return dict(finite=True, order=len(seen))


# ───────────────────────── the decision ─────────────────────────

def decide_at_prime(F, P, mats, seconds=6):
    """Decide whether Γ = ⟨mats⟩ is discrete in PGL₂(F_𝔓). Returns a dict with verdict
    'discrete' | 'nondiscrete' | 'unknown', a reason, and relators when Γ is shown to be a free
    product (relators complete) or free (relators = the trivial words found)."""
    place = LocalPlace(F, P)
    budget = Budget(seconds=seconds)
    r = len(mats)
    rep = dict(prime=P.tex)
    try:
        samples = [((i + 1,), mats[i]) for i in range(r)]
        for i in range(r):
            for j in range(i + 1, r):
                samples.append(((i + 1, j + 1), F.mmul(mats[i], mats[j])))
        lengths = [(w, place.ell(x), x) for w, x in samples]
        bounded = all(l == 0 for _, l, _ in lengths)
        if bounded:
            fin = finite_closure(F, mats, budget)
            if fin['finite']:
                return dict(rep, verdict='discrete', kind='finite', order=fin['order'],
                            reason=f'Γ fixes a point of the tree and is finite (order {fin["order"]}).')
            wit = fin['witness']
            return dict(rep, verdict='nondiscrete', kind='bounded-infinite', witness=wit[1] if wit else None,
                        reason=(f'Γ fixes a point of the tree but {word_text(wit[1])} has infinite order, so Γ is an infinite subgroup of a compact group.'
                                if wit else f'Γ fixes a point of the tree but has more than {fin["cap"]} elements.'))
        for w, l, x in lengths:
            if l == 0 and element_order(F, x) is None:
                return dict(rep, verdict='nondiscrete', kind='elliptic', witness=w,
                            reason=f'{word_text(w)} is elliptic of infinite order: it generates an infinite subgroup of a compact open stabilizer.')
        if r == 2:
            bs = bass_serre_pair(place, mats, budget)
            if bs:
                return dict(rep, **bs)
            c = conder(place, mats, budget)
            if c['outcome'] == 'free':
                return dict(rep, verdict='discrete', kind='free', free_rank=2, method='conder', relators=[],
                            reason=f"Conder's Nielsen test: the purely hyperbolic pair {', '.join(word_text(w) for w in c['words'])} satisfies min(ℓ(xy), ℓ(x⁻¹y)) > ℓ(y) − ℓ(x), so Γ is free of rank 2 and discrete.")
            if c['outcome'] == 'elliptic':
                o0 = element_order(F, c['x'])
                if o0 is not None:
                    bs = bass_serre_pair(place, mats, budget, c['pair'])
                    if bs:
                        return dict(rep, **bs)
                else:
                    return dict(rep, verdict='nondiscrete', kind='elliptic', witness=c['w'],
                                reason=f"Conder's Nielsen reduction reaches {word_text(c['w'])}, elliptic of infinite order.")
        words = [(i + 1,) for i in range(r)]
        mk = markowitz(place, list(mats), words, budget)
        if mk['outcome'] == 'free':
            return dict(rep, verdict='discrete', kind='free', free_rank=len(mk['basis']), method='markowitz',
                        relators=mk['dropped'],
                        reason=f"Markowitz's reduction gives an N-reduced basis of {len(mk['basis'])} elements (N1–N3 checked): Γ is free on it and discrete.")
        if mk['outcome'] != 'elliptic':
            return dict(rep, verdict='unknown', method='markowitz', reason=f"Markowitz's reduction stopped ({mk.get('reason')}).")
        ordr = element_order(F, mk['x'])
        if ordr is None:
            return dict(rep, verdict='nondiscrete', kind='elliptic', witness=mk['w'],
                        reason=f"Markowitz's reduction reaches {word_text(mk['w'])}, elliptic of infinite order.")
        tc = torsion_closure(place, r, mk, ordr, budget)
        if tc:
            return dict(rep, **tc)
        ker = congruence_kernel(F, mats, budget)
        if not ker:
            return dict(rep, verdict='unknown', method='kernel',
                        reason='Γ has torsion, and no small prime gave a torsion-free congruence kernel.')
        if not ker['gens']:
            return dict(rep, verdict='discrete', kind='finite', order=ker['index'],
                        reason=f'The congruence kernel is trivial, so Γ is finite of order {ker["index"]}.')
        mk2 = markowitz(place, ker['gens'], ker['words'], budget)
        if mk2['outcome'] == 'free':
            return dict(rep, verdict='discrete', kind='virtually-free', method='kernel', free_rank=len(mk2['basis']),
                        reason=f"The torsion-free congruence kernel mod a prime over {ker['ell']} (index {ker['index']}) has an N-reduced basis of {len(mk2['basis'])} elements, so it is free and discrete; hence so is Γ.")
        if mk2['outcome'] == 'elliptic':
            return dict(rep, verdict='nondiscrete', kind='elliptic', witness=mk2['w'],
                        reason=f"The torsion-free congruence kernel contains {word_text(mk2['w'])}, which is elliptic, hence of infinite order.")
        return dict(rep, verdict='unknown', method='kernel', reason=f"The congruence kernel's reduction stopped ({mk2.get('reason')}).")
    except LimitReached as e:
        return dict(rep, verdict='unknown', reason=f'Resource limit ({e}); not a verdict.')
