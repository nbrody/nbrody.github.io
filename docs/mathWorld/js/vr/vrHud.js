/** In-world information panels for the McHenry WebXR experience. */
import * as THREE from 'three';

/** Wrap text without squeezing the glyphs. Long words are broken to fit. */
export function wrapText(ctx, value, width, maxLines = 6) {
    const words = String(value || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    const lines = [];
    let line = '';
    while (words.length) {
        let word = words.shift();
        if (ctx.measureText(word).width > width) {
            let split = 1;
            while (split < word.length && ctx.measureText(word.slice(0, split + 1)).width <= width) split++;
            words.unshift(word.slice(split));
            word = word.slice(0, split);
        }
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > width) {
            lines.push(line);
            line = word;
        } else line = next;
        if (lines.length === maxLines) {
            const last = lines.length - 1;
            while (lines[last].length && ctx.measureText(`${lines[last]}…`).width > width) lines[last] = lines[last].slice(0, -1);
            lines[last] = `${lines[last].trimEnd()}…`;
            return lines;
        }
    }
    if (line) lines.push(line);
    return lines;
}

function panel(width, height, pixelsWide, pixelsHigh) {
    const canvas = document.createElement('canvas');
    canvas.width = pixelsWide; canvas.height = pixelsHigh;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('VR panels require a 2D canvas');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.FrontSide, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.renderOrder = 100;
    mesh.visible = false;
    mesh.userData.noCollision = true;
    return { mesh, canvas, context, texture };
}

/**
 * Panels are anchored relative to the user's rig, rather than glued to their
 * head. The caller supplies the app camera updated from the current XR pose.
 * No DOM overlay is needed in-headset.
 */
