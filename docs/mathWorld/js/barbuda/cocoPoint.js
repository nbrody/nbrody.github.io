/** A coastal walk around the publicly mapped Cocoa Point beach. */
import * as THREE from 'three';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';
import { createSign } from '../../devTools/signStudio/signs.js';
import { coastInfo } from './barbudaTerrain.js';

// Starts on the landward edge of the public beach, facing the Caribbean.
export const BARBUDA_SPAWN = Object.freeze({ x: 45, z: 70, yaw: Math.PI / 2 });

export class CocoPointBeach {
    constructor(group, terrainHeightFn = null, regionalTerrain = null) {
        this.group = group; this.terrainHeightFn = terrainHeightFn; this.regionalTerrain = regionalTerrain;
        this.worldSize = 1600; this.resolution = 200; this.trees = createTreeNursery(); this.interactables = [];
    }
    rawHeight(x, z) {
        const measured = this.terrainHeightFn?.(x, z) ?? .6;
        const edge = this.worldSize / 2 - Math.max(Math.abs(x), Math.abs(z));
        if (!this.regionalTerrain?.getRenderedElevationAtLocal || edge >= 100) return measured;
        const regional = this.regionalTerrain.getRenderedElevationAtLocal(this.group.position.x + x, this.group.position.z + z) - this.group.position.y;
        return THREE.MathUtils.lerp(regional, measured, smoothstep(0, 100, edge));
    }
    getTerrainHeight(x, z) {
        return heightOnGrid(this.ground?.geometry.attributes.position, this.worldSize, this.resolution, x, z)
            ?? (this.terrainHeightFn?.(x, z) ?? .6);
    }
    getInteractables() { return this.interactables; }
    async generate() {
        const geo = new THREE.PlaneGeometry(this.worldSize, this.worldSize, this.resolution, this.resolution);
        const p = geo.attributes.position, colors = new Float32Array(p.count * 3), c = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), z = -p.getY(i), coast = coastInfo(x, z);
            p.setZ(i, this.rawHeight(x, z));
            c.set(coast.inside && coast.distance < 90 ? 0xead8bd : 0x9ea578);
            colors.set([c.r, c.g, c.b], i * 3);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geo.computeVertexNormals();
        this.ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
        this.ground.name = 'Cocoa Point beach terrain'; this.ground.rotation.x = -Math.PI / 2;
        this.ground.userData.noCollision = true; this.ground.receiveShadow = true; this.group.add(this.ground);
        this.createVegetation(); this.createShade(); this.createBoats(); this.createSunset();
        const sign = createSign({ title: 'COCOA POINT BEACH', subtitle: 'Barbuda · Caribbean Sea', preset: 'park', width: 3.5, height: .8, postHeight: 1.4 });
        sign.position.set(58, this.getTerrainHeight(58, 105), 105); sign.rotation.y = Math.PI / 2;
        sign.userData = { ...sign.userData, name: 'Cocoa Point Beach', type: 'landmark', isInteractable: true,
            description: 'A low, sandy beach on southern Barbuda, between the Caribbean Sea and Cocoa Bay.' };
        this.interactables.push(sign); this.group.add(sign);
    }
    createVegetation() {
        const plantings = [];
        for (let row = 0; row < 3; row++) for (let i = 0; i < 20; i++) {
            const z = -290 + i * 30 + (row % 2) * 12, x = 105 + row * 32 + (i % 3) * 7;
            if (!coastInfo(x, z).inside || Math.hypot(x - BARBUDA_SPAWN.x, z - BARBUDA_SPAWN.z) < 25) continue;
            const species = ['seaGrape', 'buttonwood', 'coconutPalm'][(i + row) % 3];
            plantings.push({ x, y: this.getTerrainHeight(x, z), z, species, seed: `cocoa-vegetation-${row}-${i}`,
                height: species === 'coconutPalm' ? 6.5 + (i % 3) : 4.4 + (i % 3) });
        }
        // A few low coastal plantings frame the arrival view without obstructing the shore.
        for (const [x, z, species, height, seed] of [
            [25, 85, 'coconutPalm', 7, 'arrival-palm-a'],
            [32, 90, 'coconutPalm', 6, 'arrival-palm-b'],
            [25, 52, 'seaGrape', 4, 'arrival-seagrape'],
        ]) {
            plantings.push({ x, y: this.getTerrainHeight(x, z), z, species, height, seed });
        }
        this.group.add(this.trees.createForest(plantings, { cellSize: 100 }));
    }
    createShade() {
        const wood = new THREE.MeshStandardMaterial({ color: 0x82654b, roughness: .95 });
        const fabric = new THREE.MeshStandardMaterial({ color: 0xe5d4ba, roughness: 1, side: THREE.DoubleSide });
        const x = 20, z = 57, y = this.getTerrainHeight(x, z), group = new THREE.Group();
        group.name = 'Beach shade'; group.position.set(x, y, z);
        for (const px of [-2.4, 2.4]) for (const pz of [-1.8, 1.8]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 2.6, 6), wood);
            post.position.set(px, 1.3, pz); group.add(post);
        }
        const roof = new THREE.Mesh(new THREE.BoxGeometry(5.2, .13, 4), fabric); roof.position.y = 2.65;
        roof.userData.noCollision = true; group.add(roof); this.group.add(group);
        for (const [lx, lz] of [[14, 63], [14, 68], [20, 49], [23, 49]]) {
            const seat = new THREE.Group(); seat.position.set(lx, this.getTerrainHeight(lx, lz), lz);
            seat.rotation.y = Math.PI / 2;
            const base = new THREE.Mesh(new THREE.BoxGeometry(.75, .18, 2.0), wood); base.position.y = .28; seat.add(base);
            const cushion = new THREE.Mesh(new THREE.BoxGeometry(.7, .08, 1.9), fabric); cushion.position.y = .41; cushion.userData.noCollision = true; seat.add(cushion);
            this.group.add(seat);
        }
    }
    createBoats() {
        const hull = new THREE.MeshStandardMaterial({ color: 0xf5f3e7, roughness: .68 });
        const dark = new THREE.MeshStandardMaterial({ color: 0x697d7c, roughness: .72 });
        const sail = new THREE.MeshStandardMaterial({ color: 0xf8ead2, roughness: .9, side: THREE.DoubleSide });
        const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(0, 8.3); shape.lineTo(4.2, .25); shape.closePath();
        const sailGeometry = new THREE.ShapeGeometry(shape);
        for (const [index, x, z, catamaran] of [[0, -95, 30, false], [1, -160, -100, true], [2, -190, 165, false]]) {
            const boat = new THREE.Group(); boat.name = catamaran ? 'Sailing catamaran' : 'Sailboat';
            boat.position.set(x, .45, z); boat.rotation.y = -.25 + index * .24;
            boat.userData = { name: boat.name, type: 'landmark', isInteractable: true, interactionType: 'Explore',
                description: 'A small sailboat anchored offshore in the Caribbean Sea.' };
            for (const side of catamaran ? [-1, 1] : [0]) {
                const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, .65, catamaran ? .75 : 1.8), hull);
                body.position.set(0, 0, side * 1.2); boat.add(body);
            }
            if (catamaran) { const bridge = new THREE.Mesh(new THREE.BoxGeometry(3, .15, 3.1), hull); bridge.position.y = .35; boat.add(bridge); }
            const mast = new THREE.Mesh(new THREE.CylinderGeometry(.065, .065, 8.5, 6), dark); mast.position.set(0, 4.5, 0); boat.add(mast);
            const canvas = new THREE.Mesh(sailGeometry, sail); canvas.position.set(0, .5, 0); canvas.userData.noCollision = true; boat.add(canvas);
            this.interactables.push(boat); this.group.add(boat);
        }
    }
    createSunset() {
        const disk = new THREE.Mesh(new THREE.CircleGeometry(155, 24), new THREE.MeshBasicMaterial({ color: 0xffdda4, transparent: true, opacity: .8, depthWrite: false, fog: false, side: THREE.DoubleSide }));
        disk.name = 'Sunset'; disk.position.set(-5200, 700, -350); disk.rotation.y = Math.PI / 2; disk.userData.noCollision = true; this.group.add(disk);
        const clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5),
            new THREE.MeshBasicMaterial({ color: 0xf5d1ad, transparent: true, opacity: .45, depthWrite: false, fog: false }), 7);
        const dummy = new THREE.Object3D();
        for (let i = 0; i < 7; i++) { dummy.position.set(-4800 + (i % 2) * 140, 950 + (i % 3) * 95, -1500 + i * 460);
            dummy.scale.set(170, 54, 300 + (i % 3) * 95); dummy.updateMatrix(); clouds.setMatrixAt(i, dummy.matrix); }
        clouds.name = 'Sunset clouds'; clouds.instanceMatrix.needsUpdate = true; clouds.userData.noCollision = true; this.group.add(clouds);
    }
    dispose() { this.trees.dispose(); }
}
