/** CityWorld configuration for UC Santa Barbara and Isla Vista. See SOURCES.md. */
import { islaVista as regions } from '../districts.js';
import { sky, water, paint, structures } from '../santaBarbara/climate.js';
import trees from '../santaBarbara/trees.js';
import { channelIslands } from '../santaBarbara/channelIslands.js';
import { forgetMaterials } from '../santaBarbara/kit.js';
import { styles, building } from './looks.js';
import { storke, campbell, davidson, kohn, tunnel, henleyGate, southHall } from './landmarks/campus.js';
import { delPlaya, labyrinth } from './landmarks/bluff.js';
import { places } from './places.js';
import { decodeLine } from '../../city/data.js';

/** Brick stand-ins in the map for the Henley Gate wall, which is modeled. */
const GATE_WALLS = new Set([667086094, 667086098]);

/** The ground dips where Ocean Road crosses the Pardall Tunnel, so the road is split there: cars would drive through the tunnel. */
function cutAtTunnel(road) {
    if (road.i !== 38094179 && road.i !== 73965251) return [road];
    const q = decodeLine(road.p), Z0 = 91, Z1 = 107, north = [], south = [];
    for (let i = 0; i < q.length; i += 2) (q[i + 1] < Z0 ? north : q[i + 1] > Z1 ? south : []).push(q[i], q[i + 1]);
    const cross = z => { for (let i = 0; i + 3 < q.length; i += 2) { const t = (z - q[i + 1]) / (q[i + 3] - q[i + 1]); if (t >= 0 && t <= 1) return [q[i] + t * (q[i + 2] - q[i]), z]; } return []; };
    const encode = a => a.map((v, i) => Math.round(v * 10) - (i < 2 ? 0 : Math.round(a[i - 2] * 10))), southward = q[1] < q.at(-1);
    north[southward ? 'push' : 'unshift'](...cross(Z0)); south[southward ? 'unshift' : 'push'](...cross(Z1));
    return [north, south].map((a, k) => ({ ...road, i: road.i + k * .5, p: encode(a) }));
}

import { islaVista as homes } from '../addresses.js';
import { addressModels, clearPaths } from '../santaCruz/landmarks/addresses.js';

export default {
    plant: trees => clearPaths(trees,homes),
    regions,
    id: 'islaVista', sky, water, structures, styles, building, trees,
    paint: { ...paint, cyclewayColor: '#6d6c6a', colors: { ...paint.colors, concrete: '#c6bca9' }, areasById: { r2896110: { pattern: 'pavers', alpha: 1 }, w1487881058: { pattern: 'concrete', alpha: 1 } } },
    streets: { lamp: { kind: 'globe', height: 4, color: '#4a4f4b' }, lampSpacing: 42, parked: .42, traffic: 22, people: 70 },
    decals: () => labyrinth(17, 755.5, 12.5),
    prepare(world, doc) { doc.lines = doc.lines.filter(l => !GATE_WALLS.has(l.i)); doc.roads = doc.roads.flatMap(cutAtTunnel); },
    landmarks: [...addressModels(homes,regions), storke, campbell, davidson, kohn, tunnel, henleyGate, southHall, { ...delPlaya, region: 'islaVista' }],
    places,
    ready(world) { channelIslands(world); },
    dispose() { forgetMaterials(); },
};
