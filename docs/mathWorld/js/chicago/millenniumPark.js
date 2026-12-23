/** A walkable, map-informed interpretation of Chicago's Millennium Park. */
import * as THREE from 'three';
import { createSign } from '../../devTools/signStudio/signs.js';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';
import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';
import { gpsToLocal } from './chicagoTerrain.js';

export const PARK_FEATURES = Object.freeze({
    cloudGate: { lat: 41.8826813, lon: -87.6233399 },
    crownFountain: { lat: 41.8815886, lon: -87.6237530 },
    pavilion: { lat: 41.8835322, lon: -87.6218916 },
    wrigleySquare: { lat: 41.8836618, lon: -87.6239625 }
});

export class MillenniumPark {
    constructor(group, terrainHeightFn = null) {
        this.group = group;
        this.terrainHeightFn = terrainHeightFn;
        this.buildingStudio = createBuildingStudio();
        this.treeNursery = createTreeNursery();
        this.interactables = [];
        this.materials = [];
    }
    // The constructed park is level, but walkers outside it should continue
    // to follow the sampled regional ground instead of a global flat plane.
    getTerrainHeight(x, z) {
        return this.terrainHeightFn ? this.terrainHeightFn(x, z) : 0;
    }
    getInteractables() { return this.interactables; }
    material(options) { const m = new THREE.MeshStandardMaterial(options); this.materials.push(m); return m; }
    box(parent, name, width, height, depth, material, x, y, z, { walkable = false } = {}) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
        mesh.name = name; mesh.position.set(x, y, z); mesh.receiveShadow = true;
        if (walkable) mesh.userData.noCollision = true;
        parent.add(mesh); return mesh;
    }
    mark(group, name, description) {
        group.userData = { name, description, type: 'landmark', isInteractable: true, interactionType: 'Explore' };
        this.interactables.push(group);
    }
    async generate() {
        const m = this.m = {
            plaza: this.material({ color: 0xc7c7bc, roughness: .95 }),
            paths: this.material({ color: 0xd5d0c2, roughness: .93 }),
            lawn: this.material({ color: 0x73965f, roughness: 1 }),
            road: this.material({ color: 0x4d5456, roughness: 1 }),
            dark: this.material({ color: 0x3f4c4d, roughness: .85 }),
            silver: this.material({ color: 0xb9c8cf, metalness: .38, roughness: .24 }),
            water: this.material({ color: 0x6ba7b4, metalness: .15, roughness: .38 }),
            fountain: this.material({ color: 0x7391a1, metalness: .15, roughness: .4 }),
            warm: this.material({ color: 0xaaa99f, roughness: .9 })
        };
        // The park is built over structures; this graded surface is an
        // interpretation, while its position and regional heights are mapped.
        this.box(this.group, 'Millennium Park ground', 430, .08, 440, m.lawn, 40, .04, 10, { walkable: true });
        this.box(this.group, 'Michigan Avenue', 30, .10, 520, m.road, -105, .06, 0, { walkable: true });
        this.box(this.group, 'Michigan Avenue sidewalk', 11, .12, 520, m.paths, -85, .07, 0, { walkable: true });
        this.box(this.group, 'Randolph Street', 450, .10, 24, m.road, 40, .06, -200, { walkable: true });
        this.box(this.group, 'Cloud Gate plaza', 100, .13, 75, m.plaza, -5, .09, 0, { walkable: true });
        this.box(this.group, 'Chase Promenade', 16, .13, 400, m.paths, 36, .09, 0, { walkable: true });
        this.box(this.group, 'Fountain path', 56, .13, 12, m.paths, 4, .09, 110, { walkable: true });
        this.box(this.group, 'Pavilion path', 85, .13, 12, m.paths, 78, .09, -96, { walkable: true });
        this.createCloudGate(); this.createCrownFountain(); this.createPavilion(); this.createWrigleySquare();
        this.createSkyline(); this.createTrees(); this.createSigns();
    }
    createCloudGate() {
        const group = new THREE.Group(); group.name = 'Cloud Gate';
        this.mark(group, 'Cloud Gate', 'Anish Kapoor’s polished stainless-steel sculpture in Millennium Park, known locally as the Bean.');
        const geometry = new THREE.SphereGeometry(1, 64, 32), p = geometry.attributes.position;
        // Ellipsoid with a raised concave underside and grounded outer lobes:
        // a low-poly interpretation of its arched silhouette, not a scan.
        for (let i = 0; i < p.count; i++) {
            const sx = p.getX(i), sy = p.getY(i), sz = p.getZ(i);
            const arch = sy < 0 ? 3.6 * Math.pow(-sy, 3) * (1 - sx * sx) : 0;
            p.setXYZ(i, sx * 10.05, 5 + sy * 5 + arch - 4 * Math.pow(Math.abs(sx), 6), sz * 6.4);
        }
        geometry.computeVertexNormals();
        const bean = new THREE.Mesh(geometry, this.m.silver); bean.name = 'Cloud Gate sculpture'; bean.castShadow = true;
        group.add(bean); this.group.add(group);
    }
    createCrownFountain() {
        const { x, z } = gpsToLocal(PARK_FEATURES.crownFountain.lat, PARK_FEATURES.crownFountain.lon);
        const group = new THREE.Group(); group.position.set(x, 0, z); group.name = 'Crown Fountain';
        this.mark(group, 'Crown Fountain', 'Two illuminated glass towers frame a shallow reflecting pool in Millennium Park.');
        this.box(group, 'Fountain basin', 14, .08, 68, this.m.water, 0, .1, 0, { walkable: true });
        for (const end of [-1, 1]) {
            this.box(group, 'Crown Fountain tower', 12, 15, 3.5, this.m.fountain, 0, 7.5, end * 31);
            this.box(group, 'Fountain luminous panel', 9.4, 11.5, .08, this.m.silver, 0, 8, end * (31 - 1.79), { walkable: true });
        }
        this.group.add(group);
    }
    createPavilion() {
        const { x, z } = gpsToLocal(PARK_FEATURES.pavilion.lat, PARK_FEATURES.pavilion.lon);
        const group = new THREE.Group(); group.position.set(x, 0, z); group.name = 'Jay Pritzker Pavilion';
        this.mark(group, 'Jay Pritzker Pavilion', 'Frank Gehry’s outdoor concert pavilion and Great Lawn, interpreted as a place to explore.');
        this.box(group, 'Pavilion stage', 44, 1.1, 19, this.m.dark, 0, .55, 0);
        this.box(group, 'Pavilion backdrop', 40, 15, 2.5, this.m.dark, 0, 8.3, -8);
        // Folded silver ribbons evoke the irregular architectural canopy.
        for (let i = -4; i <= 4; i++) {
            const ribbon = this.box(group, 'Pavilion steel ribbon', 5, 15 + (4 - Math.abs(i)) * 1.7, .45,
                this.m.silver, i * 5, 13 + (4 - Math.abs(i)) * .6, -8.8, { walkable: true });
            ribbon.rotation.z = i * .075;
        }
        this.box(group, 'Pavilion lawn', 85, .07, 75, this.m.lawn, 0, .12, 50, { walkable: true });
        this.group.add(group);
    }
    createWrigleySquare() {
        const { x, z } = gpsToLocal(PARK_FEATURES.wrigleySquare.lat, PARK_FEATURES.wrigleySquare.lon);
        const group = new THREE.Group(); group.position.set(x, 0, z); group.name = 'Wrigley Square';
        this.mark(group, 'Wrigley Square', 'The semicircular Millennium Monument and fountain occupy the northwest corner of the park.');
        this.box(group, 'Wrigley Square paving', 45, .1, 30, this.m.plaza, 0, .08, 0, { walkable: true });
        const circle = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, .16, 28), this.m.water);
        circle.position.set(0, .18, 1); circle.userData.noCollision = true; group.add(circle);
        const colGeo = new THREE.CylinderGeometry(.35, .42, 7, 8);
        const columns = new THREE.InstancedMesh(colGeo, this.m.warm, 10), dummy = new THREE.Object3D();
        for (let i = 0; i < 10; i++) { const a = Math.PI * (.1 + .8 * i / 9); dummy.position.set(Math.cos(a) * 13, 3.5, -Math.sin(a) * 13); dummy.updateMatrix(); columns.setMatrixAt(i, dummy.matrix); }
        columns.instanceMatrix.needsUpdate = true; group.add(columns);
        this.group.add(group);
    }
    createSkyline() {
        // Interpreted streetwall, not claims about individual building footprints.
        for (let i = 0; i < 7; i++) {
            const building = this.buildingStudio.createBuilding({ style: i % 2 ? 'modernGlass' : 'campusConcrete',
                width: 27, depth: 27, height: 45 + (i % 3) * 18, floors: 9 + (i % 3) * 3,
                seed: `chicago-michigan-${i}`, color: i % 2 ? 0x84999c : 0xb1ab9d });
            building.position.set(-144, 0, -180 + i * 57); this.group.add(building);
        }
    }
    createTrees() {
        const plantings = [];
        for (const x of [57, 80, 145, 175]) for (let z = -175; z <= 175; z += 32) {
            // Keep the Great Lawn, sculpture approach and paths open.
            if ((x === 80 || x === 145) && z > -85 && z < 5) continue;
            plantings.push({ x, y: 0, z, region: 'chicago', seed: `chicago-park-${x}-${z}`, height: 9 + (Math.abs(z) % 4) });
        }
        this.group.add(this.treeNursery.createForest(plantings, { cellSize: 100 }));
    }
    createSigns() {
        const sign = createSign({ title: 'MILLENNIUM PARK', subtitle: 'Cloud Gate · Crown Fountain · Pavilion', preset: 'park', width: 4.5, height: .85, postHeight: 1.5 });
        sign.position.set(30, 0, 35); this.group.add(sign);
    }
    dispose() { this.treeNursery.dispose(); this.buildingStudio.dispose(); for (const material of this.materials) material.dispose(); }
}
