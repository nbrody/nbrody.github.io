Run with Node.js 22 or later from the poincare directory:

```sh
node --test --import ./tests/register.mjs 'tests/*.test.mjs'
```

The suite uses the sibling `vendor/three` files and needs no dependency installation.

Library and Delaunay results are grouped by preset family. The Fuchsian calculator
examples are grouped by expected verdict. Each group reports its case count and
lists every failing example by name. To rerun one family across both suites, use

```sh
node --test --import ./tests/register.mjs --test-name-pattern='Closed 3-manifolds' tests/library.test.mjs tests/delaunay.test.mjs
```

Use `tests/fixtures.mjs` to load presets, construct worker inputs or create
certificate records. Only the static preset helpers reuse domain results within
a test file. Tests that change the basepoint, search budget or worker state
request a fresh computation.

- `arithmetic.test.mjs` and `lab.test.mjs` cover projective field reduction,
  agreement with tower arithmetic, the Hermitian audit, offline certificate
  verification and worker behavior.

- `math.test.mjs` — PSL sign/rounding invariance, Cayley relations and search budgets, view
  covariance (including orientation reversal), cache invalidation and isolation, input bounds,
  and representative canonical domains and numerical certification.
- `library.test.mjs` — the regression suite. Every preset in `js/groupLibrary.js` goes through
  `runCompute` (the Web Worker's entry point, inputs round-tripped through JSON) and must
  reproduce its certificate status, face count, membership of the input generators, H₁, volume
  (SnapPy / Humbert values), cusp count and invariant trace field, with its relations verified
  exactly. Also: Ford-domain volumes and
  maximal cusp heights, PGL(2,ℤ) (walls tangent at ∞), a long generator reduced into the
  domain (its remainder is a wall), the membership failure for a generator whose remainder
  needs words past the cap, the presets that once needed a deeper search verifying at depth 8,
  domains at random basepoints (same volume and H₁), the right-angled dodecahedron's
  combinatorics (V − E + F), and the presentation tools (Tietze moves, abelianization). A new
  preset must be added to its
  expectation table — the first test fails otherwise.
- `tower.test.mjs` — exact input: factoring over ℚ, the field tower (only the irreducible factor
  through the requested root is adjoined, so √6 adds nothing to ℚ(√2, √3)), the reader of
  constants and entries (field degrees, root rows, π-multiples, the floating-point fallback and
  its reason, error locations), complex conjugation (found inside the field or adjoined),
  serialization across the worker boundary, and that every preset reads exactly.
- `nondiscrete.test.mjs` — certificates of non-discreteness (`js/nondiscrete.js`, run by `runCompute`
  whenever Poincaré's conditions fail): an elliptic of infinite order; cusp groups that are not
  discrete (two parabolics with a real irrational translation ratio, translations of ℚ-rank 3, a
  loxodromic or a forbidden rotation fixing the cusp, two loxodromics with one common fixed point);
  Jørgensen and Shimizu. Each exactly and in floating point (evidence only), no false positive on
  any preset, and the report's status `nondiscrete` with the proof first in the certificate.
- `planar.test.mjs` — the plane picture: which presets lie in PGL₂(ℝ) (up to scalars, mirrors
  included), and that slicing the 3D domain by the plane over ℝ gives one polygon edge per face.
- `gluing.test.mjs` — the gluing walk behind the edge and vertex highlights (`js/gluing.js`): edge
  classes are exactly the certificate's edge cycles, a cycle that flips its edge is detected, the
  carried pulse coordinate covers the same range on every edge of a cycle, vertex classes give the
  stabilizer orders (1 for the Weeks manifold, 8 at the dodecahedron's corners, 6 and 12 for
  PSL(2,ℤ[ω])), and in a Ford domain the classes still partition the edges and vertices. Also
  the cells behind "Unwrap along edge / vertex" (`js/unwrap.js`): the walk round an edge closes
  after (cycle length × m) cells and a full turn of 2π, the cells at a vertex number (cycle size ×
  stabilizer order), and in a Ford domain only the chimney-cut edges fail to close; and the angle
  text (π, π/2, 2π/3 rather than 4π/4 or 0.5000π).
- `delaunay.test.mjs` — the Delaunay domain (`js/delaunay.js`): the Delaunay cells of the
  basepoint's orbit, cut along their barycentric subdivision where they have a symmetry, one
  piece from each orbit, glued into a fundamental polyhedron. For every preset of finite
  covolume (manifolds, orbifolds, reflection groups; Fuchsian ones in the plane), also at
  random basepoints: the pieces' volumes add up to the Dirichlet volume, its own presentation
  has the same H₁, every relator multiplied out is the identity, its boundary is a sphere, and
  each pairing carries its facet's corners onto the partner's. Plus the genus-2 octagon (against
  the Dirichlet 18-gon), the cut cells and cycle orders of the (2,3,7) group, the right-angled
  dodecahedron as its own Delaunay domain, and cusped surfaces.
- `faceColoring.test.mjs` — face colors (`js/faceColoring.js`): a face and its partner share one
  color, the result never varies, faces that touch (an edge, a corner of the plane polygon, a cusp)
  end up further apart than under the old rule on every preset's Dirichlet domain and on Delaunay
  domains, and the search matches brute force on small graphs.

The non-discreteness searches stop on a wall-clock budget, so when every file runs at once on a
busy machine two of them can run out of time; `--test-concurrency=1` runs the files one by one.

## Stabilizer and display checks

`stabilizer.test.mjs` covers projective rescaling, near-translations, exact
fixed-point tests at a moved centre, conjugating generators, large cyclic
groups, and a preview with no certificate. The local dual tests in
`delaunay.test.mjs` also check the orbit centres before the fundamental
pieces are reassembled.

The orbit search is bounded and numerical. It sends candidate words to an
exact projective test at the decimal ball coordinates when available. A
capped search leaves the order unresolved. The arithmetic used is shown in
Info. A successful candidate test alone does not prove that a bounded
search found every symmetry.

For a browser smoke test, serve the docs root. In the figure-eight preset,
move the basepoint and check that the preview gives way to a fresh certificate
on release. In View → Geometry enable Illustration and Duality. Select an
edge, then a finite vertex. The dual should change from a polygon to a cell.
An ideal vertex shows just the immediate neighbours in its infinite star.
Check both SVG and PNG export, then reopen a copied link. At phone width
drag the grip to each height and check that picking follows the canvas.
