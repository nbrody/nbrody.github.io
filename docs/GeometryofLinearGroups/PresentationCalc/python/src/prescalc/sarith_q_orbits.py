# ── 7b. Over ℚ: FlashBeam, Stallings folding, vertex orbits on ∏ T_p, congruence, thin certs ─

from .arithmetic import free_reduce
from .sarith_q_cosets import _adj, _det, _mul, _prim, _vpi, reduce_to_lambda

import heapq
import math
from time import monotonic
from fractions import Fraction


def _concat_words(u, v):
    i, j = len(u), 0
    while i > 0 and j < len(v) and u[i - 1] == -v[j]:
        i -= 1
        j += 1
    return u[:i] + v[j:]


def _invert_word(u):
    return tuple(-x for x in reversed(u))


class FlashBeam:
    """Beam search with persistent flash pool (port of flashbeam.js)."""

    def __init__(self, problem, beam_width=2000, flash_size=40, strata=None,
                 two_sided=True, max_visited=1_500_000, flash_split=None):
        self.problem = problem
        self.beam_width = beam_width
        self.flash_size = flash_size
        self.strata = strata
        self.two_sided = two_sided
        self.max_visited = max_visited
        self.flash_split = flash_split
        self.iteration = 0
        self.visited = set()
        self.beam = []
        self.flash = []
        self.generators = []
        self.started = False
        self.exhausted = False

    def _see(self, node):
        k = node['key']
        if k in self.visited:
            if hasattr(self.problem, 'collide') and self.problem.collide is not None:
                self.problem.collide(node)
            return False
        self.visited.add(k)
        self.problem.visit(node)
        return True

    def start(self):
        P = self.problem
        root = P.identity()
        self.generators = list(P.generators())
        self._see(root)
        for g in self.generators:
            self._see(g)
        self.beam = [root] + self.generators
        self.flash = [g for g in self.generators if not P.is_identity(g)] if self.flash_size > 0 else []
        self.started = True

    def pool(self):
        out, seen = [], set()
        for n in self.flash + self.generators:
            k = n['key']
            if k in seen:
                continue
            seen.add(k)
            out.append(n)
        return out

    def step(self):
        if not self.started:
            self.start()
        P = self.problem
        pool = self.pool()
        children = []
        for b in self.beam:
            for x in pool:
                c1 = P.multiply(b, x)
                if c1 is not None and self._see(c1):
                    children.append(c1)
                if self.two_sided:
                    c2 = P.multiply(x, b)
                    if c2 is not None and self._see(c2):
                        children.append(c2)
                if P.done():
                    break
            if P.done():
                break
        self.iteration += 1
        if not children:
            self.exhausted = True
            return {'iteration': self.iteration, 'exhausted': True, 'children': 0}
        self.beam = self._select(children)
        self._update_flash()
        if len(self.visited) > self.max_visited:
            self.visited = {n['key'] for n in self.beam} | {n['key'] for n in self.flash}
        return {'iteration': self.iteration, 'exhausted': False, 'children': len(children)}

    def _select(self, children):
        W = self.beam_width
        if len(children) <= W:
            return sorted(children, key=lambda n: n['score'])
        if not self.strata:
            return heapq.nsmallest(W, children, key=lambda n: n['score'])
        S = self.strata
        last = len(S) - 1
        buckets = [[] for _ in S]
        for c in children:
            buckets[min(c.get('stratum', last), last)].append(c)
        out = []
        spare = 0
        leftovers = []
        for frac, b in zip(S, buckets):
            quota = int(frac * W)
            if len(b) <= quota:
                out.extend(b)
                spare += quota - len(b)
            else:
                best = heapq.nsmallest(quota, b, key=lambda n: n['score'])
                best_ids = {id(n) for n in best}
                out.extend(best)
                leftovers.extend(n for n in b if id(n) not in best_ids)
        if spare > 0 and leftovers:
            out.extend(heapq.nsmallest(spare, leftovers, key=lambda n: n['score']))
        out.sort(key=lambda n: n['score'])
        return out

    def _update_flash(self):
        if self.flash_size <= 0:
            return
        P = self.problem
        all_nodes = sorted((n for n in self.flash + self.beam if not P.is_identity(n)), key=lambda n: n['score'])
        out, seen = [], set()
        if self.flash_split is not None:
            groups = {}
            for n in all_nodes:
                k = n['key']
                if k in seen:
                    continue
                seen.add(k)
                g = self.flash_split(n)
                groups.setdefault(g, []).append(n)
            lists = list(groups.values())
            i = 0
            while len(out) < self.flash_size:
                any_added = False
                for L in lists:
                    if i < len(L) and len(out) < self.flash_size:
                        out.append(L[i])
                        any_added = True
                if not any_added:
                    break
                i += 1
        else:
            for n in all_nodes:
                k = n['key']
                if k in seen:
                    continue
                seen.add(k)
                out.append(n)
                if len(out) >= self.flash_size:
                    break
        self.flash = out


def _log2_big(s):
    if s <= 0:
        return 0.0
    bits = s.bit_length()
    return math.log2(s) if bits < 1000 else float(bits)


class _RationalWordRing:
    one = (1, 0, 0, 1)
    @staticmethod
    def norm(M): return _prim_signed(M)
    @staticmethod
    def mul(A, B): return _prim_signed(_mul(A, B))
    @staticmethod
    def inv(A): return _prim_signed(_adj(A))
    @staticmethod
    def key(M): return M
    @staticmethod
    def is_identity(M): return M[1] == 0 and M[2] == 0 and M[0] == M[3]
    @staticmethod
    def height(M): return _log2_big(sum(x * x for x in M))
    @staticmethod
    def fixes(M): return abs(_det(M)) == 1


def _prim_signed(A):
    B = _prim(A)
    for x in B:
        if x:
            return B if x > 0 else tuple(-y for y in B)
    return B


def flash_words(gens, targets, ring, seeds=(), seconds=5.0, beam_width=1500, flash_size=60, max_letters=4000, polish=0):
    R = ring
    exact = not hasattr(R, 'bucket')
    want = {}
    for j, T in enumerate(targets):
        P = R.norm(T)
        Q = R.inv(P)
        kP = R.key(P) if exact else R.bucket(P)
        kQ = R.key(Q) if exact else R.bucket(Q)
        want.setdefault(kP, []).append((j, P, False))
        want.setdefault(kQ, []).append((j, Q, True))

    def lookup(n):
        if exact:
            return want.get(n['key'], ())
        b = R.bucket(n['state'])
        hits = []
        for bb in (b - 1, b, b + 1):
            for item in want.get(bb, ()):
                if R.same(n['state'], item[1]):
                    hits.append(item)
        return hits

    out = [None] * len(targets)
    state = {'left': len(targets), 'polishing': False}
    LETTER = 0.002

    def make_node(P, word):
        return {
            'state': P,
            'word': word,
            'key': R.key(P),
            'score': R.height(P) + LETTER * len(word),
            'stratum': 0 if R.fixes(P) else 1,
        }

    def make_pair(P, word):
        return [make_node(P, word), make_node(R.inv(P), _invert_word(word))]

    class _Prob:
        def generators(self):
            res = []
            for i, G in enumerate(gens):
                res.extend(make_pair(R.norm(G), (i + 1,)))
            for sM, sw in seeds:
                if len(sw) <= max_letters:
                    res.extend(make_pair(R.norm(sM), tuple(sw)))
            return res

        def identity(self):
            return make_node(R.one, ())

        def multiply(self, a, b):
            w = _concat_words(a['word'], b['word'])
            if len(w) > max_letters:
                return None
            return make_node(R.mul(a['state'], b['state']), w)

        def is_identity(self, n):
            return R.is_identity(n['state'])

        def visit(self, n):
            for j, _, is_inv in lookup(n):
                w = _invert_word(n['word']) if is_inv else n['word']
                if out[j] is not None and len(out[j]) <= len(w):
                    continue
                fresh = out[j] is None
                out[j] = w
                if fresh:
                    state['left'] -= 1
                    if FB.started:
                        FB.generators.extend(make_pair(n['state'], n['word']))

        def collide(self, n):
            self.visit(n)

        def done(self):
            return state['left'] == 0 and not state['polishing']

    FB = FlashBeam(_Prob(), beam_width=beam_width, flash_size=flash_size, two_sided=True,
                   max_visited=1_500_000, flash_split=lambda n: 'fix' if n['stratum'] == 0 else 'move')
    deadline = monotonic() + seconds
    extra = 0
    while monotonic() < deadline and (state['left'] > 0 or extra < polish):
        if state['left'] == 0:
            state['polishing'] = True
            extra += 1
        st = FB.step()
        if st['exhausted']:
            break
    return out


def beam_words(gens, targets, **kw):
    return flash_words(gens, targets, _RationalWordRing, **kw)


# ── Stallings folding in PSL₂(ℤ) / PGL₂(ℤ) and Bruhat–Tits trees ──

_S_MAT = (0, -1, 1, 0)
_U_MAT = (0, -1, 1, 1)
_U2_MAT = (-1, -1, 1, 0)
_MAX_STALLINGS_WORD = 4_000_000


def _tdiv(a, b):
    q = abs(a) // abs(b)
    return -q if (a < 0) ^ (b < 0) else q


def normal_blocks(M0):
    M = list(M0)
    if _det(M) != 1:
        raise ValueError('normal_blocks: det must be 1')
    ks = []
    while M[2] != 0:
        k = _tdiv(M[0], M[2])
        ks.append(k)
        M = [M[0] - k * M[2], M[1] - k * M[3], M[2], M[3]]
        M = [-M[2], -M[3], M[0], M[1]]
    ks.append(M[1] if M[0] == 1 else -M[1])
    return ks


def block_length(ks):
    return sum(2 * abs(k) for k in ks) + max(0, len(ks) - 1)


def normal_form(M0):
    ks = normal_blocks(M0)
    if block_length(ks) > _MAX_STALLINGS_WORD:
        raise OverflowError('huge normal form')
    raw = []
    for i, k in enumerate(ks):
        if i:
            raw.append('s')
        n = abs(k)
        step = ('s', 'u') if k > 0 else ('U', 's')
        for _ in range(n):
            raw.extend(step)
    out = []
    uval = {'u': 1, 'U': 2}
    for x in raw:
        if x == 's':
            if out and out[-1] == 's':
                out.pop()
            else:
                out.append('s')
        else:
            if out and out[-1] in uval:
                v = (uval[out[-1]] + uval[x]) % 3
                out.pop()
                if v:
                    out.append('u' if v == 1 else 'U')
            else:
                out.append(x)
    return out


def reduced_tokens(ks):
    out = []
    val = {'u': 1, 'U': 2}

    def push_letter(x):
        while out and isinstance(out[-1], tuple):
            w_str, m_cnt = out[-1]
            last = w_str[-1]
            interacts = (x == 's' and last == 's') or (x != 's' and last != 's')
            if not interacts:
                break
            out.pop()
            if m_cnt > 1:
                out.append((w_str, m_cnt - 1))
            for y in w_str:
                push_letter(y)
        if x == 's':
            if out and out[-1] == 's':
                out.pop()
            else:
                out.append('s')
            return
        if out and isinstance(out[-1], str) and out[-1] in val:
            v = (val[out[-1]] + val[x]) % 3
            out.pop()
            if v:
                push_letter('u' if v == 1 else 'U')
            return
        out.append(x)

    def push_power(w_str, m_cnt):
        while m_cnt > 0:
            if out and isinstance(out[-1], str):
                first = w_str[0]
                if (first == 's' and out[-1] == 's') or (first != 's' and out[-1] != 's'):
                    for y in w_str:
                        push_letter(y)
                    m_cnt -= 1
                    continue
            break
        if m_cnt <= 0:
            return
        if out and isinstance(out[-1], tuple) and out[-1][0] == w_str:
            out[-1] = (w_str, out[-1][1] + m_cnt)
        else:
            out.append((w_str, m_cnt))

    for i, k in enumerate(ks):
        if i:
            push_letter('s')
        if k > 0:
            push_letter('s')
            push_power('us', k - 1)
            push_letter('u')
        elif k < 0:
            n = -k
            push_letter('U')
            push_power('sU', n - 1)
            push_letter('s')
    return out


