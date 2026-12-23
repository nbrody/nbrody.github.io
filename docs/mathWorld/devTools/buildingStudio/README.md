# Building Studio

Open `/mathWorld/devTools/buildingStudio/` over HTTP to choose an architectural
language, change dimensions and floors, vary its seed, orbit the model and copy
an integration snippet. The preview and game use the same building factory.

```js
import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';
const studio = createBuildingStudio(); // one per level
const building = studio.createBuilding({
  style: 'coastalStucco', width: 15, depth: 9, height: 10,
  floors: 2, seed: 'courtyard-01'
});
building.position.set(x, getTerrainHeight(x, z), z);
building.rotation.y = 0; // front faces +Z
levelGroup.add(building);
```

`BUILDING_STYLES` lists default dimensions and palettes for `civicStone`,
`coastalStucco`, `campusConcrete`, `modernGlass`, `desertLodge`, and
`storefront`. Dimensions are positive world units; `floors` is an integer from
1 to 30 and each floor must be at least 1.6 units tall. A hexadecimal `color`
option overrides the wall color. The seed deterministically varies glazing.
Use site-specific palettes and façade proportions while preserving landmark
silhouettes; these configurable buildings are a base for contextual buildings,
not a substitute for a researched model of a real landmark.

The origin is the center of the ground footprint; front is +Z. The solid main
volume is a collider. Windows, trims and roof are decorative and marked
`userData.noCollision`; the front door is decorative, so use a custom building
or interior transition for an enterable destination. A façade's windows share
one instanced mesh; the studio shares box geometry and materials across its
buildings. Call `studio.dispose()` after the entire level is removed, not while
sibling buildings are still in use. If an individual building is removed while
the studio remains active, call `dispose()` on its `InstancedMesh` children to
release their instance buffers without disposing shared geometry or materials.

## UCSC landmark profiles

The UCSC extension layers photo-informed profiles onto the same solid building
factory. Use it for nearby campus buildings rather than recreating the details:

```js
import { createUcscLandmarkStudio } from './ucscLandmarks.js';
const landmarks = createUcscLandmarkStudio(studio);
const darc = landmarks.createBuilding({
  profile: 'darc', style: 'modernGlass', width: 20, depth: 14,
  height: 10, floors: 2, seed: 'ucsc-darc'
});
// On level unload, after removing the buildings:
landmarks.dispose();
studio.dispose();
```

Profiles are `arc`, `darc`, `hahn`, and `baskin`. The grouped decorative
facades remain non-colliding; the shared studio's solid shell handles collision.
Repeated slats, glazing and roof pieces are instanced. The models are simplified
interpretations; see `js/santaCruz/refs/building-photo-references.md` for the
research images and scope.
