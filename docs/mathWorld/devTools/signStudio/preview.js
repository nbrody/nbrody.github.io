import * as THREE from 'three';
import { createSign, SIGN_PRESETS } from './signs.js';

const $ = id => document.getElementById(id);
const title = $('title'), subtitle = $('subtitle'), arrow = $('arrow'), preset = $('preset'), width = $('width'), height = $('height'), mount = $('mount');
for (const [key, value] of Object.entries(SIGN_PRESETS)) preset.add(new Option(value.name, key));
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xe2f0df, 0x405040, 2));
const sun = new THREE.DirectionalLight(0xffe5bf, 1.8); sun.position.set(-4, 8, 10); scene.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(18, 64), new THREE.MeshStandardMaterial({ color: 0x697f64, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -.04; scene.add(ground);
const camera = new THREE.PerspectiveCamera(35, 1, .1, 300);
let current = null, angle = .3, zoom = 1, dragX = null;
function dispose(object) {
    object.traverse(item => {
        item.geometry?.dispose();
        for (const material of (Array.isArray(item.material) ? item.material : [item.material])) {
            material?.map?.dispose(); material?.dispose();
        }
    });
}
function rebuild() {
    if (current) { scene.remove(current); dispose(current); }
    const w = Number(width.value), h = Number(height.value);
    current = createSign({ title: title.value, subtitle: subtitle.value, arrow: arrow.value, preset: preset.value, width: w, height: h, mount: mount.value });
    // Wall panels are centered on their origin, so raise the preview above ground.
    if (mount.value === 'wall') current.position.y = h / 2 + .8;
    scene.add(current);
    $('width-value').textContent = `${w.toFixed(1)} m`; $('height-value').textContent = `${h.toFixed(1)} m`;
    $('stage-name').textContent = SIGN_PRESETS[preset.value].name;
    const options = `title: ${JSON.stringify(title.value)}, subtitle: ${JSON.stringify(subtitle.value)}, preset: ${JSON.stringify(preset.value)}, width: ${w}, height: ${h}, mount: ${JSON.stringify(mount.value)}, arrow: ${JSON.stringify(arrow.value)}`;
    $('snippet').textContent = `import { createSign } from '../../devTools/signStudio/signs.js';\n\nconst sign = createSign({ ${options} });\nsign.position.set(x, ${mount.value === 'post' ? 'getTerrainHeight(x, z)' : 'panelCenterY'}, z);\nsign.rotation.y = facingYaw; // readable front is local +Z\ngroup.add(sign);`;
    render();
}
function render() {
    if (!current) return;
    const w = Number(width.value), h = Number(height.value), total = h + (mount.value === 'post' ? 1.8 : .8);
    const radius = Math.max(w, total * 1.3, 3) * 2.5 * zoom;
    camera.position.set(Math.sin(angle) * radius, total * .58 + radius * .15, Math.cos(angle) * radius);
    camera.lookAt(0, total * .48, 0); renderer.render(scene, camera);
}
function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); render();
}
for (const input of [title, subtitle, width, height]) input.addEventListener('input', rebuild);
for (const input of [preset, mount, arrow]) input.addEventListener('change', rebuild);
$('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('snippet').textContent); $('copy').textContent = 'Copied'; setTimeout(() => { $('copy').textContent = 'Copy code'; }, 1600); }
    catch { $('copy').textContent = 'Select code to copy'; }
});
canvas.addEventListener('pointerdown', event => { dragX = event.clientX; canvas.setPointerCapture(event.pointerId); });
canvas.addEventListener('pointermove', event => { if (dragX === null) return; angle += (event.clientX - dragX) * .01; dragX = event.clientX; render(); });
canvas.addEventListener('pointerup', () => { dragX = null; }); canvas.addEventListener('pointercancel', () => { dragX = null; });
canvas.addEventListener('wheel', event => { event.preventDefault(); zoom = Math.max(.5, Math.min(2, zoom + event.deltaY * .001)); render(); }, { passive: false });
new ResizeObserver(resize).observe(canvas); rebuild(); resize();
