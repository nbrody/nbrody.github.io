#!/usr/bin/env python3
"""Build an offline Windsor-area grid from public AWS Terrarium tiles."""
import base64
import importlib.util
import json
from pathlib import Path
import struct

root = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('mathworld_elevation_builder', root / 'js/geography/build_elevation.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)
# Public regional bounds around Guerneville, independent of personal photos.
south, north, west, east = (38.40, 38.60, -123.10, -122.87)
size = 257
tiles = dict(builder.download(key) for key in sorted(builder.tile_keys((south, north, west, east))))
samples = []
for row in range(size):
    lat = north + (south - north) * row / (size - 1)
    for col in range(size):
        lon = west + (east - west) * col / (size - 1)
        samples.append(round(builder.sample(tiles, lat, lon) * 2))
grid = {'north': north, 'south': south, 'west': west, 'east': east, 'rows': size, 'cols': size, 'units': .5,
        'data': base64.b64encode(struct.pack('<' + 'h' * len(samples), *samples)).decode()}
(root / 'js/windsor/elevationData.js').write_text(
    '// Generated from public AWS Terrain Tiles; see refs/README.md.\n'
    'export const WINDSOR_ELEVATION_GRID = ' + json.dumps(grid, separators=(',', ':')) + ';\n')
