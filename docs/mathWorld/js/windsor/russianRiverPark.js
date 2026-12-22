/** An interpretation of Guerneville River Park and the lower Russian River. */
import * as THREE from 'three';
import { createTreeNursery } from '../../devTools/treeNursery/trees.js';
import { createSign } from '../../devTools/signStudio/signs.js';
import { heightOnGrid, smoothstep } from '../shared/gradedTerrain.js';
import { gpsToLocal, riverCenterZ } from './windsorTerrain.js';

// Looking north toward the river from the south-bank grove.
export const RUSSIAN_RIVER_SPAWN = Object.freeze({ x: 12, z: -18, yaw: .12 });
// Public National Register coordinate for the historic pedestrian bridge.
export const BRIDGE_LOCAL = Object.freeze(gpsToLocal(38.501111, -122.994444));

export class RussianRiverPark {
    constructor(group, terrainHeightFn = null, regionalTerrain = null) {
        this.group = group; this.terrainHeightFn = terrainHeightFn; this.regionalTerrain = regionalTerrain;
        this.worldSize = 1000; this.resolution = 250; this.trees = createTreeNursery();
    }
    rawHeight(x, z) {
        const measured = this.terrainHeightFn?.(x, z) ?? 0;
        const edge = this.worldSize / 2 - Math.max(Math.abs(x), Math.abs(z));
        if (!this.regionalTerrain?.getRenderedElevationAtLocal || edge >= 100) return measured;
        const rendered = this.regionalTerrain.getRenderedElevationAtLocal(this.group.position.x + x, this.group.position.z + z) - this.group.position.y;
        return THREE.MathUtils.lerp(rendered, measured, smoothstep(0, 100, edge));
    }
    getTerrainHeight(x, z) {
        return heightOnGrid(this.ground?.geometry.attributes.position, this.worldSize, this.resolution, x, z)
            ?? (this.terrainHeightFn?.(x, z) ?? 0);
    }
    async generate() {
        const geo = new THREE.PlaneGeometry(this.worldSize, this.worldSize, this.resolution, this.resolution);
        const p = geo.attributes.position, colors = new Float32Array(p.count * 3), c = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), z = -p.getY(i), d = Math.abs(z - riverCenterZ(x));
            p.setZ(i, this.rawHeight(x, z));
            c.set(d < 63 ? 0xc1b69a : z > -50 && z < 290 && Math.abs(x) < 300 ? 0x8e9572 : 0x859a73);
            colors.set([c.r, c.g, c.b], 3 * i);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geo.computeVertexNormals();
        this.ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
        this.ground.name = 'River park terrain'; this.ground.rotation.x = -Math.PI / 2; this.ground.userData.noCollision = true; this.ground.receiveShadow = true; this.group.add(this.ground);
        this.makePaths(); this.makeForest(); this.makeLeafLitter(); this.makePicnic(); this.makeBridge(); this.makeSigns();
    }
    path(points, width, name) {
        const verts = [], indices = [];
        for (let i = 0; i < points.length - 1; i++) {
            const [ax, az] = points[i], [bx, bz] = points[i + 1], len = Math.hypot(bx - ax, bz - az), steps = Math.ceil(len / 2), base = verts.length / 3;
            const nx = -(bz - az) / len * width / 2, nz = (bx - ax) / len * width / 2;
            for (let j = 0; j <= steps; j++) {
                const t = j / steps, x = THREE.MathUtils.lerp(ax, bx, t), z = THREE.MathUtils.lerp(az, bz, t);
                for (const s of [-1, 1]) { const px = x + s * nx, pz = z + s * nz; verts.push(px, this.getTerrainHeight(px, pz) + .08, pz); }
                if (j < steps) { const n = base + 2 * j; indices.push(n, n+1, n+2, n+1, n+3, n+2); }
            }
        }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setIndex(indices); geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xc9bda2, roughness: 1, side: THREE.DoubleSide }));
        mesh.name = name; mesh.userData.noCollision = true; this.group.add(mesh);
    }
    makePaths() {
        this.path([[30, 220], [30, 100], [28, 30], [14, -12], [12, -55]], 3.2, 'Grove to river path');
        this.path([[28, 55], [0, 58], [-35, 76], [-80, 86], [-125, 70]], 3.5, 'Picnic grove path');
    }
    makeForest() {
        const plantings = [];
        // Seeded irregular tree bands leave the trail and picnic glades open.
        for (let i = 0; i < 330; i++) {
            const x = -450 + ((i * 137) % 900), z = -310 + ((i * 193) % 720);
            if (Math.abs(z - riverCenterZ(x)) < 58) continue;
            if (x > 15 && x < 45 && z > -45 && z < 230) continue;
            if (x > 2 && x < 22 && z > -75 && z < 0) continue;
            if (Math.hypot(x - RUSSIAN_RIVER_SPAWN.x, z - RUSSIAN_RIVER_SPAWN.z) < 18) continue;
            if (Math.abs(x - BRIDGE_LOCAL.x) < 15 && z < -30 && z > -240) continue;
            if (x > -130 && x < -45 && z > 45 && z < 115) continue;
            const species = i % 8 < 5 ? 'coastRedwood' : i % 8 < 7 ? 'californiaBay' : 'coastLiveOak';
            plantings.push({ x, z, y: this.getTerrainHeight(x,z), species, seed: `russian-river-grove-${i}`,
                height: species === 'coastRedwood' ? 23 + (i * 7 % 20) : 9 + (i * 3 % 9) });
        }
        // Two larger redwoods frame the arrival without blocking the path.
        for (const [i, x, z] of [[0, -12, -33], [1, 37, -35], [2, -27, 2], [3, 52, 9]]) {
            plantings.push({ x, z, y: this.getTerrainHeight(x,z), species: 'coastRedwood', seed: `arrival-${i}`, height: 30 + 3 * i });
        }
        this.group.add(this.trees.createForest(plantings, { cellSize: 100 }));
    }
    makeLeafLitter() {
        // Small irregular patches suggest the redwood duff without turning the
        // forest floor into colliders or an opaque single-color sheet.
        const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 5),
            new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, side: THREE.DoubleSide}), 850);
        mesh.name = 'Forest leaf litter'; mesh.userData.noCollision = true;
        const dummy = new THREE.Object3D(), colors = [0x867357, 0x9c8568, 0xa28b68, 0x697c5b];
        for (let i = 0; i < mesh.count; i++) {
            const x = -150 + ((i * 79) % 300), z = -55 + ((i * 113) % 240);
            dummy.position.set(x, this.getTerrainHeight(x,z) + .09, z); dummy.rotation.set(-Math.PI/2,0,i*.21);
            dummy.scale.set(.2+(i%5)*.12,.15+(i%7)*.08,1); dummy.updateMatrix(); mesh.setMatrixAt(i,dummy.matrix);
            mesh.setColorAt(i,new THREE.Color(colors[i % colors.length]));
        }
        mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; this.group.add(mesh);
    }
    makePicnic() {
        const wood = new THREE.MeshStandardMaterial({ color: 0x866b4d, roughness: 1 });
        const box = (g,w,h,d,x,y,z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), wood); m.position.set(x,y,z); g.add(m); };
        for (const [x,z,r] of [[-7,-26,.12],[31,-43,-.1],[-57,80,.12],[-82,102,-.1],[-105,68,.3],[63,84,-.2]]) {
            const table = new THREE.Group(); table.name = 'Park picnic table'; table.position.set(x, this.getTerrainHeight(x,z), z); table.rotation.y = r;
            box(table,3.2,.15,1.2,0,.8,0);
            for (const a of [-1,1]) { box(table,3,.12,.34,0,.45,a*.9); for (const b of [-1,1]) box(table,.12,.8,.12,b*1.2,.4,a*.45); }
            this.group.add(table);
        }
    }
    makeBridge() {
        const steel = new THREE.MeshStandardMaterial({ color: 0x687370, roughness: .8 });
        const deck = new THREE.MeshStandardMaterial({ color: 0xaaa79d, roughness: .95 });
        const bridge = new THREE.Group(); bridge.name = 'Historic Guerneville Bridge';
        bridge.position.set(BRIDGE_LOCAL.x, this.getTerrainHeight(BRIDGE_LOCAL.x, -30) + 1.8, BRIDGE_LOCAL.z);
        bridge.userData = { name: bridge.name, type: 'landmark', isInteractable: true, interactionType: 'Explore', description: 'A historic steel-truss bridge crosses the Russian River at Guerneville.' };
        const beam = (a,b,r,material=steel) => {
            const d = new THREE.Vector3().subVectors(b,a), mesh = new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),6), material);
            mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()); bridge.add(mesh); return mesh;
        };
        const floor = new THREE.Mesh(new THREE.BoxGeometry(5.5,.35,150),deck); floor.position.y = -.2; bridge.add(floor);
        for (const x of [-3,3]) {
            for (const z of [-75,-50,-25,0,25,50,75]) {
                const top = 7 + (1 - Math.abs(z) / 75) * 2;
                beam(new THREE.Vector3(x,0,z),new THREE.Vector3(x,top,z),.11);
                if (z < 75) {
                    const next = 7 + (1 - Math.abs(z + 25) / 75) * 2;
                    beam(new THREE.Vector3(x,0,z),new THREE.Vector3(x,next,z+25),.08);
                    beam(new THREE.Vector3(x,top,z),new THREE.Vector3(x,next,z+25),.12);
                }
            }
            beam(new THREE.Vector3(x,1.2,-75),new THREE.Vector3(x,1.2,75),.08);
            // Abutments reach the locally rendered ground instead of floating.
            for (const z of [-74,74]) {
                const ground = this.getTerrainHeight(BRIDGE_LOCAL.x+x,BRIDGE_LOCAL.z+z) - bridge.position.y;
                beam(new THREE.Vector3(x,ground,z),new THREE.Vector3(x,0,z),.42,deck);
            }
        }
        for (const z of [-75,-50,-25,0,25,50,75]) {
            const top = 7 + (1 - Math.abs(z) / 75) * 2;
            beam(new THREE.Vector3(-3,top,z),new THREE.Vector3(3,top,z),.1);
        }
        this.group.add(bridge);
    }
    makeSigns() {
        const sign = createSign({title:'GUERNEVILLE RIVER PARK', subtitle:'Picnic grove · Russian River', preset:'park', width:4.4, height:.9, postHeight:1.5});
        sign.position.set(19,this.getTerrainHeight(19,125),125); this.group.add(sign);
    }
    dispose() { this.trees.dispose(); }
}
