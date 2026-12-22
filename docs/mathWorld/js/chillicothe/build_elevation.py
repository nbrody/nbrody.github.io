#!/usr/bin/env python3
"""Regenerate the offline Chillicothe terrain grid from public AWS tiles."""
import base64
import importlib.util
import json
from pathlib import Path
import struct

root = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('mathworld_elevation_builder', root / 'js/geography/build_elevation.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)
# Public municipal bounds; these are not derived from personal photographs.
south, north, west, east = (40.84, 40.99, -89.60, -89.38)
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
(root / 'js/chillicothe/elevationData.js').write_text(
    '// Generated from public AWS Terrain Tiles; see refs/README.md.\n'
    'export const CHILLICOTHE_ELEVATION_GRID = ' + json.dumps(grid, separators=(',', ':')) + ';\n')
