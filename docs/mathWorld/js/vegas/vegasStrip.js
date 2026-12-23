/** LINQ arrival and a compressed walk toward Sphere. +X east, -Z north. */
import * as THREE from 'three';
import { createSign } from '../../devTools/signStudio/signs.js';
import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';

export class VegasStrip {
    constructor(group, terrainHeightFn = null) {
        this.group = group;
        this.terrainHeightFn = terrainHeightFn;
        this.interactables = [];
        this.elapsed = 0;
        this.buildingStudio = createBuildingStudio();
    }
    getTerrainHeight() { return 0; }
    getInteractables() { return this.interactables; }
    async generate() {
        this.materials = {
            paving: new THREE.MeshStandardMaterial({ color: 0x857d7b, roughness: 0.95 }),
            darkPaving: new THREE.MeshStandardMaterial({ color: 0x242b36, roughness: 0.95 }),
            concrete: new THREE.MeshStandardMaterial({ color: 0xd1c8b6, roughness: 0.8 }),
            wall: new THREE.MeshStandardMaterial({ color: 0x252b3a, roughness: 0.8 }),
            glass: new THREE.MeshStandardMaterial({ color: 0x334759, metalness: 0.3, roughness: 0.32 }),
            bronze: new THREE.MeshStandardMaterial({ color: 0x987657, metalness: 0.35, roughness: 0.55 }),
            pink: new THREE.MeshBasicMaterial({ color: 0xff5aa0 }),
            cyan: new THREE.MeshBasicMaterial({ color: 0x79e7f6 }),
            warm: new THREE.MeshBasicMaterial({ color: 0xffdfaa }),
            black: new THREE.MeshStandardMaterial({ color: 0x111824, roughness: 0.9 }),
            leaves: new THREE.MeshStandardMaterial({ color: 0x386458, roughness: 0.9 })
        };
        this.createLobby();
        this.createPromenade();
        this.createSphere();
        this.createHighRoller();
        this.createEncounter();
    }
    box(parent, width, height, depth, material, x, y, z, walkable = false) {
        const object = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
        object.position.set(x, y, z); object.receiveShadow = true;
        if (walkable) object.userData.noCollision = true;
        parent.add(object); return object;
    }
    // Wall signs share the same typography and materials across destinations.
    sign(parent, title, subtitle, x, y, z, width, height, angle = 0) {
        const face = createSign({ title, subtitle, width, height, preset: 'neon', mount: 'wall' });
        face.position.set(x, y, z); face.rotation.y = angle;
        parent.add(face);
        return face;
    }
    mark(group, name, description, verb = 'Explore') {
        group.userData = { isInteractable: true, name, description, type: 'landmark', interactionType: verb };
        this.interactables.push(group);
    }
    createLobby() {
        const m = this.materials;
        // Spawn is in the lobby at (0,0): the east wall is open, looking out to Sphere.
        this.box(this.group, 42, 0.08, 30, m.concrete, 0, 0.04, 0, true);
        this.box(this.group, 42, 0.4, 30, m.wall, 0, 7.6, 0, true);
        this.box(this.group, 1, 7.5, 30, m.wall, -20.5, 3.75, 0);
        this.box(this.group, 42, 7.5, 1, m.wall, 0, 3.75, -14.5);
        this.box(this.group, 42, 7.5, 1, m.wall, 0, 3.75, 14.5);
        // Two short piers leave a 13 m-wide walkable opening to the east.
        this.box(this.group, 1, 7.5, 8.5, m.wall, 20.5, 3.75, -10.75);
        this.box(this.group, 1, 7.5, 8.5, m.wall, 20.5, 3.75, 10.75);
        this.box(this.group, 1, 1, 13, m.wall, 20.5, 7, 0);
        this.sign(this.group, 'THE LINQ', 'HOTEL + EXPERIENCE', -19.9, 4.3, 0, 12, 3, Math.PI / 2);
        this.sign(this.group, 'PROMENADE  →', 'SPHERE  •  HIGH ROLLER', 20, 6, 0, 11, 1.5, -Math.PI / 2);
        for (const z of [-12.8, 12.8]) {
            this.box(this.group, 38, 0.1, 0.12, m.cyan, 0, 6.8, z, true);
            for (const x of [-14, -5, 5, 14]) this.box(this.group, 0.12, 5.8, 0.12, m.bronze, x, 3, z);
        }
        // Reception sits against the back wall, leaving the arrival and exit clear.
        this.box(this.group, 2.2, 1.1, 10, m.bronze, -15, 0.65, 0);
        this.box(this.group, 2.4, 0.15, 10.4, m.warm, -15, 1.25, 0, true);
        for (const x of [-10, 0, 10]) this.box(this.group, 4, 0.1, 1.1, m.warm, x, 7.35, 0, true);
        // A recognizable hotel tower rises behind the low lobby.
        this.box(this.group, 36, 36, 28, m.concrete, -2, 25.8, 0);
        for (let y = 10; y <= 40; y += 4) for (let z = -11; z <= 11; z += 5.5) {
            this.box(this.group, 0.08, 2.2, 3.5, m.glass, 16.05, y, z, true);
        }
        this.sign(this.group, 'THE LINQ', '', 16.12, 39, 0, 12, 3, Math.PI / 2);
    }
    createPromenade() {
        const m = this.materials;
        // Plaza and an uninterrupted eastbound route frame the view toward Sphere.
        this.box(this.group, 285, 0.12, 33, m.paving, 155, 0.06, -2, true);
        this.box(this.group, 30, 0.09, 430, m.darkPaving, -45, 0.05, 0, true);
        for (let z = -190; z <= 190; z += 22) this.box(this.group, 0.5, 0.02, 10, m.warm, -45, 0.11, z, true);
        for (let x = 27; x < 255; x += 18) {
            this.box(this.group, 0.14, 0.035, 32, m.concrete, x, 0.15, -2, true);
            for (const side of [-1, 1]) {
                const z = side * 18;
                this.box(this.group, 0.3, 4, 0.3, m.bronze, x, 2, z);
                this.box(this.group, 0.8, 0.25, 0.8, m.warm, x, 4, z, true);
            }
        }
        // Low facades and planters create a pedestrian scale without blocking the view.
        for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
            const x = 48 + i * 37, z = side * 30;
            const building = this.buildingStudio.createBuilding({
                style: 'modernGlass', width: 30, depth: 12, height: 7 + (i % 2) * 3,
                floors: 2, seed: `vegas-promenade-${side}-${i}`, color: 0x343b48
            });
            building.position.set(x, 0, z);
            building.rotation.y = side > 0 ? Math.PI : 0;
            this.group.add(building);
            this.box(this.group, 24, 0.18, 0.16, i % 2 ? m.pink : m.cyan, x, 6.5, z - side * 6.1, true);
            this.box(this.group, 4, 0.7, 3, m.concrete, x + 15, 0.35, side * 18);
            const shrub = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 6), m.leaves);
            shrub.position.set(x + 15, 1.6, side * 18); this.group.add(shrub);
        }
        const waypoint = new THREE.Group();
        waypoint.position.set(145, 0, -16);
        this.box(waypoint, 0.25, 3.4, 0.25, m.bronze, 0, 1.7, 0);
        this.sign(waypoint, 'SPHERE', 'FOLLOW THE PROMENADE  →', 0, 3.2, 0, 6.4, 1.5, -Math.PI / 2);
        this.mark(waypoint, 'The LINQ Promenade', 'A stylized route from the LINQ toward the High Roller and Sphere. Distances have been compressed for exploring on foot.');
        this.group.add(waypoint);
    }
    sphereTexture() {
        const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 512;
        const ctx = canvas.getContext('2d');
        const grad = ctx.createLinearGradient(0, 0, 0, 512); grad.addColorStop(0, '#2d287f'); grad.addColorStop(.36, '#a73eaa'); grad.addColorStop(.7, '#ee68ac'); grad.addColorStop(1, '#56d6df');
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 1024, 512);
        for (let j = 0; j < 8; j++) {
            ctx.beginPath(); for (let x = 0; x <= 1024; x += 8) {
                const y = 55 + j * 58 + Math.sin(x * Math.PI * 4 / 1024 + j * .8) * 25;
                if (!x) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = j % 2 ? 'rgba(255,212,238,.26)' : 'rgba(106,255,244,.32)'; ctx.lineWidth = 8; ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,255,255,.34)';
        for (let y = 4; y < 512; y += 8) for (let x = 0; x < 1024; x += 8) ctx.fillRect(x, y, 1.5, 1.5);
        const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; return tex;
    }
    createSphere() {
        const m = this.materials, site = new THREE.Group(); site.position.set(260, 0, -75);
        this.box(site, 125, 6, 100, m.wall, 0, 3, 0);
        this.sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshBasicMaterial({ map: this.sphereTexture() }));
        this.sphere.scale.set(62, 45, 62); this.sphere.position.y = 48; site.add(this.sphere);
        this.sign(site, 'SPHERE', 'LAS VEGAS', 0, 5, 50.2, 24, 4);
        this.mark(site, 'Sphere', 'A luminous landmark east of the Strip. This stylized exterior is a starting point for a future interactive experience.', 'Discover');
        this.group.add(site);
    }
    createHighRoller() {
        const m = this.materials, wheel = new THREE.Group(); wheel.position.set(125, 0, 72); wheel.rotation.y = Math.PI / 2;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(2, 5, 40, 8), m.concrete); base.position.set(-12, 20, 0); base.rotation.z = -0.48; wheel.add(base);
        const base2 = base.clone(); base2.position.x = 12; base2.rotation.z = 0.48; wheel.add(base2);
        this.wheelRotor = new THREE.Group(); this.wheelRotor.position.y = 48; wheel.add(this.wheelRotor);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(35, 0.48, 8, 96), m.cyan); this.wheelRotor.add(ring);
        for (let i = 0; i < 16; i++) {
            const a = i * Math.PI * 2 / 16;
            const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.16, 35, 0.16), m.concrete);
            spoke.position.set(Math.sin(a) * 17.5, Math.cos(a) * 17.5, 0); spoke.rotation.z = -a; this.wheelRotor.add(spoke);
            const cabin = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 7), m.warm);
            cabin.position.set(Math.sin(a) * 35, Math.cos(a) * 35, 0); this.wheelRotor.add(cabin);
        }
        this.mark(wheel, 'High Roller', 'The observation wheel at the LINQ Promenade, represented here at a walkable, compressed scale.');
        this.group.add(wheel);
    }
    createEncounter() {
        const m = this.materials, station = new THREE.Group(); station.position.set(55, 0, 12); station.rotation.y = Math.PI;
        this.box(station, 0.25, 2.4, 0.25, m.bronze, 0, 1.2, 0);
        this.box(station, 5.5, 2, 0.2, m.wall, 0, 2.8, 0);
        this.sign(station, 'MATHEMATICS ENCOUNTER', 'A future discovery will appear here', 0, 2.8, 0.12, 5.2, 1.7);
        this.mark(station, 'Mathematics Encounter', 'An interactive mathematical encounter will be added here in a future update.', 'Read');
        this.group.add(station);
    }
    dispose() { this.buildingStudio.dispose(); }
    update(delta) {
        if (this.sphere) this.sphere.rotation.y += delta * 0.035;
        if (this.wheelRotor) this.wheelRotor.rotation.z += delta * 0.015;
    }
}
