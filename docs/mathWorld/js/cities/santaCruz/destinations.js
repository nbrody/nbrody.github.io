import { stops } from './addresses.js';
/** Arrival points in Santa Cruz. `heading` is the compass bearing faced on arrival. */
export default {
    mchenryLibrary: { name: 'McHenry Library', description: 'The main library of UC Santa Cruz, with Dead Central inside and Mathematics on the fourth floor', lat: 36.996294, lon: -122.058992, heading: 225, type: 'campus' },
    lot101: { name: 'Lot 101', description: 'The parking lot east of the ravine, where the walk to McHenry Library begins', lat: 36.995447, lon: -122.057180, heading: 8, type: 'campus' },
    downtownSC: { name: 'Downtown Santa Cruz', description: 'The Town Clock at the top of Pacific Avenue', lat: 36.976956, lon: -122.027184, heading: 47, type: 'urban' },
    pacificAvenue: { name: 'Pacific Avenue', description: 'Shops, cafes and the Del Mar Theatre', lat: 36.971847, lon: -122.025567, heading: 350, type: 'urban' },
    boardwalk: { name: 'Santa Cruz Beach Boardwalk', description: 'Beachfront amusement park since 1907, with the Giant Dipper', lat: 36.965090, lon: -122.015077, heading: 170, type: 'landmark' },
    municipalWharf: { name: 'Santa Cruz Municipal Wharf', description: 'Half a mile out over the bay, with sea lions below', lat: 36.959575, lon: -122.019008, heading: 5, type: 'landmark' },
    steamerLane: { name: 'Steamer Lane & the Lighthouse', description: 'Surfers below the cliff, music and dogs on the grass at Lighthouse Point', lat: 36.951591, lon: -122.026184, heading: 235, type: 'landmark' },
    westCliff: { name: 'West Cliff Drive', description: 'The coastal path above Monterey Bay', lat: 36.953150, lon: -122.025522, heading: 180, type: 'nature' },
    naturalBridges: { name: 'Natural Bridges State Beach', description: 'The last standing arch, tide pools and the monarch grove', lat: 36.949428, lon: -122.056631, heading: 250, type: 'nature' },
    crepePlace: { name: 'Grateful Sunday at the Crepe Place', description: 'A band and a dancing crowd in the garden on Soquel Avenue', lat: 36.979241, lon: -122.010768, heading: 125, type: 'landmark' },
    catalyst: { name: 'The Catalyst', description: 'A loud rock show in the old bowling alley on Pacific Avenue', lat: 36.971336, lon: -122.025459, heading: 257, type: 'landmark' },
    moesAlley: { name: 'Moe\'s Alley', description: 'Blues on the small stage, tacos and picnic tables in the Yard', lat: 36.987537, lon: -121.982928, heading: 11, type: 'landmark' },
    woodhouse: { name: 'Woodhouse', description: 'Reggae on the patio of a brewery in a corrugated barn', lat: 36.982356, lon: -122.030294, heading: 215, type: 'landmark' },
    santaCruzHarbor: { name: 'Santa Cruz Harbor', description: 'Walton Lighthouse on the breakwater at the harbor mouth', lat: 36.961214, lon: -122.002723, heading: 130, type: 'nature' },
    twinLakes: { name: 'Twin Lakes Beach', description: 'Where Live Oak begins, between the harbor and Schwan Lagoon', lat: 36.961953, lon: -121.998433, heading: 250, type: 'nature' },
    corcoranLagoon: { name: 'Live Oak & Corcoran Lagoon', description: 'A lagoon behind the beach, with radio masts standing in the water', lat: 36.961205, lon: -121.983350, heading: 58, type: 'nature' },
    pleasurePoint: { name: 'Pleasure Point', description: 'East Cliff Drive above the surf breaks of Live Oak', lat: 36.956538, lon: -121.971053, heading: 60, type: 'nature' },
    capitola: { name: 'Capitola Village & Beach', description: 'The Venetian Court, the lagoon and the trestle at the mouth of Soquel Creek', lat: 36.971541, lon: -121.952612, heading: 312, type: 'landmark' },
    capitolaWharf: { name: 'Capitola Wharf', description: 'Out over the bay, looking back at the village', lat: 36.969793, lon: -121.953393, heading: 10, type: 'landmark' },
    ...stops
};
