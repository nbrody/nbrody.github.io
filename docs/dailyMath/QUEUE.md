# Daily Math — Plate Queue

Maintained by each daily run: build the TOP entry, remove it from this list, and keep **at least 6** entries below. Alternate `defaultTheme` (`light` Parchment vs `dark` Obsidian) and vary `form` (`2D`, `panes+plot`, `3D`, `webgl2`) on consecutive days. Avoid duplicating plates already in `manifest.js` or tools in `docs/autoVisualization/`.

**Editorial focus**: Concentrate ~2/3 of the queue on **geometric group theory, hyperbolic geometry, and low-dimensional topology** (discrete linear groups, Fuchsian/Kleinian groups, 3-manifolds, knots, surfaces, mapping class groups, arithmetic groups, and hyperbolic tilings), balanced with ~1/3 **broader mathematics** (number theory, linear algebra, dynamics, differential geometry, combinatorics).

---

## Coxeter Kaleidoscopes & Spherical Weyl Chambers
- topics: groups, symmetry · form: 3D spherical reflection chambers & Cayley polytopes · theme: dark · modules: `space3d`, `draw`, `math-linalg`, `tex`
- idea: planes of mirror symmetry in $\mathbb{R}^3$ with dihedral angles $\pi/m_{ij}$ slice $S^2$ into congruent fundamental Weyl chambers whose orbit gives the Coxeter complex of $A_3$, $B_3$, or $H_3$.
- gesture: drag to orbit the 3D sphere, switch Coxeter types $(A_3, B_3, H_3)$, or move a seed point inside the fundamental chamber to trace its Wythoff polytope.
- aha: placing the seed on a mirror wall or corner collapses faces and turns a truncated polyhedron into a dual Platonic or Archimedean solid while preserving group order $|W|$.
- live check: exact reflection matrix orthogonality $R_i^2 = I$ and braid relation $(R_i R_j)^{m_{ij}} = I$ (`DM.check`).
- tour: three Coxeter mirrors carving a spherical triangle on $S^2$ -> reflect the chamber across all walls to tile the sphere -> move the seed point across chamber walls for Wythoff duality -> step from $A_3$ (order 24) to $H_3$ (order 120).
- math: H. S. M. Coxeter (1934) and Willem Wythoff (1918); finite Coxeter groups classify all spherical kaleidoscopes and govern Weyl chambers of semisimple Lie algebras.

## Thurston's Earthquake Theorem & Teichmüller Geodesics
- topics: hyperbolic, topology · form: 2D Poincaré disk & Teichmüller shear · theme: light · modules: `draw`, `math-complex`, `math-exact`, `tex`
- idea: shearing hyperbolic tiles along a measured geodesic lamination by positive offset $t \ge 0$ deforms a punctured torus through every conformal shape in Teichmüller space $\mathbb{H}^2$.
- gesture: choose a rational shearing slope $p/q$ or drag the earthquake shear parameter $t$ to watch the hyperbolic fundamental domain twist.
- aha: unlike Dehn twists (integer shears), fractional earthquakes along a lamination trace real-analytic paths curving across the upper half-plane between any two hyperbolic metrics.
- live check: invariant area $2\pi$ of the punctured torus and $\mathrm{SL}_2(\mathbb{R})$ trace length of the sheared curve (`DM.check`).
- tour: standard square punctured torus -> apply rational shear along slope $0/1$ -> switch to slope $1/2$ and watch tiles slide past each other -> inspect the resulting Teichmüller trajectory in $\mathbb{H}^2$.
- math: William Thurston (1986) and Steven Kerckhoff (1983); Thurston's earthquake theorem proves any two hyperbolic structures on a closed or punctured surface are joined by a unique left earthquake.

