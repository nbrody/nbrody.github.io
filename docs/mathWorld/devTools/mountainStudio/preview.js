import * as THREE from 'three';
import { createMountain, MOUNTAIN_PRESETS } from './mountains.js';
const $ = id => document.getElementById(id);
const preset = $('preset'), width = $('width'), height = $('height'), depth = $('depth'), roughness = $('roughness'), seed = $('seed');
for (const [key, value] of Object.entries(MOUNTAIN_PRESETS)) preset.add(new Option(value.name, key));
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .1, 10000);
scene.add(new THREE.HemisphereLight(0xe7f1e5, 0x4c574b, 1.8));
const sun = new THREE.DirectionalLight(0xffe3bd, 2.4); sun.position.set(-180, 300, 160); scene.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(500, 72), new THREE.MeshStandardMaterial({ color: 0x6b806c, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -.25; scene.add(ground);
let current, angle = .72, elevation = .32, distance = 1.7, drag = null, variation = 1;
function dispose(group) { group?.traverse(o => { o.geometry?.dispose(); if (o.material) o.material.dispose(); }); }
function defaults() { const p = MOUNTAIN_PRESETS[preset.value]; width.value = p.width; height.value = p.height; depth.value = p.depth; }
function rebuild() {
    if (current) { scene.remove(current); dispose(current); }
    const opts = { preset: preset.value, seed: seed.value, width: +width.value, height: +height.value, depth: +depth.value, roughness: +roughness.value };
    current = createMountain(opts); scene.add(current);
    for (const el of [width, height, depth]) $(`${el.id}-value`).textContent = `${el.value} m`;
    $('roughness-value').textContent = `${Math.round(opts.roughness * 100)}%`;
    $('description').textContent = MOUNTAIN_PRESETS[opts.preset].description;
    $('stage-name').textContent = MOUNTAIN_PRESETS[opts.preset].name;
    $('snippet').textContent = `import { createMountain } from '../../devTools/mountainStudio/mountains.js';\n\nconst mountain = createMountain(${JSON.stringify(opts, null, 2)});\nmountain.position.set(x, getTerrainHeight(x, z), z);\ngroup.add(mountain);`;
    render();
}
function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); render(); }
function render() { if (!current) return; const { width: w, height: h, depth: d } = current.userData.mountain; const r = Math.max(w, d, h * 1.5) * distance; camera.position.set(Math.sin(angle) * r * Math.cos(elevation), h * .38 + r * Math.sin(elevation), Math.cos(angle) * r * Math.cos(elevation)); camera.lookAt(0, h * .4, 0); renderer.render(scene, camera); }
preset.addEventListener('change', () => { defaults(); rebuild(); });
for (const el of [width, height, depth, roughness, seed]) el.addEventListener('input', rebuild);
$('vary').addEventListener('click', () => { seed.value = `ridge-${String(++variation).padStart(2, '0')}`; rebuild(); });
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('snippet').textContent); $('copy').textContent = 'Copied'; setTimeout(() => $('copy').textContent = 'Copy code', 1600); } catch { $('copy').textContent = 'Select code to copy'; } });
canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (!drag) return; angle += (e.clientX - drag[0]) * .01; elevation = THREE.MathUtils.clamp(elevation + (e.clientY - drag[1]) * .006, .05, 1.2); drag = [e.clientX, e.clientY]; render(); });
canvas.addEventListener('pointerup', () => drag = null); canvas.addEventListener('pointercancel', () => drag = null);
canvas.addEventListener('wheel', e => { e.preventDefault(); distance = THREE.MathUtils.clamp(distance + e.deltaY * .002, .8, 4); render(); }, { passive: false });
new ResizeObserver(resize).observe(canvas); defaults(); rebuild(); resize();
