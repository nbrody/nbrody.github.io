/**
 * Walkable connections between McHenry, the arts area, Kerr, Hahn and Quarry.
 * The spine follows the orientation of UCSC's published central-campus
 * walking map. Local alignments are interpreted around simplified buildings.
 */
import * as THREE from 'three';
import { createSign } from '../../devTools/signStudio/signs.js';

const p = (x, z) => Object.freeze({ x, z });
const segment = (name, a, b, { bridge = false, width = 3.4 } = {}) =>
    Object.freeze({ name, a: p(...a), b: p(...b), bridge, width });

// North is -Z; units are metres relative to the McHenry detail tile.
// The bridge coordinates and short approaches are traced from OSM; see refs.
export const CAMPUS_PATHS = Object.freeze([
    segment('Library court', [0, 35], [0, -10], { width: 4.6 }),
    segment('Library west walk', [0, 35], [-46, 35]),
    // The modeled east wing occupies x 10..36, z -47..5; route around it
    // and the raised court lawn instead of drawing a path through the wall.
    segment('Library east walk', [0, 35], [52, 35]),
    segment('Library east walk', [52, 35], [52, -25]),
    segment('McHenry–Hahn approach', [52, -25], [60, -43]),
    segment('McHenry–Hahn approach', [60, -43], [80.6, -82.5]),
    segment('Lot 101 bridge approach', [80.6, -82.5], [89.8, -77.5]),
    segment('Lot 101 bridge', [89.8, -77.5], [113.3, -63.6], { bridge: true }),
    segment('Lot 101 bridge approach', [113.3, -63.6], [135.7, -52.4]),
    segment('Hahn walk', [135.7, -52.4], [137, -43]),
    // The west side of the simplified Hahn building reaches its north side;
    // beyond it, the route follows OSM pedestrian connections and Hahn Road.
    segment('Hahn to Quarry', [135.7, -52.4], [135, -105]),
    segment('Hahn to Quarry', [135, -105], [167, -105]),
    segment('Hahn to Quarry', [167, -105], [173, -142]),
    segment('Hahn to Quarry', [173, -142], [182, -144]),
    segment('Hahn to Quarry', [182, -144], [204, -147]),
    segment('Hahn to Quarry', [204, -147], [218, -160]),
    segment('Hahn to Quarry', [218, -160], [247, -166]),
    segment('Hahn to Quarry', [247, -166], [263, -182]),
    segment('Hahn to Quarry', [263, -182], [266, -190]),
    segment('Hahn to Quarry', [266, -190], [265, -205]),
    segment('Quarry approach', [265, -205], [274, -208]),
    segment('Quarry approach', [274, -208], [270, -221]),
    segment('Quarry approach', [270, -221], [266, -239]),
    segment('Quarry approach', [266, -239], [279, -245]),
    segment('Quarry Plaza', [279, -245], [278, -250], { width: 4.2 }),
    segment('Quarry Plaza', [278, -250], [275, -258], { width: 4.2 }),
    segment('Quarry Plaza', [275, -258], [276, -278], { width: 4.2 }),
    segment('Bay Tree approach', [276, -278], [282, -280], { width: 4.2 }),
    // A second, wooded route links the McHenry side directly to the northern
    // Hahn/Quarry path. It follows the direction of mapped campus footways.
    segment('McHenry woodland walk', [80.6, -82.5], [83, -110]),
    segment('McHenry woodland walk', [83, -110], [93, -124]),
    segment('McHenry woodland walk', [93, -124], [97, -128]),
    segment('McHenry woodland walk', [97, -128], [114, -136]),
    segment('McHenry woodland walk', [114, -136], [141, -135]),
    segment('McHenry woodland walk', [141, -135], [162, -138]),
    segment('McHenry woodland walk', [162, -138], [182, -144]),
    // North-of-library pedestrian spine, interpreted from Steinhart Way.
    segment('Steinhart Way', [80.6, -82.5], [60, -86], { width: 4.2 }),
    segment('Steinhart Way', [60, -86], [-50, -86], { width: 4.2 }),
    segment('Steinhart Way', [-50, -86], [-110, -96], { width: 4.2 }),
    segment('Steinhart Way', [-110, -96], [-170, -102], { width: 4.2 }),
    segment('Steinhart Way', [-170, -102], [-228, -100], { width: 4.2 }),
    segment('Library west walk', [-46, 35], [-46, -60]),
    segment('Library west walk', [-46, -60], [-50, -86]),
    segment('Arts walk', [0, 35], [-35, 95]),
    segment('Arts walk', [-35, 95], [-42, 140]),
    segment('ARC approach', [-42, 140], [-57, 140]),
    segment('ARC multipurpose approach', [-42, 140], [-33, 160]),
    segment('ARC multipurpose approach', [-33, 160], [-7, 165]),
    segment('Visual Arts walk', [-35, 95], [-95, 112]),
    segment('Visual Arts walk', [-95, 112], [-128, 101]),
    segment('Visual Arts walk', [-128, 101], [-174, 95]),
    segment('DARC approach', [-42, 140], [-130, 190]),
    segment('DARC approach', [-130, 190], [-150, 190]),
    segment('Theater walk', [-174, 95], [-190, 100]),
    segment('Theater walk', [-190, 100], [-205, 85]),
    segment('Theater walk', [-205, 85], [-219, 72]),
    segment('Theater–Kerr walk', [-219, 72], [-228, -100]),
    segment('Kerr approach', [-228, -100], [-252, -128])
]);

