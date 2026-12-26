import { arrivals, carmelValley } from '../addresses.js';

// Compass bearings look along the walk or toward the landmark.
function stop(name,lat,lon,heading,description,type='nature') {
    return {name,lat,lon,heading,description,type};
}
export const tables = {
    carmel: {
        carmel: stop('Carmel-by-the-Sea · Ocean Avenue',36.555378,-121.920664,247,'Start at Devendorf Park and walk west through the village to the beach.','city'),
        carmelBeach: stop('Carmel Beach',36.556428,-121.930908,194,'The white sand below Scenic Road'),
        carmelMission: stop('Carmel Mission',36.543106,-121.919844,225,'The basilica and bell towers at Mission San Carlos Borromeo','landmark'),
        refuge: stop('Refuge · Carmel Valley',36.52985928,-121.86703661,38,'The outdoor pools and cascades on Rancho San Carlos Road','landmark'),
        pointLobos: stop('Point Lobos · Cannery Point',36.520828,-121.940266,316,'The North Shore Trail above the coves')
    },
    carmelValley: {
        carmelValley: stop('Carmel Valley Village',36.479986,-121.7331,286,'Follow Carmel Valley Road through the village.','city'),
        garlandRanch: stop('Garland Ranch Regional Park',36.509155,-121.767783,12,'Lupine Loop near the visitor center'),
        ...arrivals(carmelValley,36.508907530052,-121.770893884478,110969.23611,89533.55101),
        lowerValley: stop('Lower Carmel Valley',36.533132,-121.845609,107,'The road east along the Carmel River')
    },
    santaLucia: {
        santaLucia: stop('Santa Lucia Preserve · Hacienda',36.456605,-121.806646,268,'A virtual visit to the private Preserve and its courtyard Hacienda','landmark'),
        ranchoSanCarlos: stop('Rancho San Carlos · Sporting Center',36.455039,-121.805115,326,'Paths and oak woodland in the Santa Lucia Preserve')
    },
    bixby: {
        garrapata: stop('Garrapata State Beach',36.42188,-121.914276,215,'A path down to the beach below Highway 1'),
        bixbyBridge: stop('Bixby Creek Bridge',36.372441,-121.90286,150,'The concrete arch over Bixby Creek from the north turnout','landmark')
    },
    pointSur: {
        pointSur: stop('Point Sur Lightstation',36.3062,-121.9015,306,'The lighthouse on the volcanic headland','landmark'),
        molera: stop('Andrew Molera State Park',36.286498,-121.843133,233,'The Big Sur River valley near the coast')
    },
    bigSur: {
        bigSur: stop('Pfeiffer Big Sur State Park',36.250718,-121.78205,196,'Redwood Grove beside the Big Sur River'),
        pfeifferBeach: stop('Pfeiffer Beach · Keyhole Arch',36.238004,-121.816731,300,'The opening in the rock just offshore')
    },
    mcWay: {
        esalen: stop('Esalen Institute',36.12283386,-121.63626726,202,'The cliffside hot springs overlooking the Pacific','landmark'),
        nepenthe: stop('Nepenthe',36.22209,-121.759219,193,'The hillside above the Pacific','landmark'),
        mcWayFalls: stop('McWay Falls',36.159661,-121.672718,172,'The waterfall and cove at Julia Pfeiffer Burns State Park')
    }
};
export const nodes = {
    carmel:'carmelArea', carmelValley:'carmelArea', santaLucia:'carmelArea',
    bixby:'bigSurCoast', pointSur:'bigSurCoast', bigSur:'bigSurCoast', mcWay:'bigSurCoast'
};
export const labels = {
    carmel:'Carmel-by-the-Sea', carmelValley:'Carmel Valley', santaLucia:'Santa Lucia Preserve',
    bixby:'Big Sur', pointSur:'Big Sur', bigSur:'Big Sur', mcWay:'Big Sur'
};
