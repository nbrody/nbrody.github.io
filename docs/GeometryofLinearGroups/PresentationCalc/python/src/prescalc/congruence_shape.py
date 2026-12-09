"""Congruence closure Δ of Γ ⊂ Λ = PGL₂(ℤ[1/S]): index, levels, matrix patterns, and Dickson images.

Port of PresentationCalc/js/congruenceShape.js, integrated with congruence_index and
scan_deficient_levels from sarith_q_orbits.py.
"""

from __future__ import annotations

from time import monotonic
import math

from .sarith_q_cosets import _prim, reduce_to_lambda
from .sarith_q_orbits import (
    _det_class,
    _prime_of,
    _sl_order,
    congruence_index,
    kernel_zero,
    scan_deficient_levels,
)


def _mul_mod(A: tuple[int, int, int, int], B: tuple[int, int, int, int], q: int) -> tuple[int, int, int, int]:
    return (
        (A[0] * B[0] + A[1] * B[2]) % q,
        (A[0] * B[1] + A[1] * B[3]) % q,
        (A[2] * B[0] + A[3] * B[2]) % q,
        (A[2] * B[1] + A[3] * B[3]) % q,
    )


def _lifts_mod(K_gens: list[tuple[tuple[int, int, int, int], int]], q: int) -> list[tuple[int, int, int, int]]:
    out = []
    for M, u in K_gens:
        ui = pow(u % q, -1, q)
        out.append(tuple(((x % q) * ui) % q for x in M))
    out.append(((q - 1) % q, 0, 0, (q - 1) % q))
    return out


