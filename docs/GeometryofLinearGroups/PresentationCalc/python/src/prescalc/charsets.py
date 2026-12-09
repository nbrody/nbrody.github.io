"""Generator classification & characteristic sets across all places.

Port of PresentationCalc/js/charSets.js: for each generator g_i and each place
(real places -> H^2, complex places -> H^3, unbounded finite primes -> Bruhat-Tits tree T_{q+1}),
classifies g_i as identity, torsion, elliptic, parabolic, or hyperbolic (loxodromic/glide reflection)
and computes its translation length, rotation angle, fixed points, and axis.
"""

from __future__ import annotations

import cmath
import math
from fractions import Fraction

from .algebra import F_prime_above
from .arithmetic import (
    RationalPrime,
    classify_element,
    element_order,
)
from .tree import LocalPlace


def _fmt(x: float) -> str:
    if abs(x) < 1e-12:
        return "0"
    s = f"{x:.6g}"
    if "e" in s or "E" in s:
        m, e = s.lower().split("e")
        return f"{m}×10^{int(e)}"
    return s


def _fmt_c(z: complex) -> str:
    s = max(1e-300, abs(z))
    re = 0.0 if abs(z.real) < 1e-10 * s else z.real
    im = 0.0 if abs(z.imag) < 1e-10 * s else z.imag
    if im == 0.0:
        return _fmt(re)
    im_t = "i" if abs(im) == 1.0 else f"{_fmt(abs(im))}i"
    if re == 0.0:
        return f"-{im_t}" if im < 0 else im_t
    return f"{_fmt(re)} {'-' if im < 0 else '+'} {im_t}"


def _angle_text(k: int, n: int) -> str:
    g = math.gcd(2 * k, n)
    num = (2 * k) // g
    den = n // g
    top = "π" if num == 1 else f"{num}π"
    return top if den == 1 else f"{top}/{den}"


def _rat_str(r: Fraction) -> str:
    return str(r.numerator) if r.denominator == 1 else f"{r.numerator}/{r.denominator}"


