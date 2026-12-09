"""Dedekind zeta ζ_k(2), Borel's covolume formula, and Bloch-Wigner volumes at every place.

Ports PresentationCalc/js/zeta.js and PresentationCalc/js/placeVolumes.js, using PARI's
lfun when available for high-precision ζ_k(2) over arbitrary number fields.
"""

from __future__ import annotations

import cmath
import math
from fractions import Fraction

from .arithmetic import gp

ZETA2 = math.pi * math.pi / 6.0


# ───────────────────────── Dedekind zeta ζ_k(2) & Borel covolume ─────────────────────────


def hurwitz2(x: float) -> float:
    """ζ(2, x) = Σ_{n >= 0} (n + x)^-2 for x > 0 via Euler-Maclaurin."""
    s = 0.0
    N = 20
    for n in range(N):
        d = n + x
        s += 1.0 / (d * d)
    y = N + x
    s += 1.0 / y + 1.0 / (2.0 * y * y)
    B = (1 / 6, -1 / 30, 1 / 42, -1 / 30, 5 / 66)
    for k, bk in enumerate(B, 1):
        s += bk / (y ** (2 * k + 1))
    return s


def kronecker(D: int, n: int) -> int:
    """Kronecker symbol (D / n) for n >= 1 and discriminant D."""
    r = 1
    while n % 2 == 0:
        n //= 2
        m = D % 8
        if m % 2 == 0:
            return 0
        if m in (3, 5):
            r = -r
    a = D % n
    while a != 0:
        while a % 2 == 0:
            a //= 2
            if n % 8 in (3, 5):
                r = -r
        a, n = n, a
        if a % 4 == 3 and n % 4 == 3:
            r = -r
        a %= n
    return r if n == 1 else 0


def L2(D: int) -> float:
    """Dirichlet L-value L(2, χ_D) for a fundamental discriminant D."""
    m = abs(D)
    s = 0.0
    for a in range(1, m + 1):
        c = kronecker(D, a)
        if c:
            s += c * hurwitz2(a / m)
    return s / (m * m)


def _field_degree(K) -> int:
    if getattr(K, "is_Q", False):
        return 1
    for attr in ("degree", "deg", "n"):
        v = getattr(K, attr, None)
        if v is not None:
            return int(v)
    return 1


def _field_disc(K) -> int:
    if getattr(K, "is_Q", False):
        return 1
    d = getattr(K, "disc", None)
    if d is not None:
        return int(d)
    nf = getattr(K, "nf", None)
    if nf is not None:
        # PARI nf structure: nf[3] is the field discriminant (1-indexed in GP, 0-indexed in cypari -> nf[2])
        return int(gp("eval")(f"({nf}).disc")) if False else int(nf[2])
    return 1


def zeta_k2(K) -> dict:
    """Compute ζ_k(2) for a TraceField (or NumberField / RationalField) K.

    Returns {value, method, digits}.
    """
    deg = _field_degree(K)
    if deg == 1:
        return {"value": ZETA2, "method": "exact", "digits": 15}
    disc = _field_disc(K)
    if deg == 2:
        return {"value": ZETA2 * L2(disc), "method": "L-function", "digits": 14}
    # Use PARI's Dedekind zeta via lfun(nf, 2) for high precision on higher-degree fields
    try:
        nf = getattr(K, "nf", None)
        if nf is not None:
            val = float(gp("real")(gp("lfun")(nf, 2)))
            if math.isfinite(val) and val > 0:
                return {"value": val, "method": "PARI lfun", "digits": 15}
    except Exception:
        pass
    # Fallback: Euler product over small primes
    P = 50000
    sieve = bytearray(P + 1)
    log_z = 0.0
    nf = getattr(K, "nf", None)
    for p in range(2, P + 1):
        if sieve[p]:
            continue
        for j in range(p * p, P + 1, p):
            sieve[j] = 1
        try:
            prs = gp("idealprimedec")(nf, p)
            for idx in range(1, len(prs) + 1):
                f = int(prs[idx][4])
                log_z -= math.log1p(-(p ** (-2 * f)))
        except Exception:
            pass
    log_z += 1.0 / (P * math.log(P))
    return {"value": math.exp(log_z), "method": "Euler product", "digits": 6}


