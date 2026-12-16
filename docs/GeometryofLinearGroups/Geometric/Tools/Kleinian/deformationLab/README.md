# Deformation Lab

Open the sibling `deformationLab/` page through the same server as Poincaré. Serve the GeometryofLinearGroups directory or an ancestor so both tools can use the shared modules. No installation or build step is needed.

- The genus-two preset adapts the separating-curve construction and pleated-surface mesh from the earlier Quasi-Fuchsian Bending project. Set a twist and bend or play the default path. The layer shows a finite patch of translates. The family does not assume discreteness at every parameter.
- The punctured torus uses the Markov parametrization from Cannon–Thurston Limits. The Riley and Hecke examples expose translation parameters. Library presets with named constants also appear in the menu.
- Use **Import group** for a Poincaré link. The lab evaluates the matrices at the origin and starts with a fresh camera. Choose a named constant or an additive offset to a matrix entry. Select an offered polynomial root to keep its exact definition. Free motion substitutes the displayed decimal for the selected parameter. Reset restores the original expression.
- The two path buttons remember the current value as an endpoint. **Copy link** keeps the base group, parameter, endpoints, layer and trace word. **Open in Poincaré** exports only the current group and search settings.
- The map runs separately from the selected point. Trace color measures distance from 4 in the projective trace coordinate on a logarithmic scale. A value of 4 alone does not distinguish parabolic from identity. Face counts use numerical previews. Volume requires a verified finite-volume cell. The displayed short length comes from a bounded search. Results for individual samples make no assertion about intervening parameters.

Run both suites from the sibling `poincare/` directory with Node 22 or newer.

```sh
node --test --test-concurrency=1 --import ./tests/register.mjs 'tests/*.test.mjs' ../deformationLab/lab.test.mjs
```
