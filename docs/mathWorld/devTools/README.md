# Math World asset workshop

Serve Math World over HTTP and open `/mathWorld/devTools/` to explore the four
asset studios. Each interactive preview uses the same module that level code
imports, offers controls for the relevant dimensions or style, and produces a
copyable placement example. `style.js` supplies the common palette.

- [Tree Nursery](treeNursery/) — region-aware species, seed, height and season.
  Use one `createTreeNursery()` per level, and place each tree at terrain height.
- [Building Studio](buildingStudio/) — architectural presets, dimensions,
  floors and seeded facade details. Use one `createBuildingStudio()` per level.
- [Mountain Studio](mountainStudio/) — seeded coastal, granite and red-rock
  formations. Each `createMountain()` call owns its own resources.
- [Sign Studio](signStudio/) — trail, civic and night palettes, editable text,
  arrows, wall or post mounts, and optional readable backs. Each `createSign()`
  call owns its own resources; +Z is the readable front.

Keep distinctive landmarks hand-designed where a generic asset would erase
important geography or architecture. Place assets against the destination's
actual rendered ground, keep paths and the spawn clear, and mark decorative
geometry as non-colliding. Distances are world units (approximately meters).
See each studio's README for API details and the ownership/disposal contract.

`assetKit/index.js` is the original prototype and remains for compatibility;
new levels should use the dedicated studios instead.