export function createVrHud(rig, { getCamera, camera } = {}) {
    if (!getCamera && camera) getCamera = () => camera;
    if (!rig || typeof rig.add !== 'function' || typeof getCamera !== 'function') throw new Error('VR HUD requires a rig and a camera provider');
    const card = panel(1.52, .80, 1536, 808);
    const prompt = panel(.95, .20, 1216, 256);
    rig.add(card.mesh, prompt.mesh);
    let disposed = false;
    let cardKind = null;
    let promptLabel = '';
    let helpRemaining = 0;
    const position = new THREE.Vector3(), direction = new THREE.Vector3(), worldQuat = new THREE.Quaternion();

    function place(mesh, distance, vertical) {
        const camera = getCamera();
        if (!camera) return false;
        camera.updateWorldMatrix(true, false);
        rig.updateWorldMatrix(true, false);
        camera.getWorldPosition(position);
        camera.getWorldDirection(direction);
        direction.y = 0;
        if (direction.lengthSq() < .00001) direction.set(0, 0, -1);
        direction.normalize();
        const target = position.clone().addScaledVector(direction, distance);
        target.y += vertical;
        mesh.position.copy(rig.worldToLocal(target.clone()));
        // Face the wearer horizontally. Convert world orientation into rig space.
        const worldLook = new THREE.Matrix4().lookAt(position, target, new THREE.Vector3(0, 1, 0));
        worldQuat.setFromRotationMatrix(worldLook);
        const inverseRig = rig.getWorldQuaternion(new THREE.Quaternion()).invert();
        mesh.quaternion.copy(inverseRig.multiply(worldQuat));
        return true;
    }
    function background(p) {
        const { context: c, canvas } = p;
        c.clearRect(0, 0, canvas.width, canvas.height);
        c.fillStyle = 'rgba(15, 31, 28, .96)'; c.fillRect(0, 0, canvas.width, canvas.height);
        c.strokeStyle = '#d2bd87'; c.lineWidth = 6; c.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
    }
    function renderCard(eyebrow, title, body, footer) {
        const { context: c, texture } = card;
        background(card);
        c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillStyle = '#d9c78f'; c.font = '700 36px sans-serif'; c.fillText(eyebrow.toUpperCase(), 70, 72, 1390);
        c.fillStyle = '#f5f4e9'; c.font = '600 72px sans-serif';
        const titleLines = wrapText(c, title, 1395, 2);
        let y = 156;
        for (const line of titleLines) { c.fillText(line, 70, y); y += 80; }
        y += 24;
        c.fillStyle = '#d7e3d9'; c.font = '43px sans-serif';
        const bodyLines = wrapText(c, body, 1385, Math.max(1, Math.floor((650 - y) / 57)));
        for (const line of bodyLines) { c.fillText(line, 70, y); y += 57; }
        c.fillStyle = '#c9d4cb'; c.font = '36px sans-serif'; c.fillText(footer, 70, 744, 1385);
        texture.needsUpdate = true;
    }
    function renderPrompt(label) {
        const { context: c, texture } = prompt;
        background(prompt); c.fillStyle = '#f4f3e8'; c.textAlign = 'center'; c.textBaseline = 'middle';
        let size = 65;
        do { c.font = `600 ${size}px sans-serif`; size -= 2; } while (c.measureText(label).width > 1110 && size > 29);
        c.fillText(label, 608, 128, 1110); texture.needsUpdate = true;
    }
    function showHelp() {
        if (disposed) return;
        renderCard('MATH WORLD · MCHENRY', 'Welcome to the library',
            'Left stick: walk. Right stick: snap turn. Point and press the trigger on a nearby object to explore or on the ground to teleport. Use your headset menu to leave VR.',
            'Press a trigger to dismiss');
        if (place(card.mesh, 2.15, -.1)) { card.mesh.visible = true; cardKind = 'help'; helpRemaining = 16; }
        prompt.mesh.visible = false;
    }
    function showInfo(data = {}) {
        if (disposed) return;
        renderCard(data.type || 'DISCOVER', data.name || 'Math World', data.description || 'A place to explore.', 'Press a trigger to close');
        if (place(card.mesh, 2.15, -.1)) { card.mesh.visible = true; cardKind = 'info'; helpRemaining = 0; }
        prompt.mesh.visible = false;
    }
    function hideInfo() {
        card.mesh.visible = false;
        cardKind = null; helpRemaining = 0;
    }
    function showPrompt(label) {
        if (disposed || !label) return hidePrompt();
        if (promptLabel !== label) { promptLabel = label; renderPrompt(label); place(prompt.mesh, 1.55, -.35); }
        prompt.mesh.visible = !card.mesh.visible;
    }
    function hidePrompt() { prompt.mesh.visible = false; promptLabel = ''; }
    function update(delta) {
        if (disposed) return;
        if (cardKind === 'help') {
            helpRemaining -= Math.max(0, Math.min(Number(delta) || 0, .1));
            if (helpRemaining <= 0) hideInfo();
        }
        // If the user turns far away from a prompt, re-anchor it unobtrusively.
        if (prompt.mesh.visible) {
            const camera = getCamera();
            if (camera) {
                camera.updateWorldMatrix(true, false);
                camera.getWorldPosition(position);
                camera.getWorldDirection(direction); direction.y = 0; direction.normalize();
                const worldPrompt = prompt.mesh.getWorldPosition(new THREE.Vector3());
                const toPrompt = worldPrompt.sub(position); toPrompt.y = 0;
                if (toPrompt.lengthSq() > .01 && direction.dot(toPrompt.normalize()) < .72) place(prompt.mesh, 1.55, -.35);
            }
        }
    }
    function dispose() {
        if (disposed) return;
        disposed = true;
        rig.remove(card.mesh, prompt.mesh);
        for (const p of [card, prompt]) { p.mesh.geometry.dispose(); p.mesh.material.dispose(); p.texture.dispose(); }
    }
    return { showHelp, showInfo, hideInfo, showPrompt, hidePrompt, update, dispose,
        isInfoVisible: () => card.mesh.visible, getCardKind: () => cardKind };
}
