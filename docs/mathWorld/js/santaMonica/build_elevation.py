#!/usr/bin/env python3
"""Create an offline Santa Monica grid from MathWorld's Terrarium sampler."""
import base64, importlib.util, json, struct
from pathlib import Path
root = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('elevation_builder', root / 'js/geography/build_elevation.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)
south, north, west, east = 33.96, 34.06, -118.56, -118.43
size = 257
tiles = dict(builder.download(key) for key in sorted(builder.tile_keys((south, north, west, east))))
samples = [round(builder.sample(tiles, north + (south - north) * row / (size-1), west + (east-west) * col / (size-1)) * 2) for row in range(size) for col in range(size)]
grid = dict(north=north, south=south, west=west, east=east, rows=size, cols=size, units=.5, data=base64.b64encode(struct.pack('<' + 'h'*len(samples), *samples)).decode())
(root / 'js/santaMonica/elevationData.js').write_text('// Generated from AWS Terrain Tiles; see refs/README.md.\nexport const SANTA_MONICA_ELEVATION_GRID = ' + json.dumps(grid, separators=(',', ':')) + ';\n')
