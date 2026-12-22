/**
 * The real-data cities. Each city folder holds
 *   destinations.js  plain data: the arrival points shown in the Atlas
 *   index.js         the CityWorld configuration (materials, landmarks, places), loaded on first visit
 * A destination may name `city` when it stands in a different data set than its folder.
 */
import santaCruz from './santaCruz/destinations.js';
import santaBarbara from './santaBarbara/destinations.js';
import islaVista from './islaVista/destinations.js';
import montreal from './montreal/destinations.js';
import { CityLocation } from '../city/CityLocation.js';

const LABELS = { santaCruz: 'Santa Cruz', santaBarbara: 'Santa Barbara', islaVista: 'Santa Barbara', montreal: 'Montréal' };
/** Atlas node whose children are the city's arrival points. */
export const CITY_NODES = { santaCruz: 'santaCruz', santaBarbara: 'santaBarbara', islaVista: 'santaBarbara', montreal: 'montreal' };
const TABLES = { santaCruz, santaBarbara, islaVista, montreal };
const LOADERS = {
    santaCruz: () => import('./santaCruz/index.js'), santaBarbara: () => import('./santaBarbara/index.js'),
    islaVista: () => import('./islaVista/index.js'), montreal: () => import('./montreal/index.js')
};

export const cityOf = region => region?.startsWith('city:') ? region.slice(5) : null;
export const cityLabel = region => LABELS[cityOf(region)] || null;

/** Atlas metadata for one city's arrival points. */
export function cityLocations(city) {
    return Object.fromEntries(Object.entries(TABLES[city]).map(([id, d]) => [id, {
        name: d.name, description: d.description, lat: d.lat, lon: d.lon, type: d.type || 'urban', hasContent: true, scaleLevel: 'city'
    }]));
}

/** Entries for DESTINATIONS. `heading` is a compass bearing in degrees. */
export function cityDestinations() {
    const out = {};
    for (const [city, table] of Object.entries(TABLES)) for (const [id, d] of Object.entries(table))
        out[id] = { region: 'city:' + city, Content: CityLocation, spawn: { x: 0, z: 0, yaw: -(d.heading || 0) * Math.PI / 180 } };
    return out;
}

/** Child ids for an Atlas node. */
export const cityChildren = node => Object.keys(TABLES).filter(c => CITY_NODES[c] === node).flatMap(c => Object.keys(TABLES[c]));

export async function createCity(region, scene, renderer) {
    const id = cityOf(region), load = LOADERS[id];
    if (!load) throw new Error(`Unknown city: ${region}`);
    const [{ default: config }, { CityWorld }] = await Promise.all([load(), import('../city/CityWorld.js')]);
    return new CityWorld(scene, config, { renderer });
}
