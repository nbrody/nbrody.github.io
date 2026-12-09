# ── 9. Random input: a port of PresentationCalc/js/randomGroup.js (⌘-click on the die) ────────
#
# A random finitely generated subgroup of PGL₂ over a number field. Simple generating sets are the
# likely ones, but every ingredient has an unbounded tail:
#   · the number of generators: 2 + a geometric variable;
#   · the field: ℚ; one of the database's nine fields; ℚ(√d), d squarefree; a cyclotomic ℚ(ζ_n);
#     a pure field ℚ(p^{1/m}) (Eisenstein); or a cubic θ³ + aθ + b with no rational root;
#   · the entries: 0 often, otherwise ± a magnitude with P(|x| ≥ m) = m^{−α};
#   · the shape: generic, unipotent, diagonal, rotation (a −b; b a), involution (a b; c −a),
#     (0 −1; 1 t), or over ℚ(i) a quaternion (a+bi c+di; −c+di a−bi).
# The PRNG is the page's mulberry32, so random_group(seed) draws the same group as the JS
# randomGroup(rng(seed)) (up to the numerical root chosen for display).

from .pipeline import analyze

import math
import random as _random
from math import gcd
import flint


WEIGHTS = dict(
    moreGens=0.33, rationals=0.38,
    fields=dict(database=0.6, quadratic=0.18, cyclotomic=0.09, pure=0.07, cubic=0.06),
    zero=0.4, alpha=2, alphaField=3, higher=0.6,
    shapes=dict(generic=0.5, unipotent=0.12, diagonal=0.1, rotation=0.08, involution=0.08, order=0.06, quaternion=0.06),
)
DB_FIELDS = {
    'i': ([1, 0, 1], 1j, 'ℚ(i)'),
    'm2': ([2, 0, 1], 1j * math.sqrt(2), 'ℚ(√−2)'),
    'm3': ([1, -1, 1], complex(0.5, math.sqrt(3) / 2), 'ℚ(√−3)'),
    'r2': ([-2, 0, 1], math.sqrt(2), 'ℚ(√2)'),
    'r3': ([-3, 0, 1], math.sqrt(3), 'ℚ(√3)'),
    'r5': ([-1, -1, 1], (1 + math.sqrt(5)) / 2, 'ℚ(√5)'),
    'c2': ([-2, 0, 0, 1], 2 ** (1 / 3), 'ℚ(∛2)'),
    'c23': ([-1, -1, 0, 1], 1.324717957244746, 'ℚ(θ), θ³=θ+1'),
    'c7': ([-1, -2, 1, 1], 2 * math.cos(2 * math.pi / 7), 'ℚ(ζ₇)⁺'),
}
DB_FIELD_WEIGHT = dict(i=1, m2=1, m3=1, r2=1, r3=1, r5=1, c2=0.6, c23=0.6, c7=0.6)
SMALL_PRIMES_R = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47]


def mulberry32(seed):
    """The page's seeded PRNG (enumerateNF.mjs rng)."""
    a = seed & 0xFFFFFFFF

    def imul(x, y):
        return (x * y) & 0xFFFFFFFF

    def rand():
        nonlocal a
        a = (a + 0x6D2B79F5) & 0xFFFFFFFF
        t = a
        t = imul(t ^ (t >> 15), t | 1)
        t ^= (t + imul(t ^ (t >> 7), t | 61)) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296
    return rand


def _pick(rand, weights):
    items = list(weights.items())
    u = rand() * sum(w for _, w in items)
    for k, w in items:
        u -= w
        if u < 0:
            return k
    return items[-1][0]


def _geometric(rand, more):
    n = 0
    while rand() < more:
        n += 1
    return n


def _magnitude(rand, alpha):
    return math.floor((1 - rand()) ** (-1 / alpha))


def _signed(rand, m):
    return -m if rand() < 0.5 else m


def _squarefree(n):
    n = abs(n)
    p = 2
    while p * p <= n:
        if n % (p * p) == 0:
            return False
        p += 1
    return n > 1


_CYC = {}


def _cyclotomic(n):
    if n not in _CYC:
        num = [0] * (n + 1)
        num[0], num[n] = -1, 1
        for d in range(1, n):
            if n % d:
                continue
            den = _cyclotomic(d)
            out = [0] * (len(num) - len(den) + 1)
            r = num[:]
            for k in range(len(r) - 1, len(den) - 2, -1):
                c = r[k]
                out[k - len(den) + 1] = c
                for j in range(len(den)):
                    r[k - len(den) + 1 + j] -= c * den[j]
            num = out
        _CYC[n] = num
    return _CYC[n]


