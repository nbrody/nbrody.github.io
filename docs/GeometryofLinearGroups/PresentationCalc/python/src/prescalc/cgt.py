# ── 2. Combinatorial group theory: Tietze moves, Todd–Coxeter, Reidemeister–Schreier ─────────
#
# Adapted from SO3DecisionAlgorithm (algebra/tietze.py, arithmetic/cosets.py). Words are tuples of
# signed 1-based generator indices. Coset tables use letters 0 … 2n−1 (2k = generator k+1, 2k+1 its
# inverse). Every table that closes is re-verified before an index is claimed; a limit claims nothing.

from .arithmetic import cyclic_reduce, free_reduce, inverse_word, word_tex, word_text

import heapq
from collections import defaultdict
from time import monotonic
import flint



class TietzeLimit(Exception):
    pass


class EnumerationLimit(Exception):
    pass


def least_rotation(w):
    """Booth's algorithm: the lexicographically least cyclic rotation."""
    s = w + w
    f = [-1] * len(s)
    k = 0
    for j in range(1, len(s)):
        i = f[j - k - 1]
        while i != -1 and s[j] != s[k + i + 1]:
            if s[j] < s[k + i + 1]:
                k = j - i - 1
            i = f[i]
        if i == -1 and s[j] != s[k + i + 1]:
            if s[j] < s[k + i + 1]:
                k = j
            f[j - k] = -1
        else:
            f[j - k] = i + 1
    return w[k:] + w[:k]


def canonical(word):
    """One key per relator class: least rotation of the word or its inverse."""
    if not word:
        return ()
    return min(least_rotation(word), least_rotation(inverse_word(word)))


def substitute(word, generator, replacement):
    if generator not in word and -generator not in word:
        return word
    out, back = [], inverse_word(replacement)
    for x in word:
        if x == generator:
            out.extend(replacement)
        elif x == -generator:
            out.extend(back)
        else:
            out.append(x)
    return free_reduce(out)


def substitute_all(word, values):
    """Replace every letter ±i by values[i-1] (or its inverse)."""
    out = []
    for x in word:
        out.extend(values[x - 1] if x > 0 else inverse_word(values[-x - 1]))
    return free_reduce(out)


