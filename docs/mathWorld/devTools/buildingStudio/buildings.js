/** Reusable, low-poly building kit. One studio owns one level's shared assets. */
import * as THREE from 'three';
import { STYLE } from '../style.js';

// The style presets describe an architectural language, not a specific landmark.
export const BUILDING_STYLES = Object.freeze({
    civicStone: { name: 'Civic stone', description: 'A restrained masonry façade for squares and public buildings.', width: 18, depth: 10, height: 15, floors: 3, wall: STYLE.stone, trim: STYLE.stoneShade, glass: STYLE.glass, roof: 'parapet', columns: true },
    coastalStucco: { name: 'Coastal stucco', description: 'Warm plaster, a low terracotta roof and shaded windows.', width: 15, depth: 9, height: 10, floors: 2, wall: STYLE.building, trim: 0xa46750, glass: 0x536d72, roof: 'gable' },
    campusConcrete: { name: 'Campus concrete', description: 'Recessed horizontal glazing and a quiet concrete silhouette.', width: 20, depth: 12, height: 14, floors: 3, wall: 0x92948c, trim: 0x65706d, glass: 0x445e67, roof: 'flat', bands: true },
    modernGlass: { name: 'Modern glass', description: 'A simple light-framed façade for a city skyline.', width: 14, depth: 10, height: 26, floors: 6, wall: 0x748a88, trim: 0x455759, glass: 0x5f8995, roof: 'flat', bands: true },
    desertLodge: { name: 'Desert lodge', description: 'Earth-toned walls and a low roof for a dry landscape.', width: 15, depth: 10, height: 8, floors: 2, wall: STYLE.sand, trim: 0x7b6354, glass: 0x59717a, roof: 'gable' },
    storefront: { name: 'Main-street storefront', description: 'A walkable-scale façade with a framed ground floor.', width: 11, depth: 8, height: 11, floors: 3, wall: 0xb1957e, trim: STYLE.trim, glass: 0x597982, roof: 'parapet' }
});

function hash(value) {
    let n = 2166136261;
    for (const c of String(value)) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
    return n >>> 0;
}

/**
 * Factory resources are shared by all buildings in a studio. Keep the studio
 * alive while any of its buildings are in a scene, then dispose it once.
 */
