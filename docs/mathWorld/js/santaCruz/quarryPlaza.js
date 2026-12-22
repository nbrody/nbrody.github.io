/** Quarry Plaza and the Bay Tree Building, mapped to the McHenry datum. */
import * as THREE from 'three';
import { createSign } from '../../devTools/signStudio/signs.js';

// UCSC facilities GIS center for the Bay Tree Building (asset 7300).
export const BAY_TREE = Object.freeze({ x: 298.0, z: -283.3 });
// Approximate geometry derived from OSM pedestrian-area way 37509684.
const PLAZA_POLYGON = [
    [264.5,-238.3],[265.3,-244.2],[264.6,-244.9],[265,-246.9],[265.7,-247.3],[266.2,-250.3],
    [263.7,-254.8],[264.6,-258.3],[267.9,-257.5],[268.5,-260.1],[269.3,-263],[266.5,-263.7],
    [267.2,-266.4],[268.8,-272.5],[270.9,-281.6],[268.5,-288.6],[270.4,-287.9],[274.5,-295.1],
    [280.2,-303.6],[283.6,-309.9],[282.8,-314.9],[284.5,-320.2],[289,-324.5],[291.1,-331.4],
    [292,-331.3],[295.2,-330.4],[295.4,-326.2],[296.3,-325.3],[298.9,-320.9],[297.1,-316],
    [295.8,-316.4],[292.2,-312.3],[289.2,-308.7],[292.1,-308.3],[289.6,-303.5],[287.6,-298.2],
    [285.9,-292.6],[284.5,-287.1],[281.8,-285.7],[282.3,-281.2],[282.9,-276.5],[290.6,-276.7],
    [290.4,-274.6],[290.5,-272.1],[290.6,-269.7],[291,-267.6],[285.9,-266.9],[286.9,-256.6],
    [287.4,-253.4],[288,-249.9],[293.5,-251.4],[293.8,-248.3],[294.2,-246.9],[291.7,-246.4],
    [268.5,-239.6],[267.8,-239.4],[265.8,-238.7]
];

// Conservative mapped foundation areas, in local metres. Keep plaza itself
// on the surveyed terrain instead of flattening the entire gathering area.
export const QUARRY_PADS = Object.freeze([
    { x: 298, z: -283.3, minX: 282, maxX: 315, minZ: -320, maxZ: -246, margin: 7 },
    { x: 258.8, z: -272.9, minX: 247, maxX: 270, minZ: -288, maxZ: -257, margin: 6 }
]);

/** Protect the plaza, its buildings, and the main approaches from trees. */
export function inQuarryClearing(x, z) {
    return x >= 242 && x <= 319 && z >= -333 && z <= -234;
}

function inPolygon(x, z) {
    let inside = false;
    for (let i = 0, j = PLAZA_POLYGON.length - 1; i < PLAZA_POLYGON.length; j = i++) {
        const [xi, zi] = PLAZA_POLYGON[i], [xj, zj] = PLAZA_POLYGON[j];
        if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
}

function plazaPaving(ground) {
    // Follow the same 2 m triangles as campus terrain; the footprint follows
    // the mapped paved area to within one cell rather than floating above it.
    const vertices = [];
    const tri = (a,b,c) => {
        const x = (a[0]+b[0]+c[0])/3, z = (a[1]+b[1]+c[1])/3;
        // A short apron joins the mapped plaza to the simplified entrance;
        // the modeled building's stepped footprint differs from the survey.
        const entranceApron = x >= 274 && x <= 287 && z >= -285 && z <= -276;
        if (!inPolygon(x,z) && !entranceApron) return;
        for (const [px,pz] of [a,b,c]) vertices.push(px, ground(px,pz) + .06, pz);
    };
    for (let x=262; x<300; x+=2) for (let z=-332; z<-236; z+=2) {
        tri([x,z],[x,z+2],[x+2,z]);
        tri([x,z+2],[x+2,z+2],[x+2,z]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xaaa79c, roughness: .98, side: THREE.DoubleSide }));
    mesh.name = 'Quarry Plaza paving'; mesh.userData.noCollision = true; mesh.receiveShadow = true;
    return mesh;
}

