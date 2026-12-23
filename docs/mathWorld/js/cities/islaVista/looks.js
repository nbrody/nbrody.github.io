/** What ordinary buildings look like at UC Santa Barbara, in Isla Vista and around Goleta Slough. */
import { styles as coast, isTile, clay } from '../santaBarbara/looks.js';

const { casa, casaArch, craftsman, ranch, ranchWood, trailer, sandstone } = coast;
export const styles = {
    casa, casaArch, craftsman, ranch, ranchWood, trailer, sandstone,
    ivStucco:    { win: [.5, .42, .36, 0],  mull: [2, 1, .06, 0], wall: [0, 1, .96, .25], bay: 3.5, floor: 2.7, trim: '#ded8ca' },
    ivWood:      { win: [.46, .42, .36, 0], mull: [2, 1, .06, 0], wall: [7, .3, .93, .25], bay: 3.4, floor: 2.7, trim: '#6a5644' },
    ivSliders:   { win: [.74, .78, .03, 0], mull: [2, 1, .06, 0], wall: [0, 1, .95, .35], bay: 3.8, floor: 2.7, trim: '#e8e5dc' },
    ivShop:      { win: [.42, .42, .36, 0], mull: [2, 1, .06, 0], wall: [0, 1, .95, .3], bay: 4.2, floor: 3.4, trim: '#4d4a44', shop: true },
    campusBlock: { win: [.62, .46, .32, 0], mull: [3, 1, .06, 0], wall: [3, .52, .94, .35], bay: 4.2, floor: 3.7, trim: '#5a5148' },
    campusFin:   { win: [.5, .84, .08, 0],  mull: [1, 2, .05, 0], wall: [4, 1, .93, .4], bay: 1.9, floor: 3.6, trim: '#4f4a44' },
    campusBands: { win: [.94, .42, .36, 0], mull: [2, 1, .05, 0], wall: [4, 1, .9, .45], bay: 3.2, floor: 3.8, trim: '#54585a' },
    dormTower:   { win: [.62, .5, .3, 0],   mull: [2, 1, .06, 0], wall: [4, 1, .93, .3], bay: 3.3, floor: 2.9, trim: '#e5ddcc' },
};

const pick = (a, r) => a[r() * a.length | 0];
const BLOCK = ['#d8c0a2', '#ceb596', '#dcc8ac', '#c9ad8d', '#e0cfb5'], PRECAST = ['#ddd3c1', '#e4dccd', '#d3c7b2', '#d9cbb3'];
const STUCCO = ['#e6dcc8', '#d9c7a8', '#e9e4d8', '#cfc0a4', '#c9cfc6', '#b9c4c6', '#dcc3a3', '#e5d3b2', '#c8b59a', '#d2d4cb', '#aebcae', '#e8ddb8'], WOOD = ['#8a6b4d', '#7a6450', '#9b8a72', '#6f7468', '#a08261', '#857a6a', '#5f6c70'];

/** Ocean Road and the eucalyptus belt divide campus from town at x = -400. */
export const onCampus = (x, z) => x > -412 && x < 1000 && z > -480 && z < 720;
const DORM = /San Nicolas|San Miguel|Santa Catalina/, GLASS = /Bioengineering|Interactive Learning|Marine Science|Elings|Henley|Materials Research|Student Resource/;

export function building(b, r) {
    const x = b.p[0], z = b.p[1], h = b.t - b.y, T = b.T || {}, name = T.name || '', tile = isTile(b.rc), k = b.k;
    if (k === 'static_caravan') return { style: 'trailer', color: pick(['#f2f0e8', '#e5e3d6', '#d9e0df'], r), roof: 'gable', roofCover: 'metal', slope: .16 };
    if (DORM.test(name)) return { style: 'dormTower', color: '#e2d8c4', roof: 'flat', roofCover: 'membrane', parapet: 1.1 };
    if (onCampus(x, z) || /university|dormitory|college/.test(k)) {
        if (b.a < 60) return { style: 'blank', color: pick(BLOCK, r), roof: 'flat', roofCover: 'membrane' };
        if (/Thunderdome/.test(name)) return { style: 'campusBlock', color: '#cdb699', roof: 'flat', roofCover: 'metal', roofColor: '#c9c7bf' };
        if (GLASS.test(name)) return { style: r() < .5 ? 'campusBands' : 'glass', color: pick(PRECAST, r), roof: 'flat', roofCover: 'membrane', parapet: 1 };
        if (k === 'parking' || /Parking/.test(name)) return { style: 'campusBands', color: '#cfc6b4', roof: 'flat', roofCover: 'membrane', door: false };
        const roof = tile ? { roof: b.R ? 'hip' : 'flat', roofCover: 'tile', roofColor: clay(b.rc, r), slope: .3, overhang: .9 } : { roof: 'flat', roofCover: 'membrane', parapet: .9 };
        if (/dormitory/.test(k)) return { style: 'ivStucco', color: pick(PRECAST, r), ...roof };
        if (h > 17) return { style: 'campusFin', color: '#ddd2be', ...roof };
        return { style: tile ? pick(['campusBlock', 'casaArch', 'campusBlock'], r) : pick(['campusBlock', 'campusBands', 'campusFin', 'campusBlock'], r), color: pick(r() < .6 ? BLOCK : PRECAST, r), ...roof };
    }
    if (/^(garage|garages|shed|hut|carport)$/.test(k) || b.a < 40) return { style: 'blank', color: pick(STUCCO, r), roof: b.R ? 'gable' : 'flat', roofCover: 'shingle', slope: .25 };
    if (T.shop || /retail|commercial|supermarket|kiosk/.test(k) || (Math.abs(z - 98) < 42 && x > -830 && x < -545)) return { style: 'ivShop', shop: true, color: pick(STUCCO, r), roof: tile && b.R ? 'gable' : 'flat', roofCover: tile ? 'tile' : 'membrane', roofColor: tile ? clay(b.rc, r) : undefined, parapet: .7 };
    if (b.a > 1800) return { style: /warehouse|industrial/.test(k) || x < -900 && z < -1000 ? 'office' : 'ivStucco', color: pick(STUCCO, r), roof: 'flat', roofCover: 'membrane' };
    // 1960s and 70s apartments: stucco or plywood siding, flat or barely pitched roofs.
    const flat = b.a > 330 || r() < .35, bluff = /Del Playa/.test(T['addr:street'] || '') && z > 470;
    if (bluff) return { style: r() < .72 ? 'ivSliders' : 'ivWood', color: r() < .7 ? pick(STUCCO, r) : pick(WOOD, r), roof: flat ? 'flat' : 'gable', roofCover: flat ? 'gravel' : 'shingle', slope: .2, overhang: .7, parapet: .35 };
    if (h < 5.4 && b.a < 330) return { style: r() < .55 ? 'ranch' : 'ranchWood', color: r() < .6 ? pick(STUCCO, r) : pick(WOOD, r), roof: 'gable', roofCover: tile ? 'tile' : 'shingle', slope: .3, overhang: .6 };
    return { style: r() < .66 ? 'ivStucco' : 'ivWood', color: r() < .72 ? pick(STUCCO, r) : pick(WOOD, r), roof: flat ? 'flat' : tile ? 'hip' : 'gable', roofCover: flat ? 'gravel' : tile ? 'tile' : 'shingle', roofColor: tile && !flat ? clay(b.rc, r) : undefined, slope: .24, overhang: .7, parapet: .45 };
}
