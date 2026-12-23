# Santa Cruz — Research References

This folder holds the topographic and layout research behind the Santa Cruz
region terrain and its sub-levels (UCSC campus, Steamer Lane, the Beach
Boardwalk, etc.).

**Status:** stub. The geometry was built before the `refs/` convention was
introduced. If you work on any of the Santa Cruz content, please
backfill the research here as you touch each sub-level.

See [`../../LEVELS.md`](../../LEVELS.md) for the refs folder convention.

## Sub-levels to document

- **Santa Cruz regional terrain** (`santaCruz.js`) — Monterey Bay coastline,
  Pogonip / UCSC redwood uplands, mountain rise toward the north.
- **UCSC campus** (`ucscCampus.js`) — McHenry Library, redwood groves,
  hilltop setting at ~180 m elevation.
- **Steamer Lane** (`steamerLane.js`) — West Cliff surf break, Mark Abbott
  Memorial Lighthouse.
- **Beach Boardwalk** (`boardwalk.js`) — historic amusement park at
  sea level next to the San Lorenzo River mouth.

## Suggested file layout

```
refs/
├── region/
│   ├── topography.md
│   └── sources.md
├── ucsc/
│   ├── topography.md
│   └── sources.md
├── steamerLane/
│   ├── topography.md
│   └── sources.md
└── boardwalk/
    ├── topography.md
    └── sources.md
```

## McHenry and nearby arts buildings (2026-11-09)

The opening courtyard composition is an interpretive model informed by the
[McHenry Library photograph from Bora Architecture & Interiors](https://bora.co/wp-content/uploads/2015/12/bora_UCSC_McHenryLibrary_01.jpg): concrete framing and a recessed colonnade on the left, a glazed wing, broad steps and handrail, and a raised lawn. It is not a photogrammetric reconstruction; the exact camera bearing is not asserted.

The [UCSC Academic Resources Center map](https://maps.ucsc.edu/printable-maps/Academic_Resources_Center.pdf) places ARC south of McHenry and shows the nearby Elena Baskin Visual Arts Center and Digital Arts Research Center. The [UCSC library](https://library.ucsc.edu/giving/mchenry-move-in-announcement) identifies the main library entrance as north-facing. The in-game court is a reference-inspired approach, not a claim that its simulated south-side portals reproduce that entrance.

Approximate geographic centers were retrieved from OpenStreetMap on 2026-11-09; © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright):

| Feature | OSM | Latitude, longitude | Game local position (m) |
| --- | --- | --- | --- |
| McHenry Library | [relation 9341736](https://www.openstreetmap.org/relation/9341736) | 36.9956546, −122.0588112 | authored mesh center approximately +5, −24 |
| Academic Resources Center | [way 671858615](https://www.openstreetmap.org/way/671858615) | 36.9942954, −122.0595083 | −56.8, +126.9 |
| Digital Arts Research Center | [way 83133764](https://www.openstreetmap.org/way/83133764) | 36.9938544, −122.0605582 | −149.9, +175.8 |
| Elena Baskin Visual Arts Center | [node 2047224153](https://www.openstreetmap.org/node/2047224153) | 36.9946885, −122.0608294 | −173.9, +83.2 |

Local +X is east and +Z south. The positioning datum **36.9954384, −122.0588675** lies about 24 m south and 5 m west of the OSM McHenry center because the library's existing model is offset in its local group.

Additional named building positions come from the [UCSC public facilities GIS layer](https://services3.arcgis.com/21H3muniXm83m5hZ/arcgis/rest/services/facilities_public/FeatureServer/0), which supplies the `BUILDINGNAME`, `LATITUDE`, `LONGITUDE` and polygon geometry used by the [UCSC interactive map](https://maps.ucsc.edu/). The [official campus poster map](https://maps.ucsc.edu/printable-maps/Campus-Map-Poster.pdf) provides wider context. The following are the GIS point coordinates:

| Building | Latitude, longitude | Game local position (m), approximately |
| --- | --- | --- |
| Academic Resource Center Multipurpose Building | 36.99411643, −122.05894524 | −6.9, +146.7 |
| Elena Baskin Building B | 36.99487841, −122.06094707 | −184.4, +62.2 |
| Elena Baskin Building G | 36.99439723, −122.06053681 | −148.0, +115.6 |
| Elena Baskin Building I | 36.99459163, −122.06010642 | −109.8, +94.0 |
| Elena Baskin Building J | 36.99433674, −122.06022285 | −120.2, +122.3 |
| Media Theater | 36.99520649, −122.06164246 | −246.0, +25.7 |
| Hahn Student Services | 36.99607934, −122.05701666 | +164.1, −71.1 |
| Kerr Hall | 36.99699586, −122.06196570 | −274.7, −172.9 |

Coordinates are approximate, uncompressed center-to-center offsets; the additional studio models are simplified rectangles, with footprints and bearings informed by the GIS polygons. Heights, façades, paths and entrances are interpreted, not surveyed. Kerr Hall is deliberately narrowed to fit the local terrain tile, while its center remains at the mapped position. Local foundation pads and the library approach grade the underlying terrain to make the area walkable.