/** Add reference-era buildings and a terrain-following public plaza. */
export function createQuarryPlaza(group, ground, studio, nursery) {
    const site = new THREE.Group(); site.name = 'Quarry Plaza';
    site.userData = { name: 'Quarry Plaza' };
    // The bookstore and union retain solid shells; decorative features do not
    // snag walkers. The marker is the plaza's separate interaction target.
    site.add(plazaPaving(ground));
    const base = ground(BAY_TREE.x, BAY_TREE.z);
    const cube = new THREE.BoxGeometry(1,1,1);
    const glass = new THREE.MeshStandardMaterial({ color: 0x475d5a, roughness: .38, metalness: .12 });
    const yellow = new THREE.MeshStandardMaterial({ color: 0xd8b64b, roughness: .82, side: THREE.DoubleSide });
    const roof = new THREE.MeshStandardMaterial({ color: 0x858b7f, roughness: .9 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x3e4c48, roughness: .85 });
    const doorMetal = new THREE.MeshStandardMaterial({ color: 0xc9c8ba, roughness: .5, metalness: .15 });
    const block = (parent,name,mat,w,h,d,x,y,z) => {
        const mesh = new THREE.Mesh(cube,mat); mesh.name = name;
        mesh.scale.set(w,h,d); mesh.position.set(x,y,z);
        mesh.userData.noCollision = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
    };
    const bookstore = new THREE.Group(); bookstore.name = 'Bay Tree Bookstore';
    bookstore.userData = { name: 'Bay Tree Bookstore', type: 'building', isInteractable: true,
        description: 'The Bay Tree Building overlooking Quarry Plaza. This model recalls its bookstore before the current renovation.' };
    bookstore.position.set(BAY_TREE.x, base, BAY_TREE.z);
    // Three shallow-offset wings make a simplified curved plan. Their solid
    // cores come from the shared building studio, with photo-informed details.
    for (let i=0; i<3; i++) {
        const wing = studio.createBuilding({ style:'campusConcrete', width: 22, depth: 24, height: 12, floors: 3,
            color: 0xc8c7b8, seed: `bay-tree-${i}` });
        for (const child of [...wing.children].slice(1)) { wing.remove(child); if (child.isInstancedMesh) child.dispose(); }
        wing.name = `Bay Tree wing ${i+1}`; wing.rotation.y = -Math.PI/2;
        wing.position.set((i-1)*1.2,0,(i-1)*22);
        bookstore.add(wing);
        // The west-facing, plaza-side elevation has dark glazing and the
        // characteristic golden-yellow angled shades above upper windows.
        for (let column=0; column<5; column++) {
            const x = -8.4 + column*4.2;
            for (const y of [2.2,6.4,10.1]) {
                block(wing,'Bay Tree glazing',glass,3.2,2.7,.08,x,y,12.06);
                block(wing,'Bay Tree window mullion',trim,.11,2.7,.12,x,y,12.13);
                if (y > 4) {
                    const shade = block(wing,'Bay Tree yellow awning',yellow,3.3,.10,1.15,x,y+1.38,12.48);
                    shade.rotation.x = -.34;
                    for (const side of [-1,1]) {
                        const fin = block(wing,'Bay Tree awning fin',yellow,.10,1.25,.6,x+side*1.52,y+.77,12.31);
                        fin.rotation.x = -.40;
                    }
                }
            }
        }
        block(wing,'Bay Tree roof',roof,22.2,.26,24.2,0,12.1,0);
        // Long upper balcony/terrace railing in the reference design.
        block(wing,'Bay Tree upper deck',roof,21.8,.22,1.35,0,8.3,12.65);
        for (let j=0; j<3; j++) block(wing,'Bay Tree deck rail',trim,21.8,.07,.08,0,8.6+j*.35,13.25);
        for (let j=0; j<9; j++) block(wing,'Bay Tree deck post',trim,.09,1.08,.09,-9.6+j*2.4,8.85,13.25);
        if (i === 1) {
            const name = createSign({ title:'BAY TREE BOOKSTORE', preset:'civic', width: 13, height: 1.15, mount:'wall' });
            name.position.set(0,4.65,12.28); wing.add(name);
            block(wing,'Bookstore entrance canopy',yellow,10,.18,1.35,0,3.25,12.7);
            // Visibly framed double doors are decorative: campus buildings
            // are exterior-only and retain the studio's solid shell.
            block(wing,'Bookstore door frame',trim,4.5,3.1,.16,0,1.55,12.18);
            for (const side of [-1,1]) {
                block(wing,'Bookstore glazed door',glass,1.94,2.85,.08,side*1.04,1.52,12.30);
                block(wing,'Bookstore door handle',doorMetal,.08,.66,.08,side*.28,1.4,12.36);
            }
        }
        // Batch the repeated awnings, windows and railings for headset use.
        const batches = new Map();
        for (const child of wing.children) {
            if (!child.isMesh || child.geometry !== cube) continue;
            const key = `${child.name}:${child.material.uuid}`;
            if (!batches.has(key)) batches.set(key, []);
            batches.get(key).push(child);
        }
        for (const pieces of batches.values()) {
            if (pieces.length < 2) continue;
            const mesh = new THREE.InstancedMesh(cube, pieces[0].material, pieces.length);
            mesh.name = pieces[0].name; mesh.userData.noCollision = true; mesh.receiveShadow = true;
            pieces.forEach((part,index) => { part.updateMatrix(); mesh.setMatrixAt(index,part.matrix); wing.remove(part); });
            mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); wing.add(mesh);
        }
    }
    site.add(bookstore);
    // The adjacent Student Union gives the open plaza its western edge.
    const union = studio.createBuilding({ style:'campusConcrete', width: 19, depth: 26, height: 8, floors: 2, color: 0x928c7d, seed:'quarry-union' });
    union.name = 'Student Union'; union.position.set(258.8,ground(258.8,-272.9),-272.9);
    union.userData = { ...union.userData, name:'Student Union', type:'building', isInteractable:true,
        description:'The Student Union borders Quarry Plaza across from the Bay Tree Building.' };
    site.add(union);
    const unionSign = createSign({ title:'STUDENT UNION', preset:'civic', width:9, height:1, mount:'wall' });
    unionSign.position.set(9.7,5,0); unionSign.rotation.y = Math.PI/2; union.add(unionSign);

    const marker = createSign({ title:'QUARRY PLAZA', subtitle:'Bay Tree · Student Union', preset:'park', width:3.2, height:.75, postHeight:1.3 });
    marker.position.set(264,ground(264,-237),-237); marker.rotation.y = Math.PI/2;
    marker.userData = { ...marker.userData, name:'Quarry Plaza', type:'landmark', isInteractable:true,
        description:'Quarry Plaza is a meeting place at the heart of the UCSC campus.' };
    site.add(marker);
    // Plaza seating and boulder are clear of the map-derived walking route.
    const stone = new THREE.MeshStandardMaterial({ color:0x817e70, roughness:1 });
    for (const [x,z] of [[280,-300],[282,-307]]) {
        const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1,1), stone);
        rock.name = 'Quarry Plaza boulder'; rock.scale.set(1.5,.8,1.2); rock.position.set(x,ground(x,z)+.42,z); site.add(rock);
    }
    for (const [x,z] of [[278,-293],[282,-313]]) {
        const seat = block(site,'Plaza bench',trim,2.4,.35,.8,x,ground(x,z)+.55,z); seat.userData.noCollision = true;
        for (const dx of [-.85,.85]) block(site,'Plaza bench leg',trim,.12,.5,.12,x+dx,ground(x,z)+.25,z);
    }
    // Nursery-grown trees frame the expanded tile; plaza and approaches stay open.
    const trees = [[325,-325],[329,-303],[327,-271],[327,-245],[238,-311],[235,-241]]
        .map(([x,z],i) => ({ x, z, y:ground(x,z), species:i%3 ? 'coastRedwood' : 'californiaBay', seed:`quarry-${i}`, height:i%3 ? 21 : 11 }));
    site.add(nursery.createForest(trees,{ cellSize:70 }));
    group.add(site);
    return site;
}
