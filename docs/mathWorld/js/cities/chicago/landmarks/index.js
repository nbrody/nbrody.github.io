/** The modeled landmarks of each section. Rails and the distant skyline are added to every section by the configuration. */
import towers from './towers.js';
import park, { northside } from './park.js';
import venues from './venues.js';
import river from './river.js';
import { uchicago, northwestern } from './campus.js';
import * as neighborhoods from './neighborhoods.js';

export default {
    chicago: [...venues.chicago, ...park, ...towers, river],
    lincolnPark: [...venues.lincolnPark, ...northside, ...neighborhoods.northside],
    uptown: neighborhoods.uptown,
    rogersPark: neighborhoods.farNorth,
    nearSouth: neighborhoods.bronzeville,
    hydePark: uchicago,
    evanston: northwestern
};