class Presentation:
    """A presentation being simplified by Tietze moves, with carried words rewritten along."""

    def __init__(self, ngens, relators, carried=(), seconds=10, keep=()):
        self.generators = set(range(1, ngens + 1))
        self.keep = set(keep)                    # generators never eliminated
        self.relators, self.keys = {}, {}
        self.where = defaultdict(set)
        self.occurrences = defaultdict(int)
        self.carried = [free_reduce(w) for w in carried]
        self.deadline = monotonic() + seconds
        self.next_id = 0
        for r in relators:
            self.add(r)

    def check(self):
        if monotonic() > self.deadline:
            raise TietzeLimit('time limit')

    def add(self, word):
        word = cyclic_reduce(word)
        if not word:
            return None
        key = canonical(word)
        if key in self.keys:
            return None
        n = self.next_id
        self.next_id += 1
        self.relators[n] = word
        self.keys[key] = n
        for x in word:
            self.where[abs(x)].add(n)
            self.occurrences[abs(x)] += 1
        return n

    def remove(self, n):
        word = self.relators.pop(n)
        del self.keys[canonical(word)]
        for x in word:
            self.where[abs(x)].discard(n)
            self.occurrences[abs(x)] -= 1
        return word

    def total_length(self):
        return sum(map(len, self.relators.values()))

    def eliminate(self, generator, relator_id):
        word = self.remove(relator_id)
        k = next(i for i, x in enumerate(word) if abs(x) == generator)
        rest = word[k + 1:] + word[:k]
        value = inverse_word(rest) if word[k] > 0 else rest
        self.generators.discard(generator)
        for n in list(self.where.pop(generator, ())):
            new = substitute(self.relators[n], generator, value)
            self.remove(n)
            self.add(new)
        self.carried = [substitute(w, generator, value) for w in self.carried]
        return value

    @staticmethod
    def once(word):
        counts = defaultdict(int)
        for x in word:
            counts[abs(x)] += 1
        return [x for x, c in counts.items() if c == 1]

    def eliminate_all(self, growth=0, max_total=None):
        heap = [(len(w), n) for n, w in self.relators.items()]
        heapq.heapify(heap)
        done, total = 0, self.total_length()
        while heap:
            length, n = heapq.heappop(heap)
            if n not in self.relators or len(self.relators[n]) != length:
                continue
            if done % 64 == 0:
                self.check()
            word = self.relators[n]
            best = None
            for x in self.once(word):
                if x in self.keep:
                    continue
                added = (self.occurrences[x] - 1) * (length - 2) - length
                if best is None or added < best[0]:
                    best = (added, x)
            if best is None or best[0] > growth:
                continue
            if max_total is not None and total + best[0] > max_total:
                continue
            first_new = self.next_id
            self.eliminate(best[1], n)
            done += 1
            total += best[0]
            for m in range(first_new, self.next_id):
                if m in self.relators:
                    heapq.heappush(heap, (len(self.relators[m]), m))
        return done

    def shorten(self, max_relators=400, max_total=20000):
        """Substring moves: if more than half of a cyclic form u·v of a relator s occurs in another
        relator r, replace that piece u of r by v⁻¹ (r gets shorter). Hash lookups per window size."""
        if len(self.relators) > max_relators or self.total_length() > max_total:
            return 0
        total = 0
        changed = True
        while changed:
            changed = False
            self.check()
            items = sorted(self.relators.items(), key=lambda kv: len(kv[1]))
            for n, srel in items:
                if n not in self.relators:
                    continue
                L = len(srel)
                pieces = {}
                for w in (srel, inverse_word(srel)):
                    for k in range(L):
                        f = w[k:] + w[:k]
                        for size in range(L, L // 2, -1):
                            pieces.setdefault(size, {}).setdefault(f[:size], f[size:])
                for m, r in list(self.relators.items()):
                    if m == n or len(r) < L // 2 + 1:
                        continue
                    self.check()
                    nr = len(r)
                    dbl = r + r
                    new = None
                    for size in range(min(L, nr), L // 2, -1):
                        tab = pieces.get(size)
                        if not tab:
                            continue
                        for k in range(nr):
                            v = tab.get(dbl[k:k + size])
                            if v is not None:
                                cand = cyclic_reduce(inverse_word(v) + dbl[k + size:k + nr])
                                if len(cand) < nr:
                                    new = cand
                                    break
                        if new is not None:
                            break
                    if new is not None:
                        self.remove(m)
                        self.add(new)
                        changed = True
                        total += 1
                        break
                if changed:
                    break
        return total

    def simplify(self, growth=0, max_total=None, shorten_limit=(80, 4000)):
        """Eliminations (growth allowed up to `growth` letters each), then substring moves when the
        presentation is small. Stops quietly at the time limit (every move keeps the group)."""
        try:
            while True:
                a = self.eliminate_all(growth=growth, max_total=max_total)
                b = 0
                if len(self.relators) <= shorten_limit[0] and self.total_length() <= shorten_limit[1]:
                    b = self.shorten(max_relators=shorten_limit[0], max_total=shorten_limit[1])
                if not a and not b:
                    return self
        except TietzeLimit:
            return self

    def eliminate_free(self, max_total=200000):
        """Eliminate every eliminable generator not in `keep`, with growing allowance."""
        try:
            for g in (0, 4, 16, 64, 256, 10**9):
                while self.eliminate_all(growth=g, max_total=max_total):
                    pass
                if all(x in self.keep for x in self.generators):
                    break
        except TietzeLimit:
            pass
        return self

    def renumbered(self):
        order = sorted(self.generators)
        number = {g: i for i, g in enumerate(order, 1)}

        def ren(w):
            return tuple(number[x] if x > 0 else -number[-x] for x in w)
        relators = sorted((ren(w) for w in self.relators.values()), key=lambda w: (len(w), w))
        return order, relators, [ren(w) for w in self.carried]


# ───────────────────────── presentations as results ─────────────────────────

def nice_form(r):
    """Display form of a cyclic relator class: r or r⁻¹, whichever has more positive letters, then
    its least rotation for the order (|x|, sign) (Booth's algorithm, linear time)."""
    pos = sum(1 for x in r if x > 0)
    w = r if 2 * pos >= len(r) else inverse_word(r)
    enc = tuple(2 * abs(x) + (x < 0) for x in w)
    rot = least_rotation(enc)
    k = next(i for i in range(len(enc)) if enc[i:] + enc[:i] == rot)
    return w[k:] + w[:k]


def _tex_name(n):
    head = n.rstrip('0123456789')
    tail = n[len(head):]
    return f'{head}_{{{tail}}}' if tail else n


class GroupPresentation:
    """⟨names | relators⟩. `complete` False means: these relations hold but may not suffice."""

    def __init__(self, names, relators, complete=True, note='', words=None):
        self.names = list(names)
        rels = [cyclic_reduce(tuple(r)) for r in relators]
        rels = [r for r in rels if r]
        seen, out = set(), []
        for r in sorted(rels, key=lambda w: (len(w), w)):
            k = canonical(r)
            if k not in seen:
                seen.add(k)
                out.append(nice_form(r))
        self.relators = out
        self.complete = complete
        self.note = note
        self.words = words      # optional: the names as words in the input generators

    def __repr__(self):
        rel = ', '.join(rel_text(r, self.names) for r in self.relators)
        return f'⟨ {", ".join(self.names)} | {rel} ⟩' + ('' if self.complete else '  (relations found; completeness not proved)')

    def tex(self):
        tn = [_tex_name(n) for n in self.names]
        rel = ',\\ '.join(rel_tex(r, tn) for r in self.relators) if self.relators else r'\ '
        return r'\langle ' + ', '.join(tn) + r' \mid ' + rel + r' \rangle'

    @property
    def size(self):
        return sum(map(len, self.relators))

    def abelianization(self):
        return abelianization(len(self.names), self.relators)

    def simplified(self, keep_input=True, seconds=5):
        """Tietze: shorten relators; with keep_input=False also eliminate generators."""
        P = Presentation(len(self.names), self.relators, seconds=seconds,
                         keep=range(1, len(self.names) + 1) if keep_input else ())
        P.simplify(growth=0 if keep_input else 4, max_total=20000)
        order, rels, _ = P.renumbered()
        return GroupPresentation([self.names[i - 1] for i in order], rels, self.complete, self.note)


def _power_form(r):
    """r = u^m with u primitive (as a cyclic word): (u, m)."""
    n = len(r)
    for d in range(1, n + 1):
        if n % d == 0 and r[:d] * (n // d) == r:
            return r[:d], n // d
    return r, 1


def rel_text(r, names):
    u, m = _power_form(r)
    if m > 1 and len(u) > 1:
        return f'({word_text(u, names)})^{m}'
    return word_text(r, names)


def rel_tex(r, texnames):
    u, m = _power_form(r)
    if m > 1 and len(u) > 1:
        return f'({word_tex(u, texnames)})^{{{m}}}'
    return word_tex(r, texnames)


def abelianization(n, relators):
    """H₁ as an invariant-factor string, by the Smith normal form over ℤ (FLINT)."""
    if n == 0:
        return '1'
    if not relators:
        return 'ℤ' if n == 1 else f'ℤ^{n}'
    rows = []
    for r in relators:
        v = [0] * n
        for x in r:
            v[abs(x) - 1] += 1 if x > 0 else -1
        rows.append(v)
    M = flint.fmpz_mat(rows)
    S = M.snf()
    diag = [abs(int(S[i, i])) for i in range(min(S.nrows(), S.ncols()))]
    free = n - sum(1 for d in diag if d != 0)
    tors = [d for d in diag if d > 1]
    parts = [f'ℤ/{d}' for d in tors]
    if free:
        parts.append('ℤ' if free == 1 else f'ℤ^{free}')
    return ' × '.join(parts) if parts else '1'


# ───────────────────────── Todd–Coxeter (HLT with coincidences) ─────────────────────────

def to_letters(w):
    return [2 * (x - 1) if x > 0 else 2 * (-x - 1) + 1 for x in w]


def todd_coxeter(ngens, relators, subgroup, max_cosets=2_000_000, seconds=20):
    """A complete, compacted coset table of ⟨subgroup⟩ in ⟨ngens | relators⟩, or EnumerationLimit."""
    deadline = monotonic() + seconds
    rels = [to_letters(r) for r in relators if r]
    subs = [to_letters(w) for w in subgroup if w]
    # also scan the cyclic conjugates of each relator? HLT scans each relator at every coset, enough.
    width = 2 * ngens
    inv = [x ^ 1 for x in range(width)]
    table = [[-1] * width]
    parent = [0]

    def find(c):
        while parent[c] != c:
            parent[c] = parent[parent[c]]
            c = parent[c]
        return c

    def define(c, x):
        if len(table) >= max_cosets:
            raise EnumerationLimit('coset limit')
        d = len(table)
        table.append([-1] * width)
        parent.append(d)
        table[c][x] = d
        table[d][inv[x]] = c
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
        while queue:
            g = queue.pop(0)
            row = table[g]
            for x in range(width):
                d = row[x]
                if d < 0:
                    continue
                table[d][inv[x]] = -1
                u, v = find(g), find(d)
                if table[u][x] >= 0:
                    merge(v, table[u][x])
                elif table[v][inv[x]] >= 0:
                    merge(u, table[v][inv[x]])
                else:
                    table[u][x] = v
                    table[v][inv[x]] = u

    def scan_and_fill(a, word):
        n = len(word)
        f, i, b, j = a, 0, a, n - 1
        while True:
            while i <= j and table[f][word[i]] >= 0:
                f = table[f][word[i]]
                i += 1
            if i > j:
                if f != b:
                    coincidence(f, b)
                return
            while j >= i and table[b][inv[word[j]]] >= 0:
                b = table[b][inv[word[j]]]
                j -= 1
            if j < i:
                coincidence(f, b)
                return
            if i == j:
                table[f][word[i]] = b
                table[b][inv[word[i]]] = f
                return
            define(f, word[i])

    for word in subs:
        scan_and_fill(0, word)
    c, steps = 0, 0
    while c < len(table):
        if parent[c] == c:
            for word in rels:
                if parent[c] != c:
                    break
                scan_and_fill(c, word)
            if parent[c] == c:
                for x in range(width):
                    if table[c][x] < 0:
                        define(c, x)
        c += 1
        steps += 1
        if steps % 256 == 0 and monotonic() > deadline:
            raise EnumerationLimit('time limit')
    live = [c for c in range(len(table)) if parent[c] == c]
    number = {c: i for i, c in enumerate(live)}
    compact = [[number[find(table[c][x])] for x in range(width)] for c in live]
    return compact


def verify_table(table, relators, subgroup):
    """None if the table is a complete coset table of ⟨subgroup⟩ in ⟨gens | relators⟩."""
    width = len(table[0])
    for row in table:
        if any(d < 0 for d in row):
            return 'undefined entry'
    for c, row in enumerate(table):
        for x in range(width):
            if table[row[x]][x ^ 1] != c:
                return 'inverse columns disagree'
    for r in relators:
        word = to_letters(r)
        for c in range(len(table)):
            d = c
            for x in word:
                d = table[d][x]
            if d != c:
                return 'a relator does not close'
    for w in subgroup:
        d = 0
        for x in to_letters(w):
            d = table[d][x]
        if d != 0:
            return 'a subgroup generator does not fix coset 1'
    seen, stack = {0}, [0]
    while stack:
        c = stack.pop()
        for d in table[c]:
            if d not in seen:
                seen.add(d)
                stack.append(d)
    if len(seen) != len(table):
        return 'coset graph is not connected'
    return None


def coset_index(ngens, relators, subgroup, max_cosets=2_000_000, seconds=20):
    """(index, table) with the table verified, or (None, reason)."""
    try:
        T = todd_coxeter(ngens, relators, subgroup, max_cosets=max_cosets, seconds=seconds)
    except EnumerationLimit as e:
        return None, str(e)
    err = verify_table(T, relators, subgroup)
    if err:
        return None, err
    return len(T), T


# ───────────────────────── Reidemeister–Schreier ─────────────────────────

def reidemeister_schreier(table, ngens, relators, subgroup):
    """The stabiliser K of coset 0, presented on Schreier generators.

    Returns (schreier, rels, sigma): schreier[j] = (c, x) for the non-tree entry c --x--> d;
    rels = the relators of K in the Schreier generators (1-based, signed); sigma[i] = the i-th
    subgroup word rewritten in the Schreier generators.
    """
    n = len(table)
    width = 2 * ngens
    # BFS spanning tree
    tree = {}
    order = [0]
    seen = [False] * n
    seen[0] = True
    for c in order:
        for x in range(width):
            d = table[c][x]
            if not seen[d]:
                seen[d] = True
                tree[(c, x)] = True
                tree[(d, x ^ 1)] = True
                order.append(d)
    index = {}
    schreier = []
    for c in range(n):
        for x in range(0, width, 2):
            if (c, x) not in tree:
                schreier.append((c, x))
                index[(c, x)] = len(schreier)

    def sym(c, x):
        if x % 2 == 0:
            return index.get((c, x), 0)
        d = table[c][x]
        j = index.get((d, x ^ 1), 0)
        return -j

    def rewrite(c, word):
        out = []
        for x in to_letters(word):
            s = sym(c, x)
            if s:
                out.append(s)
            c = table[c][x]
        return free_reduce(out), c

    rels = []
    for r in relators:
        for c in range(n):
            w, _ = rewrite(c, r)
            if w:
                rels.append(w)
    sigma = [rewrite(0, w)[0] for w in subgroup]
    return schreier, rels, sigma


def subgroup_presentation(table, ngens, relators, subgroup, names, seconds=10, max_letters=200000,
                          schreier_value=None):
    """A presentation of H = ⟨subgroup⟩ on its given generators.

    Reidemeister–Schreier gives H on Schreier generators s_e (non-tree table entries) with the input
    generators x_i = σ_i(s). Tietze eliminations then remove the s_e. Any s_e left over is sent to
    `schreier_value(c, x)`, which may return a word u in the input generators with s_e = u in H
    (checked by the caller); the relation s_e⁻¹u then eliminates it. Returns a GroupPresentation
    (complete), possibly with leftover generators s_j, or None past the letter cap."""
    schreier, rels, sigma = reidemeister_schreier(table, ngens, relators, subgroup)
    m = len(schreier)
    k = len(subgroup)
    if sum(map(len, rels)) > max_letters:
        return None
    allrels = list(rels) + [free_reduce((-(m + i + 1),) + tuple(sigma[i])) for i in range(k)]
    P = Presentation(m + k, allrels, seconds=seconds, keep=range(m + 1, m + k + 1))
    cap = min(max_letters, max(20000, 3 * P.total_length()))
    P.eliminate_free(max_total=cap)
    left = sorted(g for g in P.generators if g <= m)
    if left and schreier_value is not None and monotonic() < P.deadline:
        for g in left:
            c, x = schreier[g - 1]
            u = schreier_value(c, x)
            if u is not None:
                P.add(free_reduce((-g,) + tuple(m + abs(t) if t > 0 else -(m + abs(t)) for t in u)))
        P.eliminate_free(max_total=cap)
    P.deadline = min(P.deadline, monotonic() + 1)
    P.simplify(growth=0)
    left = sorted(g for g in P.generators if g <= m)
    order, rels2, _ = P.renumbered()
    if not left:
        return GroupPresentation(names, rels2, True)
    nm = [f's{j + 1}' for j in range(len(left))] + list(names)
    out = GroupPresentation(nm, rels2, True, note=f'with {len(left)} extra generator(s) s_j ∈ Γ (Schreier generators, listed in .extra) that Tietze moves did not eliminate')
    out.extra_entries = [schreier[g - 1] for g in left]
    return out


# ───────────────────────── finite groups from a Cayley graph ─────────────────────────

def cayley_presentation(r, elements_key, mult, identity, cap=10000):
    """For a finite group generated by r letters: BFS the Cayley graph; every non-tree edge gives a
    relator τ(t)·s·τ(ts)⁻¹. These present the group on the generators (the Cayley complex with its
    2-cells is simply connected). Returns (order, relators) or None past cap."""
    letters = [i for i in range(1, r + 1)]
    key0 = elements_key(identity)
    words = {key0: ()}
    vals = {key0: identity}
    queue = [key0]
    rels = []
    qi = 0
    while qi < len(queue):
        k = queue[qi]
        qi += 1
        t = vals[k]
        for s in letters:
            y = mult(t, s)
            ky = elements_key(y)
            if ky not in words:
                if len(words) >= cap:
                    return None
                words[ky] = words[k] + (s,)
                vals[ky] = y
                queue.append(ky)
            else:
                rel = free_reduce(words[k] + (s,) + inverse_word(words[ky]))
                if rel:
                    rels.append(rel)
    return len(words), rels
