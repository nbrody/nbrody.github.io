/**
 * Neighborhoods of central Montréal in street-grid coordinates: u runs "east" along the numbered-street
 * direction (Sainte-Catherine, Sherbrooke), v runs "north" toward the mountain. Both in meters from Place d'Armes.
 */
export const EAST = [.566, -.824], NORTH = [-.824, -.566];
export const toGrid = (x, z) => [x * EAST[0] + z * EAST[1], x * NORTH[0] + z * NORTH[1]];

/** Which part of town a point is in; decides materials, roofs, stairs and tree lamps. */
export function zoneOf(x, z) {
    const [u, v] = toGrid(x, z);
    if (x > 1180 && z > -2300) return 'islands';
    if (v < 135 && v > -520 && u > -470 && u < 930) return 'old';
    if (v > 100 && v < 545 && u > -30 && u < 240) return 'chinatown';
    if (u < -2560 && v > 760) return v > 2650 ? 'cotedesneiges' : 'westmount';
    if (v > 2450 && u < -1500) return 'cotedesneiges';
    if (v < 420 && u < -1750) return u < -2750 ? 'sainthenri' : v < -760 ? 'pointe' : 'burgundy';
    if (v < 135 && u <= -470) return v < -820 ? 'pointe' : 'griffintown';
    if (v < 135) return 'port';
    if (v < 1290 && u < 170) return u < -1820 ? 'shaughnessy' : 'downtown';
    if (v < 1290) return 'village';
    if (u < -480 && v < 2650) return 'goldenmile';
    if (u < 170 && v < 2300) return 'milton';
    if (u < -480) return 'outremont';
    if (v > 3380 && u < 640) return 'mileend';
    if (v > 4300) return 'petitepatrie';
    return 'plateau';
}
/** The piers and the shore below Rue de la Commune: sheds and light pavilions, no stone houses. */
export function onQuay(x, z) { const [u, v] = toGrid(x, z); return v < -260 && v > -900 && u > 100 || v < -190 && v > -900 && u > 300 && u < 1200; }
/** Neighborhoods built up with two- and three-story row plexes. */
export const PLEX_ZONES = new Set(['village', 'plateau', 'milton', 'mileend', 'petitepatrie', 'sainthenri', 'burgundy', 'pointe', 'shaughnessy', 'outremont', 'griffintown']);
