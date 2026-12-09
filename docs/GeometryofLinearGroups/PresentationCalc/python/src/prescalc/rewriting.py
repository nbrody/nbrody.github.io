"""Knuth-Bendix shortlex completion for pruning redundant relators.

Port of PresentationCalc/js/rewriting.js.
Words are lists of nonzero integers ±(k+1) representing generators and their inverses.
"""

from __future__ import annotations

from time import monotonic

from .arithmetic import cyclic_reduce, free_reduce, inverse_word


def _rank(x: int) -> int:
    return 2 * x if x > 0 else -2 * x + 1


def _shortlex_less(u: list[int], v: list[int]) -> bool:
    if len(u) != len(v):
        return len(u) < len(v)
    for a, b in zip(u, v):
        if a != b:
            return _rank(a) < _rank(b)
    return False


class _TrieNode:
    __slots__ = ("next", "rule")

    def __init__(self, size: int):
        self.next: list[_TrieNode | None] = [None] * size
        self.rule: _Rule | None = None


class _Rule:
    __slots__ = ("lhs", "rhs", "alive")

    def __init__(self, lhs: list[int], rhs: list[int]):
        self.lhs = lhs
        self.rhs = rhs
        self.alive = True


class RewritingSystem:
    """Shortlex string rewriting system on m generators and their inverses."""

    def __init__(
        self,
        m: int,
        *,
        max_rules: int = 3000,
        max_len: int = 40,
        max_work: float = float("inf"),
        deadline: float = float("inf"),
    ):
        self.m = m
        self.max_rules = max_rules
        self.max_len = max_len
        self.max_work = max_work
        self.deadline = deadline
        self.work = 0
        self.rules: list[_Rule] = []
        self.trie = _TrieNode(2 * m)
        self.live = 0
        self.done = 0
        self.truncated = False
        for x in range(1, m + 1):
            self._add([x, -x], [])
            self._add([-x, x], [])

    @staticmethod
    def _slot(x: int) -> int:
        return 2 * x - 2 if x > 0 else -2 * x - 1

    def _add(self, lhs: list[int], rhs: list[int]) -> _Rule:
        r = _Rule(lhs, rhs)
        self.rules.append(r)
        self.live += 1
        node = self.trie
        for i in range(len(lhs) - 1, -1, -1):
            s = self._slot(lhs[i])
            nxt = node.next[s]
            if nxt is None:
                nxt = _TrieNode(2 * self.m)
                node.next[s] = nxt
            node = nxt
        node.rule = r
        return r

    def _kill(self, r: _Rule) -> None:
        r.alive = False
        self.live -= 1
        node: _TrieNode | None = self.trie
        for i in range(len(r.lhs) - 1, -1, -1):
            if node is None:
                break
            node = node.next[self._slot(r.lhs[i])]
        if node is not None and node.rule is r:
            node.rule = None

    def reduce(self, w: list[int]) -> list[int]:
        """Return the irreducible form of word w."""
        out: list[int] = []
        pending = list(reversed(w))
        guard = 0
        trie = self.trie
        while pending:
            guard += 1
            if guard > 2_000_000:
                raise RuntimeError("internal: rewriting does not terminate")
            self.work += 1
            out.append(pending.pop())
            node: _TrieNode | None = trie
            hit: _Rule | None = None
            L = 0
            for t in range(len(out) - 1, -1, -1):
                node = node.next[self._slot(out[t])]
                if node is None:
                    break
                if node.rule is not None:
                    hit = node.rule
                    L = len(out) - t
                    break
            if hit is not None:
                del out[-L:]
                for j in range(len(hit.rhs) - 1, -1, -1):
                    pending.append(hit.rhs[j])
        return out

    def equate(self, u: list[int], v: list[int]) -> None:
        a = self.reduce(u)
        b = self.reduce(v)
        if a == b:
            return
        if _shortlex_less(a, b):
            a, b = b, a
        if len(a) > self.max_len or self.live >= self.max_rules:
            self.truncated = True
            return
        self._add(a, b)

    def _reducible_lhs(self, r: _Rule) -> bool:
        w = r.lhs
        trie = self.trie
        for e in range(len(w) - 1, -1, -1):
            node: _TrieNode | None = trie
            for t in range(e, -1, -1):
                node = node.next[self._slot(w[t])]
                if node is None:
                    break
                if node.rule is not None and node.rule is not r:
                    return True
        return False

    def add_relator(self, r: list[int]) -> None:
        cr = cyclic_reduce(r)
        if not cr:
            return
        for u in (cr, inverse_word(cr)):
            n = len(u)
            for i in range(n):
                if self.work > self.max_work or monotonic() > self.deadline:
                    self.truncated = True
                    return
                rot = u[i:] + u[:i]
                h = (n + 2) // 2
                self.equate(rot[:h], inverse_word(rot[h:]))

    @staticmethod
    def _contains_subword(hay: list[int], needle: list[int]) -> bool:
        L, k = len(hay), len(needle)
        if k > L:
            return False
        first = needle[0]
        for s in range(L - k + 1):
            if hay[s] == first and hay[s : s + k] == needle:
                return True
        return False

    def complete(self) -> bool:
        """Resolve critical pairs until complete or a resource limit is hit."""
        i = self.done
        while i < len(self.rules):
            if self.work > self.max_work or self.live >= self.max_rules or monotonic() > self.deadline:
                self.truncated = True
                self.done = i
                return False
            r = self.rules[i]
            i += 1
            if not r.alive:
                continue
            if self._reducible_lhs(r):
                self._kill(r)
                self.equate(r.lhs, r.rhs)
                continue
            r.rhs = self.reduce(r.rhs)
            for j in range(i):
                if not r.alive:
                    break
                old = self.rules[j]
                if not old.alive:
                    continue
                if old is not r and self._contains_subword(old.lhs, r.lhs):
                    self._kill(old)
                    self.equate(old.lhs, old.rhs)
                    if self._reducible_lhs(r):
                        self._kill(r)
                        self.equate(r.lhs, r.rhs)
                        break
                    continue
                self._pair(r, old)
                if r.alive and self._reducible_lhs(r):
                    self._kill(r)
                    self.equate(r.lhs, r.rhs)
                    break
        self.done = len(self.rules)
        return not self.truncated

    def _pair(self, r1: _Rule, r2: _Rule) -> None:
        if not r1.alive or not r2.alive:
            return
        self._overlaps(r1, r2)
        if r1 is not r2:
            self._overlaps(r2, r1)

    def _overlaps(self, r1: _Rule, r2: _Rule) -> None:
        p, q = r1.lhs, r2.lhs
        lim = min(len(p), len(q))
        for k in range(1, lim):
            if p[-k:] == q[:k]:
                if not r1.alive or not r2.alive:
                    return
                self.equate(r1.rhs + q[k:], p[:-k] + r2.rhs)

    def kills(self, r: list[int]) -> bool:
        cr = cyclic_reduce(r)
        if not cr:
            return True
        for i in range(len(cr)):
            rot = cr[i:] + cr[:i]
            if not cyclic_reduce(self.reduce(rot)):
                return True
        return False


