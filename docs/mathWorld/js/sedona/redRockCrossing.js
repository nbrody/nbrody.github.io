/**
 * Sedona - Red Rock Crossing
 *
 * Origin (0, 0, 0 local) = Oak Creek at Red Rock Crossing,
 * real GPS 34.8244629, -111.8062666, elevation 3,950 ft.
 *
 * Coordinate conventions:
 *   -Z is north along Oak Creek
 *   +Z is south toward Cathedral Rock
 *   +X is east toward the red-rock buttes
 *
 * Devil's Kitchen and Birthing Cave are compressed into the north/northwest
 * of this same tile so the Sedona route can start at Soldier Pass and still
 * keep the original Oak Creek/Cathedral Rock scene reachable on foot.
 * See refs/topography.md for the real-world anchors.
 */
import * as THREE from 'three';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';
import { createMountain } from '../../devTools/mountainStudio/mountains.js';
import { createSign } from '../../devTools/signStudio/signs.js';

const CREEK_X = -38;
const CREEK_W = 14;
const CROSSING_Z = 0;
const TRAIL_W = 4;
const DEVILS_KITCHEN = { x: 56, z: -320 };
const BIRTHING_CAVE = { x: -345, z: -470 };

export class RedRockCrossing {
    constructor(locationGroup, terrainHeightFn = null) {
        this.group = locationGroup;
        this.worldSize = 1200;
        this.terrainResolution = 220;
        this.regionalTerrainFn = terrainHeightFn;
        this._waterMeshes = [];
        this._time = 0;
    }

    setTerrainFunction(fn) { this.regionalTerrainFn = fn; }

    async generate() {
        this.createMaterials();
        this.createTerrain();
        this.createCreek();
        this.createTrails();
        this.createDevilsKitchen();
        this.createBirthingCaveTrail();
        this.createCathedralRock();
        this.createCrossing();
        this.createCottonwoods();
        this.createJunipers();
        this.createDesertShrubs();
        this.createOverlooks();
        this.createSignage();
    }

    createMaterials() {
        this.mat = {
            water: new THREE.MeshStandardMaterial({
                color: 0x2F6E79, roughness: 0.18, metalness: 0.15,
                transparent: true, opacity: 0.82
            }),
            wetSand: new THREE.MeshStandardMaterial({ color: 0x8D6B4A, roughness: 0.96 }),
            sandstone: new THREE.MeshStandardMaterial({ color: 0xB5482F, roughness: 0.92 }),
            sandstoneDark: new THREE.MeshStandardMaterial({ color: 0x7A2F25, roughness: 0.94 }),
            caprock: new THREE.MeshStandardMaterial({ color: 0x4A332B, roughness: 0.98 }),
            trail: new THREE.MeshStandardMaterial({ color: 0xB98255, roughness: 0.95 }),
            bridgeWood: new THREE.MeshStandardMaterial({ color: 0x654733, roughness: 0.88 }),
            bark: new THREE.MeshStandardMaterial({ color: 0x6D5540, roughness: 0.9 }),
            cottonwood: new THREE.MeshStandardMaterial({ color: 0x6E8A43, roughness: 0.82 }),
            juniper: new THREE.MeshStandardMaterial({ color: 0x3F5D3A, roughness: 0.86 }),
            shrub: new THREE.MeshStandardMaterial({ color: 0x6C6B38, roughness: 0.9 }),
            sign: new THREE.MeshStandardMaterial({ color: 0xE6C179, roughness: 0.75 }),
            dark: new THREE.MeshStandardMaterial({ color: 0x2E211A, roughness: 0.8 }),
            caveShadow: new THREE.MeshStandardMaterial({ color: 0x1C1512, roughness: 1.0 }),
            paleSandstone: new THREE.MeshStandardMaterial({ color: 0xC96A42, roughness: 0.9 })
        };
    }

