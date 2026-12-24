/**
 * McHenry Library, University of California, Santa Cruz: where everything stands. The outline, the courtyard, the roof
 * levels and the ground come from the map and the lidar survey; the layout of the rooms is our own (see SOURCES.md).
 * u runs along the north front from its west corner, v goes in from there, y is height above the main (second) floor.
 */
import { Site, clearTrees } from '../bandstand.js';
import { decodeLine } from '../../../city/data.js';

export const site = new Site(-2546.08, -2452.28, -.34193, 212.12);
/** Floors: main (2nd), 3rd, 4th, and the roof. */
export const L3 = 5.25, L4 = 10.5, ROOF = 16.4;
/** From the campus survey frame (meters east and south of the library's datum) to city coordinates. */
export const campus = (x, z) => [x * 1.00438 - 2499.18, z * .99979 - 2368.08];

export const REPLACES = ['r9341736', 'r12617654', 'w933089849', 'w935700414', 'w936519437', 'w936519446', 'w936519447', 'w936519448', 'w936919239', ...Array.from({ length: 6 }, (_, i) => 'w' + (923606466 + i)), ...Array.from({ length: 10 }, (_, i) => 'w' + (926319144 + i))];
/** Wooden bridges on the way from Lot 101, rebuilt in path.js. */
const BRIDGES = ['w205518846', 'w670160385'];

/** The fourth floor's outline, and the part of the building below it that is closed to visitors. */
export const TOP = [[0, 0], [40.1, 0], [40.1, -6.5], [47.3, -6.5], [47.3, 0], [97.2, 0], [97.2, 36.5], [103.8, 36.5], [103.8, 44.6], [96.7, 44.6], [96.7, 82], [52.2, 82], [52.2, 82.3], [45.9, 82.3], [45.9, 88.5], [40.7, 88.5], [40.7, 41.8], [0, 41.8]];
export const COURT = [[13.7, 21.5], [35, 21.5], [35, 35.2], [13.7, 35.2]];
export const EAST = [[40.7, 0], [40.7, -6.5], [47.3, -6.5], [47.3, 0], [97.2, 0], [97.2, 36.5], [103.8, 36.5], [103.8, 44.6], [96.7, 44.6], [96.7, 82], [52.2, 82], [52.2, 82.3], [45.9, 82.3], [45.9, 88.5], [40.7, 88.5]];

/** Rooms one can walk into: [u0, v0, u1, v1]. */
export const MAIN = [.3, .35, 40.3, 19.2], DEAD = [.3, .35, 13, 11.5], LIFTS = [24.6, .35, 31.2, 8.7], STAIR = [31.3, .5, 36.2, 8.6], SHAFT = [27, .5, 29.6, 3.1];
export const HALL = [.4, 6.2, 31.2, 8.8], WING = [4.9, 8.8, 7.3, 41.3], R4111 = [.4, 9, 4.7, 14], R4130 = [7.6, 9, 19.2, 21.1], R4161 = [14, .4, 21.6, 6], R4167 = [7.4, 30.75, 13.2, 34.95];
// East-facing bay at the south end of the atrium. Local +v points back into the hall.
const [officeX, officeZ] = site.at(13.5, 26.25);
export const monitor = { u: 7.05, h: 1.08, v: .586 };
export const officeSite = new Site(officeX, officeZ, site.rot - Math.PI / 2, site.y);

