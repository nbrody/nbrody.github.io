# City geodata

`fetch.py` downloads public data for the areas in `cities.json`; `build.py` turns it into the compact files in `assets/cities/<id>/`.

```bash
python3 -m venv venv && venv/bin/pip install numpy scipy pillow rasterio shapely duckdb pyproj requests mapbox-earcut
export GEODATA_CACHE=~/some/cache        # downloads, a few GB; never commit them
venv/bin/python fetch.py santaCruz && venv/bin/python build.py santaCruz
venv/bin/python build.py santaCruz --only trees      # stages: far, height, image, features, trees
```

`trees` reads `features.json`, so run it after `features`.
Areas wider than 8 km store tree positions in steps of 25 cm instead of 12.5 cm (`treeScale` in `meta.json`).

## Sources

| data | source | license |
| --- | --- | --- |
| streets, buildings, paths, water, shops | OpenStreetMap | ODbL, © OpenStreetMap contributors |
| extra footprints and heights | Overture Maps Foundation | ODbL / CDLA |
| ground elevation, California | USGS 3DEP lidar | public domain |
| ground elevation and building heights, Montréal | NRCan HRDEM lidar | Open Government Licence – Canada |
| aerial imagery, California | USDA NAIP 2024 | public domain |
| ground cover, Montréal | Ville de Montréal 2022 surface classification, drawn in natural colors (it is a measured classification, not a photograph) | CC BY 4.0 |
| tree heights, California | Meta / World Resources Institute canopy height | CC BY 4.0 |
| distant terrain and imagery | Terrarium tiles, USGS, Sentinel-2 cloudless | see their pages |

## Hooks: `cities/<id>.py`

Optional functions, each called with the city `c` first. `c.xz(lat, lon)` and `c.ll(x, z)` convert coordinates; `c.cache` holds the downloads. Return the changed value.

| hook | receives |
| --- | --- |
| `water(c, water)` | lakes and rivers: dicts with polygon `g`, level `y`, name `n`, kind `k` |
| `terrain(c, h)` | height array (rows south, `c.cell` meters) |
| `imagery(c, rgb)` | 1 m/px uint8 array |
| `buildings_raw(c, raw)` | dicts `{i, g: Polygon, t: tags}` before heights are chosen; add or drop buildings here |
| `buildings(c, out)` | finished records (see js/city/README.md for the fields) |
| `areas`, `points`, `roads` | finished records |
| `trees(c, T, features)` | dict of arrays `x, z, h, r` (meters) and `sp` (index into `SPECIES`); assign species here |

Stage results depend on the hook file, so rerun the affected stage after editing it.

### Santa Cruz regions

After rebuilding Santa Cruz trees or editing the region boundaries, run
`node devTools/geodata/splitRegions.mjs` from `docs/mathWorld` and check in the
seven generated files under `assets/cities/santaCruz/regions/`. The full
`trees.bin` remains the source for repacking. Both the packer and runtime use
`js/cities/santaCruz/regions.js` in local meters (east, south). Keep landmark
assignments and venue tree clearings aligned with these boundaries.
