import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ChicagoTerrain, CHICAGO_CENTER, gpsToLocal, localToGps, getElevation, lakeShoreX, LAKE_LEVEL } from '../js/chicago/chicagoTerrain.js';
import { MillenniumPark, PARK_FEATURES } from '../js/chicago/millenniumPark.js';
import { Player } from '../js/player.js';
import { destinationFor } from '../js/destinations.js';

const context = new Proxy({ measureText: text => ({ width: String(text).length * 12 }) },
    { get: (object, key) => object[key] || (() => {}) });
const prompt = { classList: { add() {}, remove() {} }, querySelector() { return null; } };
globalThis.document = { createElement: () => ({ getContext: () => context }),
    getElementById: () => prompt, addEventListener() {} };

const load = async (id = 'chicago') => {
    const { readFileSync } = await import('node:fs'), { gunzipSync } = await import('node:zlib'), { Frame, HeightField, decodeHeights } = await import('../js/city/data.js');
    const at = f => new URL(`../assets/cities/${id}/` + f, import.meta.url), gz = f => { const b = gunzipSync(readFileSync(at(f))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
    const meta = JSON.parse(readFileSync(at('meta.json'), 'utf8')), H = meta.height;
    return { frame: new Frame(meta), doc: JSON.parse(new TextDecoder().decode(gz('features.json'))), field: new HeightField(decodeHeights(gz('height.bin'), H.cols, H.rows, H.scale, H.offset), H.cols, H.rows, H.cell, meta.bounds.x0, meta.bounds.z0) };
};

test('the Chicago city has land, river and lake where they belong, and leaves room for its landmarks', async () => {
    const { frame, field, doc } = await load(), { default: sites } = await import('../js/cities/chicago/sites.js'), { decodeLine, pointInRing } = await import('../js/city/data.js');
    const h = (lat, lon) => { const p = frame.toLocal(lat, lon); return field.at(p.x, p.z); };
    assert(h(41.8827, -87.6233) > 3 && h(41.8876, -87.6290) < 0 && h(41.8800, -87.6050) < 0);
    const gap = (q, x, z) => { let d = pointInRing(q, x, z) ? 0 : Infinity; for (let i = 0; i < q.length; i += 2) { const j = (i + 2) % q.length, u = q[j] - q[i], v = q[j + 1] - q[i + 1], t = Math.max(0, Math.min(1, ((x - q[i]) * u + (z - q[i + 1]) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(q[i] + u * t - x, q[i + 1] + v * t - z)); } return d; };
    // Every mapped building that a model replaces is still in the map, and sits where the model stands.
    const { sectors } = await import('../js/cities/chicago/sectors.js'), maps = new Map(); for (const s of sectors) { const m = await load(s.id); m.ids = new Map([...m.doc.buildings.map(b => [b.i, b]), ...m.doc.water.map(w => [w.i, w]), ...m.doc.roads.map(r => ['w' + r.i, r])]); maps.set(s, m); }
    for (const [name, site] of Object.entries(sites)) {
        const home = [...maps].find(([s, m]) => { const p = m.frame.toLocal(...site.at); return s.boxes.some(([x0, z0, x1, z1]) => p.x + s.x >= x0 && p.x + s.x < x1 && p.z + s.z >= z0 && p.z + s.z < z1); }); assert(home, `${name} is off the map`);
        const p = home[1].frame.toLocal(...site.at); for (const id of site.replaces || []) { const b = home[1].ids.get(id); assert(b, `${name} replaces ${id}, which is not in ${home[0].id}`); const q = decodeLine(b.p); assert(gap(q, p.x, p.z) < (name === 'navyPier' ? 900 : 170), `${name} is ${gap(q, p.x, p.z)} m from ${id}`); }
    }
    for (const id of ['millenniumPark', 'chicagoAthletic', 'ovenGrinder', 'wrigleyField', 'uchicago', 'northwestern']) assert.equal(destinationFor(id).location.hasContent, true);
});

test('Chicago train tracks join into long lines', async () => {
    const { chains } = await import('../js/cities/chicago/landmarks/rails.js'), { decodeLine } = await import('../js/city/data.js'), { doc } = await load();
    const pieces = doc.lines.filter(l => l.k === 'subway' && !l.u && !l.sv).map(l => ({ ...l, q: decodeLine(l.p) })), len = q => { let L = 0; for (let i = 0; i + 3 < q.length; i += 2) L += Math.hypot(q[i + 2] - q[i], q[i + 3] - q[i + 1]); return L; };
    const all = chains(pieces); assert.equal(all.reduce((n, c) => n + c.length, 0), pieces.length); assert(Math.max(...all.map(c => c.reduce((n, { t }) => n + len(t.q), 0))) > 2500);
    // each piece starts where the one before it ends
    for (const c of all) for (let i = 1; i < c.length; i++) { const end = ({ t: { q }, reverse }, last) => last !== reverse ? [q[q.length - 2], q[q.length - 1]] : [q[0], q[1]], a = end(c[i - 1], true), b = end(c[i], false); assert(Math.hypot(a[0] - b[0], a[1] - b[1]) < .5); }
});

test('both Chicago venues can be entered, walked through and left', async () => {
    const { INTERIORS } = await import('../js/interiors/index.js');
    const paint = new Proxy({ measureText: t => ({ width: String(t).length * 9 }), createLinearGradient: () => ({ addColorStop() {} }) }, { get: (o, k) => o[k] || (() => {}), set: () => true }), saved = document.createElement; document.createElement = () => ({ getContext: () => paint });
    try {
        for (const [id, routes] of Object.entries({
            chicagoAthletic: [[[0, 11], [0, -10.5], [-5, -10.5], [-12, -10.6]], [[0, -10.5], [5, -10.4]], [[0, -10.5], [0, -14.5]], [[0, 3], [5, 1.6]], [[0, 11], [0, 12.6]]],
            ovenGrinder: [[[0, 8.3], [0, 5.4], [1.9, 4.2], [2.1, -5.8]], [[0, 5.4], [-2.1, 4], [-2.1, -5.8]]]
        })) {
            const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group); const room = new INTERIORS[id](group); await room.generate(); scene.updateMatrixWorld(true);
            const notes = room.getInteractables(); assert.equal(notes.filter(o => o.userData.exitInterior).length, 1); assert(notes.length > 5 && notes.every(o => o.userData.name));
            group.traverse(o => { if (o.isMesh) assert(o.geometry.attributes.position.array.every(Number.isFinite), id); });
            const player = new Player(new THREE.PerspectiveCamera(), {}, { inInterior: true, interiorContent: room }, group);
            for (const route of routes) for (let i = 0; i + 1 < route.length; i++) { const [ax, az] = route[i], [bx, bz] = route[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) * 3); for (let j = 0; j < n; j++) { const at = t => [ax + (bx - ax) * t, az + (bz - az) * t], [x, z] = at(j / n), [u, v] = at((j + 1) / n); player.localPosition.set(x, room.getTerrainHeight(x, z) + player.eyeHeight, z); assert(!player.checkObjectCollision(u, v).blocked, `${id} is blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`); } }
            // nobody can walk out through a wall
            const s = room.getSpawnPoint(); player.localPosition.set(s.x, room.getTerrainHeight(s.x, s.z) + player.eyeHeight, s.z); player.localPosition.x = id === 'ovenGrinder' ? 0 : 5.9; if (id !== 'ovenGrinder') assert(player.checkObjectCollision(7.5, s.z).blocked);
        }
    } finally { document.createElement = saved; }
});

test('the original Millennium Park module uses the offline terrain grid', async () => {
    const elevation = getElevation(CHICAGO_CENTER.lat, CHICAGO_CENTER.lon);
    assert(elevation > 170 && elevation < 200);
    const position = gpsToLocal(41.8835322, -87.6218916);
    assert(position.x > 110 && position.x < 130 && position.z < -90);
    const roundTrip = localToGps(position.x, position.z);
    assert(Math.abs(roundTrip.lat - 41.8835322) < 1e-8 && Math.abs(roundTrip.lon + 87.6218916) < 1e-8);
    const scene = new THREE.Scene(), terrain = new ChicagoTerrain(scene);
    await terrain.generate();
    assert.equal(terrain.getElevationAtLocal(0, 0), elevation);
    assert(Math.abs(terrain.terrainMesh.geometry.attributes.position.getZ(64 * 129 + 64) - elevation) < .001);
    assert(terrain.lakeMesh && terrain.lakeMesh.position.y === LAKE_LEVEL);
    assert(lakeShoreX(100) > 500 && lakeShoreX(100) < 650, 'Monroe Harbor shoreline is mapped east of the park');
    assert.equal(terrain.getElevationAtLocal(lakeShoreX(100) + 50, 100), LAKE_LEVEL - 2);
    terrain.lakeMesh.updateMatrixWorld(true);
    for (const z of [-1000, 100, 2000]) {
        const hit = x => new THREE.Raycaster(new THREE.Vector3(x, LAKE_LEVEL + 50, z), new THREE.Vector3(0, -1, 0)).intersectObject(terrain.lakeMesh).length > 0;
        assert(hit(lakeShoreX(z) + 200), 'lake should appear east of its shoreline');
        assert(!hit(lakeShoreX(z) - 200), 'lake should not cover land west of its shoreline');
    }
    assert(getElevation(42.2, -88) > 150, 'edge fallback must not fall to sea level');
    terrain.dispose();
});

test('landmarks retain mapped positions and arrival has a clear walking approach', async () => {
    const scene = new THREE.Scene(), group = new THREE.Group(), camera = new THREE.PerspectiveCamera();
    scene.add(group); const park = new MillenniumPark(group); await park.generate(); scene.updateMatrixWorld(true);
    for (const [name, key] of [['Crown Fountain', 'crownFountain'], ['Jay Pritzker Pavilion', 'pavilion'], ['Wrigley Square', 'wrigleySquare']]) {
        const object = group.getObjectByName(name), expected = gpsToLocal(PARK_FEATURES[key].lat, PARK_FEATURES[key].lon);
        assert(object?.userData.isInteractable);
        assert(Math.abs(object.position.x - expected.x) < .001 && Math.abs(object.position.z - expected.z) < .001);
    }
    assert(group.getObjectByName('Cloud Gate sculpture'));
    const world = { hideInfoCard() {} }, player = new Player(camera, {}, world, group);
    player.setTerrainFunction(() => park.getTerrainHeight());
    player.placeOnTerrain(0, 27); player.yaw = 0; player.enable(); player.keys.forward = true;
    for (let i = 0; i < 80; i++) player.update(.02);
    assert(player.localPosition.z < 21, `arrival path is blocked at ${player.localPosition.z}`);
    assert(player.localPosition.y - player.eyeHeight >= -.01);
    park.dispose();
});

test('ground queries beyond the constructed park follow regional terrain', () => {
    const terrain = (x, z) => x > 600 ? 7 + z / 100 : 0;
    const park = new MillenniumPark(new THREE.Group(), terrain);
    assert.equal(park.getTerrainHeight(0, 27), 0);
    assert.equal(park.getTerrainHeight(800, 100), 8);
    park.dispose();
});

test('routes from the arrival area reach the fountain and pavilion without wall collisions', async () => {
    const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
    const park = new MillenniumPark(group); await park.generate(); scene.updateMatrixWorld(true);
    const player = new Player(new THREE.PerspectiveCamera(), {}, {}, group);
    player.setTerrainFunction((x, z) => park.getTerrainHeight(x, z));
    // End outside each landmark's solid sculpture or stage footprint.
    for (const route of [[[0, 27], [-34, 60], [-34, 82]], [[0, 27], [20, 27], [20, -70], [100, -70]]]) {
        for (let i = 0; i < route.length - 1; i++) {
            const [ax, az] = route[i], [bx, bz] = route[i + 1];
            const steps = Math.ceil(Math.hypot(bx - ax, bz - az));
            for (let j = 0; j < steps; j++) {
                const t = j / steps, next = (j + 1) / steps;
                const x = THREE.MathUtils.lerp(ax, bx, t), z = THREE.MathUtils.lerp(az, bz, t);
                player.localPosition.set(x, park.getTerrainHeight(x, z) + player.eyeHeight, z);
                const hit = player.checkObjectCollision(THREE.MathUtils.lerp(ax, bx, next), THREE.MathUtils.lerp(az, bz, next));
                assert(!hit.blocked, `blocked at ${x}, ${z} by ${hit.hitObject?.name}`);
            }
        }
    }
    park.dispose();
});
