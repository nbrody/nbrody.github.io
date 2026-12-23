/** The foot of the UCSC campus: the Barn Theater, the old Cowell Ranch buildings and the carved entrance sign. */
import { Batch } from '../kit.js';

export const REPLACES = ['w34571361', 'w34570802'];
export const LOOKS = { w34570822: { style: 'bungalow', color: '#cfc6b2', roof: 'gable', roofCover: 'shingle', roofColor: '#6b6a64' }, w34570826: { style: 'campusWood', color: '#7d6650', roof: 'gable', roofCover: 'shingle', roofColor: '#77736a' } };

/** Weathered board barn: battens, sliding doors with cross braces, small high windows. Local +x is the ridge. */
function barn(b, kit, id, x, z, rot, L, W, eave, ridge, wood, roof, monitor) {
    const y = kit.field.at(x, z), trim = '#d8d0bd'; b.at(x, y, z, rot, q => {
        q.box(0, -1.2, 0, L, eave + 1.2, W, wood); for (const s of [-1, 1]) { q.face(s > 0 ? [[L / 2, eave, W / 2], [L / 2, eave, -W / 2], [L / 2, ridge, 0]] : [[-L / 2, eave, -W / 2], [-L / 2, eave, W / 2], [-L / 2, ridge, 0]], wood); for (let i = 0; i <= L / .6; i++) q.box(-L / 2 + i * .6, -.6, s * (W / 2 + .03), .07, eave + .6, .05, '#5c4a3a'); for (let i = 0; i <= W / .6; i++) { const t = -W / 2 + i * .6, h = eave + (ridge - eave) * (1 - Math.abs(t) / (W / 2)); q.box(s * (L / 2 + .03), -.6, t, .05, h + .6, .07, '#5c4a3a'); } q.box(s * (L / 2 + .08), 0, 0, .12, 3.6, 4.4, '#6d4a3a'); q.beam([s * (L / 2 + .17), .1, -2.1], [s * (L / 2 + .17), 3.5, 0], .05, .2, trim).beam([s * (L / 2 + .17), .1, 2.1], [s * (L / 2 + .17), 3.5, 0], .05, .2, trim).box(s * (L / 2 + .15), 3.5, 0, .1, .22, 4.8, trim).box(s * (L / 2 + .1), eave + .6, 0, .1, 1.5, 1.3, '#38444a').box(s * (L / 2 + .12), eave + .45, 0, .08, .15, 1.7, trim); for (let i = 0; i < 5; i++) q.box((-2 + i) * L / 5.4, 1.7, s * (W / 2 + .06), 1.2, 1.3, .1, '#38444a').box((-2 + i) * L / 5.4, 1.55, s * (W / 2 + .1), 1.5, .14, .12, trim); }
        q.gable(0, eave, 0, L, W, ridge - eave, roof, 0, .7); if (monitor) { q.box(0, ridge - .9, 0, L * .45, 1.7, 2.6, wood); q.gable(0, ridge + .8, 0, L * .45, 2.6, .8, roof, 0, .4, wood); }
    }); kit.solids.ring(kit.footprint(id).p, y - 2, y + eave);
}

export function buildCampus(kit, M, signs) {
    const b = new Batch(); barn(b, kit, 'w34571361', -2096.5, -391.6, 1.33, 23.4, 18.5, 5.2, 10.4, '#7a6552', '#8f8c84', true); barn(b, kit, 'w34570802', -2089.6, -763.9, 1.43 + Math.PI, 36, 13.8, 3.8, 7.6, '#a58a68', '#8d8f8c', false);
    // Entrance sign on the corner of Bay and High, facing the junction.
    const x = -2014, z = -379, y = kit.field.at(x, z), rot = -.35; b.at(x, y, z, rot, q => { q.box(0, -.6, 0, 9.2, 1.3, .9, '#9b9482').box(0, .7, 0, 9.5, .16, 1.1, '#b4ad9b'); for (const s of [-3.9, 3.9]) q.box(s, .8, 0, .45, 2.2, .45, '#5b3b2a'); q.box(0, 1.05, 0, 7.9, 1.6, .26, '#6d4630'); for (let i = 0; i < 9; i++) q.sphere(-5.4 + i * 1.35, .1, 1.1 + (i % 2) * .4, .42, i % 3 ? '#7e9160' : '#a58fbd', 7, .8); }); for (const s of [0, Math.PI]) signs.board('UNIVERSITY OF CALIFORNIA\nSANTA CRUZ', x + Math.sin(rot + s) * .15, y + 1.85, z + Math.cos(rot + s) * .15, 7.5, 1.4, rot + s, { bg: '#6d4630', fg: '#f0c64e', px: 84 }); kit.solids.box(x, z, 9.4, 1.1, -rot, y - 1, y + 3);
    kit.group.add(b.mesh(M.matte));
}
