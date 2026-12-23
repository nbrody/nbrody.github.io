# Daily Math — Plate Queue

Maintained by each daily run: build the TOP entry, remove it from this list, and keep **at least 6** entries below. Alternate `defaultTheme` (`light` Parchment vs `dark` Obsidian) and vary `form` (`2D`, `panes+plot`, `3D`, `webgl2`) on consecutive days. Avoid duplicating plates already in `manifest.js` or tools in `docs/autoVisualization/`.

**Editorial focus**: Concentrate ~2/3 of the queue on **geometric group theory, hyperbolic geometry, and low-dimensional topology** (discrete linear groups, Fuchsian/Kleinian groups, 3-manifolds, knots, surfaces, mapping class groups, arithmetic groups, and hyperbolic tilings), balanced with ~1/3 **broader mathematics** (number theory, linear algebra, dynamics, differential geometry, combinatorics).

---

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

## The Maskit Slice & Punctured-Torus Groups
- topics: hyperbolic, groups · form: webgl2 (Maskit parameter plane $\mu \in \mathbb{C}$ & limit set / pleating rays) · theme: dark · modules: `gl`, `math-complex`, `draw`, `tex`
- idea: two Möbius maps $A(\mu) = \begin{pmatrix}-i\mu & -i\\ -i & 0\end{pmatrix}$ and $B = \begin{pmatrix}1 & 2\\ 0 & 1\end{pmatrix}$ generate a discrete punctured-torus Kleinian group on a fractal boundary above $\operatorname{Im}(\mu) > 0$.
- gesture: drag $\mu$ across the Maskit plane to cross pleating rays and watch the upper half-plane fundamental domain pinch off into fractal cusps.
- aha: rational slopes $p/q$ on the punctured torus trace Keen–Series pleating rays in parameter space whose endpoints pinch the corresponding simple closed curve into an accidental parabolic.
- live check: parabolic commutator trace $\operatorname{tr}([A, B]) = -2$ and cusp trace $\operatorname{tr}(A) = -i\mu$ (`DM.check`).
- tour: interior discrete punctured-torus group -> glide along a rational $p/q$ pleating ray -> pinch a cusp at the fractal Maskit boundary -> enter non-discrete territory below the boundary.
- math: Bernard Maskit (1970) and Linda Keen & Caroline Series (1993); the Maskit embedding slices Bers's Teichmüller boundary of once-punctured tori by pleating coordinates.

## The Kauffman Bracket & Jones Polynomial
- topics: topology, combinatorics · form: panes+plot (oriented knot diagram & $2^c$ state-sum smoothings | Laurent polynomial exponent bars) · theme: light · modules: `draw`, `plot`, `tex`
- idea: resolving every crossing of a knot diagram in $A$ or $A^{-1}$ directions sums $2^c$ planar loop states into a Laurent polynomial invariant under Reidemeister moves.
- gesture: toggle individual crossings or apply a Reidemeister II/III perturbation while inspecting a chosen smoothing state and its loop count $|s|$.
- aha: multiplying the state sum $\langle D \rangle$ by $(-A^3)^{-w(D)}$ cancels writhe twists to yield the ambient-isotopy Jones polynomial $V_K(t)$.
- live check: exact Reidemeister II/III bracket invariance and Jones polynomial evaluation $V_K(1) = 1$ (`DM.check`).
- tour: trefoil diagram and its $2^3 = 8$ Kauffman states -> toggle a crossing to switch to the mirror image -> trigger a Reidemeister II poke leaving $V_K(t)$ unchanged -> compare chiral $3_1$ against amphicheiral $4_1$.
- math: Vaughan Jones (1984) and Louis Kauffman (1987); Kauffman's planar state-sum model relates knot invariants to statistical mechanics partition functions and Temperley–Lieb algebras.

## Artin Braid Groups & the Burau Representation
- topics: groups, topology · form: 2D (braid diagram, strand crossings & punctured-disk homology action) · theme: dark · modules: `draw`, `math-linalg`, `tex`
- idea: braids on $n$ strands act as homeomorphisms of the $n$-punctured disk, inducing the Laurent-polynomial reduced Burau matrix representation $B_n \to \mathrm{GL}_{n-1}(\mathbb{Z}[t, t^{-1}])$.
- gesture: append or invert braid generators $\sigma_i^{\pm 1}$, drag a puncture loop around strands, or apply a braid relation $\sigma_1\sigma_2\sigma_1 = \sigma_2\sigma_1\sigma_2$ and watch the matrix invariant match.
- aha: composing geometric braid twists multiplies exact $2\times 2$ / $3\times 3$ Burau matrices over $\mathbb{Z}[t, t^{-1}]$, whose specialization $\det(I - \rho(\beta))$ yields the Alexander polynomial of the braid closure.
- live check: exact Artin relation $\rho(\sigma_1\sigma_2\sigma_1) = \rho(\sigma_2\sigma_1\sigma_2)$ and Alexander determinant identity (`DM.check`).
- tour: elementary braid twist $\sigma_1$ on $3$ strands -> verify Artin braid move $\sigma_1\sigma_2\sigma_1 = \sigma_2\sigma_1\sigma_2$ -> trace the lifted loop in the punctured disk -> close a positive braid into the trefoil and evaluate its Alexander polynomial.
- math: Emil Artin (1925) and Werner Burau (1936); the Burau representation bridges braid groups, punctured-disk mapping class groups, and classical knot polynomials.
