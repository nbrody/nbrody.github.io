/** Every authored model of Santa Cruz, in city coordinates (so no per-model origin is needed). */
import { materials, Signs } from '../kit.js';
import { buildGiantDipper } from './giantDipper.js';
import { buildBoardwalk, REPLACES as BOARDWALK } from './boardwalk.js';
import { buildRides, REPLACES as RIDES } from './rides.js';
import { buildWharf, REPLACES as WHARF } from './wharf.js';
import { buildLighthouse, buildNaturalBridges, buildWestCliff, LIGHTHOUSE } from './coast.js';
import { buildDowntown, REPLACES as DOWNTOWN } from './downtown.js';
import { buildMission, REPLACES as MISSION } from './mission.js';
import { buildRiver } from './river.js';
import { buildHarbor } from './harbor.js';
import { buildBeach, REPLACES as BEACH } from './beach.js';
import { buildEncounters } from './encounters.js';
import { buildCampus, REPLACES as CAMPUS } from './campus.js';

/**
 * Wrap a builder: models work in world meters with y above sea level. A mesh with `userData.near = [x, z, radius]`
 * is drawn only while the walker is inside that circle (parked cars, boats and other small things).
 */
function model(name, replaces, build, size = 1024) {
    return { name, y: 0, noShadow: true, replaces, build(kit) {
        const { group, world } = kit, M = world.scMaterials ||= materials(), signs = new Signs(size); group.position.set(0, 0, 0); group.rotation.y = 0;
        const out = build(kit, M, signs), near = []; signs.meshes(group); group.traverse(m => { if (m.userData.near) near.push(m); }); if (!out?.update && !near.length) return;
        return { update(dt, time, eye) { for (const m of near) { const [x, z, r] = m.userData.near; m.visible = !eye || Math.hypot(eye.x - x, eye.z - z) < r; } out?.update?.(dt, time, eye); } };
    } };
}

export const landmarks = [
    model('Giant Dipper', ['m1142', 'm1140', 'm1141'], buildGiantDipper),
    model('Beach Boardwalk', BOARDWALK, buildBoardwalk),
    model('Boardwalk rides', RIDES, buildRides),
    model('Municipal Wharf', WHARF, buildWharf),
    model('Mark Abbott Memorial Lighthouse', LIGHTHOUSE, buildLighthouse),
    model('West Cliff Drive', [], buildWestCliff),
    model('Natural Bridges', [], buildNaturalBridges),
    model('Downtown', DOWNTOWN, buildDowntown),
    model('Mission Hill', MISSION, buildMission),
    model('San Lorenzo River railroad bridge', [], buildRiver),
    model('Small Craft Harbor', [], buildHarbor),
    model('Main Beach', BEACH, buildBeach),
    model('Foot of campus', CAMPUS, buildCampus),
    model('Mathematics encounters', [], buildEncounters)
];
