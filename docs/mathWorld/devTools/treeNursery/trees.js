/**
 * MathWorld tree nursery. Create one nursery per level; see README.md.
 * Browser import map must provide `three` (the game's existing map does).
 */
import * as THREE from 'three';
import { STYLE } from '../style.js';

// Heights are art-direction defaults in world units, not botanical maxima.
export const SPECIES = Object.freeze({
    coastRedwood: { name: 'Coast redwood', latin: 'Sequoia sempervirens', form: 'conifer', height: 25, spread: 0.16, trunk: STYLE.bark, foliage: STYLE.foliage },
    douglasFir: { name: 'Douglas-fir', latin: 'Pseudotsuga menziesii', form: 'conifer', height: 19, spread: 0.22, trunk: 0x665042, foliage: 0x405c46 },
    coastLiveOak: { name: 'Coast live oak', latin: 'Quercus agrifolia', form: 'broadleaf', height: 10, spread: 0.48, trunk: 0x665748, foliage: 0x526647 },
    californiaBay: { name: 'California bay laurel', latin: 'Umbellularia californica', form: 'broadleaf', height: 11, spread: 0.36, trunk: 0x74614c, foliage: 0x526c4a },
    pacificMadrone: { name: 'Pacific madrone', latin: 'Arbutus menziesii', form: 'broadleaf', height: 14, spread: 0.38, trunk: 0x9b5945, foliage: 0x4b6b50 },
    bigleafMaple: { name: 'Bigleaf maple', latin: 'Acer macrophyllum', form: 'broadleaf', height: 16, spread: 0.46, trunk: 0x766854, foliage: 0x718659, autumn: 0xc8a35c },
    blueGum: { name: 'Blue gum eucalyptus (introduced)', latin: 'Eucalyptus globulus', form: 'broadleaf', height: 22, spread: 0.25, trunk: 0xa5947c, foliage: 0x708875 },
    montereyCypress: { name: 'Monterey cypress (planted)', latin: 'Hesperocyparis macrocarpa', form: 'broadleaf', height: 9, spread: 0.44, trunk: 0x756759, foliage: 0x546b59 },
    californiaSycamore: { name: 'California sycamore', latin: 'Platanus racemosa', form: 'broadleaf', height: 13, spread: 0.40, trunk: 0xb5a88e, foliage: 0x6d8255 },
    fremontCottonwood: { name: 'Fremont cottonwood', latin: 'Populus fremontii', form: 'broadleaf', height: 15, spread: 0.38, trunk: 0x988e79, foliage: 0x91a669, autumn: 0xd3ad55 },
    easternCottonwood: { name: 'Eastern cottonwood', latin: 'Populus deltoides', form: 'broadleaf', height: 20, spread: 0.39, trunk: 0x82796a, foliage: 0x79915e, autumn: 0xd4b45c },
    blackCottonwood: { name: 'Black cottonwood', latin: 'Populus trichocarpa', form: 'broadleaf', height: 19, spread: 0.39, trunk: 0x82796a, foliage: 0x718a5c, autumn: 0xcdb057 },
    ponderosaPine: { name: 'Ponderosa pine', latin: 'Pinus ponderosa', form: 'conifer', height: 20, spread: 0.23, trunk: 0x8b654e, foliage: 0x536f4d },
    tembusu: { name: 'Tembusu', latin: 'Cyrtophyllum fragrans', form: 'broadleaf', height: 18, spread: 0.42, trunk: 0x635748, foliage: 0x4f704a },
    rainTree: { name: 'Rain tree (planted)', latin: 'Samanea saman', form: 'broadleaf', height: 18, spread: 0.62, trunk: 0x67594b, foliage: 0x54774e },
    silverMaple: { name: 'Silver maple', latin: 'Acer saccharinum', form: 'broadleaf', height: 18, spread: 0.44, trunk: 0x817b6f, foliage: 0x718c6c, autumn: 0xd1b86a },
    seaGrape: { name: 'Sea grape', latin: 'Coccoloba uvifera', form: 'broadleaf', height: 5, spread: 0.58, trunk: 0x827363, foliage: 0x66845a },
    buttonwood: { name: 'Buttonwood', latin: 'Conocarpus erectus', form: 'broadleaf', height: 7, spread: 0.42, trunk: 0x807765, foliage: 0x738879 },
    coconutPalm: { name: 'Coconut palm (planted)', latin: 'Cocos nucifera', form: 'palm', height: 13, spread: 0.28, trunk: 0x9b8a71, foliage: 0x60884f },
    pinyonPine: { name: 'Pinyon pine', latin: 'Pinus edulis', form: 'broadleaf', height: 6, spread: 0.40, trunk: 0x765b48, foliage: 0x667456 },
    utahJuniper: { name: 'Utah juniper', latin: 'Juniperus osteosperma', form: 'broadleaf', height: 5, spread: 0.38, trunk: 0x795f50, foliage: 0x758064 },
    arizonaCypress: { name: 'Arizona cypress', latin: 'Hesperocyparis arizonica', form: 'conifer', height: 11, spread: 0.25, trunk: 0x755847, foliage: 0x708777 },
    honeyMesquite: { name: 'Western honey mesquite', latin: 'Prosopis glandulosa var. torreyana', form: 'broadleaf', height: 7, spread: 0.55, trunk: 0x675547, foliage: 0x788a60 },
    desertWillow: { name: 'Desert willow', latin: 'Chilopsis linearis', form: 'broadleaf', height: 7, spread: 0.45, trunk: 0x796651, foliage: 0x82916d },
    mexicanFanPalm: { name: 'Mexican fan palm (planted)', latin: 'Washingtonia robusta', form: 'palm', height: 16, spread: 0.19, trunk: 0x998565, foliage: 0x708c5a },
    canaryDatePalm: { name: 'Canary Island date palm (planted)', latin: 'Phoenix canariensis', form: 'palm', height: 12, spread: 0.28, trunk: 0x93805f, foliage: 0x6b8754 },
    sugarMaple: { name: 'Sugar maple', latin: 'Acer saccharum', form: 'broadleaf', height: 15, spread: 0.36, trunk: 0x71665a, foliage: 0x718657, autumn: 0xc98a43 },
    redOak: { name: 'Northern red oak', latin: 'Quercus rubra', form: 'broadleaf', height: 16, spread: 0.40, trunk: 0x6e6154, foliage: 0x617c51, autumn: 0xa9583d },
    easternWhitePine: { name: 'Eastern white pine', latin: 'Pinus strobus', form: 'conifer', height: 18, spread: 0.23, trunk: 0x6b6054, foliage: 0x536c59 }
});