def recognize_rational(x: float, *, max_den: int = 240, rel: float = 3e-6) -> Fraction | None:
    """Return the simplest Fraction a/b (b <= max_den) within rel * |x| of x, or None."""
    if not math.isfinite(x) or abs(x) < 1e-12:
        return None
    sign = -1 if x < 0 else 1
    y = abs(x)
    h0, h1 = 0, 1
    k0, k1 = 1, 0
    for _ in range(40):
        a = math.floor(y)
        h0, h1 = h1, a * h1 + h0
        k0, k1 = k1, a * k1 + k0
        if k1 > max_den:
            break
        if abs(h1 / k1 - abs(x)) <= rel * abs(x):
            return Fraction(sign * h1, k1)
        frac = y - a
        if frac < 1e-12:
            break
        y = 1.0 / frac
    return None


def borel_covolume(K, A, place_kind: str) -> dict | None:
    """Borel's covolume formula for P(O^1) in PSL2(R) (place_kind='real') or PSL2(C) ('complex').

    Requires A to be split at exactly one archimedean place (real or complex).
    Returns {covol, disc, zeta2, ram_factor, place_kind}.
    """
    n = _field_degree(K)
    disc = abs(_field_disc(K))
    zk = zeta_k2(K)
    z2 = zk["value"]
    ram_factor = 1
    for pr in getattr(A, "ram_finite", []):
        if getattr(K, "is_Q", False):
            np = int(pr)
        else:
            # PARI prime ideal: pr[1] = p, pr[4] = f
            np = int(pr[1]) ** int(pr[4]) if not isinstance(pr, int) else int(pr)
        ram_factor *= (np - 1)
    if place_kind == "real":
        covol = 8.0 * math.pi * (disc ** 1.5) * z2 * ram_factor / ((4.0 * math.pi * math.pi) ** n)
    elif place_kind == "complex":
        covol = (disc ** 1.5) * z2 * ram_factor / ((4.0 * math.pi * math.pi) ** (n - 1))
    else:
        return None
    return {
        "covol": covol,
        "disc": disc,
        "zeta2": z2,
        "ram_factor": ram_factor,
        "place_kind": place_kind,
    }


# ───────────────────────── Bloch-Wigner dilogarithm ─────────────────────────

_BERN = (
    1 / 6, -1 / 30, 1 / 42, -1 / 30, 5 / 66, -691 / 2730, 7 / 6, -3617 / 510,
    43867 / 798, -174611 / 330, 854513 / 138, -236364091 / 2730,
    8553103 / 6, -23749461029 / 870, 8615841276005 / 14322,
)
_LI2_COEF = tuple(b / math.factorial(2 * i + 3) for i, b in enumerate(_BERN))


def _im_li2_near0(w: complex) -> float:
    om = 1.0 - w
    u = complex(-math.log(abs(om)), -math.atan2(om.imag, om.real))
    u2 = u * u
    s = u - 0.25 * u2
    p = u * u2
    for c in _LI2_COEF:
        s += c * p
        p *= u2
        if abs(p) * abs(c) < 1e-18:
            break
    return s.imag


def bloch_wigner(z: complex) -> float:
    """Bloch-Wigner dilogarithm D(z) = Im Li_2(z) + arg(1 - z) log|z|."""
    if not (math.isfinite(z.real) and math.isfinite(z.imag)):
        return 0.0
    cands: list[tuple[complex, int]] = [(z, 1), (1.0 - z, -1)]
    if abs(z) > 0:
        cands.append((1.0 / z, -1))
        cands.append(((z - 1.0) / z, 1))
    if abs(1.0 - z) > 0:
        cands.append((1.0 / (1.0 - z), 1))
        cands.append((z / (z - 1.0), -1))
    chosen = None
    for w, s in cands:
        if math.isfinite(w.real) and math.isfinite(w.imag) and abs(w) <= 1.0 + 1e-12 and w.real <= 0.5 + 1e-12:
            chosen = (w, s)
            break
    if chosen is None:
        chosen = cands[0]
    w, s = chosen
    r = abs(w)
    if r < 1e-300 or abs(w.imag) < 1e-300:
        return 0.0
    return s * (_im_li2_near0(w) + math.atan2(-w.imag, 1.0 - w.real) * math.log(r))