class FoldedPGL:
    def __init__(self):
        self.s = [-1]
        self.u = [-1]
        self.parent = [0]
        self.n = 1
        self.merged = 0

    @property
    def size(self):
        return self.n - self.merged

    def find(self, v):
        parent = self.parent
        while parent[v] != v:
            parent[v] = parent[parent[v]]
            v = parent[v]
        return v

    def new_vertex(self):
        v = self.n
        self.n += 1
        self.s.append(-1)
        self.u.append(-1)
        self.parent.append(v)
        return v

    def ensure_u(self, v):
        v = self.find(v)
        if self.u[v] >= 0:
            return
        a = self.new_vertex()
        b = self.new_vertex()
        self.u[v] = a
        self.u[a] = b
        self.u[b] = v

    def ensure_s(self, v):
        v = self.find(v)
        if self.s[v] >= 0:
            return
        a = self.new_vertex()
        self.s[v] = a
        self.s[a] = v

    def step(self, v, x, create):
        v = self.find(v)
        if x == 's':
            if self.s[v] < 0:
                if not create:
                    return -1
                self.ensure_s(v)
            return self.find(self.s[v])
        if self.u[v] < 0:
            if not create:
                return -1
            self.ensure_u(v)
        a = self.find(self.u[v])
        return a if x == 'u' else self.find(self.u[a])

    def add_word(self, word):
        v = 0
        for x in word:
            v = self.step(v, x, True)
        self.merge(v, 0)
        if self.n > 500_000 and self.n > 3 * self.size:
            self.compact()

    def compact(self):
        idx = [-1] * self.n
        m = 0
        for v in range(self.n):
            if self.find(v) == v:
                idx[v] = m
                m += 1
        s = [-1] * m
        u = [-1] * m
        parent = list(range(m))
        for v in range(self.n):
            i = idx[v]
            if i < 0:
                continue
            s[i] = idx[self.find(self.s[v])] if self.s[v] >= 0 else -1
            u[i] = idx[self.find(self.u[v])] if self.u[v] >= 0 else -1
        self.s, self.u, self.parent, self.n, self.merged = s, u, parent, m, 0

    def merge(self, a, b):
        q = [(a, b)]
        while q:
            x, y = q.pop()
            x, y = self.find(x), self.find(y)
            if x == y:
                continue
            if y < x:
                x, y = y, x
            self.parent[y] = x
            self.merged += 1
            sx, sy = self.s[x], self.s[y]
            if sy >= 0:
                if sx >= 0:
                    q.append((sx, sy))
                else:
                    self.s[x] = sy
                py = self.find(sy)
                if self.s[py] == y or self.find(self.s[py]) == x:
                    self.s[py] = x
            ux, uy = self.u[x], self.u[y]
            if uy >= 0:
                if ux >= 0:
                    q.append((ux, uy))
                else:
                    self.u[x] = uy
                aa = self.find(uy)
                bb = self.find(self.u[aa])
                if self.find(self.u[bb]) == x or self.u[bb] == y:
                    self.u[bb] = x

    def live(self):
        return [v for v in range(self.n) if self.find(v) == v]

    def is_member_blocks(self, ks):
        v = 0

        def step_word(v0, w_str):
            cur = v0
            for ch in w_str:
                cur = self.step(cur, ch, False)
                if cur < 0:
                    return -1
            return cur

        def walk(v0, w_str, n):
            if n == 0:
                return self.find(v0)
            tort = self.find(v0)
            hare = step_word(tort, w_str)
            j, power, lam = 1, 1, 1
            while j < n:
                if hare < 0:
                    return -1
                if hare == tort:
                    rest = (n - j) % lam
                    while rest > 0:
                        hare = step_word(hare, w_str)
                        if hare < 0:
                            return -1
                        rest -= 1
                    return hare
                if power == lam:
                    tort = hare
                    power *= 2
                    lam = 0
                hare = step_word(hare, w_str)
                lam += 1
                j += 1
            return hare

        for t in reduced_tokens(ks):
            v = self.step(v, t, False) if isinstance(t, str) else walk(v, t[0], t[1])
            if v < 0:
                return False
        return self.find(v) == self.find(0)

    def stats(self):
        L = self.live()
        s_miss = sum(1 for v in L if self.s[v] < 0)
        u_miss = sum(1 for v in L if self.u[v] < 0)
        return {'vertices': len(L), 's_missing': s_miss, 'u_missing': u_miss,
                'finite_index': s_miss == 0 and u_miss == 0}


_LINE_TABLES = {}


def _line_act(C, i, p):
    x, y = (1, 0) if i == p else (i, 1)
    X = (C[0] * x + C[1] * y) % p
    Y = (C[2] * x + C[3] * y) % p
    return p if Y == 0 else (X * pow(Y, -1, p)) % p


def _line_tables(p):
    t = _LINE_TABLES.get(p)
    if t is None:
        s_inv = _prim_signed(_adj(_S_MAT))
        u_inv = _prim_signed(_adj(_U_MAT))
        u2_inv = _prim_signed(_adj(_U2_MAT))
        t = (
            [_line_act(s_inv, l, p) for l in range(p + 1)],
            [_line_act(u_inv, l, p) for l in range(p + 1)],
            [_line_act(u2_inv, l, p) for l in range(p + 1)],
        )
        _LINE_TABLES[p] = t
    return t


_LET_MATS = {'s': _S_MAT, 'u': _U_MAT, 'U': _U2_MAT}
_INV_LET = {'s': 's', 'u': 'U', 'U': 'u'}


def _word_matrix_su(w):
    X = (1, 0, 0, 1)
    for ch in w:
        X = _mul(X, _LET_MATS[ch])
    return _prim_signed(X)


class SubPGL2Z:
    """Subgroup of PGL₂(ℤ) via Stallings graph of H⁺ = H ∩ PSL₂(ℤ)."""
    DEFER_WORD = 4000

    def __init__(self):
        self.h0 = None
        self.F = FoldedPGL()
        self._snap = None
        self._orb = {}
        self._basis = None
        self.deferred = []
        self.huge = []
        self.version = 0

    def _plus(self, g):
        if _det(g) == 1:
            return [g, _prim_signed(_mul(_mul(self.h0, g), _adj(self.h0)))] if self.h0 else [g]
        h0i = _adj(self.h0)
        return [_prim_signed(_mul(g, h0i)), _prim_signed(_mul(self.h0, g))]

    def _add_plus(self, g):
        for y in self._plus(g):
            try:
                w = normal_form(y)
            except OverflowError:
                self.huge.append(y)
                continue
            if w:
                self.F.add_word(w)

    def _member(self, x):
        return self.F.is_member_blocks(normal_blocks(x))

    def has(self, g):
        g = _prim_signed(g)
        d = _det(g)
        if d == 1:
            return self._member(g)
        if d != -1:
            raise ValueError(f'SubPGL2Z: det {d}')
        return self._member(_prim_signed(_mul(g, _adj(self.h0)))) if self.h0 else False

    def _long_plus(self, g):
        if _det(g) == -1 and not self.h0:
            return block_length(normal_blocks(_prim_signed(_mul(g, g)))) > self.DEFER_WORD
        return any(block_length(normal_blocks(y)) > self.DEFER_WORD for y in self._plus(g))

    def add(self, g, defer=False):
        g = _prim_signed(g)
        if defer and self._long_plus(g):
            self.deferred.append(g)
            return False
        if self.has(g):
            return False
        self._snap = None
        if _det(g) == -1 and not self.h0:
            old = self.stabilizer(0)
            self.h0 = g
            self.F = FoldedPGL()
            for x in old + [g]:
                self._add_plus(x)
        else:
            self._add_plus(g)
        self._snap = None
        self._orb.clear()
        self.version += 1
        return True

    def undefer(self):
        if not self.deferred:
            return 0
        self.deferred = [g for g in self.deferred if not self.has(g)]
        if not self.deferred:
            return 0
        best_i = min(range(len(self.deferred)),
                     key=lambda i: block_length(normal_blocks(
                         self.deferred[i] if _det(self.deferred[i]) == 1 else _prim_signed(_mul(self.deferred[i], self.deferred[i])))))
        g = self.deferred.pop(best_i)
        return 1 if self.add(g) else 0

    def pending_huge(self):
        if not self.huge:
            return 0
        self.huge = [g for g in self.huge if not self.has(g)]
        return len(self.huge)

    def is_finite(self):
        plus = [g for g in self.basis() if _det(g) == 1]
        if len(plus) > 1:
            return False
        if not plus:
            return True
        return (plus[0][0] + plus[0][3]) in (-1, 0, 1)

    def stats(self):
        st = self.F.stats()
        return {
            'finite': st['finite_index'],
            'vertices': st['vertices'],
            'index': st['vertices'] * (1 if self.h0 else 2) if st['finite_index'] else None,
        }

    def snap(self):
        if self._snap is not None:
            return self._snap
        F = self.F
        live = F.live()
        idx = {}
        for i, v in enumerate(live):
            idx[v] = i
        S = [idx[F.find(F.s[v])] if F.s[v] >= 0 else -1 for v in live]
        U = [idx[F.find(F.u[v])] if F.u[v] >= 0 else -1 for v in live]
        self._snap = (len(live), S, U, idx[F.find(0)])
        return self._snap

    def _bfs(self, p, l0):
        n, S, U, base = self.snap()
        L = p + 1 if p else 1
        tab = _line_tables(p) if p else None
        N = n * L
        par = [-2] * N
        lt = [0] * N
        start = base * L + l0
        par[start] = -1
        order = [start]
        h = 0
        while h < len(order):
            a = order[h]
            h += 1
            c, l = divmod(a, L)
            if S[c] >= 0:
                b = S[c] * L + (tab[0][l] if p else 0)
                if par[b] == -2:
                    par[b] = a
                    lt[b] = 1
                    order.append(b)
            if U[c] >= 0:
                b1 = U[c] * L + (tab[1][l] if p else 0)
                if par[b1] == -2:
                    par[b1] = a
                    lt[b1] = 2
                    order.append(b1)
                b2 = U[U[c]] * L + (tab[2][l] if p else 0)
                if par[b2] == -2:
                    par[b2] = a
                    lt[b2] = 3
                    order.append(b2)
        return n, S, U, base, L, tab, par, lt, order

    def stabilizer(self, p, i=0):
        _, S, U, base, L, tab, par, lt, order = self._bfs(p, i)
        LM = (None, _S_MAT, _U_MAT, _U2_MAT)
        pm = {}
        pm[order[0]] = (1, 0, 0, 1)
        for b in order[1:]:
            pm[b] = _mul(pm[par[b]], LM[lt[b]])
        out = []
        is_id = lambda A: A[1] == 0 and A[2] == 0 and A[0] == A[3]

        def tree(a, b, x):
            return (par[b] == a and lt[b] == x) or (par[a] == b and lt[a] == (1 if x == 1 else 3))

        for a in order:
            c, l = divmod(a, L)
            if S[c] >= 0:
                b = S[c] * L + (tab[0][l] if p else 0)
                if a <= b and not tree(a, b, 1):
                    g = _prim_signed(_mul(_mul(pm[a], _S_MAT), _adj(pm[b])))
                    if not is_id(g):
                        out.append(g)
            if U[c] >= 0:
                b = U[c] * L + (tab[1][l] if p else 0)
                if not tree(a, b, 2):
                    g = _prim_signed(_mul(_mul(pm[a], _U_MAT), _adj(pm[b])))
                    if not is_id(g):
                        out.append(g)
        if self.h0 is not None:
            j = _line_act(self.h0, i, p) if p else 0
            b = base * L + j
            if par[b] != -2:
                out.append(_prim_signed(_mul(_prim_signed(pm[b]), self.h0)))
        return out

    def basis(self):
        if self._basis is None or self._basis[0] != self.version:
            self._basis = (self.version, self.stabilizer(0))
        return self._basis[1]

    def orbits(self, p):
        if p in self._orb:
            return self._orb[p]
        info = [None] * (p + 1)
        self._orb[p] = info

        lets = ('', 's', 'u', 'U')
        for r in range(p + 1):
            if info[r] is not None:
                continue
            _, _, _, base, L, _, par, lt, _ = self._bfs(p, r)
            orb = []
            for j in range(p + 1):
                b = base * L + j
                if par[b] != -2:
                    w = []
                    cur = b
                    while par[cur] >= 0:
                        w.append(lets[lt[cur]])
                        cur = par[cur]
                    iw = [_INV_LET[ch] for ch in w]
                    info[j] = (r, _word_matrix_su(iw))
                    orb.append(j)
            if self.h0 is not None:
                for j in orb:
                    k = _line_act(self.h0, j, p)
                    if info[k] is None:
                        info[k] = (r, _prim_signed(_mul(self.h0, info[j][1])))
        return info


class TreeP:
    """Bruhat–Tits tree of PGL₂(ℚ_p), vertices as canonical (k, r, m)."""
    def __init__(self, p):
        self.p = int(p)
        self.q = self.p + 1

    def canon(self, k, N, D):
        p = self.p
        if D < 0:
            N, D = -N, -D
        m = 0
        while D % p == 0:
            D //= p
            m += 1
        E = m + k
        if E <= 0:
            return (k, 0, 0)
        md = p ** E
        r = (N * pow(D, -1, md)) % md
        while m > 0 and r % p == 0:
            r //= p
            m -= 1
        return (k, r, m)

    def frame(self, v):
        k, r, m = v
        p = self.p
        s = p ** m
        c = p ** (-k) if k < 0 else 1
        return ((p ** k) * s if k >= 0 else s, r * c, 0, s * c)

    def act(self, g, v):
        G = _mul(g, self.frame(v))
        x1, x2, z, w = G
        d = _det(G)
        p = self.p
        if w != 0 and (z == 0 or _vpi(w, p) <= _vpi(z, p)):
            Y, T = x2, w
        else:
            Y, T = x1, z
        k = _vpi(d, p) - 2 * _vpi(T, p)
        return self.canon(k, Y, T)

    def parent(self, v):
        k, r, m = v
        return self.canon(k - 1, r, self.p ** m)

    def neighbour(self, v, i):
        p = self.p
        if i == p:
            return self.parent(v)
        k, r, m = v
        s = p ** m
        if k >= 0:
            N = r + i * (p ** k) * s
            D = s
        else:
            N = r * (p ** (-k)) + i * s
            D = s * (p ** (-k))
        return self.canon(k + 1, N, D)

    def index(self, v, x):
        p = self.p
        vk, vr, vm = v
        xk, xr, xm = x
        if xk == vk - 1:
            return p
        if xk != vk + 1:
            raise ValueError('not a neighbour')
        m = max(xm, vm)
        num = xr * (p ** (m - xm)) - vr * (p ** (m - vm))
        e = m + vk
        if e >= 0:
            P = p ** e
            if num % P != 0:
                raise ValueError('not a child')
            num //= P
        else:
            num *= p ** (-e)
        d = num % p
        if self.neighbour(v, d) != x:
            raise ValueError('index mismatch')
        return d

    def path(self, u, v):
        up, down = [u], [v]
        a, b = u, v
        while a != b:
            if a[0] >= b[0]:
                a = self.parent(a)
                up.append(a)
            else:
                b = self.parent(b)
                down.append(b)
        down.pop()
        return up + down[::-1]

    def dist(self, u, v):
        return len(self.path(u, v)) - 1