def _sqrt_parts(D: Fraction) -> tuple[Fraction, int]:
    """Factor |D| = s^2 * m with s rational and m squarefree positive integer."""
    num = abs(D.numerator) * D.denominator
    s = 1
    m = 1
    d = 2
    n = num
    while d * d <= n and d <= 10000:
        cnt = 0
        while n % d == 0:
            n //= d
            cnt += 1
        if cnt:
            s *= d ** (cnt // 2)
            if cnt % 2:
                m *= d
        d += 1 if d == 2 else 2
    if n > 1:
        r = math.isqrt(n)
        if r * r == n:
            s *= r
        else:
            m *= n
    return Fraction(s, D.denominator), m


def _surd_str(x: Fraction, y: Fraction, m: int, imag: bool = False) -> str:
    if m == 1 and not imag:
        return _rat_str(x + y)
    root = "" if m == 1 else f"√{m}"
    ya = abs(y)
    if ya == 1:
        coef = root
    elif ya.denominator == 1:
        coef = f"{ya.numerator}{root}"
    else:
        coef = f"({ya.numerator}/{ya.denominator}){root}"
    term = (f"{coef}i" if coef else "i") if imag else (coef or "1")
    if x == 0:
        return f"-{term}" if y < 0 else term
    return f"{_rat_str(x)} {'-' if y < 0 else '+'} {term}"


def _eval_at_inf(F, x, place) -> complex:
    if F.is_Q:
        return complex(float(x), 0.0)
    return complex(F.acb_of(x, place, 80))


def _arch_points(F, g, place, real: bool) -> dict:
    a_f, b_f, c_f, d_f = F.entries(g)
    if F.is_Q and real:
        a, b, c, d = Fraction(a_f), Fraction(b_f), Fraction(c_f), Fraction(d_f)
        if c == 0:
            if a == d:
                return {"one": "∞"}
            z = _rat_str(b / (d - a))
            inf_att = abs(a) > abs(d)
            return {"att": "∞" if inf_att else z, "rep": z if inf_att else "∞", "pair": ["∞", z]}
        amd = a - d
        tr = a + d
        D = amd * amd + 4 * b * c
        x = amd / (2 * c)
        if D == 0:
            return {"one": _rat_str(x)}
        s, sq = _sqrt_parts(D)
        y = s / (2 * c)
        if D < 0:
            return {
                "upper": _surd_str(x, abs(y), sq, True),
                "pair": [_surd_str(x, y, sq, True), _surd_str(x, -y, sq, True)],
            }
        plus = _surd_str(x, y, sq)
        minus = _surd_str(x, -y, sq)
        att, rep = (plus, minus) if tr >= 0 else (minus, plus)
        return {"att": att, "rep": rep, "pair": [plus, minus]}

    a = _eval_at_inf(F, a_f, place)
    b = _eval_at_inf(F, b_f, place)
    c = _eval_at_inf(F, c_f, place)
    d = _eval_at_inf(F, d_f, place)
    if F.is_zero(c_f):
        if F.is_zero(a_f - d_f):
            return {"one": "∞"}
        z = _fmt_c(b / (d - a))
        inf_att = abs(a) > abs(d)
        return {"att": "∞" if inf_att else z, "rep": z if inf_att else "∞", "pair": ["∞", z]}
    tr = a + d
    det = a * d - b * c
    sD = cmath.sqrt(tr * tr - 4 * det)
    z1 = ((a - d) + sD) / (2 * c)
    z2 = ((a - d) - sD) / (2 * c)
    if abs(sD) < 1e-12 * max(1.0, abs(tr)):
        return {"one": _fmt_c(z1)}
    first = abs(tr + sD) >= abs(tr - sD)
    upper = z1 if z1.imag > 0 else z2
    return {
        "att": _fmt_c(z1 if first else z2),
        "rep": _fmt_c(z2 if first else z1),
        "pair": [_fmt_c(z1), _fmt_c(z2)],
        "upper": _fmt_c(upper),
    }


def _arch_cell(F, g, idx: int, place, real: bool, cls_info: dict) -> dict:
    if cls_info["type"] == "identity":
        return {
            "cls": "identity",
            "text": "trivial",
            "detail": f"g{idx + 1} is scalar (trivial in PGL2).",
        }
    pts = _arch_points(F, g, place, real)
    a_f, b_f, c_f, d_f = F.entries(g)
    a = _eval_at_inf(F, a_f, place)
    b = _eval_at_inf(F, b_f, place)
    c = _eval_at_inf(F, c_f, place)
    d = _eval_at_inf(F, d_f, place)
    tr = a + d
    det = a * d - b * c
    t = (tr * tr) / det
    t_real = abs(t.imag) <= 1e-9 * max(1.0, abs(t))
    n = cls_info.get("order")

    if cls_info["type"] == "parabolic":
        z = pts.get("one", "∞")
        bdry = "∂H²" if real else "∂H³"
        return {
            "cls": "parabolic",
            "text": "parabolic",
            "fixed_point": z,
            "detail": f"parabolic fixing {z} ∈ {bdry}",
        }

    if real and det.real < 0 and n == 2:
        p = pts["pair"]
        return {
            "cls": "torsion",
            "text": "reflection (ord 2)",
            "order": 2,
            "axis": p,
            "detail": f"reflection of order 2 fixing geodesic ({p[0]}, {p[1]})",
        }

    if n or (t_real and 0.0 <= t.real < 4.0):
        theta = 2.0 * math.acos(min(1.0, math.sqrt(max(0.0, t.real)) / 2.0))
        if n:
            k = max(1, round((theta * n) / (2.0 * math.pi)))
            ang = _angle_text(k, n)
        else:
            ang = f"{_fmt(theta)}"
        if real:
            about = f"about {pts.get('upper', '?')} ∈ H²"
        else:
            p = pts["pair"]
            about = f"about axis ({p[0]}, {p[1]})"
        if n:
            return {
                "cls": "torsion",
                "text": f"torsion, ord {n}",
                "order": n,
                "angle": theta,
                "detail": f"order {n}: rotation by {ang} {about}",
            }
        return {
            "cls": "elliptic",
            "text": "elliptic",
            "angle": theta,
            "detail": f"elliptic (infinite order): rotation by {ang} {about}",
        }

    # Hyperbolic / loxodromic
    u = t - 2.0
    lam = 0.5 * (u + cmath.sqrt(u * u - 4.0))
    if abs(lam) < 1.0:
        lam = 1.0 / lam
    ell = math.log(abs(lam))
    theta = math.atan2(lam.imag, lam.re if hasattr(lam, "re") else lam.real)
    axis = [pts["rep"], pts["att"]]
    if real and det.real < 0:
        return {
            "cls": "hyperbolic",
            "text": f"glide (ℓ≈{_fmt(ell)})",
            "translation_length": ell,
            "axis": axis,
            "detail": f"glide reflection, ℓ ≈ {_fmt(ell)} along ({axis[0]} → {axis[1]})",
        }
    if real or abs(theta) < 1e-9:
        return {
            "cls": "hyperbolic",
            "text": f"hyperbolic (ℓ≈{_fmt(ell)})",
            "translation_length": ell,
            "axis": axis,
            "detail": f"hyperbolic, ℓ ≈ {_fmt(ell)} along ({axis[0]} → {axis[1]})",
        }
    return {
        "cls": "hyperbolic",
        "text": f"loxodromic (ℓ≈{_fmt(ell)})",
        "translation_length": ell,
        "rotation_angle": abs(theta),
        "axis": axis,
        "detail": f"loxodromic, ℓ ≈ {_fmt(ell)}, θ ≈ {_fmt(abs(theta))} along ({axis[0]} → {axis[1]})",
    }


def _tree_cell(F, P_prime, g, idx: int, cls_info: dict) -> dict:
    if cls_info["type"] == "identity":
        return {
            "cls": "identity",
            "text": "trivial",
            "detail": f"g{idx + 1} is scalar (trivial in PGL2).",
        }
    tr = F.tr(g)
    det = F.det(g)
    vt = float("inf") if F.is_zero(tr) else 2 * P_prime.val(tr) - P_prime.val(det)
    n = cls_info.get("order")
    if vt < 0:
        ell = int(-vt)
        return {
            "cls": "hyperbolic",
            "text": f"hyperbolic (ℓ={ell})",
            "translation_length": ell,
            "detail": f"hyperbolic on tree, translation length ℓ = {ell} {'edge' if ell == 1 else 'edges'}",
        }
    # Elliptic or torsion on the tree: compute displacement of base vertex o
    try:
        LP = LocalPlace(F, P_prime)
        o = LP.o
        go = LP.act(g, o)
        d0 = LP.dist(o, go)
        if d0 == 0:
            fix = "fixes base vertex o"
        elif d0 % 2 == 0:
            fix = f"fixes a vertex at distance {d0 // 2} from o"
        else:
            fix = f"inverts an edge at distance {(d0 - 1) // 2} from o"
    except Exception:
        fix = "elliptic (bounded) on tree"

    if n:
        return {
            "cls": "torsion",
            "text": f"torsion, ord {n}",
            "order": n,
            "detail": f"order {n}; {fix}",
        }
    if cls_info["type"] == "parabolic":
        return {
            "cls": "elliptic",
            "text": "parabolic (fixes end)",
            "detail": f"unipotent; {fix} and fixes an end",
        }
    return {
        "cls": "elliptic",
        "text": "elliptic",
        "detail": f"elliptic (infinite order); {fix}",
    }


def generator_table(F, K, A, G, S, infs) -> dict:
    """Compute the per-generator classification table across all archimedean places and primes in S.

    Returns dict with:
      columns: list of {key, label, space, kind, bounded}
      rows: list (one per generator) of list of cell dicts
      generators: list of {name, type, order}
    """
    gen_info = []
    for i, g in enumerate(G):
        cls_res = classify_element(F, g)
        typ = cls_res[0] if isinstance(cls_res, tuple) else cls_res
        ord_ = cls_res[1] if isinstance(cls_res, tuple) and len(cls_res) > 1 else element_order(F, g)
        if ord_ is None and typ in ("elliptic", "torsion", "finite"):
            ord_ = element_order(F, g)
        gen_info.append({"name": f"g{i + 1}", "type": typ, "order": ord_})

    columns = []
    rows: list[list[dict]] = [[] for _ in G]

    # Archimedean places
    for pl in infs:
        real = pl.kind == "real"
        columns.append({
            "key": pl.label,
            "label": pl.label,
            "space": "H²" if real else "H³",
            "kind": pl.kind,
            "bounded": bool(pl.ramified),
        })
        for i, g in enumerate(G):
            if pl.F_inf is None:
                rows[i].append({"cls": "unknown", "text": "?", "detail": "no embedding available"})
            else:
                try:
                    rows[i].append(_arch_cell(F, g, i, pl.F_inf, real, gen_info[i]))
                except Exception as e:
                    rows[i].append({"cls": "error", "text": "err", "detail": str(e)})

    # Unbounded finite primes S
    for pr in S:
        lbl = K.prime_label(pr)
        P_prime = RationalPrime(F, pr) if F.is_Q else F_prime_above(F, K, pr)
        q = int(P_prime.q)
        columns.append({
            "key": f"p_{lbl}",
            "label": lbl,
            "space": f"T_{q + 1}",
            "kind": "tree",
            "bounded": False,
        })
        for i, g in enumerate(G):
            try:
                rows[i].append(_tree_cell(F, P_prime, g, i, gen_info[i]))
            except Exception as e:
                rows[i].append({"cls": "error", "text": "err", "detail": str(e)})

    return {"columns": columns, "rows": rows, "generators": gen_info}


def format_generator_table_text(tbl: dict) -> str:
    """Format generator_table() as an aligned plain-text table."""
    if not tbl or not tbl.get("columns"):
        return ""
    cols = tbl["columns"]
    headers = ["gen"] + [f"{c['label']} ({c['space']})" + (" [compact]" if c["bounded"] else "") for c in cols]
    data_rows = []
    for gen, row in zip(tbl["generators"], tbl["rows"]):
        data_rows.append([gen["name"]] + [cell["text"] for cell in row])
    widths = [max(len(headers[j]), *(len(r[j]) for r in data_rows)) for j in range(len(headers))]
    sep = " | "
    lines = [
        sep.join(headers[j].ljust(widths[j]) for j in range(len(headers))),
        "-+-".join("-" * w for w in widths),
    ]
    for r in data_rows:
        lines.append(sep.join(r[j].ljust(widths[j]) for j in range(len(headers))))
    return "\n".join(lines)


def format_generator_table_markdown(tbl: dict) -> str:
    """Format generator_table() as a Markdown table."""
    if not tbl or not tbl.get("columns"):
        return ""
    cols = tbl["columns"]
    headers = ["Generator"] + [f"{c['label']} ({c['space']})" + (" *(compact)*" if c["bounded"] else "") for c in cols]
    lines = [
        "| " + " | ".join(headers) + " |",
        "| " + " | ".join("---" for _ in headers) + " |",
    ]
    for gen, row in zip(tbl["generators"], tbl["rows"]):
        cells = [f"`{gen['name']}`"] + [cell["text"] for cell in row]
        lines.append("| " + " | ".join(cells) + " |")
    return "\n".join(lines)
