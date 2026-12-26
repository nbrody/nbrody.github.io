// Run after rebuilding any Chicago section: node devTools/geodata/skyline.mjs
// Collects the tall buildings of every section, so that each can show the others' skyline before they load.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { sectors } from '../../js/cities/chicago/sectors.js';

const base = new URL('../../assets/cities/', import.meta.url), out = {};
for (const s of sectors) {
    const file = new URL(s.id + '/features.json', base); if (!existsSync(file)) { console.log('missing', s.id); continue; }
    const { buildings } = JSON.parse(gunzipSync(readFileSync(file))), low = s.id === 'chicago' ? 42 : 30;
    out[s.id] = buildings.filter(b => !b.hasParts && b.t - (b.m ?? b.y) > 4 && b.t - b.y > low && b.a > 8 && s.boxes.some(([x0, z0, x1, z1]) => { const x = b.p[0] / 10 + s.x, z = b.p[1] / 10 + s.z; return x >= x0 && x < x1 && z >= z0 && z < z1; }))
        .map(({ i, p, y, t, m, k, a, of, use, top, T }) => { const u = {}; for (const n of ['name', 'building:material', 'building:colour']) if (T?.[n]) u[n] = T[n]; return { i, p, y, t, k, a, ...(m && { m }), ...(of && { of, use, top }), ...(Object.keys(u).length && { T: u }) }; });
    console.log(s.id, out[s.id].length);
}
const z = gzipSync(JSON.stringify(out), { level: 9 }); writeFileSync(new URL('chicago/skyline.json', base), z); console.log(z.length >> 10, 'KB');
