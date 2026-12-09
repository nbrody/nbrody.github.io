# Presentation Calculator (`prescalc`)

Exact Python library, CLI, and Jupyter notebook for analyzing finitely generated subgroups $\Gamma = \langle g_1, \dots, g_r \rangle \subset \mathrm{PGL}_2(\overline{\mathbb{Q}})$ — designed for full mathematical and diagnostic parity with the [Presentation Calculator webapp](../index.html).

Given a finite set of $2 \times 2$ matrices over $\mathbb{Q}$ or a number field $F = \mathbb{Q}(w)$, `prescalc` runs a three-step pipeline and returns a certified verdict, rich structural invariants, and an exact verified presentation whenever one is certified:

| Step | What is computed |
|---|---|
| **1 · Zariski closure** | Exact closure over $\overline{\mathbb{Q}}$ (finite, torus, $N(T)$, unipotent, Borel, or dense) with exact presentations for non-dense groups; invariant trace field $k$; quaternion algebra $A = k\Gamma^{(2)}$ and its ramified places; unbounded primes $S$; **per-generator classification & characteristic sets** across every archimedean place ($\mathbb{H}^2 / \mathbb{H}^3$) and Bruhat–Tits tree $T_{q+1}$; **congruence closure $\Delta$** over $\mathbb{Q}$ with exact index $[\Lambda : \Delta]$, levels, determinant classes, matrix patterns, and Dickson mod-$\ell$ images. |
| **2 · Discreteness** | Bruhat–Tits tree discreteness at each prime $\mathfrak{p} \in S$ (Nielsen / Markowitz / Conder / Bass–Serre); Dirichlet domains in $\mathbb{H}^2$ and $\mathbb{H}^3$ certified by Poincaré's polyhedron theorem (plus Fricke/Sanov, Jørgensen, and elliptic witnesses); hyperbolic area / volume, **Bloch–Wigner dilogarithm volumes at every archimedean place** (including Galois conjugates), and **Borel covolume** via $\zeta_k(2)$. |
| **3 · Arithmeticity** | **When discrete:** distinguishes arithmetic lattices (exact index in $\mathrm{PGL}_2(\mathbb{Z})$ via Stallings folding, Euclidean Bianchi coset enumeration, or finite covolume at a single unbounded place) from thin groups. **When non-discrete:** exact coset enumeration in $\mathrm{PGL}_2(\mathbb{Z}[1/S])$ with **Bass–Serre quotient graph of groups** and **Knuth–Bendix relator pruning**; vertex orbits on $\prod T_p$; congruence stabilizers; exact thin-group certificates; Euclidean Bianchi rings $\mathrm{PGL}_2(\mathcal{O}[1/S])$; totally definite quaternion orders $N(\mathcal{O}[1/S])/k^\times$; Vaserstein / Benoist–Oh cusp certificates; and FlashBeam covering certificates in the adelic product. |

## Installation

Requires Python 3.10+ with `python-flint` and `cypari`:

```bash
pip install -e .
```

## Quick Start (Python)

```python
import prescalc

# Figure-eight knot group over Q(sqrt(-3))
R = prescalc.analyze([[[1, 1], [0, 1]], [[1, 0], ['-w', 1]]], field='w^2+w+1')
print(R.report())

# S-arithmetic subgroup of PGL2(Z[1/2])
R = prescalc.analyze([[[1, 1], [0, 1]], [[1, 0], [3, 1]], [[2, 0], [0, 1]]])
print(R.report())
print(R.to_dict())

# Random group (same seeded generator as the webapp's ⌘-click on the die)
R = prescalc.analyze_random(5)
print(R.report())
```

## Quick Start (CLI)

```bash
# Pipe-separated 2x2 matrices: a,b,c,d|e,f,g,h
prescalc "1,1,0,1|0,-1,1,0|2,0,0,1"

# Over a number field
prescalc --field "w^2+w+1" "1,1,0,1|1,0,-w,1"

# JSON output or seeded random group
prescalc --random 5 --json
```

## Package Layout

```text
python/
├── pyproject.toml
├── README.md
├── LICENSE
├── src/prescalc/
│   ├── arithmetic.py         # Exact fields Q and Q(w), PGL2(F), words
│   ├── cgt.py                # Tietze moves, Todd-Coxeter, Reidemeister-Schreier, H1
│   ├── rewriting.py          # Knuth-Bendix shortlex completion for relator pruning
│   ├── zariski.py            # Step 1: Zariski closure & elementary presentations
│   ├── algebra.py            # Trace field k, quaternion algebra A, places, descent
│   ├── charsets.py           # Per-generator classification & characteristic sets
│   ├── congruence_shape.py   # Congruence closure Δ: index, patterns, Dickson mod l
│   ├── tree.py               # Step 2 at primes: Bruhat-Tits trees
│   ├── dirichlet_h2.py       # Step 2 at real places: H^2 Dirichlet domains
│   ├── dirichlet_h3.py       # Step 2 at complex places: H^3 Dirichlet polyhedra
│   ├── volumes.py            # Dedekind zeta_k(2), Borel covolume, Bloch-Wigner volumes
│   ├── sarith_q_cosets.py    # Step 3 over Q: coset enumeration in PGL2(Z[1/S])
│   ├── sarith_q_orbits.py    # FlashBeam, Stallings folding, vertex orbits, thin certs
│   ├── graph_of_groups.py    # Bass-Serre quotient graph of groups decomposition
│   ├── number_rings.py       # Integral subgroups (S = ∅) over Q and number fields
│   ├── bianchi.py            # Euclidean Bianchi rings PGL2(O[1/S])
│   ├── quaternion_orders.py  # Quaternion orders N(O[1/S])/k^x
│   ├── cusps.py              # Vaserstein / Benoist-Oh cusp certificate
│   ├── covering.py           # FlashBeam covering certificate in the adelic product
│   ├── pipeline.py           # Unified analyze() pipeline & Result formatting
│   ├── random_group.py       # Seeded random group generator
│   └── cli.py                # `prescalc` command-line tool
├── notebooks/
│   └── PresentationCalc.ipynb
└── tests/
    └── test_prescalc.py
```

## Running Tests

```bash
python3 -m unittest discover -s tests -v
```
