# Mountain Studio

Open `/mathWorld/devTools/mountainStudio/` on the MathWorld HTTP server to
preview a landform, orbit the camera, choose a preset, adjust dimensions and
silhouette, change its reproducible seed, and copy ready-to-adapt JavaScript.
The preview uses the same factory as the game.

```js
import { createMountain } from '../../devTools/mountainStudio/mountains.js';

const rock = createMountain({
    preset: 'redRock', // coastal, granite or redRock
    seed: 'cathedral-01',
    width: 140, height: 95, depth: 120,
    roughness: 0.5, // 0 to 1, silhouette variation
    castShadow: false // use sparingly for large background objects
});
rock.position.set(x, getTerrainHeight(x, z), z);
group.add(rock);
```

`MOUNTAIN_PRESETS` provides labels and defaults. The origin is the center of
the base, at local `y = 0`; dimensions are world units and describe the
unperturbed envelope. Ridge detail can extend outside it. Seed and options
produce deterministic geometry and colors. Each returned group owns its mesh,
geometry, and material; MathWorld's normal group disposal releases them. If
managing a preview separately, dispose the geometry and material on removal.

The silhouettes are illustrative, not surveyed terrain. Presets offer broad
coastal ridges, cool granite peaks, and layered red-rock buttes, all using the
shared MathWorld palette. Keep placed mountains away from routes and viewpoints
where they would obscure important landmarks. For navigable slopes, supply a
matching terrain-height and collision model instead of treating the decorative
mesh alone as ground.

Run the focused checks from the MathWorld root:

```sh
node --no-warnings --loader ./tests/three-loader.mjs --test devTools/mountainStudio/mountains.test.mjs
```
