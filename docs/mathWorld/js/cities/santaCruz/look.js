/**
 * What an ordinary building in Santa Cruz looks like. The neighborhood comes from the mapped district outlines, the
 * rest from the building's tags, size, height and measured roof color; the map id seeds the choice of paint.
 */
import { Color } from 'three';
import { decodeLine, pointInRing } from '../../city/data.js';

/** Facade styles added to the engine's own (see STYLES in js/city/buildings.js for the numbers). */
export const styles = {
    victorian: null,                       // not used here; its place goes to bigBox
    lady:      { win: [.34, .6, .22, 0],   mull: [1, 2, .13, 0], wall: [2, .12, .8, .2],  bay: 2.3, floor: 3.4, trim: '#fbf6e8' },
    ladyDark:  { win: [.34, .6, .22, .12], mull: [1, 2, .13, 0], wall: [2, .12, .8, .2],  bay: 2.3, floor: 3.4, trim: '#6d2f32' },
    bungalow:  { win: [.5, .42, .36, 0],   mull: [3, 1, .1, 0],  wall: [2, .14, .88, .2], bay: 3.3, floor: 2.8, trim: '#f3efe2' },
    bigBox:    { win: [0, 0, .5, 0],       mull: [1, 1, .01, 0], wall: [0, 1, .95, .3],   bay: 9, floor: 8, trim: '#d5d0c3' },
    craftsman: { win: [.5, .42, .36, 0],   mull: [3, 1, .12, 0], wall: [6, .2, .95, .2],  bay: 3.3, floor: 2.8, trim: '#e6dcc2' },
    cottage:   { win: [.42, .44, .36, 0],  mull: [2, 2, .09, 0], wall: [7, .28, .88, .2], bay: 3,   floor: 2.7, trim: '#ffffff' },
    ranch:     { win: [.54, .4, .38, 0],   mull: [2, 1, .07, 0], wall: [0, 1, .95, .25],  bay: 4,   floor: 2.7, trim: '#efece2' },
    modern:    { win: [.72, .62, .2, 0],   mull: [2, 1, .06, 0], wall: [2, .2, .8, .4],   bay: 3.8, floor: 3,   trim: '#2d3032' },
    trailer:   { win: [.44, .36, .44, 0],  mull: [2, 1, .06, 0], wall: [2, .24, .6, .2],  bay: 3.4, floor: 3,   trim: '#f6f6f2' },
    motel:     { win: [.46, .46, .32, 0],  mull: [2, 1, .07, 0], wall: [0, 1, .95, .25],  bay: 3.9, floor: 2.9, trim: '#f7f1e2' },
    flats:     { win: [.6, .56, .24, 0],   mull: [2, 1, .07, 0], wall: [0, 1, .92, .35],  bay: 3.6, floor: 3.1, trim: '#4a4c4c' },
    pacific:   { win: [.44, .58, .22, 0],  mull: [2, 2, .09, 0], wall: [1, 1, .92, .25],  bay: 2.9, floor: 4.1, trim: '#e8dfca', shop: true, awning: '#31564a' },
    pacificStucco: { win: [.46, .54, .24, .2], mull: [2, 2, .09, 0], wall: [0, 1, .95, .25], bay: 3.1, floor: 4.1, trim: '#f3ead6', shop: true, awning: '#7a2e2b' },
    casino:    { win: [.46, .6, .2, .9],   mull: [2, 3, .1, 0],  wall: [0, 1, .95, .3],  bay: 3.4, floor: 5.6, trim: '#fffaf0', awning: 0 },
    deco:      { win: [.44, .66, .17, 0],  mull: [2, 3, .08, 0], wall: [0, 1, .95, .3],  bay: 2.4, floor: 3.55, trim: '#8a7a66', awning: '#5b2f2c' },
    campus:    { win: [.7, .46, .32, 0],   mull: [2, 1, .07, 0], wall: [4, 1, .92, .35],  bay: 3.4, floor: 3.7, trim: '#5b5148' },
    campusWood:{ win: [.5, .5, .28, 0],    mull: [1, 1, .08, 0], wall: [7, .3, .92, .3],  bay: 3,   floor: 3,   trim: '#4b4038' }
};