def _image_mod(gens: list[tuple[int, int, int, int]], q: int, cap: int) -> dict | None:
    one = (1 % q, 0, 0, 1 % q)
    H = [one]
    seen = {one}
    i = 0
    while i < len(H):
        cur = H[i]
        i += 1
        for g in gens:
            y = _mul_mod(cur, g, q)
            if y not in seen:
                if len(H) >= cap:
                    return None
                seen.add(y)
                H.append(y)
    return {"elements": H, "order": len(H) // (2 if q > 2 else 1)}


def _hnf(rows: list[list[int]], q: int) -> list[list[int]]:
    B: list[list[int]] = []
    pool = [[x % q for x in r] for r in rows]
    for col in range(4):
        e = [0, 0, 0, 0]
        e[col] = q
        pool.append(e)
        piv = None
        rest = []
        for r in pool:
            if r[col] == 0:
                rest.append(r)
                continue
            if piv is None:
                piv = list(r)
                continue
            a, b = piv[col], r[col]
            x0, y0, x1, y1 = 1, 0, 0, 1
            while b:
                k = a // b
                a, b = b, a - k * b
                x0, x1 = x1, x0 - k * x1
                y0, y1 = y1, y0 - k * y1
            np = [x0 * piv[i] + y0 * r[i] for i in range(4)]
            nr = [x1 * piv[i] + y1 * r[i] for i in range(4)]
            piv = np
            rest.append(nr)
        if piv is None:
            piv = [0, 0, 0, 0]
            piv[col] = q
        if piv[col] < 0:
            piv = [-v for v in piv]
        piv = [v % q if i > col else v for i, v in enumerate(piv)]
        B.append(piv)
        pool = [[v % q if i > col else v for i, v in enumerate(r)] for r in rest]
    for i in range(4):
        for j in range(i):
            k = B[j][i] // B[i][i]
            if k:
                B[j] = [B[j][t] - k * B[i][t] for t in range(4)]
    return B


def _lattice_index(B: list[list[int]]) -> int:
    res = 1
    for i in range(4):
        res *= B[i][i]
    return res


def _algebra_hull(gens: list[tuple[int, int, int, int]], q: int) -> list[list[int]]:
    B = _hnf([[1, 0, 0, 1]], q)
    for _ in range(64):
        rows = [list(r) for r in B]
        for b in B:
            bt = (b[0], b[1], b[2], b[3])
            for g in gens:
                rows.append(list(_mul_mod(bt, g, q)))
        C = _hnf(rows, q)
        if C == B:
            return B
        B = C
    return B


_NAMES = ("a", "b", "c", "d")


def _build_forms() -> list[tuple[int, int, int, int]]:
    out = []
    for i in range(81):
        f = tuple((i // (3**k)) % 3 - 1 for k in range(4))
        if all(x == 0 for x in f):
            continue
        first_nz = next(x for x in f if x != 0)
        if first_nz < 0:
            continue
        out.append(f)

    def _rank(f):
        nz = sum(1 for x in f if x)
        if nz == 1:
            return (0, 0 if f[1] else (1 if f[2] else 2))
        if f[0] == 1 and f[3] == -1 and not f[1] and not f[2]:
            return (1, 0)
        return (nz, 0)

    out.sort(key=_rank)
    return out


_FORMS = _build_forms()


def _forms_of_height(h: int) -> list[tuple[int, int, int, int]]:
    out = []
    n = 2 * h + 1
    for i in range(n**4):
        f = tuple((i // (n**k)) % n - h for k in range(4))
        if not any(abs(x) == h for x in f):
            continue
        first_nz = next((x for x in f if x != 0), 0)
        if first_nz < 0:
            continue
        out.append(f)
    out.sort(key=lambda f: (sum(1 for x in f if x), sum(abs(x) for x in f)))
    return out


def _det_lattice(rows: list[list[int]], n: int) -> int:
    pool = [list(r) for r in rows]
    det = 1
    for col in range(n):
        piv = None
        rest = []
        for r in pool:
            if r[col] == 0:
                rest.append(r)
                continue
            if piv is None:
                piv = r
                continue
            a, b = piv[col], r[col]
            x0, y0, x1, y1 = 1, 0, 0, 1
            while b:
                k = a // b
                a, b = b, a - k * b
                x0, x1 = x1, x0 - k * x1
                y0, y1 = y1, y0 - k * y1
            np = [x0 * piv[i] + y0 * r[i] for i in range(n)]
            nr = [x1 * piv[i] + y1 * r[i] for i in range(n)]
            piv = np
            rest.append(nr)
        if piv is None:
            return 0
        det *= abs(piv[col])
        pool = rest
    return det


def _solution_index(conds: list[dict]) -> int:
    if not conds:
        return 1
    n = len(conds)
    M = 1
    for c in conds:
        M *= c["m"]
    cols = [[c["f"][i] % c["m"] for c in conds] for i in range(4)]
    rows = cols + [[c["m"] if j == k else 0 for k in range(n)] for j, c in enumerate(conds)]
    d = _det_lattice(rows, n)
    return M // d if d else 0


def _congruences_of(B: list[list[int]], q: int) -> list[dict] | None:
    target = _lattice_index(B)
    conds: list[dict] = []
    idx = 1
    if target == 1:
        return conds
    H = min(q // 2, 12)
    for h in range(1, max(1, H) + 1):
        for f in _FORMS if h == 1 else _forms_of_height(h):
            g = q
            for b in B:
                g = math.gcd(g, f[0] * b[0] + f[1] * b[1] + f[2] * b[2] + f[3] * b[3])
            if g <= 1:
                continue
            trial = conds + [{"f": f, "m": g}]
            t = _solution_index(trial)
            if t > idx:
                conds.append({"f": f, "m": g})
                idx = t
            if idx == target:
                return conds
    return None


def _lattice_of_conds(conds: list[dict], q: int) -> list[list[int]]:
    n = len(conds)
    if not n:
        return _hnf([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]], q)
    rows = []
    for i in range(4):
        e = [1 if k == i else 0 for k in range(4)]
        rows.append([c["f"][i] % c["m"] for c in conds] + e)
    for j, c in enumerate(conds):
        r = [0] * (n + 4)
        r[j] = c["m"]
        rows.append(r)
    pool = rows
    for col in range(n):
        piv = None
        rest = []
        for r in pool:
            if r[col] == 0:
                rest.append(r)
                continue
            if piv is None:
                piv = r
                continue
            a, b = piv[col], r[col]
            x0, y0, x1, y1 = 1, 0, 0, 1
            while b:
                k = a // b
                a, b = b, a - k * b
                x0, x1 = x1, x0 - k * x1
                y0, y1 = y1, y0 - k * y1
            np = [x0 * piv[i] + y0 * r[i] for i in range(n + 4)]
            nr = [x1 * piv[i] + y1 * r[i] for i in range(n + 4)]
            piv = np
            rest.append(nr)
        pool = rest
    return _hnf([r[n:] for r in pool], q)


def _sl_in_hull(B: list[list[int]], q: int, cap: int) -> int | None:
    if _lattice_index(B) == 1:
        return _sl_order(q) // (2 if q > 2 else 1)
    ranges = [q // B[i][i] for i in range(4)]
    if ranges[0] * ranges[1] * ranges[2] > cap:
        return None
    d4, r4 = B[3][3], ranges[3]
    count = 0
    for c1 in range(ranges[0]):
        b0 = B[0]
        for c2 in range(ranges[1]):
            b1 = B[1]
            for c3 in range(ranges[2]):
                b2 = B[2]
                a = (c1 * b0[0] + c2 * b1[0] + c3 * b2[0]) % q
                b = (c1 * b0[1] + c2 * b1[1] + c3 * b2[1]) % q
                c = (c1 * b0[2] + c2 * b1[2] + c3 * b2[2]) % q
                dp = (c1 * b0[3] + c2 * b1[3] + c3 * b2[3]) % q
                alpha = (a * d4) % q
                beta = (1 + b * c - a * dp) % q
                g = math.gcd(alpha, q)
                if beta % g:
                    continue
                period = q // g
                c0 = 0 if period == 1 else ((beta // g) * pow(alpha // g, -1, period)) % period
                if c0 < r4:
                    count += (r4 - 1 - c0) // period + 1
    return count // (2 if q > 2 else 1)


def _prune_conds(conds: list[dict], q: int, cap: int) -> list[dict]:
    keep = list(conds)
    want = _sl_in_hull(_lattice_of_conds(keep, q), q, cap)
    if want is None:
        return keep
    order = sorted(range(len(keep)), key=lambda i: -sum(1 for x in keep[i]["f"] if x))
    for i in order:
        c = conds[i]
        trial = [x for x in keep if x is not c]
        if len(trial) == len(keep):
            continue
        if _sl_in_hull(_lattice_of_conds(trial, q), q, cap) == want:
            keep = trial
    return keep


def _fixed_points(gens: list[tuple[int, int, int, int]], q: int, l: int, max_pts: int = 4) -> list[tuple[int, int]]:
    pts = []

    def fixes(x, y):
        for A in gens:
            u = (A[0] * x + A[1] * y) % q
            v = (A[2] * x + A[3] * y) % q
            if (u * y - v * x) % q != 0:
                return False
        return True

    for x in range(q):
        if len(pts) > max_pts:
            break
        if fixes(x, 1):
            pts.append((x, 1))
    for y in range(0, q, l):
        if len(pts) > max_pts:
            break
        if fixes(1, y):
            pts.append((1, y))
    return pts


def _order_mod_l(x: int, l: int) -> int:
    x %= l
    if x == 0:
        return 0
    y, n = x, 1
    while y != 1 % l:
        y = (y * x) % l
        n += 1
    return n


def _shape_mod_l(gens: list[tuple[int, int, int, int]], l: int, known, cap: int) -> dict:
    half = 2 if l > 2 else 1
    full = _sl_order(l) // half
    if known == "full":
        return {"kind": "full", "order": full}
    if all(A[1] == 0 and A[2] == 0 and A[0] == A[3] for A in gens):
        return {"kind": "trivial", "order": 1}
    pts = [(x, 1) for x in range(l)] + [(1, 0)]

    def act(A, P):
        u = (A[0] * P[0] + A[1] * P[1]) % l
        v = (A[2] * P[0] + A[3] * P[1]) % l
        return ((u * pow(v, -1, l)) % l, 1) if v else (1, 0)

    def fixed_by(As):
        return [P for P in pts if all(act(A, P) == P for A in As)]

    def eigen(A, P):
        return (A[2] * P[0] + A[3]) % l if P[1] else A[0]

    fixed = fixed_by(gens)
    if len(fixed) in (1, 2):
        Msize = half
        for A in gens:
            o = _order_mod_l(eigen(A, fixed[0]), l)
            if o:
                Msize = math.lcm(Msize, o)
        units = [x for x in range(1, l) if Msize % _order_mod_l(x, l) == 0] if Msize <= 12 else None
        return {
            "kind": "borel" if len(fixed) == 1 else "split",
            "points": fixed,
            "power": (l - 1) // Msize,
            "units": units,
            "order": ((l if len(fixed) == 1 else 1) * Msize) // half,
        }

    H = known if isinstance(known, dict) else _image_mod(gens, l, cap)
    order = H["order"] if H else None
    if order == full:
        return {"kind": "full", "order": order}

    cands = []
    for A in gens:
        for B in [None] + list(gens):
            fp = fixed_by([_mul_mod(A, B, l) if B is not None else A])
            if len(fp) == 2 and fp not in cands:
                cands.append(fp)
    for P, Q in cands:
        if all(
            (act(A, P) == P and act(A, Q) == Q) or (act(A, P) == Q and act(A, Q) == P)
            for A in gens
        ):
            return {"kind": "split-normalizer", "points": [P, Q], "order": order}

    if H is None:
        return {"kind": "unknown", "order": order}

    def is_pm1(A):
        return A[1] == 0 and A[2] == 0 and A[0] == A[3] and A[0] in (1, l - 1)

    max_ord = 1
    for A in H["elements"]:
        B, n = A, 1
        while not is_pm1(B) and n <= order:
            B = _mul_mod(B, A, l)
            n += 1
        if n > max_ord:
            max_ord = n
    if max_ord == order:
        sym = lambda x: x - l if 2 * x > l else x
        best_gen, best_sc = None, float("inf")
        for A in H["elements"]:
            B, n = A, 1
            while not is_pm1(B) and n <= order:
                B = _mul_mod(B, A, l)
                n += 1
            if n != order:
                continue
            h = tuple(sym(v) for v in A)
            sc = max(abs(v) for v in h) * 100 + sum(abs(v) for v in h) + (1 if h[0] < 0 else 0)
            if sc < best_sc:
                best_sc, best_gen = sc, h
        return {"kind": "cyclic", "order": order, "gen": best_gen, "cartan": order == (l + 1) // half}
    if 2 * max_ord == order:
        return {"kind": "dihedral", "order": order}
    return {"kind": {12: "A4", 24: "S4", 60: "A5"}.get(order, "unknown"), "order": order}


def congruence_text(cond: dict, with_modulus: bool = True) -> str:
    f, m = cond["f"], cond["m"]
    lhs, rhs = [], []
    for v, nm in zip(f, _NAMES):
        if v > 0:
            lhs.append(nm if v == 1 else f"{v}{nm}")
        elif v < 0:
            rhs.append(nm if v == -1 else f"{-v}{nm}")
    s = f"{' + '.join(lhs) or '0'} ≡ {' + '.join(rhs) or '0'}"
    return f"{s} (mod {m})" if with_modulus else s


def pattern_text(conds: list[dict]) -> dict:
    entry_mod = [1, 1, 1, 1]
    side = []
    for c in conds:
        nz = [i for i, v in enumerate(c["f"]) if v]
        if len(nz) == 1 and abs(c["f"][nz[0]]) == 1:
            entry_mod[nz[0]] = math.lcm(entry_mod[nz[0]], c["m"])
        else:
            side.append(c)
    merged: list[dict] = []
    for c in side:
        same = next((x for x in merged if x["f"] == c["f"]), None)
        if same:
            same["m"] = math.lcm(same["m"], c["m"])
        else:
            merged.append({"f": c["f"], "m": c["m"]})
    entry = lambda i: _NAMES[i] if entry_mod[i] == 1 else f"{entry_mod[i]}{_NAMES[i]}"
    matrix = f"({entry(0)} {entry(1)}; {entry(2)} {entry(3)})"
    by_mod: dict[int, list[str]] = {}
    for c in merged:
        by_mod.setdefault(c["m"], []).append(congruence_text(c, False))
    side_strs = [f"{', '.join(parts)} (mod {m})" for m, parts in by_mod.items()]
    return {
        "matrix": matrix,
        "side": side_strs,
        "plain": all(x == 1 for x in entry_mod) and not merged,
    }


def describe_closure(
    gens_int: list[tuple[int, int, int, int]],
    S: list[int],
    levels: list[int],
    *,
    cap: int = 300_000,
    joint_index: int | None = None,
) -> dict:
    """Describe the congruence closure Δ of Γ = ⟨gens_int⟩ ⊂ PGL₂(ℤ[1/S]) at the given prime-power levels."""
    S = [int(p) for p in S]
    K_gens, K_classes, _ = kernel_zero(gens_int, S)
    local = []
    for q in levels:
        l = _prime_of(q)
        k = 0
        x = q
        while x > 1:
            x //= l
            k += 1
        lifts = _lifts_mod(K_gens, q)
        B = _algebra_hull(lifts, q)
        H = None
        full_by_serre = False
        if l >= 5 and _lattice_index(B) == 1:
            small = _image_mod([tuple(v % l for v in A) for A in lifts], l, 2 * max(2 * (l + 1), 60) + 2)
            if small is None:
                full_by_serre = True
        if not full_by_serre:
            H = _image_mod(lifts, q, cap)
        found = _congruences_of(B, q)
        conds = _prune_conds(found, q, cap) if found is not None else None
        sl_hull = _sl_in_hull(B, q, cap)
        fixed = _fixed_points(lifts, q, l) if q <= 10000 else []
        ambient = _sl_order(q) // (2 if q > 2 else 1)
        order = ambient if full_by_serre else (H["order"] if H else None)
        exact = order is not None and sl_hull is not None and order == sl_hull
        mod_l = _shape_mod_l(
            [tuple(v % l for v in A) for A in lifts],
            l,
            "full" if full_by_serre else (H if k == 1 else None),
            cap,
        )
        full_kernel = ambient // (_sl_order(l) // (2 if l > 2 else 1))
        kernel = (order // mod_l["order"]) if (k > 1 and order is not None and mod_l.get("order")) else None
        by_mod_l = mod_l["kind"] in ("full", "trivial", "borel", "split", "cyclic") and (k == 1 or kernel == full_kernel)
        local.append({
            "q": q,
            "l": l,
            "k": k,
            "order": order,
            "count": _sl_order(q) if full_by_serre else (len(H["elements"]) if H else None),
            "ambient": ambient,
            "hull_index": _lattice_index(B),
            "conds": conds,
            "pattern": pattern_text(conds) if conds else None,
            "exact": exact,
            "sl_hull": sl_hull,
            "fixed": fixed if 0 < len(fixed) <= 2 else [],
            "inside": (sl_hull // order) if (order and sl_hull) else None,
            "mod_l": mod_l,
            "kernel": kernel,
            "full_kernel": full_kernel,
            "by_mod_l": by_mod_l,
        })

    # Determinant classes
    cls_set = [_det_class(g, S) for g in gens_int]
    basis = []
    for c in cls_set:
        if not c:
            continue
        for b in basis:
            if (c ^ b) < c:
                c ^= b
        if c:
            basis.append(c)
            basis.sort(reverse=True)

    def _cls_str(c: int) -> str:
        parts = []
        if c & 1:
            parts.append("-1")
        for i, p in enumerate(S):
            if c & (2 << i):
                parts.append(str(p))
        return "·".join(parts) or "1"

    return {
        "levels": list(levels),
        "N": math.prod(levels) if levels else 1,
        "index": joint_index,
        "local": local,
        "classes": {
            "gamma": K_classes,
            "lambda": 2 ** (len(S) + 1),
            "basis": [_cls_str(b) for b in basis],
        },
    }


def compute_congruence_closure_Q(G_mats, S: list[int], *, seconds: float = 4.0) -> dict | None:
    """Compute the full congruence closure Δ of Γ ⊂ PGL₂(ℤ[1/S]) over ℚ.

    Returns a dict with index [Λ : Δ], levels, determinant classes, and local patterns,
    or None if Γ cannot be reduced into PGL₂(ℤ[1/S]).
    """
    S = [int(p) for p in S]
    red = reduce_to_lambda(list(G_mats), S)
    if red is None or red.get("error"):
        return None
    gens = [_prim(m) for m in red["gens"]]
    levels = scan_deficient_levels(gens, S, deadline=monotonic() + min(seconds, 2.5))
    idx = congruence_index(gens, S, levels, seconds=seconds) if levels else None
    if not levels:
        # Still compute determinant class index even when SL₂(ℤ/N) is surjective at all primes
        _, K_classes, _ = kernel_zero(gens, S)
        idx = (2 ** (len(S) + 1)) // K_classes
    desc = describe_closure(gens, S, levels, joint_index=idx)
    desc["kernel_index"] = red.get("kernel_index", 1)
    desc["conjugated_at"] = red.get("conjugated_at", [])
    return desc


def format_congruence_text(cc: dict, S: list[int]) -> str:
    """Human-readable summary of congruence closure Δ."""
    if not cc:
        return ""
    lam = f"PGL₂(ℤ[1/{','.join(map(str, S))}])" if S else "PGL₂(ℤ)"
    parts = []
    if cc.get("index") is not None:
        parts.append(f"[{lam} : Δ] = {cc['index']}")
    if cc.get("kernel_index", 1) > 1:
        parts.append(f"(on index-{cc['kernel_index']} subgroup fixing vertices outside S)")
    cls = cc.get("classes", {})
    if cls:
        parts.append(f"det classes: {cls['gamma']}/{cls['lambda']}" + (f" ⟨{', '.join(cls['basis'])}⟩" if cls["basis"] else " (trivial)"))
    loc_strs = []
    for loc in cc.get("local", []):
        q = loc["q"]
        pat = loc.get("pattern")
        mod_l = loc.get("mod_l", {})
        if pat and not pat["plain"]:
            s = f"mod {q}: {pat['matrix']}"
            if pat["side"]:
                s += " with " + "; ".join(pat["side"])
            if loc.get("inside") and loc["inside"] > 1:
                s += f" (index {loc['inside']} inside hull)"
            loc_strs.append(s)
        elif mod_l and mod_l.get("kind") not in ("full", None):
            loc_strs.append(f"mod {loc['l']}: {mod_l['kind']} (order {mod_l.get('order')})")
    if loc_strs:
        parts.append("local: " + " | ".join(loc_strs))
    elif not cc.get("levels"):
        parts.append("surjective on PSL₂(ℤ/N) for all N coprime to S")
    return "; ".join(parts)
