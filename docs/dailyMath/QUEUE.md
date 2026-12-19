# Daily Math — Plate Queue

Maintained by each daily run: build the TOP entry, remove it from this list, and keep **at least 6** entries below. Alternate `defaultTheme` (`light` Parchment vs `dark` Obsidian) and vary `form` (`2D`, `panes+plot`, `3D`, `webgl2`) on consecutive days. Avoid duplicating plates already in `manifest.js` or tools in `docs/autoVisualization/`.

**Editorial focus**: Concentrate ~2/3 of the queue on **geometric group theory, hyperbolic geometry, and low-dimensional topology** (discrete linear groups, Fuchsian/Kleinian groups, 3-manifolds, knots, surfaces, mapping class groups, arithmetic groups, and hyperbolic tilings), balanced with ~1/3 **broader mathematics** (number theory, linear algebra, dynamics, differential geometry, combinatorics).

---

## The Nielsen–Schreier Theorem & Covering Graphs
- topics: groups, topology · form: panes+plot (covering graph of the rose $R_n$ with spanning tree | subgroup rank vs index plot) · theme: light · modules: `draw`, `plot`, `tex`
- idea: every subgroup $H \le F_n$ corresponds to a connected covering graph of the $n$-petal rose $R_n$; contracting a spanning tree leaves a rose whose petals freely generate $H$.
- gesture: toggle or switch finite-index Schreier coset graphs ($[F_2:H] = 2, 3, 4, 6$) and tap edges to rebuild the spanning tree and watch remaining chords turn into free generators.
- aha: every covering graph has $V = [F_n:H]$ vertices and $E = nV$ edges, so contracting any spanning tree of $V - 1$ edges leaves exactly $1 + [F_n:H](n-1)$ independent generator loops.
- live check: exact Euler-characteristic rank $\operatorname{rank}(H) = E - V + 1 = 1 + [F_n:H](n-1)$ (`DM.check`).
- tour: base rose $R_2$ of rank $2$ -> lift to a $3$-sheeted Schreier cover -> highlight a spanning tree and watch $4$ unpicked edges form free generators -> compare normal vs non-normal covers.
- math: Jakob Nielsen (1921) and Otto Schreier (1927); Stallings foldings and covering-space theory prove that every subgroup of a free group is free with exact index-rank formula.

## Sperner’s Lemma & Brouwer Fixed Points
- topics: combinatorics, topology · form: 2D barycentric subdivision & 3-coloring · theme: dark · modules: `draw`, `tex`
- idea: any proper 3-coloring of a triangulated triangle forces an odd number of rainbow subtriangles carrying all three colors, proving Brouwer’s fixed-point theorem.
- gesture: tap interior vertices to cycle their 3-coloring or toggle a continuous barycentric map whose displacement vector assigns vertex colors automatically.
- aha: following the 1–2 boundary doors traces a parity path that can never trap itself inside a room, guaranteeing at least one rainbow simplex.
- live check: odd rainbow triangle count $\nu_{\text{rainbow}} \equiv 1 \pmod 2$ and zero-displacement Brouwer simplex containment (`DM.check`).
- tour: proper boundary coloring of a coarse triangle -> tap interior vertices to see rainbow triangles move in pairs -> follow the highlighted dual door-walk from the boundary -> switch to a continuous deformation map finding a fixed point.
- math: Emanuel Sperner (1928) and L. E. J. Brouwer (1911); Sperner’s combinatorial parity lemma yields a constructive proof of Brouwer’s fixed-point theorem via nested rainbow simplices.

## Koebe–Andreev–Thurston Circle Packings
- topics: geometry, hyperbolic · form: panes+plot (tangent circle packing on triangulated disk | angle-sum defect convergence) · theme: light · modules: `draw`, `plot`, `math-complex`, `tex`
- idea: any finite planar triangulation can be realized as a tangency graph of circles whose radii adjust until every interior vertex’s flower angle sum equals $2\pi$.
- gesture: drag boundary radii or switch triangulations to watch interior circle radii relax to a discrete conformal map.
- aha: fixing boundary radii uniquely determines every interior circle radius by discrete maximum-principle monotonicity, approximating the Riemann mapping theorem.
- live check: zero interior angle defect $\sum \theta_i - 2\pi \approx 0$ and pairwise external tangency residual (`DM.check`).
- tour: initial unbalanced radii with overlapping flowers -> run Thurston’s relaxation step -> deform boundary circle sizes to induce discrete quasiconformal stretch -> inspect exponential error decay.
- math: Paul Koebe (1936), E. M. Andreev (1970), and William Thurston (1985); circle packings provide constructive discrete analogs of conformal maps and hyperbolic polyhedra.

## Nielsen–Thurston Classification & Mapping Tori
- topics: topology, dynamics · form: 3d (Anosov mapping torus & invariant foliations in $\mathbb{R}^3$) · theme: dark · modules: `space3d`, `math-linalg`, `draw`, `tex`
- idea: every surface homeomorphism is isotopic to one of three canonical types—periodic, reducible, or pseudo-Anosov—determined on the torus by the trace $|\operatorname{tr}(A)|$ of $A \in \mathrm{SL}_2(\mathbb{Z})$.
- gesture: orbit the 3D mapping torus, switch between elliptic ($|\operatorname{tr}|<2$), parabolic ($|\operatorname{tr}|=2$), and hyperbolic Arnold cat ($|\operatorname{tr}|>2$) monodromies, or slide the suspension fiber $t \in [0,1]$.
- aha: when $|\operatorname{tr}(A)| > 2$, stable and unstable eigen-foliations stretch by $\lambda > 1$ and contract by $\lambda^{-1}$ along the suspension flow, building a hyperbolic Sol 3-manifold.
- live check: eigenvalue product $\lambda_+ \lambda_- = \det(A) = 1$ and golden stretch factor $\lambda = \frac{3+\sqrt{5}}{2}$ for $A = \begin{pmatrix}2&1\\1&1\end{pmatrix}$ (`DM.check`).
- tour: periodic elliptic rotation -> parabolic Dehn twist shearing vertical fibers -> hyperbolic pseudo-Anosov stretch along irrational eigen-leaves -> trace a suspended periodic orbit closing inside the mapping torus.
- math: Jakob Nielsen (1927–1944) and William Thurston (1988); the Nielsen–Thurston classification links mapping class groups, measured foliations, and Thurston's hyperbolization of fibered 3-manifolds.