const PAINT = {
    lady: ['#ead9a6', '#7e9f9c', '#b9cbb4', '#c78e74', '#8ea9c6', '#dcb9ab', '#5e7f8e', '#a9a4c4', '#f0e7d0', '#8a9d70', '#b05a43', '#d9ad55', '#e4e6df', '#6b7f9e'],
    beach: ['#f3f0e6', '#cfe0dc', '#c4d8e4', '#f0e2b4', '#e9c3a8', '#dfe5dc', '#b9c6c4', '#f6efe0', '#9fb7bd', '#e2d3bc', '#d8b8a0', '#f7f5ef'],
    bungalow: ['#7f8a6c', '#c9b893', '#b7a183', '#8a9aa3', '#e8dcc0', '#a9b09a', '#6f7d7c', '#d8c49b', '#b4c0b9', '#8f6f55', '#efe8d6', '#94a7b4', '#c7a37c'],
    shingle: ['#8b7258', '#7a6650', '#9b8468', '#8c8577', '#6e5f4e', '#a08f77'],
    ranch: ['#d9cfb9', '#c9c3b0', '#e4dac4', '#b9c0b0', '#cbb79a', '#d6d8d2', '#c3b2a0', '#e9e3d3', '#aeb8b8', '#dcc7a4', '#bca68c'],
    modern: ['#f2f1ec', '#4a4f52', '#dcdad2', '#a98058', '#b88f62', '#6c7476', '#e8e4da', '#38423f'],
    flats: ['#e6dcc6', '#d8c7a8', '#c6cdc4', '#e9e2d2', '#cfa983', '#b9c1c0', '#ded0b4', '#c98f6c'],
    motel: ['#f1e6cd', '#e7cfae', '#f6efe2', '#dfe6e2', '#e6b89a', '#f0ddb0', '#cfe0e0'],
    brick: ['#a5796a', '#b08a74', '#9a7264', '#bb9680', '#a98070', '#a27a66'],
    shop: ['#e8dcc0', '#d9c39d', '#efe6d2', '#c9b9a0', '#dcb793', '#e3d7c6', '#bfc6bd', '#d7a77f'],
    industry: ['#c9c6bc', '#b9bcb8', '#d8d2c2', '#a9b2b4', '#cfc6b0', '#e0ddd3'],
    concrete: ['#b8b1a4', '#c2bbad', '#aea89c', '#bdb4a2', '#a8a498'], campusWood: ['#7d6450', '#8c7159', '#6f5a49', '#9a8064', '#857566'], trailer: ['#eceae2', '#dfe4e2', '#e9e0cb', '#cfd8d6', '#f3f1ea', '#d9e0cc']
};

/** Map id of each district outline. Order matters: the first match wins. */
const DISTRICTS = [
    ['mobile', ['r660487', 'r9631713', 'w107771386', ...'w281225035 w373936961 w687451444 w40833425 w41171929 w373936623 w373936620 w373936625 w373995628 w36838634 w373937127 w681004081 w373939045 w373937386 w373937388 w684896309 w373938679 w684896282'.split(' ')]], ['beachHill', ['r6935139']], ['flats', ['r6908142']], ['downtown', ['w220185835']], ['oldTown', ['w220380672', 'w220381758']], ['beach', ['r6908143']],
    ['seabright', ['r9640309']], ['westCliff', ['r7071337', 'w219988725']], ['bungalows', ['w220389892', 'w358305040', 'r9628941', 'w220289526', 'r2913931', 'w220346974', 'r3573990']],
    ['hills', ['w220383826', 'w220381759', 'w220343042', 'w220344508', 'w220343234', 'w907248387', 'w219966798', 'w220383149']], ['campus', ['w670613089', 'r812467', 'r812468']], ['industry', ['w219966799', 'r9350739', 'w220005402', 'w34904707', 'w302308407']]
];
/** Streets of the Victorian inventory outside the old town. */
const VICTORIAN = /^(Ocean View Avenue|Walnut Avenue|Lincoln Street|Chestnut Street|Church Street|Center Street|Locust Street|Union Street|California Street|Laurel Street|Green Street|School Street|Mission Street|High Street|Third Street|3rd Street|2nd Street|1st Street|Main Street|Cliff Street|Broadway|Cayuga Street|East Cliff Drive|King Street|Escalona Drive|Storey Street|Uhden Street|Kaye Street|Branciforte Avenue|North Branciforte Avenue|Soquel Avenue|Cedar Street|Myrtle Street|Washington Street|Rigg Street|Elm Street|Maple Street|New Street|Jackson Street|Blackburn Street|Younglove Avenue|Sylvar Street|Potrero Street|Harbor Street|Barson Street)$/;

