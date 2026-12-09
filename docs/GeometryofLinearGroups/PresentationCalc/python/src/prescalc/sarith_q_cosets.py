# ── 7. Step 3 over ℚ: the exact index [PGL₂(ℤ[1/S]) : Γ] by coset enumeration ───────────────
#
# A port of PresentationCalc/js/{modularIndex,sarithIndex}.js.
#   PGL₂(ℤ) = ⟨a, b, c | a², b², c², (ab)², (bc)³⟩ with a = diag(−1, 1), b = (0 1; 1 0), c = (−1 1; 0 1).
#   Λ_{S∪{q}} = Λ_S ∗_{Λ_S ∩ Γ₀(q)±} ⟨Λ_S ∩ Γ₀(q)±, w_q⟩ with w_q = (0 1; q 0) inverting an edge of
#   T_{q+1} (Bass–Serre), so w_q joins the involutions with relators w s w = φ(s) on generators s
#   of the edge group. Each matrix is written in these letters by walking back along the trees, and
#   every word is multiplied out again before it is used.
# A table that closes is re-verified; then [Λ : Γ] is exactly its size (Γ is S-arithmetic).
# A limit claims nothing.

from .arithmetic import free_reduce, inverse_word, phi
from .cgt import subgroup_presentation, verify_table

from math import gcd
from time import monotonic



def _mul(A, B):
    return (A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3])


def _adj(A):
    return (A[3], -A[1], -A[2], A[0])


def _det(A):
    return A[0] * A[3] - A[1] * A[2]


