/** Citywide building looks: which materials, roofs and windows an ordinary building gets, from its zone, size, height and map tags. */
import { zoneOf, onQuay, PLEX_ZONES } from './zones.js';
import { known, paintedHouse } from './overrides.js';

const pick = (list, t) => list[Math.min(list.length - 1, list.length * t | 0)];
const RED = ['#80493b', '#8a5343', '#74433a', '#915f4c', '#84503f', '#7a4839'], BROWN = ['#66473a', '#725042', '#5b443a', '#7c6250'], BUFF = ['#ae987a', '#b8a486', '#a08c70', '#b5a490'];
const GRAY = ['#93918b', '#9b9993', '#89877f', '#a19e95', '#8f8f8c'], LIMESTONE = ['#9a9a96', '#a3a19a', '#908f8a', '#aaa79e', '#98948b'], PAINTED = ['#d8d3c5', '#5e7b78', '#7e2f30', '#c7b68f', '#46586b', '#ddd9cf', '#6d7d5e'];
const CONCRETE = ['#aaa69c', '#b8b2a5', '#9c978c', '#c1bbae', '#8d857a'], PANELS = ['#9fa3a3', '#bcbab2', '#7f8486', '#cbc6ba', '#8a7f74', '#6a6f72'];
const TAR = '#5b5a57', GRAVEL = '#8e8a80', MEMBRANE = '#b5b3ab', SLATE = '#4a4d52', COPPER = '#87a093';

/** Neighbors were often put up by the same builder, so looks are shared along ~25 m of street. */
const block = (b, salt) => { const s = Math.sin(Math.round(b.p[0] / 25) * 127.1 + Math.round(b.p[1] / 25) * 311.7 + salt * 74.7) * 43758.5453; return s - Math.floor(s); };
const stories = (h, f) => { const n = Math.max(1, Math.round(h / f)); return { n, floor: Math.max(2.6, h / n) }; };
const flat = (roofColor, cover = 'gravel') => ({ roof: 'flat', roofColor, roofCover: cover });

/** Middle of a footprint's bounding box. */
const middle = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [(a + c) / 2, (b + d) / 2]; };

