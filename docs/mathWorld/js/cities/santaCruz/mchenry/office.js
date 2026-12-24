import * as THREE from 'three';
import { plainMaterial } from '../../../city/depth.js';
import { random } from '../bandstand.js';
import { Room, partition, plates } from './rooms.js';
import { L4, monitor, officeSite as site } from './plan.js';

// Both the homepage and the full library use these same walls, lights and furniture.
export function buildOffice(ctx) {
    const Y = L4 + .02, top = L4 + 4.2, r = random(4167);
    const office = new Room('#453c33', site), group = new THREE.Group();
    const block = (u, v, w, d, h) => ctx.solids.box(...site.at(u, v), w, d, site.rot, site.y + L4 - .5, site.y + L4 + h);
    const lamp = office.b, wall = [office, '#dfc69e'];
    const side = (a, b, holes = []) => partition({ ...ctx, site }, a, b, Y, top, wall, null, { holes });
    plates(office, [4.5, .3, 8.7, 6.1], L4, 4.2, '#938773', '#dcd7c9', .95);
    side([4.55, .3], [4.55, 6.1]);
    side([8.65, 6.1], [8.65, .3]);
    side([4.5, 6.1], [8.7, 6.1], [{ a: .95, b: 2.07, h: 2.2 }]);
    side([8.7, .3], [4.5, .3], [{ a: .25, b: 3.95, y: L4 + .04, h: 3.77 }]);
    for (const u of [5.6, 7.6]) {
        office.light(u, 3.4, top - .3, '#ffdfaa', .33, 3.4).light(u, .55, 13, '#e6efff', 1.23, 2.5);
        lamp.box(u, top - .05, 3.4, .26, .03, 1.1, '#fff7e4');
    }
    const frame = '#202024', o = office.b;
    for (const u of [4.75, 6.27, 8.45]) o.box(u, Y, .24, .065, 3.8, .15, frame);
    for (const y of [.02, 3.77]) o.box(6.6, L4 + y, .24, 3.75, .065, .16, frame);
    o.box(5.51, L4 + 1.6, .24, 1.52, .05, .12, frame);
    for (const u of [4.61, 8.59]) o.box(u, Y, 3.2, .04, .12, 5.8, '#302a28');
    o.box(5.5, Y, 5.51, .05, 2.16, 1.08, '#a4703f').box(5.56, Y + 1, 5.07, .11, .04, .04, '#ceb57a');

    // The paired laminate desks run right up to the glass.
    const ivory = '#d9d3c5', steel = '#aaa79d';
    for (const u of [5.65, 7.55]) {
        o.box(u, Y + .71, .75, 1.89, .04, .78, ivory);
        for (const x of [u - .78, u + .78]) {
            o.box(x, Y, .75, .085, .05, .7, steel).box(x, Y + .05, .75, .085, .66, .085, steel);
        }
    }
    block(6.6, .75, 3.8, .78, .75);
    o.box(6.2, Y, .74, .45, .7, .67, '#aaa497');
    for (const y of [.06, .45, .58]) {
        const h = y < .4 ? .38 : .12;
        o.box(6.2, Y + y, 1.09, .44, h, .035, '#c8c2b4')
         .box(6.2, Y + y + h - .045, 1.115, .12, .014, .025, '#66615c');
    }
    o.at(5.25, Y, 1.52, -.38, swivel);
    o.at(7.73, Y, 1.65, .5, swivel);
    // Phone, stack of papers, writing tools, and the second screen.
    o.at(5.33, Y + .75, .64, -.28, b => {
        b.box(0, 0, 0, .21, .04, .18, frame).box(0, .04, -.06, .19, .11, .035, '#333335')
         .box(.025, .07, -.04, .105, .055, .008, '#758287').box(-.08, .05, 0, .052, .06, .21, frame);
    });
    for (let i = 0; i < 12; i++) o.box(4.94, Y + .75 + .005 * i, .72, .23, .005, .3, i % 4 ? '#fff9ed' : '#aba597', r() * .16);
    o.box(5.92, Y + .75, .92, .27, .005, .21, '#fffaf0', .16)
     .box(5.98, Y + .76, .98, .15, .012, .012, '#c13825', -.3)
     .box(7.62, Y + .75, .66, .31, .21, .024, frame, -.2)
     .box(7.616, Y + .76, .676, .29, .184, .006, '#ddd3bf', -.2);
    // Preserve the desktop monitor and its 16:9-ish active display.
    o.at(monitor.u, Y, monitor.v - .026, 0, b => {
        b.box(0, .75, 0, .22, .02, .16, '#26282a').box(0, .77, 0, .04, .16, .03, '#26282a')
         .box(0, .9, 0, .62, .36, .03, '#17191b').box(0, .91, .02, .57, .3, .006, '#7fb0c9')
         .box(0, .75, .34, .4, .015, .14, '#3a3c3e').box(.3, .75, .34, .06, .025, .095, '#26282a');
    });

    // Aluminum chalk tray and the pale arcs of an erased board.
    o.box(4.63, Y + .91, 2.58, .05, 1.53, 3.52, '#999891')
     .box(4.7, Y + .9, 2.58, .15, .032, 3.55, '#ccc9c2');
    for (const z of [1.1, 1.4, 2.3, 3.7]) o.box(4.72, Y + .935, z, .017, .017, .08, '#fcf7dc');
    o.box(4.72, Y + .934, 1.88, .06, .048, .16, '#282828');
    const canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 440;
    const c = canvas.getContext('2d');
    c.fillStyle = '#201e1c'; c.fillRect(0, 0, 1024, 440);
    for (let i = 0; i < 410; i++) {
        c.beginPath();
        c.arc(670 + r() * 60, 206 + r() * 60, 12 + r() * 132, i * .41, i * .41 + r() * 1.8);
        c.strokeStyle = 'rgba(212,205,184,.019)'; c.lineWidth = 1 + r() * 4; c.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.48, 1.49), plainMaterial(new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })));
    const [x, z] = site.at(4.66, 2.58);
    board.position.set(x, site.y + Y + 1.675, z);
    board.rotation.y = site.rot + Math.PI / 2;
    board.userData.noCollision = true;
    group.add(board);
    // Soft contact shadows beneath the desks, wheels and chair bases.
    const shadow = document.createElement('canvas');
    shadow.width = 512; shadow.height = 512;
    const pen = shadow.getContext('2d');
    function shade(u, v, w, d, alpha) {
        pen.save();
        pen.translate((u - 4.6) * 128, (v - .3) * 128);
        pen.scale(w * 128, d * 128);
        const ink = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
        ink.addColorStop(0, 'rgba(25,19,17,' + alpha + ')');
        ink.addColorStop(1, 'rgba(25,19,17,0)');
        pen.fillStyle = ink;
        pen.fillRect(-1, -1, 2, 2);
        pen.restore();
    }
    shade(6.5, .86, 3.8, .86, .57);
    for (const [u, v] of [[5.25, 1.52], [7.73, 1.65]]) {
        shade(u, v + .09, .65, .57, .54);
        shade(u, v, .32, .26, .36);
    }
    const mat = plainMaterial(new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(shadow), transparent: true, depthWrite: false, toneMapped: false
    }));
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), mat);
    const [cx, cz] = site.at(6.6, 2.3);
    contact.position.set(cx, site.y + Y + .002, cz);
    contact.rotation.set(-Math.PI / 2, site.rot, 0, 'YXZ');
    contact.userData.noCollision = true;
    group.add(contact);
    ctx.rooms.push(office);
    ctx.extra.push(group);
}

