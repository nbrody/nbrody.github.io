/** Cannery Row and the Monterey Bay Aquarium, in Santa Cruz-region metres. */
import * as THREE from 'three';
import { gpsToLocal } from '../santaCruz/santaCruz.js';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';
import { createSign } from '../../devTools/signStudio/signs.js';

// USGS GNIS 1703287, see refs. The waterfront is interpretive, not surveyed.
export const MONTEREY_CENTER = Object.freeze({ lat: 36.618293, lon: -121.9013432 });
export const MONTEREY_SPAWN = Object.freeze({ x: 20, z: 145, yaw: Math.atan(.75) });
const origin = gpsToLocal(MONTEREY_CENTER.lat, MONTEREY_CENTER.lon);
const local = (lat, lon) => { const p = gpsToLocal(lat, lon); return { x: p.x - origin.x, z: p.z - origin.z }; };
// OSM way 224370053, Pacific Biological Laboratories, 800 Cannery Row.
export const LAB_LOCAL = Object.freeze(local(36.61727, -121.90102));
// Locally generalized from OSM Cannery Row ways 690850011 and 690850016.
export const streetX = z => .75 * z - 84;
// Generalized through OSM coastline 478762040/478762055; +X is bayward.
export const shorelineX = z => .80 * z - 14;

export class CanneryRow {
    constructor(group, terrainHeightFn = null, regionalTerrain = null) {
        this.group = group; this.terrainHeightFn = terrainHeightFn; this.regionalTerrain = regionalTerrain;
        this.worldSize = 800; this.resolution = 200;
        this.buildings = createBuildingStudio(); this.trees = createTreeNursery();
    }

    // The regional mesh is coarser than the sampled DEM. Use the actual
    // regional triangle near the tile edge so the two surfaces meet.
    renderedRegional(x, z) {
        const mesh = this.regionalTerrain?.terrainMesh, geo = mesh?.geometry, p = geo?.parameters;
        if (!mesh || !p?.widthSegments || !p?.heightSegments) return this.terrainHeightFn?.(x, z) ?? 0;
        const X = this.group.position.x + x - mesh.position.x, Z = this.group.position.z + z - mesh.position.z;
        const gx = (X + p.width / 2) / p.width * p.widthSegments, gz = (Z + p.height / 2) / p.height * p.heightSegments;
        const ix = Math.floor(gx), iz = Math.floor(gz);
        if (ix < 0 || iz < 0 || ix >= p.widthSegments || iz >= p.heightSegments) return this.terrainHeightFn?.(x, z) ?? 0;
        const fx = gx - ix, fz = gz - iz, pos = geo.attributes.position, stride = p.widthSegments + 1;
        const a = pos.getZ(iz * stride + ix), b = pos.getZ((iz + 1) * stride + ix);
        const c = pos.getZ((iz + 1) * stride + ix + 1), d = pos.getZ(iz * stride + ix + 1);
        return mesh.position.y - this.group.position.y + (fx + fz <= 1 ? a + (d - a) * fx + (b - a) * fz : c + (b - c) * (1 - fx) + (d - c) * (1 - fz));
    }

    rawHeight(x, z) {
        const source = this.terrainHeightFn?.(x, z) ?? 3;
        // The DEM averages the narrow waterfront with water. Grade the
        // built-up row and aquarium footprint, retaining measured inland hills.
        const row = 1 - smoothstep(50, 75, Math.abs(x - streetX(z)));
        const aquarium = 1 - smoothstep(0, 15, Math.hypot(Math.max(Math.abs(x) - 57, 0), Math.max(-60 - z, 0, z - 46)));
        const lab = 1 - smoothstep(0, 10, Math.hypot(Math.max(Math.abs(x - LAB_LOCAL.x) - 25, 0), Math.max(Math.abs(z - LAB_LOCAL.z) - 25, 0)));
        const developed = Math.max(row, aquarium, lab);
        let h = THREE.MathUtils.lerp(source, 3.0, developed);
        const water = smoothstep(-2, 12, x - shorelineX(z)) * (1 - aquarium) * (1 - lab);
        h = THREE.MathUtils.lerp(h, -2.0, water);
        const edge = this.worldSize / 2 - Math.max(Math.abs(x), Math.abs(z));
        return THREE.MathUtils.lerp(this.renderedRegional(x, z), h, smoothstep(0, 100, edge));
    }

