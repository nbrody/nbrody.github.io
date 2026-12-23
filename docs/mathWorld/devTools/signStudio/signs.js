/** Shared signage for MathWorld. +Z is the readable front of every sign. */
import * as THREE from 'three';
import { STYLE } from '../style.js';

export const SIGN_PRESETS = Object.freeze({
    park: Object.freeze({ name: 'Park & trail', panel: STYLE.sign, ink: STYLE.signText, accent: STYLE.accent, frame: 0x967c55, post: 0x5d5245 }),
    civic: Object.freeze({ name: 'Civic & campus', panel: 0x344b51, ink: STYLE.signText, accent: '#dbc69a', frame: 0xa6a493, post: STYLE.trim }),
    neon: Object.freeze({ name: 'Night & promenade', panel: 0x253442, ink: STYLE.signText, accent: '#9bd9d5', frame: 0x6caaa9, post: 0x49585c })
});

function fittedText(ctx, text, maxWidth, size, minSize, weight = '600') {
    // Canvas fillText's maxWidth silently distorts glyphs; fit the font instead.
    let current = size;
    do {
        ctx.font = `${weight} ${current}px system-ui, sans-serif`;
        if (ctx.measureText(text).width <= maxWidth) break;
        current -= 2;
    } while (current >= minSize);
    if (ctx.measureText(text).width <= maxWidth) return text;
    let shortened = text;
    while (shortened.length && ctx.measureText(`${shortened}…`).width > maxWidth) shortened = shortened.slice(0, -1);
    return `${shortened.trimEnd()}…`;
}

function textureFor(title, subtitle, arrow, preset, width, height) {
    const canvas = document.createElement('canvas');
    const aspect = width / height;
    canvas.width = aspect >= 1 ? 1024 : Math.max(64, Math.round(1024 * aspect));
    canvas.height = aspect >= 1 ? Math.max(64, Math.round(1024 / aspect)) : 1024;
    const w = canvas.width, h = canvas.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('A 2D canvas is required to create a sign');
    context.fillStyle = `#${preset.panel.toString(16).padStart(6, '0')}`;
    context.fillRect(0, 0, w, h);
    const border = Math.min(w, h) * 0.04;
    context.strokeStyle = preset.accent; context.lineWidth = Math.max(2, border * 0.35);
    context.strokeRect(border, border, w - 2 * border, h - 2 * border);
    context.textAlign = 'center'; context.textBaseline = 'middle';
    context.fillStyle = preset.ink;
    const glyph = arrow === 'left' ? '←  ' : arrow === 'right' ? '  →' : '';
    const headline = arrow === 'left' ? glyph + title : title + glyph;
    context.fillText(fittedText(context, headline, w * 0.87, Math.floor(h * (subtitle ? .24 : .31)), Math.max(8, Math.floor(h * .10))), w / 2, h * (subtitle ? .39 : .5));
    if (subtitle) {
        context.fillStyle = preset.accent;
        context.fillText(fittedText(context, subtitle, w * .86, Math.floor(h * .115), Math.max(8, Math.floor(h * .06)), '500'), w / 2, h * .65);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

/**
 * Create independent sign resources; the scene owner disposes them on teardown.
 * A wall sign's origin is its face center; a post sign's origin is at ground.
 * The readable front faces local +Z. Rotate the group around Y to face a viewer.
 */
export function createSign({
    title = 'A place to explore', subtitle = '', preset = 'park',
    width = 4, height = 1.6, mount = 'post', arrow = 'none',
    postHeight = 1.8, doubleSided = false
} = {}) {
    const palette = SIGN_PRESETS[preset];
    if (!palette) throw new Error(`Unknown sign preset: ${preset}`);
    if (!['post', 'wall'].includes(mount)) throw new Error(`Unknown sign mount: ${mount}`);
    if (!['none', 'left', 'right'].includes(arrow)) throw new Error(`Unknown sign arrow: ${arrow}`);
    if (![width, height, postHeight].every(value => Number.isFinite(value) && value > 0)) throw new Error('Sign dimensions must be positive finite numbers');
    if (typeof doubleSided !== 'boolean') throw new Error('doubleSided must be a boolean');
    if (typeof title !== 'string' || typeof subtitle !== 'string') throw new Error('Sign text must be strings');
    title = title.trim().slice(0, 160) || 'A place to explore';
    subtitle = subtitle.trim().slice(0, 160);

    const group = new THREE.Group();
    group.name = `Sign: ${title}`;
    group.userData.sign = { title, subtitle, preset, width, height, mount, arrow, postHeight, doubleSided };
    const centerY = mount === 'post' ? postHeight + height / 2 : 0;
    const panelDepth = Math.min(0.16, height * 0.1);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(width, height, panelDepth),
        new THREE.MeshStandardMaterial({ color: palette.frame, roughness: .85 }));
    panel.position.y = centerY; panel.name = 'Sign frame'; panel.userData.noCollision = true; group.add(panel);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(width * .97, height * .94),
        new THREE.MeshBasicMaterial({ map: textureFor(title, subtitle, arrow, palette, width, height), side: THREE.FrontSide }));
    face.name = 'Sign face'; face.position.set(0, centerY, panelDepth / 2 + .004);
    face.userData.noCollision = true; group.add(face);
    if (doubleSided) {
        // A separately oriented face keeps writing readable from behind.
        const back = new THREE.Mesh(face.geometry, face.material);
        back.name = 'Sign back face'; back.position.set(0, centerY, -panelDepth / 2 - .004);
        back.rotation.y = Math.PI; back.userData.noCollision = true; group.add(back);
    }
    if (mount === 'post') {
        const post = new THREE.Mesh(new THREE.BoxGeometry(.16, postHeight + .08, .16),
            new THREE.MeshStandardMaterial({ color: palette.post, roughness: .9 }));
        post.name = 'Sign post'; post.position.y = postHeight / 2; post.castShadow = true;
        group.add(post);
    }
    return group;
}
