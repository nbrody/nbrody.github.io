/** A walkable interpretation of Laguna Beach's Main Beach and boardwalk. */
import * as THREE from 'three';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';
import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';
import { createSign } from '../../devTools/signStudio/signs.js';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { coastX, coastDistance, gpsToLocal } from './lagunaTerrain.js';

// Main Beach lifeguard tower: photograph and mapped coordinate in refs.
export const TOWER_GPS = Object.freeze({ lat: 33.541859, lon: -117.784561 });
export const TOWER_LOCAL = Object.freeze(gpsToLocal(TOWER_GPS.lat, TOWER_GPS.lon));
export const boardwalkX = z => coastX(z) + 87;

export class MainBeach {
    constructor(group, terrainHeightFn = null, regionalTerrain = null) {
        this.group = group; this.terrainHeightFn = terrainHeightFn; this.regionalTerrain = regionalTerrain;
        this.worldSize = 800; this.resolution = 200;
        this.trees = createTreeNursery(); this.buildings = createBuildingStudio();
    }
    rawHeight(x, z) {
        const measured = this.terrainHeightFn?.(x, z) ?? 1.8;
        const edge = this.worldSize / 2 - Math.max(Math.abs(x), Math.abs(z));
        if (!this.regionalTerrain?.getRenderedElevationAtLocal || edge >= 80) return measured;
        const rendered = this.regionalTerrain.getRenderedElevationAtLocal(this.group.position.x + x, this.group.position.z + z) - this.group.position.y;
        return THREE.MathUtils.lerp(rendered, measured, smoothstep(0, 80, edge));
    }
    getTerrainHeight(x, z) {
        return heightOnGrid(this.ground?.geometry.attributes.position, this.worldSize, this.resolution, x, z)
            ?? (this.terrainHeightFn?.(x, z) ?? 1.8);
    }
    async generate() {
        const geo = new THREE.PlaneGeometry(this.worldSize, this.worldSize, this.resolution, this.resolution), p = geo.attributes.position;
        const colors = new Float32Array(p.count * 3), color = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), z = -p.getY(i), d = coastDistance(x, z);
            p.setZ(i, this.rawHeight(x, z)); color.set(d < 75 ? 0xd4c29a : d < 118 ? 0x90a779 : 0xb3b2a0);
            colors.set([color.r, color.g, color.b], i * 3);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geo.computeVertexNormals();
        this.ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
        this.ground.name = 'Main Beach ground'; this.ground.rotation.x = -Math.PI / 2;
        this.ground.userData.noCollision = true; this.ground.receiveShadow = true; this.group.add(this.ground);
        this.createBoardwalk(); this.createTower(); this.createBeachFeatures(); this.createVillage(); this.createPalmTrees();
    }
    strip(name, offset, width, from, to, color) {
        const vertices = [], indices = [], steps = Math.ceil((to - from) / 3);
        for (let i = 0; i <= steps; i++) {
            const z = THREE.MathUtils.lerp(from, to, i / steps), x = coastX(z) + offset;
            for (const side of [-1, 1]) {
                const px = x + side * width / 2; vertices.push(px, this.getTerrainHeight(px, z) + .08, z);
            }
            if (i < steps) { const n = i * 2; indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
        }
        const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.setIndex(indices); geometry.computeVertexNormals();
        const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: .95, side: THREE.DoubleSide }));
        mesh.name = name; mesh.userData.noCollision = true; mesh.receiveShadow = true; this.group.add(mesh); return mesh;
    }
    createBoardwalk() {
        this.strip('Main Beach boardwalk', 87, 7, -210, 260, 0xb6a38b);
        this.strip('Coast Highway', 150, 20, -350, 350, 0x586061);
        this.strip('Coast Highway sidewalk', 135, 4, -350, 350, 0xc6bda9);
    }
    createTower() {
        const { x, z } = TOWER_LOCAL, tower = new THREE.Group();
        tower.name = 'Main Beach Lifeguard Tower'; tower.position.set(x, this.getTerrainHeight(x, z), z);
        tower.userData = { name: tower.name, type: 'landmark', isInteractable: true, interactionType: 'Explore',
            description: 'Laguna Beach’s distinctive white Main Beach lifeguard tower, interpreted from local photographs.' };
        const white = new THREE.MeshStandardMaterial({ color: 0xf1eee4, roughness: .88 });
        const turquoise = new THREE.MeshStandardMaterial({ color: 0x548b8b, roughness: .75 });
        const body = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 4.4, 8), white);
        body.position.y = 2.2; body.castShadow = true; tower.add(body);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.15, 8), white); roof.position.y = 4.95; roof.userData.noCollision = true; tower.add(roof);
        for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4, window = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, .1), turquoise);
            window.position.set(Math.sin(a) * 2.9, 3.1, Math.cos(a) * 2.9); window.rotation.y = a; window.userData.noCollision = true; tower.add(window);
        }
        const sign = createSign({ title: 'LAGUNA BEACH', subtitle: 'Lifeguard Department', preset: 'civic', width: 4.5, height: .85, mount: 'wall' });
        sign.position.set(0, 4.0, 3.0); tower.add(sign);
        this.group.add(tower);
    }
    createBeachFeatures() {
        const sandWood = new THREE.MeshStandardMaterial({ color: 0xd7d2be, roughness: .9 });
        const netMat = new THREE.MeshStandardMaterial({ color: 0xc6d2c9, transparent: true, opacity: .6, side: THREE.DoubleSide });
        for (const z of [-120, -65]) {
            const x = coastX(z) + 45, y = this.getTerrainHeight(x, z), court = new THREE.Group(); court.position.set(x, y, z);
            court.name = 'Main Beach volleyball';
            for (const side of [-1, 1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2.5, 6), sandWood); pole.position.set(side * 5, 1.25, 0); court.add(pole); }
            const net = new THREE.Mesh(new THREE.PlaneGeometry(10, 1), netMat); net.position.y = 1.8; net.userData.noCollision = true; court.add(net); this.group.add(court);
        }
        const sign = createSign({ title: 'MAIN BEACH', subtitle: 'Laguna Beach · Boardwalk', preset: 'park', width: 3.8, height: .8, postHeight: 1.5 });
        sign.position.set(boardwalkX(165) + 7, this.getTerrainHeight(boardwalkX(165) + 7, 165), 165); sign.rotation.y = Math.PI; this.group.add(sign);
    }
    createVillage() {
        for (const [i, z] of [-270, -190, -110, -30, 50, 135, 220, 300].entries()) {
            const x = coastX(z) + 180;
            const building = this.buildings.createBuilding({ style: i % 2 ? 'campusConcrete' : 'modernGlass', width: 26, depth: 18,
                height: 8 + i % 3 * 2, floors: 2, seed: `laguna-village-${i}` });
            building.position.set(x, this.getTerrainHeight(x, z), z); building.rotation.y = -.59; this.group.add(building);
        }
    }
    createPalmTrees() {
        const plantings = [];
        for (let i = 0; i < 15; i++) {
            const z = -225 + i * 35, x = coastX(z) + 115 + (i % 2) * 8;
            plantings.push({ x, z, y: this.getTerrainHeight(x, z), species: 'mexicanFanPalm', seed: `laguna-palm-${i}`, height: 12 + i % 4 });
        }
        this.group.add(this.trees.createForest(plantings, { cellSize: 100 }));
    }
    dispose() { this.trees.dispose(); this.buildings.dispose(); }
}