# ───────────────────────── H^3 hyperboloid & Dirichlet fundamental cycle ─────────────────────────

def _mscale(M: tuple[complex, complex, complex, complex]) -> tuple[complex, complex, complex, complex]:
    s = max(abs(x) for x in M) or 1.0
    return (M[0] / s, M[1] / s, M[2] / s, M[3] / s)


def _mmul(A, B):
    return (
        A[0] * B[0] + A[1] * B[2],
        A[0] * B[1] + A[1] * B[3],
        A[2] * B[0] + A[3] * B[2],
        A[2] * B[1] + A[3] * B[3],
    )


def _madj(M):
    return (M[3], -M[1], -M[2], M[0])


def _mdet(M) -> complex:
    return M[0] * M[3] - M[1] * M[2]


def _act_h3(g, X: tuple[float, float, float, float]) -> tuple[float, float, float, float]:
    x, y, z, t = X
    H = (complex(t + z, 0.0), complex(x, y), complex(x, -y), complex(t - z, 0.0))
    gs = (g[0].conjugate(), g[2].conjugate(), g[1].conjugate(), g[3].conjugate())
    K = _mmul(_mmul(g, H), gs)
    d = abs(_mdet(g))
    return (K[1].real / d, K[1].imag / d, (K[0].real - K[3].real) / (2.0 * d), (K[0].real + K[3].real) / (2.0 * d))


def _det4(m) -> float:
    a, b, c, d = m
    s0 = a[0] * b[1] - a[1] * b[0]
    s1 = a[0] * b[2] - a[2] * b[0]
    s2 = a[0] * b[3] - a[3] * b[0]
    s3 = a[1] * b[2] - a[2] * b[1]
    s4 = a[1] * b[3] - a[3] * b[1]
    s5 = a[2] * b[3] - a[3] * b[2]
    c5 = c[2] * d[3] - c[3] * d[2]
    c4 = c[1] * d[3] - c[3] * d[1]
    c3 = c[1] * d[2] - c[2] * d[1]
    c2 = c[0] * d[3] - c[3] * d[0]
    c1 = c[0] * d[2] - c[2] * d[0]
    c0 = c[0] * d[1] - c[1] * d[0]
    return s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0


def _kernel3(p, q, r):
    def minor(i, j, k):
        return (
            p[i] * (q[j] * r[k] - q[k] * r[j])
            - p[j] * (q[i] * r[k] - q[k] * r[i])
            + p[k] * (q[i] * r[j] - q[j] * r[i])
        )
    return (minor(1, 2, 3), -minor(0, 2, 3), minor(0, 1, 3), -minor(0, 1, 2))


def _vsum(ps):
    return tuple(sum(p[i] for p in ps) for i in range(4))


def _near(a, b, eps: float) -> bool:
    return (
        abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2]) + abs(a[3] - b[3])
        < eps * max(1.0, a[3])
    )


def _hull_faces(P, tol: float = 1e-9):
    K = [(p[0] / p[3], p[1] / p[3], p[2] / p[3]) for p in P]
    m = len(K)

    def d3(a, b):
        return (a[0] - b[0], a[1] - b[1], a[2] - b[2])

    def cross(a, b):
        return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])

    def dot3(a, b):
        return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

    faces = []
    keys = set()
    for a in range(m):
        for b in range(a + 1, m):
            for c in range(b + 1, m):
                n = cross(d3(K[b], K[a]), d3(K[c], K[a]))
                ln = math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2])
                if not (ln > 1e-14):
                    continue
                u = (n[0] / ln, n[1] / ln, n[2] / ln)
                pos = neg = 0
                on = []
                for i in range(m):
                    s = dot3(u, d3(K[i], K[a]))
                    if abs(s) <= tol:
                        on.append(i)
                    elif s > 0:
                        pos += 1
                    else:
                        neg += 1
                if pos and neg:
                    continue
                key = tuple(on)
                if key in keys:
                    continue
                keys.add(key)
                if len(on) > 3:
                    cen = tuple(sum(K[i][j] for i in on) / len(on) for j in range(3))
                    e1 = d3(K[on[0]], cen)
                    l1 = math.sqrt(dot3(e1, e1)) or 1.0
                    x1 = (e1[0] / l1, e1[1] / l1, e1[2] / l1)
                    y1 = cross(u, x1)
                    on.sort(key=lambda i: math.atan2(dot3(d3(K[i], cen), y1), dot3(d3(K[i], cen), x1)))
                faces.append(on)
    E = sum(len(f) for f in faces) / 2.0
    return faces if abs(m - E + len(faces) - 2.0) < 1e-6 else None


