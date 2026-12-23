/**
 * Santa Cruz - UCSC Campus
 * McHenry Library and surrounding campus area
 * Local details only - terrain handled by regional santaCruz.js
 */
import * as THREE from 'three';
import { createTreeNursery, pickSpecies, SPECIES } from '../../devTools/treeNursery/trees.js';
import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';
import { createUcscLandmarkStudio } from '../../devTools/buildingStudio/ucscLandmarks.js';
import { createSign } from '../../devTools/signStudio/signs.js';
import { chalkTexture, chalkDescription } from '../shared/chalkboards.js';
import { bridgeRavineDepth, createMcHenryBridge } from './mchenryBridge.js';
import { campusRouteSegments, createCampusPaths } from './campusPaths.js';
import { QUARRY_PADS, inQuarryClearing, createQuarryPlaza } from './quarryPlaza.js';

// Geographic datum is offset from McHenry's mapped center to account for
// the authored library model's local center around (5,-24); see refs/README.md.
const UCSC_DATUM = { lat: 36.9954384, lon: -122.0588675 };
const toLocal = (lat, lon) => ({
    x: (lon - UCSC_DATUM.lon) * 111000 * Math.cos(UCSC_DATUM.lat * Math.PI / 180),
    z: (UCSC_DATUM.lat - lat) * 111000
});
// Existing OSM centers and UCSC's official facilities GIS centers. Footprints
// are simplified, interpretive studio models rather than architectural surveys.
const CAMPUS_BUILDINGS = [
    { id: 'arc', name: 'Academic Resources Center', ...toLocal(36.9942954, -122.0595083), width: 24, depth: 16, height: 9, floors: 2, style: 'campusConcrete', description: 'Academic Resources Center, south of McHenry Library.' },
    { id: 'darc', name: 'Digital Arts Research Center', ...toLocal(36.9938544, -122.0605582), width: 20, depth: 14, height: 10, floors: 2, style: 'modernGlass', description: 'Digital Arts Research Center, a campus setting for art, media and research.' },
    { id: 'elena-baskin', name: 'Elena Baskin Visual Arts Center', ...toLocal(36.9946885, -122.0608294), width: 24, depth: 16, height: 9, floors: 2, style: 'campusConcrete', description: 'Elena Baskin Visual Arts Center, in the campus arts area west of McHenry Library.' },
    { id: 'arc-multipurpose', name: 'Academic Resource Center Multipurpose Building', ...toLocal(36.99411643, -122.05894524), width: 15, depth: 22, rotation: .202, height: 7, floors: 1, style: 'campusConcrete', description: 'A multipurpose space just southeast of the Academic Resource Center.' },
    { id: 'baskin-b', name: 'Elena Baskin Building B', ...toLocal(36.99487841, -122.06094707), width: 7, depth: 5, rotation: .044, height: 6, floors: 1, style: 'campusConcrete', description: 'One of the studios and classrooms in the Visual Arts complex.' },
    { id: 'baskin-g', name: 'Elena Baskin Building G', ...toLocal(36.99439723, -122.06053681), width: 22, depth: 17, rotation: .044, height: 7, floors: 1, style: 'campusConcrete', description: 'A building in UCSC’s Visual Arts complex.' },
    { id: 'baskin-i', name: 'Elena Baskin Building I', ...toLocal(36.99459163, -122.06010642), width: 10, depth: 10, rotation: -.482, height: 7, floors: 1, style: 'campusConcrete', description: 'Part of the wooded Visual Arts complex west of the library.' },
    { id: 'baskin-j', name: 'Elena Baskin Building J', ...toLocal(36.99433674, -122.06022285), width: 15, depth: 12, rotation: .044, height: 7, floors: 1, style: 'campusConcrete', description: 'One of the Visual Arts complex’s smaller buildings.' },
    { id: 'media-theater', name: 'Media Theater', ...toLocal(36.99520649, -122.06164246), width: 18, depth: 28, rotation: .102, height: 10, floors: 1, style: 'campusConcrete', description: 'The Media Theater in the Theater Arts complex.' },
    { id: 'hahn', name: 'Hahn Student Services', ...toLocal(36.99607934, -122.05701666), width: 40, depth: 40, rotation: -.152, height: 14, floors: 3, style: 'campusConcrete', description: 'Student services and advising, across the campus core east of McHenry.' },
    { id: 'kerr', name: 'Kerr Hall', ...toLocal(36.99699586, -122.0619657), width: 26, depth: 62, height: 14, floors: 3, style: 'campusConcrete', description: 'A campus administration building northwest of McHenry Library.' }
];
// Conservative axis-aligned extents contain each rotated studio footprint.
const boundsFor = b => {
    const c = Math.abs(Math.cos(b.rotation || 0)), s = Math.abs(Math.sin(b.rotation || 0));
    return { halfX: (b.width * c + b.depth * s) / 2, halfZ: (b.width * s + b.depth * c) / 2 };
};
const CAMPUS_PADS = [
    { x: 0, z: -35, minX: -29, maxX: 40, minZ: -60, maxZ: 32, margin: 14, arrival: true },
    ...CAMPUS_BUILDINGS.map(b => {
        const { halfX, halfZ } = boundsFor(b);
        return { ...b, minX: b.x - halfX - 3, maxX: b.x + halfX + 3,
            minZ: b.z - halfZ - 3, maxZ: b.z + halfZ + 3, margin: 8 };
    }),
    ...QUARRY_PADS
];

export class UCSCCampus {
    constructor(campusGroup, terrainHeightFn = null, regionalTerrain = null) {
        this.group = campusGroup;
        this.regionalTerrain = regionalTerrain;
        this.worldSize = 700;
        this.terrainResolution = 350; // two-metre vertices
        // Terrain height function provided by main.js to query regional terrain
        this.terrainHeightFn = terrainHeightFn;
        this.randomState = 0x55435343;
        this.treeNursery = createTreeNursery();
        this.buildingStudio = createBuildingStudio();
        this.landmarkStudio = createUcscLandmarkStudio(this.buildingStudio);
        this.treeSerial = 0;
    }

    // Set terrain height function after construction if needed
    setTerrainFunction(fn) {
        this.terrainHeightFn = fn;
    }