def _poly_text(P):
    terms = []
    for k in range(len(P) - 1, -1, -1):
        c = P[k]
        if not c:
            continue
        mon = '' if k == 0 else ('w' if k == 1 else f'w^{k}')
        coef = '' if (k > 0 and abs(c) == 1) else (str(abs(c)) + ('*' if k > 0 else ''))
        terms.append(('-' if c < 0 else ('+' if terms else '')) + coef + mon)
    return ''.join(terms) or '0'


def _draw_field(rand):
    if rand() < WEIGHTS['rationals']:
        return dict(key=None, name='ℚ', poly=[0, 1], degree=1)
    kind = _pick(rand, WEIGHTS['fields'])
    if kind == 'database':
        key = _pick(rand, DB_FIELD_WEIGHT)
        P, root, name = DB_FIELDS[key]
        return dict(key=key, name=name, poly=P, degree=len(P) - 1, database=True, root=root)
    if kind == 'quadratic':
        while True:
            d = _signed(rand, _magnitude(rand, 0.9) + 1)
            if not _squarefree(d):
                continue
            for key, (P, root, name) in DB_FIELDS.items():
                if P == [-d, 0, 1]:
                    return dict(key=key, name=name, poly=P, degree=2, database=True, root=root)
            return dict(key=f'q{d}', name=f'ℚ(√{"−" if d < 0 else ""}{abs(d)})', poly=[-d, 0, 1], degree=2)
    if kind == 'cyclotomic':
        while True:
            n = 4 + _magnitude(rand, 2)
            if n % 4 == 2 or len(_cyclotomic(n)) - 1 < 2:
                continue
            P = _cyclotomic(n)
            return dict(key=f'z{n}', name=f'ℚ(ζ{n})', poly=P, degree=len(P) - 1)
    if kind == 'pure':
        m = 3 + _geometric(rand, 0.35)
        p = SMALL_PRIMES_R[min(len(SMALL_PRIMES_R) - 1, _magnitude(rand, 1.2) - 1)]
        return dict(key=f'p{p}^{m}', name=f'ℚ({p}^(1/{m}))', poly=[-p] + [0] * (m - 1) + [1], degree=m)
    while True:
        a = _signed(rand, _magnitude(rand, 1.2) - 1)
        b = _signed(rand, _magnitude(rand, 1.2))
        root = any(s ** 3 + a * s + b == 0 for r in range(1, abs(b) + 1) if b % r == 0 for s in (r, -r))
        if not root:
            return dict(key=f'c{a},{b}', name=f'ℚ(θ), θ³ {"+" if a >= 0 else "−"} {abs(a)}θ {"+" if b >= 0 else "−"} {abs(b)} = 0',
                        poly=[b, a, 0, 1], degree=3)


def _draw_entry(rand, n, nonzero=False):
    alpha = WEIGHTS['alpha'] if n == 1 else WEIGHTS['alphaField']
    while True:
        v = [0] * n
        if rand() >= WEIGHTS['zero']:
            v[0] = _signed(rand, _magnitude(rand, alpha))
        for k in range(1, n):
            if rand() >= WEIGHTS['higher']:
                v[k] = _signed(rand, _magnitude(rand, alpha))
        if not nonzero or any(v):
            return v


def _draw_generator(rand, field):
    n = field['degree']
    E = lambda nz=False: _draw_entry(rand, n, nz)
    const = lambda c: [c] + [0] * (n - 1)
    neg = lambda v: [-x for x in v]
    shape = _pick(rand, WEIGHTS['shapes'])
    if shape == 'quaternion' and field['key'] not in ('i', 'q-1'):
        shape = 'generic'
    if shape == 'unipotent':
        x = E(True)
        return [const(1), x, const(0), const(1)] if rand() < 0.5 else [const(1), const(0), x, const(1)]
    if shape == 'diagonal':
        return [E(True), const(0), const(0), E(True)]
    if shape == 'rotation':
        a, b = E(), E(True)
        return [a, neg(b), b, a]
    if shape == 'involution':
        a = E()
        return [a, E(True), E(True), neg(a)]
    if shape == 'order':
        return [const(0), const(-1), const(1), E()]
    if shape == 'quaternion':
        a, b, c, d = [0 if rand() < WEIGHTS['zero'] else _signed(rand, _magnitude(rand, WEIGHTS['alphaField'])) for _ in range(4)]
        return [[a, b], [c, d], [-c, d], [a, -b]]
    return [E(), E(), E(), E()]


