# Daily Math — Plate Queue

Maintained by each daily run: build the TOP entry, remove it from this list, and keep **at least 6** entries below. Alternate `defaultTheme` (`light` Parchment vs `dark` Obsidian) and vary `form` (`2D`, `panes+plot`, `3D`, `webgl2`) on consecutive days. Avoid duplicating plates already in `manifest.js` or tools in `docs/autoVisualization/`.

**Editorial focus**: Concentrate ~2/3 of the queue on **geometric group theory, hyperbolic geometry, and low-dimensional topology** (discrete linear groups, Fuchsian/Kleinian groups, 3-manifolds, knots, surfaces, mapping class groups, arithmetic groups, and hyperbolic tilings), balanced with ~1/3 **broader mathematics** (number theory, linear algebra, dynamics, differential geometry, combinatorics).

---

## The Picard Group in Hyperbolic 3-Space
- topics: groups, hyperbolic · form: 3D fundamental polyhedron · theme: dark · modules: `space3d`, `draw`, `math-exact`, `tex`
- idea: $\mathrm{PSL}_2(\mathbb{Z}[i])$ acts by isometries on upper half-space $\mathbb{H}^3$ with a single ideal-cusped chimney above the Gaussian-integer unit square bounded below by unit hemispheres.
- gesture: drag to orbit the 3D fundamental domain or toggle the Ford hemisphere reflections.
- aha: inversions in unit hemispheres centered at $\mathbb{Z}[i]$ tile the floor of $\mathbb{H}^3$, leaving a noncompact tetrahedral chimney of finite covolume $\approx 0.30532$ rising to $\infty$.
- live check: unimodularity $|ad - bc| = 1$ over $\mathbb{Z}[i]$ and hemisphere tangency $x^2 + y^2 + t^2 = 1$ (`DM.check`).
- tour: unit-square chimney above $\mathbb{Z}[i]$ -> inspect the unit Ford hemisphere floor -> apply $S$-inversion and Gaussian translations -> view the 2-cusp/1-cusp symmetry axes.
- math: Émile Picard (1884) and Luigi Bianchi (1892); $\mathrm{PSL}_2(\mathbb{Z}[i])$ is the first Bianchi arithmetic Kleinian group, whose fundamental domain has volume $\zeta_{\mathbb{Q}(i)}(2) / (4\pi^2) \cdot \text{const} = K / 3$ (Catalan's constant $K \approx 0.9159656$, volume $K/3 \approx 0.3053218$).

## The Ping-Pong Lemma & Schottky Groups
- topics: groups, hyperbolic · form: 2D Poincaré disk Schottky pairing · theme: light · modules: `draw`, `math-complex`, `tex`
- idea: two hyperbolic isometries $A, B \in \mathrm{PSL}_2(\mathbb{R})$ pairing four disjoint boundary intervals on $\partial\mathbb{D}$ must generate a free group $F_2$ with no hidden relations.
- gesture: drag the Schottky half-disk radii or tap generator words in $A^{\pm 1}, B^{\pm 1}$ to watch the Cantor limit set cascade.
- aha: any nonempty reduced word bounces an exterior test point inside the target interval of its leftmost letter, proving it cannot act as the identity; shrinking radii until disks touch produces a parabolic cusp collision.
- live check: disjointness of the four Schottky half-disks and exact word-reduction non-identity (`DM.check`).
- tour: four disjoint Schottky half-disks -> watch $A$ and $B$ bounce a point across nested intervals -> shrink until two disks kiss at a parabolic cusp -> trace the surviving Cantor limit set.
- math: Felix Klein (1883) and Jacques Tits (1972); Klein's ping-pong table certifies freeness of Fuchsian Schottky subgroups and anchors the Tits alternative for linear groups.

## The Apollonian Gasket & Lorentz Reflections
- topics: groups, numbers · form: WebGL2 dual-circle inversion packing · theme: dark · modules: `gl`, `math-exact`, `tex`
- idea: four mutually tangent circles with integer bends $(b_1, b_2, b_3, b_4)$ obey Descartes' quadratic form $(b_1+b_2+b_3+b_4)^2 = 2(b_1^2+b_2^2+b_3^2+b_4^2)$, whose Vieta reflections $b_i' = 2(\sum_{j\ne i} b_j) - b_i$ generate a thin Kleinian reflection group in $\mathrm{O}(3,1;\mathbb{Z})$.
- gesture: choose an integral Descartes root tuple or tap any circle to invert across its dual tangent circle.
- aha: every circle in the infinite fractal packing inherits an exact integer curvature because the Apollonian group preserves the Descartes Lorentz lattice.
- live check: exact BigInt Descartes invariant $(\sum b_i)^2 = 2\sum b_i^2$ at every generation (`DM.check`).
- tour: root quadruple $(-1, 2, 2, 3)$ -> apply first Vieta reflection $b_4' = 2(2+2-1)-3 = 3$ -> descend to depth 5 -> switch to $(-6, 11, 14, 15)$ and watch every bend stay integral.
- math: René Descartes (1643) and Frederick Soddy (1936); the Apollonian group acts on the Descartes quadratic form of signature $(3,1)$ as an infinite-covolume thin hyperbolic reflection group.

## The Bass–Serre Tree of $\mathrm{PSL}_2(\mathbb{Z})$
- topics: groups, hyperbolic · form: 2D Poincaré disk & dual $(2,3)$-tree · theme: light · modules: `draw`, `math-exact`, `math-complex`, `tex`
- idea: $\mathrm{PSL}_2(\mathbb{Z}) \cong C_2 * C_3$ acts without inversions on an infinite $(2,3)$-bipartite Bass–Serre tree dual to the modular triangulation of $\mathbb{H}^2$.
- gesture: tap vertices or edges of the $(2,3)$-tree to apply $S$ (order $2$) and $ST$ (order $3$) and watch the unique reduced word build an exact $\mathrm{SL}_2(\mathbb{Z})$ matrix.
- aha: because $\mathrm{PSL}_2(\mathbb{Z})$ acts freely on the edges of its Bass–Serre tree, every nontrivial word in $C_2 * C_3$ walks a unique non-backtracking path and can never return to the base edge.
- live check: exact BigInt $\det(M) = 1$, $S^2 = -I$, and $(ST)^3 = -I$ (`DM.check`).
- tour: base edge linking order-2 vertex $i$ and order-3 vertex $\rho$ -> rotate by $S$ and $ST$ -> walk a non-backtracking path in the $(2,3)$-tree -> read off the corresponding hyperbolic isometry in $\mathbb{D}$.
- math: Hyman Bass and Jean-Pierre Serre (1977); the amalgamated free product $C_2 * C_3$ acts on its bipartite $(2,3)$-tree with quotient a single edge, giving an algebraic proof of the modular group structure.

## The Seifert–Weber Dodecahedral Space
- topics: hyperbolic, topology · form: 3D Klein-ball dodecahedron & edge cycles · theme: dark · modules: `space3d`, `draw`, `math-linalg`, `tex`
- idea: gluing opposite faces of a regular dodecahedron by a $3\pi/5$ twist groups the 30 edges into six 5-cycles, forcing dihedral angle $2\pi/5$ and a curved hyperbolic 3-manifold.
- gesture: drag to orbit the 3D dodecahedron or sweep the dihedral angle from Euclidean ($116.57^\circ$) to hyperbolic ($72^\circ$).
- aha: five dodecahedra must pack around each edge cycle ($5 \times 72^\circ = 360^\circ$), curving the faces inward inside the Klein ball model of $\mathbb{H}^3$.
- live check: edge-cycle dihedral sum $5 \cdot (2\pi/5) = 2\pi$ and Euler characteristic $\chi = V - E + F = 0$ (`DM.check`).
- tour: Euclidean dodecahedron whose dihedral angles fail to pack five per edge -> shrink into hyperbolic Klein ball to reach $72^\circ$ -> highlight one 5-edge gluing cycle -> inspect the closed 3-manifold cell decomposition.
- math: Herbert Seifert and Constantin Weber (1933); the Seifert–Weber space is one of the earliest closed hyperbolic 3-manifolds, obtained from $\{5, 3, 5\}$ dodecahedral tessellation of $\mathbb{H}^3$.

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