/** East of the harbor no outlines are mapped, so the beach neighborhoods are told apart by position. */
function eastSide(x, z) {
    if (x > 6800 && x < 7180 && z > -60) return 'village'; if (x >= 7180 && x < 7750 && z > -160 && z < 260) return 'seabright';          // Capitola Village, Depot Hill
    if (x > 6370 && z > 60 && z < 420) return 'bungalows'; if (x > 5930 && z > 420) return 'westCliff';                                   // Jewel Box, Opal Cliffs
    if (x > 4950 && z > 1230 || x < 4200 && z > 1000) return 'beach'; return 'other';                                                     // Pleasure Point; Twin Lakes to Santa Maria's
}

export class Districts {
    constructor(doc) { this.list = []; const by = new Map(); for (const a of doc.areas) { let v = by.get(a.i); if (!v) by.set(a.i, v = []); v.push(a); } for (const [name, ids] of DISTRICTS) for (const id of ids) for (const a of by.get(id) || []) { const p = decodeLine(a.p); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); } this.list.push({ name, p, x0, x1, z0, z1 }); } }
    at(x, z) { for (const d of this.list) if (x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1 && pointInRing(d.p, x, z)) return d.name; return z < -1000 && x < -1700 ? 'campus' : x > 2950 ? eastSide(x, z) : 'other'; }
}

const pick = (list, r) => list[Math.min(list.length - 1, r() * list.length | 0)];
const HOUSE = /^(house|detached|residential|bungalow|semidetached_house|terrace|cabin|farm|yes)$/;
const channels = h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];

/** Center of a footprint, kept on the record. */
export function middle(b) { if (b.mid) return b.mid; let x = 0, z = 0; const n = b.p.length / 2; for (let i = 0; i < b.p.length; i += 2) { x += b.p[i]; z += b.p[i + 1]; } return b.mid = [x / n, z / n]; }