def _pmul(a, b, P):
    d = len(P) - 1
    r = [0] * (len(a) + len(b) - 1)
    for i, x in enumerate(a):
        for j, y in enumerate(b):
            r[i + j] += x * y
    for k in range(len(r) - 1, d - 1, -1):
        c = r[k]
        if c:
            for j in range(d):
                r[k - d + j] -= c * P[j]
            r[k] = 0
    return (r + [0] * d)[:d]


def _entry_text(v):
    terms = []
    for k, c in enumerate(v):
        if not c:
            continue
        mon = '' if k == 0 else ('w' if k == 1 else f'w^{k}')
        coef = str(abs(c)) if k == 0 else ('' if abs(c) == 1 else f'{abs(c)}*')
        terms.append(('-' if c < 0 else '+') + coef + mon)
    if not terms:
        return '0'
    s = ''.join(terms)
    return s[1:] if s[0] == '+' else s


def _embeddings(P):
    """Roots of P (low → high), one per real place and one per complex pair (Im > 0)."""
    roots = [complex(z) for z, m in flint.fmpz_poly(P).complex_roots()]
    return [r for r in roots if abs(r.imag) < 1e-12] + [r for r in roots if r.imag > 1e-12]


def _sigma1(m):
    f = sum(abs(z) ** 2 for z in m)
    D = abs(m[0] * m[3] - m[1] * m[2]) ** 2
    return math.sqrt((f + math.sqrt(max(f * f - 4 * D, 0))) / 2)


def _height(P, g):
    d = len(P) - 1
    s = 0.0
    for r in [complex(z) for z, m in flint.fmpz_poly(P).complex_roots()]:
        vals = [sum(c * r ** k for k, c in enumerate(a)) for a in g]
        s += math.log(_sigma1(vals))
    return s / d


def in_database_scope(field, gens):
    """Over ℚ: 2 to 4 generators with σ₁ ≤ 15 in primitive form. Over the nine database fields:
    2 generators, coefficients in [−2, 2], e^h ≤ 2 (cubic: 1.8)."""
    if field['key'] is None:
        if len(gens) > 4:
            return False
        for g in gens:
            m = [v[0] for v in g]
            c = 0
            for x in m:
                c = gcd(c, x)
            if _sigma1([x / c for x in m]) > 15 + 1e-9:
                return False
        return True
    if not field.get('database') or len(gens) != 2:
        return False
    if any(abs(x) > 2 for g in gens for v in g for x in v):
        return False
    B = 2 if field['degree'] == 2 else 1.8
    return all(_height(field['poly'], g) <= math.log(B) + 1e-9 for g in gens)


def random_group(seed=None):
    """A random group: dict(mats, field (polynomial in w or None), root, name, label, scope, seed).
    `seed` (an int) makes the draw reproducible; with None a fresh seed is drawn and reported."""
    if seed is None:
        seed = _random.randrange(2 ** 32)
    rand = mulberry32(seed)
    field = _draw_field(rand)
    P = field['poly']
    k = 2 + _geometric(rand, WEIGHTS['moreGens'])
    gens, seen = [], set()
    guard = 0
    while len(gens) < k and guard < 1000:
        guard += 1
        g = _draw_generator(rand, field)
        det = [g[0][0] * g[3][0] - g[1][0] * g[2][0]] if field['key'] is None else \
            [x - y for x, y in zip(_pmul(g[0], g[3], P), _pmul(g[1], g[2], P))]
        if not any(det):
            continue
        if not any(g[1]) and not any(g[2]) and g[0] == g[3]:
            continue
        kk = tuple(map(tuple, g))
        kn = tuple(tuple(-x for x in v) for v in g)
        if kk in seen or kn in seen:
            continue
        seen.add(kk)
        gens.append(g)
    root = field.get('root')
    if field['key'] is not None and root is None:
        embs = _embeddings(P)
        root = embs[math.floor(rand() * len(embs))] if embs else None
    mats = [[[_entry_text(g[0]), _entry_text(g[1])], [_entry_text(g[2]), _entry_text(g[3])]] for g in gens]
    return dict(mats=mats, field=None if field['key'] is None else _poly_text(P), root=root,
                name=field['name'], label=f"{field['name']}, {len(gens)} generators",
                scope=in_database_scope(field, gens), seed=seed)


def analyze_random(seed=None, **settings):
    """Draw a random group (random_group) and analyze it; the result shows the input too."""
    g = random_group(seed)
    R = analyze(g['mats'], g['field'], g['root'], **settings)
    R.input = g
    return R
