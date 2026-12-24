export function regionAt(regions, x, z) {
    return regions.find(r => r.boxes.some(([a, b, c, d]) => x >= a && x < c && z >= b && z < d));
}

function distance(region, x, z) {
    return Math.min(...region.boxes.map(([a, b, c, d]) =>
        Math.hypot(Math.max(0, a - x, x - c), Math.max(0, b - z, z - d))));
}

// Share an in-flight request between a walking approach and an Atlas jump.
// Keep visited regions until the city is disposed, including their collision data.
export class RegionStream {
    constructor(regions, load) {
        this.regions = regions;
        this.load = load;
        this.loaded = new Set();
        this.pending = new Map();
        this.retryAfter = new Map();
    }

    ensure(x, z) {
        return this.request(regionAt(this.regions, x, z));
    }

    request(region) {
        const id = region.id;
        if (this.loaded.has(id)) return Promise.resolve();
        if (!this.pending.has(id)) {
            const task = this.load(region).then(() => {
                this.loaded.add(id);
                this.retryAfter.delete(id);
            }).finally(() => this.pending.delete(id));
            this.pending.set(id, task);
        }
        return this.pending.get(id);
    }

    approach(x, z) {
        const now = performance.now();
        if (now < this.nextCheck) return;
        this.nextCheck = now + 150;
        // Start one neighbor at a time. A new arrival takes priority over speculation.
        const here = regionAt(this.regions, x, z);
        if (this.pending.size && (this.loaded.has(here.id) || this.pending.has(here.id))) return;
        let next, nearest = 450;
        for (const region of this.regions) {
            if (this.loaded.has(region.id) || this.retryAfter.get(region.id) > now) continue;
            const d = distance(region, x, z);
            if (d < nearest || region === here) { next = region; nearest = d; }
        }
        if (next) this.request(next).catch(error => {
            this.retryAfter.set(next.id, performance.now() + 5000);
            console.warn('Could not stream ' + next.id, error);
        });
    }
}
