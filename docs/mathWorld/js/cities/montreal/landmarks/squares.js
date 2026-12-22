/** Fountains that give two squares their character. */
import { landmark, gps } from './model.js';

const IRON = '#3f5a50', BRONZE = '#4f5b4c', WATER = '#6f98a3', STONE = '#a7a297';
const basin = (m, r, h = .55) => { m.lathe(0, 0, 0, [[r - .5, h - .15], [r - .5, h], [r, h], [r, -.6]], STONE, 'matte', 40); m.disc3(0, h - .12, 0, r - .45, WATER); m.kit.solids.cylinder(...m.world2(0, 0).slice(0, 2), r, m.kit.origin.y - 1, m.kit.origin.y + h); };

/** Carré Saint-Louis: a cast-iron fountain with two bowls, moved here from Square Viger in the 1930s. */
function saintLouis(m) {
    basin(m, 10.4); m.lathe(0, 0, 0, [[2, 0], [2, .8], [.55, 1.2], [.4, 2.3], [.9, 2.5], [2.3, 2.85], [2.35, 3], [.5, 2.95], [.3, 3.3], [.26, 4.5], [.5, 4.7], [1.3, 4.95], [1.33, 5.05], [.3, 5.05], [.2, 5.3]], IRON, 'metal', 24); m.statue(0, 5.2, 0, 1.3, IRON, 'metal');
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; m.statue(Math.cos(a) * 1.05, .8, Math.sin(a) * 1.05, 1.1, IRON, 'metal'); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); m.bar([c * 2.32, 2.95, s * 2.32], [c * 2.75, .5, s * 2.75], .035, '#dfeaed', 'glass', 4); m.bar([c * 1.3, 5, s * 1.3], [c * 1.55, 3, s * 1.55], .025, '#dfeaed', 'glass', 4); }
}

/** Jean Paul Riopelle's La Joute: a tall bronze tower inside a ring of animals and figures. The shapes here are free sketches. */
function joute(m) {
    basin(m, 8.6, .4); m.lathe(0, 0, 0, [[1.2, 0], [1, 1], [.75, 1.8], [.95, 2.6], [.6, 3.3], [.05, 3.9]], BRONZE, 'metal', 9); for (let i = 0; i < 7; i++) { const a = i * 2.4; m.ball(Math.cos(a) * .7, .8 + i * .42, Math.sin(a) * .7, .42, BRONZE, 'metal', 1.2); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI, r = i % 2 ? 5.6 : 3.7, h = 1.1 + (i * 7 % 5) * .28; m.in(Math.cos(a) * r, .28, Math.sin(a) * r, -a, () => { m.lathe(0, 0, 0, [[.55, 0], [.4, .3], [.5, h * .6], [.25, h], [.05, h + .15]], BRONZE, 'metal', 7); m.ball(.12, h + .1, 0, .3, BRONZE, 'metal', i % 3 ? 1 : 1.6); if (i % 3 === 0) for (const s of [-1, 1]) m.bar([.1, h + .2, s * .12], [.2, h + .75, s * .3], .05, BRONZE, 'metal'); }); }
}

export default [
    landmark('Carré Saint-Louis', gps(-997, -1360), 304, [], saintLouis, { radius: 26, description: 'The city’s water reservoir filled this square until it was drained and laid out as a park around 1880. Well-off families then built the gray stone houses with towers and painted trim around it. The cast-iron fountain is older than the park and came from Square Viger in the 1930s.' }),
    landmark('La Joute', gps(-342, 132.5), 304, [], joute, { radius: 20, description: 'Jean Paul Riopelle named this fountain of bronze animals and figures after a children’s game of capture the flag. It stood by the Olympic Stadium from 1976 and moved here in the early 2000s, over the protests of its old neighbors. On summer evenings a ring of fire burns on the water.' })
];
