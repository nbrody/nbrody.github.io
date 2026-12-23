/** Georeferenced, offline terrain heights derived from AWS Terrain Tiles. */
import { ELEVATION_GRIDS } from './elevationData.js';
import { LAGUNA_ELEVATION_GRID } from '../laguna/lagunaElevationData.js';
import { BARBUDA_ELEVATION_GRID } from '../barbuda/barbudaElevationData.js';
import { CHILLICOTHE_ELEVATION_GRID } from '../chillicothe/elevationData.js';
import { SANTA_MONICA_ELEVATION_GRID } from '../santaMonica/elevationData.js';
import { WINDSOR_ELEVATION_GRID } from '../windsor/elevationData.js';
import { MALIBU_ELEVATION_GRID } from '../malibu/malibuElevationData.js';
import { BOISE_ELEVATION_GRID } from '../boise/elevationData.js';
import { SINGAPORE_ELEVATION_GRID } from '../singapore/elevationData.js';
const decoded = new Map();
const EXTRA_GRIDS = { laguna: LAGUNA_ELEVATION_GRID, barbuda: BARBUDA_ELEVATION_GRID, chillicothe: CHILLICOTHE_ELEVATION_GRID,
    santaMonica: SANTA_MONICA_ELEVATION_GRID, russianRiver: WINDSOR_ELEVATION_GRID, malibu: MALIBU_ELEVATION_GRID,
    boise: BOISE_ELEVATION_GRID, singapore: SINGAPORE_ELEVATION_GRID };
const gridFor = region => EXTRA_GRIDS[region] || ELEVATION_GRIDS[region];

function samplesFor(region) {
    if (decoded.has(region)) return decoded.get(region);
    const grid = gridFor(region);
    if (!grid) throw new Error(`Unknown elevation region: ${region}`);
    const binary = atob(grid.data);
    if (binary.length !== grid.rows * grid.cols * 2) throw new Error(`Corrupt elevation grid: ${region}`);
    const samples = new Int16Array(grid.rows * grid.cols);
    for (let i = 0; i < samples.length; i++) {
        const value = binary.charCodeAt(2 * i) | binary.charCodeAt(2 * i + 1) << 8;
        samples[i] = value < 32768 ? value : value - 65536;
    }
    decoded.set(region, samples);
    return samples;
}

/** Bilinear interpolation. Row 0 is north, column 0 is west. Returns null outside coverage. */
export function interpolateElevation(grid, samples, lat, lon) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < grid.south || lat > grid.north || lon < grid.west || lon > grid.east) return null;
    const x = (lon - grid.west) / (grid.east - grid.west) * (grid.cols - 1);
    const y = (grid.north - lat) / (grid.north - grid.south) * (grid.rows - 1);
    const x0 = Math.min(grid.cols - 2, Math.floor(x)), y0 = Math.min(grid.rows - 2, Math.floor(y));
    const dx = x - x0, dy = y - y0;
    const a = samples[y0 * grid.cols + x0], b = samples[y0 * grid.cols + x0 + 1];
    const c = samples[(y0 + 1) * grid.cols + x0], d = samples[(y0 + 1) * grid.cols + x0 + 1];
    return ((a * (1 - dx) + b * dx) * (1 - dy) + (c * (1 - dx) + d * dx) * dy) * grid.units;
}

/** Meters above the water datum used by source tiles; null outside a region's offline grid. */
export function sampleElevation(region, lat, lon) {
    const grid = gridFor(region);
    if (!grid) throw new Error(`Unknown elevation region: ${region}`);
    return interpolateElevation(grid, samplesFor(region), lat, lon);
}

/** Non-data metadata for quality disclosure and level placement. */
export function elevationCoverage(region) {
    const grid = gridFor(region);
    if (!grid) throw new Error(`Unknown elevation region: ${region}`);
    const { data, ...metadata } = grid;
    return metadata;
}
