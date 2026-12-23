import * as THREE from 'three';
import { createBuildingStudio, BUILDING_STYLES } from './buildings.js';
const $ = id => document.getElementById(id);
const fields = Object.fromEntries(['style', 'width', 'depth', 'height', 'floors', 'seed'].map(id => [id, $(id)]));
for (const [key, value] of Object.entries(BUILDING_STYLES)) fields.style.add(new Option(value.name, key));
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .1, 1000);
scene.add(new THREE.HemisphereLight(0xdce8cf, 0x354335, 2));
const sun = new THREE.DirectionalLight(0xffe5b0, 2.1); sun.position.set(-30,45,25); scene.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(70, 72), new THREE.MeshStandardMaterial({ color: 0x697f64, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.04; scene.add(ground);
const studio = createBuildingStudio(); let building, angle = .7, zoom = 2.15, dragX = null, variation = 1;
function setPreset() { const p = BUILDING_STYLES[fields.style.value]; for (const id of ['width','depth','height','floors']) fields[id].value = p[id]; rebuild(); }
function options() { const result = { style: fields.style.value, seed: fields.seed.value }; for (const id of ['width','depth','height','floors']) result[id] = Number(fields[id].value); return result; }
function rebuild() {
    const opts = options(); opts.floors = Math.min(opts.floors, Math.max(1, Math.floor(opts.height / 1.6))); fields.floors.value = opts.floors;
    if (building) { scene.remove(building); building.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); }
    building = studio.createBuilding(opts); scene.add(building);
    for (const id of ['width','depth','height']) $(`${id}-value`).textContent = `${opts[id]} m`;
    $('floors-value').textContent = String(opts.floors);
    $('stage-name').textContent = BUILDING_STYLES[opts.style].name; $('description').textContent = BUILDING_STYLES[opts.style].description;
    $('snippet').textContent = `import { createBuildingStudio } from '../../devTools/buildingStudio/buildings.js';\n\nconst studio = createBuildingStudio(); // one per level\nconst building = studio.createBuilding(${JSON.stringify(opts, null, 2)});\nbuilding.position.set(x, getTerrainHeight(x, z), z);\ngroup.add(building);`;
    render();
}
function render() { if (!building) return; const {width, depth, height} = building.userData.building; const r = Math.max(width, depth, height) * zoom; camera.position.set(Math.sin(angle)*r, height*.75 + r*.22, Math.cos(angle)*r); camera.lookAt(0,height*.47,0); renderer.render(scene,camera); }
function resize() { const w=canvas.clientWidth,h=canvas.clientHeight; if (!w || !h) return; renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); render(); }
fields.style.addEventListener('change', setPreset); for (const id of ['width','depth','height','floors','seed']) fields[id].addEventListener('input', rebuild);
$('vary').addEventListener('click',()=>{fields.seed.value=`block-${String(++variation).padStart(2,'0')}`;rebuild();});
$('copy').addEventListener('click',async()=>{try {await navigator.clipboard.writeText($('snippet').textContent);$('copy').textContent='Copied';setTimeout(()=>$('copy').textContent='Copy code',1600);} catch {$('copy').textContent='Select code to copy';}});
canvas.addEventListener('pointerdown',e=>{dragX=e.clientX;canvas.setPointerCapture(e.pointerId)}); canvas.addEventListener('pointermove',e=>{if(dragX===null)return;angle+=(e.clientX-dragX)*.01;dragX=e.clientX;render()});canvas.addEventListener('pointerup',()=>dragX=null);canvas.addEventListener('pointercancel',()=>dragX=null);
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=THREE.MathUtils.clamp(zoom+e.deltaY*.002,1.2,4.2);render()},{passive:false});
new ResizeObserver(resize).observe(canvas);fields.style.value='civicStone';setPreset();resize();
