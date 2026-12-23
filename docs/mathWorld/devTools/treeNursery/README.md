# Tree Nursery

Tree Nursery is a shared, deliberately stylized tree kit and a small visual
workbench. Open `/mathWorld/devTools/treeNursery/` from the same HTTP server as
the game to inspect species, vary the seed and height, choose a season, and
copy an integration snippet. Drag to rotate and scroll to zoom. The preview
and game use the locally bundled Three.js module; no network is needed.
Its redwood uses the shared `STYLE.bark` and `STYLE.foliage` colors; other
species use related, muted bark and foliage colors to keep their distinctive
habitats readable within the same visual palette.

## Use in a level

```js
import { createTreeNursery, pickSpecies } from '../../devTools/treeNursery/trees.js';

// One nursery per level; create after the destination is selected.
const nursery = createTreeNursery();
const seed = 'north-path-17';
const tree = nursery.createTree({
    species: pickSpecies('santaCruz', seed),
    seed,
    height: 22,             // optional target height in world units
    season: 'summer',       // 'summer' or 'autumn'
    castShadow: false       // default; enable selectively for landmark trees
});
tree.position.set(x, getTerrainHeight(x, z), z);
group.add(tree);
```

`nursery.createTree({ region, seed })` selects a weighted regional species.
Use `species` instead to choose one directly. `SPECIES` and `REGIONS` export
the definitions and labels; `pickSpecies(region, seed)` makes the choice
explicit. Unknown names and invalid heights throw. The same species, seed,
height, and season produce the same mesh transforms. Height is a target with
up to 10% seeded variation; `tree.userData.tree.height` records its actual
value. The root is at ground level in local coordinates and can be positioned,
rotated, or scaled like any Three.js group.

Each tree contains a collidable trunk; its visual canopy and branches carry
`userData.noCollision`, as understood by the MathWorld player. Set this flag
on the root if an entire tree should be decorative. Scene generation should
exclude paths, plazas, doors, sightlines, and spawn areas rather than scatter
trees uniformly. Region presets are starting palettes, not maps: use the right
species for a creek, woodland, dry slope, garden, or planted street.

Trees share geometry and materials **within their nursery**. Create a fresh
nursery for each level, don't reuse one across separately disposed scenes, and
don't dispose individual geometries while sibling trees are in use. After all
trees are removed, `nursery.dispose()` releases its shared resources and
prevents new trees from being created. MathWorld's existing level traversal
also disposes those resources; calling `dispose()` afterward is safe. When
removing individual trees while keeping the nursery alive, dispose each tree's
`InstancedMesh` objects with `tree.traverse(o => { if (o.isInstancedMesh)
o.dispose(); })` to release its per-tree instance buffers, without disposing
its shared geometry or material.

For dense woodland, use `createForest` to batch the same nursery trees across
spatial cells. Supply already-grounded positions in the level group's local
coordinates, with the usual tree options:

```js
const forest = nursery.createForest([
    { species: 'coastRedwood', seed: 'ridge-1', x: 10, y: ground(10, -20), z: -20, height: 26 },
    { species: 'pacificMadrone', seed: 'ridge-2', x: 16, y: ground(16, -22), z: -22, height: 13 }
], { cellSize: 120 });
group.add(forest);
```

Optional `scale` and `rotation` are uniform scale and yaw in radians. The
forest's `userData.plantings` records its resolved positions and species.
Trunks remain collidable instanced meshes; branches and canopies carry
`noCollision`. Spatial cells allow culling and limit the number of trunks
considered by each raycast. Remove a forest by traversing its instanced meshes
and calling `dispose()` on each to release instance buffers, then dispose the
nursery when no trees remain. Geometry and material ownership is still shared.

The current tree has one trunk draw call and one instanced canopy draw call;
most forms add one instanced branch call. Repeated meshes share their
underlying geometry and materials. Large forests still need a draw-call budget,
distance management, and measurement on the target device. The forms are
low-poly illustrations, not botanical identification models; each level
should choose density, spacing and scale deliberately.

## Species and place research

The palettes deliberately mix documented native woodland trees with a few
**explicitly labeled planted or introduced** urban species. Sources describe
regional occurrence or planting, not proof of a tree at a particular in-game
coordinate. Research and in-game choices are as follows:

