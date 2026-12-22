/** A walkable interpretation of the 2024 IMS lecture auditorium. */
import * as THREE from 'three';
import { InteriorBase } from './interiorBase.js';

export class IMSAuditoriumInterior extends InteriorBase {
    constructor(group) {
        super(group);
        this.name = 'IMS Auditorium';
        this.width = 16;
        this.depth = 21;
        this.height = 5.5;
        this.spawnX = 0;
        this.spawnZ = 8.25;
        this.spawnYaw = 0;
    }

    async generate() {
        const { width: w, depth: d, height: h } = this;
        const mat = {
            floor: new THREE.MeshStandardMaterial({ color: 0x7c6250, roughness: 1 }),
            wall: new THREE.MeshStandardMaterial({ color: 0xe8dfd1, roughness: .95 }),
            wood: new THREE.MeshStandardMaterial({ color: 0x8e4e2b, roughness: .83 }),
            woodDark: new THREE.MeshStandardMaterial({ color: 0x573d31, roughness: .92 }),
            ceiling: new THREE.MeshStandardMaterial({ color: 0xf2eee5, roughness: .95 }),
            upholstery: new THREE.MeshStandardMaterial({ color: 0x3f4a4b, roughness: .95 }),
            screen: new THREE.MeshStandardMaterial({ color: 0xf2f1e9, roughness: .95 }),
            frame: new THREE.MeshStandardMaterial({ color: 0x292d2e, roughness: .8 }),
            aisle: new THREE.MeshStandardMaterial({ color: 0x9c8775, roughness: 1 }),
            light: new THREE.MeshBasicMaterial({ color: 0xfff1da })
        };
        const box = (name, size, position, material, parent = this.group, decorative = false) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
            mesh.name = name;
            mesh.position.set(...position);
            if (decorative) mesh.userData.noCollision = true;
            parent.add(mesh);
            return mesh;
        };

        const floor = this._buildFloor(w, d, mat.floor);
        floor.name = 'Auditorium floor'; floor.userData.noCollision = true; this.group.add(floor);
        for (const side of ['N', 'E', 'W']) this.group.add(this._buildWall(side, w, d, h, mat.wall));
        this.group.add(this._buildWallWithDoorway('S', w, d, h, mat.wall, 2.5, 3.4));
        const ceiling = this._buildCeiling(w, d, h, mat.ceiling);
        ceiling.userData.noCollision = true; this.group.add(ceiling);
        this._addRoomLighting({ height: h, color: 0xffedcf, ambientIntensity: .8,
            pointIntensity: 35, range: 22, points: [{ x: -4, z: -5 }, { x: 4, z: -5 }, { x: -4, z: 5 }, { x: 4, z: 5 }] });

        // Cream acoustic panels above warm wood wainscoting reflect the 2024
        // venue's lecture-room palette; furnishings are original, not copied.
        for (const x of [-w / 2 + .12, w / 2 - .12]) {
            box('Wood wall panel', [.12, 2.1, d - .4], [x, 1.05, 0], mat.wood, this.group, true);
            for (let z = -8; z <= 8; z += 2) {
                box('Wall panel trim', [.13, .04, 1.94], [x * .998, 2.15, z], mat.woodDark, this.group, true);
            }
        }
        box('Front wall wood band', [w - .3, 1.9, .10], [0, .95, -d / 2 + .14], mat.wood, this.group, true);
        box('Center aisle', [2.8, .025, d - .8], [0, .02, 0], mat.aisle, this.group, true);
        for (const x of [-4.4, 0, 4.4]) for (const z of [-6.4, 0, 6.4]) {
            box('Ceiling light', [1.15, .05, .42], [x, h - .04, z], mat.light, this.group, true);
        }

        // Presentation remains intentionally blank until math content exists.
        box('Presentation screen frame', [7.8, 3.8, .14], [0, 3.25, -d / 2 + .25], mat.frame, this.group, true);
        box('Blank presentation screen', [7.5, 3.48, .07], [0, 3.25, -d / 2 + .35], mat.screen, this.group, true);
        for (const x of [-5.95, 5.95]) {
            box('Blank whiteboard frame', [2.55, 1.7, .1], [x, 2.4, -d / 2 + .25], mat.frame, this.group, true);
            box('Blank whiteboard', [2.42, 1.57, .06], [x, 2.4, -d / 2 + .34], mat.screen, this.group, true);
        }
        box('Lecture podium', [1.4, 1.15, .8], [-5.4, .575, -8.9], mat.woodDark);
        box('Podium top', [1.6, .12, .95], [-5.4, 1.2, -8.9], mat.wood);

        // Two seating blocks leave the full center aisle and front cross-aisle open.
        const seatGeo = new THREE.BoxGeometry(.72, .13, .68);
        const backGeo = new THREE.BoxGeometry(.72, .75, .12);
        const legGeo = new THREE.BoxGeometry(.08, .43, .08);
        for (const side of [-1, 1]) for (let row = 0; row < 6; row++) {
            for (let column = 0; column < 6; column++) {
                const chair = new THREE.Group();
                chair.name = 'Auditorium seat';
                chair.position.set(side * (1.85 + column * .82), 0, -4.2 + row * 1.65);
                const seat = new THREE.Mesh(seatGeo, mat.upholstery); seat.position.set(0, .47, 0); chair.add(seat);
                const back = new THREE.Mesh(backGeo, mat.upholstery); back.position.set(0, .84, .30); chair.add(back);
                for (const x of [-.27, .27]) for (const z of [-.25, .25]) {
                    const leg = new THREE.Mesh(legGeo, mat.frame); leg.position.set(x, .22, z); chair.add(leg);
                }
                this.group.add(chair);
            }
        }

        const exit = this._buildExitPortal({ name: 'Exit to IMS grounds', signText: 'EXIT',
            tint: 0x70b6a4, x: 0, z: d / 2 - .24, rotY: Math.PI });
        exit.name = 'Auditorium exit';
        this.group.add(exit);
    }
}
