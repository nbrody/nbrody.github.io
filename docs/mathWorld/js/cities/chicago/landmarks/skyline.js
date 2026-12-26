/** The other sections' tall buildings, seen from here until those sections load: from Evanston, the Loop is a blue line of towers. */
import { fetchGzJson, decodeLine, hash, rng } from '../../../city/data.js';
import { lookFor } from '../looks.js';
import { sectors } from '../sectors.js';
import { Facades } from '../../santaCruz/kit.js';

const PLACE = { chicago: 'loop', evanston: 'leafy', nearSouth: 'south', hydePark: 'south' }; let data;

export default {
    name: 'Skyline', citywide: true, y: 0, noShadow: true,
    async build({ group, world }) {
        const here = world.config.section; if (!here) return;                 // a single map has no neighbors
        const all = await (data ||= fetchGzJson(new URL('../../../../assets/cities/chicago/skyline.json', import.meta.url)).catch(e => { data = null; throw e; })), parts = [];
        for (const s of sectors) {
            if (s.id === here.id || !all[s.id]) continue; const f = new Facades(world), look = lookFor(PLACE[s.id] || 'north'), dx = s.x - here.x, dz = s.z - here.z, known = f.m.userData.index;
            for (const b of all[s.id]) { const o = look(b, rng(hash(b.i)), world), p = decodeLine(b.p); for (let i = 0; i < p.length; i += 2) { p[i] += dx; p[i + 1] += dz; } f.ring(p, b.m ?? b.y - 2, b.t, { style: known.has(o.style) ? o.style : 'concrete2', color: o.color, seed: rng(hash(b.i))(), plain: false, roof: '#8e8a83' }); }
            const m = f.mesh(); m.castShadow = m.receiveShadow = false; m.name = 'skyline:' + s.id; group.add(m); parts.push([m, sectors.indexOf(s)]);
        }
        const cuts = world.config.cuts;
        return { update() { group.visible = world.ground.backdrop.visible; for (const [m, i] of parts) m.visible = !cuts || cuts[i].z === cuts[i].x; } };
    }
};
