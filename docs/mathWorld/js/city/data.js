/** Loading and decoding of assets/cities/<id> (built by devTools/geodata). */

export async function gunzip(buffer) {
    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).arrayBuffer();
}

async function fetchBuffer(url) {
    let r; for (let i = 1; !r; i++) try { r = await fetch(url); } catch (error) { if (i > 2) throw error; await new Promise(f => setTimeout(f, 600 * i)); } // retry dropped connections
    if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`);
    return r.arrayBuffer();
}
export const fetchGz = async url => gunzip(await fetchBuffer(url));
export const fetchGzJson = async url => JSON.parse(new TextDecoder().decode(await fetchGz(url)));

/** Undo the planar predictor and byte-plane split used by build.py. */
export function decodeHeights(buffer, cols, rows, scale, offset) {
    const b = new Uint8Array(buffer), n = cols * rows, out = new Float32Array(n), q = new Uint16Array(n);
    for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < cols; i++, k++) {
        const d = b[k] << 8 | b[n + k];
        q[k] = d + (i ? q[k - 1] : 0) + (j ? q[k - cols] : 0) - (i && j ? q[k - cols - 1] : 0);
        out[k] = q[k] * scale + offset;
    }
    return out;
}

/** Integer delta ring/line in decimeters -> Float32Array [x0,z0,x1,z1,...] in meters. */
export function decodeLine(p) {
    const out = new Float32Array(p.length); let x = 0, z = 0;
    for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; out[i] = x / 10; out[i + 1] = z / 10; }
    return out;
}
/** The other way round: meters to tenths, each point relative to the last. */
export function encodeLine(q) { const out = []; let x = 0, z = 0; for (let i = 0; i < q.length; i += 2) { const a = Math.round(q[i] * 10), b = Math.round(q[i + 1] * 10); out.push(a - x, b - z); x = a; z = b; } return out; }

export function decodeTrees(buffer, meta) {
    const n = meta.trees, b = new Uint8Array(buffer), { x0, z0 } = meta.bounds, k = meta.treeScale || 8;
    const x = new Float32Array(n), z = new Float32Array(n), h = new Float32Array(n), r = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        x[i] = x0 + (b[i] | b[n + i] << 8) / k; z[i] = z0 + (b[2 * n + i] | b[3 * n + i] << 8) / k;
        h[i] = b[4 * n + i] / 4; r[i] = b[6 * n + i] / 20;
    }
    return { n, x, z, h, r, sp: b.slice(5 * n, 6 * n), seed: b.slice(7 * n, 8 * n) };
}

/** Local frame of a city: x east, z south, both in meters from its origin. */
export class Frame {
    constructor(meta) { this.lat0 = meta.origin.lat; this.lon0 = meta.origin.lon; this.mLat = meta.mPerLat; this.mLon = meta.mPerLon; }
    toLocal(lat, lon) { return { x: (lon - this.lon0) * this.mLon, z: -(lat - this.lat0) * this.mLat }; }
    toGps(x, z) { return { lat: this.lat0 - z / this.mLat, lon: this.lon0 + x / this.mLon }; }
}

/** Height field whose lookup matches the rendered triangles exactly (diagonal from +x to +z corner). */
export class HeightField {
    constructor(h, cols, rows, cell, x0, z0) { Object.assign(this, { h, cols, rows, cell, x0, z0, x1: x0 + (cols - 1) * cell, z1: z0 + (rows - 1) * cell }); }
    inside(x, z, m = 0) { return x >= this.x0 + m && x <= this.x1 - m && z >= this.z0 + m && z <= this.z1 - m; }
    at(x, z) {
        const fx = Math.min(this.cols - 1.0001, Math.max(0, (x - this.x0) / this.cell)), fz = Math.min(this.rows - 1.0001, Math.max(0, (z - this.z0) / this.cell));
        const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * this.cols + i, h = this.h;
        const b = h[k + 1], c = h[k + this.cols];
        return u + v <= 1 ? h[k] + (b - h[k]) * u + (c - h[k]) * v : h[k + this.cols + 1] + (c - h[k + this.cols + 1]) * (1 - u) + (b - h[k + this.cols + 1]) * (1 - v);
    }
    node(i, j) { return this.h[Math.min(this.rows - 1, Math.max(0, j)) * this.cols + Math.min(this.cols - 1, Math.max(0, i))]; }
}

/** Small deterministic generators, so a city looks the same on every visit. */
export function rng(seed) { let a = seed >>> 0 || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

export function pointInRing(p, x, z) {
    let c = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
        if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
    return c;
}
export function ringArea(p) { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a / 2; }

/** Uniform grid of item lists keyed by cell; items are inserted by bounding box. */
export class SpatialIndex {
    constructor(cell) { this.cell = cell; this.map = new Map(); }
    key(i, j) { return (i + 32768) * 65536 + j + 32768; }
    add(item, x0, z0, x1, z1) {
        const c = this.cell;
        for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
            const k = this.key(i, j), a = this.map.get(k); a ? a.push(item) : this.map.set(k, [item]);
        }
    }
    addLine(item, p, pad = 0) {
        let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
        for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); }
        this.add(item, a - pad, b - pad, c + pad, d + pad);
    }
    cellAt(x, z) { return this.map.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell))) || EMPTY; }
    query(x0, z0, x1, z1) {
        const out = new Set(), c = this.cell;
        for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) { const a = this.map.get(this.key(i, j)); if (a) for (const v of a) out.add(v); }
        return out;
    }
}
const EMPTY = [];
