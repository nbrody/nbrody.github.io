/** How Santa Cruz and Felton hand their models to the city engine. */
import { Signs, materials } from './kit.js';

/**
 * Wrap a builder: models work in world meters with y above sea level. A mesh with `userData.near = [x, z, radius]`
 * is drawn only while the walker is inside that circle (parked cars, boats and other small things).
 */
export function landmark(name, replaces, build, size = 1024) {
    return { name, y: 0, noShadow: true, replaces, build(kit) {
        const { group, world } = kit, M = world.scMaterials ||= materials(), signs = new Signs(size); group.position.set(0, 0, 0); group.rotation.y = 0;
        const out = build(kit, M, signs), near = []; signs.meshes(group); group.traverse(m => { if (m.userData.near) near.push(m); }); if (!out?.update && !near.length) return;
        return { update(dt, time, eye) { for (const m of near) { const [x, z, r] = m.userData.near; m.visible = !eye || Math.hypot(eye.x - x, eye.z - z) < r; } out?.update?.(dt, time, eye); } };
    } };
}