function swivel(b) {
    const frame = '#151619', fabric = '#27272b';
    b.cyl(0, .08, 0, .04, .03, .35, frame)
     .sphere(0, .455, 0, .265, fabric, 16, .21)
     .box(0, .46, .21, .08, .34, .06, frame);
    for (let i = 0; i < 5; i++) b.at(0, 0, 0, i * Math.PI * .4, q =>
        q.box(0, .07, .145, .045, .036, .31, frame).sphere(0, .043, .295, .042, frame));
    for (const s of [-1, 1]) b.box(.255 * s, .42, .04, .025, .23, .04, frame)
        .box(.255 * s, .65, .025, .055, .03, .23, fabric);
    // A single curved, upholstered back with rounded shoulders.
    for (let i = 0; i < 14; i++) {
        const edge = (k, side, high) => {
            const x = (k - 7) * .032;
            const y = high ? 1 - .10 * (x / .224) ** 6 : .55 + x * x;
            return [x, y, .24 - x * x + side * .033];
        };
        for (const side of [-1, 1]) {
            b.face([edge(i, side, false), edge(i + 1, side, false), edge(i + 1, side, true), edge(i, side, true)], fabric);
        }
        for (const high of [true, false]) {
            b.face([edge(i, -1, high), edge(i + 1, -1, high), edge(i + 1, 1, high), edge(i, 1, high)], '#353439');
        }
        if (i === 0 || i === 13) {
            const k = i === 0 ? 0 : 14;
            b.face([edge(k, -1, false), edge(k, -1, true), edge(k, 1, true), edge(k, 1, false)], fabric);
        }
    }
}
