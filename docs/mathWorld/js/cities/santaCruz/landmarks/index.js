/** Every authored model of Santa Cruz, in city coordinates (so no per-model origin is needed). */
import { homes } from './addresses.js';
import { buildCircle } from './errett.js';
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

const local = (region, ...args) => ({ ...model(...args), region });

export const landmarks = [
    ...homes,
    local('westCliff', 'Errett Circle · Alternative 2', [], buildCircle),
    local('boardwalk', 'Giant Dipper', ['m1142', 'm1140', 'm1141'], buildGiantDipper),
    local('boardwalk', 'Beach Boardwalk', BOARDWALK, buildBoardwalk),
    local('boardwalk', 'Boardwalk rides', RIDES, buildRides),
    local('boardwalk', 'Municipal Wharf', WHARF, buildWharf),
    local('westCliff', 'Mark Abbott Memorial Lighthouse', LIGHTHOUSE, buildLighthouse),
    local('westCliff', 'West Cliff Drive', [], buildWestCliff),
    local('westCliff', 'Lighthouse Point', [], buildLighthouseLife),
    local('westCliff', 'Natural Bridges', [], buildNaturalBridges),
    local('downtown', 'Downtown', DOWNTOWN, buildDowntown),
    local('downtown', 'Mission Hill', MISSION, buildMission),
    local('boardwalk', 'San Lorenzo River railroad bridge', [], buildRiver),
    local('midtownHarbor', 'Small Craft Harbor', [], buildHarbor),
    local('boardwalk', 'Main Beach', BEACH, buildBeach),
    local('campus', 'Foot of campus', CAMPUS, buildCampus),
    local('liveOak', 'East Cliff Drive', [], buildEastCliff),
    local('capitola', 'Capitola Village', CAPITOLA, buildCapitola),
    local('capitola', 'Capitola Wharf', CAPITOLA_WHARF, buildCapitolaWharf),
    local('capitola', 'Capitola trestle', [], buildTrestle),
    local('capitola', 'Shadowbrook and the Rispin Mansion', [], buildShadowbrook),
    local('midtownHarbor', 'The Crepe Place', CREPE_PLACE, buildCrepePlace),
    local('downtown', 'The Catalyst', CATALYST, buildCatalyst),
    local('liveOak', 'Moe\'s Alley', MOES, buildMoesAlley, 2048),
    local('downtown', 'Woodhouse', WOODHOUSE, buildWoodhouse),
    local('campus', 'McHenry Library', MCHENRY, buildMcHenry, 2048),
    model('Mathematics encounters', [], buildEncounters)
];