    async generate() {
        // Create local high-detail terrain for the campus area
        this.createTerrain();

        // This module adds local campus details on top
        this.createRedwoods();
        this.createMeadowFlowers();
        this.createBoulders();
        this.createPaths();
        this.createMcHenryLibrary();
        this.createArrivalCourt();
        this.createCampusBuildings();
        createQuarryPlaza(this.group, (x,z) => this.getTerrainHeight(x,z), this.buildingStudio, this.treeNursery);
        this.createArrivalMarkers();
        this.createMcHenryBridge();
        this.createChalkboards();
        this.createStudyCabins();
        this.createBenches();
    }

    createTerrain() {
        const geo = new THREE.PlaneGeometry(this.worldSize, this.worldSize, this.terrainResolution, this.terrainResolution);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            // PlaneGeometry lives in XY plane; after the -π/2 rotation, local
            // Y becomes world -Z, and local Z becomes world Y (height). So we
            // read X/Y to pick a horizontal vertex and write Z for height.
            const localX = pos.getX(i);
            const localY = pos.getY(i);
            // Convert plane-coords to group-local world XZ: +X stays +X,
            // but the plane's +Y maps to world -Z.
            const worldX = localX;
            const worldZ = -localY;
            pos.setZ(i, this._combinedHeight(worldX, worldZ));
        }
        geo.computeVertexNormals();
        const mat = new THREE.MeshStandardMaterial({ color: 0x4B7D3A, roughness: 0.95 }); // Lush Meadow Green
        const terrain = new THREE.Mesh(geo, mat);
        terrain.rotation.x = -Math.PI / 2;
        terrain.receiveShadow = true;
        // Ground is handled by the height field; it must not act as a wall
        // against the player's horizontal collision rays on a slope.
        terrain.userData.noCollision = true;
        this.group.add(terrain);
    }

    // Local procedural detail on top of the regional heightmap.
    // Kept small (~±1 m) so the campus still "reads" as procedurally
    // varied without fighting the real topography beneath it.
    _campusDetail(x, z) {
        let h = Math.sin(x * 0.03) * Math.cos(z * 0.025) * 0.6;
        h += Math.sin(x * 0.05) * Math.sin(z * 0.04) * 0.3;
        h += Math.sin(x * 0.11 + z * 0.07) * 0.15;
        return h;
    }

    // Edge blend: detail contribution fades to zero as we approach the
    // patch boundary, so the local mesh meets the regional terrain
    // exactly at the edge with no visible seam/dip.
    _edgeBlend(x, z) {
        const half = this.worldSize / 2;
        const margin = 80; // Wide fade so any residual mismatch disperses smoothly
        const edgeDist = Math.min(half - Math.abs(x), half - Math.abs(z));
        if (edgeDist >= margin) return 1;
        if (edgeDist <= 0) return 0;
        const t = edgeDist / margin;
        return t * t * (3 - 2 * t); // smoothstep
    }

    // Bilinearly-interpolated version of the regional heightmap, sampled at
    // the regional mesh's own grid spacing. Reproduces what the surrounding
    // regional mesh surface *actually renders* at a given point — i.e., a
    // low-pass-filtered version of the analytical elevation function.
    //
    // Why we need this: the local patch samples `terrainHeightFn` (the raw
    // analytical function) at 2 m, but the regional terrain around it
    // samples at ~23 m and interpolates linearly. The difference at any
    // single point is the "sub-grid" detail the regional mesh can't
    // represent — typically 1-3 m. At the patch boundary that manifests
    // as a visible step/ridge. By making the edge base match this
    // low-pass version, the seam closes cleanly.
    _regionalRenderedHeight(x, z) {
        if (this.regionalTerrain?.getRenderedElevationAtLocal) {
            return this.regionalTerrain.getRenderedElevationAtLocal(this.group.position.x + x, this.group.position.z + z) - this.group.position.y;
        }
        if (!this.terrainHeightFn) return 0;
        // 24 m spacing matches the Santa Cruz shoreline patch grid (~23×13).
        // Exact alignment to the regional grid isn't critical — any spacing
        // coarser than the highest-frequency detail wavelength works, because
        // what we need is just a low-pass version of the function.
        const gx = 24, gz = 24;
        const x0 = Math.floor(x / gx) * gx;
        const z0 = Math.floor(z / gz) * gz;
        const x1 = x0 + gx;
        const z1 = z0 + gz;
        const h00 = this.terrainHeightFn(x0, z0);
        const h10 = this.terrainHeightFn(x1, z0);
        const h01 = this.terrainHeightFn(x0, z1);
        const h11 = this.terrainHeightFn(x1, z1);
        const tx = (x - x0) / gx;
        const tz = (z - z0) / gz;
        const hx0 = h00 * (1 - tx) + h10 * tx;
        const hx1 = h01 * (1 - tx) + h11 * tx;
        return hx0 * (1 - tz) + hx1 * tz;
    }

    // The ONE authoritative height function for the local patch. Used
    // both to shape the terrain mesh and to place objects, so they
    // always line up.
    //
    // Edge (blend=0): height = regional-rendered → matches the surrounding
    //   regional terrain mesh surface at that exact point, no seam.
    // Interior (blend=1): height = raw analytical + campus detail
    //   → full high-frequency detail, sharp gulch, etc.
    // Between: smoothstep transition over an 80 m margin.
    _naturalHeight(x, z) {
        if (!this.terrainHeightFn) return 0;
        const blend = this._edgeBlend(x, z);
        // Interior fast path: most vertices have blend=1 and the
        // rendered/residual math collapses to (analytical + detail).
        if (blend >= 1) {
            return this.terrainHeightFn(x, z) + this._campusDetail(x, z);
        }
        const rendered = this._regionalRenderedHeight(x, z);
        if (blend <= 0) return rendered;
        const analytical = this.terrainHeightFn(x, z);
        const highFreqResidual = analytical - rendered;
        return rendered + highFreqResidual * blend + this._campusDetail(x, z) * blend;
    }

    // Flat foundations blend into the supplied regional terrain. The approach
    // slopes gently down from the library to give the front court its steps.
    _combinedHeight(x, z) {
        let height = this._naturalHeight(x, z);
        const smooth = t => t * t * (3 - 2 * t);
        // The strongest pad wins where graded margins meet. Applying the
        // blends serially would tilt a neighboring building's flat footprint.
        let strongest = 0, target = height;
        for (const pad of CAMPUS_PADS) {
            const dx = Math.max(pad.minX - x, 0, x - pad.maxX);
            const dz = Math.max(pad.minZ - z, 0, z - pad.maxZ);
            const distance = Math.hypot(dx, dz);
            if (distance >= pad.margin) continue;
            const weight = smooth(1 - distance / pad.margin);
            if (weight <= strongest) continue;
            let level = this._naturalHeight(pad.x, pad.z);
            if (pad.arrival) level -= 1.15 * smooth(THREE.MathUtils.clamp((z - 8) / 24, 0, 1));
            strongest = weight;
            target = level;
        }
        return THREE.MathUtils.lerp(height, target, strongest) - bridgeRavineDepth(x, z);
    }

    // Stable layout makes the campus recognizable between visits.
    random() {
        this.randomState = (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0;
        return this.randomState / 4294967296;
    }

    distanceToPath(x, z, a, b) {
        const dx = b.x - a.x, dz = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - (a.x + t * dx), z - (a.z + t * dz));
    }

    isNearRoute(x, z, clearance = 5) {
        return this.routeSegments().some(([a, b]) => this.distanceToPath(x, z, a, b) < clearance);
    }

    routeSegments() {
        return campusRouteSegments();
    }

    createRedwoods() {
        // UCSC's central campus is second-growth redwood and mixed-evergreen
        // forest, with open courts and grassland. These are interpretive
        // stands, not surveyed individual tree positions.
        const stands = [
            { x: -115, z: -115, rx: 100, rz: 90, count: 95 },
            { x: 110, z: -125, rx: 100, rz: 85, count: 95 },
            { x: -145, z: 30, rx: 95, rz: 95, count: 75 },
            { x: 145, z: 20, rx: 95, rz: 100, count: 75 },
            { x: -70, z: 135, rx: 95, rz: 65, count: 45 },
            { x: 100, z: 125, rx: 90, rz: 65, count: 45 }
        ];
        const plantings = [];
        for (const stand of stands) {
            let placed = 0;
            for (let attempt = 0; attempt < stand.count * 14 && placed < stand.count; attempt++) {
                const x = stand.x + (this.random() * 2 - 1) * stand.rx;
                const z = stand.z + (this.random() * 2 - 1) * stand.rz;
                if (Math.abs(x) > 270 || Math.abs(z) > 270 || this.isNearBuilding(x, z) ||
                    this.isNearRoute(x, z, 9) || Math.hypot(x, z - 12) < 18 ||
                    plantings.some(tree => Math.hypot(tree.x - x, tree.z - z) < 5.5)) continue;
                const seed = `ucsc-forest-${this.treeSerial++}`;
                const species = pickSpecies('santaCruz', seed);
                const height = SPECIES[species].height * (.75 + this.random() * .65);
                plantings.push({ x, y: this.getTerrainHeight(x, z), z, seed, species, height,
                    rotation: this.random() * Math.PI * 2 });
                placed++;
            }
        }
        this.group.add(this.treeNursery.createForest(plantings, { cellSize: 120 }));
        this.createForestUnderstory(plantings);
    }

    createForestUnderstory(plantings) {
        // Sparse stylized sword ferns, an actual shade-tolerant UCSC forest
        // understory species. A single low-poly batch keeps VR draw cost low.
        const vertices = [];
        for (let frond = 0; frond < 7; frond++) {
            const angle = frond * Math.PI * 2 / 7;
            const dx = Math.cos(angle), dz = Math.sin(angle), sx = -dz, sz = dx;
            for (let leaf = 1; leaf <= 5; leaf++) {
                const t = leaf / 6, radius = t * .8, y = .08 + .7 * t - .38 * t * t;
                const width = .14 * (1 - t * .6), back = .12;
                for (const side of [-1, 1]) vertices.push(
                    dx * radius, y, dz * radius,
                    dx * (radius - back) + sx * width * side, y - .035, dz * (radius - back) + sz * width * side,
                    dx * (radius - back), y - .06, dz * (radius - back)
                );
            }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.computeVertexNormals();
        const positions = [];
        for (let i = 0; i < plantings.length; i += 2) {
            const tree = plantings[i], angle = this.random() * Math.PI * 2, distance = 1.3 + this.random() * 2.5;
            const x = tree.x + Math.cos(angle) * distance, z = tree.z + Math.sin(angle) * distance;
            if (this.isNearBuilding(x, z) || this.isNearRoute(x, z, 7)) continue;
            positions.push({ x, z, y: this.getTerrainHeight(x, z), scale: .7 + this.random() * .8, rotation: this.random() * Math.PI * 2 });
        }
        const ferns = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ color: 0x3e663d, roughness: 1, side: THREE.DoubleSide }), positions.length);
        ferns.name = 'Forest sword ferns'; ferns.userData.noCollision = true;
        const dummy = new THREE.Object3D();
        positions.forEach((p, i) => { dummy.position.set(p.x, p.y, p.z); dummy.rotation.y = p.rotation; dummy.scale.setScalar(p.scale); dummy.updateMatrix(); ferns.setMatrixAt(i, dummy.matrix); });
        ferns.instanceMatrix.needsUpdate = true; ferns.computeBoundingSphere();
        this.group.add(ferns);
    }

    getTerrainHeight(x, z) {
        const half = this.worldSize / 2;
        // The mesh is a 2 m triangulated grid. Sampling its triangles keeps
        // feet and placed objects on the rendered surface between vertices.
        if (Math.abs(x) <= half && Math.abs(z) <= half) return this.renderedTerrainHeight(x, z);
        return this._combinedHeight(x, z);
    }

    createMeadowFlowers() {
        const colors = [0xFFAA00, 0xFFD700, 0x9B59B6, 0xE74C3C, 0xFFFFFF];
        const flowers = [];
        for (let i = 0; i < 300; i++) {
            const x = (this.random() - 0.5) * 200, z = (this.random() - 0.5) * 200;
            if (Math.sqrt(x * x + (z + 20) * (z + 20)) < 15 || Math.sqrt(x * x + (z + 20) * (z + 20)) > 60 || this.isNearRoute(x, z, 4) || this.isNearBuilding(x, z)) continue;
            const color = colors[Math.floor(this.random() * colors.length)];
            const scale = 0.4 + this.random() * 0.4;
            flowers.push({ x, z, y: this.getTerrainHeight(x, z), color, scale });
        }
        if (!flowers.length) return;

        // These are tiny decorative objects. Batch like parts across the whole
        // meadow rather than submitting seven draw calls and collision targets
        // for each blossom. Positions, colors and scales stay seed-stable.
        const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.015, 0.02, 0.4, 5),
            new THREE.MeshStandardMaterial({ color: 0x228B22 }), flowers.length);
        const petals = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 6, 5),
            new THREE.MeshStandardMaterial({ color: 0xFFFFFF }), flowers.length * 5);
        const centers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 5),
            new THREE.MeshStandardMaterial({ color: 0xFFD700 }), flowers.length);
        stems.name = 'Meadow flower stems'; petals.name = 'Meadow flower petals'; centers.name = 'Meadow flower centers';
        const transform = new THREE.Object3D();
        flowers.forEach((flower, index) => {
            const { x, y, z, scale } = flower;
            transform.position.set(x, y + .2 * scale, z);
            transform.scale.setScalar(scale); transform.updateMatrix(); stems.setMatrixAt(index, transform.matrix);
            transform.position.set(x, y + .4 * scale, z);
            transform.updateMatrix(); centers.setMatrixAt(index, transform.matrix);
            for (let petal = 0; petal < 5; petal++) {
                const angle = petal * Math.PI * 2 / 5;
                transform.position.set(x + Math.cos(angle) * .1 * scale, y + .4 * scale, z + Math.sin(angle) * .1 * scale);
                transform.updateMatrix();
                const offset = index * 5 + petal;
                petals.setMatrixAt(offset, transform.matrix);
                petals.setColorAt(offset, new THREE.Color(flower.color));
            }
        });
        for (const mesh of [stems, petals, centers]) {
            mesh.userData.noCollision = true;
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            this.group.add(mesh);
        }
    }

    createBoulders() {
        for (let i = 0; i < 25; i++) {
            const x = (this.random() - 0.5) * 200, z = (this.random() - 0.5) * 200;
            if (Math.sqrt(x * x + z * z) < 20 || this.isNearRoute(x, z, 7) || this.isNearBuilding(x, z)) continue;
            const b = this.createBoulder();
            b.position.set(x, this.getTerrainHeight(x, z), z);
            b.scale.setScalar(0.5 + this.random() * 1.5);
            this.group.add(b);
        }
    }

    createBoulder() {
        const geo = new THREE.IcosahedronGeometry(1, 1);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const d = 0.7 + this.random() * 0.5;
            pos.setXYZ(i, pos.getX(i) * d, pos.getY(i) * d * 0.7, pos.getZ(i) * d);
        }
        geo.computeVertexNormals();
        return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
            color: new THREE.Color().setHSL(0.08, 0.15, 0.45 + this.random() * 0.15),
            roughness: 0.95, flatShading: true
        }));
    }

    // Sample the same triangles used by PlaneGeometry, including coarse terrain interpolation.
    renderedTerrainHeight(x, z) {
        const resolution = this.terrainResolution;
        const step = this.worldSize / resolution;
        const half = this.worldSize / 2;
        const gx = Math.max(0, Math.min(resolution - 1, Math.floor((x + half) / step)));
        const gz = Math.max(0, Math.min(resolution - 1, Math.floor((z + half) / step)));
        const x0 = -half + gx * step, z0 = -half + gz * step;
        const tx = Math.max(0, Math.min(1, (x - x0) / step));
        const tz = Math.max(0, Math.min(1, (z - z0) / step));
        const a = this._combinedHeight(x0, z0), b = this._combinedHeight(x0, z0 + step);
        const c = this._combinedHeight(x0 + step, z0 + step), d = this._combinedHeight(x0 + step, z0);
        return tx + tz <= 1 ? a * (1 - tx - tz) + b * tz + d * tx
            : b * (1 - tx) + c * (tx + tz - 1) + d * (1 - tz);
    }

    createPaths() {
        createCampusPaths(this.group, (x, z) => this.renderedTerrainHeight(x, z));
    }

    createArrivalCourt() {
        const concrete = new THREE.MeshStandardMaterial({ color: 0xc1b9aa, roughness: .94 });
        const grass = new THREE.MeshStandardMaterial({ color: 0x648457, roughness: 1 });
        const railMat = new THREE.MeshStandardMaterial({ color: 0x666c68, roughness: .65, metalness: .3 });
        // Broad, gently rising concrete treads at left. The right-hand path
        // remains unobstructed, and the step heights stay within the player's
        // step allowance. Their lower edges sink into the graded terrain.
        for (let i = 0; i < 7; i++) {
            const z = 19 - i * 1.5;
            const top = this.getTerrainHeight(-12, z - .75) + .07;
            const step = new THREE.Mesh(new THREE.BoxGeometry(19, .4, 1.52), concrete);
            step.position.set(-12, top - .2, z); step.receiveShadow = true;
            this.group.add(step);
        }
        // A discrete center handrail provides the composition of the reference
        // courtyard while retaining a clear route along either side.
        const rail = new THREE.Group();
        for (let i = 0; i < 3; i++) {
            const z = 10 + i * 4;
            const post = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .9, 6), railMat);
            post.position.set(-12, this.getTerrainHeight(-12, z) + .52, z); rail.add(post);
        }
        const railStart = new THREE.Vector3(-12, this.getTerrainHeight(-12, 10) + .98, 10);
        const railEnd = new THREE.Vector3(-12, this.getTerrainHeight(-12, 18) + .98, 18);
        const railMesh = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, railStart.distanceTo(railEnd), 6), railMat);
        railMesh.position.copy(railStart).add(railEnd).multiplyScalar(.5);
        railMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), railEnd.clone().sub(railStart).normalize());
        rail.add(railMesh); this.group.add(rail);

        // A raised lawn with concrete edging/seating anchors the right side of
        // the courtyard. Its solid foundation extends into the graded soil.
        const top = this.getTerrainHeight(20, 8) + .45;
        const bottom = Math.min(this.getTerrainHeight(8, 27), this.getTerrainHeight(32, 27)) - .4;
        const lawn = new THREE.Mesh(new THREE.BoxGeometry(25, top - bottom, 18), grass);
        lawn.position.set(19, (top + bottom) / 2, 18); lawn.receiveShadow = true; this.group.add(lawn);
        for (const spec of [
            { w: 25.5, d: .5, x: 19, z: 27 },
            { w: .5, d: 18, x: 6.5, z: 18 },
            { w: .5, d: 18, x: 31.5, z: 18 }
        ]) {
            const edge = new THREE.Mesh(new THREE.BoxGeometry(spec.w, .45, spec.d), concrete);
            edge.position.set(spec.x, top + .16, spec.z); this.group.add(edge);
        }
    }

    createCampusBuildings() {
        for (const spec of CAMPUS_BUILDINGS) {
            const profile = ({ arc: 'arc', darc: 'darc', hahn: 'hahn',
                'elena-baskin': 'baskin', 'baskin-b': 'baskin', 'baskin-g': 'baskin',
                'baskin-i': 'baskin', 'baskin-j': 'baskin' })[spec.id];
            const factory = profile ? this.landmarkStudio : this.buildingStudio;
            const building = factory.createBuilding({
                style: spec.style, width: spec.width, depth: spec.depth,
                height: spec.height, floors: spec.floors, seed: `ucsc-${spec.id}`,
                ...(profile ? { profile } : {})
            });
            building.position.set(spec.x, this.getTerrainHeight(spec.x, spec.z), spec.z);
            building.rotation.y = spec.rotation || 0;
            building.userData = { ...building.userData, isInteractable: true, name: spec.name,
                description: spec.description, type: 'building', interactionType: 'Visit' };
            this.group.add(building);
            // Name and wayfinding panel faces the approach to each building.
            const sign = createSign({ title: spec.name, preset: 'park', width: 5,
                height: .8, postHeight: 1.5, mount: 'post' });
            const signZ = spec.z + boundsFor(spec).halfZ + 3;
            sign.position.set(spec.x, this.getTerrainHeight(spec.x, signZ), signZ);
            this.group.add(sign);
        }
    }

    createArrivalMarkers() {
        // A modest freestanding wayfinding sign frames the court approach.
        const sign = createSign({ title: 'McHenry Library', subtitle: 'Courtyard and library',
            preset: 'park', width: 3.7, height: .9, postHeight: 1.6, mount: 'post' });
        sign.position.set(-27, this.getTerrainHeight(-27, -5), -5);
        this.group.add(sign);

        // An encounter location is already discoverable; its content comes later.
        const encounter = this.createChalkboard('Mathematics Encounter');
        encounter.position.set(-27, this.getTerrainHeight(-27, 10), 10);
        encounter.rotation.y = -0.25;
        this.group.add(encounter);
    }

    createMcHenryLibrary() {
        const lib = new THREE.Group();
        lib.userData = {
            name: 'McHenry Library', isInteractable: true, type: 'building', interactionType: 'Visit',
            description: 'UCSC\'s main library, a 1968 Brutalist landmark of raw concrete nestled among the redwoods. Walk around the building to find two doors you can enter: the Grateful Dead Archive and Faculty Office 4-12.'
        };

        // ============================================
        // McHenry Library - UCSC
        // Original 1968 Brutalist building (Warnecke) + 2008 Addition (Bora)
        //
        // Plan view: L / "9" shape
        //   - Original building: North/west portion, heavy concrete grid
        //   - 2008 Addition: South/east extension, more glass, lighter
        //   - Central courtyard / atrium between wings
        //   - Entrance from south, leading to commons
        //   - Stairwell towers with copper/patina cladding
        //   - 4 stories, flat roof with mechanical penthouse
        // ============================================

        // --- Materials ---
        // Original 1968 — warm raw concrete, heavier
        const concreteMat = new THREE.MeshStandardMaterial({
            color: 0xC0AD8A, emissive: 0x393126, roughness: 0.92, metalness: 0.02
        });
        // Horizontal spandrels — slightly darker concrete bands
        const spandrelMat = new THREE.MeshStandardMaterial({
            color: 0xB09A78, emissive: 0x30291f, roughness: 0.85, metalness: 0.03
        });
        // 2008 Addition — lighter, smoother concrete
        const additionConcreteMat = new THREE.MeshStandardMaterial({
            color: 0xD0C4A8, emissive: 0x3b352b, roughness: 0.8, metalness: 0.02
        });
        // Floor slab concrete
        const concreteSlabMat = new THREE.MeshStandardMaterial({
            color: 0xD4C4A4, emissive: 0x403729, roughness: 0.8
        });
        // Glass — dark tinted, reflective
        const glassMat = new THREE.MeshStandardMaterial({
            color: 0x6B99B0, emissive: 0x263c42, roughness: 0.05, metalness: 0.35, transparent: true, opacity: 0.55
        });
        // Addition glass — lighter, more transparent (40% fenestration)
        const additionGlassMat = new THREE.MeshStandardMaterial({
            color: 0x88B8D0, emissive: 0x293d40, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.5
        });
        // Copper/patina for stairwell towers
        const copperMat = new THREE.MeshStandardMaterial({
            color: 0x5B8C6B, emissive: 0x0A1A0E, roughness: 0.7, metalness: 0.4
        });
        // Dark window frame
        const frameMat = new THREE.MeshStandardMaterial({
            color: 0x3A3A3A, roughness: 0.6, metalness: 0.5
        });

        const baseY = 0;
        const buildingZ = -35;
        const floorHeight = 4.0;
        const numFloors = 4;
        const roofY = baseY + numFloors * floorHeight;

        // --- Wing Dimensions ---
        const wingWidth = 13;
        const eastWingWidth = 26;  // East wing is twice as wide (2008 addition)
        const northWingLen = 46;
        const eastWingLen = 52;
        const westWingLen = 24;

        // Each wing has dozens of identical facade members. The glass cores
        // already block passage, so these decorative members need neither
        // independent collision rays nor separate GPU submissions.
        const mullionGeometry = new THREE.BoxGeometry(1, 1, 1);
        const addMullions = (wing, w, h, d, spacing, frontWidth, frontDepth, material) => {
            const frontCount = Math.max(1, Math.floor(w / spacing));
            const sideCount = Math.max(1, Math.floor(d / spacing));
            const front = new THREE.InstancedMesh(mullionGeometry, material, (frontCount + 1) * 2);
            const side = new THREE.InstancedMesh(mullionGeometry, material, (sideCount + 1) * 2);
            const matrix = new THREE.Object3D();
            let index = 0;
            matrix.scale.set(frontWidth, h, frontDepth);
            for (let i = 0; i <= frontCount; i++) for (const z of [d / 2, -d / 2]) {
                matrix.position.set(-w / 2 + i * w / frontCount, h / 2, z);
                matrix.updateMatrix(); front.setMatrixAt(index++, matrix.matrix);
            }
            index = 0;
            matrix.scale.set(frontDepth, h, frontWidth);
            for (let i = 0; i <= sideCount; i++) for (const x of [w / 2, -w / 2]) {
                matrix.position.set(x, h / 2, -d / 2 + i * d / sideCount);
                matrix.updateMatrix(); side.setMatrixAt(index++, matrix.matrix);
            }
            for (const batch of [front, side]) {
                batch.name = 'Facade mullions';
                batch.userData.noCollision = true;
                batch.instanceMatrix.needsUpdate = true;
                wing.add(batch);
            }
        };

        // --- Helper: create a Brutalist wing (original 1968 style) ---
        const createBrutalistWing = (w, h, d, x, y, z) => {
            const wing = new THREE.Group();

            // Core glass box (recessed behind grid)
            const core = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, h - 0.3, d - 0.6), glassMat);
            core.position.set(0, h / 2 + 0.15, 0);
            wing.add(core);

            // Thick horizontal spandrels at floor and ceiling
            [0.15, h - 0.1].forEach(spY => {
                const spandrel = new THREE.Mesh(
                    new THREE.BoxGeometry(w + 0.3, 0.55, d + 0.3), spandrelMat
                );
                spandrel.position.set(0, spY, 0);
                spandrel.castShadow = true;
                wing.add(spandrel);
            });

            addMullions(wing, w, h, d, 3.8, .4, .45, concreteMat);

            wing.position.set(x, y, z);
            return wing;
        };

        // --- Helper: create an Addition wing (2008 style) ---
        const createAdditionWing = (w, h, d, x, y, z) => {
            const wing = new THREE.Group();

            // More prominent glass
            const core = new THREE.Mesh(
                new THREE.BoxGeometry(w - 0.4, h - 0.2, d - 0.4), additionGlassMat
            );
            core.position.set(0, h / 2 + 0.1, 0);
            wing.add(core);

            // Thinner spandrels
            [0.1, h - 0.05].forEach(spY => {
                const spandrel = new THREE.Mesh(
                    new THREE.BoxGeometry(w + 0.2, 0.35, d + 0.2), additionConcreteMat
                );
                spandrel.position.set(0, spY, 0);
                spandrel.castShadow = true;
                wing.add(spandrel);
            });

            addMullions(wing, w, h, d, 4.5, .25, .3, additionConcreteMat);

            wing.position.set(x, y, z);
            return wing;
        };

        // ===== BUILD FLOOR BY FLOOR =====
        const northZ = buildingZ - westWingLen / 2;
        const eastX = northWingLen / 2 + eastWingWidth / 2 - wingWidth;  // Adjusted for wider wing
        const westX = -northWingLen / 2 + wingWidth / 2;

        for (let f = 0; f < numFloors; f++) {
            const floorY = baseY + f * floorHeight;

            // North Wing — original 1968 Brutalist
            lib.add(createBrutalistWing(
                northWingLen, floorHeight, wingWidth,
                0, floorY, northZ
            ));

            // West Wing — original 1968
            lib.add(createBrutalistWing(
                wingWidth, floorHeight, westWingLen,
                westX, floorY, buildingZ
            ));

            // East Wing — 2008 Addition (wider, longer, more glass)
            lib.add(createAdditionWing(
                eastWingWidth, floorHeight, eastWingLen,
                eastX, floorY, buildingZ + (eastWingLen - westWingLen) / 2
            ));

            // 4th Floor Bridge across atrium
            if (f === 3) {
                const atriumW = northWingLen - wingWidth * 2;
                const bridgeDepth = wingWidth * 0.35;
                const bridgeZ = buildingZ + westWingLen / 2 - bridgeDepth / 2;
                lib.add(createBrutalistWing(
                    atriumW, floorHeight, bridgeDepth,
                    0, floorY, bridgeZ
                ));

                // Support columns
                const colSpacing = atriumW / 3;
                for (let c = 0; c <= 3; c++) {
                    const col = new THREE.Mesh(
                        new THREE.CylinderGeometry(0.5, 0.6, f * floorHeight, 8), concreteMat
                    );
                    col.position.set(-atriumW / 2 + c * colSpacing, (f * floorHeight) / 2, bridgeZ);
                    col.castShadow = true;
                    lib.add(col);
                }
            }
        }

        // ===== ROOF =====
        const addRoof = (w, d, x, z) => {
            const r = new THREE.Mesh(new THREE.BoxGeometry(w + 1, 0.6, d + 1), concreteSlabMat);
            r.position.set(x, roofY, z);
            r.castShadow = true;
            lib.add(r);
        };
        addRoof(northWingLen, wingWidth, 0, northZ);
        addRoof(eastWingWidth, eastWingLen, eastX, buildingZ + (eastWingLen - westWingLen) / 2);
        addRoof(wingWidth, westWingLen, westX, buildingZ);

        // Rooftop mechanical penthouse
        const penthouse = new THREE.Mesh(new THREE.BoxGeometry(8, 2.5, 6), concreteMat);
        penthouse.position.set(0, roofY + 1.25, northZ);
        lib.add(penthouse);

        // ===== COPPER/PATINA STAIRWELL TOWERS =====
        const towerHeight = numFloors * floorHeight + 3;
        [
            { x: northWingLen / 2 + 3, z: northZ },
            { x: -northWingLen / 2 - 3, z: northZ },
            { x: eastX, z: buildingZ + eastWingLen / 2 + 3 }
        ].forEach(tp => {
            const tower = new THREE.Mesh(new THREE.BoxGeometry(5, towerHeight, 5), copperMat);
            tower.position.set(tp.x, towerHeight / 2, tp.z);
            tower.castShadow = true;
            lib.add(tower);
            const cap = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.4, 5.5), frameMat);
            cap.position.set(tp.x, towerHeight, tp.z);
            lib.add(cap);
        });

        // ===== SOUTH ENTRY PLAZA & READING GARDEN =====
        const entryZ = buildingZ + westWingLen / 2 + 3;

        // Entry plaza
        const plaza = new THREE.Mesh(new THREE.BoxGeometry(24, 0.3, 12), concreteSlabMat);
        plaza.position.set(0, 0.15, entryZ + 4);
        lib.add(plaza);

        // Entry canopy
        const canopy = new THREE.Mesh(
            new THREE.BoxGeometry(16, 0.3, 6),
            new THREE.MeshStandardMaterial({ color: 0xD8CDB0, roughness: 0.7, metalness: 0.05 })
        );
        canopy.position.set(0, floorHeight * 0.8, entryZ + 2);
        canopy.castShadow = true;
        lib.add(canopy);

        // Canopy support columns
        [-6, 6].forEach(cx => {
            const col = new THREE.Mesh(
                new THREE.CylinderGeometry(0.35, 0.35, floorHeight * 0.8, 8), concreteMat
            );
            col.position.set(cx, floorHeight * 0.4, entryZ + 4);
            lib.add(col);
        });

        // Reading garden benches
        for (let i = 0; i < 4; i++) {
            const bench = new THREE.Mesh(new THREE.BoxGeometry(3, 0.5, 0.8), concreteSlabMat);
            bench.position.set(-8 + i * 5, 0.25, entryZ + 10);
            lib.add(bench);
        }

        // ===== INTERIOR ENTRANCES =====
        // Pressing E on these portals loads a self-contained interior
        // scene (see js/interiors/). E again inside exits back here.
        lib.add(this._makeInteriorEntrance({
            name: 'Grateful Dead Archive',
            description: '"The largest archive of Grateful Dead memorabilia in existence" — UCSC Special Collections, donated 2008.',
            interiorId: 'gratefulDeadArchive',
            tint: 0xC43D3D,
            label: 'Grateful Dead Archive',
            // South face of east wing, clearly visible from approach
            x: 22, z: 6, rotY: 0
        }));
        lib.add(this._makeInteriorEntrance({
            name: 'Faculty Office 4-12',
            description: 'Mathematics faculty office on the 4th floor, overlooking the McHenry atrium.',
            interiorId: 'facultyOffice412',
            tint: 0x3A5B70,
            label: 'To Office 4-12 ↑',
            // Beside the main entry plaza so it's easy to find
            x: -8, z: -20, rotY: 0
        }));

        // Reference-inspired original wing: an open colonnade below a strong
        // continuous upper concrete band, with a gridded glass wing to the east.
        const upperBand = new THREE.Mesh(new THREE.BoxGeometry(28, 3.5, .55), concreteMat);
        upperBand.position.set(-9, 14.1, -24.5); lib.add(upperBand);
        for (const x of [-21, -16, -11, -6, -1]) {
            const pier = new THREE.Mesh(new THREE.BoxGeometry(.62, 11.9, .68), concreteMat);
            pier.position.set(x, 5.95, -24.5); pier.castShadow = true; lib.add(pier);
        }
        const warm = new THREE.MeshBasicMaterial({ color: 0xe5cba4,
            transparent: true, opacity: .32, depthWrite: false });
        for (let floor = 0; floor < 4; floor++) for (let column = 0; column < 6; column++) {
            if ((floor + column) % 4 === 0) continue;
            const litWindow = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.25), warm);
            litWindow.position.set(12 + column * 4.1, 2 + floor * 4, 5.23);
            litWindow.userData.noCollision = true; lib.add(litWindow);
        }
        // A soft warm layer behind the colonnade reads as interior light even
        // when the outdoor scene is shaded, without becoming an opaque wall.
        const colonnadeGlow = new THREE.Mesh(new THREE.PlaneGeometry(38, 9),
            new THREE.MeshBasicMaterial({ color: 0xd9bd96, transparent: true, opacity: .18, depthWrite: false }));
        colonnadeGlow.position.set(0, 6, -40.1);
        colonnadeGlow.userData.noCollision = true; lib.add(colonnadeGlow);

        lib.position.y = this.getTerrainHeight(0, buildingZ);
        this.group.add(lib);
    }

    // A glowing portal + sign that, on E-press, loads an interior scene.
    // Placed on the exterior of a building. Works as an ordinary
    // interactable — main.js picks up `interiorId` and runs the transition.
    _makeInteriorEntrance(opts) {
        const g = new THREE.Group();
        g.userData = {
            name: opts.name,
            description: opts.description || '',
            isInteractable: true,
            type: 'interiorEntrance',
            interactionType: 'Enter',
            interiorId: opts.interiorId
        };

        // Frame (tinted)
        const frameMat = new THREE.MeshStandardMaterial({
            color: opts.tint, emissive: opts.tint, emissiveIntensity: 0.25,
            roughness: 0.5, metalness: 0.2
        });
        // Door panel (darker)
        const doorMat = new THREE.MeshStandardMaterial({
            color: 0x1A1A1A, roughness: 0.85
        });
        // Subtle glow behind (emissive plane)
        const glowMat = new THREE.MeshBasicMaterial({
            color: opts.tint, transparent: true, opacity: 0.35
        });

        const W = 2.2, H = 3.2, D = 0.25;
        // Frame
        const top = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, 0.2, D), frameMat);
        top.position.set(0, H + 0.1, 0);
        g.add(top);
        for (const sx of [-1, 1]) {
            const side = new THREE.Mesh(new THREE.BoxGeometry(0.2, H + 0.2, D), frameMat);
            side.position.set(sx * (W / 2 + 0.15), H / 2, 0);
            g.add(side);
        }
        // Door panel
        const door = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.1), doorMat);
        door.position.set(0, H / 2, 0.04);
        g.add(door);
        // Glow
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.4, H + 0.5), glowMat);
        glow.position.set(0, H / 2, -0.05);
        glow.userData.noCollision = true;
        g.add(glow);
        // The shared sign family keeps entrance labels consistent with the
        // rest of the campus wayfinding; +Z faces approaching visitors.
        const sign = createSign({ title: opts.label, preset: 'park', width: 3.2,
            height: .6, mount: 'wall' });
        sign.position.set(0, H + .7, .13); g.add(sign);

        g.position.set(opts.x, 0, opts.z);
        g.rotation.y = opts.rotY || 0;
        return g;
    }

    // Keep trees and shrubs clear of the library, new buildings, and pads.
    isNearBuilding(x, z) {
        if (inQuarryClearing(x, z)) return true;
        if (x > -39 && x < 43 && z > -58 && z < 48) return true;
        return CAMPUS_BUILDINGS.some(b => {
            const { halfX, halfZ } = boundsFor(b);
            return Math.abs(x - b.x) < halfX + 5 && Math.abs(z - b.z) < halfZ + 5;
        });
    }

    createMcHenryBridge() {
        const bridge = createMcHenryBridge((x, z) => this.getTerrainHeight(x, z));
        this._bridgeSurfaceAt = bridge.surfaceAt;
        this.group.add(bridge.group);
    }

    // Used by XR to keep the wearer on the elevated deck without snapping
    // onto it when standing in the ravine below.
    getBridgeSurfaceHeight(x, z) {
        return this._bridgeSurfaceAt ? this._bridgeSurfaceAt(x, z) : null;
    }

    createChalkboards() {
        const positions = [
            { x: -35, z: 25, ry: Math.PI / 5, name: 'Algebra' },
            { x: 45, z: -5, ry: -Math.PI / 4, name: 'Geometry' },
            { x: -28, z: 50, ry: Math.PI / 3, name: 'Calculus' },
            { x: 48, z: 43, ry: -Math.PI / 6, name: 'Linear Algebra' },
            { x: -55, z: -15, ry: Math.PI / 8, name: 'Number Theory' }
        ];
        positions.forEach(p => {
            const board = this.createChalkboard(p.name);
            const h = this.getTerrainHeight(p.x, p.z);
            board.position.set(p.x, h, p.z);
            board.rotation.y = p.ry;
            this.group.add(board);
        });
    }

    createChalkboard(name) {
        const g = new THREE.Group();
        g.userData = {
            name, isInteractable: true, type: 'chalkboard', interactionType: 'Read',
            description: chalkDescription(name)
        };
        const pm = new THREE.MeshStandardMaterial({ color: 0x654321, roughness: 0.9 });
        const fm = new THREE.MeshStandardMaterial({ color: 0x4A3728, roughness: 0.8 });
        const bm = new THREE.MeshStandardMaterial({ color: 0x1A4030, roughness: 0.75 });

        [-1.3, 1.3].forEach(x => {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.5, 8), pm);
            post.position.set(x, 1.25, 0); post.castShadow = true; g.add(post);
        });
        const frame = new THREE.Mesh(new THREE.BoxGeometry(3, 2, 0.1), fm);
        frame.position.set(0, 1.8, 0); g.add(frame);
        const board = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.7, 0.05), bm);
        board.position.set(0, 1.8, 0.06); g.add(board);
        // Chalk writing on the slate face
        const face = new THREE.Mesh(
            new THREE.PlaneGeometry(2.6, 1.6),
            new THREE.MeshBasicMaterial({ map: chalkTexture(name) })
        );
        face.position.set(0, 1.8, 0.09);
        face.userData.noCollision = true;
        g.add(face);
        const tray = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 0.12), fm);
        tray.position.set(0, 0.9, 0.12); g.add(tray);

        return g;
    }

    createStudyCabins() {
        [{
            x: -35, z: 15, ry: Math.PI / 6, name: 'Quiet Study',
            description: 'A hushed one-room cabin tucked into the redwood shade, where the only sounds are turning pages and the occasional squirrel on the roof. Perfect for finals-week focus.'
        },
        {
            x: 40, z: -20, ry: -Math.PI / 4, name: 'Group Study',
            description: 'A cozy timber cabin for study sessions with friends — chalk-dusted problem sets, shared snacks, and arguments about lemmas that spill out onto the meadow.'
        }].forEach(p => {
            const cabin = this.createCabin(p.name, p.description);
            cabin.position.set(p.x, this.getTerrainHeight(p.x, p.z), p.z);
            cabin.rotation.y = p.ry;
            this.group.add(cabin);
        });
    }

    createCabin(name, description) {
        const g = new THREE.Group();
        g.userData = { name, isInteractable: true, type: 'cabin', interactionType: 'Visit', description };
        const lm = new THREE.MeshStandardMaterial({ color: 0x8B6914, roughness: 0.9 });
        const rm = new THREE.MeshStandardMaterial({ color: 0x5C4033, roughness: 0.85 });

        const floor = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 5), lm);
        floor.position.y = 0.15; g.add(floor);

        [[6, 3, 0.2, 0, 1.8, -2.4], [0.2, 3, 5, -2.9, 1.8, 0], [0.2, 3, 5, 2.9, 1.8, 0]].forEach(w => {
            const wall = new THREE.Mesh(new THREE.BoxGeometry(w[0], w[1], w[2]), lm);
            wall.position.set(w[3], w[4], w[5]); wall.castShadow = true; g.add(wall);
        });

        const roofGeo = new THREE.ConeGeometry(5, 2.5, 4);
        roofGeo.rotateY(Math.PI / 4);
        const roof = new THREE.Mesh(roofGeo, rm);
        roof.position.y = 4.5; roof.scale.set(1, 1, 0.7); roof.castShadow = true;
        g.add(roof);

        return g;
    }

    createBenches() {
        [{ x: -6, z: 3, ry: 0 }, { x: 6, z: 3, ry: 0 },
        { x: -15, z: -12, ry: Math.PI / 4 }, { x: 15, z: -15, ry: -Math.PI / 3 }].forEach(p => {
            const b = this.createBench();
            b.position.set(p.x, this.getTerrainHeight(p.x, p.z), p.z);
            b.rotation.y = p.ry;
            this.group.add(b);
        });
    }

    createBench() {
        const b = new THREE.Group();
        const wm = new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.85 });
        const mm = new THREE.MeshStandardMaterial({ color: 0x3C3C3C, roughness: 0.4, metalness: 0.7 });
        for (let i = 0; i < 4; i++) {
            const slat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.2), wm);
            slat.position.set(0, 0.5, -0.3 + i * 0.22); b.add(slat);
        }
        [-0.75, 0.75].forEach(x => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.6), mm);
            leg.position.set(x, 0.25, -0.15); b.add(leg);
        });
        return b;
    }

    dispose() { this.treeNursery.dispose(); this.landmarkStudio.dispose(); this.buildingStudio.dispose(); }

    getInteractables() {
        const interactables = [];
        this.group.traverse(obj => {
            if (obj.userData && obj.userData.isInteractable) {
                interactables.push(obj);
            }
        });
        return interactables;
    }
}