def dirichlet_cycle(walls: list[dict], *, basepoint: tuple[float, float, float, float] = (0.0, 0.0, 0.0, 1.0), tol: float = 1e-8) -> dict:
    """Build the fundamental cycle (Bloch invariant chain) of a finite-volume Dirichlet polyhedron in H^3.

    Each wall in `walls` is a dict:
      - 'elem': tuple of 4 complex numbers (a, b, c, d) for the neighbor cell matrix g_i
      - 'word': tuple/list of nonzero ints (±1, ±2, ...) expressing g_i in the input generators
      - 'cov': optional 4-tuple (x, y, z, t) such that the domain is {X : x X0 + y X1 + z X2 - t X3 <= 0};
               computed from g_i * basepoint - basepoint if omitted.
    """
    n = len(walls)
    if n < 4:
        return {"ok": False, "reason": "few"}
    O = basepoint
    elems = [_mscale(tuple(w["elem"])) for w in walls]
    P = [_act_h3(g, O) for g in elems]

    F_forms = []
    for i, w in enumerate(walls):
        if "cov" in w and w["cov"] is not None:
            x, y, z, t = w["cov"]
        else:
            # Bisector {X : <X, P_i - O>_L <= 0} where <X, Y>_L = X0Y0 + X1Y1 + X2Y2 - X3Y3
            # Since <O, O>_L = -1 and <O, P_i>_L < -1, <O, P_i - O>_L < 0, so cov = P_i - O!
            x, y, z, t = P[i][0] - O[0], P[i][1] - O[1], P[i][2] - O[2], P[i][3] - O[3]
        s = math.sqrt(x * x + y * y + z * z + t * t) or 1.0
        F_forms.append((x / s, y / s, z / s, -t / s))

    def dot(f, X):
        return f[0] * X[0] + f[1] * X[1] + f[2] * X[2] + f[3] * X[3]

    def norm_ideal(X):
        return (X[0] / X[3], X[1] / X[3], X[2] / X[3], 1.0)

    verts = []
    ideal_verts = []
    for i in range(n):
        for j in range(i + 1, n):
            for k in range(j + 1, n):
                X = _kernel3(F_forms[i], F_forms[j], F_forms[k])
                e = math.sqrt(sum(c * c for c in X))
                if not (e > 1e-12):
                    continue
                X = tuple(c / e for c in X)
                if X[3] < 0:
                    X = tuple(-c for c in X)
                inside = True
                for m in range(n):
                    if m in (i, j, k):
                        continue
                    if dot(F_forms[m], X) > tol:
                        inside = False
                        break
                if not inside:
                    continue
                q = X[0] * X[0] + X[1] * X[1] + X[2] * X[2] - X[3] * X[3]
                if q > 1e-7:
                    return {"ok": False, "reason": "ideal", "vertices": len(verts)}
                if q >= -1e-7:
                    if not (X[3] > 1e-9):
                        return {"ok": False, "reason": "ideal", "vertices": len(verts)}
                    Y = norm_ideal(X)
                    if any(_near(v["X"], Y, 1e-6) for v in ideal_verts):
                        continue
                    on = [m for m in range(n) if abs(dot(F_forms[m], Y)) <= 10 * tol]
                    ideal_verts.append({"X": Y, "on": on, "ideal": True})
                    continue
                s = math.sqrt(-q)
                X = tuple(c / s for c in X)
                if any(_near(v["X"], X, 1e-7) for v in verts):
                    continue
                on = [m for m in range(n) if abs(dot(F_forms[m], X)) <= tol * max(1.0, X[3])]
                verts.append({"X": X, "on": on, "ideal": False})

    all_verts = verts + ideal_verts
    if len(all_verts) < 4:
        return {"ok": False, "reason": "few"}
    face_count = len({m for v in all_verts for m in v["on"]})
    edges = sum(len(v["on"]) for v in all_verts) / 2.0
    if abs(len(all_verts) - edges + face_count - 2.0) > 1e-6:
        return {"ok": False, "reason": "euler", "vertices": len(all_verts)}

    words = [()] + [tuple(w["word"]) for w in walls]
    simplices = []
    orient = lambda pts: 1 if _det4(pts) > 0 else -1
    simple = 0
    ID = (1 + 0j, 0j, 0j, 1 + 0j)

    for v in verts:
        cells = [{"g": ID, "word": (), "p": O}]
        idx = 0
        while idx < len(cells) and len(cells) <= 64:
            g = cells[idx]["g"]
            word = cells[idx]["word"]
            idx += 1
            y = _act_h3(_madj(g), v["X"])
            u = next((x for x in verts if _near(x["X"], y, 1e-6)), None)
            if u is None:
                return {"ok": False, "reason": "cell", "vertices": len(verts)}
            for j in u["on"]:
                h = _mscale(_mmul(g, elems[j]))
                p = _act_h3(h, O)
                if any(_near(x["p"], p, 1e-6) for x in cells):
                    continue
                cells.append({"g": h, "word": word + tuple(walls[j]["word"]), "p": p})
        r0 = v["X"][3] * O[3] - v["X"][0] * O[0] - v["X"][1] * O[1] - v["X"][2] * O[2]
        if len(cells) > 64 or any(
            abs((x["p"][3] * v["X"][3] - x["p"][0] * v["X"][0] - x["p"][1] * v["X"][1] - x["p"][2] * v["X"][2]) - r0) > 1e-6 * abs(r0)
            for x in cells
        ):
            return {"ok": False, "reason": "cell", "vertices": len(verts)}
        if len(cells) == 4:
            i, j, k = v["on"]
            simplices.append({"w": orient([O, P[i], P[j], P[k]]) / 4.0, "pos": [[0], [i + 1], [j + 1], [k + 1]]})
            simple += 1
            continue
        faces = _hull_faces([x["p"] for x in cells])
        if faces is None:
            return {"ok": False, "reason": "cell", "vertices": len(verts)}
        base = len(words)
        for x in cells:
            words.append(x["word"])
        all_idx = [base + i for i in range(len(cells))]
        cC = _vsum([x["p"] for x in cells])
        wt = 1.0 / len(cells)
        for f in faces:
            if len(f) == 3:
                a, b, c = f
                simplices.append({
                    "w": orient([cC, cells[a]["p"], cells[b]["p"], cells[c]["p"]]) * wt,
                    "pos": [all_idx, [base + a], [base + b], [base + c]],
                })
                continue
            cF = _vsum([cells[i]["p"] for i in f])
            f_idx = [base + i for i in f]
            for s in range(len(f)):
                a, b = f[s], f[(s + 1) % len(f)]
                simplices.append({
                    "w": orient([cC, cF, cells[a]["p"], cells[b]["p"]]) * wt,
                    "pos": [all_idx, f_idx, [base + a], [base + b]],
                })

    # Ideal vertices (cusps)
    def is_parabolic(g):
        t = g[0] + g[3]
        dt = _mdet(g)
        if abs(dt) < 1e-24:
            return False
        r = (t * t) / dt
        return abs(r - 4.0) < 1e-4

    cusp_words = []
    for iv in ideal_verts:
        walk = [{"g": ID, "word": (), "p": O}]
        p_word = None
        idx = 0
        while idx < len(walk) and len(walk) <= 256 and p_word is None:
            g = walk[idx]["g"]
            word = walk[idx]["word"]
            idx += 1
            y = norm_ideal(_act_h3(_madj(g), iv["X"]))
            u = next((x for x in ideal_verts if _near(x["X"], y, 1e-5)), None)
            if u is None:
                return {"ok": False, "reason": "cusp-cell", "vertices": len(verts)}
            for j in u["on"]:
                h = _mscale(_mmul(g, elems[j]))
                p = _act_h3(h, O)
                w_next = word + tuple(walls[j]["word"])
                if not _near(p, O, 1e-6):
                    y_next = norm_ideal(_act_h3(_madj(h), iv["X"]))
                    if _near(y_next, iv["X"], 1e-5) and is_parabolic(h):
                        p_word = w_next
                        break
                if any(_near(x["p"], p, 1e-6) for x in walk):
                    continue
                walk.append({"g": h, "word": w_next, "p": p})
        if p_word is None:
            return {"ok": False, "reason": "cusp-parabolic", "vertices": len(verts)}
        cusp_words.append(p_word)

    def match_vert(Y):
        q = Y[0] * Y[0] + Y[1] * Y[1] + Y[2] * Y[2] - Y[3] * Y[3]
        if q >= -1e-6:
            yn = norm_ideal(Y)
            return next((x for x in ideal_verts if _near(x["X"], yn, 1e-5)), None)
        return next((x for x in verts if _near(x["X"], Y, 1e-5)), None)

    def d3(a, b):
        return (a[0] - b[0], a[1] - b[1], a[2] - b[2])

    def cross3(a, b):
        return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])

    def dot3(a, b):
        return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

    cusp_cones = []
    for ci, iv in enumerate(ideal_verts):
        for u0 in all_verts:
            if u0 is iv:
                continue
            shared0 = [m for m in iv["on"] if m in u0["on"]]
            if len(shared0) < 2:
                continue
            e_cells = [{"g": ID, "word": (), "p": O}]
            idx = 0
            while idx < len(e_cells) and len(e_cells) <= 64:
                g = e_cells[idx]["g"]
                word = e_cells[idx]["word"]
                idx += 1
                gi = _madj(g)
                c_back = match_vert(_act_h3(gi, iv["X"]))
                u_back = match_vert(_act_h3(gi, u0["X"]))
                if c_back is None or u_back is None:
                    return {"ok": False, "reason": "cusp-edge", "vertices": len(verts)}
                sh = [m for m in c_back["on"] if m in u_back["on"]]
                if len(sh) < 2:
                    return {"ok": False, "reason": "cusp-edge", "vertices": len(verts)}
                for j in sh:
                    h = _mscale(_mmul(g, elems[j]))
                    p = _act_h3(h, O)
                    if any(_near(x["p"], p, 1e-6) for x in e_cells):
                        continue
                    e_cells.append({"g": h, "word": word + tuple(walls[j]["word"]), "p": p})
            if len(e_cells) < 3 or len(e_cells) > 64:
                return {"ok": False, "reason": "cusp-edge", "vertices": len(verts)}
            if len(e_cells) > 3:
                K_pts = [(x["p"][0] / x["p"][3], x["p"][1] / x["p"][3], x["p"][2] / x["p"][3]) for x in e_cells]
                cen = tuple(sum(p[j] for p in K_pts) / len(K_pts) for j in range(3))
                axis = d3(iv["X"][:3], (u0["X"][0] / u0["X"][3], u0["X"][1] / u0["X"][3], u0["X"][2] / u0["X"][3]))
                al = math.sqrt(dot3(axis, axis)) or 1.0
                nrm = (axis[0] / al, axis[1] / al, axis[2] / al)
                e1 = d3(K_pts[0], cen)
                l1 = math.sqrt(dot3(e1, e1)) or 1.0
                x1 = (e1[0] / l1, e1[1] / l1, e1[2] / l1)
                y1 = cross3(nrm, x1)
                order = sorted(
                    range(len(e_cells)),
                    key=lambda a: math.atan2(dot3(d3(K_pts[a], cen), y1), dot3(d3(K_pts[a], cen), x1)),
                )
                e_cells = [e_cells[i] for i in order]
            base = len(words)
            for x in e_cells:
                words.append(x["word"])
            cusp_cones.append((ci, e_cells, base))

    cusp_base = len(words)
    for ci, e_cells, base in cusp_cones:
        c_idx = cusp_base + ci
        iv = ideal_verts[ci]
        if len(e_cells) == 3:
            simplices.append({
                "w": orient([iv["X"], e_cells[0]["p"], e_cells[1]["p"], e_cells[2]["p"]]) / 3.0,
                "pos": [[c_idx], [base], [base + 1], [base + 2]],
            })
            continue
        cF = _vsum([x["p"] for x in e_cells])
        f_idx = [base + i for i in range(len(e_cells))]
        wt = 1.0 / len(e_cells)
        for s in range(len(e_cells)):
            b = (s + 1) % len(e_cells)
            simplices.append({
                "w": orient([iv["X"], cF, e_cells[s]["p"], e_cells[b]["p"]]) * wt,
                "pos": [[c_idx], f_idx, [base + s], [base + b]],
            })

    return {
        "ok": True,
        "words": words,
        "cusps": cusp_words,
        "simplices": simplices,
        "vertices": len(verts),
        "ideal_vertices": len(ideal_verts),
        "simple": simple,
    }


