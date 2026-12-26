/** Facades for mapped buildings. The map gives footprint, height, use and sometimes a material;
 * style and color are chosen to fit those, seeded by the building's map id. */
import styles from './styles.js';
import { hash, rng } from '../../city/data.js';

const pick = (r, list) => list[r() * list.length | 0];
const COMMON = ['#b39478', '#a98a70', '#b99c83', '#9f8069'];          // the pale, soft brick of side and alley walls
const BRICKS = ['#8f4b38', '#7d4636', '#9b5f45', '#a5694b', '#8a5a44', '#b48a63', '#6f4034', '#a77d58'], STONES = ['#c3b9a6', '#b9b1a1', '#cbc3b2', '#aea594'];
const BODY = { house: 1, detached: 1, semidetached_house: 1, bungalow: 1, terrace: 1, residential: 1, yes: 1, apartments: 1 };

/** [style, colors] by what the building is made of. */
const GLASS = [['blueGlass', ['#7f9fb4', '#94aebc', '#6f8ea3', '#a5bac4']], ['greenGlass', ['#8fb0a8', '#7d9c98']], ['bronze', ['#4a4038', '#3a3632', '#5a4c40']], ['mies', ['#26282a', '#303234', '#3b3d3e']]];
const TALL = [...GLASS, ['precast', ['#b9b0a2', '#a49c8f', '#c8c1b4']], ['concrete2', ['#a8a196', '#b8b1a5']], ['deco', ['#c9beaa', '#b7ab96', '#d3cab8']]];
const HOMES = [['condo', ['#a8a49b', '#8f8a82', '#b9b3a7']], ['balcony', ['#9da3a4', '#b5b1a8']], ['slab', ['#b3aa9b', '#a39b8d', '#c0b8aa']], ['concrete2', ['#ada596', '#bcb4a6']], ['blueGlass', ['#8ea7b5', '#a3b6bf']], ['brickStone', ['#9a6a50', '#a98668', '#8a5746']]];
const OLD = [['terra', ['#e2d8c4', '#d6cbb5', '#eae3d3']], ['beaux', ['#cfc4ae', '#c2b69f', '#d9d0bd']], ['deco', ['#c4b8a2', '#b3a58e']], ['loft', ['#8c5a45', '#9d6c50', '#a88563']], ['brickStone', ['#96604a', '#a57a5c', '#7e4a3b']], ['lime', ['#c9c0ae', '#bbb19e']]];
const MATERIAL = { glass: GLASS, brick: [['brickStone', BRICKS], ['loft', BRICKS]], limestone: [['lime', STONES], ['beaux', STONES]], stone: [['lime', STONES]], concrete: [['concrete2', ['#aaa294', '#bcb5a8']], ['precast', ['#b5ada0', '#c5beb1']]], metal: [['mies', ['#54585a', '#2b2d2f']]], terracotta: [['terra', ['#e6dcc8', '#d9cdb7']]] };

const QUAD = /Eckhart|Ryerson|Cobb Hall|Kent |Jones Lab|Rosenwald|Walker|Swift|Bond Chapel|Haskell|Stuart Hall|Wieboldt|Classics|Gates|Foster|Kelly|Beecher|Green Hall|Reynolds|Mandel|Hutchinson|Mitchell Tower|Snell|Hitchcock|Zoology|Anatomy|Culver|Erman|Ida Noyes|Burton|Ancient Cultures|Theological|Lunt|Scott Hall|Harris Hall|Fisk|Technological Institute|Annie May|Bartlett|Quadrangle Club/, BRUTAL = /Regenstein|Northwestern University Library|Pick Hall/;

