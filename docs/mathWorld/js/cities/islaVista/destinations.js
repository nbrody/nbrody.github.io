/** Arrival points at UC Santa Barbara and Isla Vista. `heading` is the compass bearing faced on arrival. */
import { arrivals, islaVista } from '../addresses.js';
export default {
    ...arrivals(islaVista,34.414,-119.8489,110929.8952,91934.2727),
    ucsb: { name: 'UC Santa Barbara', description: 'Storke Tower above its plaza and pond', lat: 34.411882, lon: -119.848400, heading: 0, type: 'campus' },
    lagoonUCSB: { name: 'Campus Lagoon', description: 'The labyrinth on the bluff, the lagoon and the campus skyline', lat: 34.407014, lon: -119.848682, heading: 2, type: 'nature' },
    islaVista: { name: 'Isla Vista', description: 'Shops, palms and bicycles on Pardall Road', lat: 34.413044, lon: -119.855383, heading: 276, type: 'city' },
    delPlaya: { name: 'Del Playa bluffs', description: 'Cliff-edge houses above the Pacific', lat: 34.409412, lon: -119.858820, heading: 110, type: 'nature' }
};