// Weighted choices. These are design palettes for the named region, not a
// claim that each species belongs at every elevation or urban planting site.
export const REGIONS = Object.freeze({
    santaCruz: { name: 'Santa Cruz', choices: [['coastRedwood', 6], ['douglasFir', 2], ['californiaBay', 1], ['coastLiveOak', 1], ['pacificMadrone', 1], ['bigleafMaple', 1]] },
    chicago: { name: 'Chicago', choices: [['redOak', 5], ['sugarMaple', 4], ['easternWhitePine', 1]] },
    illinoisRiver: { name: 'Illinois River floodplain', choices: [['silverMaple', 5], ['easternCottonwood', 4], ['redOak', 1]] },
    barbuda: { name: 'Barbuda coast', choices: [['seaGrape', 5], ['buttonwood', 3], ['coconutPalm', 1]] },
    boise: { name: 'Boise river and campus', choices: [['blackCottonwood', 5], ['ponderosaPine', 2], ['silverMaple', 1]] },
    singapore: { name: 'Singapore urban landscape', choices: [['tembusu', 4], ['rainTree', 5], ['coconutPalm', 1]] },
    bayArea: { name: 'Berkeley / Bay Area', choices: [['coastLiveOak', 5], ['californiaBay', 3], ['coastRedwood', 1]] },
    santaBarbara: { name: 'Santa Barbara', choices: [['coastLiveOak', 5], ['californiaSycamore', 2]] },
    laBasin: { name: 'Los Angeles / Topanga', choices: [['coastLiveOak', 5], ['californiaBay', 2], ['californiaSycamore', 2]] },
    sedona: { name: 'Sedona', choices: [['utahJuniper', 5], ['pinyonPine', 4], ['arizonaCypress', 1]] },
    vegas: { name: 'Las Vegas urban landscape', choices: [['mexicanFanPalm', 4], ['honeyMesquite', 3], ['desertWillow', 3]] },
    montreal: { name: 'Montréal', choices: [['sugarMaple', 4], ['redOak', 3], ['easternWhitePine', 2]] }
});

