/** Real materials of well-known buildings that keep their mapped shape. Each entry covers a tower and all its mapped parts. */
import { HALF_MOON } from './styles.js';

const list = [
    // Old Montréal
    { at: [-34, 49, 14], look: { style: 'bronze', color: '#1d1e20', floor: 3.75 } },                                   // 500 Place d'Armes, 1968: black glass and steel
    { at: [27, -78, 24], min: 12, look: { style: 'beaux', color: '#b9b2a1', floor: 3.6, parapet: 1.2 } },               // Aldred Building, 1931: Indiana limestone setbacks
    { at: [-145, 285, 30], look: { style: 'beaux', color: '#aaa598', floor: 4, parapet: 1.2, roofCover: 'copper', roofColor: '#87a093' } }, // Royal Bank, 1928
    { at: [541, -252, 60], look: { style: 'warehouse', color: '#8d9294', floor: 4.6, roofColor: '#9da2a4', roofCover: 'metal' } },    // harbor sheds
    { at: [166, 550, 30], look: { style: 'beaux', color: '#a7a297', floor: 4.3 } },                                    // Customs House
    // Around Place Ville Marie and Dorchester Square
    { at: [-890, 347, 12], look: { style: 'cruciform', color: '#a9aeb0', floor: 3.75 } },                              // 1 Place Ville Marie, 1962: aluminum cross
    { at: [-955, 452, 30], look: { style: 'cruciform', color: '#a4a9ab', floor: 3.75 } },
    { at: [-865, 498, 14], look: { style: 'precast', color: '#a9a598', floor: 3.3 } },                                 // Queen Elizabeth Hotel
    { at: [-1026, 505, 60], look: { style: 'beaux', color: '#b7b4ab', floor: 4.2, parapet: 1.4 } },                    // Sun Life, 1913-31: Stanstead granite
    { at: [-1075, 681, 14], look: { style: 'office', color: '#5f6b66', floor: 3.8 } },                                 // CIBC Tower: green slate panels
    { at: [-1024, 838, 48], glass: { style: 'greenGlass', color: '#7d99a0' }, look: { style: 'precast', color: '#a9a69e', floor: 3.9 } }, // 1250 René-Lévesque
    { at: [-795, 794, 14], look: { style: HALF_MOON, color: '#bdb5a5', floor: 3.3 } },                                // Château Champlain: half-moon windows
    { at: [-709, 722, 50], glass: { style: 'glass', color: '#6d8a94' }, copper: true, look: { style: 'precast', color: '#a79c8d', floor: 3.95 } }, // 1000 De La Gauchetière
    { at: [-604, 572, 40], look: { style: 'blank', color: '#a39884' } },                                               // Place Bonaventure: ribbed concrete
    { at: [-803, 407, 25], look: { style: 'precast', color: '#b3ada0', floor: 3.8 } },
    { at: [-726, 304, 14], look: { style: 'bronze', color: '#2d3032', floor: 3.8 } },                                  // Telus tower
    { at: [-568, 411, 14], look: { style: 'office', color: '#5d5250', floor: 3.9 } },
    { at: [-526, 329, 14], look: { style: 'office', color: '#5a4e4b', floor: 3.9 } },
    { at: [-1118, 657, 14], look: { style: 'brickArch', color: '#8b5444', roof: 'mansard', mansard: { height: 6, inset: 3, dormers: 4 }, roofColor: '#4c4f52', roofCover: 'slate', floor: 4 } }, // Le Windsor
    // McGill College and Sainte-Catherine
    { at: [-1097, 249, 26], look: { style: 'greenGlass', color: '#5f8482', floor: 3.9 } },                              // 1501 McGill College
    { at: [-1080, 65, 30], look: { style: 'glass', color: '#a07d6d', floor: 3.8, roofColor: '#8a6a5c', roofCover: 'metal' } },     // KPMG Tower: rose copper glass
    { at: [-1208, 274, 32], look: { style: 'glass', color: '#8fb0bd', floor: 3.8 } },                                   // Place Montréal Trust
    { at: [-1242, 333, 28], look: { style: 'glass', color: '#8d9ba2', floor: 3.9 } },                                   // Maison Manuvie
    { at: [-1134, 14, 14], look: { style: 'office', color: '#8b8f8f', floor: 3.8 } },
    { at: [-748, -351, 60], look: { style: 'precast', color: '#c9c2b2', floor: 5 } },                                   // Place des Arts
    { at: [-740, 70, 40], min: 60, look: { style: 'condo', color: '#d5d6d3', floor: 3 } },                              // 1 Square Phillips
    { at: [-655, -188, 40], min: 60, look: { style: 'glass', color: '#aab6bb', floor: 3 } },                            // Maestria
    // Complexe Desjardins, Hydro-Québec, Chinatown edge
    { at: [-535, -238, 14], look: { style: 'precast', color: '#b3a993', floor: 3.75 } }, { at: [-506, -317, 14], look: { style: 'precast', color: '#b3a993', floor: 3.75 } }, { at: [-566, -376, 14], look: { style: 'precast', color: '#b3a993', floor: 3.75 } },
    { at: [-419, -395, 14], look: { style: 'office', color: '#8c8d8a', floor: 3.9 } },
    // International district
    { at: [-365, 461, 34], min: 60, look: { style: 'bronze', color: '#3b332d', floor: 3.9, roofColor: '#4a4742' } },    // Tour de la Bourse, 1964
    { at: [-316, 531, 14], look: { style: 'glass', color: '#b9c3c6', floor: 3.1 } },
    { at: [-332, 621, 26], look: { style: 'glass', color: '#9fb3bd', floor: 3.9 } },                                   // National Bank head office, 2023
    { at: [-484, 459, 30], look: { style: 'greenGlass', color: '#8a9a9a', floor: 3.9 } },
    // Bell Centre district
    { at: [-848, 924, 30], look: { style: 'glass', color: '#8fa3ac', floor: 3.9 } }, { at: [-1013, 983, 30], min: 60, look: { style: 'glass', color: '#6f7c85', floor: 3 } },
    { at: [-884, 1068, 16], look: { style: 'glass', color: '#7b878e', floor: 3 } }, { at: [-818, 992, 14], look: { style: 'glass', color: '#75828a', floor: 3 } },
    // Lachine Canal
    { at: [555, 844, 30], look: { style: 'blank', color: '#a19b8e' } }, { at: [450, 1452, 90], look: { style: 'loft', color: '#a49d8f', floor: 4.6 } }
];
const PLAIN = { shop: false, door: false, roof: 'flat', roofColor: '#77746d', roofCover: 'gravel', chimney: false, units: true };
/** The look of a known building at (x, z), or null. */
export function known(b, x, z) {
    const h = b.t - b.y;
    for (const o of list) {
        if (Math.hypot(x - o.at[0], z - o.at[1]) > o.at[2] || o.min && h < o.min) continue; const m = b.T?.['building:material'];
        if (m === 'glass' && o.glass) return { ...PLAIN, floor: 3.9, ...o.glass };
        if (m === 'copper' && o.copper) return { ...PLAIN, style: 'blank', color: '#87a093', roofColor: '#87a093', roofCover: 'copper' };
        return { ...PLAIN, ...o.look };
    }
    return null;
}
/** The Victorian row houses around Carré Saint-Louis are painted; everything else near it is gray stone. */
const SQUARE = [-985, -1390], PAINT = ['#8e3b33', '#4f6f8a', '#c9a24c', '#5d7a5a', '#b9674a', '#6b6172', '#d2c6ae', '#466a72', '#a94f56', '#8d897f', '#97938a', '#6c4a3c'];
export const paintedHouse = (b, x, z, r) => { const d = Math.hypot(x - SQUARE[0], z - SQUARE[1]); return d > 42 && d < 125 && b.a < 330 && b.t - b.y < 19 ? { color: PAINT[r() * PAINT.length | 0], roofColor: ['#4a4d52', '#6b4038', '#87a093', '#54616b', '#7c4f3c'][r() * 5 | 0] } : null; };
