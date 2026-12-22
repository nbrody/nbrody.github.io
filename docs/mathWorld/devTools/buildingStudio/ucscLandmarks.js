/** Photo-informed UCSC landmark façades, using the shared building studio. */
import * as THREE from 'three';

const PROFILES = Object.freeze({
    arc: { name: 'Academic Resources Center', color: 0xa99179 },
    darc: { name: 'Digital Arts Research Center', color: 0x9c9e98 },
    hahn: { name: 'Hahn Student Services', color: 0x92958a },
    baskin: { name: 'Elena Baskin Visual Arts', color: 0xb2b1a6 }
});

/**
 * Landmark studio owns its decorative geometry/materials; the supplied
 * building studio owns the solid, collidable massing and its own resources.
 * Photos inform major forms, not surveyed architectural dimensions.
 */
export function createUcscLandmarkStudio(buildingStudio) {
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const mats = new Map();
    let disposed = false;
    const material = color => {
        if (!mats.has(color)) mats.set(color, new THREE.MeshStandardMaterial({ color, roughness: .9, flatShading: true }));
        return mats.get(color);
    };
    function block(group, name, w, h, d, x, y, z, color, angle = 0) {
        const mesh = new THREE.Mesh(cube, material(color));
        mesh.name = name; mesh.scale.set(w, h, d); mesh.position.set(x, y, z); mesh.rotation.z = angle;
        mesh.userData.noCollision = true; mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    }
    function make({ profile, ...options }) {
        if (disposed) throw new Error('UCSC landmark studio has been disposed');
        const spec = PROFILES[profile];
        if (!spec) throw new Error(`Unknown UCSC landmark: ${profile}`);
        const group = buildingStudio.createBuilding({ ...options, color: spec.color });
        // Replace the generic façade while retaining its single solid volume.
        for (const child of [...group.children].slice(1)) {
            group.remove(child);
            if (child.isInstancedMesh) child.dispose();
        }
        group.userData.building.referenceProfile = profile;
        const { width: w, depth: d, height: h } = group.userData.building;
        const front = d / 2;
        const glass = 0x40575b, frame = 0x505953, wood = 0x756554, concrete = 0xa5a69e;
        const add = (name, W, H, D, X, Y, Z, color, angle = 0) =>
            block(group, name, W, H, D, X, Y, Z, color, angle);
        const window = (x, y, W, H, color = glass) => add('Window glazing', W, H, .08, x, y, front + .055, color);
        const beam = (name, W, H, x, y, color = frame) => add(name, W, H, .16, x, y, front + .13, color);

        if (profile === 'arc') {
            // Low connected wooden wings, windows and paired gables in the
            // university's 1989 ARC photograph.
            for (let x = -w * .46; x <= w * .46; x += 1.15) beam('Wood siding', .065, h * .92, x, h * .46, 0x826c59);
            for (const y of [h * .30, h * .70]) for (let i = 0; i < 6; i++) {
                window(-w * .39 + i * w * .155, y, w * .105, h * .22);
            }
            beam('Entry glazing', w * .13, h * .40, 0, h * .20, 0x364943);
            // Angled plates make two gabled bays without exceeding the pad.
            for (const cx of [-w * .30, w * .30]) for (const side of [-1, 1]) {
                const span = w * .23, rise = h * .18;
                const len = Math.hypot(span, rise);
                add('ARC gabled roof', len, .22, d * .97, cx + side * span / 2,
                    h + rise / 2, 0, 0x68716a, -side * Math.atan2(rise, span));
            }
            add('ARC connecting roof', w * .96, .22, d * .96, 0, h + .10, 0, 0x727b72);
        } else if (profile === 'darc') {
            // Silver-clad left block, recessed glazed media lab and tall right
            // block echo the architect/construction reference photograph.
            add('DARC silver left wing', w * .29, h * .98, .18, -w * .355, h * .49, front + .10, 0xb2b4ae);
            add('DARC silver tower', w * .15, h * .98, .18, w * .425, h * .49, front + .10, 0xa1a7a3);
            window(-w * .35, h * .73, w * .23, h * .22, 0x698489);
            window(-w * .35, h * .24, w * .20, h * .12, 0x71878a);
            window(w * .06, h * .36, w * .54, h * .57, 0x566f70);
            beam('DARC upper gallery', w * .54, h * .20, w * .06, h * .79, 0x3d4846);
            for (const x of [-.21, -.07, .07, .21, .33]) beam('DARC steel mullion', .11, h * .88, w * x, h * .45, 0x46514f);
            for (const y of [.08, .33, .57, .70, .91]) beam('DARC horizontal framing', w * .54, .10, w * .06, h * y, 0x4b5754);
            add('DARC roof canopy', w * .96, .22, d * .98, 0, h + .08, 0, 0x606966);
        } else if (profile === 'hahn') {
            // The university's exterior photo shows a broad low roof, recessed
            // upper glazing, concrete piers and an inset center entrance.
            window(0, h * .69, w * .83, h * .22, 0x384a46);
            beam('Hahn balcony fascia', w * .88, h * .09, 0, h * .52, concrete);
            beam('Hahn recessed entry', w * .19, h * .35, 0, h * .18, 0x35443e);
            for (let i = -3; i <= 3; i++) beam('Hahn porch columns', .18, h * .25, w * i * .12, h * .71, wood);
            for (const x of [-w * .35, w * .35]) window(x, h * .19, w * .055, h * .26);
            add('Hahn broad roof', w * .98, .28, d * .98, 0, h + .1, 0, 0x565f59);
            add('Hahn entry canopy', w * .27, .22, d * .08, 0, h * .39, front + d * .035, 0x858b81);
        } else if (profile === 'baskin') {
            // Repeating diagonal roof profiles and tall glazing interpret the
            // sawtooth art-studio roof in the UCSC design-principles photo.
            window(0, h * .52, w * .86, h * .63, 0x617877);
            for (let i = 0; i <= 4; i++) beam('Baskin studio mullion', .15, h * .74, -w * .43 + i * w * .215, h * .52, 0x747e79);
            beam('Baskin horizontal glazing', w * .86, .14, 0, h * .57, 0x7a817b);
            for (let i = 0; i < 4; i++) {
                const span = w * .22, rise = Math.min(1.35, h * .18);
                add('Baskin sawtooth roof', Math.hypot(span, rise), .2, d * .96,
                    -w * .34 + i * w * .225, h + rise / 2, 0, 0x737e79, -Math.atan2(rise, span));
            }
        }
        // Façade slats, mullions, windows and repeated roof plates often share
        // a material. Batch matching details so landmark character does not
        // create a separate draw call for every board in a headset.
        const batches = new Map();
        for (const child of group.children.slice(1)) {
            const key = `${child.name}:${child.material.uuid}`;
            if (!batches.has(key)) batches.set(key, []);
            batches.get(key).push(child);
        }
        for (const pieces of batches.values()) {
            if (pieces.length < 2) continue;
            const mesh = new THREE.InstancedMesh(cube, pieces[0].material, pieces.length);
            mesh.name = pieces[0].name; mesh.userData.noCollision = true; mesh.receiveShadow = true;
            pieces.forEach((piece, i) => { piece.updateMatrix(); mesh.setMatrixAt(i, piece.matrix); group.remove(piece); });
            mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); group.add(mesh);
        }
        return group;
    }
    function dispose() {
        if (disposed) return;
        disposed = true; cube.dispose();
        for (const mat of mats.values()) mat.dispose();
        mats.clear();
    }
    return { createBuilding: make, dispose };
}
