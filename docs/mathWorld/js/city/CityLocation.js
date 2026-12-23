/** One arrival point in a CityWorld. All scenery belongs to the city; this only adapts it to main.js. */
export class CityLocation {
    constructor(group, _terrainFn, world) { this.group = group; this.world = world; this.city = world; }
    async generate() {}
    getTerrainHeight(x, z) { return this.world.field.at(x + this.group.position.x, z + this.group.position.z) - this.group.position.y; }
    getInteractables() { return []; }
    findInteractable(p, yaw) { const g = this.group.position; return this.world.findPlace(p.x + g.x, p.y + g.y, p.z + g.z, yaw); }
    /** Player hooks, in this location's local coordinates. */
    move(x, z, nx, nz, feet) { const g = this.group.position, [a, b] = this.world.move(x + g.x, z + g.z, nx + g.x, nz + g.z, feet + g.y); return [a - g.x, b - g.z]; }
    surfaceHeight(x, z, maxY) { const g = this.group.position; return this.world.surfaceAt(x + g.x, z + g.z, maxY + g.y) - g.y; }
    /** Where a player who arrives at this point stands: the ground, or the deck of a pier. */
    arrivalHeight(x, z) { const g = this.group.position; return this.world.arrivalAt(x + g.x, z + g.z) - g.y; }
    streetAt(p) { const g = this.group.position; return this.world.streetAt(p.x + g.x, p.z + g.z); }
    update(delta, time, eye, camera) { this.world.update(delta, time, eye, camera); }
}