/** Existing tree, rock and fern placement uses the same route corridors. */
export const campusRouteSegments = () => CAMPUS_PATHS.map(({ a, b }) => [a, b]);

/** The walking surface is decorative; ground physics use the terrain itself. */
export function createCampusPaths(group, terrainHeight) {
    const vertices = [], indices = [], joints = new Map();
    const add = (x, z) => vertices.push(x, terrainHeight(x, z) + .09, z);
    for (const path of CAMPUS_PATHS) {
        if (path.bridge) continue; // Bridge supplies its own raised deck.
        const { a, b, width } = path, dx = b.x - a.x, dz = b.z - a.z;
        const length = Math.hypot(dx, dz), nx = -dz / length * width / 2, nz = dx / length * width / 2;
        const steps = Math.max(1, Math.ceil(length));
        let previous = -1;
        for (let i = 0; i <= steps; i++) {
            const t = i / steps, x = a.x + dx * t, z = a.z + dz * t;
            const index = vertices.length / 3;
            add(x - nx, z - nz); add(x + nx, z + nz);
            if (previous >= 0) indices.push(previous, previous + 1, index, previous + 1, index + 1, index);
            previous = index;
        }
        for (const end of [a, b]) {
            const key = `${end.x},${end.z}`;
            const old = joints.get(key);
            if (!old || old.width < width) joints.set(key, { ...end, width });
        }
    }
    // Rounded joints avoid gaps at corners and make forks read as small nodes.
    for (const joint of joints.values()) {
        const center = vertices.length / 3, radius = joint.width / 2, n = 12;
        add(joint.x, joint.z);
        for (let i = 0; i < n; i++) {
            const angle = i * Math.PI * 2 / n;
            add(joint.x + Math.cos(angle) * radius, joint.z + Math.sin(angle) * radius);
        }
        for (let i = 0; i < n; i++) indices.push(center, center + 1 + i, center + 1 + (i + 1) % n);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    const paths = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0xb7b2a4, roughness: .98, side: THREE.DoubleSide }));
    paths.name = 'Campus pedestrian paths'; paths.receiveShadow = true; paths.userData.noCollision = true;
    group.add(paths);

    // Small destination markers orient exploration without blocking the walk.
    for (const marker of [
        { x: -29, z: 96, title: 'Academic Resources', subtitle: 'Visual Arts · DARC', yaw: .05 },
        { x: -219, z: -95, title: 'Kerr Hall', subtitle: 'Steinhart Way · McHenry', yaw: Math.PI },
        { x: 72, z: -93, title: 'Lot 101 & Hahn', subtitle: 'Pedestrian bridge', yaw: 0 },
        { x: 127, z: -91, title: 'Quarry Plaza', subtitle: 'Bay Tree Bookstore', yaw: Math.PI },
        { x: 253, z: -197, title: 'Quarry Plaza', subtitle: 'Bay Tree Bookstore', yaw: Math.PI }
    ]) {
        const sign = createSign({ title: marker.title, subtitle: marker.subtitle, preset: 'park', width: 3.1,
            height: .75, postHeight: 1.35, mount: 'post' });
        sign.position.set(marker.x, terrainHeight(marker.x, marker.z), marker.z);
        sign.rotation.y = marker.yaw;
        group.add(sign);
    }
    return paths;
}
