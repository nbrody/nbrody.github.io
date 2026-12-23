/** McHenry–Hahn pedestrian bridge, positioned from OSM way 205518846. */
import * as THREE from 'three';

const DATUM = { lat: 36.9954384, lon: -122.0588675 };
const point = (lat, lon) => ({
    x: (lon - DATUM.lon) * 111000 * Math.cos(DATUM.lat * Math.PI / 180),
    z: (DATUM.lat - lat) * 111000
});
export const BRIDGE_START = Object.freeze(point(36.9961369, -122.0578545));
export const BRIDGE_END = Object.freeze(point(36.9960113, -122.0575898));
export const BRIDGE_WIDTH = 3.2;
const DX = BRIDGE_END.x - BRIDGE_START.x, DZ = BRIDGE_END.z - BRIDGE_START.z;
const LENGTH = Math.hypot(DX, DZ), UX = DX / LENGTH, UZ = DZ / LENGTH;
const NX = -UZ, NZ = UX;
const smooth = t => t * t * (3 - 2 * t);

function coordinates(x, z) {
    const rx = x - BRIDGE_START.x, rz = z - BRIDGE_START.z;
    return { along: rx * UX + rz * UZ, across: rx * NX + rz * NZ };
}

/** Locally interpret the ravine omitted by the coarse regional elevation grid. */
export function bridgeRavineDepth(x, z) {
    const { along, across } = coordinates(x, z);
    const t = along / LENGTH;
    if (t <= 0 || t >= 1 || Math.abs(across) >= 24) return 0;
    const alongWeight = Math.sin(Math.PI * t) ** 2;
    const crossWeight = smooth(1 - Math.abs(across) / 24);
    return 3.2 * alongWeight * crossWeight;
}

/** Make the deck height sampler from the rendered terrain at the two landings. */
export function bridgeSurfaceSampler(terrainHeight) {
    const startY = terrainHeight(BRIDGE_START.x, BRIDGE_START.z) + .06;
    const endY = terrainHeight(BRIDGE_END.x, BRIDGE_END.z) + .06;
    return (x, z) => {
        const { along, across } = coordinates(x, z);
        if (along < -1e-6 || along > LENGTH + 1e-6 || Math.abs(across) > BRIDGE_WIDTH / 2) return null;
        return THREE.MathUtils.lerp(startY, endY, THREE.MathUtils.clamp(along / LENGTH, 0, 1));
    };
}

/** Wood deck, three horizontal guardboards, closely spaced posts and lamps.
 * Height is local to the campus group, as is terrainHeight. */
export function createMcHenryBridge(terrainHeight) {
    const surfaceAt = bridgeSurfaceSampler(terrainHeight);
    const startY = surfaceAt(BRIDGE_START.x, BRIDGE_START.z);
    const endY = surfaceAt(BRIDGE_END.x, BRIDGE_END.z);
    const slope = (endY - startY) / LENGTH;
    const pitch = Math.atan(slope), cosine = Math.cos(pitch);
    const group = new THREE.Group();
    group.name = 'McHenry–Hahn bridge';
    group.userData = { name: 'McHenry–Hahn Bridge', type: 'landmark', isInteractable: true,
        description: 'A wooded pedestrian bridge between McHenry Library and Hahn Student Services, near Lot 101.' };
    group.position.set((BRIDGE_START.x + BRIDGE_END.x) / 2, (startY + endY) / 2, (BRIDGE_START.z + BRIDGE_END.z) / 2);
    group.rotation.y = -Math.atan2(DZ, DX);

    const wood = new THREE.MeshStandardMaterial({ color: 0x645247, roughness: .95 });
    const rail = new THREE.MeshStandardMaterial({ color: 0x59483c, roughness: .94 });
    const light = new THREE.MeshStandardMaterial({ color: 0x514e46, roughness: .9 });
    // The rotated slab's top plane equals the sampled sloping surface.
    const deck = new THREE.Mesh(new THREE.BoxGeometry(LENGTH / cosine, .22, BRIDGE_WIDTH), wood);
    deck.position.y = -.11 / cosine; deck.rotation.z = pitch; deck.name = 'Bridge deck';
    deck.receiveShadow = true; group.add(deck);

    // Fine cross-plank seams are decorative and not individual colliders.
    const plankCount = Math.floor(LENGTH / .34);
    const seams = new THREE.InstancedMesh(new THREE.BoxGeometry(.018, .008, BRIDGE_WIDTH - .14), rail, plankCount);
    seams.name = 'Bridge plank seams'; seams.userData.noCollision = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < plankCount; i++) {
        const x = -LENGTH / 2 + (i + .5) * LENGTH / plankCount;
        dummy.position.set(x, slope * x + .006, 0); dummy.rotation.set(0, 0, pitch); dummy.updateMatrix();
        seams.setMatrixAt(i, dummy.matrix);
    }
    seams.instanceMatrix.needsUpdate = true; group.add(seams);

    for (const side of [-1, 1]) {
        const z = side * (BRIDGE_WIDTH / 2 - .09);
        const postCount = Math.ceil(LENGTH / 1.8) + 1;
        const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.14, 1.15, .14), rail, postCount);
        posts.name = 'Bridge guard posts';
        for (let i = 0; i < postCount; i++) {
            const x = -LENGTH / 2 + i * LENGTH / (postCount - 1);
            dummy.position.set(x, slope * x + .575, z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); posts.setMatrixAt(i, dummy.matrix);
        }
        posts.instanceMatrix.needsUpdate = true; group.add(posts);
        for (const height of [.27, .55, .82, 1.12]) {
            const beam = new THREE.Mesh(new THREE.BoxGeometry(LENGTH / cosine, height === 1.12 ? .16 : .13, .12), rail);
            beam.position.set(0, height, z); beam.rotation.z = pitch; group.add(beam);
        }
    }

    // Simple dark timber supports follow the measured ground beneath the deck.
    for (const t of [.17, .5, .83]) {
        const x = THREE.MathUtils.lerp(BRIDGE_START.x, BRIDGE_END.x, t);
        const z = THREE.MathUtils.lerp(BRIDGE_START.z, BRIDGE_END.z, t);
        const ground = terrainHeight(x, z), top = surfaceAt(x, z) - .22;
        if (top - ground <= .12) continue;
        for (const side of [-1, 1]) {
            const pier = new THREE.Mesh(new THREE.BoxGeometry(.22, top - ground, .22), rail);
            pier.position.set((t - .5) * LENGTH, (top + ground) / 2 - group.position.y, side * (BRIDGE_WIDTH / 2 - .32));
            group.add(pier);
        }
    }
    for (const t of [.12, .88]) {
        const x = (t - .5) * LENGTH, z = -BRIDGE_WIDTH / 2 - .2;
        const post = new THREE.Mesh(new THREE.BoxGeometry(.09, 3, .09), light);
        post.position.set(x, slope * x + 1.5, z); group.add(post);
        const head = new THREE.Mesh(new THREE.BoxGeometry(.4, .12, .22), light);
        head.position.set(x, slope * x + 3, z + .15); group.add(head);
    }
    return { group, surfaceAt };
}
