/** Small, configurable building blocks for a consistent low-poly world. */
import * as THREE from 'three';
import { STYLE } from '../style.js';
const material = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true });
const box = (w, h, d, color, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material(color));
    mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; return mesh;
};
export function createBuilding({ width = 12, height = 12, depth = 9, floors = 3, color = STYLE.building } = {}) {
    const group = new THREE.Group();
    group.add(box(width, height, depth, color, 0, height / 2, 0));
    group.add(box(width + .4, .45, depth + .4, STYLE.roof, 0, height + .225, 0));
    const columns = Math.max(2, Math.floor(width / 3));
    for (let floor = 0; floor < floors; floor++) for (let column = 0; column < columns; column++) {
        group.add(box(width / columns * .55, Math.min(1.5, height / floors * .45), .05,
            STYLE.glass, -width / 2 + width * (column + .5) / columns, height * (floor + .58) / floors, depth / 2 + .03));
    }
    return group;
}
export function createMountain({ width = 20, height = 14, depth = 14, color = STYLE.stone } = {}) {
    const group = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 5, 2), material(color));
    rock.scale.set(width / 2, height, depth / 2); rock.position.y = height / 2; rock.rotation.y = .3;
    rock.castShadow = rock.receiveShadow = true; group.add(rock); return group;
}
export function createSign({ title = 'A place to explore', subtitle = '', width = 5, height = 2 } = {}) {
    const group = new THREE.Group();
    group.add(box(.18, 2.4, .18, STYLE.trim, 0, 1.2, 0));
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 400;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#263e3b'; ctx.fillRect(0, 0, 1024, 400);
    ctx.strokeStyle = STYLE.accent; ctx.lineWidth = 6; ctx.strokeRect(12, 12, 1000, 376);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = STYLE.signText;
    let size = 92; do { ctx.font = `600 ${size}px sans-serif`; size -= 2; } while (ctx.measureText(title).width > 920 && size > 30);
    ctx.fillText(title, 512, subtitle ? 155 : 200);
    if (subtitle) { ctx.font = '40px sans-serif'; ctx.fillStyle = STYLE.accent; ctx.fillText(subtitle, 512, 260, 900); }
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({map: texture, side: THREE.DoubleSide}));
    face.position.y = 2.7; face.userData.noCollision = true; group.add(face); return group;
}