## Horocycles & Modular Equidistribution
- topics: dynamics, hyperbolic · form: webgl2 (modular fundamental domain & folded horocycles) · theme: dark · modules: `gl`, `draw`, `math-exact`, `math-complex`, `tex`
- idea: expanding a closed horocycle $y = \varepsilon \to 0$ in $\mathbb{H}^2$ folds back into the modular fundamental domain $\mathcal{F}$ and equidistributes uniformly under hyperbolic area $\frac{dx\,dy}{y^2}$.
- gesture: drag the horocycle height $\varepsilon$ downward toward the real axis or scrub the hyperbolic geodesic flow parameter.
- aha: while a periodic geodesic stays trapped on one closed loop, expanding horocycles wrap densely through every corner of $\mathcal{F}$ with uniform hyperbolic density.
- live check: modular fundamental area $\operatorname{Area}(\mathcal{F}) = \pi/3$ and horocycle arc length $L(\varepsilon) = 1/\varepsilon$ (`DM.check`).
- tour: high horocycle $y = 1.2$ circling the cusp -> lower $y$ below $1$ to see segments fold via $S$ and $T^k$ -> reach $y = 0.05$ where the folded curve fills $\mathcal{F}$ -> compare empirical measure against $dx\,dy/y^2$.
- math: Peter Sarnak (1981) and Marina Ratner (1991); expanding horocycles on finite-volume hyperbolic surfaces equidistribute uniformly, with Zagier linking convergence on $\mathrm{PSL}_2(\mathbb{Z})\backslash\mathbb{H}^2$ to Riemann zeta zeros.

## Fenchel–Nielsen Coordinates & Hyperbolic Pants
- topics: hyperbolic, topology · form: panes+plot (right-angled hexagons in Poincaré disk | collar length & twist parameter) · theme: light · modules: `draw`, `plot`, `math-complex`, `tex`
- idea: any hyperbolic pair of pants splits along three geodesic seams into two identical right-angled hexagons uniquely determined by the three boundary cuff lengths $(\ell_1, \ell_2, \ell_3)$.
- gesture: drag cuff lengths $\ell_1, \ell_2, \ell_3$ or adjust the twist angle $\tau$ gluing two pants into a genus-2 surface.
- aha: as a cuff shrinks ($\ell \to 0$), the Collar Lemma forces a wide hyperbolic collar around it to blow up logarithmically like $2\operatorname{arsinh}(1/\sinh(\ell/2))$.
- live check: hyperbolic hexagon law $\cosh(c) = \frac{\cosh a \cosh b + \cosh c'}{\sinh a \sinh b}$ and pants area $2\pi$ (`DM.check`).
- tour: right-angled hyperbolic hexagon in $\mathbb{D}^2$ -> mirror two hexagons to form one hyperbolic pair of pants -> shrink one cuff to watch the Collar Lemma neighborhood swell -> glue two pants with twist $\tau$.
- math: Werner Fenchel and Jakob Nielsen (1940s); decomposing a genus-$g$ surface into $2g-2$ hyperbolic pants parametrizes Teichmüller space $\mathcal{T}_g \cong \mathbb{R}_+^{3g-3} \times \mathbb{R}^{3g-3}$.

## Seifert Surfaces & Knot Genus
- topics: topology, geometry · form: 3D orientable spanning surface & twisted bands · theme: dark · modules: `space3d`, `draw`, `tex`
- idea: smoothing every crossing of an oriented knot diagram yields disjoint Seifert circles connected by half-twisted bands, building a two-sided surface in $\mathbb{R}^3$ bounded by the knot.
- gesture: drag to orbit the 3D Seifert surface, switch knot diagrams (trefoil, figure-eight, $(2,q)$ torus knots), or toggle checkerboard vs oriented band shading.
- aha: the surface Euler characteristic $\chi = s - c$ immediately yields an upper bound on knot genus $g = \frac{1 - s + c}{2}$, matching the exact minimal genus for alternating knots.
- live check: orientability of all band gluings and exact Euler-genus identity $2g = 1 - (s - c)$ (`DM.check`).
- tour: trefoil Seifert circles and twisted bands -> orbit the 3D genus-1 surface -> switch to the figure-eight knot -> compare alternating $(2,q)$ torus knot genus growth.
- math: Herbert Seifert (1934); Seifert's algorithm proves every tame knot bounds a compact orientable surface in $\mathbb{R}^3$, enabling Alexander invariants and Thurston norm bounds.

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