    // The regional callback is measured elevation relative to this level's
    // geographic origin. Small authored features preserve the existing creek
    // and interpretive sinkhole; they fade to zero at the tile boundary.
    localHeight(x, z) {
        const sampled = this.regionalTerrainFn ? this.regionalTerrainFn(x, z) : 0;
        const base = Number.isFinite(sampled) ? sampled : 0;
        const creekCenter = CREEK_X + Math.sin(z * 0.018) * 7 + Math.sin(z * 0.043) * 2;
        const creekDistance = Math.abs(x - creekCenter);
        let grading = 0;
        if (creekDistance < 26) {
            const t = 1 - creekDistance / 26;
            grading -= 3 * t * t;
        }
        const sinkDistance = Math.hypot(x - DEVILS_KITCHEN.x, z - DEVILS_KITCHEN.z);
        if (sinkDistance < 58) {
            const t = 1 - sinkDistance / 58;
            grading -= 12 * t * t;
        }
        // The compact cave representation needs a modest apron to meet its trail.
        grading += this.bump(x, z, BIRTHING_CAVE.x, BIRTHING_CAVE.z, 90, 80, 4);
        const edge = this.worldSize / 2 - Math.max(Math.abs(x), Math.abs(z));
        const t = Math.max(0, Math.min(1, edge / 70));
        const fade = t * t * (3 - 2 * t);
        return base + grading * fade;
    }

    bump(x, z, cx, cz, rx, rz, height) {
        const dx = (x - cx) / rx;
        const dz = (z - cz) / rz;
        return Math.exp(-(dx * dx + dz * dz)) * height;
    }