def prune_relators(
    m: int,
    relators: list[list[int]],
    *,
    work: int = 2_000_000,
    seconds: float = 4.0,
    max_rules: int = 4000,
    max_len: int = 0,
) -> dict:
    """Drop redundant relators using Knuth-Bendix completion (sound, not necessarily complete)."""
    t0 = monotonic()
    deadline = t0 + seconds
    lst: list[list[int]] = []
    seen: set[tuple[int, ...]] = set()
    for w in relators:
        c = cyclic_reduce(list(w))
        if c:
            k = tuple(c)
            if k not in seen:
                seen.add(k)
                lst.append(c)
    lst.sort(key=lambda w: (len(w), [_rank(x) for x in w]))
    longest = len(lst[-1]) if lst else 0
    ML = max_len or max(24, 2 * longest)

    S = RewritingSystem(m, max_rules=max_rules, max_len=ML, max_work=work / 2, deadline=deadline)
    kept: list[list[int]] = []
    for r in lst:
        if S.kills(r):
            continue
        kept.append(r)
        S.add_relator(r)
        S.complete()

    left = work - min(S.work, work / 2)
    if len(kept) <= 250:
        for i in range(len(kept) - 1, -1, -1):
            if len(kept) <= 1 or left <= 0 or monotonic() > deadline:
                break
            T = RewritingSystem(m, max_rules=max_rules, max_len=ML, max_work=left / (i + 1), deadline=deadline)
            for j, r in enumerate(kept):
                if j != i and not T.truncated:
                    T.add_relator(r)
            if not T.truncated:
                T.complete()
            left -= T.work
            if T.kills(kept[i]):
                kept.pop(i)

    return {
        "relators": kept,
        "dropped": len(lst) - len(kept),
        "ms": int(1000 * (monotonic() - t0)),
    }


def prune_presentation(pres, *, work: int = 2_000_000, seconds: float = 3.0):
    """Prune redundant relators of a GroupPresentation, verifying H1 is unchanged."""
    from .cgt import GroupPresentation, abelianization

    if pres is None or not pres.relators or len(pres.relators) <= 1 or not pres.names:
        return pres
    m = len(pres.names)
    try:
        ab_before = abelianization(m, pres.relators)
    except Exception:
        ab_before = None
    res = prune_relators(m, pres.relators, work=work, seconds=seconds)
    if not res["dropped"]:
        return pres
    if ab_before is not None:
        try:
            ab_after = abelianization(m, res["relators"])
            if ab_after != ab_before:
                return pres
        except Exception:
            return pres
    out = GroupPresentation(
        pres.names,
        res["relators"],
        pres.complete,
        words=getattr(pres, "words", None),
        note=getattr(pres, "note", ""),
    )
    if hasattr(pres, "extra"):
        out.extra = pres.extra
    out.pruned = {"before": len(pres.relators), "dropped": res["dropped"], "ms": res["ms"]}
    return out