    getTerrainHeight(x, z) {
        return heightOnGrid(this.ground?.geometry.attributes.position, this.worldSize, this.resolution, x, z)
            ?? this.terrainHeightFn?.(x, z) ?? 3;
    }

    async generate() {
        const geometry = new THREE.PlaneGeometry(this.worldSize, this.worldSize, this.resolution, this.resolution);
        const p = geometry.attributes.position, colors = new Float32Array(p.count * 3), color = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), z = -p.getY(i); p.setZ(i, this.rawHeight(x, z));
            color.set(x > shorelineX(z) + 12 ? 0x7c9a91 : Math.abs(x - streetX(z)) < 48 ? 0xb7b2a4 : 0x8aa47f);
            colors.set([color.r, color.g, color.b], i * 3);
        }
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geometry.computeVertexNormals();
        this.ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
        this.ground.name = 'Cannery Row terrain'; this.ground.rotation.x = -Math.PI / 2;
        this.ground.receiveShadow = true; this.ground.userData.noCollision = true; this.group.add(this.ground);
        this.createBay(); this.createStreet(); this.createAquarium(); this.createLab(); this.createStreetBuildings(); this.createTrees();
    }

    createBay() {
        const shape = new THREE.Shape(); shape.moveTo(shorelineX(-500), 500); shape.lineTo(1100, 500);
        shape.lineTo(1100, -500); shape.lineTo(shorelineX(500), -500); shape.closePath();
        const water = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: 0x548e9e, roughness: .5, metalness: .08, side: THREE.DoubleSide }));
        water.name = 'Monterey Bay'; water.rotation.x = -Math.PI / 2; water.position.y = .02 - this.group.position.y;
        water.userData.noCollision = true; this.group.add(water);
    }

    createStreet() {
        const verts = [], indices = [], n = 130;
        for (let i = 0; i <= n; i++) {
            const z = -90 + i * 3, x = streetX(z);
            for (const side of [-1, 1]) {
                const px = x + side * 10; verts.push(px, this.getTerrainHeight(px, z) + .10, z);
            }
            if (i < n) { const j = i * 2; indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
        }
        const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        geometry.setIndex(indices); geometry.computeVertexNormals();
        const road = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x686f6b, roughness: .95, side: THREE.DoubleSide }));
        road.name = 'Cannery Row'; road.userData.noCollision = true; road.receiveShadow = true; this.group.add(road);
        const sidewalkVertices = [], sidewalkIndices = [];
        for (const side of [-1, 1]) {
            const first = sidewalkVertices.length / 3;
            for (let i = 0; i <= n; i++) {
                const z = -90 + i * 3, center = streetX(z) + side * 13;
                for (const edge of [-1, 1]) {
                    const x = center + edge * 2.5;
                    sidewalkVertices.push(x, this.getTerrainHeight(x, z) + .11, z);
                }
                if (i < n) { const j = first + i * 2; sidewalkIndices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
            }
        }
        const sidewalkGeo = new THREE.BufferGeometry(); sidewalkGeo.setAttribute('position', new THREE.Float32BufferAttribute(sidewalkVertices, 3));
        sidewalkGeo.setIndex(sidewalkIndices); sidewalkGeo.computeVertexNormals();
        const sidewalk = new THREE.Mesh(sidewalkGeo, new THREE.MeshStandardMaterial({ color: 0xc4c0b2, roughness: .95, side: THREE.DoubleSide }));
        sidewalk.name = 'Cannery Row sidewalks'; sidewalk.userData.noCollision = true; sidewalk.receiveShadow = true; this.group.add(sidewalk);
        // Crosswalk is paint, not a raised collider. The placement is an
        // interpretation that gives the aquarium approach a pedestrian cue.
        const paint = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, .02, 4.8),
            new THREE.MeshStandardMaterial({ color: 0xe4e2d6, roughness: .95 }), 9);
        const dummy = new THREE.Object3D();
        for (let i = 0; i < 9; i++) {
            const z = 87, x = streetX(z) - 8 + i * 2;
            dummy.position.set(x, this.getTerrainHeight(x, z) + .13, z);
            dummy.rotation.y = -.64; dummy.updateMatrix(); paint.setMatrixAt(i, dummy.matrix);
        }
        paint.name = 'Cannery Row crosswalk'; paint.userData.noCollision = true;
        paint.instanceMatrix.needsUpdate = true; this.group.add(paint);
        // Small planted boxes dress the curb without obstructing the route.
        const planters = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, .6, 1.1),
            new THREE.MeshStandardMaterial({ color: 0x846e5d, roughness: 1 }), 5);
        const shrubs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.7, 1),
            new THREE.MeshStandardMaterial({ color: 0x6c8c6b, roughness: 1 }), 5);
        for (let i = 0; i < 5; i++) {
            const z = 105 + i * 40, x = streetX(z) - 18, y = this.getTerrainHeight(x, z);
            dummy.position.set(x, y + .3, z); dummy.rotation.y = -.64; dummy.updateMatrix(); planters.setMatrixAt(i, dummy.matrix);
            dummy.position.y = y + .9; dummy.scale.set(1.1, .65, .8); dummy.updateMatrix(); shrubs.setMatrixAt(i, dummy.matrix);
            dummy.scale.setScalar(1);
        }
        for (const object of [planters, shrubs]) {
            object.userData.noCollision = true; object.instanceMatrix.needsUpdate = true; this.group.add(object);
        }
        const sign = createSign({ title: 'CANNERY ROW', subtitle: 'Aquarium · Pacific Biological Laboratories', preset: 'park', width: 4.5, height: .8, postHeight: 1.5 });
        sign.position.set(streetX(150) - 15, this.getTerrainHeight(streetX(150) - 15, 150), 150); this.group.add(sign);
    }

    createAquarium() {
        const aquarium = this.buildings.createBuilding({ style: 'campusConcrete', width: 70, depth: 48, height: 15, floors: 3, color: 0xd6d9d1, seed: 'monterey-aquarium' });
        aquarium.name = 'Monterey Bay Aquarium'; aquarium.position.set(0, this.getTerrainHeight(0, 0), 0);
        aquarium.userData = { ...aquarium.userData, name: aquarium.name, type: 'landmark', isInteractable: true, interactionType: 'Explore',
            description: 'The aquarium occupies the former Hovden Cannery at the west end of Cannery Row. Its exhibits are not yet modeled.' };
        // White industrial facade, signage and three retained-style stacks.
        // A soft unlit face keeps its distinctive white entrance readable
        // when looking toward the waterfront in the regional afternoon light.
        const face = new THREE.Mesh(new THREE.PlaneGeometry(69.6, 14.7),
            new THREE.MeshBasicMaterial({ color: 0xcbd5d0, toneMapped: false }));
        face.name = 'Aquarium white entrance'; face.position.set(0, 7.45, 24.08);
        face.userData.noCollision = true; aquarium.add(face);
        const glass = new THREE.MeshBasicMaterial({ color: 0x38545a, toneMapped: false });
        const glazing = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.1, 4.7), glass, 8);
        const dummy = new THREE.Object3D();
        for (let i = 0; i < 8; i++) {
            dummy.position.set(-27 + i * 7.7, 3.4, 24.1); dummy.updateMatrix(); glazing.setMatrixAt(i, dummy.matrix);
        }
        glazing.name = 'Aquarium entrance glazing'; glazing.userData.noCollision = true;
        glazing.instanceMatrix.needsUpdate = true; aquarium.add(glazing);
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(19, .3, 2.4),
            new THREE.MeshStandardMaterial({ color: 0x9caea9, roughness: .88 }));
        canopy.name = 'Aquarium entry canopy'; canopy.position.set(0, 6.1, 25.1);
        canopy.userData.noCollision = true; aquarium.add(canopy);
        const stackMaterial = new THREE.MeshStandardMaterial({ color: 0xaebbb9, metalness: .35, roughness: .7 });
        for (const x of [-12, 0, 12]) {
            const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 14, 12), stackMaterial);
            stack.name = 'Aquarium cannery stack'; stack.position.set(x, 21, -4); stack.userData.noCollision = true; aquarium.add(stack);
        }
        const sign = createSign({ title: 'MONTEREY BAY AQUARIUM', subtitle: 'Historic Cannery Row', preset: 'civic', width: 23, height: 1.5, mount: 'wall' });
        sign.position.set(0, 11, 24.15); aquarium.add(sign);
        const heritage = createSign({ title: 'PORTOLA BRAND SARDINES', preset: 'civic', width: 12, height: 1.1, mount: 'wall' });
        heritage.position.set(0, 8, 24.16); aquarium.add(heritage);
        this.group.add(aquarium);
    }

    createLab() {
        const g = this.buildings.createBuilding({ style: 'storefront', width: 23, depth: 12, height: 7, floors: 2, color: 0x796b5b, seed: 'pacific-biological-lab' });
        g.name = 'Pacific Biological Laboratories'; g.rotation.y = -.927;
        g.position.set(LAB_LOCAL.x, this.getTerrainHeight(LAB_LOCAL.x, LAB_LOCAL.z), LAB_LOCAL.z);
        g.userData = { ...g.userData, name: g.name, type: 'landmark', isInteractable: true, interactionType: 'Explore',
            description: 'Marine biologist Ed Ricketts worked at this historic laboratory at 800 Cannery Row.' };
        const sign = createSign({ title: 'PACIFIC BIOLOGICAL LABORATORIES', subtitle: '800 CANNERY ROW', preset: 'park', width: 12, height: .8, mount: 'wall' });
        sign.position.set(0, 6.3, 6.18); g.add(sign); this.group.add(g);
    }

    createStreetBuildings() {
        const colors = [0xbda28b, 0xc7b39b, 0x9e9990, 0xc2aa91, 0xb3a190, 0xc6b3a1, 0xa9a39a, 0xc5b6a4];
        const awningMaterials = [0x668779, 0x8f5d52, 0x6a8290].map(color => new THREE.MeshStandardMaterial({ color, roughness: .92 }));
        const awningGeometry = new THREE.BoxGeometry(12.5, .18, 1.6);
        for (let i = 0; i < 8; i++) {
            const z = 85 + i * 27, x = streetX(z) - 32;
            const building = this.buildings.createBuilding({ style: 'storefront', width: 17, depth: 14, height: 8 + i % 3 * 2, floors: 2,
                color: colors[i], seed: `cannery-row-${i}` });
            // +Z on the shared storefront is its decorated front: face it
            // toward the row instead of presenting blank back walls.
            building.rotation.y = Math.PI - .927;
            building.position.set(x, this.getTerrainHeight(x, z), z);
            const awning = new THREE.Mesh(awningGeometry, awningMaterials[i % awningMaterials.length]);
            awning.name = 'Cannery Row storefront awning'; awning.position.set(0, 3.5, 7.5);
            awning.rotation.x = -.18; awning.userData.noCollision = true; building.add(awning);
            const sign = createSign({ title: i % 2 ? 'COASTAL SHOPS' : 'CANNERY ROW',
                preset: 'park', width: 8, height: .7, mount: 'wall' });
            sign.position.set(0, 4.4, 7.16); building.add(sign);
            this.group.add(building);
        }
    }

    createTrees() {
        const plantings = [];
        for (let i = 0; i < 10; i++) {
            const z = 55 + i * 27, x = streetX(z) - 58;
            plantings.push({ x, z, y: this.getTerrainHeight(x, z), species: i % 2 ? 'montereyCypress' : 'coastLiveOak', seed: `monterey-row-${i}`, height: 7 + i % 3 });
        }
        this.group.add(this.trees.createForest(plantings, { cellSize: 100 }));
    }

    dispose() { this.buildings.dispose(); this.trees.dispose(); }
}