export const ring = pts => new Float32Array(pts.flatMap(([u, v]) => site.at(u, v)));
export const rect = ([u0, v0, u1, v1]) => ring([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);

const LEVEL = [[-.3, -.4, 41, 42.2], [13, -5, 31, 0]], CLEAR = [[-3, -4.5, 100, 92], [3, -15.5, 41, 0], [96, 34, 107, 47], [-14, 43, 41, 66]];
export function prepare(world) { site.level(world, LEVEL, site.y - .03); for (const id of BRIDGES) world.replaced.add(id); }
export const clear = (x, z) => site.within(x, z, [[-1, -7, 105, 90]]);

/** Tall broadleaf crowns in the measured canopy around the library are redwoods in fact. */
export function plant(T, world) {
    const kept = clearTrees(offPath(T), site, CLEAR), red = world?.meta?.species?.findIndex(s => /redwood/i.test(s.id || s.name || s)) ?? -1, [ax, az] = campus(-120, -150), [bx, bz] = campus(210, 60);
    if (red >= 0) for (let i = 0; i < kept.n; i++) if (kept.x[i] > ax && kept.x[i] < bx && kept.z[i] > az && kept.z[i] < bz && kept.h[i] > 17 && kept.sp[i] !== red && kept.seed[i] % 5) { kept.sp[i] = red; kept.r[i] *= .62; }
    return kept;
}
/** Trees whose trunks would stand on the walk or in the bridges are left out. */
function offPath(T) { const keep = []; for (let i = 0; i < T.n; i++) if (T.x[i] < pathBounds.left || T.x[i] > pathBounds.right || T.z[i] < pathBounds.top || T.z[i] > pathBounds.bottom || !ROUTE.some(([bx, bz], k) => { if (!k) return false; const [ax, az] = ROUTE[k - 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((T.x[i] - ax) * dx + (T.z[i] - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(T.x[i] - ax - dx * t, T.z[i] - az - dz * t) < 2.3; })) keep.push(i); const out = { n: keep.length }; for (const k of ['x', 'z', 'h', 'r', 'sp', 'seed']) { out[k] = new T[k].constructor(keep.length); keep.forEach((i, j) => { out[k][j] = T[k][i]; }); } return out; }
/** The walk from Lot 101 to the front doors, along the mapped footpaths: [x, z] in city coordinates. */
export const ROUTE = [[150.2, -1.8], [149.6, -10.3], [153.4, -12.5], [159.8, -20.9], [162.5, -24], [165.6, -28.8], [164.2, -28.1], [163.1, -29], [163, -31.7], [160.3, -35.2], [152.7, -35.7], [150.4, -27.4], [147.4, -22.7], [140.2, -24.6], [137, -29.3], [135.8, -35.5], [135.7, -52.4], [113.3, -63.6], [89.8, -77.5], [80.6, -82.4], [52.5, -91.4], [45.2, -97.1], [34.8, -96.4], [16.8, -103.8], [13.9, -101.3], [11.4, -99], [7.8, -94.1], [1.7, -90.1], [-1.9, -86.6], [-14.8, -82.9], [-25.1, -85.5], [-27.3, -79]].map(p => campus(...p));
const pathBounds = {
    left: Math.min(...ROUTE.map(p => p[0])) - 2.3, right: Math.max(...ROUTE.map(p => p[0])) + 2.3,
    top: Math.min(...ROUTE.map(p => p[1])) - 2.3, bottom: Math.max(...ROUTE.map(p => p[1])) + 2.3
};
/** Parking lots and paved squares near the library, as rings of coordinates. */
export function pavedNear(doc) { const [cx, cz] = campus(45, -45); return doc.areas.filter(a => /^(parking|pedestrian|plaza|square|pitch|water|footway)$/.test(a.k)).map(a => decodeLine(a.p)).filter(p => { for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i] - cx, p[i + 1] - cz) < 230) return true; return false; }); }
/** Every mapped line near the library as points, for keeping ferns and furniture off the paths. */
export function pathsNear(doc) { const [cx, cz] = campus(45, -45), out = []; for (const r of doc.roads) { if (r.u) continue; const q = decodeLine(r.p); for (let i = 0; i + 3 < q.length; i += 2) if (Math.hypot(q[i] - cx, q[i + 1] - cz) < 260) out.push([q[i], q[i + 1], q[i + 2], q[i + 3], (r.w || 2) / 2]); } return out; }
