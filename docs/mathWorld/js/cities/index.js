/**
 * The real-data cities. Each city folder holds
 *   destinations.js  plain data: the arrival points shown in the Atlas
 *   index.js         the CityWorld configuration (materials, landmarks, places), loaded on first visit
 * A destination may name `city` when it stands in a different data set than its folder.
 */
import santaMonica from './santaMonica/destinations.js';
import lagunaBeach from './lagunaBeach/destinations.js';
import eastBay from './eastBay/destinations.js';
import santaCruz from './santaCruz/destinations.js';
import santaBarbara from './santaBarbara/destinations.js';
import hopeRanch from './hopeRanch/destinations.js';
import goleta from './goleta/destinations.js';
import montecito from './montecito/destinations.js';
import islaVista from './islaVista/destinations.js';
import felton from './felton/destinations.js';
import montreal from './montreal/destinations.js';
import { CityLocation } from '../city/CityLocation.js';

const LABELS = { santaMonica: 'Santa Monica & Venice', lagunaBeach: 'Laguna Beach', eastBay: 'Oakland & Berkeley', santaCruz: 'Santa Cruz', santaBarbara: 'Santa Barbara', hopeRanch: 'Goleta Valley', goleta: 'Goleta', montecito: 'Montecito', islaVista: 'Santa Barbara', felton: 'Santa Cruz', montreal: 'Montréal' };
/** Atlas node whose children are the city's arrival points. */
export const CITY_NODES = { santaMonica: 'la', lagunaBeach: 'lagunaBeach', eastBay: 'eastBay', santaCruz: 'santaCruz', santaBarbara: 'santaBarbara', hopeRanch: 'santaBarbara', goleta: 'santaBarbara', montecito: 'santaBarbara', islaVista: 'santaBarbara', felton: 'santaCruz', montreal: 'montreal' };
const TABLES = { santaMonica, lagunaBeach, eastBay, santaCruz, santaBarbara, goleta, hopeRanch, montecito, islaVista, felton, montreal };
const LOADERS = {
    santaMonica: () => import('./santaMonica/index.js'),
    lagunaBeach: () => import('./lagunaBeach/index.js'),
    eastBay: () => import('./eastBay/index.js'),
    hopeRanch: () => import('./hopeRanch/index.js'),
    goleta: () => import('./goleta/index.js'), montecito: () => import('./montecito/index.js'),
    santaCruz: () => import('./santaCruz/index.js'), santaBarbara: () => import('./santaBarbara/index.js'),
    islaVista: () => import('./islaVista/index.js'), felton: () => import('./felton/index.js'), montreal: () => import('./montreal/index.js')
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

/** A dropped connection should not end a trip: try twice more, a little later each time. */
export async function retry(job, tries = 3, wait = 600) {
    for (let i = 1; ; i++) try { return await job(); } catch (error) { if (i >= tries) throw error; await new Promise(r => setTimeout(r, wait * i)); }
}

/** `lite` asks for the lighter graphics; otherwise touch devices get them by default. */
export async function createCity(region, scene, renderer, lite) {
    const id = cityOf(region), load = LOADERS[id];
    if (!load) throw new Error(`Unknown city: ${region}`);
    if (CITY_NODES[id] === 'santaBarbara') {
        const { CoastWorld } = await retry(() => import('./santaBarbara/CoastWorld.js'));
        return new CoastWorld(scene, { renderer, lowQuality: lite || undefined }, LOADERS);
    }
    const [{ default: config }, { CityWorld }] = await retry(() => Promise.all([load(), import('../city/CityWorld.js')]));
    return new CityWorld(scene, config, { renderer, lowQuality: lite || undefined });
}
