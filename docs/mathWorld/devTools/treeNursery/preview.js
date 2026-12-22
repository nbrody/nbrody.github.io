import * as THREE from 'three';
import { createTreeNursery, SPECIES, REGIONS, pickSpecies } from './trees.js';

const $ = id => document.getElementById(id);
const region = $('region'), species = $('species'), height = $('height'), seed = $('seed'), season = $('season');
for (const [id, value] of Object.entries(REGIONS)) region.add(new Option(value.name, id));
for (const [id, value] of Object.entries(SPECIES)) species.add(new Option(value.name, id));
region.value = 'santaCruz';
species.value = 'coastRedwood';
height.value = SPECIES[species.value].height;

const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 1000);
scene.add(new THREE.HemisphereLight(0xdce8cf, 0x354335, 2.0));
const sun = new THREE.DirectionalLight(0xffe5b0, 2.1);
sun.position.set(-30, 45, 25);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 72), new THREE.MeshStandardMaterial({ color: 0x697f64, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.04;
scene.add(ground);
const ring = new THREE.Mesh(new THREE.RingGeometry(9.9, 10, 90), new THREE.MeshBasicMaterial({ color: 0xb5c9a8, transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
ring.rotation.x = -Math.PI / 2;
ring.position.y = -0.025;
scene.add(ring);
const nursery = createTreeNursery();
let current = null, angle = 0.48, distance = 2.4, dragX = null, variation = 1;

function rebuild() {
    if (current) {
        scene.remove(current);
        // Per-tree instance buffers are unique; geometry and materials remain
        // owned by the nursery until the whole preview is destroyed.
        current.traverse(object => { if (object.isInstancedMesh) object.dispose(); });
    }
    const key = species.value;
    const target = Number(height.value);
    current = nursery.createTree({ species: key, seed: seed.value, height: target, season: season.value });
    scene.add(current);
    $('height-value').value = `${target} m`;
    $('height-value').textContent = `${target} m`;
    $('latin').textContent = SPECIES[key].latin;
    $('stage-name').textContent = SPECIES[key].name;
    const options = [`species: ${JSON.stringify(key)}`, `seed: ${JSON.stringify(seed.value)}`, `height: ${target}`];
    if (season.value !== 'summer') options.push(`season: ${JSON.stringify(season.value)}`);
    $('snippet').textContent = `import { createTreeNursery } from '../../devTools/treeNursery/trees.js';\n\nconst nursery = createTreeNursery(); // one per level\nconst tree = nursery.createTree({ ${options.join(', ')} });\ntree.position.set(x, getTerrainHeight(x, z), z);\ngroup.add(tree);`;
    render();
}

function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    render();
}

function render() {
    const h = current?.userData.tree.height || 15;
    const r = h * distance;
    camera.position.set(Math.sin(angle) * r, h * 0.78, Math.cos(angle) * r);
    camera.lookAt(0, h * 0.48, 0);
    renderer.render(scene, camera);
}

region.addEventListener('change', () => {
    species.value = pickSpecies(region.value, seed.value);
    height.value = Math.min(Number(height.max), Math.max(Number(height.min), SPECIES[species.value].height));
    rebuild();
});
species.addEventListener('change', () => { height.value = SPECIES[species.value].height; rebuild(); });
height.addEventListener('input', rebuild);
seed.addEventListener('input', rebuild);
season.addEventListener('change', rebuild);
$('vary').addEventListener('click', () => { variation++; seed.value = `grove-${String(variation).padStart(2, '0')}`; rebuild(); });
$('copy').addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText($('snippet').textContent);
        $('copy').textContent = 'Copied';
        setTimeout(() => { $('copy').textContent = 'Copy code'; }, 1600);
    } catch { $('copy').textContent = 'Select code to copy'; }
});
canvas.addEventListener('pointerdown', event => { dragX = event.clientX; canvas.setPointerCapture(event.pointerId); });
canvas.addEventListener('pointermove', event => { if (dragX === null) return; angle += (event.clientX - dragX) * 0.01; dragX = event.clientX; render(); });
canvas.addEventListener('pointerup', () => { dragX = null; });
canvas.addEventListener('pointercancel', () => { dragX = null; });
canvas.addEventListener('wheel', event => { event.preventDefault(); distance = Math.max(1.3, Math.min(4.5, distance + event.deltaY * 0.002)); render(); }, { passive: false });
new ResizeObserver(resize).observe(canvas);
rebuild();
resize();
