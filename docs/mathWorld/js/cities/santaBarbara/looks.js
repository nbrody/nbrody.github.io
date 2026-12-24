/**
 * What ordinary buildings look like in Santa Barbara, from evidence in the map data: the roof color measured in the
 * aerial photo (red clay tile is unmistakable), the building tag, its size and height, and its neighborhood.
 */
import * as THREE from 'three';

/** Facade styles added to the engine's STYLES. Fields are documented there. */
export const styles = {
    casa:       { win: [.3, .44, .34, 0],   mull: [2, 2, .06, 0], wall: [0, 1, .97, .2], bay: 3.3, floor: 3.2, trim: '#4a3427' },
    casaArch:   { win: [.36, .56, .24, .95], mull: [2, 3, .06, 0], wall: [0, 1, .97, .2], bay: 3.5, floor: 3.5, trim: '#46311f' },
    casaGreen:  { win: [.28, .5, .3, 0],    mull: [2, 2, .06, 1], wall: [0, 1, .97, .2], bay: 3.3, floor: 3.3, trim: '#4d6f62' },
    casaBlue:   { win: [.28, .5, .3, 0],    mull: [2, 2, .06, 1], wall: [0, 1, .97, .2], bay: 3.4, floor: 3.3, trim: '#4c6c82' },
    tienda:     { win: [.28, .46, .32, 0],  mull: [2, 2, .06, 0], wall: [0, 1, .97, .25], bay: 4.4, floor: 3.6, trim: '#40301f', shop: true, shopWin: [.72, .7, .06, .9], awning: 0 },
    tiendaToldo:{ win: [.3, .5, .3, .9],    mull: [2, 2, .06, 0], wall: [0, 1, .97, .25], bay: 3.9, floor: 3.6, trim: '#3c3028', shop: true },
    oficina:    { win: [.42, .52, .28, 0],  mull: [3, 1, .06, 0], wall: [0, 1, .96, .3], bay: 3.4, floor: 3.6, trim: '#5a4231' },
    craftsman:  { win: [.44, .46, .32, 0],  mull: [2, 1, .12, 0], wall: [2, .14, .86, .2], bay: 3.1, floor: 3, trim: '#f0eadb' },
    brownShingle: { win: [.42, .46, .32, 0], mull: [2, 2, .1, 0], wall: [6, .19, .95, .2], bay: 3.1, floor: 3, trim: '#e7dfcc' },
    ranch:      { win: [.5, .4, .38, 0],    mull: [2, 1, .07, 0], wall: [0, 1, .95, .25], bay: 3.7, floor: 2.8, trim: '#e9e4d8' },
    ranchWood:  { win: [.5, .4, .38, 0],    mull: [2, 1, .07, 0], wall: [7, .3, .92, .25], bay: 3.7, floor: 2.8, trim: '#efeadd' },
    funkMetal:  { win: [.5, .22, .62, 0],   mull: [4, 2, .05, 0], wall: [7, .18, .55, .25], bay: 5.2, floor: 5, trim: '#4c4f4d' },
    funkStucco: { win: [.6, .52, .24, 0],   mull: [4, 3, .05, 0], wall: [0, 1, .95, .3], bay: 5, floor: 4.4, trim: '#35393a', shop: true },
    bowString:  { win: [.62, .4, .4, 0],    mull: [5, 3, .05, 0], wall: [1, 1, .93, .3], bay: 5.4, floor: 5, trim: '#33413d' },
    sandstone:  { win: [0, 0, 0, 0],        mull: [1, 1, .05, 0], wall: [3, 1, .95, 0], bay: 4, floor: 3, trim: '#d9c3a0' },
    trailer:    { win: [.4, .36, .42, 0],   mull: [2, 1, .06, 0], wall: [2, .12, .6, .3], bay: 3, floor: 2.7, trim: '#f3f2ec' },
};