export function createBuildingStudio() {
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const mats = new Map();
    let disposed = false;
    function material(color) {
        if (!mats.has(color)) mats.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true }));
        return mats.get(color);
    }
    function block(group, w, h, d, color, x, y, z, decorative = false) {
        const mesh = new THREE.Mesh(cube, material(color));
        mesh.scale.set(w, h, d); mesh.position.set(x, y, z);
        mesh.receiveShadow = true;
        if (decorative) mesh.userData.noCollision = true;
        group.add(mesh); return mesh;
    }
    function createBuilding({ style = 'civicStone', width, depth, height, floors, seed = 0, color } = {}) {
        if (disposed) throw new Error('This building studio has been disposed');
        const preset = BUILDING_STYLES[style];
        if (!preset) throw new Error(`Unknown building style: ${style}`);
        width ??= preset.width; depth ??= preset.depth; height ??= preset.height; floors ??= preset.floors;
        for (const [name, value] of Object.entries({ width, depth, height })) {
            if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive finite number`);
        }
        if (!Number.isInteger(floors) || floors < 1 || floors > 30) throw new Error('floors must be an integer between 1 and 30');
        if (height / floors < 1.6) throw new Error('each floor must be at least 1.6 units high');
        if (color !== undefined && (!Number.isInteger(color) || color < 0 || color > 0xffffff)) throw new Error('color must be a hexadecimal RGB number');
        const group = new THREE.Group();
        group.name = `Building: ${preset.name}`;
        group.userData.building = { style, width, depth, height, floors, seed };
        const wall = color ?? preset.wall;
        const trim = preset.trim;
        block(group, width, height, depth, wall, 0, height / 2, 0);
        // A cap, floor bands and framed windows establish a common scale.
        block(group, width + .35, .4, depth + .35, trim, 0, height + .2, 0, true);
        const floorHeight = height / floors;
        const cols = Math.max(2, Math.min(14, Math.floor(width / 2.7)));
        const bays = Math.max(2, Math.min(10, Math.floor(depth / 2.7)));
        const seedValue = hash(seed);
        const windowWidth = Math.min(1.35, width / cols * .54);
        const windowHeight = Math.min(floorHeight * .52, 2.3);
        // Instancing keeps dense façades inexpensive; only the main volume collides.
        const count = floors * (cols + bays * 2);
        const windows = new THREE.InstancedMesh(cube, material(preset.glass), count);
        windows.name = 'Windows'; windows.userData.noCollision = true;
        const dummy = new THREE.Object3D(); let j = 0;
        for (let f = 0; f < floors; f++) {
            const y = floorHeight * (f + .56);
            for (let c = 0; c < cols; c++) {
                dummy.position.set(-width / 2 + width * (c + .5) / cols, y, depth / 2 + .025);
                dummy.scale.set(windowWidth, windowHeight, .06); dummy.updateMatrix(); windows.setMatrixAt(j++, dummy.matrix);
                windows.setColorAt(j - 1, new THREE.Color().setScalar(.83 + ((seedValue + f * 13 + c * 7) % 18) / 100));
            }
            for (let side = -1; side <= 1; side += 2) for (let c = 0; c < bays; c++) {
                dummy.position.set(side * (width / 2 + .025), y, -depth / 2 + depth * (c + .5) / bays);
                dummy.scale.set(.06, windowHeight, Math.min(1.35, depth / bays * .54)); dummy.updateMatrix(); windows.setMatrixAt(j++, dummy.matrix);
                windows.setColorAt(j - 1, new THREE.Color().setScalar(.83 + ((seedValue + f * 11 + c * 3 + side + 1) % 18) / 100));
            }
            if (preset.bands && f > 0) block(group, width + .1, .12, depth + .1, trim, 0, floorHeight * f, 0, true);
        }
        windows.instanceMatrix.needsUpdate = true; if (windows.instanceColor) windows.instanceColor.needsUpdate = true; group.add(windows);
        // Recessed-looking entry is decorative; this kit is for exterior volumes.
        block(group, Math.min(2.4, width * .2), Math.min(3.1, floorHeight * .88), .12, trim, 0, Math.min(3.1, floorHeight * .88) / 2, depth / 2 + .07, true);
        if (preset.columns) for (const side of [-1, 1]) {
            block(group, .4, height * .82, .35, trim, side * (width / 2 - .5), height * .41, depth / 2 + .16, true);
        }
        if (preset.roof === 'parapet') {
            block(group, width + .35, .9, .25, trim, 0, height + .65, depth / 2, true);
            block(group, width + .35, .9, .25, trim, 0, height + .65, -depth / 2, true);
        } else if (preset.roof === 'gable') {
            // A shared unit triangular prism is scaled to the roof's dimensions.
            const roof = new THREE.Mesh(roofGeometry, material(trim));
            roof.scale.set(width + .6, Math.max(.9, Math.min(3, depth * .18)), depth + .6);
            roof.position.y = height + .4; roof.userData.noCollision = true; group.add(roof);
        }
        return group;
    }
    // Triangle in yz, extruded along x. Base is y=0; ridge is y=1.
    const roofGeometry = new THREE.BufferGeometry();
    roofGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
        -.5,0,-.5, -.5,0,.5, -.5,1,0, .5,0,-.5, .5,1,0, .5,0,.5,
        -.5,0,-.5, -.5,1,0, .5,1,0, -.5,0,-.5, .5,1,0, .5,0,-.5,
        -.5,0,.5, .5,0,.5, .5,1,0, -.5,0,.5, .5,1,0, -.5,1,0
    ], 3));
    roofGeometry.computeVertexNormals();
    function dispose() { if (disposed) return; disposed = true; cube.dispose(); roofGeometry.dispose(); for (const mat of mats.values()) mat.dispose(); mats.clear(); }
    return { createBuilding, dispose };
}
