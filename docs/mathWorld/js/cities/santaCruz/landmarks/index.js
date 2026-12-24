/** Every authored model of Santa Cruz, in city coordinates (so no per-model origin is needed). */
import { landmark as model } from '../landmark.js';
import { buildGiantDipper } from './giantDipper.js';
import { buildBoardwalk, REPLACES as BOARDWALK } from './boardwalk.js';
import { buildRides, REPLACES as RIDES } from './rides.js';
import { buildWharf, REPLACES as WHARF } from './wharf.js';
import { buildLighthouse, buildNaturalBridges, buildWestCliff, LIGHTHOUSE } from './coast.js';
import { buildLighthouseLife } from './lighthouseLife.js';
import { buildDowntown, REPLACES as DOWNTOWN } from './downtown.js';
import { buildMission, REPLACES as MISSION } from './mission.js';
import { buildRiver } from './river.js';
import { buildHarbor } from './harbor.js';
import { buildBeach, REPLACES as BEACH } from './beach.js';
import { buildEncounters } from './encounters.js';
import { buildCampus, REPLACES as CAMPUS } from './campus.js';
import { buildEastCliff } from './eastCliff.js';
import { buildCapitola, REPLACES as CAPITOLA } from './capitola.js';
import { buildCapitolaWharf, IDS as CAPITOLA_WHARF } from './capitolaWharf.js';
import { buildTrestle } from './trestle.js';
import { buildShadowbrook } from './shadowbrook.js';
import { buildCrepePlace, REPLACES as CREPE_PLACE } from './crepePlace.js';
import { buildCatalyst, REPLACES as CATALYST } from './catalyst.js';
import { buildMoesAlley, REPLACES as MOES } from './moesAlley.js';
import { buildWoodhouse, REPLACES as WOODHOUSE } from './woodhouse.js';
import { buildMcHenry, REPLACES as MCHENRY } from './mchenry.js';

export const landmarks = [
    model('Giant Dipper', ['m1142', 'm1140', 'm1141'], buildGiantDipper),
    model('Beach Boardwalk', BOARDWALK, buildBoardwalk),
    model('Boardwalk rides', RIDES, buildRides),
    model('Municipal Wharf', WHARF, buildWharf),
    model('Mark Abbott Memorial Lighthouse', LIGHTHOUSE, buildLighthouse),
    model('West Cliff Drive', [], buildWestCliff),
    model('Lighthouse Point', [], buildLighthouseLife),
    model('Natural Bridges', [], buildNaturalBridges),
    model('Downtown', DOWNTOWN, buildDowntown),
    model('Mission Hill', MISSION, buildMission),
    model('San Lorenzo River railroad bridge', [], buildRiver),
    model('Small Craft Harbor', [], buildHarbor),
    model('Main Beach', BEACH, buildBeach),
    model('Foot of campus', CAMPUS, buildCampus),
    model('East Cliff Drive', [], buildEastCliff),
    model('Capitola Village', CAPITOLA, buildCapitola),
    model('Capitola Wharf', CAPITOLA_WHARF, buildCapitolaWharf),
    model('Capitola trestle', [], buildTrestle),
    model('Shadowbrook and the Rispin Mansion', [], buildShadowbrook),
    model('The Crepe Place', CREPE_PLACE, buildCrepePlace),
    model('The Catalyst', CATALYST, buildCatalyst),
    model('Moe\'s Alley', MOES, buildMoesAlley, 2048),
    model('Woodhouse', WOODHOUSE, buildWoodhouse),
    model('McHenry Library', MCHENRY, buildMcHenry, 2048),
    model('Mathematics encounters', [], buildEncounters)
];