## Minkowski’s Convex Body Theorem & Lattice Geometry
- topics: numbers, geometry · form: panes+plot (symmetric convex body over $\mathbb{Z}^2$ lattice | area-to-determinant threshold $4\det\Lambda$) · theme: light · modules: `draw`, `plot`, `math-linalg`, `tex`
- idea: any centrally symmetric convex region in $\mathbb{R}^n$ with volume exceeding $2^n \det\Lambda$ must trap at least one nonzero lattice point of $\Lambda$.
- gesture: drag the lattice basis vectors or reshape the centrally symmetric ellipse/diamond to watch a lattice point enter the body as $\operatorname{Area}(K)$ crosses $4\det\Lambda$.
- aha: halving $K$ creates translates $\frac{1}{2}K + v$ whose total area exceeds $\det\Lambda$, forcing two translates to overlap on the fundamental torus $\mathbb{R}^2/\Lambda$ by the pigeonhole principle.
- live check: exact area bound $\operatorname{Area}(K) > 4\det\Lambda$ and nonzero trapped lattice point count (`DM.check`).
- tour: sub-threshold ellipse avoiding all nonzero integer points -> expand area past $4$ to trap $(1,0)$ -> shear the lattice via $\mathrm{SL}_2(\mathbb{Z})$ preserving $\det\Lambda = 1$ -> overlap half-bodies on the torus.
- math: Hermann Minkowski (1896); the geometry of numbers converts volumetric pigeonhole overlaps into existence of small nonzero lattice vectors, proving Fermat's two-square theorem and algebraic unit bounds.

## Whitehead’s Algorithm & Free-Group Automorphisms
- topics: groups, topology · form: 2D Whitehead graph & cyclic word reduction · theme: dark · modules: `draw`, `tex`
- idea: a cyclic word $w$ in a free group $F_n$ has minimal length in its $\operatorname{Aut}(F_n)$-orbit precisely when its Whitehead graph admits no cut-partition strictly lowering edge count.
- gesture: toggle or compose Whitehead automorphisms $(A, a)$ on a cyclic word $w \in F_3$ or pick a cut-circle in the $6$-vertex Whitehead graph to shorten $w$ greedily.
- aha: cutting the Whitehead graph along a minimal partition acts as a surgical handle-slide on the $3$-manifold $\#^n(S^1 \times S^2)$, strictly shrinking the word until no shorter representative exists.
- live check: exact cut-degree count $\Delta |w| = \deg(A) - |\delta(A)| < 0$ and invariance of the abelianization vector (`DM.check`).
- tour: inspect a bloated cyclic word and its tangled Whitehead graph -> slice a cut-circle containing vertex $a$ to drop length -> iterate peak reduction to minimal form -> test two words in the same $\operatorname{Aut}(F_n)$ orbit.
- math: J. H. C. Whitehead (1936); Whitehead's peak-reduction theorem solves the orbit equivalence problem in free groups via 3-manifold cut spheres and outer space geometry.

## Hilbert’s Third Problem & the Dehn Invariant
- topics: geometry, numbers · form: 3d (cube vs regular tetrahedron dihedral decompositions in $\mathbb{R}^3$) · theme: light · modules: `space3d`, `math-exact`, `draw`, `tex`
- idea: two polyhedra of equal volume are scissors-congruent if and only if their Dehn invariants $\sum_e \ell(e) \otimes (\theta(e)/\pi) \in \mathbb{R} \otimes_{\mathbb{Z}} (\mathbb{R}/\pi\mathbb{Z})$ match; a regular tetrahedron has nonzero Dehn invariant and cannot be cut and reassembled into a cube.
- gesture: orbit the 3D cube, regular tetrahedron, and Hill's special scissors-congruent tetrahedra, or slice polyhedra along dihedral decomposition planes.
- aha: cutting a polyhedron and gluing pieces along new edges adds dihedral angles summing to $\pi$ or $2\pi$, leaving the tensor sum $\sum \ell \otimes \theta \pmod{\pi}$ strictly invariant while $\arccos(1/3)/\pi$ is irrational.
- live check: irrationality check $\arccos(1/3)/\pi \notin \mathbb{Q}$ and nonzero Dehn invariant $\Delta(T) \ne 0 = \Delta(C)$ (`DM.check`).
- tour: unit cube with right dihedral angles ($\Delta = 0$) -> equal-volume regular tetrahedron with angle $\arccos(1/3)$ -> slice and inspect why new cut-edges cancel mod $\pi$ -> Hill's tetrahedral dissection with $\Delta = 0$.
- math: Max Dehn (1900) and David Hilbert (1900); the first solved Hilbert problem proved that volume alone does not determine 3D equidecomposability.
