# Daily Math — Plate Queue

Maintained by each daily run: build the TOP entry, remove it from this list, and keep **at least 6** entries below. Alternate `defaultTheme` (`light` Parchment vs `dark` Obsidian) and vary `form` (`2D`, `panes+plot`, `3D`, `webgl2`) on consecutive days. Avoid duplicating plates already in `manifest.js` or tools in `docs/autoVisualization/`.

**Editorial focus**: Concentrate ~2/3 of the queue on **geometric group theory, hyperbolic geometry, and low-dimensional topology** (discrete linear groups, Fuchsian/Kleinian groups, 3-manifolds, knots, surfaces, mapping class groups, arithmetic groups, and hyperbolic tilings), balanced with ~1/3 **broader mathematics** (number theory, linear algebra, dynamics, differential geometry, combinatorics).

---

## Poincaré's Polygon Theorem & Triangle Groups
- topics: groups, hyperbolic · form: 2D Poincaré disk & reflection group · theme: light · modules: `draw`, `math-complex`, `tex`
- idea: reflecting a geodesic triangle with angles $\pi/p, \pi/q, \pi/r$ generates a discrete tiling of $S^2$, $\mathbb{E}^2$, or $\mathbb{H}^2$ according to $\frac{1}{p}+\frac{1}{q}+\frac{1}{r} \gtreqless 1$.
- gesture: choose $(p,q,r)$ or drag the hyperbolic triangle vertex while watching the reflection tiling snap into discreteness at exact submultiples of $\pi$.
- aha: crossing $\frac{1}{p}+\frac{1}{q}+\frac{1}{r} = 1$ flips the geometry seamlessly from spherical polyhedra to Euclidean wallpaper to infinite hyperbolic tilings.
- live check: Gauss–Bonnet triangle area $\Delta = \pi - (\pi/p + \pi/q + \pi/r)$ and reflection word relations $(R_i R_j)^{m_{ij}} = I$ (`DM.check`).
- tour: $(2,3,6)$ Euclidean flat grid -> step to $(2,3,7)$ hyperbolic tessellation -> inspect $(2,4,5)$ reflection mirrors -> compare triangle angle deficit $\Delta > 0$ against exact hyperbolic area.
- math: Henri Poincaré (1882) and Walther von Dyck (1882); Poincaré's polygon theorem gives necessary and sufficient angle-cycle conditions for a polygon's side-pairings to generate a discrete Fuchsian group.

## Ramanujan Graphs & the Alon–Boppana Bound
- topics: groups, combinatorics · form: panes+plot (LPS Cayley graph | adjacency spectrum & $2\sqrt{d-1}$ bound) · theme: dark · modules: `draw`, `plot`, `math-linalg`, `math-exact`, `tex`
- idea: Lubotzky–Phillips–Sarnak Cayley graphs of $\mathrm{PSL}_2(\mathbb{F}_q)$ achieve the optimal expander spectrum, trapping every nontrivial eigenvalue strictly inside $[-2\sqrt{d-1}, 2\sqrt{d-1}]$.
- gesture: switch prime pairs $(p, q)$ or highlight any vertex and its BFS neighborhood balls.
- aha: random regular graphs leak eigenvalues close to the Alon–Boppana threshold, whereas arithmetic Cayley graphs respect the Ramanujan bound $2\sqrt{p}$ with a crisp spectral gap.
- live check: nontrivial spectral radius $\max_{|\lambda|<d} |\lambda| \le 2\sqrt{d-1}$ and $d$-regularity (`DM.check`).
- tour: $(p+1)$-regular arithmetic Cayley graph -> expand BFS shells to witness logarithmic diameter -> inspect adjacency eigenvalues inside $[-2\sqrt{p}, 2\sqrt{p}]$ -> compare spectral gap against a random $d$-regular graph.
- math: Alexander Lubotzky, Ralph Phillips, and Peter Sarnak (1988); using quaternion arithmetic and Deligne's proof of the Ramanujan–Petersson conjecture, their Cayley graphs saturate the asymptotic Alon–Boppana spectral bound.

## The Poincaré–Hopf Index Theorem
- topics: topology, dynamics · form: panes+plot (stereographic / flat-torus vector field | winding index sum) · theme: light · modules: `draw`, `plot`, `tex`
- idea: for any smooth tangent vector field with isolated zeros on a closed surface $M$, the sum of local winding indices equals the Euler characteristic $\chi(M)$ regardless of how zeros move or collide.
- gesture: drag zeros across the flat torus $[0,1]^2$ or stereographic sphere $S^2$, or merge a source ($+1$) with a saddle ($-1$).
- aha: sources, sinks, and centers each contribute $+1$ while saddles contribute $-1$, so creating a new source always spawns a compensating saddle to hold $\sum \operatorname{ind}(v_i) = \chi(M)$ invariant.
- live check: discrete boundary winding integral $\frac{1}{2\pi}\oint d\theta$ around every zero and total sum $\sum \operatorname{ind}(p_i) = \chi(M)$ (`DM.check`).
- tour: dipole field on $S^2$ with total index $+2$ -> drag zeros on the flat torus to witness $\chi(T^2) = 0$ -> spawn a source-saddle pair -> integrate the phase winding around a movable loop.
- math: Henri Poincaré (1885) and Heinz Hopf (1927); the Poincaré–Hopf theorem links local linearization indices of vector field singularities directly to the global topological Euler characteristic $\chi(M)$.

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