export function makeFacades(fronts) {
    return function building(b, r) {
        const [cx, cz] = middle(b.p), zone = b.zone = zoneOf(cx, cz), h = b.t - b.y, T = b.T || {}, k = b.k;
        const real = known(b, cx, cz); if (real) return real;
        if (/^(garage|garages|shed|carport|hut)$/.test(k) || b.a < 42) return { style: b.a > 25 && zone !== 'old' && r() < .5 ? 'brickPlain' : 'blank', color: pick(zone === 'old' ? ['#8d8f8a', '#8d8a82', '#77746d'] : [...BROWN, '#8d8a82', '#77746d'], r()), ...flat(TAR, 'membrane'), parapet: 0 };
        if (/kiosque/i.test(b.n || T.name || '')) return { style: 'retail', color: '#b9bdb9', floor: 3.7, shop: true, roof: 'flat', roofColor: '#8f9695', roofCover: 'metal', parapet: 0, units: false, chimney: false };
        if (b.a < 110 && h < 6 && zone === 'old' && cx > 420) return { style: 'blank', color: '#8d8f8a', ...flat(TAR, 'membrane'), parapet: 0, units: false };
        if (onQuay(cx, cz) && h < 15) return b.a > 1500 ? { style: 'warehouse', color: '#969b9c', floor: Math.max(4.6, h * .5), roof: 'flat', roofColor: '#9da2a4', roofCover: 'metal', parapet: 0, shop: false, units: false, chimney: false } : { style: 'glass', color: '#8b9799', floor: 3.6, roof: 'flat', roofColor: '#8f9695', roofCover: 'metal', parapet: .3, shop: false, door: false, units: false, chimney: false };
        if (/^(pavilion|kiosk|toilets|roof)$/.test(k) && b.a < 160) return { style: 'ashlar', color: pick(GRAY, r()), roof: 'flat', roofColor: COPPER, roofCover: 'copper', parapet: .2, units: false, chimney: false };
        if (/church|cathedral|chapel|monastery/.test(k) || T.amenity === 'place_of_worship' && b.a > 250) return church(b, r, h);
        if (b.part) return part(b, r, h);
        if (h > 27) return tower(b, r, h, zone);
        if (zone === 'old') return oldMontreal(b, r, h);
        if (/industrial|warehouse/.test(k) || (zone === 'griffintown' && b.a > 700 && r() < .45)) return { style: 'loft', color: pick([...RED, ...BROWN, ...BUFF.slice(0, 1)], block(b, 1)), ...storiesOf(h, 4.2), ...flat(TAR), parapet: .8 };
        if (zone === 'westmount' || zone === 'outremont' && b.a > 130 || zone === 'cotedesneiges' && b.a < 330 || /^(detached|house|semidetached_house)$/.test(k) && !PLEX_ZONES.has(zone)) return villa(b, r, h);
        if (b.a < 480 && h < 16.5 && !/office|school|university|hospital|public|commercial/.test(k)) { const look = plex(b, r, h, zone), paint = paintedHouse(b, cx, cz, r); return paint ? { ...look, style: 'graystone', ...paint, roof: 'mansard', mansard: { height: 3.4, inset: 1.3, dormers: 2.6 }, roofCover: 'slate', shop: false } : look; }
        return midrise(b, r, h, zone);
    };

    function storiesOf(h, f) { return { floor: stories(h, f).floor }; }

    function plex(b, r, h, zone) {
        const same = r() < .55 ? block(b, 2) : r(), stony = zone === 'milton' || zone === 'shaughnessy' ? .5 : zone === 'plateau' || zone === 'village' ? .27 : .1;
        const front = fronts.of(b)[0], shop = fronts.hasShop(b) || !!front && front.road.c !== 'residential' && front.road.c !== 'pedestrian' && front.yard < 1.3 && r() < .55;
        const look = { ...flat(pick([TAR, GRAVEL, MEMBRANE], r())), parapet: .55, shop, door: false, plex: true, chimney: false, ...storiesOf(h - .2, 3.35) };
        if (r() < stony) Object.assign(look, { style: 'graystone', color: pick(GRAY, same) });
        else if (r() < .055) Object.assign(look, { style: 'plexBrick', color: pick(PAINTED, r()) });
        else Object.assign(look, { style: same < .3 ? 'plexArch' : 'plexBrick', color: pick([...RED, ...RED, ...BROWN, ...BUFF], same) });
        // Stone and arches face the street; party walls and backs are common brick.
        const brick = pick([...BROWN, ...RED.slice(0, 3)], block(b, 3)); look.wall = i => fronts.of(b).some(f => f.i === i) ? null : { style: 'plexBrick', color: brick, shop: false };
        if (front && h > 8.5 && (zone === 'milton' || zone === 'shaughnessy' || zone === 'plateau' && same < .16)) Object.assign(look, { roof: 'mansard', mansard: { height: 2.7, inset: 1.1, dormers: 2.6 }, roofColor: pick([SLATE, SLATE, '#5a4a44', COPPER], r()), roofCover: 'slate' });
        return look;
    }
    function villa(b, r, h) {
        const t = r(), brick = t < .72, look = { style: brick ? 'plexBrick' : t < .9 ? 'graystone' : 'stucco', color: pick(brick ? [...RED, ...BROWN, ...RED, BUFF[0]] : t < .9 ? GRAY : ['#d9cfb8', '#c9bda2'], r()), door: true, chimney: r() < .7, chimneyColor: '#7a4a3b' };
        const pitched = b.R && b.a < 420 && r() < .62;
        return pitched ? { ...look, floor: 3.2, roof: r() < .55 ? 'hip' : 'gable', roofCover: r() < .6 ? 'slate' : 'shingle', roofColor: pick([SLATE, '#57524c', '#6b4b40', '#4f5752'], r()), slope: .62, overhang: .4 } : { ...look, ...flat(GRAVEL), parapet: .5, ...storiesOf(h, 3.3) };
    }
    function oldMontreal(b, r, h) {
        const shop = fronts.hasShop(b) || r() < .6, s = block(b, 4) * .5 + r() * .5, color = pick(LIMESTONE, s), front = fronts.of(b)[0], tall = h > 14.5;
        const side = { style: 'rubble', color: pick(LIMESTONE, r()), shop: false }, look = { color, shop, door: false, ...flat(pick([TAR, GRAVEL], r())), wall: i => fronts.of(b).some(f => f.i === i) ? null : side };
        if (/199|20\d\d/.test(b.T?.start_date || '')) return { ...look, style: 'condo', color: '#8b8a86', ...storiesOf(h, 3.4) };
        if (r() < .12) return { ...look, style: 'plexArch', color: pick(RED, r()), ...storiesOf(h, 3.8), parapet: .8 };
        if (!tall && b.R && b.a < 420) {
            if (r() < .5) return { ...look, style: 'rubble', roof: 'gable', roofCover: 'metal', roofColor: pick(['#74808a', '#8b8f8d', '#7a4b3f', '#5d6468'], r()), slope: .95, overhang: .25, chimney: true, chimneyColor: '#8c8a84', floor: 3.1 };
            return { ...look, style: 'rubble', roof: 'mansard', mansard: { height: 3, inset: 1.3, dormers: 2.8 }, roofCover: 'metal', roofColor: pick(['#76817f', '#5f6569', COPPER], r()), ...storiesOf(h - 3, 3.4) };
        }
        const mansard = front && b.a < 900 && r() < .38;
        return { ...look, style: 'magasin', ...storiesOf(h - (mansard ? 3.2 : 0), 4), parapet: .9, ...(mansard ? { roof: 'mansard', mansard: { height: 3.2, inset: 1.4, dormers: 2.9 }, roofCover: 'slate', roofColor: pick([SLATE, '#5a5d5f', COPPER], r()) } : {}) };
    }
    function midrise(b, r, h, zone) {
        const shop = fronts.hasShop(b), t = r(), k = b.k;
        if (/school|college|university|hospital|public|civic|government|kindergarten/.test(k)) return t < .5 ? { style: 'brick', color: pick([...RED, ...BUFF, ...BROWN], r()), ...storiesOf(h, 3.9), ...flat(GRAVEL) } : { style: t < .7 ? 'beaux' : 'concrete', color: pick(t < .7 ? GRAY : CONCRETE, r()), ...storiesOf(h, 3.9), ...flat(GRAVEL) };
        if (/retail|supermarket|commercial/.test(k) && h < 9) return { style: 'retail', color: pick([...CONCRETE, ...BROWN, ...RED], r()), shop: true, ...flat(MEMBRANE, 'membrane') };
        if (zone === 'downtown' || zone === 'goldenmile' || zone === 'chinatown') {
            if (t < .35) return { style: 'beaux', color: pick([...GRAY, ...LIMESTONE], r()), shop: shop || r() < .5, ...storiesOf(h, 3.9), ...flat(TAR), parapet: .9 };
            if (t < .7) return { style: 'brickArch', color: pick([...RED, ...BROWN, ...BUFF], r()), shop: shop || r() < .4, ...storiesOf(h, 3.8), ...flat(GRAVEL), parapet: .9 };
            return { style: pick(['office', 'precast', 'greenGlass', 'concrete'], r()), color: pick(PANELS, r()), shop: shop || r() < .5, ...storiesOf(h, 3.8), ...flat(GRAVEL) };
        }
        if (zone === 'griffintown' || zone === 'burgundy' && t < .4) return { style: t < .75 ? 'condo' : 'greenGlass', color: pick(['#4d4a48', '#6b4a3e', '#8d8b86', '#7c5545', '#a79e90'], r()), shop, door: false, ...storiesOf(h, 3.1), ...flat(MEMBRANE, 'membrane') };
        // Walk-up apartment blocks and corner buildings of the plex neighborhoods
        if (t < .8) return { style: t < .3 ? 'plexArch' : 'brick', color: pick([...RED, ...BROWN, ...BUFF, ...BUFF], block(b, 5) * .6 + r() * .4), shop, door: false, plex: b.a < 900, ...storiesOf(h, 3.2), ...flat(pick([TAR, GRAVEL, MEMBRANE], r())), parapet: .8 };
        return { style: 'condo', color: pick(['#5a5552', '#7c5545', '#8d8b86', '#a79e90'], r()), shop, door: false, ...storiesOf(h, 3), ...flat(MEMBRANE, 'membrane') };
    }
    function tower(b, r, h, zone) {
        const t = r(), homes = /apartments|residential|dormitory/.test(b.k), slim = b.a < 1500, base = { shop: r() < .5, door: false, ...flat(GRAVEL) };
        if (zone === 'old') return { ...base, style: 'beaux', color: pick(LIMESTONE, r()), ...storiesOf(h, 3.9), parapet: 1.1 };
        if (homes || !/office|hotel|commercial/.test(b.k) && zone !== 'downtown' && slim) {
            if (/griffintown|downtown/.test(zone) && t < .55) return { ...base, style: t < .3 ? 'glass' : 'condo', color: pick(['#5b5f63', '#8d8b86', '#46494c', '#c3c0b8'], r()), ...storiesOf(h, 3) };
            return { ...base, style: 'slab', color: pick([...CONCRETE, ...BROWN, BUFF[2]], r()), ...storiesOf(h, 2.9) };
        }
        if (t < .28) return { ...base, style: 'precast', color: pick(PANELS, r()), ...storiesOf(h, 3.7) };
        if (t < .5) return { ...base, style: 'office', color: pick([...PANELS, ...CONCRETE], r()), ...storiesOf(h, 3.7) };
        if (t < .66) return { ...base, style: 'bronze', color: '#3a3632', ...storiesOf(h, 3.8) };
        if (t < .84) return { ...base, style: 'greenGlass', color: '#7f9896', ...storiesOf(h, 3.9) };
        return { ...base, style: 'glass', color: '#93a3ad', ...storiesOf(h, 3.8) };
    }
    /** Building parts belong to the modeled downtown towers; one seed per tower keeps its pieces alike. */
    function part(b, r, h) {
        const s = block({ p: [Math.round(b.p[0] / 60) * 60, Math.round(b.p[1] / 60) * 60] }, 6), m = b.T?.['building:material'], color = b.T?.['building:colour'];
        if (m === 'brick' || m === 'bricks') return { style: 'brick', color: color || pick([...RED, ...BROWN], s), ...flat(GRAVEL) };
        if (m === 'glass') return { style: s < .5 ? 'glass' : 'greenGlass', color: color || '#8fa1a8', ...flat(GRAVEL) };
        if (m === 'copper') return { style: 'blank', color: COPPER, roofColor: COPPER, roofCover: 'copper' };
        if (h < 6 && b.a < 150) return { style: 'blank', color: color || '#8f9090', ...flat(GRAVEL) };
        return { style: s < .3 ? 'precast' : s < .55 ? 'office' : s < .8 ? 'glass' : 'slab', color: color || pick(PANELS, s * 7 % 1), ...storiesOf(Math.max(3, b.t - b.y), 3.7), ...flat(GRAVEL) };
    }
    function church(b, r, h) {
        const stone = r() < .72; b.church = true;
        return { style: 'lancet', color: stone ? pick(GRAY, r()) : pick(RED, r()), door: false, shop: false, floor: Math.max(7, h * .72), roof: b.R ? 'gable' : 'flat', slope: .85, overhang: .3, roofCover: b.R ? r() < .5 ? 'copper' : 'slate' : 'membrane', roofColor: b.R ? r() < .5 ? COPPER : SLATE : '#77746d', chimney: false, units: false };
    }
}
