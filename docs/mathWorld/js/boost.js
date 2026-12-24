/**
 * Triple-click boost: while flying, click a place three times and be carried there. Works on what you see in the world,
 * and on the Atlas map for places inside the area that is loaded. main.js, atlas.js and mobileControls.js call it.
 */
import * as THREE from 'three';

/** Counts quick clicks. add() returns the first click of the group when the third one arrives. */
export class TripleClick {
    constructor(gap = 450) { this.gap = gap; this.list = []; }
    add(click, now = performance.now()) {
        const last = this.list.at(-1); if (last && now - last.now > this.gap) this.list = [];
        this.list.push({ ...click, now }); if (this.list.length < 3) return null; const first = this.list[0]; this.list = []; return first;
    }
    clear() { this.list = []; }
}

/**
 * First thing a ray meets in a city made of heights rather than meshes. `city` offers ground(x, z), roof(x, z) (the top
 * of a solid building, or -Infinity), deck(x, z, maxY) (thin platforms) and wall(ax, az, bx, bz, y).
 * Returns { x, y, z } to stand on, or null for the sky.
 */
export function aim(city, from, dir, reach = 14000) {
    let s = 0, x = from.x, y = from.y, z = from.z, px = x, py = y, pz = z, inside = city.roof(x, z) > y; const flat = Math.hypot(dir.x, dir.z);
    while (s < reach) {
        const h = y - city.ground(x, z), step = h > 90 ? Math.max(3, (h - 80) * .5) : h > 12 ? 1.5 : .5; s += step; px = x; py = y; pz = z; x = from.x + dir.x * s; y = from.y + dir.y * s; z = from.z + dir.z * s;
        const g = city.ground(x, z); if (y <= g) return { x, y: g, z };
        const roof = city.roof(x, z), over = roof > y; if (over && !inside) { if (py >= roof - .05 || flat < .05) return { x, y: roof, z }; return beside(city, px, py, pz, dir); } if (!over) inside = false;
        if (dir.y < 0) { const d = city.deck(x, z, py); if (d > -1e8 && d >= y && d <= py) return { x, y: d, z }; }
        if (city.wall?.(px, pz, x, z, y)) return beside(city, px, py, pz, dir);
    }
    return null;
}
/** The spot in front of a wall, far enough back to see it, on whatever is underfoot there. */
function beside(city, x, y, z, dir) { const l = Math.hypot(dir.x, dir.z) || 1; x -= dir.x / l * 2.4; z -= dir.z / l * 2.4; return { x, y: Math.max(city.ground(x, z), city.deck(x, z, y), Math.min(y, city.roof(x, z))), z }; }

/** Seconds in the air for a distance in meters. */
export const flightTime = d => Math.min(3.6, .75 + .42 * Math.log(1 + d / 18));
/** Extra height the arc needs so that it passes above everything on the way. top(x, z) is the highest thing there. */
export function clearance(a, b, top) {
    const d = Math.hypot(b.x - a.x, b.z - a.z); let lift = Math.min(90, d * .11); const n = Math.min(160, Math.ceil(d / 6));
    for (let i = 1; i < n; i++) { const t = i / n, w = 4 * t * (1 - t); if (w < .3) continue; lift = Math.max(lift, (top(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) + 5 - (a.y + (b.y - a.y) * t)) / w); } return Math.min(lift, 420);
}