| Region | Suggested species and setting | Primary source |
| --- | --- | --- |
| Santa Cruz | Coast redwood, Douglas-fir, Pacific madrone, California bay and coast live oak in mixed forest; bigleaf maple and sword fern in redwood forest. Campus plantings are interpretive stands, not individually mapped trees. Introduced eucalyptus and planted Monterey cypress are available for coastal sites. | [UCSC Campus Natural Reserve plant list](https://ucsccampusreserve.ucsc.edu/species-habitats/plants/); [UCSC habitat and geography](https://ucsccampusreserve.ucsc.edu/species-habitats/habitats-and-geography/); [UCSC campus native plant list](https://ppdo.ucsc.edu/consultants/images/appendix-a---recommended-native-plants.pdf); [California State Parks, Big Basin](https://www.parks.ca.gov/?page_id=540); [eucalyptus at Natural Bridges](https://ports.parks.ca.gov/state-parks/natural-bridges-state-beach/natural-bridges-state-beach/); [planted Monterey cypress at Año Nuevo](https://parks.ca.gov/?page_id=1133). |
| Berkeley / Bay Area | Coast live oak and California bay in oak-bay woodland; redwoods and introduced blue-gum eucalyptus occur as planted groves. | [UC Berkeley landscape history](https://realestate.berkeley.edu/sites/default/files/lhs_landscape_guidelines.pdf); [UC Berkeley watershed vegetation](https://creeks.berkeley.edu/node/404). |
| Santa Barbara | Coast live oak on the campus mesa and in woodland; California sycamore in suitable wetter local sites. A Canary Island date palm represents an ornamental planting, not a native woodland. | [UCSB coast live oak woodland](https://www.ncos.ccber.ucsb.edu/native-plant-habitats/coast-live-oak-woodland); [UCSB regional field account](https://news.ucsb.edu/2026/022311/bren-school-environmental-education-local-teens-reaches-new-heights-dangermond-preserve); [City of Las Vegas ornamental plant palette](https://files.lasvegasnevada.gov/planning/Boca-Park-Phase-1-and-2.pdf). |
| Los Angeles / Topanga | Coast live oak and bay in shaded woodland; California sycamore near water. | [National Park Service, Santa Monica Mountains oak woodland](https://www.nps.gov/samo/learn/nature/oak-woodland.htm); [NPS restoration](https://www.nps.gov/samo/learn/nature/restoration.htm). |
| Sedona | Utah juniper and pinyon across drier pinyon-juniper woodland; Arizona cypress in suitable cool drainages. Fremont cottonwood is a riparian choice, not dry upland scatter. | [US Forest Service, Red Rock Ranger District plant communities](https://www.fs.usda.gov/Internet/FSE_DOCUMENTS/stelprdb5349881.pdf); [USFS Fremont cottonwood](https://research.fs.usda.gov/feis/species-reviews/popfre). |
| Las Vegas | Desert willow and western honey mesquite suit appropriate desert and urban planting contexts; Mexican fan palm is an introduced ornamental for the built city. | [City of Las Vegas master plan, urban forestry](https://files.lasvegasnevada.gov/planning/CLV-2050-Master-Plan.pdf); [city planting standards](https://files.lasvegasnevada.gov/planning/Town-Center-Development-Standards-b.pdf). |
| Montréal | Sugar maple, northern red oak and eastern white pine for suitable park and wooded settings. | [Ville de Montréal, Mont-Royal native tree list](https://portail-m4s.s3.montreal.ca/pdf/liste_darbres_indigenes_au_mont-royal.pdf); [Ville de Montréal microforest species](https://montreal.ca/en/articles/microforests-saint-laurent-73573). |
| Illinois River floodplain | Silver maple and eastern cottonwood in suitable bottomland forest; northern red oak at higher, drier sites. | [Illinois DNR, floodplain woodlands](https://dnr.illinois.gov/content/dam/soi/en/web/dnr/education/documents/onlinewoodlands-3-.pdf). |
| Barbuda coast | Sea grape and buttonwood in appropriate coastal settings; coconut palm is a planted ornamental. | [FAO Antigua and Barbuda plant report](https://www.fao.org/fileadmin/templates/agphome/documents/PGR/SoW1/americas/ANTIGUA.pdf); [Antigua and Barbuda environmental assessment](https://www.environment.gov.ag/assets/uploads/attachments/acc51-revised-eia-cedar-tree-point-march-9-2021.pdf). |
| Boise | Black cottonwood along the river, ponderosa pine in suitable regional settings and silver maple as a planted urban tree. | [City of Boise river habitat](https://www.cityofboise.org/media/3053/30th-culturalartsplan.pdf); [Boise State regional ecology](https://www.boisestate.edu/biology/about/environment/). |
| Singapore | Native tembusu and planted rain tree, with coconut palm as a planted ornamental. Rain tree originates in tropical America. | [NParks, streetside trees](https://www.nparks.gov.sg/publications-resources/articles/our-streetside-companions/); [NParks, rain tree](https://www.nparks.gov.sg/florafaunaweb/flora/3/1/3106). |

Canary Island date palm's inclusion in an ornamental palette supports its use
as an urban design option; it does not establish a particular Santa Barbara
or Venice planting. Consult site-specific planting records for exact landmarks.
