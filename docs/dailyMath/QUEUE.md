# Daily Math — Plate Queue

Maintained by each daily run: build the TOP entry, remove it from this list, and keep **at least 6** entries below. Alternate `defaultTheme` (`light` Parchment vs `dark` Obsidian) and vary `form` (`2D`, `panes+plot`, `3D`, `webgl2`) on consecutive days. Avoid duplicating plates already in `manifest.js` or tools in `docs/autoVisualization/`.

**Editorial focus**: Concentrate ~2/3 of the queue on **geometric group theory, hyperbolic geometry, and low-dimensional topology** (discrete linear groups, Fuchsian/Kleinian groups, 3-manifolds, knots, surfaces, mapping class groups, arithmetic groups, and hyperbolic tilings), balanced with ~1/3 **broader mathematics** (number theory, linear algebra, dynamics, differential geometry, combinatorics).

---

## Gromov $\delta$-Hyperbolic Thin Triangles & Dehn's Algorithm
- topics: groups, hyperbolic · form: 2D hyperbolic geodesic triangles & Cayley word loop · theme: light · modules: `draw`, `math-complex`, `tex`
- idea: in any $\delta$-hyperbolic metric space, every geodesic triangle is $\delta$-thin—each side stays within distance $\delta$ of the union of the other two—forcing closed word loops to contain short-cutting relators.
- gesture: drag the three vertices of a geodesic triangle across $\mathbb{D}^2$ or compare Euclidean vs hyperbolic triangle fatness.
- aha: while large Euclidean triangles grow arbitrarily fat in their inradius, hyperbolic triangles collapse toward an ideal tripod bounded universally by $\delta = \ln(1 + \sqrt{2})$.
- live check: exact hyperbolic incircle radius $r \le \ln(1 + \sqrt{2})$ and side-proximity thinness $\max d(p, b \cup c) \le \delta$ (`DM.check`).
- tour: drag a triangle in the Poincaré disk -> witness the internal tripod and inscribed circle -> expand vertices to the ideal boundary -> compare Euclidean scale-invariance against the universal $\delta$ cap.
- math: Mikhail Gromov (1987) and Max Dehn (1911); $\delta$-thin triangles characterize hyperbolic groups geometrically and guarantee linear-time word problem solvability via Dehn's greedy shortening algorithm.

## Courant's Nodal Domain Theorem & Drum Eigenmodes
- topics: linear, geometry · form: webgl2 (Chladni nodal domains on square/disk membranes) · theme: dark · modules: `gl`, `draw`, `math-linalg`, `tex`
- idea: ordering the Dirichlet eigenfunctions $u_1, u_2, \dots, u_k$ of a vibrating membrane by eigenvalue $\lambda_1 \le \lambda_2 \le \dots \le \lambda_k$, the zero set $\{u_k = 0\}$ splits the domain into at most $k$ connected nodal domains.
- gesture: step through eigenmode rank $k$ or blend degenerate square eigenmodes $(m, n)$ and $(n, m)$ continuously to watch Chladni nodal curves reconnect.
- aha: crossing nodal lines on a square drum never force $> k$ regions; perturbing the blend angle $\alpha$ resolves crossings via avoided-crossing hyperbolas while preserving $\nu(u_k) \le k$.
- live check: exact connected-component nodal count $\nu(u_k) \le k$ and Rayleigh quotient $\lambda = \pi^2(m^2+n^2)$ (`DM.check`).
- tour: fundamental mode $u_1$ with a single positive domain -> degenerate modes $(1,2)$ and $(2,1)$ -> sweep blend angle $\alpha$ through $45^\circ$ diagonal nodal lines -> inspect high mode $(3,4)$ obeying $\nu \le k$.
- math: Richard Courant (1923) and Ernst Chladni (1787); Courant's nodal domain theorem generalizes Sturm–Liouville zero-counting to higher-dimensional Laplacian eigenfunctions.

## Braid Groups & the Burau Representation
- topics: groups, topology · form: panes+plot (interactive $B_3$/$B_4$ braid diagram & closure | complex eigenvalues of the reduced Burau matrix) · theme: light · modules: `draw`, `plot`, `math-complex`, `tex`
- idea: composing Artin generators $\sigma_i^{\pm 1}$ weaves $n$ strands into a braid whose reduced Burau representation $\rho_t: B_n \to \mathrm{GL}_{n-1}(\mathbb{Z}[t,t^{-1}])$ turns topological crossings into Laurent-polynomial matrices.
- gesture: click braid crossings to append $\sigma_1, \sigma_2$ or their inverses, slide the parameter $t = e^{i\theta}$ around the unit circle, or toggle Artin braid simplification.
- aha: the two distinct words $\sigma_1 \sigma_2 \sigma_1$ and $\sigma_2 \sigma_1 \sigma_2$ produce identical Burau matrices and trace invariants while tracing different crossing diagrams.
- live check: exact Yang–Baxter braid identity $\rho_t(\sigma_1\sigma_2\sigma_1) = \rho_t(\sigma_2\sigma_1\sigma_2)$ and Alexander polynomial $\Delta(t) = \det(I - \rho_t(\beta))$ (`DM.check`).
- tour: weave a single generator $\sigma_1$ -> test the braid relation $\sigma_1\sigma_2\sigma_1 = \sigma_2\sigma_1\sigma_2$ -> close the 3-braid into a trefoil or figure-eight knot -> sweep $t$ on $S^1$ to track eigenvalues and $\Delta(t)$.
- math: Emil Artin (1925) and Werner Burau (1936); the Burau representation bridges braid groups, mapping class groups of punctured disks, and Alexander knot polynomials.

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
