/**
 * A real city as one continuous, walkable world. It plays the "region terrain" role in main.js:
 * several destinations share one CityWorld and travelling between them only moves the player.
 * Coordinates: meters, x east, z south, y above sea level, origin from the city's meta.json.
 */
import * as THREE from 'three';
import { Frame, HeightField, decodeHeights, decodeTrees, fetchGz } from './data.js';
import { RegionStream, regionAt } from './regions.js';
import { Ground } from './ground.js';
import { Buildings, inside } from './buildings.js';
import { Vegetation } from './vegetation.js';
import { Water } from './water.js';
import { Decks, Structures } from './structures.js';
import { Furniture } from './furniture.js';
import { Sky } from './sky.js';
import { Solids } from './collision.js';
import { hash, decodeLine, SpatialIndex } from './data.js';
import { Signs, isShop } from './signs.js';
import { People } from './people.js';
import { plainDepth, cityCamera } from './depth.js';

const CREDITS = { us: 'Map data © OpenStreetMap contributors (ODbL) and Overture Maps Foundation. Elevation: USGS 3DEP lidar. Imagery: USDA NAIP. Tree heights: Meta and WRI.', qc: 'Map data © OpenStreetMap contributors (ODbL) and Overture Maps Foundation. Elevation and buildings: NRCan HRDEM lidar. Ground cover and public trees: Ville de Montréal (CC BY 4.0).' };