def _prim(A):
    g = 0
    for x in A:
        g = gcd(g, x)
    if g > 1:
        A = tuple(x // g for x in A)
    return tuple(A)


def _projeq(A, B):
    for i in range(4):
        for j in range(i + 1, 4):
            if A[i] * B[j] != A[j] * B[i]:
                return False
    return True


def _vpi(x, p):
    if x == 0:
        return 10**9
    x = abs(x)
    v = 0
    while x % p == 0:
        x //= p
        v += 1
    return v


COXETER = [(-1, 0, 0, 1), (0, 1, 1, 0), (-1, 1, 0, 1)]
COXETER_RELATORS = [[0, 1, 0, 1], [1, 2, 1, 2, 1, 2]]


def _reduce_inv(w):
    out = []
    for x in w:
        if out and out[-1] == x:
            out.pop()
        else:
            out.append(x)
    return out


def coxeter_word(M0):
    """M ∈ GL₂(ℤ) as a word in a, b, c (letters 0, 1, 2), projectively."""
    M = tuple(M0)
    d = _det(M)
    if d not in (1, -1):
        raise ValueError('not in GL₂(ℤ)')
    word = []
    if d == -1:
        word.append(0)
        M = _mul(COXETER[0], M)

    def T(k):
        return ([2, 0] if k > 0 else [0, 2]) * abs(k)
    while M[2] != 0:
        p, r = M[0], M[2]
        k = p // r
        if k:
            word += T(k)
            M = (M[0] - k * M[2], M[1] - k * M[3], M[2], M[3])
        word += [0, 1]
        M = (-M[2], -M[3], M[0], M[1])
    n = M[1] if M[0] == 1 else -M[1]
    word += T(n)
    W = (1, 0, 0, 1)
    for x in word:
        W = _mul(W, COXETER[x])
    if not _projeq(W, M0):
        raise RuntimeError('coxeter_word check failed')
    return _reduce_inv(word)


# ───────────────────────── Felsch for involutive generators ─────────────────────────

class Limit(Exception):
    pass


def enumerate_involutions(W, relators, subgroup, max_cosets=1_000_000, seconds=10):
    """Coset table (list of rows, W columns) of ⟨subgroup⟩ in ⟨x₀…x_{W−1} | xᵢ², relators⟩, or Limit."""
    deadline = monotonic() + seconds
    table = [[-1] * W]
    parent = [0]
    rels = [list(r) for r in relators if r]
    # cyclic conjugates of each relator and its reverse (= inverse for involutions), by first letter
    conj = [[] for _ in range(W)]
    seenc = set()
    for r in rels:
        for w in (r, r[::-1]):
            for k in range(len(w)):
                c = tuple(w[k:] + w[:k])
                if c not in seenc:
                    seenc.add(c)
                    conj[c[0]].append(c)
    ded = []

    def find(c):
        while parent[c] != c:
            parent[c] = parent[parent[c]]
            c = parent[c]
        return c

    def setent(c, x, d):
        table[c][x] = d
        table[d][x] = c
        ded.append((c, x))

    def define(c, x):
        if len(table) >= max_cosets:
            raise Limit('coset limit')
        d = len(table)
        table.append([-1] * W)
        parent.append(d)
        setent(c, x, d)
        return d

    def coincidence(a, b):
        queue = []

        def merge(u, v):
            u, v = find(u), find(v)
            if u == v:
                return
            if v < u:
                u, v = v, u
            parent[v] = u
            queue.append(v)
        merge(a, b)
        qi = 0
        while qi < len(queue):
            g = queue[qi]
            qi += 1
            row = table[g]
            for x in range(W):
                d = row[x]
                if d < 0:
                    continue
                if table[d][x] == g:
                    table[d][x] = -1
                u, v = find(g), find(d)
                if table[u][x] >= 0:
                    merge(v, table[u][x])
                elif table[v][x] >= 0:
                    merge(u, table[v][x])
                else:
                    table[u][x] = v
                    table[v][x] = u
                    ded.append((u, x))

    def scan(a, w, fill):
        n = len(w)
        f, i, b, j = a, 0, a, n - 1
        while True:
            while i <= j and table[f][w[i]] >= 0:
                f = table[f][w[i]]
                i += 1
            if i > j:
                if f != b:
                    coincidence(f, b)
                return
            while j >= i and table[b][w[j]] >= 0:
                b = table[b][w[j]]
                j -= 1
            if j < i:
                coincidence(f, b)
                return
            if i == j:
                setent(f, w[i], b)
                return
            if not fill:
                return
            define(f, w[i])

    def process():
        while ded:
            c, x = ded.pop()
            if parent[c] != c:
                continue
            for w in conj[x]:
                if parent[c] != c:
                    break
                scan(c, w, False)

    for w in subgroup:
        if w:
            scan(0, list(w), True)
            process()
    c = 0
    steps = 0
    while c < len(table):
        if parent[c] == c:
            for x in range(W):
                if parent[c] != c:
                    break
                if table[c][x] < 0:
                    define(c, x)
                    process()
        c += 1
        steps += 1
        if steps % 512 == 0 and monotonic() > deadline:
            raise Limit('time limit')
    live = [c for c in range(len(table)) if parent[c] == c]
    num = {c: i for i, c in enumerate(live)}
    return [[num[find(table[c][x])] for x in range(W)] for c in live]


def _as_generic(table):
    """An involution table as a table with inverse columns (x ↦ 2x, 2x+1)."""
    return [[row[x // 2] for x in range(2 * len(row))] for row in table]


def _inv_words_to_signed(w):
    return tuple(x + 1 for x in w)


def index_involutions(W, relators, subgroup, max_cosets=1_000_000, seconds=10):
    try:
        T = enumerate_involutions(W, relators, subgroup, max_cosets=max_cosets, seconds=seconds)
    except Limit as e:
        return None, str(e)
    G = _as_generic(T)
    rels = [_inv_words_to_signed(r) for r in relators] + [(x + 1, x + 1) for x in range(W)]
    err = verify_table(G, rels, [_inv_words_to_signed(w) for w in subgroup])
    if err:
        return None, 'verification: ' + err
    return len(T), T


# ───────────────────────── PGL₂(ℤ[1/S]) ─────────────────────────

_PRES_CACHE = {}


def presentation_PGL2ZS(primes):
    primes = [int(p) for p in primes]
    key = tuple(primes)
    if key in _PRES_CACHE:
        return _PRES_CACHE[key]
    P = dict(primes=[], gens=list(COXETER), relators=[list(r) for r in COXETER_RELATORS])
    for q in primes:
        Wq = (0, 1, q, 0)
        letter = len(P['gens'])

        def point(v):
            return q if v[1] % q == 0 else v[0] * pow(v[1], -1, q) % q

        def vec(t):
            return (1, 0) if t == q else (t, 1)

        def act(G, t):
            v = vec(t)
            return point((G[0] * v[0] + G[1] * v[1], G[2] * v[0] + G[3] * v[1]))
        base = q
        word = {base: []}
        queue = [base]
        qi = 0
        while qi < len(queue):
            t = queue[qi]
            qi += 1
            for g in range(letter):
                s2 = act(P['gens'][g], t)
                if s2 not in word:
                    word[s2] = [g] + word[t]
                    queue.append(s2)
        if len(word) != q + 1:
            raise RuntimeError(f'not transitive on P¹(F_{q})')

        def word_mat(w):
            M = (1, 0, 0, 1)
            for x in w:
                M = _mul(M, P['gens'][x])
            return M
        schreier, seen = [], set()
        for t, ut in word.items():
            for g in range(letter):
                sw = _reduce_inv(list(reversed(word[act(P['gens'][g], t)])) + [g] + ut)
                if not sw:
                    continue
                k = tuple(sw)
                if k in seen:
                    continue
                seen.add(k)
                S = word_mat(sw)
                schreier.append((sw, S))
        small = [(1, 1, 0, 1), (-1, 0, 0, 1)] + [(p, 0, 0, 1) for p in P['primes']]
        for k in range(1, q):
            kp = (-pow(k, -1, q)) % q
            small.append((k, -(1 + k * kp) // q, q, -kp))
        items = []
        for S in small:
            if act(S, base) != base:
                continue
            try:
                sw = word_in_PGL2ZS(S, P)
            except Exception:
                continue
            if sw:
                items.append((sw, S))
        items.sort(key=lambda x: len(x[0]))
        schreier.sort(key=lambda x: len(x[0]))
        cand = items + schreier
        # the index of ⟨cand[:k]⟩ in Λ_S decreases with k and reaches q + 1 (the edge group): find
        # the least such k by doubling, then bisection
        def ok(k):
            idx, _ = index_involutions(letter, P['relators'], [x[0] for x in cand[:k]], max_cosets=5000, seconds=0.3)
            return idx == q + 1
        hi = 1
        while hi < len(cand) and not ok(hi):
            hi = min(2 * hi, len(cand))
        lo = hi // 2 + 1 if hi > 1 else 1
        while lo < hi:
            mid = (lo + hi) // 2
            if ok(mid):
                hi = mid
            else:
                lo = mid + 1
        chosen = cand[:hi]
        phi = [word_in_PGL2ZS(_prim(_mul(_mul(Wq, S), _adj(Wq))), P) for _, S in chosen]
        rels = [[letter] + sw + [letter] + list(reversed(phi[k])) for k, (sw, _) in enumerate(chosen)]
        P['primes'].append(q)
        P['gens'].append(Wq)
        P['relators'].extend(rels)
    _PRES_CACHE[key] = P
    return P


def word_in_PGL2ZS(M0, P):
    M = _prim(tuple(M0))
    word = []
    d = _det(M)
    if d == 0:
        raise ValueError('singular')
    rest = abs(d)
    for p in P['primes']:
        while rest % p == 0:
            rest //= p
    if rest != 1:
        raise ValueError('not in PGL₂(ℤ[1/S])')
    for i, p in enumerate(P['primes']):
        letter = 3 + i
        k = _vpi(_det(M), p)
        while k > 0:
            col = (M[0], M[2]) if (M[0] % p or M[2] % p) else (M[1], M[3])
            h = (1, 0, col[1] * pow(col[0], -1, p) % p, 1) if col[0] % p else (0, 1, 1, 0)
            word += coxeter_word(h) + [letter]
            nxt = _prim(_mul(_mul(_adj(P['gens'][letter]), _adj(h)), M))
            if _vpi(_det(nxt), p) != k - 1:
                raise RuntimeError('the walk did not shorten')
            M = nxt
            k -= 1
    word += coxeter_word(M)
    Wd = _reduce_inv(word)
    back = (1, 0, 0, 1)
    for x in Wd:
        back = _mul(back, P['gens'][x])
    if not _projeq(back, tuple(M0)):
        raise RuntimeError('word check failed')
    return Wd


def common_fixed_vertex(mats, l):
    Wl = (0, 1, l, 0)
    c = (1, 0, 0, 1)
    for _ in range(64):
        moved = False
        for M in mats:
            g = _prim(_mul(_mul(_adj(c), M), c))
            d = _vpi(_det(g), l)
            if d == 0:
                continue
            if d % 2:
                return None
            for _k in range(d // 2):
                col = (g[0], g[2]) if (g[0] % l or g[2] % l) else (g[1], g[3])
                h = (1, 0, col[1] * pow(col[0], -1, l) % l, 1) if col[0] % l else (0, 1, 1, 0)
                step = _mul(h, Wl)
                c = _prim(_mul(c, step))
                g = _prim(_mul(_mul(_adj(step), g), step))
            moved = True
        if not moved:
            return c
    return None


def _factor_small(n):
    out = []
    n = abs(n)
    f = 2
    while f * f <= n:
        while n % f == 0:
            if f not in out:
                out.append(f)
            n //= f
        f += 1
    if n > 1 and n not in out:
        out.append(n)
    return out


def reduce_to_lambda(mats, S):
    """Γ = ⟨mats⟩ (primitive integer matrices), bounded outside S: the kernel K of the det-parities
    at primes ℓ ∉ S, conjugated into Λ = PGL₂(ℤ[1/S]). Returns dict or None."""
    S = [int(p) for p in S]
    bad = []
    for M in mats:
        d = abs(_det(M))
        for p in S:
            while d % p == 0:
                d //= p
        for f in _factor_small(d):
            if f not in bad:
                bad.append(f)
    even_bad = [l for l in bad if all(_vpi(_det(M), l) % 2 == 0 for M in mats)]
    odd_bad = [l for l in bad if l not in even_bad]
    parity = lambda M: tuple(_vpi(_det(M), l) & 1 for l in odd_bad)
    zero = tuple(0 for _ in odd_bad)
    reps = {zero: ((1, 0, 0, 1), ())}
    queue = [zero]
    qi = 0
    while qi < len(queue):
        c = queue[qi]
        qi += 1
        Mc, wc = reps[c]
        for gi, G in enumerate(mats):
            c2 = tuple(a ^ b for a, b in zip(c, parity(G)))
            if c2 not in reps:
                reps[c2] = (_prim(_mul(Mc, G)), wc + (gi + 1,))
                queue.append(c2)
    gens, words = [], []
    for c, (Mc, wc) in reps.items():
        for gi, G in enumerate(mats):
            c2 = tuple(a ^ b for a, b in zip(c, parity(G)))
            U, wu = reps[c2]
            sch = _prim(_mul(_mul(Mc, G), _adj(U)))
            if any(_vpi(_det(sch), l) % 2 for l in odd_bad):
                return None
            gens.append(sch)
            words.append(free_reduce(wc + (gi + 1,) + inverse_word(wu)))
    C = (1, 0, 0, 1)
    conj = []
    for l in even_bad + [l for l in odd_bad if any(_vpi(_det(M), l) for M in gens)]:
        c = common_fixed_vertex(gens, l)
        if c is None:
            return None
        ci = _adj(c)
        gens = [_prim(_mul(_mul(ci, M), c)) for M in gens]
        if any(_vpi(_det(M), l) for M in gens):
            return None
        C = _prim(_mul(C, c))
        conj.append(l)
    return dict(S=S, bad=odd_bad, kernel_index=len(reps), gens=gens, words=words, C=C, conjugated_at=conj)


def arithmetic_index_Q(mats, S, seconds=20, max_cosets=1_000_000, want_presentation=True, names=None):
    """[PGL₂(ℤ[1/S]) : K] for K = Γ ∩ Λ (Γ conjugated into Λ). Returns a dict with index or reason."""
    R = reduce_to_lambda(mats, S)
    if R is None:
        return dict(index=None, reason='Γ could not be conjugated into PGL₂(ℤ[1/S])')
    P = presentation_PGL2ZS(R['S'])
    W = len(P['gens'])
    try:
        sub = [word_in_PGL2ZS(M, P) for M in R['gens']]
    except Exception as e:
        return dict(index=None, reason=str(e))
    t0 = monotonic()
    idx, T = index_involutions(W, P['relators'], sub, max_cosets=max_cosets, seconds=seconds)
    out = dict(index=idx, kernel_index=R['kernel_index'], S=R['S'], conjugated_at=R['conjugated_at'],
               ms=int(1000 * (monotonic() - t0)), reason=None if idx else T)
    if idx and isinstance(T, list) and len(T) <= 4000:
        out['table'] = T
        out['ambient_pres'] = P
    if idx and want_presentation and R['kernel_index'] == 1 and idx * sum(map(len, P['relators'])) <= 40000:
        try:
            G = _as_generic(T)
            rels = [_inv_words_to_signed(r) for r in P['relators']] + [(x + 1, x + 1) for x in range(W)]
            subs = [_inv_words_to_signed(w) for w in sub]
            # transversal words (BFS, as in reidemeister_schreier) to evaluate Schreier generators
            n = len(T)
            tw = {0: (1, 0, 0, 1)}
            order = [0]
            for c in order:
                for x in range(W):
                    d = T[c][x]
                    if d not in tw:
                        tw[d] = _prim(_mul(tw[c], P['gens'][x]))
                        order.append(d)
            ball = _ball(R['gens'], 8, cap=30000)

            def value(c, x):
                d = T[c][x // 2]
                M = _prim(_mul(_mul(tw[c], P['gens'][x // 2]), _adj(tw[d])))
                return _find_word(M, ball, R['gens'])
            pres = subgroup_presentation(G, W, rels, subs, names or [f'g{i + 1}' for i in range(len(mats))],
                                         seconds=4, schreier_value=value)
            if pres is not None and getattr(pres, 'extra_entries', None):
                # the extra generators as matrices of Γ, in the input frame (undo the conjugation by C)
                C, Ci = R['C'], _adj(R['C'])
                pres.extra = {}
                for j, (c, x) in enumerate(pres.extra_entries):
                    d = T[c][x // 2]
                    M = _prim(_mul(_mul(tw[c], P['gens'][x // 2]), _adj(tw[d])))
                    pres.extra[f's{j + 1}'] = _pkey_int(_mul(_mul(C, M), Ci))
            if pres is not None and len(pres.relators) > 1:
                from .rewriting import prune_presentation
                pres = prune_presentation(pres, seconds=2.0)
            out['presentation'] = pres
        except Exception as e:
            out['presentation_error'] = str(e)
    return out


def _pkey_int(M):
    M = _prim(M)
    s = next(x for x in M if x)
    return M if s > 0 else tuple(-x for x in M)


def _ball(gens, L, cap=40000):
    letters = []
    for i, g in enumerate(gens):
        letters.append((g, i + 1))
        letters.append((_prim(_adj(g)), -(i + 1)))
    I = (1, 0, 0, 1)
    ball = {_pkey_int(I): ()}
    frontier = [(I, ())]
    for _ in range(L):
        nxt = []
        for M, w in frontier:
            for g, s in letters:
                if w and w[-1] == -s:
                    continue
                y = _prim(_mul(M, g))
                k = _pkey_int(y)
                if k not in ball:
                    ball[k] = w + (s,)
                    nxt.append((y, w + (s,)))
                    if len(ball) >= cap:
                        return ball
        frontier = nxt
    return ball


def _find_word(M, ball, gens):
    """A word u in gens with u = M projectively (meet in the middle over the ball), checked."""
    def ev(w):
        X = (1, 0, 0, 1)
        for t in w:
            X = _prim(_mul(X, gens[t - 1] if t > 0 else _adj(gens[-t - 1])))
        return X
    k = _pkey_int(M)
    if k in ball:
        u = ball[k]
    else:
        u = None
        for kb, wb in ball.items():
            # M = a·b  ⟺  a = M b⁻¹
            a = _pkey_int(_mul(M, _adj(kb)))
            if a in ball:
                u = free_reduce(ball[a] + wb)
                break
        if u is None:
            return None
    return u if _projeq(ev(u), M) else None