/** Named buildings whose appearance is known. */
/** Capitola Mall and the large stores around it: blank walls, flat pale roofs. */
const BIG_BOX = Object.fromEntries(['w30110748', 'w30974569', 'w30974578', 'w30995964', 'w57746107', 'w40474777', 'w727894152', 'r10073339', 'w239725293', 'w34401879'].map((id, i) => [id, { style: 'bigBox', color: ['#e4d9c4', '#d9d2c2', '#cfc4ae', '#e0dacb'][i % 4], roof: 'flat', roofCover: 'membrane', roofColor: '#eeeeea', shop: false }]));
const KNOWN = {
    ...BIG_BOX, 'w663058360': { style: 'concrete', color: '#b7b1a5', roof: 'flat', roofCover: 'gravel' },
    'w34321480': { style: 'pacificStucco', shop: false, color: '#ead9b6', roof: 'hip', roofCover: 'tile', roofColor: '#a8593c' },     // Louden Nelson Center (Laurel School)
    'w35473951': { style: 'pacificStucco', shop: false, color: '#efe3c6', roof: 'hip', roofCover: 'tile', roofColor: '#a65a3e' },     // Branciforte School
    'w34254019': { style: 'stoneArch', color: '#dcd3bd', roof: 'flat', roofCover: 'membrane' },                                      // Post Office, 1911
    'w34304921': { style: 'pacificStucco', shop: false, color: '#c9a07d' }, 'w34321521': { style: 'pacificStucco', color: '#e6d5b3' },
    'w34689607': { style: 'concrete', color: '#b7ae9d', roofCover: 'gravel' }, 'w34689614': { style: 'concrete', color: '#b3aa98', roofCover: 'gravel' }, 'w380679251': { style: 'warehouse', color: '#e9e9e4', roof: 'flat', roofCover: 'membrane', roofColor: '#f1f1ee' },
    'w53337490': { style: 'lady', color: '#e9ddc0', roof: 'hip' }, 'w54122595': { style: 'lady', color: '#c9b68e', roof: 'hip', slope: .8 }, 'w35559248': { style: 'spanish', color: '#ece0c6', roof: 'hip', roofCover: 'tile', roofColor: '#a0583f' }, 'w130503293': { style: 'lady', color: '#f3efe3', roof: 'hip', slope: .7 },
    'w34305231': { style: 'pacificStucco', color: '#6d7f86', shop: true, roofCover: 'membrane' }, 'w34571361': { style: 'campusWood', color: '#8a4b3a', roof: 'gable', slope: .8, roofCover: 'wood' }, 'w34570802': { style: 'campusWood', color: '#a08766', roof: 'gable', slope: .9, roofCover: 'wood' },
    'w34570822': { style: 'cottage', color: '#f1ede0', roof: 'gable', slope: .8, roofCover: 'wood' }, 'w34570826': { style: 'campusWood', color: '#8d7a62', roof: 'gable', slope: .8, roofCover: 'wood' }, 'w35030299': { style: 'craftsman', color: '#7d6650' }, 'w34302141': { style: 'motel', color: '#e7c9a0' },
    'w64622304': { style: 'pacificStucco', shop: false, color: '#ecdfc3', roof: 'gable', roofCover: 'tile', roofColor: '#a65f45' },   // Natural History Museum (Carnegie library, 1915)
    'w34902031': { style: 'pacific', color: '#a4694f', shop: false }, 'w34902030': { style: 'pacific', color: '#ab7358', shop: false }, 'w34902029': { style: 'pacific', color: '#9c634b', shop: false }
};

