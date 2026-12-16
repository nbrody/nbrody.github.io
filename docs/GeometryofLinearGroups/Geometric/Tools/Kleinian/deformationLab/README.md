# Deformation Lab

Open the sibling `deformationLab/` page through the same server as Poincaré. Serve the repository’s `docs/` directory so both `GeometryofLinearGroups/` and `quest/` are available to the two tools. No installation or build step is needed.

- The genus-two preset adapts the separating-curve construction and pleated-surface mesh from the earlier Quasi-Fuchsian Bending project. Set a twist and bend or play the default path. The layer shows a finite patch of translates. The family does not assume discreteness at every parameter.
- The punctured torus uses the Markov parametrization from Cannon–Thurston Limits. The Riley and Hecke examples expose translation parameters. Library presets with named constants also appear in the menu.
- Use **Import group** for a Poincaré link. The lab evaluates the matrices at the origin and starts with a fresh camera. Choose a named constant or an additive offset to a matrix entry. Select an offered polynomial root to keep its exact definition. Free motion substitutes the displayed decimal for the selected parameter. Reset restores the original expression.
- The two path buttons remember the current value as an endpoint. **Copy link** keeps the base group, parameter, endpoints, layer and trace word. **Open in Poincaré** exports only the current group and search settings.
- The map runs separately from the selected point. Trace color measures distance from 4 in the projective trace coordinate on a logarithmic scale. A value of 4 alone does not distinguish parabolic from identity. Face counts use numerical previews. Volume requires a verified finite-volume cell. The displayed short length comes from a bounded search. Results for individual samples make no assertion about intervening parameters.

## Inspecting the polyhedron

Choose **View → Domain** or **Both**, then click or tap a face. The selected face appears in cyan and its paired face in pink. Tap the badge to clear it. Choose **Input generators** or **Face pairings** under **Cayley graph** and lower the domain opacity to follow the edges through the cell. The graph is a finite orbit, limited to 1,500 elements and two or three generator steps. Shared links remember the graph and opacity.

## Bending on genus two

Open **Group → Bending lamination**. Choose a preset and press **Play**. Open **Slopes & weights** to edit the support. The math fields accept expressions such as $\sqrt{2}$ and $\pi/4$. Press Return or leave the field to apply. **View** controls visible layers, **Map** scans the selected slice and **Info** shows checks. Press **?** for a guide or **H** to fold the panel.

The supported measured laminations consist of the seam $\gamma$ and up to one slope in each one-holed torus, all with independent nonnegative weights. A slope $p/q$ means $q[A]+p[B]$ or $q[C]+p[D]$. Integer pairs reduce to primitive pairs. The vertical slope is $1/0$. Fractions use up to 55 letters. A decimal or irrational expression chooses a nearby rational direction by angular distance with $|p|+q$ bounded by the selected letter limit. The golden slope preset varies this approximation. Normalization divides each handle weight by $\sqrt{p^2+q^2}$ so approximants have comparable homology scale. This model excludes curves crossing the seam. It gives finite approximations to irrational slopes without a convergence certificate.

For each handle the Euclidean algorithm factors a marking change into right Nielsen moves preserving the boundary commutator. The lab twists the complementary generator by the selected curve's centralizer and returns to the original marking. It computes lifted axis words in $\mathbb{Q}(\sqrt5)$ once per configuration. Each frame evaluates the ordered products with the weighted complex parameter $t+i\theta$ numerically. A final conjugation applies the seam deformation. Extreme twists can exceed floating-point precision and are left blank in the map. Changing display depth changes only the finite set of folds in the picture.

**Copy link** preserves the editable lab configuration. A handle deformation opens in Poincaré as a numerical snapshot with an explicit exponential factor. Return to the lab to change the bending parameter. The undeformed base group keeps its original algebraic entries.

Run both suites from the sibling `poincare/` directory with Node 22 or newer.

```sh
node --test --test-concurrency=1 --import ./tests/register.mjs 'tests/*.test.mjs' ../deformationLab/lab.test.mjs
```
