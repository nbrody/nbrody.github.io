import { random } from '../bandstand.js';
import { shade } from '../kit.js';
import { L4 } from './plan.js';

const iron = '#26272a';
function rail(b, width, y, z) {
    b.box(0, y + 1.02, z, width, .05, .055, iron).box(0, y + .085, z, width, .024, .034, iron);
    const count = Math.round(width / .145);
    for (let i = 0; i <= count; i++)
        b.box(width * (i / count - .5), y + .06, z, i % 10 ? .014 : .035, .98, .023, iron);
}

// The open well has deep concrete lintels, recessed glass and continuous metal rails.
export function atrium(b, preview = false) {
    const r = random(1966);
    function facade(x, z, turn, width, bays, sun, north = false) {
        b.at(x, 0, z, turn, q => {
            const span = width / bays;
            for (const base of preview ? [0, 5.25, L4] : x === 35 ? [5.25, L4] : [L4]) {
                const y = base + .02, top = base === L4;
                const bright = top && sun;
                const concrete = bright ? '#d2cbb8' : '#827f76';
                q.box(0, y - .36, .42, width, .36, 1.47, concrete)
                 .box(0, y + 4.05, .42, width, top ? 1.82 : .83, 1.47, concrete);
                rail(q, width, y, 1.06);
                for (let i = 0; i <= bays; i++) {
                    const a = i * span - width / 2;
                    q.box(a, y, .47, .38, 4.12, 1.31, concrete)
                     .box(a + .195, y, .47, .016, 4.12, 1.31, '#686760');
                    if (i === bays) continue;
                    for (let k = 0; k < 22; k++) {
                        q.box(a + (k + .5) * span / 22, y + 4.05, 1.16, span / 22, top ? 1.82 : .83, .018, shade(concrete, .86 + r() * .23));
                    }
                    // Leave the occupied seminar room's own windows clear.
                    if (!preview && north && i === 0) continue;
                    const pane = span / 4;
                    for (let j = 0; j < 4; j++) {
                        const u = a + (j + .5) * pane;
                        q.box(u, y, 0, pane, 4.06, .07, '#393737')
                         .box(u, y + .13, .05, pane - .065, 3.15, .035, shade(bright ? '#6a6051' : '#413f40', .72 + r() * .42))
                         .box(u, y + 3.38, .05, pane - .065, .6, .035, '#292b2b');
                        if (r() < .65) {
                            const h = .4 + r() * 2.72;
                            q.box(u, y + 3.28 - h, .085, pane - .08, h, .02, bright ? '#948a77' : '#595148');
                        }
                    }
                }
                if (top) {
                    q.box(0, y + 5.92, .25, width, .026, .026, '#989993');
                    for (let i = 0; i <= bays * 2; i++) q.box(i * span / 2 - width / 2, y + 5.85, .25, .028, .35, .028, '#999b98');
                    q.box(0, y + 6.2, .25, width, .028, .028, '#999b98');
                }
            }
        });
    }
    facade(35, 28.35, -Math.PI / 2, 13.7, 3, false);
    facade(24.35, 21.5, 0, 21.3, 5, true, true);
    facade(24.35, 35.2, Math.PI, 21.3, 5, false);
    b.at(13.5, L4, 28.35, Math.PI / 2, q => {
        q.box(0, -.22, .64, 13.7, .22, 1.63, '#928b80')
         .box(0, 3.78, .64, 13.7, .42, 1.63, '#645e56');
        rail(q, 13.7, .02, 1.38);
        for (const x of [-4, 0, 4]) q.cyl(x, 3.47, .8, .111, .111, .31, '#656159', 16)
            .cyl(x, 3.46, .8, .098, .098, .012, '#302f2a', 16);
    });
    // Distant crowns above the north and east roof lines in the lightweight scene.
    if (preview) {
        b.box(24.35, -.12, 28.35, 21.3, .12, 13.7, '#a59b85');
        for (let i = 0; i < 41; i++) {
            const x = i < 24 ? 3 + r() * 44 : 45 + r() * 10;
            const z = i < 24 ? -6 + r() * 12 : 5 + r() * 34;
            const h = 20 + r() * 8;
            const tint = r() < .5 ? '#526737' : '#394e35';
            for (let k = 0; k < 9; k++) {
                const w = .28 + k * (.23 + r() * .2);
                b.cyl(x, h - k - 1.7, z, w, .05, 2.2, shade(tint, 1.35 - k * .07), 9);
                for (let j = 0; j < 8; j++) {
                    const a = j * .785 + r();
                    b.sphere(x + w * Math.cos(a) * .88, h - k - 1.48 + r() * .5,
                        z + w * Math.sin(a) * .88, w * (.25 + r() * .25), shade(tint, .65 + r() * .85), 5, .7);
                }
            }
        }
    }
}