const WHITE = ['#ebe4d6', '#e8dfcc', '#eeeae0', '#e4d8c2', '#e6dcc8', '#eae2d3', '#e0d2b9'], WARM = ['#e8d3b0', '#e3c9a4', '#eccfb8', '#dfc096', '#e9d9bd', '#e6c3a8'];
const BUNGALOW = ['#dfe0d6', '#c9d0c3', '#b7c1b6', '#d8cdb4', '#e9e2cf', '#aab7bb', '#c8b795', '#f0ece1', '#9fae9c', '#d9c3a2', '#8fa1a6', '#cdbfa8', '#e7d8a8'];
const PAINTED = ['#e8dcc0', '#c7d1c4', '#d9c9a8', '#b5c3c9', '#e9d5c5', '#f2eee4', '#cbb98f', '#a9b89f', '#d7b9a5', '#93a5ad'];
const FUNK = ['#b9bcb8', '#9aa29f', '#d8d3c6', '#c9c2b2', '#7f8b8d', '#e6e1d4', '#a5533f', '#5e7b86', '#d8b35c', '#ccd3cf'];
const c1 = new THREE.Color(), c2 = new THREE.Color(), pick = (a, r) => a[r() * a.length | 0];

/** Hue test on the measured roof: clay tile is clearly redder than it is green, and green than blue. */
export function isTile(rc) {
    if (!rc) return false; const n = parseInt(rc, 16), R = n >> 16, G = n >> 8 & 255, B = n & 255;
    return R > 96 && R > G * 1.16 && G > B * 1.02 && R - B > 34;
}
/** Clean clay color that keeps some of each roof's measured difference. */
export function clay(rc, r) { c1.set(pick(['#b4623f', '#a9583a', '#bb6d48', '#9f5238', '#c07a55'], r)); if (isTile(rc)) c1.lerp(c2.set('#' + rc), .35); return '#' + c1.getHexString(); }
export const cream = r => pick(r() < .8 ? WHITE : WARM, r);

/** u: meters up State Street from Cabrillo Boulevard; v: meters to the northeast of State Street. */
export function streetFrame(x, z) { const dx = x - 860, dz = z - 980; return [-dx * .7506 - dz * .6608, dx * .6608 - dz * .7506]; }

export function neighborhood(x, z, y) {
    const [u, v] = streetFrame(x, z), a = Math.abs(v);
    if (u > -60 && u < 400 && v > -30 && v < 820) return 'funk';
    if (u > -200 && u < 420 && v <= -30 && v > -760) return 'westBeach';
    if (a < 360 && u >= 400 && u < 2260) return 'downtown';
    if (z > 1150 && x < 330) return 'mesa';
    if (y > 62 && x > -1100 && x < 1900 && z < -350) return 'riviera';
    if (x > 2500) return 'montecito';
    if (u >= 2260 && v > -40 && v < 900) return 'upperEast';
    if (x < -2300) return 'sanRoque';
    return v < 0 ? 'westside' : 'eastside';
}

/** Spanish Colonial Revival dress for any size of building. */
export function spanish(b, r, shop = false) {
    const h = b.t - b.y, color = cream(r), roofColor = clay(b.rc, r), pitched = b.R && (b.a < 700 || isTile(b.rc)), big = b.a > 700 || h > 10.5;
    const style = shop ? (r() < .62 ? 'tienda' : 'tiendaToldo') : big ? pick(['oficina', 'casa', 'casaArch', 'casaGreen'], r) : pick(['casa', 'casa', 'casaArch', 'casaGreen', 'casaBlue'], r);
    return { style, shop, color, roof: pitched ? (r() < .6 ? 'gable' : 'hip') : 'flat', roofCover: pitched ? 'tile' : 'membrane', roofColor: pitched ? roofColor : b.a > 260 && isTile(b.rc) ? roofColor : undefined, slope: .36, overhang: .5, chimney: pitched && b.a > 110 && r() < .4, chimneyColor: color, parapet: .55, coping: pitched ? null : roofColor };
}

