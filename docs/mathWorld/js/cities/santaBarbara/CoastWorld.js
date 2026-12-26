import * as THREE from 'three';
import { CityWorld } from '../../city/CityWorld.js';
import { Frame, fetchGzJson } from '../../city/data.js';
import { distance, owner, sectors, stitch } from './sectors.js';

const WARM = 900, RETAIN = 1900;


// Source maps overlap by hundreds of meters. Assign each footprint and tree to
// one map, but keep street geometry extending through the join for tile painters.
function trim(section, doc, sections) {
    const owns = (x,z) => owner(x + section.x, z + section.z, sections) === section;
    doc.buildings = doc.buildings.filter(b => owns(b.p[0]/10, b.p[1]/10));
    doc.points = doc.points.filter(p => owns(p.x/10, p.z/10));
}

function trimTrees(section, trees) {
    let n = 0;
    const keys = ['x','z','r','h','sp','seed'];
    for (let i = 0; i < trees.n; i++) {
        const x = trees.x[i] + section.x, z = trees.z[i] + section.z;
        if (!section.boxes.some(([a,b,c,d]) => a <= x && x < c && b <= z && z < d)) continue;
        if (n !== i) for (const key of keys) trees[key][n] = trees[key][i];
        n++;
    }
    for (const key of keys) trees[key] = trees[key].subarray(0,n);
    return { ...trees, n };
}

/** One coordinate space and player for the entire coast. Each loaded section
 * still has its own neighborhood stream, detailed paint tiles and collisions. */
export class CoastWorld {
    constructor(scene, options, loaders, sections = sectors, id = 'santaBarbara') {
        this.scene = scene;
        this.options = options;
        this.loaders = loaders;
        this.isCity = true;
        this.id = id;
        this.sections = sections;
        this.owner = (x,z) => owner(x,z,sections);
        this.edgesURL = new URL('../../../assets/cities/' + id + '/coastEdges.bin', import.meta.url);
        this.loaded = new Map();
        this.pending = new Map();
        this.retry = new Map();
        this.field = { at: (x,z) => this.getElevationAtLocal(x,z) };
        this.credit = 'Map data © OpenStreetMap contributors (ODbL), Overture Maps Foundation. Elevation and imagery: USGS, USDA NAIP. Tree heights: Meta and WRI.';
        this.cuts = sections.flatMap(s => s.boxes.map(() => new THREE.Vector4()));
    }
    covers(region) { return this.sections.some(s => region === 'city:' + s.id); }