function hash(seed) {
    const text = String(seed);
    let value = 2166136261;
    for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
    return value >>> 0;
}

function randomGenerator(seed) {
    let state = hash(seed);
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let n = state;
        n = Math.imul(n ^ n >>> 15, n | 1);
        n ^= n + Math.imul(n ^ n >>> 7, n | 61);
        return ((n ^ n >>> 14) >>> 0) / 4294967296;
    };
}

/** Pick a region-appropriate species reproducibly for the supplied seed. */
export function pickSpecies(region, seed = 0) {
    const preset = REGIONS[region];
    if (!preset) throw new Error(`Unknown tree region: ${region}`);
    const total = preset.choices.reduce((n, [, weight]) => n + weight, 0);
    let n = randomGenerator(seed)() * total;
    for (const [name, weight] of preset.choices) {
        n -= weight;
        if (n < 0) return name;
    }
    return preset.choices.at(-1)[0];
}

/**
 * A nursery owns geometry and materials shared by its trees. Keep it alive
 * while its trees are rendered; dispose it once the entire level is removed.
 */
export function createTreeNursery() {
    const trunkGeometry = new THREE.CylinderGeometry(0.68, 1, 1, 8);
    const branchGeometry = new THREE.CylinderGeometry(0.45, 1, 1, 6);
    const crownGeometry = new THREE.IcosahedronGeometry(1, 1);
    // Flattened, overlapping boughs show open branches and a much less
    // regular silhouette than a stack of solid cones.
    const boughGeometry = new THREE.IcosahedronGeometry(1, 0);
    // A tapered, gently drooping palm frond: extends along local +X.
    const frondGeometry = new THREE.BufferGeometry();
    frondGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
        0, 0, 0, 0.32, 0.15, -0.13, 0.7, 0.05, -0.08, 1, -0.25, 0,
        0, 0, 0, 0.32, 0.15, 0.13, 0.7, 0.05, 0.08, 1, -0.25, 0
    ], 3));
    frondGeometry.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]);
    frondGeometry.computeVertexNormals();
    const materials = new Map();
    let disposed = false;
    const material = (color, doubleSided = false) => {
        const key = `${color}:${doubleSided}`;
        if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({
            color, roughness: 1, side: doubleSided ? THREE.DoubleSide : THREE.FrontSide
        }));
        return materials.get(key);
    };

    function createTree({ species, region, seed = 0, height, season = 'summer', castShadow = false } = {}) {
        if (disposed) throw new Error('This tree nursery has been disposed');
        const key = species || (region && pickSpecies(region, seed));
        const spec = SPECIES[key];
        if (!spec) throw new Error(`Unknown tree species: ${key}`);
        if (height !== undefined && (!Number.isFinite(height) || height <= 0)) throw new Error('Tree height must be a positive finite number');
        if (!['summer', 'autumn'].includes(season)) throw new Error(`Unknown season: ${season}`);
        const random = randomGenerator(seed);
        const h = (height ?? spec.height) * (0.90 + random() * 0.20);
        const radius = h * spec.spread * (0.92 + random() * 0.16);
        const tree = new THREE.Group();
        tree.name = `Tree: ${spec.name}`;
        tree.userData.tree = { species: key, seed, height: h };
        const trunkHeight = spec.form === 'broadleaf' ? h * 0.68 : h * 0.92;
        const trunk = new THREE.Mesh(trunkGeometry, material(spec.trunk));
        const trunkRadius = h * (spec.form === 'palm' ? 0.022 : spec.form === 'conifer' ? 0.028 : 0.034);
        trunk.scale.set(trunkRadius, trunkHeight, trunkRadius);
        trunk.position.y = trunkHeight / 2;
        trunk.castShadow = castShadow;
        trunk.receiveShadow = true;
        tree.add(trunk);

        const color = season === 'autumn' && spec.autumn ? spec.autumn : spec.foliage;
        const leafMat = material(color, spec.form === 'palm');
        const dummy = new THREE.Object3D();
        let foliage;
        if (spec.form === 'conifer') {
            // Interleaved irregular boughs overlap around the trunk, leaving
            // occasional glimpses of branches without the large empty gaps
            // or perfect horizontal tiers of a stack of cones.
            const branchCount = 24;
            foliage = new THREE.InstancedMesh(boughGeometry, leafMat, branchCount * 2 + 1);
            const branches = new THREE.InstancedMesh(branchGeometry, material(spec.trunk), branchCount);
            const up = new THREE.Vector3(0, 1, 0);
            for (let i = 0; i < branchCount; i++) {
                const t = i / (branchCount - 1);
                const angle = i * 2.39996 + (random() - .5) * .5;
                const length = radius * (1 - t * .70) * (.78 + random() * .44);
                const crownBase = key === 'coastRedwood' ? .28 : .24;
                const y = h * (crownBase + t * (.94 - crownBase) + (random() - .5) * .018);
                const start = new THREE.Vector3(0, y, 0);
                const end = new THREE.Vector3(Math.cos(angle) * length, y - h * (.008 + random() * .018), Math.sin(angle) * length);
                const direction = end.clone().sub(start);
                dummy.position.copy(start).add(end).multiplyScalar(.5);
                dummy.quaternion.setFromUnitVectors(up, direction.clone().normalize());
                dummy.scale.set(trunkRadius * (.16 - t * .09), direction.length(), trunkRadius * (.16 - t * .09));
                dummy.updateMatrix(); branches.setMatrixAt(i, dummy.matrix);
                for (let j = 0; j < 2; j++) {
                    const along = j ? .82 : .43;
                    dummy.position.copy(start).lerp(end, along);
                    dummy.rotation.set((random() - .5) * .12, -angle, (random() - .5) * .12);
                    dummy.scale.set(length * (j ? .48 : .56), h * (.038 + random() * .014), length * (.36 + random() * .10));
                    dummy.updateMatrix();
                    foliage.setMatrixAt(i * 2 + j, dummy.matrix);
                    foliage.setColorAt(i * 2 + j, new THREE.Color().setScalar(.78 + random() * .22));
                }
            }
            dummy.position.set(0, h * .96, 0); dummy.rotation.set(0, 0, 0);
            dummy.scale.set(radius * .19, h * .07, radius * .19); dummy.updateMatrix();
            foliage.setMatrixAt(branchCount * 2, dummy.matrix);
            foliage.setColorAt(branchCount * 2, new THREE.Color().setScalar(.95));
            branches.userData.noCollision = true;
            branches.castShadow = castShadow;
            tree.add(branches);
        } else if (spec.form === 'palm') {
            const count = 14;
            foliage = new THREE.InstancedMesh(frondGeometry, leafMat, count);
            for (let i = 0; i < count; i++) {
                dummy.position.set(0, trunkHeight, 0);
                dummy.rotation.set(0, i * Math.PI * 2 / count + (random() - 0.5) * 0.2, (random() - 0.5) * 0.2);
                dummy.scale.set(radius * (0.8 + random() * 0.35), radius, radius);
                dummy.updateMatrix();
                foliage.setMatrixAt(i, dummy.matrix);
                foliage.setColorAt(i, new THREE.Color().setScalar(0.84 + random() * 0.16));
            }
        } else {
            const count = 9;
            foliage = new THREE.InstancedMesh(crownGeometry, leafMat, count);
            const branches = new THREE.InstancedMesh(branchGeometry, material(spec.trunk), 5);
            const start = new THREE.Vector3(0, h * 0.43, 0);
            const up = new THREE.Vector3(0, 1, 0);
            for (let i = 0; i < 5; i++) {
                const angle = i * Math.PI * 2 / 5 + random() * 0.3;
                const end = new THREE.Vector3(Math.cos(angle) * radius * 0.55, h * (0.72 + random() * 0.08), Math.sin(angle) * radius * 0.55);
                const direction = end.clone().sub(start);
                dummy.position.copy(start).add(end).multiplyScalar(0.5);
                dummy.quaternion.setFromUnitVectors(up, direction.clone().normalize());
                dummy.scale.set(trunkRadius * 0.42, direction.length(), trunkRadius * 0.42);
                dummy.updateMatrix();
                branches.setMatrixAt(i, dummy.matrix);
            }
            branches.userData.noCollision = true;
            branches.castShadow = castShadow;
            tree.add(branches);
            for (let i = 0; i < count; i++) {
                const angle = i * 2.39996 + random() * 0.25;
                const dist = i === 0 ? 0 : radius * (0.42 + random() * 0.25);
                dummy.position.set(Math.cos(angle) * dist, h * (0.68 + random() * 0.16), Math.sin(angle) * dist);
                dummy.rotation.set(random() * 0.2, random() * Math.PI, random() * 0.2);
                dummy.scale.set(radius * (0.42 + random() * 0.1), h * (0.13 + random() * 0.04), radius * (0.42 + random() * 0.1));
                dummy.updateMatrix();
                foliage.setMatrixAt(i, dummy.matrix);
                foliage.setColorAt(i, new THREE.Color().setScalar(0.82 + random() * 0.18));
            }
        }
        foliage.name = 'Canopy';
        foliage.instanceMatrix.needsUpdate = true;
        if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;
        foliage.userData.noCollision = true;
        foliage.castShadow = castShadow;
        foliage.receiveShadow = true;
        tree.add(foliage);
        return tree;
    }

    /** Batch a stand across trees, grouping spatially for culling and trunk
     * raycasts. Each planting uses createTree's normal seeded shapes. */
    function createForest(plantings, { cellSize = 45 } = {}) {
        if (disposed) throw new Error('This tree nursery has been disposed');
        if (!Array.isArray(plantings) || !Number.isFinite(cellSize) || cellSize <= 0) throw new Error('Invalid forest plantings or cell size');
        const forest = new THREE.Group();
        forest.name = 'Nursery forest';
        const batches = new Map(), matrix = new THREE.Matrix4(), color = new THREE.Color();
        forest.userData.plantings = [];
        for (const planting of plantings) {
            const { x, y, z, scale = 1, rotation = 0, ...options } = planting;
            if (![x, y, z, scale, rotation].every(Number.isFinite) || scale <= 0) throw new Error('Invalid forest planting transform');
            const tree = createTree(options);
            tree.position.set(x, y, z); tree.scale.setScalar(scale); tree.rotation.y = rotation;
            tree.updateMatrixWorld(true);
            forest.userData.plantings.push({ x, y, z, scale, rotation, ...tree.userData.tree });
            for (const child of tree.children) {
                if (!child.isMesh) continue;
                child.updateMatrix();
                const noCollision = !!child.userData.noCollision;
                const key = [child.geometry.uuid, child.material.uuid, noCollision, Math.floor(x / cellSize), Math.floor(z / cellSize)].join(':');
                if (!batches.has(key)) batches.set(key, { child, noCollision, matrices: [], colors: [] });
                const batch = batches.get(key);
                const count = child.isInstancedMesh ? child.count : 1;
                for (let i = 0; i < count; i++) {
                    if (child.isInstancedMesh) child.getMatrixAt(i, matrix); else matrix.identity();
                    batch.matrices.push(new THREE.Matrix4().multiplyMatrices(tree.matrix, child.matrix).multiply(matrix));
                    if (child.instanceColor) { child.getColorAt(i, color); batch.colors.push(color.clone()); }
                }
                if (child.isInstancedMesh) child.dispose();
            }
        }
        for (const { child, noCollision, matrices, colors } of batches.values()) {
            const mesh = new THREE.InstancedMesh(child.geometry, child.material, matrices.length);
            for (let i = 0; i < matrices.length; i++) {
                mesh.setMatrixAt(i, matrices[i]);
                if (colors.length) mesh.setColorAt(i, colors[i]);
            }
            mesh.userData.noCollision = noCollision;
            mesh.name = noCollision ? 'Forest canopy' : 'Forest trunks';
            mesh.castShadow = child.castShadow; mesh.receiveShadow = child.receiveShadow;
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            mesh.computeBoundingSphere();
            forest.add(mesh);
        }
        return forest;
    }

    function dispose() {
        if (disposed) return;
        disposed = true;
        for (const geometry of [trunkGeometry, branchGeometry, crownGeometry, boughGeometry, frondGeometry]) geometry.dispose();
        for (const value of materials.values()) value.dispose();
        materials.clear();
    }
    return { createTree, createForest, dispose };
}