function cottage(b, r, wood) {
    const old = r() < wood, victorian = old && r() < .16;
    if (victorian) return { style: 'victorian', color: pick(PAINTED, r), roof: 'gable', roofCover: 'shingle', slope: .82, overhang: .4 };
    if (old) return { style: r() < .22 ? 'brownShingle' : 'craftsman', color: r() < .16 ? pick(['#7d6650', '#8a7460', '#6f6a58'], r) : pick(BUNGALOW, r), roof: 'gable', roofCover: 'shingle', slope: .42, overhang: .75, chimney: r() < .35 };
    return { style: r() < .7 ? 'ranch' : 'ranchWood', color: r() < .5 ? cream(r) : pick(BUNGALOW, r), roof: r() < .6 ? 'gable' : 'hip', roofCover: 'shingle', slope: .34, overhang: .6 };
}

export function building(b, r, world) {
    const district = world?.config?.neighborhood;
    const k = b.k, h = b.t - b.y, x = b.p[0], z = b.p[1], where = district ?? neighborhood(x, z, b.y), tile = isTile(b.rc), T = b.T || {};
    if (k === 'static_caravan') return { style: 'trailer', color: pick(['#f2f0e8', '#e5e3d6', '#d9e0df', '#efe5cf'], r), roof: 'gable', roofCover: 'metal', slope: .16, overhang: .2 };
    if (/^(garage|garages|shed|hut|carport)$/.test(k) || b.a < 42) return { style: 'blank', color: tile ? cream(r) : pick(BUNGALOW, r), roof: b.R ? 'gable' : 'flat', roofCover: tile ? 'tile' : 'shingle', roofColor: tile ? clay(b.rc, r) : undefined, slope: .34, overhang: .3 };
    if (!district && b.y === 5.3 && x > 1000 && z > 1090) return { style: r() < .5 ? 'ranchWood' : 'brownShingle', color: pick(['#8d9290', '#a39a88', '#7f8c90', '#b3aa97'], r), roof: b.R ? 'gable' : 'hip', roofCover: 'shingle', roofColor: '#7a756c', slope: .42, overhang: .5, shop: b.a > 150 }; // Stearns Wharf: weathered boards
    const shops = T.shop || /retail|commercial|supermarket|restaurant|kiosk/.test(k) || /restaurant|cafe|bar|fast_food|pub|bank/.test(T.amenity || '');
    const [u, v] = streetFrame(x, z), main = Math.abs(v) < 62 && u > 320 && u < 2260;
    if (where === 'funk' && !tile) {
        if (b.a > 180) return r() < .5 ? { style: 'funkMetal', color: pick(FUNK, r), roof: b.R ? 'gable' : 'flat', roofCover: 'metal', slope: .22, overhang: .2, parapet: .3 } : { style: r() < .3 ? 'bowString' : 'funkStucco', color: r() < .3 ? '#9a5f48' : pick(FUNK, r), roof: 'flat', roofCover: 'membrane', parapet: .6 };
        return cottage(b, r, .6);
    }
    if (where === 'downtown') {
        if (main || shops || b.a > 260 || tile) return spanish(b, r, main || !!shops || (b.a > 300 && r() < .3));
        return r() < .34 ? cottage(b, r, .9) : spanish(b, r);
    }
    if (where === 'westBeach' || tile || /hotel|church|chapel|monastery|school|college|dormitory|library|public|museum|hospital|fire_station/.test(k) || T.tourism === 'hotel' || T.tourism === 'motel') return spanish(b, r, !!shops);
    if (shops) return spanish(b, r, true);
    if (/industrial|warehouse|service/.test(k)) return { style: 'funkMetal', color: pick(FUNK, r), roof: 'flat', roofCover: 'metal' };
    if (b.a > 560) return { ...spanish(b, r), style: h > 7 ? 'oficina' : 'casa' };
    const wood = { upperEast: .72, westside: .7, eastside: .55, riviera: .22, mesa: .16, sanRoque: .18, montecito: .2 }[where] ?? .4;
    if (where === 'riviera' && r() < .55 || where === 'montecito' && r() < .5 || where === 'upperEast' && r() < .3) return { ...spanish(b, r), roofColor: undefined, roofCover: b.R ? 'shingle' : 'membrane', coping: null };
    return cottage(b, r, wood);
}
