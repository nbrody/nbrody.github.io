/** Place d'Armes and an interpretive walk to Montréal's Old Port. */
import * as THREE from 'three';
import { createSign } from '../../devTools/signStudio/signs.js';
import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';

export class Montreal {
    constructor(group, terrainHeightFn = null) {
        this.group = group;
        this.terrainHeightFn = terrainHeightFn;
        this.interactables = [];
        this.buildingStudio = createBuildingStudio();
    }
    getTerrainHeight() { return 0; }
    getInteractables() { return this.interactables; }
    async generate() {
        const standard = (color, roughness = .86) => new THREE.MeshStandardMaterial({ color, roughness });
        this.mat = {
            square: standard(0xb4a998), paving: standard(0x918a7f), grout: standard(0x807970),
            stone: standard(0xaaa9a2), stoneLight: standard(0xc7c5bb), dark: standard(0x303a42),
            copper: standard(0x678278), roof: standard(0x57616a), glass: standard(0x354e65, .35),
            windowGlow: new THREE.MeshBasicMaterial({ color: 0xcfa975 }),
            water: new THREE.MeshStandardMaterial({ color: 0x638e9e, roughness: .3, metalness: .12 }),
            bronze: standard(0x5f685e), leaves: standard(0x5c7a56), trunk: standard(0x685746),
            cream: standard(0xe4d8bf), wood: standard(0x745642), red: standard(0x873d3c),
            white: standard(0xe4e2d8)
        };
        this.createSquare();
        this.createBasilica();
        this.createOldTown();
        this.createStreetscape();
        this.createWaterfront();
        this.createTrees();
        this.createEncounter();
    }
    box(parent, w, h, d, mat, x, y, z, noCollision = false) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.set(x, y, z); mesh.receiveShadow = true;
        if (noCollision) mesh.userData.noCollision = true;
        parent.add(mesh); return mesh;
    }
    // Wall signs share the same typography and materials across destinations.
    sign(parent, title, subtitle, x, y, z, width, height, angle = 0) {
        const face = createSign({ title, subtitle, width, height, preset: 'civic', mount: 'wall' });
        face.position.set(x, y, z); face.rotation.y = angle;
        parent.add(face);
        return face;
    }
    mark(group, name, description, verb = 'Discover') {
        group.userData = { isInteractable: true, name, description, type: 'landmark', interactionType: verb };
        this.interactables.push(group);
    }
    createSquare() {
        const m = this.mat;
        this.box(this.group, 108, .1, 83, m.square, -4, .05, 0, true);
        // Paving joints establish scale and lead the eye across Place d'Armes.
        for (let x = -55; x <= 45; x += 5) this.box(this.group, .07, .025, 82, m.grout, x, .11, 0, true);
        for (let z = -40; z <= 40; z += 5) this.box(this.group, 105, .025, .07, m.grout, -4, .11, z, true);
        // A clear pedestrian branch leads toward the waterfront.
        this.box(this.group, 22, .1, 164, m.paving, 29, .06, 99, true);
        this.box(this.group, 90, .1, 22, m.paving, 70, .06, 155, true);
        for (let z = 25; z < 180; z += 8) this.box(this.group, 22, .025, .06, m.grout, 29, .12, z, true);
        // Small monument off the main sightline.
        const monument = new THREE.Group(); monument.position.set(-5, 0, -17);
        this.box(monument, 5, 1, 5, m.stone, 0, .5, 0);
        this.box(monument, 2.2, 4, 2.2, m.stoneLight, 0, 3, 0);
        this.box(monument, 1.4, 2.1, 1.4, m.bronze, 0, 6.05, 0);
        this.mark(monument, 'Place d’Armes', 'A historic public square facing Notre-Dame Basilica, at the heart of Old Montréal.');
        this.group.add(monument);
        for (const x of [-32, 15]) for (const z of [-30, 30]) {
            this.box(this.group, 4, .45, 1, m.wood, x, .52, z);
            for (const dx of [-1.5, 1.5]) this.box(this.group, .15, .5, .8, m.dark, x + dx, .25, z);
        }
        const direction = new THREE.Group(); direction.position.set(13, 0, 18);
        this.box(direction, .22, 3.5, .22, m.dark, 0, 1.75, 0);
        this.sign(direction, 'VIEUX-PORT  →', 'OLD PORT  •  PROMENADE', 0, 3.2, 0, 7, 1.5, -Math.PI / 2);
        this.mark(direction, 'Vieux-Montréal', 'From Place d’Armes, follow the paved branch toward a stylized Old Port and the St. Lawrence waterfront. Distances are compressed.');
        this.group.add(direction);
    }
    pointedWindow(parent, x, y, z, width, height, mat) {
        const shape = new THREE.Shape();
        shape.moveTo(-width / 2, 0); shape.lineTo(width / 2, 0); shape.lineTo(width / 2, height * .68);
        shape.lineTo(0, height); shape.lineTo(-width / 2, height * .68); shape.closePath();
        const window = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: mat, side: THREE.DoubleSide }));
        window.position.set(x, y, z); window.rotation.y = -Math.PI / 2; window.userData.noCollision = true; parent.add(window);
    }
    createBasilica() {
        const m = this.mat, church = new THREE.Group(); church.position.set(48, 0, 0);
        // West-facing twin-tower façade; simplified from the real basilica.
        this.box(church, 40, 20, 45, m.stone, 20, 10, 0);
        this.box(church, 2, 24, 45, m.stoneLight, 0, 12, 0);
        this.box(church, 2.4, 1.4, 46, m.stoneLight, -.1, 20.2, 0);
        // Low, steep roof over the nave.
        const roof = new THREE.Mesh(new THREE.ConeGeometry(25, 12, 4), m.roof);
        roof.rotation.y = Math.PI / 4; roof.scale.set(1.05, 1, 1.05); roof.position.set(20, 25, 0); church.add(roof);
        for (const z of [-17.5, 17.5]) {
            this.box(church, 11, 32, 10, m.stoneLight, 2, 16, z);
            this.box(church, 12.2, 1.1, 11.2, m.stone, 2, 29.5, z);
            this.box(church, 10.8, 1.4, 10, m.stone, 2, 33, z);
            const spire = new THREE.Mesh(new THREE.ConeGeometry(6.6, 8.5, 4), m.copper);
            spire.position.set(2, 38, z); spire.rotation.y = Math.PI / 4; church.add(spire);
            this.box(church, .3, 2.2, .3, m.copper, 2, 43, z);
            this.pointedWindow(church, -3.55, 19, z, 3.1, 7, 0x334e66);
            this.pointedWindow(church, -3.56, 10.3, z, 3.1, 6.5, 0x334e66);
        }
        // Arched portals and a rose-like central window distinguish the façade.
        for (const z of [-8.5, 0, 8.5]) {
            this.pointedWindow(church, -1.03, .35, z, 5.2, 8.5, 0x334048);
            this.pointedWindow(church, -1.04, 10, z, 3.5, 6, 0x49647a);
        }
        const rose = new THREE.Mesh(new THREE.RingGeometry(2.5, 3.3, 32), new THREE.MeshBasicMaterial({ color: 0xd2b87e, side: THREE.DoubleSide }));
        rose.position.set(-1.08, 19, 0); rose.rotation.y = -Math.PI / 2; rose.userData.noCollision = true; church.add(rose);
        for (const z of [-22, -12, 12, 22]) this.box(church, 2.8, 20, 1, m.stoneLight, -1.4, 10, z);
        this.sign(church, 'BASILIQUE NOTRE-DAME', 'PLACE D’ARMES', -3.66, 4.5, -12.7, 6, 1.4, -Math.PI / 2);
        this.mark(church, 'Basilique Notre-Dame de Montréal', 'The Gothic Revival basilica and its twin towers face Place d’Armes. This exterior is an interpretive model.', 'Visit');
        this.group.add(church);
    }
    createOldTown() {
        const m = this.mat;
        // Old-town blocks frame the square; the route at x=29 remains open.
        for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
            const x = -49 + i * 14, z = side * 54, h = 13 + (i % 3) * 3;
            const building = this.buildingStudio.createBuilding({
                style: 'civicStone', width: 13.3, depth: 18, height: h,
                floors: Math.floor(h / 4), seed: `old-town-${side}-${i}`,
                color: i % 2 ? 0xaaa9a2 : 0xe4d8bf
            });
            building.position.set(x, 0, z);
            building.rotation.y = side > 0 ? Math.PI : 0;
            this.group.add(building);
            if (i % 2 === 0) this.box(this.group, 10, .18, 1.6, m.red, x, 4.5, z - side * 9.8, true);
        }
        // A legible corner sign is visible before reaching the southward turn.
        this.sign(this.group, 'PLACE D’ARMES', 'VIEUX-MONTRÉAL', -42, 5, -44.8, 10, 2.2);
    }
    createStreetscape() {
        const m = this.mat;
        // Low details cluster at the edges so the arrival and port route remain open.
        const lampMetal = new THREE.MeshStandardMaterial({ color: 0x35413d, roughness: .7, metalness: .2 });
        const lampGlass = new THREE.MeshBasicMaterial({ color: 0xffe8b5 });
        const postGeo = new THREE.CylinderGeometry(.12, .2, 4.4, 8);
        const lightGeo = new THREE.SphereGeometry(.36, 8, 6);
        for (const x of [-41, -16, 11, 38]) for (const z of [-36, 36]) {
            const post = new THREE.Mesh(postGeo, lampMetal); post.position.set(x, 2.2, z); this.group.add(post);
            const light = new THREE.Mesh(lightGeo, lampGlass); light.position.set(x, 4.7, z); light.userData.noCollision = true; this.group.add(light);
        }
        // Flower planters echo the planted squares and café terraces of Old Montréal.
        const flowerMat = new THREE.MeshStandardMaterial({ color: 0xc57f78, roughness: 1 });
        const foliageMat = new THREE.MeshStandardMaterial({ color: 0x567653, roughness: 1 });
        const flowerGeo = new THREE.SphereGeometry(.17, 6, 4);
        for (const [x, z] of [[-47,-20], [13,-20], [-47,20], [13,20]]) {
            this.box(this.group, 4.2, .65, 1.3, m.stone, x, .33, z);
            this.box(this.group, 3.9, .35, 1, foliageMat, x, .79, z, true);
            for (let i = 0; i < 8; i++) {
                const bloom = new THREE.Mesh(flowerGeo, flowerMat);
                bloom.position.set(x - 1.7 + i * .48, 1.03 + (i % 2) * .08, z + (i % 2 ? .2 : -.2));
                bloom.userData.noCollision = true; this.group.add(bloom);
            }
        }
        // A small café terrace suggests life in the square without simulating a crowd.
        const canopy = new THREE.MeshStandardMaterial({ color: 0x965b4e, roughness: 1, side: THREE.DoubleSide });
        for (const x of [-22, -10, 2]) {
            const z = 38;
            this.box(this.group, .15, 2.7, .15, m.dark, x, 1.35, z);
            const parasol = new THREE.Mesh(new THREE.ConeGeometry(2.5, .8, 10), canopy);
            parasol.position.set(x, 2.8, z); parasol.userData.noCollision = true; this.group.add(parasol);
            this.box(this.group, 1.6, .12, 1.6, m.wood, x, 1.1, z);
            for (const dx of [-1.45, 1.45]) this.box(this.group, .8, .12, .8, m.wood, x + dx, .52, z);
        }
    }
    createWaterfront() {
        const m = this.mat;
        this.box(this.group, 440, .1, 80, m.water, 50, -.04, 222, true);
        this.box(this.group, 220, .24, 24, m.paving, 35, .12, 169, true);
        for (let x = -65; x <= 140; x += 6) {
            this.box(this.group, .14, 1.3, .14, m.dark, x, .65, 179);
        }
        this.box(this.group, 208, .12, .12, m.dark, 37, 1.24, 179);
        // Grande Roue: 60 m diameter, set beside the waterfront promenade.
        const wheel = new THREE.Group(); wheel.position.set(105, 0, 151);
        for (const side of [-1, 1]) {
            const support = new THREE.Mesh(new THREE.CylinderGeometry(.55, 1, 33, 8), m.white);
            support.position.set(side * 10, 15, 0); support.rotation.z = side * .35; wheel.add(support);
        }
        this.wheelRotor = new THREE.Group(); this.wheelRotor.position.y = 32; wheel.add(this.wheelRotor);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(30, .38, 8, 72), m.white); this.wheelRotor.add(rim);
        for (let i = 0; i < 16; i++) {
            const a = i * Math.PI * 2 / 16;
            const spoke = new THREE.Mesh(new THREE.BoxGeometry(.12, 30, .12), m.white);
            spoke.position.set(Math.sin(a) * 15, Math.cos(a) * 15, 0); spoke.rotation.z = -a; this.wheelRotor.add(spoke);
            const cabin = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), m.glass);
            cabin.position.set(Math.sin(a) * 30, Math.cos(a) * 30, 0); this.wheelRotor.add(cabin);
        }
        this.mark(wheel, 'La Grande Roue de Montréal', 'The 60-metre observation wheel stands in the Old Port, overlooking Montréal and the St. Lawrence.');
        this.group.add(wheel);
        const sign = new THREE.Group(); sign.position.set(29, 0, 150);
        this.box(sign, .22, 3.5, .22, m.dark, 0, 1.75, 0);
        this.sign(sign, 'VIEUX-PORT', 'FLEUVE SAINT-LAURENT', 0, 3.2, 0, 6, 1.5, Math.PI);
        this.mark(sign, 'Vieux-Port de Montréal', 'A stylized promenade beside the St. Lawrence River, inspired by Montréal’s Old Port.');
        this.group.add(sign);
    }
    // The nursery shares geometries and materials across the local trees.
    createTrees() {
        this.nursery = createTreeNursery();
        const positions = [[-43,-31],[-27,-31],[10,-31],[-43,31],[-27,31],[8,31],[17,66],[41,80],[17,112],[42,126],[-40,161],[-20,161]];
        positions.forEach(([x, z], i) => {
            const tree = this.nursery.createTree({
                species: i % 4 === 0 ? 'redOak' : 'sugarMaple', seed: `montreal-${i}`,
                height: 8 + (i % 3), season: 'autumn'
            });
            tree.position.set(x, this.getTerrainHeight(x, z), z);
            this.group.add(tree);
        });
    }
    dispose() { this.nursery?.dispose(); this.buildingStudio.dispose(); }
    createEncounter() {
        const m = this.mat, station = new THREE.Group(); station.position.set(-18, 0, 22); station.rotation.y = Math.PI;
        this.box(station, .18, 2.5, .18, m.dark, 0, 1.25, 0);
        this.box(station, 5.5, 2, .2, m.wood, 0, 2.7, 0);
        this.sign(station, 'MATHEMATICS ENCOUNTER', 'A future discovery will appear here', 0, 2.7, .12, 5.2, 1.7);
        this.mark(station, 'Mathematics Encounter', 'An interactive mathematical encounter will be added here in a future update.', 'Read');
        this.group.add(station);
    }
    update(delta) { if (this.wheelRotor) this.wheelRotor.rotation.z += delta * .012; }
}
