# Where Chicago comes from

Chicago is built from map data, like the other data cities. Seven joined sections run from Hyde Park and the University of
Chicago to Evanston, Northwestern and the Bahá’í House of Worship in Wilmette:
`hydePark`, `nearSouth`, `chicago` (the Loop), `lincolnPark`, `uptown`, `rogersPark`, `evanston`.
Their boxes are in [`sectors.js`](sectors.js). Neighbors load as you approach them.

| What | Where it comes from |
| --- | --- |
| Streets, footprints, parks, water, rail lines, shop names, mapped trees | OpenStreetMap |
| Footprints missing from OpenStreetMap | Microsoft building footprints |
| Ground, building and tree heights | USGS lidar and 3DEP elevation; tagged heights where the map gives them |
| Ground color, roof color | NAIP aerial photos, corrected for haze |
| Distant towers | `skyline.json`, the tall buildings of all seven sections |
| Facade style and color | Chosen by rule from use, height and neighborhood ([`looks.js`](looks.js)). They are not measured |
| Landmarks (`landmarks/`, [`sites.js`](sites.js)) | Mapped position and heading; shapes modeled by hand from general knowledge |
| Tree species, cars, people, boats, train timing | Illustrative |
| Clubhouse, rooftop and restaurant interiors (`js/interiors/chicago/`) | Real rooms and dishes; floor plans, furniture and decoration are an interpretation |

`sites.js` lists, for each model, the mapped buildings it replaces. Rebuild instructions are under “Chicago” in
[`devTools/geodata/README.md`](../../../devTools/geodata/README.md).