/** @param place section: 'loop' rows of towers, 'north' and 'south' flats, 'leafy' detached houses */
export function lookFor(place) {
    return (b, seeded, world) => {
        const T = b.T || {}, own = b.of ? rng(hash(b.of)) : seeded, h = b.top || b.t - b.y, use = b.use || b.k, m = MATERIAL[(T['building:material'] || '').replace(/_.*/, '')];
        if (QUAD.test(T.name || '') && h < 45) return { style: 'lime', color: pick(own, STONES), roof: b.R && b.a < 2400 ? 'gable' : 'flat', roofCover: 'slate', roofColor: '#6b5a50', slope: .95, parapet: 1, floor: 3.9 };
        if (BRUTAL.test(T.name || '')) return { style: 'concrete2', color: '#b7ae9e', roof: 'flat', roofCover: 'gravel', roofColor: '#9a958b', parapet: 1 };
        if (b.k === 'roof' || b.k === 'carport') return { style: 'plain', color: '#8d8f8e', roofColor: '#a8a9a5' };
        const flatTop = { roof: 'flat', roofCover: h > 26 ? 'gravel' : 'membrane', roofColor: h > 26 ? '#8e8a83' : '#a5a29b', parapet: h > 5 ? .8 : .3, units: h > 12 };
        const of = list => { let [style, colors] = pick(own, list); if (style === 'terra' && place === 'leafy') style = 'beaux'; return { style, color: pick(own, colors), ...flatTop }; };
        if (/^(garage|garages|shed|hut)$/.test(b.k) || b.a < 70 && h < 5.5 && !T.name) return { style: 'plain', color: pick(own, ['#c9c2b2', '#b7ad9b', '#9f7860', '#d8d3c6', '#a9a397']), roof: b.R && b.a < 90 && own() < .55 ? 'gable' : 'flat', roofCover: 'shingle', slope: .5, chimney: false };
        if (/church|cathedral|chapel|temple|synagogue|mosque/.test(use)) return { style: b.a > 500 ? 'lancet' : 'ashlar', color: pick(own, ['#c6bca6', '#b8ad97', '#9c6a52']), roof: b.R ? 'gable' : 'flat', roofCover: 'slate', roofColor: '#5e625f', slope: 1.1, floor: 10 };
        if (/stadium/.test(use)) return h > 36 ? { style: 'blueGlass', color: '#a3b0b5', ...flatTop, units: false } : { style: 'ashlar', color: '#cbc3b1', ...flatTop, units: false };
        if (/parking/.test(use)) return { style: 'slab', color: '#a39d92', ...flatTop, units: false };
        if (/university|college|school|dormitory/.test(use) || /Hall|Library|Laborator/.test(T.name || '') && h < 40) {
            if (m) return of(m);
            const quad = place === 'south' ? h < 34 && own() < .7 : own() < .5;
            return quad ? { style: 'lime', color: pick(own, STONES), roof: b.R && b.a < 1500 ? 'gable' : 'flat', roofCover: 'slate', roofColor: '#6b5a50', slope: .95, parapet: 1, floor: 3.9 } : of([['concrete2', ['#b2aa9c', '#a59d90']], ['brickStone', BRICKS], ['precast', ['#bdb5a7']], ['blueGlass', ['#93aab5']]]);
        }
        if (/museum|public|civic|government|courthouse|library/.test(use) && h < 60) return m ? of(m) : { ...of([['beaux', STONES], ['lime', STONES]]), cornice: { h: 1, out: .6, color: '#cfc6b3' } };
        if (/industrial|warehouse|power|substation|service|hangar|train_station|transportation/.test(use)) return h > 11 ? { ...of([['loft', BRICKS]]) } : { style: 'commonBrick', color: pick(own, BRICKS), ...flatTop };
        const flats = /apartments|residential|dormitory|house|terrace|detached/.test(use);
        if (h > 44) return m ? of(m) : h < 100 && own() < (place === 'loop' ? .55 : .35) ? { ...of(OLD), cornice: { h: 1.2, out: .7, color: '#cabfa9' } } : of(flats || place !== 'loop' ? HOMES : TALL);
        if (h > 17) return m ? of(m) : flats && own() < .45 ? of(HOMES) : { ...of(OLD), cornice: { h: 1, out: .6, color: '#c3b8a3' } };
        // Two to five stories: graystones, brick flats, courtyard buildings and stores
        const shops = b.shops || /retail|commercial|supermarket|restaurant/.test(use), street = (w, ax, az, bx, bz) => w > 4 && world.streetInFront((ax + bx) / 2, (az + bz) / 2, (bz - az) / w, -(bx - ax) / w, 16);
        const house = BODY[b.k] && !shops && b.a < 420, wide = b.R?.[0] ? b.R[0][3] / Math.max(1, b.R[0][2]) : 1;
        if (house && b.R && h < 12.5 && own() < (place === 'leafy' ? (/house|detached/.test(b.k) || wide > .5 ? .82 : .25) : place === 'loop' ? .06 : .22)) {
            const style = place === 'leafy' ? pick(own, ['siding', 'siding', 'shingle', 'victorian', 'stucco', 'flat']) : 'workers', brick = style === 'flat';
            return { style, color: pick(own, brick ? BRICKS : ['#ddd6c6', '#c8cdc8', '#b7bfb4', '#d9cbb0', '#a9b0b4', '#e6e2d8', '#8f9a94', '#c4b79f', '#7f8c93']), roof: own() < .75 ? 'gable' : 'hip', roofCover: 'shingle', roofColor: pick(own, ['#5c5650', '#6a625a', '#4d4f50', '#6e5a4c']), slope: .85, overhang: .5, chimney: own() < .6, chimneyColor: '#7d4a3a' };
        }
        if (b.a > 1800 && !flats) return { style: 'commonBrick', color: pick(own, BRICKS), ...flatTop, shop: !!shops };
        const gray = own() < (place === 'south' ? .34 : .24), front = shops ? 'brickStone' : gray ? 'greystone' : h > 13.5 ? 'brickStone' : 'flat', color = pick(own, gray && !shops ? STONES : BRICKS), side = b.a > 700 ? color : pick(own, COMMON), stone = gray ? '#c9c0ae' : '#c6b89d', cap = own() < .5 ? stone : '#5f5a50';
        return { ...flatTop, style: front, color, shop: !!shops, cornice: { h: .55, out: .32, color: cap }, wall: (i, ax, az, bx, bz, w) => street(w, ax, az, bx, bz) ? { cornice: true, shop: !!shops } : { style: b.a > 700 ? front : 'commonBrick', color: side, shop: false, door: false, cornice: false } };
    };
}

/** The material holds 32 styles. Sections of detached houses trade a few tower skins for siding and shingles. */
export const stylesFor = place => {
    if (place !== 'leafy') return styles;
    const { stucco, siding, victorian, shingle, slabRed, corten, terra, loftArch, ...rest } = styles; // eslint-disable-line no-unused-vars
    return { ...rest };
};