def _word_matrix(word, gens):
    M = (1 + 0j, 0j, 0j, 1 + 0j)
    for l in word:
        g = gens[abs(l) - 1]
        M = _mscale(_mmul(M, g if l > 0 else _madj(g)))
    return M


def cycle_sum(cycle: dict, gens: list[tuple[complex, complex, complex, complex]], z: complex) -> float:
    pts = []
    for w in cycle["words"]:
        M = _word_matrix(w, gens)
        v0 = M[0] * z + M[1]
        v1 = M[2] * z + M[3]
        s = max(abs(v0), abs(v1)) or 1.0
        pts.append((v0 / s, v1 / s))
    for pw in cycle.get("cusps", []):
        M = _word_matrix(pw, gens)
        ad = M[0] - M[3]
        if abs(M[2]) >= abs(M[1]):
            v0, v1 = ad, 2.0 * M[2]
        else:
            v0, v1 = -2.0 * M[1], ad
        s = max(abs(v0), abs(v1)) or 1.0
        pts.append((v0 / s, v1 / s))

    def br(u, v):
        return u[0] * v[1] - u[1] * v[0]

    def D4(v0, v1, v2, v3):
        den = br(v3, v0) * br(v2, v1)
        if abs(den) < 1e-300:
            return 0.0
        return bloch_wigner((br(v3, v1) * br(v2, v0)) / den)

    total = 0.0
    for simp in cycle["simplices"]:
        A, B, C, E = simp["pos"]
        s = 0.0
        for a in A:
            for b in B:
                for c in C:
                    for e in E:
                        s += D4(pts[a], pts[b], pts[c], pts[e])
        total += simp["w"] * s / (len(A) * len(B) * len(C) * len(E))
    return total