class _OrbitBudget(Exception):
    pass


class OrbitComplex:
    """Vertex orbits of Γ ⊂ PGL₂(ℤ[1/S]) on ∏_{p∈S} T_p with Stallings stabilizers."""
    BIG_BITS = 100_000

    def __init__(self, primes, gens, deadline, max_reps=20000, max_graph=2_000_000, max_basis_graph=1_000_000):
        self.primes = [int(p) for p in primes]
        self.Ts = [TreeP(p) for p in self.primes]
        self.nT = len(self.Ts)
        self.o = tuple((0, 0, 0) for _ in self.Ts)
        self.gens = gens
        self.deadline = deadline
        self.max_reps = max_reps
        self.max_graph = max_graph
        self.max_basis_graph = max_basis_graph
        self.reps = []
        self.H = []
        self.Hi = []
        self.P = []
        self.wit = []
        self.dead = []
        self.by_tuple = {}
        self.queue = []
        self.changes = 0
        self.incomplete = False

    def act(self, g, tup):
        return tuple(self.Ts[i].act(g, tup[i]) for i in range(self.nT))

    def frame_of(self, tup):
        D = 1
        ms = []
        for i, v in enumerate(tup):
            m = max(v[2], -v[0], 0)
            ms.append(m)
            D *= self.primes[i] ** m
        A, Mod = 0, 1
        for i, v in enumerate(tup):
            p = self.primes[i]
            e = ms[i] + v[0]
            if e <= 0:
                continue
            md = p ** e
            target = ((D // (p ** ms[i])) * v[1] * (p ** (ms[i] - v[2]))) % md
            x = ((target - A) * pow(Mod, -1, md)) % md
            A += Mod * x
            Mod *= md
        Nn, Nd = 1, 1
        for i, v in enumerate(tup):
            p = self.primes[i]
            if v[0] >= 0:
                Nn *= p ** v[0]
            else:
                Nd *= p ** (-v[0])
        h = _prim_signed((Nn * D, A * Nd, 0, D * Nd))
        if self.act(h, self.o) != tup:
            raise RuntimeError('frame mismatch')
        return h

    def add_rep(self, tup):
        if tup in self.by_tuple:
            return self.by_tuple[tup]
        if len(self.reps) >= self.max_reps:
            raise _OrbitBudget('too many representatives')
        k = len(self.reps)
        self.reps.append(tup)
        h = self.frame_of(tup)
        self.H.append(h)
        self.Hi.append(_prim_signed(_adj(h)))
        self.P.append(SubPGL2Z())
        self.wit.append([[None] * T.q for T in self.Ts])
        self.dead.append(None)
        self.by_tuple[tup] = k
        self.changes += 1
        return k

    def find(self, k):
        U = (1, 0, 0, 1)
        while self.dead[k] is not None:
            a, u = self.dead[k]
            U = _prim_signed(_mul(U, u))
            k = a
        return k, U

    def neighbour(self, k, i, t):
        lst = list(self.reps[k])
        lst[i] = self.Ts[i].act(self.H[k], self.Ts[i].neighbour(self.o[i], t))
        return tuple(lst)

    def index(self, k, i, vtx):
        return self.Ts[i].index(self.o[i], self.Ts[i].act(self.Hi[k], vtx))

    def get_wit(self, k, i, t, define):
        W = self.wit[k][i][t]
        if W is None:
            if not define:
                return None
            j = self.add_rep(self.neighbour(k, i, t))
            W = ((1, 0, 0, 1), j)
            self.wit[k][i][t] = W
            self.changes += 1
        if self.dead[W[1]] is not None:
            r, U = self.find(W[1])
            W = (_prim_signed(_mul(W[0], U)), r)
            self.wit[k][i][t] = W
        return W

    def to_frame(self, k, x):
        C = _prim_signed(_mul(_mul(self.Hi[k], x), self.H[k]))
        if abs(_det(C)) != 1:
            raise RuntimeError('element does not fix r_k')
        return C

    def relate(self, x, frm, to):
        if any(abs(c).bit_length() > self.BIG_BITS for c in x):
            raise _OrbitBudget('matrix entries too large')
        self.queue.append((x, frm, to))

    def flush(self):
        J = (-1, 0, 0, 1)
        is_id = lambda A: A[1] == 0 and A[2] == 0 and A[0] == A[3]
        inv = lambda A: _prim_signed(_adj(A))
        while True:
            stabs = []
            while self.queue:
                if monotonic() > self.deadline:
                    raise _OrbitBudget('deadline')
                x0, frm, to = self.queue.pop()
                ra, Ua = self.find(frm)
                rb, Ub = self.find(to)
                if ra == rb:
                    stabs.append((x0, frm, to))
                else:
                    self.coincide(_prim_signed(_mul(_mul(inv(Ub), x0), Ua)), ra, rb)
            if not stabs:
                return
            items = []
            for x0, frm, to in stabs:
                ra, Ua = self.find(frm)
                rb, Ub = self.find(to)
                if ra != rb:
                    self.queue.append((x0, frm, to))
                    continue
                x = _prim_signed(_mul(_mul(inv(Ub), x0), Ua))
                if is_id(x):
                    continue
                C = self.to_frame(ra, x)
                ln = block_length(normal_blocks(C if _det(C) == 1 else _prim_signed(_mul(C, J))))
                items.append((ln, C, ra))
            items.sort(key=lambda it: it[0])
            for _, C, k in items:
                if monotonic() > self.deadline:
                    raise _OrbitBudget('deadline')
                if self.dead[k] is not None:
                    self.queue.append((_prim_signed(_mul(_mul(self.H[k], C), self.Hi[k])), k, k))
                    continue
                if self.P[k].add(C, True):
                    self.changes += 1
                    if self.P[k].F.size > self.max_graph // 4 and sum(P.F.size for P in self.P) > self.max_graph:
                        raise _OrbitBudget('Stallings graphs too large')
            if not self.queue:
                return

    def coincide(self, x, a0, b0):
        a, b, u = a0, b0, x
        inv = lambda A: _prim_signed(_adj(A))
        if b < a:
            a, b, u = b, a, inv(u)
        self.dead[b] = (a, u)
        self.changes += 1
        ui = inv(u)
        if self.P[b].F.size > self.max_basis_graph:
            raise _OrbitBudget('stabilizer too large for basis')
        for C in self.P[b].basis() + self.P[b].deferred:
            y = _prim_signed(_mul(_mul(_mul(_mul(ui, self.H[b]), C), self.Hi[b]), u))
            self.queue.append((y, a, a))
        for i, T in enumerate(self.Ts):
            for t in range(T.q):
                W = self.wit[b][i][t]
                if W is None:
                    continue
                t2 = self.index(a, i, T.act(ui, self.neighbour(b, i, t)[i]))
                W2 = self.wit[a][i][t2]
                if W2 is None:
                    self.wit[a][i][t2] = (_prim_signed(_mul(ui, W[0])), W[1])
                else:
                    self.queue.append((_prim_signed(_mul(_mul(inv(W2[0]), ui), W[0])), W[1], W2[1]))

    def live(self):
        return [k for k in range(len(self.reps)) if self.dead[k] is None]

    def lift_relation(self, k, gamma, define):
        y = (1, 0, 0, 1)
        cur = k
        target = self.act(gamma, self.reps[k])
        inv = lambda A: _prim_signed(_adj(A))
        for i, T in enumerate(self.Ts):
            here = self.act(y, self.reps[cur])
            path = T.path(here[i], target[i])
            for s in range(1, len(path)):
                t = self.index(cur, i, T.act(inv(y), path[s]))
                W = self.get_wit(cur, i, t, define)
                if W is None:
                    return False
                y = _prim_signed(_mul(y, W[0]))
                cur = W[1]
                if any(abs(c).bit_length() > self.BIG_BITS for c in y):
                    raise _OrbitBudget('matrix entries too large')
        self.relate(_prim_signed(_mul(inv(y), gamma)), k, cur)
        return True

    def rules(self, k, define, no_A=False):
        inv = lambda A: _prim_signed(_adj(A))
        for i, T in enumerate(self.Ts):
            if monotonic() > self.deadline:
                raise _OrbitBudget('deadline')
            q, p = T.q, self.primes[i]
            skip_A = no_A or self.P[k].F.size > self.max_basis_graph
            if skip_A and not no_A:
                self.incomplete = True
            for C in ([] if skip_A else self.P[k].basis()):
                s = _prim_signed(_mul(_mul(self.H[k], C), self.Hi[k]))
                for t in range(q):
                    W1 = self.get_wit(k, i, t, define)
                    W2 = self.get_wit(k, i, _line_act(C, t, p), define)
                    if W1 and W2:
                        self.relate(_prim_signed(_mul(_mul(inv(W2[0]), s), W1[0])), W1[1], W2[1])
            for t in range(q):
                W = self.get_wit(k, i, t, define)
                if W is None:
                    continue
                t2 = self.index(W[1], i, T.act(inv(W[0]), self.reps[k][i]))
                W2 = self.get_wit(W[1], i, t2, define)
                if W2 is not None:
                    self.relate(_prim_signed(_mul(W[0], W2[0])), W2[1], k)
            for i2 in range(i + 1, self.nT):
                for t in range(q):
                    for t2 in range(self.Ts[i2].q):
                        c = list(self.reps[k])
                        c[i] = self.neighbour(k, i, t)[i]
                        c[i2] = self.neighbour(k, i2, t2)[i2]

                        def route(ia, ta, ib):
                            W = self.get_wit(k, ia, ta, define)
                            if W is None:
                                return None
                            tb = self.index(W[1], ib, self.Ts[ib].act(inv(W[0]), c[ib]))
                            W2 = self.get_wit(W[1], ib, tb, define)
                            return (_prim_signed(_mul(W[0], W2[0])), W2[1]) if W2 else None

                        R1 = route(i, t, i2)
                        R2 = route(i2, t2, i)
                        if R1 and R2:
                            self.relate(_prim_signed(_mul(inv(R1[0]), R2[0])), R2[1], R1[1])
            if self.dead[k] is not None:
                return

    def propagate(self, k):
        inv = lambda A: _prim_signed(_adj(A))
        for i, T in enumerate(self.Ts):
            p, q = self.primes[i], T.q
            info = self.P[k].orbits(p)
            first = {}
            for j in range(q):
                if self.wit[k][i][j] is not None and info[j][0] not in first:
                    first[info[j][0]] = j
            for j in range(q):
                j0 = first.get(info[j][0])
                if j0 is None or j0 == j:
                    continue
                W0 = self.get_wit(k, i, j0, False)
                if W0 is None:
                    continue
                s = _prim_signed(_mul(_mul(_mul(self.H[k], info[j][1]), inv(info[j0][1])), self.Hi[k]))
                W = self.get_wit(k, i, j, False)
                if W is None:
                    self.wit[k][i][j] = (_prim_signed(_mul(s, W0[0])), W0[1])
                    self.changes += 1
                else:
                    self.relate(_prim_signed(_mul(_mul(inv(W[0]), s), W0[0])), W0[1], W[1])
                if self.dead[k] is not None:
                    return

    def uncovered(self):
        out = []
        for k in self.live():
            for i, T in enumerate(self.Ts):
                p, q = self.primes[i], T.q
                info = self.P[k].orbits(p)
                seen = {info[j][0] for j in range(q) if self.wit[k][i][j] is not None}
                roots = set()
                for j in range(q):
                    rt = info[j][0]
                    if rt not in seen and rt not in roots:
                        roots.add(rt)
                        out.append((k, i, rt))
        return out

    def define_neighbour(self, k, i, t):
        j = self.add_rep(self.neighbour(k, i, t))
        if self.wit[k][i][t] is None:
            self.wit[k][i][t] = ((1, 0, 0, 1), j)
            self.changes += 1
        if self.dead[j] is None:
            t2 = self.index(j, i, self.reps[k][i])
            if self.wit[j][i][t2] is None:
                self.wit[j][i][t2] = ((1, 0, 0, 1), k)
        return j

    def complete(self):
        return all(self.wit[k][i][t] is not None for k in self.live() for i, T in enumerate(self.Ts) for t in range(T.q))

    def stats(self):
        lv = self.live()
        groups = []
        for k in lv:
            st = self.P[k].stats()
            st['finite_group'] = self.P[k].is_finite()
            st['huge'] = self.P[k].pending_huge()
            groups.append(st)
        return {'reps': len(lv), 'defined': len(self.reps), 'groups': groups}


def _seed_from_ball(X, gens, size=50000, deadline=float('inf'), max_stab=400):
    inv = lambda A: _prim_signed(_adj(A))
    letters = []
    for g in gens:
        letters.append(g)
        letters.append(inv(g))
    ID = (1, 0, 0, 1)
    seen = {X.o: ID}
    stab = []
    frontier = [(ID, -1)]
    added, count = 0, 0
    while frontier and count < size and monotonic() < deadline:
        nxt = []
        for A, last in frontier:
            for j, lg in enumerate(letters):
                if last >= 0 and (j ^ 1) == last:
                    continue
                B = _prim_signed(_mul(A, lg))
                if any(abs(c).bit_length() > X.BIG_BITS for c in B):
                    continue
                v = X.act(B, X.o)
                C = seen.get(v)
                if C is not None:
                    stab.append(_prim_signed(_mul(inv(C), B)))
                    continue
                seen[v] = B
                count += 1
                moved, tree = 0, -1
                for i in range(X.nT):
                    if v[i] != X.o[i]:
                        moved += 1
                        tree = i
                if moved == 1 and X.Ts[tree].dist(v[tree], X.o[tree]) == 1:
                    t = X.index(0, tree, v[tree])
                    if X.wit[0][tree][t] is None:
                        X.wit[0][tree][t] = (B, 0)
                        added += 1
                nxt.append((B, j))
                if count >= size:
                    break
            if count >= size:
                break
        frontier = nxt
    J = (-1, 0, 0, 1)
    is_id = lambda A: A[1] == 0 and A[2] == 0 and A[0] == A[3]
    keyed = []
    for A in stab:
        if not is_id(A):
            ln = block_length(normal_blocks(A if _det(A) == 1 else _prim_signed(_mul(A, J))))
            keyed.append((ln, A))
    keyed.sort(key=lambda x: x[0])
    for _, A in keyed[:max_stab]:
        if monotonic() > deadline:
            break
        if X.P[0].add(A, False):
            added += 1
    X.changes += added
    X.flush()
    return added


def _finish_orbit_out(status, X, R, t0):
    st = X.stats()
    out = {'status': status, 'verdict': None, **st, 'kernel_index': R['kernel_index'],
           'conjugated_at': R['conjugated_at'], 'ms': int(1000 * (monotonic() - t0))}
    if status == 'closed':
        if any(g['huge'] for g in st['groups']):
            out['status'] = 'huge-pending'
            return out
        finite = all(g['finite'] for g in st['groups'])
        out['verdict'] = 'sarith' if finite else 'thin'
        if finite:
            out['index'] = sum(g['index'] for g in st['groups'])
        elif all(g['finite_group'] for g in st['groups']):
            out['finite_stabilizers'] = True
    return out


def orbit_decide(mats, S, seconds=15):
    t0 = monotonic()
    deadline = t0 + seconds
    R = reduce_to_lambda(mats, S)
    if R is None:
        return {'status': 'kernel-error', 'verdict': None, 'ms': int(1000 * (monotonic() - t0))}
    primes = sorted(int(p) for p in S)
    gens = R['gens']
    inv = lambda A: _prim_signed(_adj(A))
    all_g = [x for g in gens for x in (g, inv(g))]
    X = OrbitComplex(primes, gens, deadline)
    status = 'budget'
    try:
        X.add_rep(X.o)
        nxt = 0
        while True:
            if monotonic() > deadline:
                break
            if nxt < len(X.reps):
                k = nxt
                nxt += 1
                if X.dead[k] is not None:
                    continue
                for g in all_g:
                    X.lift_relation(k, g, True)
                    X.flush()
                    if X.dead[k] is not None:
                        break
                if X.dead[k] is None:
                    X.rules(k, False)
                    X.flush()
                continue
            before = X.changes
            X.incomplete = False
            for k in X.live():
                if X.dead[k] is None:
                    X.rules(k, True)
                    X.flush()
            for g in gens:
                X.lift_relation(0, g, True)
                X.flush()
            if X.changes == before and not X.incomplete and nxt >= len(X.reps) and X.complete():
                added = sum(X.P[k].undefer() for k in X.live())
                if sum(P.F.size for P in X.P) > X.max_graph:
                    raise _OrbitBudget('Stallings graph too large')
                if not added:
                    status = 'closed'
                    break
                X.changes += added
    except _OrbitBudget:
        pass
    return _finish_orbit_out(status, X, R, t0)


def orbit_fold_decide(mats, S, seconds=15, ball=50000):
    t0 = monotonic()
    deadline = t0 + seconds
    R = reduce_to_lambda(mats, S)
    if R is None:
        return {'status': 'kernel-error', 'verdict': None, 'ms': int(1000 * (monotonic() - t0))}
    primes = sorted(int(p) for p in S)
    gens = R['gens']
    inv = lambda A: _prim_signed(_adj(A))
    all_g = [x for g in gens for x in (g, inv(g))]
    X = OrbitComplex(primes, gens, deadline)
    status = 'budget'

    def fold_loop():
        while True:
            if monotonic() > deadline:
                raise _OrbitBudget('deadline')
            before = X.changes
            for k in X.live():
                if X.dead[k] is not None:
                    continue
                X.propagate(k)
                X.flush()
                if X.dead[k] is not None:
                    continue
                X.rules(k, False, no_A=True)
                X.flush()
                if X.dead[k] is None:
                    for g in all_g:
                        X.lift_relation(k, g, False)
                        X.flush()
                        if X.dead[k] is not None:
                            break
            for g in gens:
                X.lift_relation(0, g, False)
                X.flush()
            if X.changes == before:
                return

    try:
        X.add_rep(X.o)
        if ball:
            _seed_from_ball(X, gens, size=ball, deadline=t0 + 0.25 * seconds)
        for g in all_g:
            X.lift_relation(0, g, True)
            X.flush()
        while True:
            fold_loop()
            open_orbs = X.uncovered()
            if not open_orbs:
                break
            k, i, t = open_orbs[0]
            if X.dead[k] is None and X.wit[k][i][t] is None:
                X.define_neighbour(k, i, t)
            X.flush()
        while True:
            if monotonic() > deadline:
                break
            before = X.changes
            X.incomplete = False
            for k in X.live():
                if X.dead[k] is not None:
                    continue
                X.propagate(k)
                X.flush()
                if X.dead[k] is None:
                    X.rules(k, True)
                    X.flush()
            for g in gens:
                X.lift_relation(0, g, True)
                X.flush()
            if X.changes == before and not X.incomplete and X.complete():
                added = sum(X.P[k].undefer() for k in X.live())
                if sum(P.F.size for P in X.P) > X.max_graph:
                    raise _OrbitBudget('Stallings graph too large')
                if not added:
                    status = 'closed'
                    break
                X.changes += added
    except _OrbitBudget:
        pass
    return _finish_orbit_out(status, X, R, t0)


def orbit_decide_auto(mats, S, seconds=16):
    a = orbit_decide(mats, S, seconds=seconds * 0.5)
    if a['status'] in ('closed', 'kernel-error'):
        a['strategy'] = 'hlt'
        return a
    rem = max(seconds * 0.5, seconds - a['ms'] / 1000.0)
    b = orbit_fold_decide(mats, S, seconds=rem, ball=50000)
    if b['status'] == 'closed':
        b['strategy'] = 'hlt+fold'
        return b
    a['strategy'] = 'hlt+fold'
    return a


# ── Congruence closure & congruence-targeted stabilizer (congStab.js + congruence.js) ──

def _det_class(M, S):
    d = _det(M)
    c = 1 if d < 0 else 0
    d = abs(d)
    for i, p in enumerate(S):
        v = 0
        while d % p == 0:
            d //= p
            v += 1
        if v & 1:
            c |= 2 << i
    return c


def kernel_zero(gens, S):
    S = [int(p) for p in S]
    ID = (1, 0, 0, 1)
    reps = {0: ID}
    queue = [0]
    qi = 0
    while qi < len(queue):
        c = queue[qi]
        qi += 1
        for g in gens:
            d = c ^ _det_class(g, S)
            if d not in reps:
                reps[d] = _prim(_mul(reps[c], g))
                queue.append(d)
    out, seen = [], set()
    for c, t in reps.items():
        for g in gens:
            d = c ^ _det_class(g, S)
            x = _prim(_mul(_mul(t, g), _adj(reps[d])))
            if x in seen or (x[1] == 0 and x[2] == 0 and x[0] == x[3]):
                continue
            seen.add(x)
            d2 = _det(x)
            if d2 < 0:
                raise ValueError('negative det in Γ₀')
            u = 1
            for p in S:
                v = 0
                while d2 % p == 0:
                    d2 //= p
                    v += 1
                if v & 1:
                    raise ValueError('odd valuation in Γ₀')
                u *= p ** (v // 2)
            if d2 != 1:
                raise ValueError('det not an S-unit')
            out.append((x, u))
    return out, len(reps), reps


def _prime_of(q):
    d = 2
    while d * d <= q:
        if q % d == 0:
            return d
        d += 1
    return q


def _sl_order(q):
    if q == 1:
        return 1
    p = _prime_of(q)
    return ((q // p) ** 3) * p * (p * p - 1)


def _product_order(gens, qs, cap, deadline):
    R = len(qs)
    if R == 0:
        return 1
    ID = tuple(v for q in qs for v in (1 % q, 0, 0, 1 % q))

    def mul(x, y):
        z = []
        for l, q in enumerate(qs):
            o = 4 * l
            z.extend((
                (x[o] * y[o] + x[o + 1] * y[o + 2]) % q,
                (x[o] * y[o + 1] + x[o + 1] * y[o + 3]) % q,
                (x[o + 2] * y[o] + x[o + 3] * y[o + 2]) % q,
                (x[o + 2] * y[o + 1] + x[o + 3] * y[o + 3]) % q,
            ))
        return tuple(z)

    def mul_inv(x, y):
        z = []
        for l, q in enumerate(qs):
            o = 4 * l
            v0, v1, v2, v3 = y[o + 3], (q - y[o + 1]) % q, (q - y[o + 2]) % q, y[o]
            z.extend((
                (x[o] * v0 + x[o + 1] * v2) % q,
                (x[o] * v1 + x[o + 1] * v3) % q,
                (x[o + 2] * v0 + x[o + 3] * v2) % q,
                (x[o + 2] * v1 + x[o + 3] * v3) % q,
            ))
        return tuple(z)

    lv = [{'orbit': {ID[4 * l:4 * l + 4]: 0}, 'trans': [ID], 'gens': []} for l in range(R)]
    ticks = [0]

    def sift(x, L):
        for l in range(L, R):
            i = lv[l]['orbit'].get(x[4 * l:4 * l + 4])
            if i is None:
                return x, l
            if i:
                x = mul_inv(x, lv[l]['trans'][i])
        return None

    def add_gen(L, g):
        S = lv[L]
        S['gens'].append(g)

        def edge(i, s):
            ticks[0] += 1
            if (ticks[0] & 4095) == 0 and monotonic() > deadline:
                raise TimeoutError()
            y = mul(S['trans'][i], s)
            k = y[4 * L:4 * L + 4]
            j = S['orbit'].get(k)
            if j is None:
                if len(S['trans']) >= cap:
                    raise TimeoutError()
                S['orbit'][k] = len(S['trans'])
                S['trans'].append(y)
            elif L + 1 < R:
                r = sift(mul_inv(y, S['trans'][j]), L + 1)
                if r is not None:
                    rx, rl = r
                    for jj in range(rl, L, -1):
                        add_gen(jj, rx)

        n0 = len(S['trans'])
        for i in range(n0):
            edge(i, g)
        i = n0
        while i < len(S['trans']):
            for s in list(S['gens']):
                edge(i, s)
            i += 1

    try:
        for g in gens:
            fg = tuple(v for m in g for v in m)
            r = sift(fg, 0)
            if r is not None:
                rx, rl = r
                for j in range(rl, -1, -1):
                    add_gen(j, rx)
    except TimeoutError:
        return None
    prod = 1
    for l in lv:
        prod *= len(l['trans'])
    return prod


def congruence_index(mats, S, levels, cap=4_000_000, seconds=20):
    S = [int(p) for p in S]
    K_gens, K_classes, _ = kernel_zero(mats, S)
    N = 1
    for q in levels:
        N *= q
    if N <= 2:
        im = 1
    else:
        qs = sorted(levels, key=_sl_order, reverse=True)
        lift = [tuple(tuple((x % q) * pow(u % q, -1, q) % q for x in M) for q in qs) for M, u in K_gens]
        lift.append(tuple((q - 1, 0, 0, q - 1) for q in qs))
        order = _product_order(lift, qs, cap, monotonic() + seconds)
        if order is None:
            return None
        im = order // 2
    ambient = 1
    for q in levels:
        ambient *= _sl_order(q)
    if N > 2:
        ambient //= 2
    class_factor = (2 ** (len(S) + 1)) // K_classes
    return class_factor * (ambient // im)


def _state_ops(levels, S):
    def norm(m, q):
        e = [x % q for x in m]
        f = next(x for x in e if math.gcd(x, q) == 1)
        s = pow(f, -1, q)
        return tuple((x * s) % q for x in e)

    def cls(M):
        d = _det(M)
        c = 1 if d < 0 else 0
        d = abs(d)
        for i, p in enumerate(S):
            v = 0
            while d % p == 0:
                d //= p
                v += 1
            if v & 1:
                c |= 2 << i
        return c

    def of(M):
        return (tuple(norm(M, q) for q in levels), cls(M))

    def mulS(X, Y):
        ms = tuple(norm((
            a[0]*b[0] + a[1]*b[2], a[0]*b[1] + a[1]*b[3],
            a[2]*b[0] + a[3]*b[2], a[2]*b[1] + a[3]*b[3]
        ), q) for a, b, q in zip(X[0], Y[0], levels))
        return (ms, X[1] ^ Y[1])

    def invS(X):
        ms = tuple(norm((m[3], -m[1], -m[2], m[0]), q) for m, q in zip(X[0], levels))
        return (ms, X[1])

    return of, mulS, invS


def _image_of(ops, gens, cap=4_000_000, deadline=float('inf')):
    of, mulS, _ = ops
    all_g = [of(g) for g in gens] + [of(_adj(g)) for g in gens]
    one = of((1, 0, 0, 1))
    seen = {one}
    queue = [one]
    head = 0
    while head < len(queue):
        if (head & 1023) == 0 and monotonic() > deadline:
            return None
        x = queue[head]
        head += 1
        for h in all_g:
            y = mulS(x, h)
            if y not in seen:
                if len(seen) >= cap:
                    return None
                seen.add(y)
                queue.append(y)
    return seen, queue


def _p1_orbit_size(gens, l):
    all_m = [tuple(x % l for x in M) for M in gens] + [tuple(x % l for x in _adj(M)) for M in gens]

    def act(m, pt):
        x, y = (1, 0) if pt == l else (pt, 1)
        nx, ny = (m[0]*x + m[1]*y) % l, (m[2]*x + m[3]*y) % l
        if ny == 0:
            return -1 if nx == 0 else l
        return (nx * pow(ny, -1, l)) % l

    seen = [False] * (l + 1)
    seen[0] = True
    q = [0]
    cnt = 1
    while q:
        pt = q.pop()
        for m in all_m:
            np = act(m, pt)
            if np >= 0 and not seen[np]:
                seen[np] = True
                cnt += 1
                q.append(np)
    return cnt


def scan_deficient_levels(gens, S, cap=2_000_000, max_prime=180, deadline=float('inf')):
    out = []
    s_set = set(S)
    pgl_order = lambda l, k: (l ** (3 * k - 2)) * (l * l - 1)

    for l in range(2, max_prime):
        if monotonic() > deadline:
            break
        if l in s_set or any(l % d == 0 for d in range(2, int(l ** 0.5) + 1)):
            continue
        if l == 2:
            expect = 6
        else:
            classes = {pow(_det(g) % l, (l - 1) // 2, l) for g in gens}
            expect = ((l * (l * l - 1)) // 2) * (2 if (len(classes) == 2 or (l - 1) in classes) else 1)
        im_size = expect
        if l <= 7:
            im = _image_of(_state_ops([l], []), gens, cap, deadline)
            if im is None:
                continue
            im_size = len(im[0])
        else:
            orb = _p1_orbit_size(gens, l)
            dickson_cap = max(121, 2 * (l + 1) + 1)
            probe = _image_of(_state_ops([l], []), gens, dickson_cap, deadline)
            if probe is not None:
                im_size = len(probe[0])
            elif orb < l + 1:
                im = _image_of(_state_ops([l], []), gens, min(cap, l * (l + 1) * 2 + 10), deadline)
                if im is None:
                    continue
                im_size = len(im[0])
        if im_size >= expect:
            if l <= 5 and pgl_order(l, 2) <= cap and monotonic() < deadline:
                im2 = _image_of(_state_ops([l * l], []), gens, cap, deadline)
                expect2 = expect * l * l * l
                if im2 is not None and len(im2[0]) < expect2:
                    k = 2
                    idx = pgl_order(l, 2) // len(im2[0])
                    while pgl_order(l, k + 1) // idx <= cap and monotonic() < deadline:
                        imk = _image_of(_state_ops([l ** (k + 1)], []), gens, cap, deadline)
                        if imk is None:
                            break
                        ik = pgl_order(l, k + 1) // len(imk[0])
                        if ik <= idx:
                            break
                        k += 1
                        idx = ik
                    out.append(l ** k)
            continue
        k = 1
        idx = pgl_order(l, 1) // im_size
        while pgl_order(l, k + 1) // idx <= cap and monotonic() < deadline:
            imk = _image_of(_state_ops([l ** (k + 1)], []), gens, cap, deadline)
            if imk is None:
                break
            ik = pgl_order(l, k + 1) // len(imk[0])
            if ik <= idx:
                break
            k += 1
            idx = ik
        out.append(l ** k)
    return out


def delta_stabilizer_basis(gens, S, levels=None, max_cosets=250_000, cap=4_000_000, deadline=float('inf')):
    Sn = [int(p) for p in S]
    lv = list(levels) if levels else scan_deficient_levels(gens, Sn, cap=cap, deadline=deadline)
    ops = _state_ops(lv, Sn)
    of, mulS, invS = ops
    im = _image_of(ops, gens, cap, deadline)
    if im is None:
        return {'error': 'congruence image too large'}
    im_set, im_list = im
    P = ((0, -1, 1, 0), (1, 1, 0, 1), (1, 0, 0, -1))
    Ps = [of(m) for m in P]
    ONE = (1, 0, 0, 1)
    reps = [of(ONE)]
    trans = [ONE]
    rep_inv = [invS(reps[0])]
    coset_of = None

    def register_coset(j):
        r = reps[j]
        for h in im_list:
            coset_of[mulS(r, h)] = j

    def find_coset(y):
        if coset_of is not None:
            return coset_of.get(y, -1)
        for j, ri in enumerate(rep_inv):
            if mulS(ri, y) in im_set:
                return j
        return -1

    H = SubPGL2Z()
    is_id = lambda A: A[1] == 0 and A[2] == 0 and A[0] == A[3]
    i = 0
    while i < len(reps):
        if (i & 63) == 0 and monotonic() > deadline:
            return {'error': 'time limit in Δ_o coset action'}
        for a in range(3):
            y = mulS(Ps[a], reps[i])
            j = find_coset(y)
            gt = _prim(_mul(P[a], trans[i]))
            if j < 0:
                if len(reps) >= max_cosets:
                    return {'error': 'Δ_o index too large'}
                j = len(reps)
                reps.append(y)
                rep_inv.append(invS(y))
                trans.append(gt)
                if coset_of is not None:
                    if len(coset_of) + len(im_list) > 3_500_000:
                        coset_of = None
                    else:
                        register_coset(j)
                elif len(reps) > 128 and len(reps) * len(im_list) <= 3_500_000 and len(im_list) <= 200_000:
                    coset_of = {}
                    for jj in range(len(reps)):
                        register_coset(jj)
                continue
            h = _prim(_mul(_adj(trans[j]), gt))
            if not is_id(h):
                H.add(h, True)
        i += 1
    while H.undefer():
        if monotonic() > deadline:
            return {'error': 'time limit folding Δ_o'}
    st = H.stats()
    if not st['finite'] or H.pending_huge():
        return {'error': 'Δ_o did not close to finite index'}
    return {'levels': lv, 'delta_index': st['index'], 'basis': H.basis(), 'graph': H}


def _reduced_ball_int(gens, max_elements=65000, deadline=float('inf')):
    ONE = (1, 0, 0, 1)
    letters, inv_idx, names = [], [], []
    for i, g in enumerate(gens):
        k = len(letters)
        if g[0] + g[3] == 0:
            letters.append(_prim_signed(g))
            inv_idx.append(k)
            names.append(i + 1)
        else:
            letters.append(_prim_signed(g))
            letters.append(_prim_signed(_adj(g)))
            inv_idx.extend((k + 1, k))
            names.extend((i + 1, -(i + 1)))
    out = {_prim_signed(ONE): (ONE, (), -1)}
    queue = [(ONE, (), -1)]
    head = 0
    while head < len(queue) and len(out) < max_elements:
        if (head & 511) == 0 and monotonic() > deadline:
            break
        curM, curW, last = queue[head]
        head += 1
        for l, lg in enumerate(letters):
            if last >= 0 and l == inv_idx[last]:
                continue
            M = _prim_signed(_mul(curM, lg))
            if M not in out:
                ent = (M, curW + (names[l],), l)
                out[M] = ent
                queue.append(ent)
                if len(out) >= max_elements:
                    break
    return out


def certify_congruence_stabilizer(mats, S, levels=None, stab_words=(), seconds=8.0, ball_elements=65000):
    t0 = monotonic()
    deadline = t0 + seconds
    if not S:
        return {'ok': False, 'reason': 'S is empty', 'ms': 0}
    R = reduce_to_lambda(mats, S)
    if R is None:
        return {'ok': False, 'reason': 'cannot reduce into PGL₂(ℤ[1/S])', 'ms': int(1000 * (monotonic() - t0))}
    frame_gens = [_prim_signed(g) for g in R['gens']]
    C, Ci = R['C'], _adj(R['C'])
    orig_mats = [_prim_signed(m) for m in mats]
    is_id = lambda A: A[1] == 0 and A[2] == 0 and A[0] == A[3]

    def eval_list(ms, w):
        A = (1, 0, 0, 1)
        for x in w:
            A = _prim_signed(_mul(A, ms[x - 1] if x > 0 else _adj(ms[-x - 1])))
        return A

    H = SubPGL2Z()
    seeds = []
    used = 0
    for w in stab_words:
        M = _prim_signed(_mul(_mul(Ci, eval_list(orig_mats, w)), C))
        if abs(_det(M)) == 1 and not is_id(M):
            if H.add(M, True):
                used += 1
            if len(seeds) < 120:
                seeds.append((M, ()))
    while H.undefer():
        if monotonic() > deadline:
            return {'ok': False, 'reason': 'time limit folding stabilizer', 'ms': int(1000 * (monotonic() - t0))}
    st0 = H.stats()
    if st0['finite'] and not H.pending_huge():
        return {'ok': True, 'method': 'stallings', 'stab_index': st0['index'],
                'kernel_index': R['kernel_index'], 'conjugated': bool(R['conjugated_at']),
                'used': used, 'ms': int(1000 * (monotonic() - t0))}

    if monotonic() > deadline:
        return {'ok': False, 'reason': 'out of time', 'ms': int(1000 * (monotonic() - t0))}
    D = delta_stabilizer_basis(frame_gens, S, levels=levels, deadline=t0 + min(seconds * 0.45, 6.0))
    if 'error' in D:
        return {'ok': False, 'reason': D['error'], 'ms': int(1000 * (monotonic() - t0))}
    missing = sorted((g for g in D['basis'] if not H.has(g)), key=lambda a: sum(x * x for x in a))
    if not missing:
        st = H.stats()
        if st['finite'] and not H.pending_huge():
            return {'ok': True, 'method': 'stallings', 'stab_index': st['index'], 'delta_index': D['delta_index'],
                    'levels': D['levels'], 'kernel_index': R['kernel_index'],
                    'conjugated': bool(R['conjugated_at']), 'used': used, 'ms': int(1000 * (monotonic() - t0))}

    def accept_word(w, targetM):
        nonlocal used
        if not w:
            return False
        chk = eval_list(frame_gens, w)
        if abs(_det(chk)) != 1 or is_id(chk) or chk != _prim_signed(targetM):
            return False
        if H.add(chk, True):
            used += 1
        if len(seeds) < 160:
            seeds.append((chk, w))
        return True

    B = _reduced_ball_int(frame_gens, max_elements=ball_elements, deadline=t0 + min(seconds * 0.7, 5.0))
    for M, w, _ in B.values():
        if abs(_det(M)) == 1 and not is_id(M):
            if H.add(M, True):
                used += 1
            if len(seeds) < 160:
                seeds.append((M, w))
    while H.undefer():
        if monotonic() > deadline:
            break
    st = H.stats()
    if st['finite'] and not H.pending_huge():
        return {'ok': True, 'method': 'congruence-mitm', 'stab_index': st['index'], 'delta_index': D['delta_index'],
                'levels': D['levels'], 'kernel_index': R['kernel_index'],
                'conjugated': bool(R['conjugated_at']), 'used': used, 'ms': int(1000 * (monotonic() - t0))}

    still_missing = []
    for M in missing:
        if monotonic() > deadline:
            still_missing.append(M)
            continue
        if H.has(M):
            continue
        w = None
        t_sig = _prim_signed(M)
        for V, wv, _ in B.values():
            hit = B.get(_prim_signed(_mul(t_sig, _adj(V))))
            if hit is not None:
                w = hit[1] + wv
                break
        if accept_word(w, M):
            while H.undefer():
                if monotonic() > deadline:
                    break
            st = H.stats()
            if st['finite'] and not H.pending_huge():
                return {'ok': True, 'method': 'congruence-mitm', 'stab_index': st['index'], 'delta_index': D['delta_index'],
                        'levels': D['levels'], 'kernel_index': R['kernel_index'],
                        'conjugated': bool(R['conjugated_at']), 'used': used, 'ms': int(1000 * (monotonic() - t0))}
        else:
            still_missing.append(M)

    rem_sec = max(0.2, deadline - monotonic())
    if still_missing and monotonic() < deadline:
        batch = [M for M in still_missing if not H.has(M)][:64]
        if batch:
            found = beam_words(frame_gens, batch, seconds=rem_sec, beam_width=2500, flash_size=60, seeds=seeds)
            for w, M in zip(found, batch):
                accept_word(w, M)
            while H.undefer():
                if monotonic() > deadline:
                    break
            st = H.stats()
            if st['finite'] and not H.pending_huge():
                return {'ok': True, 'method': 'congruence-mitm', 'stab_index': st['index'], 'delta_index': D['delta_index'],
                        'levels': D['levels'], 'kernel_index': R['kernel_index'],
                        'conjugated': bool(R['conjugated_at']), 'used': used, 'ms': int(1000 * (monotonic() - t0))}

    return {'ok': False, 'reason': f"found {used} generators of Δ_o (index {D['delta_index']}), not yet finite index",
            'levels': D['levels'], 'delta_index': D['delta_index'], 'ms': int(1000 * (monotonic() - t0))}


# ── Exact Thin-Group Certificates over ℚ (thinCert.js) ──

_R_INF = ('inf',)


def _rat(n, d=1):
    if d == 0:
        return _R_INF
    if n == 0:
        return (0, 1)
    if d < 0:
        n, d = -n, -d
    g = math.gcd(abs(n), d)
    return (n // g, d // g)


def _r_lt(a, b): return a[0] * b[1] < b[0] * a[1]
def _r_le(a, b): return a[0] * b[1] <= b[0] * a[1]
def _r_sub(a, b): return _rat(a[0] * b[1] - b[0] * a[1], a[1] * b[1])
def _r_float(a): return float('inf') if a == _R_INF else a[0] / a[1]


def _mobius(M, x):
    a, b, c, d = M
    if x == _R_INF:
        return _R_INF if c == 0 else _rat(a, c)
    return _rat(a * x[0] + b * x[1], c * x[0] + d * x[1])


def _approx_rat(x, den=1024):
    return _rat(round(x * den), den)


def _order_key(base, t):
    if base == _R_INF:
        return t
    if t == _R_INF:
        return (0, 1)
    num = t[0] * base[1] - base[0] * t[1]
    den = t[1] * base[1]
    if num == 0:
        return _R_INF
    if num < 0:
        return (den, -num)
    return (-den, num)


def _in_closed_arc(arc, t):
    P, Q = arc
    return t == P or t == Q or _r_lt(_order_key(P, t), _order_key(P, Q))


def _in_open_arc(arc, t):
    P, Q = arc
    return t != P and t != Q and _r_lt(_order_key(P, t), _order_key(P, Q))


def _arc_subset(A, B):
    a1, a2 = A
    P, Q = B
    if P == Q or a1 == a2:
        return False
    if a1 == P and a2 == Q:
        return True
    if a1 == Q or a2 == P:
        return False
    if not _in_closed_arc(B, a1) or not _in_closed_arc(B, a2):
        return False
    if a1 == P or a2 == Q:
        return True
    return _r_lt(_order_key(P, a1), _order_key(P, a2))


def _arc_strictly_inside(A, B):
    return _in_open_arc(B, A[0]) and _in_open_arc(B, A[1]) and _arc_subset(A, B)


def _arcs_disjoint(A, B):
    return _arc_subset(A, (B[1], B[0]))


def _arc_image(M, arc):
    u, v = _mobius(M, arc[0]), _mobius(M, arc[1])
    return (u, v) if _det(M) > 0 else (v, u)


def _mpow(M, e):
    if e < 0:
        M, e = _prim_signed(_adj(M)), -e
    r = (1, 0, 0, 1)
    b = _prim_signed(M)
    while e > 0:
        if e & 1:
            r = _prim_signed(_mul(r, b))
        e >>= 1
        if e:
            b = _prim_signed(_mul(b, b))
    return r


def _involution_pairs(mats):
    if len(mats) != 2:
        return []
    G1, G2 = mats
    inv = lambda A: _prim_signed(_adj(A))
    is_sc = lambda A: A[1] == 0 and A[2] == 0 and A[0] == A[3]
    base = [
        (G1, G2, (1,), (2,)),
        (G2, G1, (2,), (1,)),
        (_prim_signed(_mul(G1, G2)), G2, (1, 2), (2,)),
        (_prim_signed(_mul(inv(G1), G2)), G2, (-1, 2), (2,)),
        (_prim_signed(_mul(G2, G1)), G1, (2, 1), (1,)),
        (_prim_signed(_mul(inv(G2), G1)), G1, (-2, 1), (1,)),
        (G1, _prim_signed(_mul(G1, G2)), (1,), (1, 2)),
        (G2, _prim_signed(_mul(G2, G1)), (2,), (2, 1)),
    ]
    out, seen = [], set()
    for A, w, wA, wW in base:
        if is_sc(w) or (w[0] + w[3]) != 0 or is_sc(A):
            continue
        for c in ((A, w, wA, wW), (_prim_signed(_mul(A, w)), w, free_reduce(wA + wW), wW)):
            k = (_prim_signed(c[0]), _prim_signed(c[1]))
            if k not in seen:
                seen.add(k)
                out.append(c)
    return out


def _real_fixed_points(M):
    a, b, c, d = M
    D = (a - d) * (a - d) + 4 * b * c
    if D <= 0:
        return None
    sD = math.sqrt(D)
    if c != 0:
        r1 = (a - d + sD) / (2 * c)
        r2 = (a - d - sD) / (2 * c)
    else:
        r1 = float('inf')
        r2 = b / (d - a)
    step = lambda x: (a / c if c != 0 else float('inf')) if math.isinf(x) else (a * x + b) / (c * x + d)
    eps = min(0.01, 0.1 * abs(r1 - r2)) if (math.isfinite(r1) and math.isfinite(r2)) else 0.01
    probe = r1 + eps if math.isfinite(r1) else 1e5
    img = step(probe)
    d1 = abs(img - r1) if math.isfinite(r1) else 1.0 / max(1.0, abs(img))
    d0 = eps if math.isfinite(r1) else 1e-5
    return (r1, r2) if d1 < d0 else (r2, r1)  # (att, rep)


def _vp_rat(x, p):
    if x == _R_INF:
        return -10**9
    if x[0] == 0:
        return 10**9
    return _vpi(x[0], p) - _vpi(x[1], p)


def _canon_padic(x, k, p):
    v = _vp_rat(x, p)
    if v >= k:
        return (0, 1)
    u = _rat(x[0], x[1] * (p ** v)) if v >= 0 else _rat(x[0] * (p ** (-v)), x[1])
    m = p ** (k - v)
    r = (u[0] * pow(u[1], -1, m)) % m
    return _rat(r * (p ** v), 1) if v >= 0 else _rat(r, p ** (-v))


def _ball_in_ball(b1, b2, p):
    return b1[2] >= b2[2] and _vp_rat(_r_sub(b1[1], b2[1]), p) >= b2[2]


def _balls_meet(b1, b2, p):
    return _vp_rat(_r_sub(b1[1], b2[1]), p) >= min(b1[2], b2[2])


def _disk_subset(D1, D2, p):
    if D2[0] == 'all':
        return True
    if D1[0] == 'all':
        return False
    if D1[0] == 'ball' and D2[0] == 'ball':
        return _ball_in_ball(D1, D2, p)
    if D1[0] == 'ball' and D2[0] == 'co':
        return not _balls_meet(D1, ('ball', D2[1], D2[2]), p)
    if D1[0] == 'co' and D2[0] == 'co':
        return _ball_in_ball(('ball', D2[1], D2[2]), ('ball', D1[1], D1[2]), p)
    return False


def _disks_meet(D1, D2, p):
    if D1[0] == 'all' or D2[0] == 'all':
        return True
    if D1[0] == 'co' and D2[0] == 'co':
        return True
    if D1[0] == 'ball' and D2[0] == 'ball':
        return _balls_meet(D1, D2, p)
    b, c = (D1, D2) if D1[0] == 'ball' else (D2, D1)
    return not _ball_in_ball(b, ('ball', c[1], c[2]), p)


def _disk_image(g, D, p):
    if D[0] == 'all':
        return D
    if D[0] == 'co':
        im = _disk_image(g, ('ball', D[1], D[2]), p)
        return ('co', im[1], im[2]) if im[0] == 'ball' else (('ball', im[1], im[2]) if im[0] == 'co' else ('all',))
    _, _, c, d = g
    pole = _R_INF if c == 0 else _rat(-d, c)
    pole_in = pole != _R_INF and _vp_rat(_r_sub(pole, D[1]), p) >= D[2]
    if not pole_in:
        gx = _mobius(g, D[1])
        den_val = _vp_rat(_rat(c * D[1][0] + d * D[1][1], D[1][1]), p)
        r = D[2] + _vpi(_det(g), p) - 2 * den_val
        return ('ball', _canon_padic(gx, r, p), r)
    tinv = _prim_signed((D[1][0], D[1][1], D[1][1], 0))
    h = _mul(g, tinv)
    inner = _disk_image(h, ('ball', (0, 1), 1 - D[2]), p)
    return ('co', inner[1], inner[2]) if inner[0] == 'ball' else (('ball', inner[1], inner[2]) if inner[0] == 'co' else ('all',))


def _round_disk(D, p, depth):
    if D[0] == 'all':
        return D
    vx = 10**9 if D[1][0] == 0 else _vp_rat(D[1], p)
    if D[0] == 'ball':
        if D[2] < -depth:
            return ('all',)
        if vx < -depth and vx < D[2]:
            return ('co', (0, 1), -depth)
        if D[2] > depth:
            return ('ball', _canon_padic(D[1], depth, p), depth)
        return D
    if D[2] > depth or D[2] < -depth or (vx < -depth and vx < D[2]):
        return ('all',)
    return D


def _snap_arc(arc, grid_den, grid_max):
    def snap_down(x):
        if x == _R_INF:
            return _R_INF
        fl = _rat((x[0] * grid_den) // x[1], grid_den)
        if fl[0] < -grid_max * fl[1]:
            return _R_INF
        if fl[0] > grid_max * fl[1]:
            return (grid_max, 1)
        return fl

    def snap_up(x):
        if x == _R_INF:
            return _R_INF
        cl = _rat(-((-x[0] * grid_den) // x[1]), grid_den)
        if cl[0] > grid_max * cl[1]:
            return _R_INF
        if cl[0] < -grid_max * cl[1]:
            return (-grid_max, 1)
        return cl

    s0, s1 = snap_down(arc[0]), snap_up(arc[1])
    if s0 == s1:
        return None
    snapped = (s0, s1)
    return snapped if _arc_subset(arc, snapped) else None


def _try_adelic_pingpong(A, s, S, deadline):
    fp = _real_fixed_points(A)
    if fp is None or not (math.isfinite(fp[0]) and math.isfinite(fp[1])):
        return None
    att, rep = fp
    tree_primes = [int(p) for p in S if _vpi(_det(A), int(p)) == 0 and _vpi(_det(s), int(p)) > 0]
    if not tree_primes:
        return None

    def far_branch(p):
        col = (s[0], s[2]) if (s[0] % p or s[2] % p) else (s[1], s[3])
        if col[1] % p == 0:
            return ('co', (0, 1), 0)
        return ('ball', ((col[0] * pow(col[1], -1, p)) % p, 1), 1)

    Ainv = _prim_signed(_adj(A))
    for K in (6, 10):
        for nrad in (0.125, 0.03125):
            if monotonic() > deadline:
                return None
            rad = min(nrad, 0.2 * abs(att - rep))
            Np = (_approx_rat(att - rad, 1024), _approx_rat(att + rad, 1024))
            Nm = (_approx_rat(rep - rad, 1024), _approx_rat(rep + rad, 1024))
            if not _arcs_disjoint(Np, Nm):
                continue
            if not _arc_subset(_arc_image(A, Np), Np) or not _arc_subset(_arc_image(Ainv, Nm), Nm):
                continue
            if not _arc_subset(_arc_image(_mpow(A, K), (Nm[1], Nm[0])), Np):
                continue
            if not _arc_subset(_arc_image(_mpow(A, -K), (Np[1], Np[0])), Nm):
                continue
            avoid = lambda arc: (_arcs_disjoint(arc, Np) and _arcs_disjoint(arc, Nm)
                                 and arc[0] != Np[1] and arc[1] != Np[0] and arc[0] != Nm[1] and arc[1] != Nm[0])
            seed_disks = tuple(far_branch(p) for p in tree_primes)
            tail = [(_arc_image(s, Np), seed_disks), (_arc_image(s, Nm), seed_disks)]
            if not all(avoid(t[0]) for t in tail):
                continue
            ks = [k for k in range(-K + 1, K) if k != 0]
            Apow = {k: _mpow(A, k) for k in ks}
            depth, grid_den, grid_max = 3, 32, 16
            W = list(tail)
            queue = list(tail)
            orb_cache = {}

            def orbit_tree(disks):
                if disks in orb_cache:
                    return orb_cache[disks]
                out = []
                cur = disks
                for _ in range(512):
                    out.append(cur)
                    cur = tuple(_disk_image(A, d, p) for d, p in zip(cur, tree_primes))
                    if cur == disks:
                        s_out = [tuple(_round_disk(_disk_image(s, d, p), p, depth) for d, p in zip(td, tree_primes)) for td in out]
                        orb_cache[disks] = s_out
                        return s_out
                orb_cache[disks] = None
                return None

            failed = False
            while queue and not failed:
                if monotonic() > deadline:
                    return None
                Carc, Cdisks = queue.pop()
                cand = []
                for k in ks:
                    g = _prim_signed(_mul(s, Apow[k]))
                    cand.append((_snap_arc(_arc_image(g, Carc), grid_den, grid_max),
                                 tuple(_round_disk(_disk_image(g, d, p), p, depth) for d, p in zip(Cdisks, tree_primes))))
                orb = orbit_tree(Cdisks)
                if orb is None:
                    failed = True
                    break
                sNp, sNm = _arc_image(s, Np), _arc_image(s, Nm)
                for sDisks in orb:
                    cand.append((sNp, sDisks))
                    cand.append((sNm, sDisks))
                for Narc, Ndisks in cand:
                    if Narc is None or not avoid(Narc):
                        failed = True
                        break
                    if any(all(_disk_subset(d1, d2, p) for d1, d2, p in zip(Ndisks, Ddisks, tree_primes)) and _arc_subset(Narc, Darc)
                           for Darc, Ddisks in W):
                        continue
                    W.append((Narc, Ndisks))
                    queue.append((Narc, Ndisks))
                    if len(W) > 400:
                        failed = True
                        break
            if failed:
                continue
            disj = True
            for Carc, Cdisks in W:
                for k in ks:
                    g = Apow[k]
                    arc = _arc_image(g, Carc)
                    disks = tuple(_disk_image(g, d, p) for d, p in zip(Cdisks, tree_primes))
                    for Darc, Ddisks in W:
                        if all(_disks_meet(d1, d2, p) for d1, d2, p in zip(disks, Ddisks, tree_primes)) and not _arcs_disjoint(arc, Darc):
                            disj = False
                            break
                    if not disj:
                        break
                if not disj:
                    break
            if disj:
                return {'method': 'adelic-pingpong', 'primes': tree_primes, 'use_real': True, 'cells': len(W)}
    return None


def _try_split_adelic_pingpong(A, s, S, deadline):
    a, b, c, d = A
    if c == 0:
        fps = (_R_INF, _rat(b, d - a)) if d != a else None
    else:
        disc = (d - a) * (d - a) + 4 * b * c
        r = math.isqrt(disc) if disc >= 0 else -1
        fps = (_rat(-(d - a) + r, 2 * c), _rat(-(d - a) - r, 2 * c)) if (r >= 0 and r * r == disc) else None
    if fps is None:
        return None
    DA = _det(A)
    mult_at = lambda z: (_rat(DA, a * a) if a != 0 else None) if z == _R_INF else (_rat(DA * z[1] * z[1], (c * z[0] + d * z[1]) ** 2) if (c * z[0] + d * z[1]) != 0 else None)
    m0, m1 = mult_at(fps[0]), mult_at(fps[1])
    if m0 is None or m1 is None:
        return None
    hyp_primes = [int(p) for p in S if _vp_rat(m0, int(p)) != 0 and _vp_rat(m1, int(p)) != 0]
    real_hyp = abs(_r_float(m0)) != 1.0 and abs(_r_float(m0) - 1.0) > 1e-12 and abs(_r_float(m0) + 1.0) > 1e-12
    if not hyp_primes and not real_hyp:
        return None
    Ai = _prim_signed(_adj(A))

    def make_place(v, gden, gmax, depth):
        def image(g, x):
            if v == 0:
                return x if x == ('all',) else _arc_image(g, x)
            return _disk_image(g, x, v)

        def rnd(x):
            if v == 0:
                return x if x == ('all',) else (_snap_arc(x, gden, gmax) or ('all',))
            return _round_disk(x, v, depth)

        def subset(x, y):
            if v == 0:
                return True if y == ('all',) else (False if x == ('all',) else _arc_subset(x, y))
            return _disk_subset(x, y, v)

        def meets(x, y):
            if v == 0:
                return True if (x == ('all',) or y == ('all',)) else not _arcs_disjoint(x, y)
            return _disks_meet(x, y, v)

        def nbhd(z, sz):
            if v == 0:
                if z == _R_INF:
                    return (_rat(sz, 1), _rat(-sz, 1))
                eps = _rat(1, sz)
                return (_r_sub(z, eps), _rat(z[0] * eps[1] + eps[0] * z[1], z[1] * eps[1]))
            if z == _R_INF:
                return ('co', (0, 1), -sz)
            return ('ball', _canon_padic(z, sz, v), sz)

        return (v, ('all',), image, rnd, subset, meets, nbhd)

    real_opts = ([True, False] if hyp_primes else [True]) if real_hyp else [False]
    for use_real in real_opts:
        for padic_sz in (1, 2):
            for real_sz, depth, gden in ((4, 4, 32), (16, 6, 128)):
                if not use_real and real_sz != 4:
                    continue
                if monotonic() > deadline:
                    return None
                places = ([make_place(0, gden, 16, depth)] if use_real else []) + [make_place(p, gden, 16, depth) for p in hyp_primes]
                Npos, Nneg, nu_pos, nu_neg = [], [], [], []
                trap_ok = True
                for v, _, image, _, subset, _, nbhd in places:
                    att0 = abs(_r_float(m0)) < 1.0 if v == 0 else _vp_rat(m0, v) > 0
                    aPt, rPt = (fps[0], fps[1]) if att0 else (fps[1], fps[0])
                    sz = real_sz if v == 0 else padic_sz
                    np, nm = nbhd(aPt, sz), nbhd(rPt, sz)
                    if not subset(image(A, np), np) or not subset(image(Ai, nm), nm):
                        trap_ok = False
                        break
                    Npos.append(np)
                    Nneg.append(nm)
                    nu_pos.append(nbhd(rPt, 64 if v == 0 else 4))
                    nu_neg.append(nbhd(aPt, 64 if v == 0 else 4))
                if not trap_ok:
                    continue

                img_cell = lambda g, C: tuple(P[2](g, C[i]) for i, P in enumerate(places))
                rnd_cell = lambda C: tuple(P[3](C[i]) for i, P in enumerate(places))
                inside_cell = lambda C, D: all(P[4](C[i], D[i]) for i, P in enumerate(places))
                meets_cell = lambda C, D: all(P[5](C[i], D[i]) for i, P in enumerate(places))

                def tail_of(C, sg):
                    g = A if sg == 1 else Ai
                    Nsg = Npos if sg == 1 else Nneg
                    nusg = nu_pos if sg == 1 else nu_neg
                    K = 0
                    ok = False
                    T = []
                    for i, P in enumerate(places):
                        x = C[i]
                        if x == P[1] or P[5](x, nusg[i]):
                            T.append(P[1])
                            continue
                        trapped = -1
                        for k in range(41):
                            if P[4](x, Nsg[i]):
                                trapped = k
                                break
                            x = P[2](g, x)
                            if k > 4:
                                x = P[3](x)
                        if trapped < 0:
                            T.append(P[1])
                            continue
                        if trapped > K:
                            K = trapped
                        T.append(Nsg[i])
                        ok = True
                    return (K, tuple(T)) if ok else None

                W, tails, queue = [], [], []

                def add_cell(C):
                    if any(inside_cell(C, D) for D in W):
                        return True
                    tp, tm = tail_of(C, 1), tail_of(C, -1)
                    if tp is None or tm is None:
                        return False
                    queue.append(len(W))
                    W.append(C)
                    tails.append((tp, tm))
                    return True

                if not add_cell(rnd_cell(img_cell(s, tuple(Npos)))) or not add_cell(rnd_cell(img_cell(s, tuple(Nneg)))):
                    continue
                failed = False
                while queue and not failed:
                    if monotonic() > deadline:
                        return None
                    idx = queue.pop()
                    C = W[idx]
                    for sg, (K, Tt) in ((1, tails[idx][0]), (-1, tails[idx][1])):
                        for k in range(1, K):
                            if not add_cell(rnd_cell(img_cell(_prim_signed(_mul(s, _mpow(A, sg * k))), C))):
                                failed = True
                                break
                        if failed or not add_cell(rnd_cell(img_cell(s, Tt))) or len(W) > 600:
                            failed = True
                            break
                if failed:
                    continue
                disj = True
                for i, C in enumerate(W):
                    for sg, (K, Tt) in ((1, tails[i][0]), (-1, tails[i][1])):
                        for k in range(1, K):
                            Ic = img_cell(_mpow(A, sg * k), C)
                            if any(meets_cell(Ic, D) for D in W):
                                disj = False
                                break
                        if not disj or any(meets_cell(Tt, D) for D in W):
                            disj = False
                            break
                    if not disj:
                        break
                if disj:
                    return {'method': 'adelic-pingpong', 'primes': hyp_primes, 'use_real': use_real, 'cells': len(W)}
    return None


def _try_tower_at_prime(A0, W0, p_num, deadline):
    if _vpi(_det(A0), p_num) != 0 or _vpi(_det(W0), p_num) != 1 or (W0[0] + W0[3]) != 0:
        return None
    if (A0[0] + A0[3]) ** 2 - 4 * _det(A0) <= 0:
        return None
    l0 = -1
    if W0[2] % p_num != 0:
        l0 = (W0[0] * pow(W0[2], -1, p_num)) % p_num
    elif W0[0] % p_num != 0:
        l0 = p_num
    elif W0[3] % p_num != 0:
        l0 = (W0[1] * pow(W0[3], -1, p_num)) % p_num
    elif W0[1] % p_num != 0:
        l0 = p_num
    if l0 < 0:
        return None

    cyc = [l0]
    for _ in range(p_num + 1):
        cyc.append(_line_act(A0, cyc[-1], p_num))
    extra_H0 = []
    if len(set(cyc[:p_num + 1])) == p_num + 1 and cyc[p_num + 1] == l0:
        T = [_mpow(A0, k if k <= p_num // 2 else k - (p_num + 1)) for k in range(1, p_num + 1)]
        c_list = [_prim_signed(_mul(W0, _adj(tk))) for tk in T]
        x0 = _prim_signed(_mul(W0, _mul(_mpow(A0, p_num + 1), W0)))
        if _vpi(_det(x0), p_num) != 0 or _line_act(x0, l0, p_num) != l0:
            return None
        base_mats = [(x0, (1, 0, 0, 1))]
    elif p_num == 2:
        u = _line_act(A0, l0, p_num)
        if u == l0 or _line_act(A0, u, p_num) != l0:
            return None
        v = next(l for l in (0, 1, 2) if l != l0 and l != u)
        X = _prim_signed(_mul(W0, _mul(_mpow(A0, 2), W0)))
        if _vpi(_det(X), p_num) != 0 or _line_act(X, l0, p_num) != l0 or _line_act(X, u, p_num) != v or _line_act(X, v, p_num) != u:
            return None
        c1 = _prim_signed(_mul(W0, _adj(A0)))
        c2 = _prim_signed(_mul(W0, _adj(_mul(X, A0))))
        c_list = [c1, c2]
        extra_H0 = [X]
        base_mats = [(A0, c2), (_mpow(X, 2), c1)]
    else:
        return None

    fpA0 = _real_fixed_points(A0)
    if fpA0 is None:
        return None
    frames = [(1, 0, 0, 1)]
    if math.isfinite(fpA0[1]):
        q = _approx_rat(fpA0[1], 256)
        frames.append(_prim_signed((20 * q[1], -20 * q[0] - q[1], q[1], -q[0])))

    is_sc = lambda M: M[1] == 0 and M[2] == 0 and M[0] == M[3]
    is_bounded = lambda A: A[0] != _R_INF and A[1] != _R_INF and _r_lt(A[0], A[1])
    i_subset = lambda I, J: _r_le(J[0], I[0]) and _r_le(I[1], J[1])
    i_apart = lambda I, J: _r_lt(I[1], J[0]) or _r_lt(J[1], I[0])
    floor_g = lambda x, d: _rat((x[0] * d) // x[1], d)
    ceil_g = lambda x, d: _rat(-((-x[0] * d) // x[1]), d)

    def merge_iv(lst):
        s = sorted(lst, key=lambda x: (_r_float(x[0]), _r_float(x[1])))
        out = []
        for I in s:
            if out and _r_le(I[0], out[-1][1]):
                if _r_lt(out[-1][1], I[1]):
                    out[-1] = (out[-1][0], I[1])
            else:
                out.append(I)
        return out

    def cand_pairs(g, scales):
        fp = _real_fixed_points(g)
        if fp is None:
            return []
        att, rep = fp
        out = []
        for rs in scales:
            sep = abs(att - rep) if (math.isfinite(att) and math.isfinite(rep)) else 4.0
            rad = min(rs, 0.25 * sep)
            dms = []
            if math.isfinite(rep):
                dms.append((_approx_rat(rep - rad, 4096), _approx_rat(rep + rad, 4096)))
                if math.isfinite(att):
                    if rep > att:
                        lo = max(att + 0.35 * (rep - att), rep - 8 * rad)
                        dms.append((_approx_rat(lo, 2048), _approx_rat(att - 12 / rs, 64)))
                    else:
                        hi = min(att - 0.35 * (att - rep), rep + 8 * rad)
                        dms.append((_approx_rat(att + 12 / rs, 64), _approx_rat(hi, 2048)))
            else:
                M = max(4, round(4 / rs))
                dms.append(((M, 1), (-M, 1)))
            for Dm in dms:
                ic = _arc_image(g, (Dm[1], Dm[0]))
                if not is_bounded(ic):
                    continue
                sp = max(1e-4, _r_float(ic[1]) - _r_float(ic[0]))
                pad = min(rad, max(0.05 * sp, 1e-4))
                Dp = (_approx_rat(_r_float(ic[0]) - pad, 4096), _approx_rat(_r_float(ic[1]) + pad, 4096))
                if _arcs_disjoint(Dp, Dm) and _arc_strictly_inside(_arc_image(g, (Dm[1], Dm[0])), Dp):
                    out.append((Dp, Dm))
        return out

    def find_disjoint_pair(g, avoid):
        fp = _real_fixed_points(g)
        if fp is None:
            return None
        att, rep = fp
        cands = cand_pairs(g, (0.008, 0.025, 0.08, 0.2, 0.5))
        b_av = [A for A in avoid if is_bounded(A)]
        if b_av and math.isfinite(att):
            lo_all = min(_r_float(I[0]) for I in b_av)
            hi_all = max(_r_float(I[1]) for I in b_av)
            for frac in (0.03, 0.1, 0.25, 0.5):
                for fm in (6, 25):
                    mHi = mLo = None
                    if not math.isfinite(rep):
                        mHi, mLo = max(hi_all, att) + fm, min(lo_all, att) - fm
                    elif rep > hi_all and att < rep:
                        mHi = max(hi_all, att) + frac * (rep - max(hi_all, att))
                        mLo = min(lo_all, att) - fm
                    elif rep < lo_all and att > rep:
                        mLo = min(lo_all, att) - frac * (min(lo_all, att) - rep)
                        mHi = max(hi_all, att) + fm
                    if mHi is not None:
                        Dm = (_approx_rat(mHi, 2048), _approx_rat(mLo, 2048))
                        ic = _arc_image(g, (Dm[1], Dm[0]))
                        if is_bounded(ic):
                            sp = max(1e-4, _r_float(ic[1]) - _r_float(ic[0]))
                            for pm in (0.02, 0.12):
                                pad = max(pm * sp, 2e-4)
                                Dp = (_approx_rat(_r_float(ic[0]) - pad, 4096), _approx_rat(_r_float(ic[1]) + pad, 4096))
                                if _arcs_disjoint(Dp, Dm) and _arc_strictly_inside(_arc_image(g, (Dm[1], Dm[0])), Dp):
                                    cands.append((Dp, Dm))
        for Dp, Dm in cands:
            if all(_arcs_disjoint(Dp, A) and _arcs_disjoint(Dm, A) for A in avoid):
                return (Dp, Dm)
        return None

    for mu in frames:
        mui = _adj(mu)
        in_mu = lambda M: _prim_signed(_mul(mu, _mul(M, mui)))
        a = in_mu(A0)
        cs = [in_mu(c) for c in c_list]
        h0_ex = [in_mu(x) for x in extra_H0]
        bases = [(in_mu(M), in_mu(c)) for M, c in base_mats]
        for rs in (0.05, 0.012, 0.003, 0.16):
            if monotonic() > deadline:
                return None
            conj_lists = []
            for g, c in bases:
                lst = []
                for Ep, Em in cand_pairs(g, (rs, rs * 0.3, rs * 2.5)):
                    Bp = Ep if is_sc(c) else _arc_image(c, Ep)
                    Bm = Em if is_sc(c) else _arc_image(c, Em)
                    if is_bounded(Bp) and is_bounded(Bm) and i_apart(Bp, Bm):
                        lst.append((Bp, Bm))
                conj_lists.append(lst)
            if any(not l for l in conj_lists):
                continue
            base_arcs = None
            if len(conj_lists) == 1:
                base_arcs = list(conj_lists[0][0])
            else:
                for p0 in conj_lists[0]:
                    for p1 in conj_lists[1]:
                        if all(i_apart(A, B) for A in p0 for B in p1):
                            base_arcs = list(p0) + list(p1)
                            break
                    if base_arcs:
                        break
            if not base_arcs:
                continue
            for den in (200, 500, 2000, 8000):
                if monotonic() > deadline:
                    return None
                R = merge_iv([(floor_g(I[0], den), ceil_g(I[1], den)) for I in base_arcs])
                settled = False
                for _ in range(200):
                    nxt = list(R)
                    pole = False
                    for c in cs:
                        for I in R:
                            J = _arc_image(c, I)
                            if not is_bounded(J):
                                pole = True
                                break
                            nxt.append((floor_g(J[0], den), ceil_g(J[1], den)))
                        if pole:
                            break
                    if pole:
                        break
                    merged = merge_iv(nxt)
                    if len(merged) > 500:
                        break
                    if merged == R:
                        settled = True
                        break
                    R = merged
                if not settled:
                    continue
                imgs = []
                pole = False
                for c in cs:
                    im = []
                    for I in R:
                        J = _arc_image(c, I)
                        if not is_bounded(J):
                            pole = True
                            break
                        im.append(J)
                    if pole:
                        break
                    imgs.append(merge_iv(im))
                if pole:
                    continue
                ok = True
                for im in imgs:
                    for J in im:
                        if not any(i_subset(J, K) for K in R):
                            ok = False
                            break
                for i in range(len(imgs)):
                    for j in range(i + 1, len(imgs)):
                        if any(not _arcs_disjoint(I, J) for I in imgs[i] for J in imgs[j]):
                            ok = False
                for i, B in enumerate(base_arcs):
                    if not any(i_subset(B, K) for K in R):
                        ok = False
                    if any(not _arcs_disjoint(B, J) for im in imgs for J in im):
                        ok = False
                    if any(not _arcs_disjoint(B, base_arcs[j]) for j in range(i)):
                        ok = False
                if not ok:
                    continue
                avoid = list(R)
                h0_ok = True
                for g in h0_ex:
                    pr = find_disjoint_pair(g, avoid)
                    if pr is None:
                        h0_ok = False
                        break
                    avoid.extend(pr)
                if not h0_ok:
                    continue
                if find_disjoint_pair(a, avoid) is not None:
                    return {'method': 'tower-pingpong', 'prime': p_num, 'intervals': len(R), 'grid_den': den}
    return None


def _try_single_tree_fold(A0, W0, p_num, arch_check, deadline):
    if arch_check is None:
        return None
    if _vpi(_det(A0), p_num) != 0 or _vpi(_det(W0), p_num) != 1 or (W0[0] + W0[3]) != 0:
        return None
    lw = -1
    if W0[2] % p_num != 0:
        lw = (W0[0] * pow(W0[2], -1, p_num)) % p_num
    elif W0[0] % p_num != 0:
        lw = p_num
    elif W0[3] % p_num != 0:
        lw = (W0[1] * pow(W0[3], -1, p_num)) % p_num
    elif W0[1] % p_num != 0:
        lw = p_num
    if lw < 0:
        return None
    k, l = 1, _line_act(A0, lw, p_num)
    while l != lw and k <= p_num + 2:
        l = _line_act(A0, l, p_num)
        k += 1
    if l != lw:
        return None
    is_sc = lambda M: M[1] == 0 and M[2] == 0 and M[0] == M[3]
    H = [M for M in (A0, _prim_signed(_mul(W0, _mul(_mpow(A0, k), W0)))) if not is_sc(M)]
    for _ in range(12):
        if monotonic() > deadline:
            return None
        all_g = H + [_prim_signed(_adj(m)) for m in H]
        trans = {lw: (1, 0, 0, 1)}
        q = [lw]
        qi = 0
        while qi < len(q):
            lcur = q[qi]
            qi += 1
            for a in all_g:
                l2 = _line_act(a, lcur, p_num)
                if l2 not in trans:
                    trans[l2] = _prim_signed(_mul(a, trans[lcur]))
                    q.append(l2)
        if len(trans) != p_num + 1:
            return None
        sch = {}
        for lcur, t in trans.items():
            for a in all_g:
                l2 = _line_act(a, lcur, p_num)
                h = _prim_signed(_mul(_adj(trans[l2]), _mul(a, t)))
                if not is_sc(h):
                    sch[h] = h
        B = {(1, 0, 0, 1)}
        frontier = [(1, 0, 0, 1)]
        while frontier and len(B) < 12000 and monotonic() < deadline:
            nxt = []
            for M in frontier:
                for a in all_g:
                    N = _prim_signed(_mul(M, a))
                    if N not in B:
                        B.add(N)
                        nxt.append(N)
                        if len(B) >= 12000:
                            break
                if len(B) >= 12000:
                    break
            frontier = nxt
        added = 0
        for h in sch.values():
            y = _prim_signed(_mul(W0, _mul(h, W0)))
            if y in H or _prim_signed(_adj(y)) in H:
                continue
            x = y
            h2 = lambda M: M[0]*M[0] + M[1]*M[1] + M[2]*M[2] + M[3]*M[3]
            for _ in range(200):
                if is_sc(x):
                    break
                bx, bh = None, h2(x)
                for a in all_g:
                    for z in (_prim_signed(_mul(a, x)), _prim_signed(_mul(x, a))):
                        hz = h2(z)
                        if hz < bh:
                            bx, bh = z, hz
                if bx is None:
                    break
                x = bx
            in_sub = is_sc(x) or any(_prim_signed(_mul(x, _adj(v))) in B for v in B)
            if not in_sub:
                H.append(y)
                added += 1
                if len(H) > 24:
                    return None
        if added == 0:
            res = arch_check(H)
            if res and res.get('verified'):
                return {'method': 'single-tree', 'prime': p_num, 'h_gens': len(H), 'faces': res['faces']}
            return None
    return None


def certify_thin_Q(mats, S, seconds=6.0, arch_check=None):
    t0 = monotonic()
    deadline = t0 + seconds
    if not S:
        return {'ok': False, 'thin': False, 'ms': 0}
    R = reduce_to_lambda(mats, S)
    if R is None:
        return {'ok': False, 'thin': False, 'ms': int(1000 * (monotonic() - t0))}
    C, Ci = R['C'], _adj(R['C'])
    mats_c = [_prim_signed(_mul(_mul(Ci, _prim_signed(m)), C)) for m in mats]
    Snum = [int(p) for p in S]
    cands = _involution_pairs(mats_c)
    is_sc = lambda A: A[1] == 0 and A[2] == 0 and A[0] == A[3]

    def eval_orig(w):
        A = (1, 0, 0, 1)
        for x in w:
            A = _prim_signed(_mul(A, mats_c[x - 1] if x > 0 else _adj(mats_c[-x - 1])))
        return A

    d1 = t0 + seconds * (0.35 if arch_check else 0.55)
    d2 = t0 + seconds * (0.70 if arch_check else 1.0)

    for A, w, _, wW in cands:
        if monotonic() > d1:
            break
        ap = _try_adelic_pingpong(A, w, Snum, d1) or _try_split_adelic_pingpong(A, w, Snum, d1)
        if ap is not None:
            rel = free_reduce(wW + wW)
            if not is_sc(eval_orig(rel)):
                raise AssertionError('internal: involution relator check failed')
            factors = (['P¹(ℝ)'] if ap['use_real'] else []) + [f'P¹(ℚ_{p})' for p in ap['primes']]
            return {
                'ok': True, 'thin': True, 'method': ap['method'], 'primes': ap['primes'],
                'cells': ap['cells'], 'relators': [rel], 'note': 'ℤ ∗ ℤ/2 (adelic ping-pong)',
                'detail': f'Γ ≅ ℤ ∗ ℤ/2 by exact adelic ping-pong ({ap["cells"]} cells on {" × ".join(factors)}), so [PGL₂(ℤ[1/S]) : Γ] = ∞.',
                'ms': int(1000 * (monotonic() - t0)),
            }

    if len(Snum) >= 2:
        for A, w, _, wW in cands:
            for p in Snum:
                if p > 7 or monotonic() > d2:
                    continue
                tw = _try_tower_at_prime(A, w, p, d2)
                if tw is not None:
                    rel = free_reduce(wW + wW)
                    if not is_sc(eval_orig(rel)):
                        raise AssertionError('internal: tower involution relator check failed')
                    return {
                        'ok': True, 'thin': True, 'method': tw['method'], 'prime': tw['prime'],
                        'intervals': tw['intervals'], 'relators': [rel], 'note': f'ℤ ∗ ℤ/2 (Bass–Serre tower at {p})',
                        'detail': f'Γ ≅ ℤ ∗ ℤ/2 is discrete in PGL₂(ℝ) × PGL₂(ℚ_{p}) by Bass–Serre tower ping-pong on T_{p + 1} ({tw["intervals"]} intervals), hence thin.',
                        'ms': int(1000 * (monotonic() - t0)),
                    }

    if len(Snum) >= 2 and arch_check is not None:
        for A, w, _, _ in cands:
            for p in Snum:
                if p > 13 or monotonic() > deadline:
                    continue
                st = _try_single_tree_fold(A, w, p, arch_check, deadline)
                if st is not None:
                    return {
                        'ok': True, 'thin': True, 'method': st['method'], 'prime': st['prime'],
                        'detail': f'Γ is discrete in PGL₂(ℝ) × PGL₂(ℚ_{p}): vertex stabilizer on T_{p + 1} closes on {st["h_gens"]} generators and is Fuchsian ({st["faces"]} sides).',
                        'ms': int(1000 * (monotonic() - t0)),
                    }

    return {'ok': False, 'thin': False, 'ms': int(1000 * (monotonic() - t0))}