/** Mapped roof colors are plain names such as 'red'; pull them toward weathered material. */
function muted(name) { if (!/^(#[0-9a-f]{3}|#[0-9a-f]{6}|[a-z]+)$/i.test(name)) return undefined; const c = new Color(name); const g = (c.r + c.g + c.b) / 3; return '#' + c.setRGB((c.r * .4 + g * .6) * .8 + .04, (c.g * .4 + g * .6) * .8 + .035, (c.b * .4 + g * .6) * .8 + .03).getHexString(); }

export function makeBuilding() {
    let districts;
    const base = function (b, r, world) {
        districts ||= world.districts ||= new Districts(world.doc); const [x, z] = middle(b), d = b.district = districts.at(x, z), T = b.T || {}, h = b.t - b.y, k = b.k, R = channels(b.rc || '888888'), red = R[0] > R[2] * 1.32 && R[0] > 105 && R[0] < 235, pale = R[0] + R[1] + R[2] > 600, o = {};
        const look = world.looks?.[b.i] || KNOWN[b.i]; if (look) return { ...look };
        if (b.a < 45 || /^(shed|garage|garages|carport|hut|roof|kiosk|service)$/.test(k)) { const c = d === 'campus' ? 'campusWood' : 'bungalow'; return { style: 'blank', color: pick(PAINT[c], r), roof: b.a < 90 && r() < .7 ? 'gable' : 'flat', slope: .42, overhang: .25, chimney: false }; }
        if (/static_caravan|trailer|stationary_caravan/.test(k) || d === 'mobile') return { style: 'trailer', color: pick(PAINT.trailer, r), roof: 'gable', slope: .16, overhang: .2, roofCover: 'metal', roofColor: pick(['#d8d8d2', '#b9bcb8', '#c9c2b2'], r), chimney: false };
        if (/greenhouse/.test(k)) return { style: 'glass', color: '#dfe7e4', roof: 'gable', roofCover: 'metal', roofColor: '#dfe8e6', chimney: false };
        if (d === 'campus') {
            if (/apartments|dormitory|residential|house|yes/.test(k) && b.a < 1200 || b.a < 330) return { style: 'campusWood', color: pick(r() < .35 ? PAINT.flats : PAINT.campusWood, r), roof: h < 13 && b.R ? (r() < .5 ? 'gable' : 'hip') : 'flat', slope: .4, roofCover: b.a < 700 ? 'shingle' : 'metal', chimney: false };
            return { style: 'campus', color: pick(PAINT.concrete, r), roof: 'flat', roofCover: 'gravel', parapet: .9 };
        }
        if (/church|chapel|temple/.test(k)) return { style: 'lady', color: '#f2eee2', roof: 'gable', slope: .85, chimney: false };
        if (/school/.test(k)) return { style: 'ranch', color: pick(PAINT.shop, r), roof: h < 6 && b.a < 1500 ? 'gable' : 'flat', slope: .25, chimney: false };
        if (T.tourism && /motel|hotel|guest_house/.test(T.tourism) || /hotel/.test(k)) return { style: red ? 'spanish' : 'motel', color: pick(PAINT.motel, r), roof: b.R && b.a < 1500 && !pale ? 'hip' : 'flat', roofCover: red ? 'tile' : 'shingle', slope: .35, chimney: false };
        const commerce = /retail|commercial|supermarket|office/.test(k) || T.shop || T.office || /restaurant|cafe|bar|bank|fast_food|pub|cinema|theatre|pharmacy/.test(T.amenity || '');
        if (d === 'downtown' && (b.a > 180 || commerce)) {
            const near = x > 250 && x < 660 && z > -330 && z < 660; if (b.a > 2600 && h > 12) return { style: 'flats', color: pick(PAINT.flats, r), roof: 'flat', roofCover: 'membrane', shop: near };
            if (near || commerce) return r() < .42 ? { style: 'pacific', color: pick(PAINT.brick, r), roof: 'flat', roofCover: 'membrane', parapet: 1, shop: true } : { style: 'pacificStucco', color: pick(PAINT.shop, r), roof: 'flat', roofCover: red ? 'tile' : 'membrane', parapet: 1, shop: true };
        }
        if (d === 'village' && (commerce || b.a > 330)) return { style: r() < .5 ? 'pacificStucco' : 'cottage', color: pick(r() < .5 ? PAINT.beach : PAINT.shop, r), roof: b.a < 260 && b.R ? 'gable' : 'flat', slope: .4, roofCover: red ? 'tile' : b.a < 260 ? 'shingle' : 'membrane', parapet: .8, shop: true, chimney: false };
        if (/industrial|warehouse|hangar/.test(k) || d === 'industry' && b.a > 260) return { style: 'warehouse', color: pick(PAINT.industry, r), roof: b.R && b.a < 1400 ? 'gable' : 'flat', slope: .2, roofCover: pale ? 'membrane' : 'metal', chimney: false };
        if (commerce || b.a > 900 && !/apartments/.test(k)) return { style: r() < .3 ? 'pacific' : 'retail', color: pick(r() < .3 ? PAINT.brick : PAINT.shop, r), roof: b.a < 420 && b.R && red ? 'hip' : 'flat', roofCover: red ? 'tile' : 'membrane', shop: !!commerce };
        if (/apartments/.test(k) || b.a > 420) return { style: h > 11 ? 'flats' : r() < .5 ? 'motel' : 'flats', color: pick(PAINT.flats, r), roof: b.R && !pale && b.a < 1300 ? (r() < .5 ? 'hip' : 'gable') : 'flat', slope: .35, roofCover: red ? 'tile' : 'shingle', chimney: false };
        if (HOUSE.test(k)) return house(b, r, d, h, red, pale, world.streetName?.(x, z) || T['addr:street'] || '');
        return o;
    };
    return (b, r, world) => {
        const L = base(b, r, world), c = b.T?.['roof:colour']; if (b.kind) L.door = false;       // details.js builds the front door
        if (c && !L.roofColor) L.roofColor = muted(c); return L;
    };
}

/** Single houses: a mix of eras weighted by neighborhood. */
function house(b, r, d, h, red, pale, street) {
    const q = r(), tall = h > 6.4, tile = red && r() < .55; if (tile) { b.kind = 'spanish'; return { style: 'spanish', color: pick(['#f0e6d0', '#ece1c8', '#f4eee0', '#e5d3b2'], r), roof: pale ? 'flat' : r() < .5 ? 'hip' : 'gable', slope: .36, roofCover: 'tile', overhang: .3 }; }
    const lady = d === 'beachHill' ? .6 : d === 'oldTown' ? .46 : d === 'village' ? .16 : VICTORIAN.test(street) && d !== 'hills' ? .3 : d === 'bungalows' || d === 'seabright' ? .07 : 0;
    if (q < lady && (tall || q < lady * .55)) { b.kind = 'lady'; return { style: r() < .22 ? 'ladyDark' : 'lady', color: pick(PAINT.lady, r), roof: r() < .72 ? 'gable' : 'hip', slope: .85, overhang: .4, chimney: r() < .5, chimneyColor: '#8b5040' }; }
    const flat = !b.R || pale && r() < .3; const w = r();
    const mix = { beachHill: [.2, .3, .2, .1, .2], oldTown: [.5, .14, .14, .12, .1], flats: [.34, .46, .02, .16, .02], beach: [.2, .5, .1, .14, .06], village: [.24, .56, .08, .04, .08], seabright: [.36, .3, .1, .1, .14], westCliff: [.22, .24, .1, .22, .22], bungalows: [.46, .18, .1, .2, .06], hills: [.06, .04, .1, .68, .12], other: [.32, .16, .1, .34, .08], downtown: [.5, .2, .1, .1, .1], industry: [.3, .2, .1, .3, .1] }[d] || [.3, .2, .1, .3, .1];
    let i = 0, s = w; while (i < 4 && (s -= mix[i]) > 0) i++;
    b.kind = ['bungalow', 'cottage', 'craftsman', 'ranch', 'modern'][i];
    return [
        () => ({ style: 'bungalow', color: pick(PAINT.bungalow, r), roof: r() < .8 ? 'gable' : 'hip', slope: .48, overhang: .7, chimney: r() < .4, chimneyColor: '#8f5a48' }),
        () => ({ style: r() < .55 ? 'cottage' : 'stucco', color: pick(PAINT.beach, r), roof: flat ? 'flat' : r() < .75 ? 'gable' : 'hip', slope: .5, overhang: .3 }),
        () => ({ style: 'craftsman', color: pick(PAINT.shingle, r), roof: 'gable', slope: .5, overhang: .75, chimney: r() < .5, chimneyColor: '#7d6a5c' }),
        () => ({ style: 'ranch', color: pick(PAINT.ranch, r), roof: flat ? 'flat' : r() < .55 ? 'hip' : 'gable', slope: .33, overhang: .65, chimney: r() < .35, chimneyColor: '#94705a' }),
        () => ({ style: 'modern', color: pick(PAINT.modern, r), roof: r() < .5 ? 'flat' : 'gable', slope: .3, overhang: .5, roofCover: r() < .4 ? 'metal' : 'shingle', chimney: false, parapet: .4 })
    ][i]();
}