def _gens_at_place(F, G, inf_place):
    out = []
    for g in G:
        es = F.entries(g)
        if F.is_Q:
            out.append(tuple(complex(float(x), 0.0) for x in es))
        else:
            out.append(tuple(complex(F.acb_of(x, inf_place, 80)) for x in es))
    return out


_Z_TRIES = (complex(3 / 7, 0.0), complex(-5 / 11, 0.0))


def place_volumes(cycle: dict, F, G, infs, discrete_place) -> dict:
    """Evaluate the Bloch-Wigner volume at every archimedean place in `infs`."""
    if not cycle or not cycle.get("ok"):
        return {"ok": False, "reason": cycle.get("reason", "none") if cycle else "none"}

    def raw(inf_pl):
        gens = _gens_at_place(F, G, inf_pl)
        return [cycle_sum(cycle, gens, z) for z in _Z_TRIES]

    here = raw(discrete_place.F_inf)
    v = here[0]
    if not (abs(v) > 1e-6):
        return {"ok": False, "reason": "zero"}
    sign = 1.0 if v > 0 else -1.0
    z_err = max(here) - min(here)
    at = {}
    for pl in infs:
        if pl.F_inf is None:
            continue
        xs = raw(pl.F_inf)
        err = max(xs) - min(xs)
        z_err = max(z_err, err)
        at[pl.label] = {"value": sign * xs[0], "err": err}
    if not (z_err <= 1e-6 * max(1.0, abs(v))):
        return {"ok": False, "reason": "zdep", "z_err": z_err}
    return {"ok": True, "value": abs(v), "at": at, "z_err": z_err}