export class Boost {
    constructor(mathWorld) { this.game = mathWorld; this.clicks = new TripleClick(); this.flight = null; }
    get player() { return this.game.player; }
    get active() { return !!this.flight; }
    /** May a triple click carry the player away now? Only in the air, outdoors, with nothing else going on. */
    ready() { const p = this.player, g = this.game; return !!p?.enabled && !this.flight && !g.inInterior && !g.vr?.active && !g.atlas?.isActive && !p.isGrounded; }
    /** Click or tap in the world, in window coordinates; `center` aims at the crosshair. */
    click(x, y, center) {
        const first = this.clicks.add({ x, y, center }); if (!first || !this.ready()) return false; const r = this.game.canvas.getBoundingClientRect(), ndc = first.center ? new THREE.Vector2(0, 0) : new THREE.Vector2((first.x - r.left) / r.width * 2 - 1, 1 - (first.y - r.top) / r.height * 2);
        const spot = this.look(ndc); if (!spot) { this.game.showLocation('Nothing to land on there'); return false; } this.go(spot); return true;
    }
    /** Heights around the current place in its own coordinates. */
    surroundings() {
        const place = this.game.locationContent, p = this.player, city = place?.city; if (!city) return null; const o = place.group.position, L = f => (x, z, ...a) => f(x + o.x, z + o.z, ...a);
        const roof = L((x, z) => city.buildings.surface(x, z, Infinity) - o.y), ground = L((x, z) => city.field.at(x, z) - o.y), deck = L((x, z, maxY) => city.surfaceAt(x, z, maxY + o.y) - o.y);
        return { ground, roof, deck: (x, z, maxY) => { const d = deck(x, z, maxY); return d > ground(x, z) + .02 ? d : -Infinity; }, top: (x, z) => deck(x, z, Infinity), stand: (x, z, y) => deck(x, z, y),
            wall: (ax, az, bx, bz, y) => { const ys = y + o.y; for (const s of city.solids.idx.cellAt(bx + o.x, bz + o.z)) { if (ys <= s.y0 || ys >= s.y1) continue; if (crosses(ax + o.x, az + o.z, bx + o.x, bz + o.z, s)) return true; } return false; },
            free: (x, z, feet) => { let [X, Z] = city.move(x + o.x, z + o.z, x + o.x + .01, z + o.z, feet + o.y); for (let i = 0; i < 24 && city.vegetation?.blocked(X, Z, .5, feet + o.y) >= 0; i++) { const a = i * 2.4, r = .5 + i * .12; X = x + o.x + r * Math.cos(a); Z = z + o.z + r * Math.sin(a); } return [X - o.x, Z - o.z]; }, inside: (x, z) => city.field.inside(x + o.x, z + o.z, 60), eyeHeight: p.eyeHeight };
    }
    /** What the camera sees at a point of the window, in the place's coordinates. */
    look(ndc) {
        const p = this.player, ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.game.camera); const from = p.locationGroup ? p.locationGroup.worldToLocal(ray.ray.origin.clone()) : ray.ray.origin, dir = ray.ray.direction, city = this.surroundings();
        if (city) { const hit = aim(city, from, dir); return hit && city.inside(hit.x, hit.z) ? hit : null; }
        const bare = { ground: (x, z) => p.getGroundHeight(x, z), roof: () => -Infinity, deck: () => -Infinity }, size = this.game.locationContent?.worldSize, land = aim(bare, from, dir, 4000); ray.far = 3000;
        const hit = ray.intersectObjects(p.getCollidables(), false)[0], near = hit && (!land || hit.distance < Math.hypot(land.x - from.x, land.y - from.y, land.z - from.z)); let spot = land;
        if (near) { const q = p.locationGroup.worldToLocal(hit.point.clone()), n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0); if (n.y > .6) spot = { x: q.x, y: q.y, z: q.z }; else { const l = Math.hypot(dir.x, dir.z) || 1, x = q.x - dir.x / l * 2.4, z = q.z - dir.z / l * 2.4; spot = { x, y: Math.max(p.getGroundHeight(x, z), p.getObjectSurfaceHeight(x, q.y + p.eyeHeight, z, q.y + p.eyeHeight)), z }; } }
        return spot && Number.isFinite(spot.y) && (!size || Math.max(Math.abs(spot.x), Math.abs(spot.z)) < size / 2 - 5) ? spot : null;
    }
    reaches(x, z) { const city = this.surroundings(), size = this.game.locationContent?.worldSize; return city ? city.inside(x, z) : !!size && Math.max(Math.abs(x), Math.abs(z)) < size / 2 - 5; }
    /** From the map: offsets east and south of the current place in meters. False when that is outside the loaded area. */
    toMap(x, z) {
        if (!this.reaches(x, z)) return false; const city = this.surroundings();
        this.go({ x, z, y: city ? city.top(x, z) : this.player.getGroundHeight(x, z) }); return true;
    }
    go(spot) {
        const p = this.player, city = this.surroundings(), a = p.localPosition.clone(); let { x, y, z } = spot; if (city) { [x, z] = city.free(x, z, y); y = Math.max(city.ground(x, z), city.stand(x, z, y + .6)); }
        const b = new THREE.Vector3(x, y + p.eyeHeight, z), d = a.distanceTo(b), still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        this.flight = { a, b, t: 0, T: still ? .01 : flightTime(d), lift: clearance(a, b, city ? city.top : (u, v) => p.getGroundHeight(u, v)), pitch: p.pitch, seen: p.pitch }; p.velocity.set(0, 0, 0); p.isFlying = true; p.isGrounded = false; p.keys.fly = false; p.holdFly = true; this.mark(b, y);
    }
    /** Moves the player along the arc; returns true while it is in charge. */
    update(dt) {
        const f = this.flight; if (!f) return false; const p = this.player; f.t = Math.min(1, f.t + dt / f.T); const s = f.t * f.t * f.t * (f.t * (6 * f.t - 15) + 10); p.localPosition.lerpVectors(f.a, f.b, s); p.localPosition.y += f.lift * 4 * s * (1 - s);
        // Bring the view back up to the horizon near the end, unless the player is looking around.
        if (p.pitch !== f.seen) f.free = true; if (!f.free && f.t > .55) { const k = (f.t - .55) / .45; p.pitch = f.seen = f.pitch + (Math.max(-.12, Math.min(.15, f.pitch)) - f.pitch) * k * k * (3 - 2 * k); }
        if (this.ring) { this.ring.scale.setScalar(1 + .25 * Math.sin(f.t * 22)); this.ring.material.opacity = .85 * (1 - f.t ** 6); }
        if (f.t < 1) return true; this.stop(); p.velocity.set(0, 0, 0); return true;
    }
    stop() { this.flight = null; if (this.ring) { this.ring.removeFromParent(); this.ring.geometry.dispose(); this.ring.material.dispose(); this.ring = null; } }
    /** A ring of light on the spot. */
    mark(b, y) { const g = this.player.locationGroup; if (!g) return; const m = new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide }); if (this.game.locationContent?.city) m.defines = { PLAIN_DEPTH: '' }; const r = this.ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.5, 40), m); r.rotation.x = -Math.PI / 2; r.position.set(b.x, y + .12, b.z); r.userData.noCollision = true; r.renderOrder = 6; g.add(r); }
}
function crosses(ax, az, bx, bz, s) { const side = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px); return side(ax, az, bx, bz, s.ax, s.az) * side(ax, az, bx, bz, s.bx, s.bz) < 0 && side(s.ax, s.az, s.bx, s.bz, ax, az) * side(s.ax, s.az, s.bx, s.bz, bx, bz) < 0; }
