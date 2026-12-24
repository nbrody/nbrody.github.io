/** Arrival points in Santa Barbara. `heading` is the compass bearing faced on arrival. */
import { arrivals, santaBarbara } from '../addresses.js';
export default {
    ...arrivals(santaBarbara,34.4208,-119.6982,110930.0188,91926.8314),
    downtownSB: { name: 'Downtown Santa Barbara · State Street', description: 'Brick sidewalks, red tile and the Arlington Theatre', lat: 34.424794, lon: -119.706304, heading: 224, type: 'city' },
    courthouseSB: { name: 'County Courthouse', description: 'The great arch and the clock tower El Mirador', lat: 34.424064, lon: -119.702715, heading: 38, type: 'landmark' },
    missionSB: { name: 'Old Mission Santa Barbara', description: 'The twin bell towers above the lawn', lat: 34.43805, lon: -119.71262, heading: 309, type: 'landmark' },
    stearnsWharf: { name: 'Stearns Wharf', description: 'The dolphin fountain, tall palms and the entrance to the pier', lat: 34.41222, lon: -119.68915, heading: 128, type: 'landmark' },
    wharfEnd: { name: 'On the wharf', description: 'City, hills and mountains seen from the deck', lat: 34.410018, lon: -119.685929, heading: 330, type: 'landmark' },
    harborSB: { name: 'Santa Barbara Harbor', description: 'Masts, docks and the breakwater', lat: 34.406178, lon: -119.693457, heading: 130, type: 'landmark' }
};
