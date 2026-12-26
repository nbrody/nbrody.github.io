# Real-data cities

Santa Cruz, Santa Barbara, Isla Vista/UCSB, Montréal and Chicago are walkable cities generated from public map data. Santa Cruz runs from Natural Bridges through Live Oak to Capitola.
Every building footprint, street, tree and slope is at its measured position. A city is

| part | where |
| --- | --- |
| published data | `assets/cities/<id>/` (written by `devTools/geodata`, never edited by hand) |
| engine | `js/city/` (shared by all cities) |
| the city's character | `js/cities/<id>/` (facade rules, landmarks, places) |
| data corrections | `devTools/geodata/cities/<id>.py` |

Local frame: **meters, x east, z south, y above sea level**; `world.frame.toLocal(lat, lon)` and `.toGps(x, z)` convert.
A compass heading `h` degrees corresponds to `rotation.y = -h·π/180`.

## The city configuration: `js/cities/<id>/index.js`

`export default { id, … }`; everything except `id` is optional.

- `sky` — see `DEFAULT_SKY` in `sky.js` (sun azimuth/elevation/color/power, zenith, horizon, haze, skyLight, ground, ambient, clouds, fog `[near, far]`).
- `water` — see `DEFAULT_WATER` (deep, shallow, lake colors; surf, wave, foam 0–1.5).
- `paint` — ground painter: `sidewalk` width in meters, `walk` material, `colors` {asphalt, concrete, pavers, cobble, brick, wood, gravel, dirt, sand}, `road`, `path`, `footway`, `plaza` material names, `areas` {areaKind: null | {color|pattern, alpha}}, `crosswalkStyle: 'lines'`, `crosswalk`, `center: 'white'`, `doubleCenter: false`, `residentialCenter`, `cyclewayColor`, `bikeLane` (paint near junctions), `sidewalkDefault: false`, `tint`, `tintMode`, `walkStreets: {'State Street': {walk: 'brick', width: 4}}` (sidewalk by exact street name), `areasById: {w123: {pattern: 'brick', alpha: 1}}`.
- `styles` — extra facade styles merged over `STYLES` in `buildings.js` (that file documents each number).
- `building(b, r, world)` — called once per ordinary building; return any of `{style, color, roof: 'flat'|'gable'|'hip', roofCover (ROOFS), roofColor, slope, overhang, chimney, chimneyColor, parapet, units, shop, floor}`. `r()` is a random number seeded by the building's map id. Also: `roof: 'mansard'` with `mansard: {height, inset, dormers /* spacing in meters, 0 = none */}`; `cornice: {h, out, color}`; and `wall(i, ax, az, bx, bz, w)`, called for each outer wall, which may return `{style, color, shop, floor, door: false, cornice: true}` to dress that wall differently (street fronts of stone, sides of brick; `world.streetInFront(x, z, nx, nz)` with outward normal `((bz-az)/w, -(bx-ax)/w)` tells which street a wall faces). With a `wall` function, cornices appear only on walls that ask for them. Omitted fields use `defaultLook`; the measured roof color is used unless `roofColor` is given.
  `b`: `i` map id (`w123`/`r123`, `m…` machine-traced), `p` footprint Float32Array [x,z,…] in meters, `h` holes, `y` ground, `t` top, `k` building tag, `a` area, `l` levels, `m` underside if raised, `T` other tags (name, start_date, building:material, building:colour, roof:shape, addr:street, addr:housenumber, …), `rc` roof color from the imagery.
- `trees` — per-species overrides of `TREES` in `vegetation.js`, e.g. `{ maple: { leaf: '#…' } }`.
- `streets` — `lamps: {name: lamp}` with `lampFor(road)` returning a name (or null for no lamps), `lamp: {kind: 'cobra'|'globe'|'lantern', height, color}`, `lampSpacing`, `lampStreets` (RegExp on road class), `parked` 0–1, `traffic` count, `people` count. Named shops in the map get a sign and a glazed ground floor on their street wall automatically (`shop: false` turns the glazing off for a building).
- `structures` — `fences: 'open'` draws untagged fences as iron railings instead of solid boards, `railing` color; colors for bridges, piers, walls, hedges; `pierHeight(area, world)` in meters above sea level.
- `plant(trees, world)` — change the measured trees before they are drawn; return the new list.
- `keepClear(x, z)` — true where no parked car may stand, for gardens that the map leaves inside a parking lot.
- `prepare(world, doc)` — before anything is built: fix or add map features in memory (prefer a geodata hook when data is wrong).
- `landmarks: [{ name, at: [lat, lon], heading, y?, replaces: ['w123'], description?, type?, radius?, build(kit) }]` — authored models. `replaces` removes the generic building(s), pier(s) or bridge(s) with those ids.
  `build(kit)` gets `{ THREE, world, group, field, solids, decks, footprint(id), origin }`. Add meshes to `kit.group` (its frame: x right, −z forward along `heading`, y = 0 at ground) or return an Object3D. Return `{ update(dt, time, eye) }` or a function to animate.
  Collision uses **world** coordinates: `solids.box(x, z, w, d, angle, y0, y1)`, `.ring(points, y0, y1, walkableTop)`, `.segment`, `.cylinder`; walkable decks: `decks.area(ring, y)`, `decks.strip(points, heights, width)`.
- `places: [{ name, at, description, radius, type, verb, onInteract, interiorId }]` — information points; press E within `radius` meters. A landmark with a `description` is a place too.
- `decals(world)` — `[{ p: [x,z,…], draw: 'fill'|'stroke', color|pattern, w, dash, alpha, close }]` painted into the ground texture (plaza inlays, court lines, labyrinths).
- `ready(world)` — after everything is built. `dispose(world)`.

Helpers for landmark models: `merge.js` (`mergeGeometries`, `tinted` vertex-color boxes), `structures.js` (`boxAt`, `sweep`), `buildingMaterial` / `STYLES`, `treeGeometry`.
Materials created **after** `build` returns must go through `plainMaterial` from `depth.js` (cities do not use the logarithmic depth buffer; see that file).

`destinations.js` in the same folder lists arrival points: `{ id: { name, description, lat, lon, heading, type } }`. They appear in the Atlas automatically. `tests/cities.test.mjs` checks that each stands on dry open ground.

## Boost

`js/boost.js`: three quick clicks (or taps) in the air carry the player to the spot clicked, and on the Atlas to any point of the loaded area. In a city the target comes from heights and `solids`, not from raycasting meshes. A place may set `tall` to limit how far above and below its `y` it can be read, for buildings with several floors.

## Looking at a city quickly

```bash
node devTools/cityShot.mjs santaCruz /tmp/out "pacific:Pacific Avenue,.4" "bay:36.955,-122.02,260,340,-18"
```

prints statistics and page errors and writes one JPEG per view; `devTools/cityViewer.html?city=santaCruz` is the same page for a person (WASD, drag, Shift, Space).

## Budgets

A street-level view should stay under about 2000 draw calls and 4.5 M triangles. Merge landmark geometry by material, reuse materials, share textures, and keep canvases at or under 1024 px.