export class CityWorld {
    constructor(scene, config, { renderer = null, base = `../../assets/cities/${config.id}/`, lowQuality } = {}) {
        this.scene = scene; this.config = config; this.id = config.id; this.renderer = renderer; this.base = new URL(base, import.meta.url).href;
        this.lowQuality = lowQuality ?? !!globalThis.matchMedia?.('(pointer: coarse)').matches; this.root = new THREE.Group(); this.root.name = 'city:' + config.id; this.objects = this.addedObjects = [this.root]; this.time = { value: 0 }; this.updaters = []; this.interactables = []; this.places = []; this.root.visible = false; this.credit = config.credit || CREDITS[config.id === 'montreal' ? 'qc' : 'us']; this.eye = new THREE.Vector3(); this.isCity = true;
    }
    async generate(progress = () => {}, arrival, { background = false } = {}) {
        // An office visitor is already walking while the hidden city builds.
        const yieldFrame = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
        const j = await fetch(this.base + 'meta.json'); if (!j.ok) throw new Error(`No city data for ${this.id}`); const meta = this.meta = await j.json(); this.frame = new Frame(meta); const { x0, z0 } = meta.bounds;
        progress('Loading terrain and streets'); const loader = new THREE.ImageBitmapLoader();
        const regions = this.config.regions;
        const start = arrival ? this.frame.toLocal(arrival.lat, arrival.lon) : { x: 0, z: 0 };
        const initial = regions && regionAt(regions, start.x, start.z);
        const [hb, features, tb, fb, farImg] = await Promise.all([fetchGz(this.base + 'height.bin'), fetchGz(this.base + 'features.json'), this.treeData(initial), fetchGz(this.base + 'far.bin'), loader.loadAsync(this.base + 'far.webp')]);
        if (background) await yieldFrame();
        const doc = this.doc = JSON.parse(new TextDecoder().decode(features)); const H = meta.height; this.field = new HeightField(decodeHeights(hb, H.cols, H.rows, H.scale, H.offset), H.cols, H.rows, H.cell, x0, z0); if (doc.sea) this.openEdges();
        // GPS-anchored models follow the same boundaries as their trees. City-wide
        // builders without an anchor (such as the river) stay shared.
        const marks = this.marks = (this.config.landmarks || []).map(mark => {
            if (!regions || mark.region || mark.citywide || !mark.at) return mark;
            const { x, z } = this.frame.toLocal(...mark.at);
            return { ...mark, region: regionAt(regions, x, z).id };
        });
        this.replaced = new Set(marks.flatMap(m => m.replaces || [])); this.decks = new Decks(); this.solids = new Solids(); this.config.prepare?.(this, doc);
        if (background) await yieldFrame();
        this.sky = new Sky(this); this.root.add(this.sky.group); this.env = this.sky.environment(this.renderer); const { fog, haze } = this.sky.o; this.atmosphere = { color: haze, near: fog[0], far: fog[1] };
        this.ground = new Ground(this); this.root.add(this.ground.group); const tex = new THREE.Texture(farImg); tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.needsUpdate = true; const f = meta.far; this.ground.addBackdrop(decodeHeights(fb, f.n, f.n, f.scale, f.offset), f.n, f.radius, tex, doc.sea); flipV(this.ground.backdrop.geometry);
        if (background) await yieldFrame();
        this.bedTexture = this.bed(); this.water = new Water(this, doc.water, doc.sea); this.root.add(this.water.group);
        if (background) await yieldFrame();
        progress('Raising the buildings'); this.indexStreets(doc.roads); this.buildings = new Buildings(this, doc.buildings); this.root.add(this.buildings.group); for (const p of doc.points) if (isShop(p)) { const b = this.buildings.at(p.x / 10, p.z / 10); if (b) b.shops = (b.shops || 0) + 1; } this.walls();
        if (background) await yieldFrame();
        this.structures = new Structures(this, doc); this.root.add(this.structures.group); this.furniture = new Furniture(this, doc); this.root.add(this.furniture.group); this.people = new People(this, doc.roads); this.root.add(this.people.group);
        if (background) await yieldFrame();
        progress('Planting trees'); this.vegetation = new Vegetation(this, this.prepareTrees(tb, initial)); this.root.add(this.vegetation.group);
        if (background) await yieldFrame();
        this.signs = new Signs(this, doc.points); this.root.add(this.signs.group); this.landmarks = new THREE.Group(); this.landmarks.name = 'landmarks'; this.root.add(this.landmarks);
        await this.buildMarks(marks.filter(m => !m.region), background);
        if (initial) {
            this.stream = new RegionStream(regions, region => this.loadRegion(region));
            if (background) await yieldFrame();
            this.buildings.activate(initial.id);
            await this.buildMarks(marks.filter(m => m.region === initial.id), background);
            this.stream.loaded.add(initial.id);
        }
        for (const p of this.config.places || []) this.addPlace(p); this.config.ready?.(this);
        if (background) await yieldFrame();
        const style = JSON.parse(JSON.stringify(this.config.paint || {})); await this.ground.startWorker(new URL('./paintWorker.js', import.meta.url), { type: 'init', base: this.base, features, meta, style, replaced: [...this.replaced], decals: (this.config.decals?.(this) || []) }); plainDepth(this.root); this.scene.add(this.root); progress('');
    }
    treeData(region) {
        return fetchGz(this.base + (region ? 'regions/' + region.id + '.bin' : 'trees.bin'));
    }
    prepareTrees(bytes, region) {
        if (bytes.byteLength % 8) throw new Error('Invalid city tree data');
        const trees = decodeTrees(bytes, { ...this.meta, trees: bytes.byteLength / 8 });
        return this.config.plant?.(trees, this, region?.id) || trees;
    }
    async buildMarks(marks, stagger = false) {
        for (const m of marks) {
            if (stagger) await new Promise(resolve => setTimeout(resolve, 0));
            if (this.disposed) return;
            try { plainDepth(await this.addLandmark(m)); }
            catch (e) { console.error(`Landmark "${m.name}" failed`, e); }
        }
    }
    async loadRegion(region) {
        const data = await this.treeData(region);
        if (this.disposed) return;
        const trees = this.prepareTrees(data, region);
        this.buildings.activate(region.id);
        await this.buildMarks(this.marks.filter(m => m.region === region.id), true);
        // Bound main-thread work while the player is moving across a boundary.
        for (let i = 0; i < trees.n; i += 8192) {
            if (this.disposed) return;
            const batch = { n: Math.min(8192, trees.n - i) };
            for (const key of ['x', 'z', 'r', 'h', 'sp', 'seed']) batch[key] = trees[key].subarray(i, i + batch.n);
            this.vegetation.append(batch);
            await new Promise(resolve => setTimeout(resolve, 0));
        }
    }
    /** Sea-bed heights (red) and exposure to swell (green: 0 inside harbors, 1 on open beaches) for the water shader. */
    bed() {
        const f = this.field, q = Math.max(1, Math.ceil(Math.max(f.cols, f.rows) / 1400)), w = Math.floor((f.cols - 1) / q) + 1, h = Math.floor((f.rows - 1) / q) + 1, a = new Uint16Array(w * h * 2), H = THREE.DataUtils.toHalfFloat, open = this.exposure();
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 2; a[k] = H(f.h[j * q * f.cols + i * q]); a[k + 1] = H(open ? open(i * q, j * q) : 1); }
        const t = new THREE.DataTexture(a, w, h, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
    }
    /** The sea bed must not rise toward the edge of the map (the elevation filter pads with zeros there). */
    openEdges() {
        const { h, cols, rows } = this.field, n = 40, fix = (at, inward) => { const deep = h[at + inward * n]; if (deep < -1) for (let k = 0; k < n; k++) { const i = at + inward * k; if (h[i] < .6 && h[i] > deep) h[i] = deep; } };
        for (let i = 0; i < cols; i++) { fix(i, cols); fix((rows - 1) * cols + i, -cols); } for (let j = 0; j < rows; j++) { fix(j * cols, 1); fix(j * cols + cols - 1, -1); }
    }
    /** How much open water each near-shore cell sees, by casting 16 rays 900 m across the water. */
    exposure() {
        if (!this.doc?.sea) return null; const f = this.field, c = f.cell ?? (f.x1 - f.x0) / (f.cols - 1), g = Math.max(1, Math.round(24 / c)), w = Math.ceil(f.cols / g) + 1, h = Math.ceil(f.rows / g) + 1, e = new Float32Array(w * h).fill(1), st = Math.max(1, 6 / c), n = Math.ceil(900 / (st * c)), dirs = Array.from({ length: 16 }, (_, k) => [Math.cos(k * Math.PI / 8) * st, Math.sin(k * Math.PI / 8) * st]);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
            const x = i * g, z = j * g; if (x >= f.cols || z >= f.rows) continue; const b = f.h[z * f.cols + x]; if (b > .5 || b < -8) continue; let free = 0;
            for (const [dx, dz] of dirs) { let k = 1, clear = 1; for (; k <= n; k++) { const X = Math.round(x + dx * k), Z = Math.round(z + dz * k); if (X < 0 || Z < 0 || X >= f.cols || Z >= f.rows) break; if (f.h[Z * f.cols + X] > .4) { if (k * st * c < 14) continue; clear = 0; break; } } free += clear; }
            const v = Math.max(0, Math.min(1, (free / 16 - .16) / .2)); e[j * w + i] = v * v * (3 - 2 * v);
        }
        return (i, j) => { const x = i / g, z = j / g, a = x | 0, b = z | 0, u = x - a, v = z - b, k = b * w + a; return (e[k] * (1 - u) + (e[k + 1] ?? 1) * u) * (1 - v) + ((e[k + w] ?? 1) * (1 - u) + (e[k + w + 1] ?? 1) * u) * v; };
    }
    /** Streets people face: everything but service lanes and footpaths. */
    indexStreets(roads) { this.streets = new SpatialIndex(32); for (const r of roads) if (/^(primary|secondary|tertiary|residential|unclassified|living_street|pedestrian)/.test(r.c) && !r.u) { const q = { r, q: decodeLine(r.p) }; this.streets.addLine(q, q.q, 1); } }
    /** The street a wall at (x,z) with outward normal (nx,nz) looks onto: {d, r, main}, or null. */
    streetInFront(x, z, nx, nz, reach = 15) { let best = null; for (const s of this.streets.query(x - 26, z - 26, x + 26, z + 26)) for (let i = 0; i + 3 < s.q.length; i += 2) { const dx = s.q[i + 2] - s.q[i], dz = s.q[i + 3] - s.q[i + 1], L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s.q[i]) * dx + (z - s.q[i + 1]) * dz) / L)), px = s.q[i] + dx * t - x, pz = s.q[i + 1] + dz * t - z, c = Math.hypot(px, pz), d = c - s.r.w / 2; if (d > reach || (px * nx + pz * nz) / (c || 1) < .72) continue; if (!best || d < best.d) best = { d, r: s.r, main: /primary|secondary|tertiary|pedestrian/.test(s.r.c) }; } return best; }
    walls() { for (const b of this.buildings.list) { if (b.gone) continue; if (b.k === 'roof' || b.k === 'carport' || b.solid === false && b.hasParts) continue; const lo = b.m ?? b.y - 3, hi = b.t; for (const p of [b.p, ...b.h]) this.solids.ring(p, lo, hi); } }
    /** Everything an authored model needs to sit correctly in the city. */
    async addLandmark(m) {
        const at = m.at ? this.frame.toLocal(m.at[0], m.at[1]) : { x: 0, z: 0 }, g = new THREE.Group(); g.name = m.name; const y = m.y ?? this.field.at(at.x, at.z); g.position.set(at.x, y, at.z); g.rotation.y = -(m.heading || 0) * Math.PI / 180; const kit = { THREE, world: this, group: g, field: this.field, solids: this.solids, decks: this.decks, footprint: id => this.buildings.byId.get(id), origin: { x: at.x, y, z: at.z } };
        const out = await m.build?.(kit); if (out?.isObject3D && out !== g) g.add(out); if (out?.update) this.updaters.push(out.update); else if (typeof out === 'function') this.updaters.push(out); g.traverse(o => { if (o.isMesh) { o.userData.noCollision = true; if (o.castShadow === false && !m.noShadow) o.castShadow = o.receiveShadow = true; } });
        this.landmarks.add(g); g.updateMatrixWorld(true); if (m.description) this.addPlace({ ...m, x: at.x, z: at.z, y, object: g }); return g;
    }
    /** An information point: shown when the player is within `radius` meters and roughly facing it. */
    addPlace(p) { const q = p.x === undefined ? { ...p, ...this.frame.toLocal(...(p.at || [p.lat, p.lon])) } : { ...p }; q.y ??= this.field.at(q.x, q.z); q.radius ??= 14; const proxy = p.object || new THREE.Object3D(); proxy.userData = { ...proxy.userData, isInteractable: true, name: p.name, description: p.description, type: p.type || 'landmark', interactionType: p.verb || 'Read about', interiorId: p.interiorId, onInteract: p.onInteract }; q.proxy = proxy; this.places.push(q); return q; }
    findPlace(x, y, z, yaw) { let best = null, bs = 1e9; const fx = -Math.sin(yaw), fz = -Math.cos(yaw); for (const p of this.places) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d > p.radius || Math.abs(y - p.y) > (p.tall ?? 60)) continue; const c = d < 2 ? 1 : (dx * fx + dz * fz) / d; if (c < .5) continue; const s = d / p.radius - c * .4; if (s < bs) { bs = s; best = p.proxy; } } return best; }
    getElevationAtLocal(x, z) { return this.field.at(x, z); }
    /** Highest surface at or below maxY: terrain, decks, roofs, landmark platforms. */
    surfaceAt(x, z, maxY = Infinity) { let y = this.field.at(x, z); y = Math.max(y, this.decks.at(x, z, maxY), this.buildings.surface(x, z, maxY)); for (const t of this.solids.tops.cellAt(x, z)) if (t.y <= maxY && t.y > y && inside({ p: t.p, h: [] }, x, z)) y = t.y; return y; }
    /** Ground to stand on when arriving here. Over water that is the pier deck, elsewhere the terrain (never a bridge or roof overhead). */
    arrivalAt(x, z) { const y = this.field.at(x, z); return y > .5 ? y : this.surfaceAt(x, z); }
    /** Move a walking player with sliding collisions. */
    move(x, z, nx, nz, feet, height = 1.8, r = .38) {
        const d = Math.hypot(nx - x, nz - z), n = Math.min(40, Math.max(1, Math.ceil(d / .3))), sx = (nx - x) / n, sz = (nz - z) / n; if (d > 12) return [nx, nz];          // speed boost flies through
        for (let i = 0; i < n; i++) { let ax = x + sx, az = z + sz; [ax, az] = this.solids.push(ax, az, r, feet + .5, feet + height, x, z); const t = this.vegetation.blocked(ax, az, r, feet); if (t >= 0) { const T = this.vegetation.trees, dx = ax - T.x[t], dz = az - T.z[t], l = Math.hypot(dx, dz) || 1, q = l * (1 + .06 / l); ax = x; az = z; const s = (sx * -dz + sz * dx) / l; ax += -dz / l * s; az += dx / l * s; if (this.vegetation.blocked(ax, az, r, feet) >= 0) { ax = x; az = z; } } x = ax; z = az; } return [x, z];
    }
    streetAt(x, z) { return this.furniture.streetAt(x, z); }
    /** Fill in everything near a point before the player is shown it. */
    async settle(x, z, { timeout = 9000, budget = 30 } = {}) { await this.stream?.ensure(x, z); const eye = this.eye.set(x, this.arrivalAt(x, z) + 1.7, z), t0 = performance.now(); while (performance.now() - t0 < timeout) { this.ground.update(eye); this.buildings.step(eye, budget); if (this.ground.settled && !this.buildings.todo.some(c => Math.hypot(c.x - x, c.z - z) < 900)) break; await new Promise(r => setTimeout(r, 16)); } this.update(0, this.time.value, eye); }
    update(dt, time, eye, camera) { if (camera) this.fitCamera(camera, eye); this.time.value = time; this.eye.copy(eye); this.stream?.approach(eye.x, eye.z); this.ground.update(eye); this.buildings.step(eye, this.lowQuality ? 3 : 5); if (((this.tick = (this.tick || 0) + 1) & 15) === 1) this.buildings.update(eye); this.vegetation.update(eye, time); this.furniture.update(eye, time, dt); this.signs.update(eye); this.people.update(eye, dt); this.sky.update(eye, time); if (this.water.sea) { this.water.sea.position.set(Math.round(eye.x / 100) * 100, 0, Math.round(eye.z / 100) * 100); } for (const f of this.updaters) f(dt, time, eye); }
    gpsToLocal(lat, lon) { return this.frame.toLocal(lat, lon); }
    getElevation(lat, lon) { const p = this.frame.toLocal(lat, lon); return this.field.at(p.x, p.z); }
    /** Keep the camera's clip range right for its height above the city. */
    fitCamera(camera, eye) { cityCamera(camera, Math.max(0, eye.y - this.surfaceAt(eye.x, eye.z, eye.y))); }
    setVisible(v) { this.root.visible = v; if (v) this.scene.environment = this.env; else if (this.scene.environment === this.env) this.scene.environment = null; }
    dispose() {
        this.disposed = true; this.setVisible(false); this.scene.remove(this.root); for (const k of ['ground', 'buildings', 'vegetation', 'water', 'structures', 'furniture', 'signs', 'people', 'sky']) this[k]?.dispose(); this.bedTexture?.dispose(); this.config.dispose?.(this);
        const seen = new Set(); this.landmarks?.traverse(o => { if (o.geometry) seen.add(o.geometry); for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v?.isTexture) seen.add(v); seen.add(m); } if (o.isInstancedMesh) o.dispose(); }); seen.forEach(o => o.dispose()); this.root.clear();
    }
}
function flipV(g) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); uv.needsUpdate = true; }
export { hash };
