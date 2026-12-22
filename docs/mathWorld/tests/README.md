# Regression checks

Run from the MathWorld directory with Node.js 18 or newer:

```sh
node --no-warnings --loader ./tests/three-loader.mjs --test tests/*.test.mjs js/geography/*.test.mjs js/sedona/*.test.mjs devTools/buildingStudio/*.test.mjs devTools/mountainStudio/*.test.mjs devTools/signStudio/*.test.mjs
```

The loader uses the locally bundled Three.js, so the checks need no npm
installation or network access. They cover destination registration, map
projection and flight cancellation, collision and ground-height behavior,
terrain interpolation and masks, campus and Sedona scene placement, and the
procedural asset factories. These are fast logic checks, not a substitute for
playing the WebGL scenes in desktop and mobile browsers.
