/** A walkable, festival-inspired Three Sisters Park interpretation. */
import * as THREE from 'three';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';
import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';
import { createSign } from '../../devTools/signStudio/signs.js';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { gpsToLocal } from './chillicotheTerrain.js';

// Public OpenStreetMap building, not an exact festival stage plan.
export const BARN_LOCAL = Object.freeze(gpsToLocal(40.896511, -89.504431));
export const CHILLICOTHE_SPAWN = Object.freeze({ x: 0, z: 72, yaw: 0 });
export class ThreeSistersPark {
    constructor(group, terrainHeightFn = null, regionalTerrain = null) {
        this.group = group; this.terrainHeightFn = terrainHeightFn; this.regionalTerrain = regionalTerrain;
        this.worldSize = 800; this.resolution = 200;
        this.trees = createTreeNursery(); this.buildings = createBuildingStudio();
    }
    rawHeight(x, z) {
        let measured = this.terrainHeightFn?.(x, z) ?? 0;
        // A gently graded event lawn, blending back to the measured contours.
        const d = Math.hypot(x, z + 25), stageGrade = this.terrainHeightFn?.(0, -25) ?? 0;
        measured = THREE.MathUtils.lerp(stageGrade, measured, smoothstep(24, 75, d));
        // Level the mapped barn footprint and retain the surrounding hillside.
        const barnGrade = this.terrainHeightFn?.(BARN_LOCAL.x, BARN_LOCAL.z) ?? 0;
        measured = THREE.MathUtils.lerp(barnGrade, measured, smoothstep(20, 38, Math.hypot(x - BARN_LOCAL.x, z - BARN_LOCAL.z)));
        const edge = this.worldSize / 2 - Math.max(Math.abs(x), Math.abs(z));
        if (this.regionalTerrain?.getRenderedElevationAtLocal && edge < 80) {
            const rendered = this.regionalTerrain.getRenderedElevationAtLocal(this.group.position.x + x, this.group.position.z + z) - this.group.position.y;
            measured = THREE.MathUtils.lerp(rendered, measured, smoothstep(0, 80, edge));
        }
        return measured;
    }
    getTerrainHeight(x, z) { return heightOnGrid(this.ground?.geometry.attributes.position, this.worldSize, this.resolution, x, z) ?? (this.terrainHeightFn?.(x, z) ?? 0); }
    async generate() {
        const geo = new THREE.PlaneGeometry(this.worldSize, this.worldSize, this.resolution, this.resolution), p = geo.attributes.position;
        const colors = new Float32Array(p.count * 3), color = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), z = -p.getY(i), d = Math.hypot(x, z + 25);
            p.setZ(i, this.rawHeight(x, z)); color.set(d < 85 ? 0x9bb86b : x > 85 ? 0x7d9d65 : 0x8ea86b);
            colors.set([color.r, color.g, color.b], i * 3);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geo.computeVertexNormals();
        this.ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
        this.ground.name = 'Three Sisters Park ground'; this.ground.rotation.x = -Math.PI / 2; this.ground.userData.noCollision = true; this.ground.receiveShadow = true; this.group.add(this.ground);
        this.makePaths(); this.makeStage(); this.makeMeadowDetails(); this.makeCamp(); this.makeBarn(); this.makeTrees(); this.makeSigns();
    }
    path(points, width, name) {
        const verts = [], indices = [];
        for (let i = 0; i < points.length - 1; i++) {
            const [ax, az] = points[i], [bx, bz] = points[i + 1], len = Math.hypot(bx - ax, bz - az), count = Math.ceil(len / 3);
            const nx = -(bz - az) / len * width / 2, nz = (bx - ax) / len * width / 2;
            const base = verts.length / 3;
            for (let j = 0; j <= count; j++) {
                const t = j / count, x = THREE.MathUtils.lerp(ax, bx, t), z = THREE.MathUtils.lerp(az, bz, t);
                for (const s of [-1, 1]) { const px = x + s * nx, pz = z + s * nz; verts.push(px, this.getTerrainHeight(px, pz) + .08, pz); }
                if (j < count) { const n = base + j * 2; indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
            }
        }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setIndex(indices); geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xb5aa88, roughness: 1, side: THREE.DoubleSide }));
        mesh.name = name; mesh.userData.noCollision = true; this.group.add(mesh);
    }
    makePaths() {
        this.path([[0, 180], [0, 70], [-28, 35], [-52, -80], [BARN_LOCAL.x, BARN_LOCAL.z]], 5, 'Meadow to barn path');
        this.path([[0, 100], [48, 110], [90, 105], [150, 145], [240, 160]], 4, 'Camping path');
    }
    makeStage() {
        const stage = new THREE.Group(); stage.name = 'Festival meadow stage'; stage.position.set(0, this.getTerrainHeight(0, -25), -25);
        stage.userData = { name: stage.name, type: 'landmark', isInteractable: true, interactionType: 'Explore', description: 'An original festival-inspired stage in the open meadow at Three Sisters Park.' };
        const dark = new THREE.MeshStandardMaterial({ color: 0x242f34, roughness: .82 });
        const roof = new THREE.MeshStandardMaterial({ color: 0x343c3b, roughness: .9 });
        const addBox = (w, h, d, x, y, z, mat = dark) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; stage.add(m); return m; };
        addBox(32, 1.4, 15, 0, .7, 0); addBox(33, .8, 16, 0, 14, 0, roof);
        addBox(31, 10, .4, 0, 7.2, -7, new THREE.MeshStandardMaterial({ color: 0x223033 }));
        for (const x of [-16, 16]) for (const z of [-7, 7]) addBox(.65, 13, .65, x, 7.3, z);
        for (const x of [-18, 18]) { addBox(2.7, 7, 2.5, x, 4.5, 5); for (let y = 2; y < 8; y += 2) addBox(2.2, .08, .1, x, y, 6.3, roof); }
        for (let x = -12; x <= 12; x += 4) { const lamp = new THREE.Mesh(new THREE.SphereGeometry(.42, 8, 6), new THREE.MeshStandardMaterial({ color: [0xf2c96a, 0x9bcbd2, 0xd99080][(x + 12) / 4 % 3], emissive: 0x493523 })); lamp.position.set(x, 12.8, 6); lamp.userData.noCollision = true; stage.add(lamp); }
        // A deliberately original sun-and-river graphic reads from the meadow
        // without copying any festival's artwork. All pieces face the audience.
        const graphic = new THREE.Group(); graphic.name = 'Sun and river stage backdrop'; graphic.userData.noCollision = true;
        const graphicMat = color => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
        const disc = (x, y, radius, color, z = -6.72) => { const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 32), graphicMat(color)); m.position.set(x, y, z); graphic.add(m); };
        disc(0, 8.3, 4.2, 0xe6ac62); disc(0, 8.3, 3.2, 0xf6d389, -6.70);
        // Layered ribbons suggest the Illinois River without a literal map.
        const ribbon = (y, color, depth) => {
            const shape = new THREE.Shape(); shape.moveTo(-11, y); shape.bezierCurveTo(-6, y + 1.0, -3, y - 1.2, 0, y - .1);
            shape.bezierCurveTo(4, y + 1, 7, y - .9, 11, y + .2); shape.lineTo(11, y - .65);
            shape.bezierCurveTo(7, y - 1.7, 4, y + .2, 0, y - .9); shape.bezierCurveTo(-3, y - 2, -6, y + .2, -11, y - .8); shape.closePath();
            const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), graphicMat(color)); mesh.position.z = depth; graphic.add(mesh);
        };
        ribbon(6.4, 0x6db4a7, -6.65); ribbon(5.1, 0x9dcfbe, -6.60);
        for (const x of [-12.5, 12.5]) {
            const panel = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 7.5), graphicMat(0x9e574e)); panel.position.set(x, 7.3, -6.65); graphic.add(panel);
            for (let i = 0; i < 5; i++) { const stripe = new THREE.Mesh(new THREE.PlaneGeometry(3.3, .45), graphicMat([0xe5bd79, 0x7cb1a0, 0xe2d8b9][i % 3])); stripe.position.set(x, 4.5 + i * 1.4, -6.60); graphic.add(stripe); }
        }
        stage.add(graphic);
        const stageName = createSign({ title: 'MEADOW STAGE', subtitle: 'THREE SISTERS PARK', preset: 'civic', width: 16, height: 2.4, mount: 'wall' });
        stageName.position.set(0, 13.9, 8.15); stageName.userData.noCollision = true; stage.add(stageName);
        // Thin diagonal steel members make the four uprights visibly trussed.
        const steel = new THREE.MeshStandardMaterial({ color: 0x929c94, metalness: .55, roughness: .55 });
        const strut = (a, b, radius = .10) => {
            const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), delta = end.clone().sub(start);
            const beam = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 6), steel);
            beam.position.copy(start).add(end).multiplyScalar(.5); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
            beam.userData.noCollision = true; stage.add(beam);
        };
        for (const x of [-16, 16]) {
            for (const dx of [-.55, .55]) strut([x + dx, 1.4, 7.45], [x + dx, 13.5, 7.45], .12);
            for (let y = 1.5; y < 13.1; y += 1.5) {
                strut([x - .55, y, 7.45], [x + .55, y + 1.5, 7.45], .075);
                strut([x + .55, y, 7.45], [x - .55, y + 1.5, 7.45], .075);
            }
        }
        for (let x = -15; x < 15; x += 2) strut([x, 13, 7.5], [x + 2, 13.7, 7.5], .07);
        // Guitar amps, monitor wedges and a drum kit give the stage a human scale.
        const equipment = new THREE.MeshStandardMaterial({ color: 0x131c1f, roughness: .85 });
        for (const x of [-11, -6, 6, 11]) addBox(2.4, .6, 1.4, x, 1.75, 5.9, equipment).userData.noCollision = true;
        for (const x of [-9, 9]) { addBox(2, 2, 1.2, x, 2.4, -3.8, equipment).userData.noCollision = true; }
        for (const [x, z, radius] of [[-1, -2, .8], [1, -2, .8], [0, -3, 1.15]]) {
            const drum = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 16), new THREE.MeshStandardMaterial({ color: 0x99b4ae, metalness: .35, roughness: .5 }));
            drum.position.set(x, 2.2, z); drum.userData.noCollision = true; stage.add(drum);
        }
        this.group.add(stage);
    }
    makeMeadowDetails() {
        const details = new THREE.Group(); details.name = 'Festival meadow details'; details.userData.noCollision = true;
        const poleMat = new THREE.MeshStandardMaterial({ color: 0xb49b73, roughness: .8 });
        const pennants = [0xdd845e, 0xe5b864, 0x70b2a7, 0xf1d9ac];
        // Side flags frame a clear, unobstructed central approach.
        for (const z of [12, 38, 63]) for (const x of [-27, 27]) {
            const flag = new THREE.Group(); flag.position.set(x, this.getTerrainHeight(x, z), z);
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, 8, 8), poleMat); pole.position.y = 4; flag.add(pole);
            const cloth = new THREE.Shape(); cloth.moveTo(0, 0); cloth.lineTo(x < 0 ? -3.2 : 3.2, -.7); cloth.lineTo(0, -2.0); cloth.closePath();
            const banner = new THREE.Mesh(new THREE.ShapeGeometry(cloth), new THREE.MeshStandardMaterial({ color: pennants[((z + (x < 0 ? 0 : 1)) % pennants.length)], side: THREE.DoubleSide }));
            banner.position.set(0, 7.7, 0); flag.add(banner); details.add(flag);
        }
        // Picnic blankets and low coolers sit to the sides of the walking route.
        for (let i = 0; i < 8; i++) {
            const x = (i % 2 ? 1 : -1) * (18 + (i % 3) * 5), z = 15 + Math.floor(i / 2) * 13;
            const picnic = new THREE.Group(); picnic.name = 'Meadow picnic'; picnic.position.set(x, this.getTerrainHeight(x,z), z);
            const mat = new THREE.Mesh(new THREE.BoxGeometry(3.2, .06, 2.5), new THREE.MeshStandardMaterial({ color: pennants[i % 4], roughness: 1 })); mat.position.y = .1; picnic.add(mat);
            const cooler = new THREE.Mesh(new THREE.BoxGeometry(.8, .6, .6), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xdbcbb0 : 0x648f8e })); cooler.position.set(.6, .4, .1); picnic.add(cooler);
            details.add(picnic);
        }
        this.group.add(details);
    }
    makeCamp() {
        const colors = [0xc65f50, 0xe2ad52, 0x5f9e99, 0x8e7fb0, 0xc88c63, 0x728fb1];
        const tentGeo = new THREE.ConeGeometry(3.5, 3.5, 4); tentGeo.rotateY(Math.PI / 4);
        for (let i = 0; i < 35; i++) {
            const x = 95 + (i % 7) * 22 + Math.sin(i * 13) * 5, z = -120 + Math.floor(i / 7) * 40 + Math.cos(i * 9) * 7;
            const tent = new THREE.Mesh(tentGeo, new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 1 }));
            tent.name = 'Festival camping tent'; tent.position.set(x, this.getTerrainHeight(x, z) + 1.75, z); tent.castShadow = true; this.group.add(tent);
        }
        const bus = new THREE.Group(); bus.name = 'Turquoise festival bus'; bus.position.set(78, this.getTerrainHeight(78, 115), 115); bus.rotation.y = -.2;
        bus.userData = { name: bus.name, type: 'landmark', isInteractable: true, interactionType: 'Explore', description: 'A brightly painted vintage bus beside the festival camp.' };
        const turquoise = new THREE.MeshStandardMaterial({ color: 0x48a89b, roughness: .75 }), cream = new THREE.MeshStandardMaterial({ color: 0xe8dfc3 }), glass = new THREE.MeshStandardMaterial({ color: 0x375d61, roughness: .28 });
        const box = (w,h,d,x,y,z,mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat); m.position.set(x,y,z); bus.add(m); return m; };
        box(3.8,3,10,0,2.4,0,turquoise); box(3.9,.5,10.2,0,4,0,cream);
        for (const side of [-1,1]) for (let z = -3.6; z <= 3.6; z += 1.8) box(.08,1,1.25,side*1.94,3,z,glass);
        box(3.2,1.2,.09,0,3.1,5.03,glass); box(3.85,.25,10.05,0,1.7,0,cream);
        for (const x of [-1.95,1.95]) for (const z of [-3.3,3.3]) { const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.65,.65,.4,12), new THREE.MeshStandardMaterial({color:0x262b2b})); wheel.rotation.z=Math.PI/2; wheel.position.set(x,.65,z); bus.add(wheel); }
        this.group.add(bus);
    }
    makeBarn() {
        const { x, z } = BARN_LOCAL, building = this.buildings.createBuilding({ style: 'campusConcrete', width: 19, depth: 28, height: 7, floors: 1, color: 0x963f36, seed: 'three-sisters-barn' });
        building.name = 'Three Sisters red barn'; building.position.set(x, this.getTerrainHeight(x, z), z);
        building.userData = { ...building.userData, name: building.name, type: 'landmark', isInteractable: true, interactionType: 'Explore', description: 'A red barn interpreted at a publicly mapped park building.' };
        const roof = new THREE.Mesh(new THREE.CylinderGeometry(0, 14.5, 5, 4, 1), new THREE.MeshStandardMaterial({ color: 0x665b53, roughness: 1 }));
        roof.rotation.y = Math.PI / 4; roof.scale.z = 1.47; roof.position.y = 9.5; roof.userData.noCollision = true; building.add(roof); this.group.add(building);
    }
    makeTrees() {
        const plantings = [], species = ['silverMaple', 'easternCottonwood', 'redOak'];
        // Irregular tree bands frame the meadow and shelter the camping area.
        for (let i = 0; i < 220; i++) {
            const angle = i * 2.399963, radius = 135 + (i * 37 % 245), x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
            if (Math.abs(x) < 33 && z > -80 && z < 200) continue;
            if (x > 90 && x < 250 && z > -140 && z < 160 && i % 3 !== 0) continue;
            if (Math.hypot(x - BARN_LOCAL.x, z - BARN_LOCAL.z) < 30 || Math.hypot(x - 78, z - 115) < 15) continue;
            plantings.push({ x, z, y: this.getTerrainHeight(x,z), species: species[i % 3], seed: `three-sisters-${i}`, height: 12 + (i * 7 % 13) });
        }
        this.group.add(this.trees.createForest(plantings, { cellSize: 100 }));
    }
    makeSigns() {
        for (const [title, subtitle, x, z] of [['THREE SISTERS PARK', 'Festival meadow', -13, 83], ['CAMPGROUNDS', 'Wooded camping', 55, 120]]) {
            const sign = createSign({ title, subtitle, preset: 'park', width: 4, height: .9, postHeight: 1.6 });
            sign.position.set(x, this.getTerrainHeight(x,z), z); this.group.add(sign);
        }
    }
    dispose() { this.trees.dispose(); this.buildings.dispose(); }
}