    distanceToSegment(x, z, x0, z0, x1, z1) {
        const dx = x1 - x0;
        const dz = z1 - z0;
        const lenSq = dx * dx + dz * dz;
        if (lenSq === 0) return Math.hypot(x - x0, z - z0);
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / lenSq));
        return Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t));
    }

    getTerrainHeight(x, z) {
        const half = this.worldSize / 2;
        if (Math.abs(x) <= half && Math.abs(z) <= half) {
            return this.renderedTerrainHeight(x, z);
        }
        const regional = this.regionalTerrainFn?.(x, z);
        return Number.isFinite(regional) ? regional : 0;
    }

    createTerrain() {
        const geo = new THREE.PlaneGeometry(
            this.worldSize, this.worldSize,
            this.terrainResolution, this.terrainResolution
        );
        const pos = geo.attributes.position;
        const colors = new Float32Array(pos.count * 3);

        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = -pos.getY(i);
            const h = this.localHeight(x, z);
            pos.setZ(i, h);

            const creekCenter = CREEK_X + Math.sin(z * 0.018) * 7;
            const creekDist = Math.abs(x - creekCenter);
            let r, g, b;
            if (creekDist < CREEK_W + 3 && h < -2.5) {
                r = 0.43; g = 0.37; b = 0.28;
            } else if (creekDist < 42) {
                r = 0.46; g = 0.48; b = 0.30;
            } else if (h > 22) {
                r = 0.62; g = 0.24; b = 0.16;
            } else if (h > 9) {
                r = 0.76; g = 0.38; b = 0.22;
            } else {
                r = 0.70; g = 0.47; b = 0.30;
            }
            const n = (Math.random() - 0.5) * 0.08;
            colors[i * 3] = Math.max(0, Math.min(1, r + n));
            colors[i * 3 + 1] = Math.max(0, Math.min(1, g + n));
            colors[i * 3 + 2] = Math.max(0, Math.min(1, b + n));
        }

        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geo.computeVertexNormals();

        const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
            vertexColors: true, roughness: 0.95, metalness: 0
        }));
        terrain.rotation.x = -Math.PI / 2;
        terrain.receiveShadow = true;
        terrain.userData.noCollision = true;
        this.group.add(terrain);
    }

    createCreek() {
        const segments = 70;
        const zMin = -430, zMax = 430;
        for (let i = 0; i < segments; i++) {
            const z0 = zMin + (zMax - zMin) * (i / segments);
            const z1 = zMin + (zMax - zMin) * ((i + 1) / segments);
            const x0 = CREEK_X + Math.sin(z0 * 0.018) * 7 + Math.sin(z0 * 0.043) * 2;
            const x1 = CREEK_X + Math.sin(z1 * 0.018) * 7 + Math.sin(z1 * 0.043) * 2;
            const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
            const nx = -dz / len * CREEK_W / 2, nz = dx / len * CREEK_W / 2;
            const y0 = this.getTerrainHeight(x0, z0) + .35;
            const y1 = this.getTerrainHeight(x1, z1) + .35;
            // A sloped strip follows the two sampled endpoints instead of
            // placing a horizontal plane at a midpoint on uneven terrain.
            const vertices = [
                x0 - nx, y0, z0 - nz, x0 + nx, y0, z0 + nz,
                x1 - nx, y1, z1 - nz, x1 + nx, y1, z1 + nz
            ];
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
            geometry.setIndex([0, 1, 2, 1, 3, 2]);
            geometry.computeVertexNormals();
            const water = new THREE.Mesh(geometry, this.mat.water);
            water.userData.noCollision = true;
            water.userData.baseY = 0;
            this.group.add(water);
            this._waterMeshes.push(water);
        }
    }

    createTrails() {
        this.addTrailSegment(-120, 0, 140, 0, TRAIL_W);
        this.addTrailSegment(-10, 0, 220, 135, TRAIL_W);
        this.addTrailSegment(40, -50, 260, -145, TRAIL_W * 0.8);
        this.addTrailSegment(84, -296, -70, -350, TRAIL_W);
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
        const a = this.localHeight(x0, z0), b = this.localHeight(x0, z0 + step);
        const c = this.localHeight(x0 + step, z0 + step), d = this.localHeight(x0 + step, z0);
        return tx + tz <= 1 ? a * (1 - tx - tz) + b * tz + d * tx
            : b * (1 - tx) + c * (tx + tz - 1) + d * (1 - tz);
    }

    addTrailSegment(x0, z0, x1, z1, width) {
        const dx = x1 - x0, dz = z1 - z0;
        const len = Math.hypot(dx, dz);
        if (!len) return;
        const nx = -dz / len * width / 2, nz = dx / len * width / 2;
        const steps = Math.ceil(len / 2.5);
        const vertices = [], indices = [];
        for (let i = 0; i <= steps; i++) {
            const t = i / steps, x = x0 + dx * t, z = z0 + dz * t;
            for (const side of [-1, 1]) {
                const px = x + nx * side, pz = z + nz * side;
                vertices.push(px, this.renderedTerrainHeight(px, pz) + 0.16, pz);
            }
            if (i < steps) {
                const v = 2 * i;
                indices.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        const trail = new THREE.Mesh(geo, this.mat.trail);
        trail.userData.noCollision = true;
        this.group.add(trail);
    }

    createDevilsKitchen() {
        const rimY = this.getTerrainHeight(DEVILS_KITCHEN.x + 38, DEVILS_KITCHEN.z);
        const sinkhole = new THREE.Group();
        sinkhole.position.set(DEVILS_KITCHEN.x, rimY, DEVILS_KITCHEN.z);
        sinkhole.userData = {
            name: "Devil's Kitchen Sinkhole",
            description: "An interpretive, compressed placement of Devil’s Kitchen, the Sedona sinkhole along Soldier Pass Trail. Its actual position is several kilometres north of Red Rock Crossing.",
            isInteractable: true,
            type: 'landmark',
            interactionType: 'Inspect'
        };

        // Follow the sampled terrain around the entire rim. The former flat
        // torus could hang many metres above the sloping ground after DEM use.
        const rimVertices = [], rimIndices = [], count = 64;
        for (let i = 0; i <= count; i++) {
            const angle = i * Math.PI * 2 / count;
            for (const radius of [34, 39]) {
                const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
                const y = this.getTerrainHeight(DEVILS_KITCHEN.x + x, DEVILS_KITCHEN.z + z) - rimY + .08;
                rimVertices.push(x, y, z);
            }
            if (i < count) {
                const v = 2 * i;
                rimIndices.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
            }
        }
        const rimGeometry = new THREE.BufferGeometry();
        rimGeometry.setAttribute('position', new THREE.Float32BufferAttribute(rimVertices, 3));
        rimGeometry.setIndex(rimIndices);
        rimGeometry.computeVertexNormals();
        const rim = new THREE.Mesh(rimGeometry, this.mat.sandstone);
        rim.name = 'Grounded sinkhole rim';
        rim.receiveShadow = true;
        rim.userData.noCollision = true;
        sinkhole.add(rim);

        // Small, deterministic rocks sit at the measured surface, leaving an
        // uninterrupted route through the interpretive site.
        for (let i = 0; i < 14; i++) {
            const angle = i * 2.39996, radius = 35 + (i % 3) * 2;
            const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
            const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(.5 + (i % 4) * .16, 0),
                i % 3 === 0 ? this.mat.sandstoneDark : this.mat.sandstone);
            rock.position.set(x, this.getTerrainHeight(DEVILS_KITCHEN.x + x, DEVILS_KITCHEN.z + z) - rimY + .2, z);
            rock.scale.y = .55;
            rock.userData.noCollision = true;
            sinkhole.add(rock);
        }

        this.group.add(sinkhole);
    }

    createBirthingCaveTrail() {
        const trailPoints = [
            [DEVILS_KITCHEN.x + 28, DEVILS_KITCHEN.z + 24],
            [-70, -350],
            [-190, -395],
            [BIRTHING_CAVE.x + 32, BIRTHING_CAVE.z + 46]
        ];
        for (let i = 0; i < trailPoints.length - 1; i++) {
            const [x0, z0] = trailPoints[i];
            const [x1, z1] = trailPoints[i + 1];
            this.addTrailSegment(x0, z0, x1, z1, TRAIL_W * (i === 2 ? 0.75 : 0.95));
        }

        // Small switchback climb into the alcove.
        this.addTrailSegment(-313, -424, -340, -452, TRAIL_W * 0.7);

        const cave = new THREE.Group();
        cave.position.set(BIRTHING_CAVE.x, this.getTerrainHeight(BIRTHING_CAVE.x, BIRTHING_CAVE.z), BIRTHING_CAVE.z);
        cave.rotation.y = -0.45;
        cave.userData = {
            name: 'Birthing Cave',
            description: 'An interpretive, compressed placement of the sandstone alcove reached from Long Canyon Trail. Its actual location is several kilometres north of Red Rock Crossing.',
            isInteractable: true,
            type: 'landmark',
            interactionType: 'Inspect'
        };

        const backWall = new THREE.Mesh(
            new THREE.CylinderGeometry(46, 58, 24, 28, 1, true, Math.PI * 0.08, Math.PI * 0.84),
            this.mat.paleSandstone
        );
        backWall.rotation.z = Math.PI / 2;
        backWall.position.set(0, 18, 0);
        backWall.scale.z = 0.55;
        backWall.castShadow = true;
        backWall.receiveShadow = true;
        cave.add(backWall);

        const mouth = new THREE.Mesh(
            new THREE.PlaneGeometry(48, 22),
            this.mat.caveShadow
        );
        mouth.position.set(0, 15, -5.4);
        mouth.rotation.y = Math.PI;
        cave.add(mouth);

        const floor = new THREE.Mesh(
            new THREE.CylinderGeometry(34, 44, 2, 28, 1, false, Math.PI * 0.1, Math.PI * 0.8),
            this.mat.sandstone
        );
        floor.rotation.z = Math.PI / 2;
        floor.position.set(0, 2.5, 4);
        floor.scale.z = 0.55;
        floor.receiveShadow = true;
        cave.add(floor);

        for (let i = 0; i < 10; i++) {
            const step = new THREE.Mesh(
                new THREE.BoxGeometry(8 - i * 0.35, 0.7, 2.8),
                this.mat.sandstoneDark
            );
            step.position.set(-25 + i * 5.5, 0.35 + i * 0.45, 22 - i * 2.6);
            step.rotation.y = -0.2;
            step.receiveShadow = true;
            cave.add(step);
        }

        this.group.add(cave);
    }

    createCathedralRock() {
        const base = new THREE.Group();
        base.position.set(238, this.getTerrainHeight(238, 95), 95);
        base.userData = {
            name: 'Cathedral Rock',
            description: "A stylized, compressed view of Cathedral Rock, the sandstone formation rising above Oak Creek southeast of Red Rock Crossing.",
            isInteractable: true,
            type: 'landmark',
            interactionType: 'Observe'
        };

        // Four distinct, seeded sandstone formations preserve the recognizable
        // clustered silhouette while sharing the Mountain Studio vocabulary.
        const spires = [
            { x: -38, z: 10, r: 24, h: 118 },
            { x: 0, z: -12, r: 30, h: 152 },
            { x: 36, z: 8, r: 22, h: 128 },
            { x: 72, z: 28, r: 17, h: 84 }
        ];
        for (const [i, s] of spires.entries()) {
            const spire = createMountain({
                preset: 'redRock', seed: `cathedral-spire-${i}`,
                width: s.r * 2, depth: s.r * 1.8, height: s.h,
                roughness: .65, castShadow: true
            });
            spire.position.set(s.x, this.getTerrainHeight(238 + s.x, 95 + s.z) - base.position.y, s.z);
            spire.rotation.y = s.x * .04;
            base.add(spire);
        }

        const shelf = createMountain({
            preset: 'redRock', seed: 'cathedral-apron', width: 170,
            height: 26, depth: 80, roughness: .3
        });
        shelf.position.set(12, 0, 12);
        shelf.rotation.y = -.12;
        base.add(shelf);
        this.group.add(base);
    }

    createCrossing() {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(86, 1.2, 5.5), this.mat.bridgeWood);
        const leftY = this.getTerrainHeight(-83, CROSSING_Z);
        const rightY = this.getTerrainHeight(3, CROSSING_Z);
        deck.position.set(-40, (leftY + rightY) / 2 + 1, CROSSING_Z);
        deck.rotation.z = Math.atan2(rightY - leftY, 86);
        deck.castShadow = true;
        deck.receiveShadow = true;
        deck.userData = {
            name: 'Red Rock Crossing',
            description: 'A historic crossing of Oak Creek and one of the loveliest spots in Sedona. On a still day the water catches a perfect reflection of Cathedral Rock — the classic postcard view.',
            isInteractable: true,
            type: 'landmark',
            interactionType: 'Cross'
        };
        this.group.add(deck);

        for (let i = 0; i < 9; i++) {
            const x = -78 + i * 9.5;
            const stone = new THREE.Mesh(
                new THREE.DodecahedronGeometry(2.2 + (i % 3) * 0.35, 0),
                this.mat.wetSand
            );
            stone.position.set(x, this.getTerrainHeight(x, 8) + 0.25, 8 + Math.sin(i) * 1.7);
            stone.scale.y = 0.35;
            stone.castShadow = true;
            this.group.add(stone);
        }
    }

    createCottonwoods() {
        const positions = [];
        for (let i = 0; i < 42; i++) {
            const z = -390 + Math.random() * 780;
            const x = CREEK_X + Math.sin(z * 0.018) * 7 + (Math.random() - 0.5) * 70;
            if (Math.abs(z) < 24 && x > -90 && x < 0) continue;
            positions.push({ x, z, s: 0.8 + Math.random() * 0.7 });
        }
        for (const p of positions) this.addTree(p.x, p.z, p.s, true);
    }

    createJunipers() {
        for (let i = 0; i < 70; i++) {
            const x = 20 + Math.random() * 360;
            const z = -380 + Math.random() * 760;
            if (x > 170 && z > 20 && z < 190) continue;
            this.addTree(x, z, 0.55 + Math.random() * 0.55, false);
        }
    }

    addTree(x, z, scale, cottonwood) {
        this.treeNursery ||= createTreeNursery();
        this.treeSeed = (this.treeSeed || 0) + 1;
        const tree = this.treeNursery.createTree({ species: cottonwood ? 'fremontCottonwood' : 'utahJuniper', seed: this.treeSeed });
        tree.position.set(x, this.getTerrainHeight(x, z), z);
        tree.scale.setScalar(scale);
        this.group.add(tree);
    }

    createDesertShrubs() {
        for (let i = 0; i < 140; i++) {
            const x = -180 + Math.random() * 570;
            const z = -410 + Math.random() * 820;
            if (Math.abs(x - CREEK_X) < 35) continue;
            const shrub = new THREE.Mesh(
                new THREE.SphereGeometry(1.1 + Math.random() * 1.4, 6, 4),
                this.mat.shrub
            );
            shrub.scale.y = 0.45;
            shrub.position.set(x, this.getTerrainHeight(x, z) + 0.55, z);
            shrub.castShadow = true;
            this.group.add(shrub);
        }
    }

    createOverlooks() {
        const platform = new THREE.Group();
        platform.position.set(86, this.getTerrainHeight(86, -84) + 0.25, -84);
        platform.userData = {
            name: 'Oak Creek Overlook',
            description: 'A quiet wooden platform above a bend in Oak Creek, where cottonwoods shade the year-round stream below. A fine place to pause and listen to the water on its way through red rock country.',
            isInteractable: true,
            type: 'viewpoint',
            interactionType: 'Look'
        };
        const deck = new THREE.Mesh(new THREE.BoxGeometry(22, 0.8, 12), this.mat.bridgeWood);
        deck.position.y = 0.4;
        deck.castShadow = true;
        deck.receiveShadow = true;
        platform.add(deck);
        for (const x of [-10, 10]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(1, 3, 12), this.mat.dark);
            rail.position.set(x, 2, 0);
            rail.castShadow = true;
            platform.add(rail);
        }
        this.group.add(platform);
    }

    createSignage() {
        this.addSign(98, -276, "Devil's Kitchen", 'Soldier Pass sinkhole');
        this.addSign(-92, -356, 'Birthing Cave Trail', 'Long Canyon branch');
        this.addSign(-304, -426, 'Birthing Cave', 'Sandstone alcove');
        this.addSign(-115, -18, 'Red Rock Crossing', 'Oak Creek');
        this.addSign(72, -106, 'Cathedral Rock View', 'Follow the red trail');
        this.addSign(170, 66, 'Cathedral Rock', '4,921 ft summit');
    }

    addSign(x, z, title, subtitle) {
        const sign = createSign({ title, subtitle, preset: 'park', mount: 'post',
            width: 12, height: 5, postHeight: 2.6, doubleSided: true });
        sign.position.set(x, this.getTerrainHeight(x, z), z);
        sign.userData = { ...sign.userData, name: title, description: subtitle,
            isInteractable: true, type: 'sign', interactionType: 'Read' };
        this.group.add(sign);
    }

    update(delta, elapsed) {
        this._time += delta;
        for (let i = 0; i < this._waterMeshes.length; i++) {
            const mesh = this._waterMeshes[i];
            mesh.position.y = mesh.userData.baseY + Math.sin(elapsed * 1.7 + i * 0.6) * 0.035;
        }
    }

    getInteractables() {
        const out = [];
        this.group.traverse(obj => {
            if (obj.userData && obj.userData.isInteractable) out.push(obj);
        });
        return out;
    }
}