    async generate(progress, arrival) {
        const { frames, edges } = await fetchGzJson(this.edgesURL);
        this.edges = edges;
        this.frames = new Map(this.sections.map(s => [s, new Frame(frames[s.id])]));
        const p = arrival ? this.gpsToLocal(arrival.lat, arrival.lon) : { x: 0, z: 0 };
        const world = await this.ensure(p.x, p.z, progress);
        this.atmosphere = world.atmosphere;
    }
    gpsToLocal(lat, lon) {
        const center = this.sections.find(s => s.id === this.id);
        const q = this.frames.get(center).toLocal(lat, lon);
        const s = this.owner(q.x + center.x, q.z + center.z);
        const p = this.frames.get(s).toLocal(lat, lon);
        return { x: p.x + s.x, z: p.z + s.z };
    }
    /** Doors out of a room that lead somewhere other than the way in, in the coordinates of the whole coast. */
    get landings() {
        const all = {};
        for (const [s, city] of this.loaded) for (const [id, p] of Object.entries(city.landings || {}))
            all[id] = { ...p, x: p.x + s.x, z: p.z + s.z };
        return all;
    }
    getElevation(lat, lon) {
        const p = this.gpsToLocal(lat, lon);
        return this.getElevationAtLocal(p.x, p.z);
    }
    ensure(x,z,progress) { return this.request(this.owner(x,z), x,z,progress); }
    request(s,x,z,progress) {
        if (this.loaded.has(s)) return Promise.resolve(this.loaded.get(s));
        if (!this.pending.has(s)) {
            const task = this.load(s,x,z,progress).finally(() => this.pending.delete(s));
            this.pending.set(s, task);
        }
        return this.pending.get(s);
    }
    async load(s,x,z,progress) {
        const { default: config } = await this.loaders[s.id]();
        const city = new CityWorld(this.scene, {
            ...config, section: s, cuts: this.cuts,
            prepare: (world, doc) => {
                stitch(world.field, s, this.edges);
                trim(s, doc, this.sections);
                config.prepare?.(world, doc);
            },
            plant: (trees, ...args) => {
                const cut = trimTrees(s, trees);
                return config.plant?.(cut, ...args) || cut;
            }
        }, this.options);
        city.root.position.set(s.x, 0, s.z);
        try {
            await city.generate(progress, this.frames.get(s).toGps(x-s.x, z-s.z));
            if (this.disposed) { city.dispose(); return; }
            city.islands = city.landmarks.getObjectByName('Channel Islands');
            this.loaded.set(s, city);
            return city;
        } catch (error) {
            city.dispose();
            throw error;
        }
    }
    // Keep the player on the loaded side if a slow download hasn't finished.
    at(x,z) {
        const target = this.owner(x,z);
        return this.loaded.has(target) ? target : this.active;
    }
    local(method, x,z, ...args) {
        const s = this.at(x,z);
        return this.loaded.get(s)[method](x-s.x,z-s.z,...args);
    }
    getElevationAtLocal(x,z) { return this.local('getElevationAtLocal',x,z); }
    arrivalAt(x,z) { return this.local('arrivalAt',x,z); }
    surfaceAt(x,z,maxY) { return this.local('surfaceAt',x,z,maxY); }
    streetAt(x,z) { return this.local('streetAt',x,z); }
    findPlace(x,y,z,yaw) {
        const s = this.at(x,z);
        return this.loaded.get(s).findPlace(x-s.x,y,z-s.z,yaw);
    }
    move(x,z,nx,nz,...args) {
        const s = this.owner(nx,nz), world = this.loaded.get(s);
        if (!world || (s !== this.active && !world.ground.visible.size)) return [x,z];
        const [a,b] = world.move(x-s.x,z-s.z,nx-s.x,nz-s.z,...args);
        return [a+s.x,b+s.z];
    }
    async settle(x,z,options) {
        const s = this.owner(x,z);
        this.destination = s;
        try {
            const city = await this.ensure(x,z);
            await city.settle(x-s.x,z-s.z,options);
            this.active = s;
            this.evict(x,z);
            this.show(x,z);
        } finally { this.destination = null; }
    }
    setVisible(v) {
        this.visible = v;
        for (const city of this.loaded.values()) city.root.visible = v && city.inRange;
        this.scene.environment = v ? this.loaded.get(this.active)?.env : null;
    }
    show(x,z) {
        let index = 0;
        for (const s of this.sections) {
            const city = this.loaded.get(s), main = this.active === s;
            const visible = city && (main || (distance(s,x,z) < WARM && city.ground.visible.size));
            for (const box of s.boxes) {
                const cut = this.cuts[index++];
                if (visible) cut.set(...box);
                else cut.set(0,0,0,0);
            }
            if (!city) continue;
            city.inRange = !!visible;
            city.root.visible = this.visible && !!visible;
            city.sky.group.visible = city.ground.backdrop.visible = main;
            if (city.water.sea) city.water.sea.visible = main;
            if (city.islands) city.islands.visible = main;
        }
        if (this.visible) this.scene.environment = this.loaded.get(this.active).env;
    }
    evict(x,z) {
        for (const [s,city] of this.loaded) {
            if (s !== this.active && s !== this.destination && distance(s,x,z) > RETAIN) {
                this.loaded.delete(s);
                city.dispose();
            }
        }
    }
    update(dt,time,eye,camera) {
        const { x,z } = eye, now = performance.now(), target = this.owner(x,z);
        if (this.loaded.get(target)?.ground.visible.size) this.active = target;
        this.evict(x,z);
        for (const s of this.sections) {
            const d = distance(s,x,z), city = this.loaded.get(s);
            if (!city) {
                if ((s === target || d < WARM) && !this.pending.has(s) && !(this.retry.get(s) > now)) {
                    this.request(s,x,z).catch(error => {
                        this.retry.set(s, performance.now()+5000);
                        console.warn('Could not load ' + s.id, error);
                    });
                }
                continue;
            }
            if (d < WARM || s === this.active) {
                city.eye.set(x-s.x,eye.y,z-s.z);
                city.update(dt,time,city.eye,s === this.active ? camera : undefined);
            }
        }
        this.show(x,z);
    }
    dispose() {
        this.disposed = true;
        for (const city of this.loaded.values()) city.dispose();
        this.loaded.clear();
    }
}
