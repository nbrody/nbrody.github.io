import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ELEMENTS,
  ELEMENT_BY_Z,
  ELEMENT_BY_SYMBOL,
  ELEMENT_CATEGORIES,
  COSMIC_ORIGINS,
  NOTABLE_ISOTOPES,
  getPhaseAtTemp,
  getSpectralLines,
} from '../../../shared/elementsData.js';
import { createBridge, mountAtlasNav } from '../../../shared/matterBridge.js';
import { renderTex, isotopeToTex, electronConfigToTex } from '../../../shared/latex.js';

const bridge = createBridge('../../');
mountAtlasNav(document.getElementById('atlasNav'), 'periodicTable', bridge);

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const BLOCK_COLORS = {
  s: { label: 's-block', color: '#ff6b8b' },
  p: { label: 'p-block', color: '#6ef3c4' },
  d: { label: 'd-block', color: '#ffd166' },
  f: { label: 'f-block', color: '#b48eff' },
};
const PHASE_COLORS = {
  Solid:   { label: 'Solid',   color: '#8ab4ff' },
  Liquid:  { label: 'Liquid',  color: '#ffd166' },
  Gas:     { label: 'Gas',     color: '#6ef3c4' },
  Unknown: { label: 'Unknown', color: '#515e7d' },
};
const LIFE_COLORS = {
  earth22:  { label: 'Earth 22 Amino Acids (C, H, N, O, S, Se)', color: '#6ef3c4' },
  ext500:   { label: '500-AA Chemical Space (P, F, Cl, Br, I, Te, B, Si)', color: '#ffd166' },
  traceBio: { label: 'Essential Bio Cofactors', color: '#8ab4ff' },
  other:    { label: 'Non-Amino-Acid Elements', color: '#394664' },
};
const EN_COLORS = {
  veryHigh: { label: 'χ ≥ 3.0', color: '#ff6b8b' },
  high:     { label: '2.2 ≤ χ < 3.0', color: '#ffd166' },
  mid:      { label: '1.5 ≤ χ < 2.2', color: '#6ef3c4' },
  low:      { label: 'χ < 1.5', color: '#5ca9ff' },
  none:     { label: 'Unmeasured', color: '#45506d' },
};
const CRYSTAL_COLORS = {
  FCC:  { label: 'FCC', color: '#6ef3c4' },
  BCC:  { label: 'BCC', color: '#5ca9ff' },
  HCP:  { label: 'HCP', color: '#ffd166' },
  Hexagonal: { label: 'Hexagonal', color: '#b48eff' },
  Other:{ label: 'Cubic / Ortho / Unknown', color: '#f39bd2' },
};
const BIO_COFACTORS = new Set(['Na', 'K', 'Mg', 'Ca', 'Fe', 'Cu', 'Zn', 'Mn', 'Co', 'Mo', 'Ni', 'V', 'W']);

const ORBITAL_TEX = {
  '1s': '1s',
  '2pz': '2p_z',
  '3dz2': '3d_{z^2}',
  '3dx2y2': '3d_{x^2-y^2}',
  '4fz3': '4f_{z^3}',
};

const state = {
  layout: 'table', // 'table' | 'spiral' | 'cylinder' | 'scatter' | 'origin'
  colorMode: 'category',
  heightProp: 'en',
  tempK: 298,
  isolatedGroup: null,
  selectedZ: 6,
  compareZ: null,
  atomViewMode: 'bohr', // 'bohr' | 'orbital'
  orbitalKey: '2pz',
  highlightedSymbols: new Set(),
  forgedBanner: null,
  search: '',
  autoOrbit: false,
};

const params = new URLSearchParams(window.location.search);
if (params.has('z')) {
  const z = Math.max(1, Math.min(118, parseInt(params.get('z'), 10) || 6));
  state.selectedZ = z;
  if (params.get('forged') === '1') {
    const n = parseInt(params.get('n') || '', 10);
    const e = parseInt(params.get('e') || '', 10);
    const el = ELEMENT_BY_Z.get(z);
    if (el) {
      state.forgedBanner = `Forged in Particle Physics: ${el.name}-${Number.isFinite(n) ? z + n : z + el.commonN}`;
      bridge.recordForgedElement({
        z, n: Number.isFinite(n) ? n : el.commonN, e: Number.isFinite(e) ? e : z,
        symbol: el.symbol, name: el.name, status: 'Forged in Particle Physics',
      });
    }
  }
}
if (params.has('elements')) {
  params.get('elements').split(',').map((s) => s.trim()).filter(Boolean).forEach((sym) => {
    if (ELEMENT_BY_SYMBOL.has(sym)) state.highlightedSymbols.add(sym);
  });
  if (state.highlightedSymbols.size > 0 && !params.has('z')) {
    const first = [...state.highlightedSymbols].find((s) => s !== 'C' && s !== 'H') || [...state.highlightedSymbols][0];
    const el = ELEMENT_BY_SYMBOL.get(first);
    if (el) state.selectedZ = el.z;
  }
}

// ─── DOM Refs ────────────────────────────────────────────────────────────────
const stageCanvas = document.getElementById('stage');
const labelLayer = document.getElementById('labelLayer');
const hoverTip = document.getElementById('hoverTip');
const tableSubtitle = document.getElementById('tableSubtitle');
const colorModeSelect = document.getElementById('colorModeSelect');
const heightPropSelect = document.getElementById('heightPropSelect');
const tempSlider = document.getElementById('tempSlider');
const tempReadout = document.getElementById('tempReadout');
const legendList = document.getElementById('legendList');
const paletteTray = document.getElementById('paletteTray');
const openBuilderLink = document.getElementById('openBuilderLink');
const searchInput = document.getElementById('searchInput');
const elemList = document.getElementById('elemList');
const drawerToggle = document.getElementById('drawerToggle');
const orbitToggle = document.getElementById('orbitToggle');
const resetCamBtn = document.getElementById('resetCamBtn');
const closeInspBtn = document.getElementById('closeInspBtn');
const inspBadges = document.getElementById('inspBadges');
const inspName = document.getElementById('inspName');
const inspSub = document.getElementById('inspSub');
const inspProps = document.getElementById('inspProps');
const inspNote = document.getElementById('inspNote');
const inspActions = document.getElementById('inspActions');
const inspConfig = document.getElementById('inspConfig');
const inspShells = document.getElementById('inspShells');
const atomCanvas = document.getElementById('atomCanvas');
const atomViewBohr = document.getElementById('atomViewBohr');
const atomViewOrbital = document.getElementById('atomViewOrbital');
const orbitalPicker = document.getElementById('orbitalPicker');
const specCanvas = document.getElementById('specCanvas');
const specLinesLabel = document.getElementById('specLinesLabel');
const compareSelect = document.getElementById('compareSelect');
const pinCompareBtn = document.getElementById('pinCompareBtn');
const compareBox = document.getElementById('compareBox');
const isotopesSection = document.getElementById('isotopesSection');
const isotopesList = document.getElementById('isotopesList');
const liveAnnouncer = document.getElementById('liveAnnouncer');

function announce(msg) {
  liveAnnouncer.textContent = '';
  requestAnimationFrame(() => { liveAnnouncer.textContent = msg; });
}

if (window.innerWidth < 1040) {
  document.body.classList.add('drawer-closed');
  drawerToggle.setAttribute('aria-expanded', 'false');
}
if (state.forgedBanner) tableSubtitle.textContent = state.forgedBanner;

// Populate orbital KaTeX chips & compare select
orbitalPicker.querySelectorAll('.mini-chip[data-orb]').forEach((btn) => {
  btn.innerHTML = renderTex(ORBITAL_TEX[btn.dataset.orb]);
});
ELEMENTS.forEach((el) => {
  const opt = document.createElement('option');
  opt.value = el.z;
  opt.textContent = `${el.z}. ${el.name} (${el.symbol})`;
  compareSelect.appendChild(opt);
});

// ─── Main Stage Three.js ─────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas: stageCanvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x06080f, 0.0045);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.2, 350);
camera.position.set(0, 17, 29);

const controls = new OrbitControls(camera, stageCanvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 6;
controls.maxDistance = 120;

scene.add(new THREE.HemisphereLight(0xdff0ff, 0x1a2138, 0.95));
const dirL = new THREE.DirectionalLight(0xffffff, 1.5);
dirL.position.set(20, 32, 24);
scene.add(dirL);
const rimL = new THREE.DirectionalLight(0x6ef3c4, 0.65);
rimL.position.set(-22, -10, -18);
scene.add(rimL);

const tileGeo = new THREE.BoxGeometry(1.36, 1.0, 1.36);
const tileMat = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.16 });
const tileMesh = new THREE.InstancedMesh(tileGeo, tileMat, ELEMENTS.length);
tileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(tileMesh);

const selRingGeo = new THREE.RingGeometry(0.88, 1.04, 32);
selRingGeo.rotateX(-Math.PI / 2);
const selRing = new THREE.Mesh(selRingGeo, new THREE.MeshBasicMaterial({ color: 0x6ef3c4, side: THREE.DoubleSide }));
scene.add(selRing);

const decorGroup = new THREE.Group();
scene.add(decorGroup);

const itemState = ELEMENTS.map((el) => ({
  el,
  pos: new THREE.Vector3(0, 0, 0),
  target: new THREE.Vector3(0, 0, 0),
  height: 0.5,
  targetHeight: 0.5,
}));

let labelNodes = [];
let cameraFly = null;

function getElementGroupKey(el) {
  if (state.colorMode === 'origin') return el.origin;
  if (state.colorMode === 'block') return el.block;
  if (state.colorMode === 'phase') return getPhaseAtTemp(el, state.tempK);
  if (state.colorMode === 'life') {
    if (el.inEarthAminoAcids) return 'earth22';
    if (el.in500AminoAcids) return 'ext500';
    if (BIO_COFACTORS.has(el.symbol)) return 'traceBio';
    return 'other';
  }
  if (state.colorMode === 'en') {
    if (el.en == null) return 'none';
    if (el.en >= 3.0) return 'veryHigh';
    if (el.en >= 2.2) return 'high';
    if (el.en >= 1.5) return 'mid';
    return 'low';
  }
  if (state.colorMode === 'crystal') {
    if (['FCC', 'BCC', 'HCP', 'Hexagonal'].includes(el.crystal)) return el.crystal;
    return 'Other';
  }
  return el.category;
}

function getActivePaletteMap() {
  if (state.colorMode === 'origin') return COSMIC_ORIGINS;
  if (state.colorMode === 'block') return BLOCK_COLORS;
  if (state.colorMode === 'phase') return PHASE_COLORS;
  if (state.colorMode === 'life') return LIFE_COLORS;
  if (state.colorMode === 'en') return EN_COLORS;
  if (state.colorMode === 'crystal') return CRYSTAL_COLORS;
  return ELEMENT_CATEGORIES;
}

function getHeightMetric(el) {
  if (state.heightProp === 'flat') return 0.45;
  if (state.heightProp === 'en') return el.en ? 0.35 + (el.en / 4.0) * 3.1 : 0.25;
  if (state.heightProp === 'ie') return 0.35 + ((el.ie - 3.5) / 21.5) * 3.1;
  if (state.heightProp === 'radius') return 0.35 + (el.radius / 2.6) * 3.1;
  if (state.heightProp === 'mp') return el.mp ? 0.35 + (Math.min(el.mp, 3800) / 3800) * 3.1 : 0.25;
  if (state.heightProp === 'density') return el.density ? 0.35 + (Math.min(el.density, 23) / 23) * 3.1 : 0.25;
  return 0.35 + Math.log10(el.mass + 1) * 1.3;
}

function computeLayout() {
  while (decorGroup.children.length > 0) {
    const c = decorGroup.children[0];
    decorGroup.remove(c);
    if (c.geometry) c.geometry.dispose();
    if (c.material) c.material.dispose();
  }
  labelLayer.innerHTML = '';
  labelNodes = [];

  const forgedSet = new Set(bridge.getForgedElements().map((f) => f.z));
  const palSet = new Set(bridge.getElementPalette());

  if (state.layout === 'table') {
    itemState.forEach((it) => {
      const el = it.el;
      const x = (el.col - 9.5) * 1.62;
      const z = (el.row <= 7 ? el.row - 4.2 : el.row - 3.4) * 1.68;
      const h = getHeightMetric(el);
      it.targetHeight = h;
      it.target.set(x, h * 0.5, z);
    });
  } else if (state.layout === 'cylinder') {
    itemState.forEach((it) => {
      const el = it.el;
      const h = getHeightMetric(el);
      it.targetHeight = Math.min(1.4, h);
      if (el.row >= 9) {
        // Lanthanide/actinide inner rings
        const ang = ((el.col - 3) / 15) * Math.PI * 1.8;
        const r = el.row === 9 ? 13.5 : 15.8;
        it.target.set(r * Math.cos(ang), -8.5 - (el.row - 9) * 2.1, r * Math.sin(ang));
      } else {
        const ang = ((el.col - 1) / 18) * Math.PI * 2;
        const r = 8.6;
        const y = (4 - el.period) * 2.2;
        it.target.set(r * Math.cos(ang), y, r * Math.sin(ang));
      }
    });
  } else if (state.layout === 'spiral') {
    itemState.forEach((it) => {
      const el = it.el;
      const theta = el.z * 0.44;
      const r = 2.4 + Math.sqrt(el.z) * 1.85;
      const y = (el.period - 4) * 1.45;
      it.targetHeight = 0.75;
      it.target.set(r * Math.cos(theta), y, r * Math.sin(theta));
    });
  } else if (state.layout === 'scatter') {
    itemState.forEach((it) => {
      const el = it.el;
      const x = ((el.en ?? 1.4) - 2.1) * 7.2;
      const y = ((el.ie - 12.0) / 10.0) * 8.5;
      const z = ((el.radius - 1.45) / 1.1) * 11.0;
      it.targetHeight = 0.75;
      it.target.set(x, y, z);
    });
    const axPts = [-18,0,0, 18,0,0, 0,-11,0, 0,11,0, 0,0,-14, 0,0,14];
    const axGeo = new THREE.BufferGeometry();
    axGeo.setAttribute('position', new THREE.Float32BufferAttribute(axPts, 3));
    decorGroup.add(new THREE.LineSegments(axGeo, new THREE.LineBasicMaterial({ color: 0x6b8cff, transparent: true, opacity: 0.45 })));
    for (const [p, t] of [
      [new THREE.Vector3(19, 0, 0), 'High χ (+X)'],
      [new THREE.Vector3(0, 12, 0), 'High IE (+Y)'],
      [new THREE.Vector3(0, 0, 15), 'Large Radius (+Z)'],
    ]) {
      const d = document.createElement('div');
      d.className = 'axis-label';
      d.textContent = t;
      labelLayer.appendChild(d);
      labelNodes.push({ el: d, posFn: () => p, visible: true });
    }
  } else {
    const origins = Object.keys(COSMIC_ORIGINS);
    const ringR = 16;
    origins.forEach((ok, oi) => {
      const ang = (oi / origins.length) * Math.PI * 2 - Math.PI / 2;
      const cx = ringR * Math.cos(ang);
      const cz = ringR * Math.sin(ang);
      const groupItems = itemState.filter((it) => it.el.origin === ok);
      const cols = Math.ceil(Math.sqrt(groupItems.length));
      groupItems.forEach((it, j) => {
        const lx = ((j % cols) - (cols - 1) / 2) * 1.65;
        const lz = (Math.floor(j / cols) - Math.floor((groupItems.length - 1) / cols) / 2) * 1.65;
        it.targetHeight = 0.8;
        it.target.set(cx + lx, 0.4, cz + lz);
      });
      const lbl = document.createElement('div');
      lbl.className = 'axis-label';
      lbl.style.borderColor = COSMIC_ORIGINS[ok].color;
      lbl.style.color = COSMIC_ORIGINS[ok].color;
      lbl.textContent = `${COSMIC_ORIGINS[ok].label} (${groupItems.length})`;
      labelLayer.appendChild(lbl);
      const lp = new THREE.Vector3(cx, 3.1, cz);
      labelNodes.push({ el: lbl, posFn: () => lp, visible: true });
    });
  }

  itemState.forEach((it) => {
    const el = it.el;
    const isSel = el.z === state.selectedZ;
    const isComp = el.z === state.compareZ;
    const isForged = forgedSet.has(el.z);
    const isHi = state.highlightedSymbols.has(el.symbol);
    const inPal = palSet.has(el.symbol);
    if (state.layout === 'table' || isSel || isComp || isForged || isHi || inPal) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'elem-label' + (isSel ? ' is-selected' : '') + (isComp ? ' is-compare' : '') + (isForged ? ' is-forged' : '');
      btn.textContent = el.symbol;
      btn.dataset.z = String(el.z);
      btn.addEventListener('click', () => selectElement(el.z));
      labelLayer.appendChild(btn);
      labelNodes.push({
        el: btn,
        posFn: () => it.pos.clone().add(new THREE.Vector3(0, it.height * 0.5 + 0.55, 0)),
        visible: !state.isolatedGroup || getElementGroupKey(el) === state.isolatedGroup,
      });
    }
  });

  refreshColors();
}

function refreshColors() {
  const palMap = getActivePaletteMap();
  const forgedSet = new Set(bridge.getForgedElements().map((f) => f.z));
  const palSet = new Set(bridge.getElementPalette());
  const tmpCol = new THREE.Color();

  itemState.forEach((it, idx) => {
    const gKey = getElementGroupKey(it.el);
    const meta = palMap[gKey] || { color: '#6ef3c4' };
    tmpCol.set(meta.color);
    const dimByGroup = state.isolatedGroup && gKey !== state.isolatedGroup;
    const dimByHighlight = state.highlightedSymbols.size > 0 && !state.highlightedSymbols.has(it.el.symbol);
    if (dimByGroup || dimByHighlight) tmpCol.multiplyScalar(0.2);
    if (forgedSet.has(it.el.z) && state.selectedZ !== it.el.z) tmpCol.lerp(new THREE.Color(0xffd166), 0.35);
    if (palSet.has(it.el.symbol) && !dimByGroup) tmpCol.offsetHSL(0, 0.05, 0.06);
    tileMesh.setColorAt(idx, tmpCol);
  });
  if (tileMesh.instanceColor) tileMesh.instanceColor.needsUpdate = true;
}

function resetCamera() {
  if (state.layout === 'table') cameraFly = { pos: new THREE.Vector3(0, 17, 29), target: new THREE.Vector3(0, 0, 1.5) };
  else if (state.layout === 'cylinder') cameraFly = { pos: new THREE.Vector3(0, 7, 29), target: new THREE.Vector3(0, -1, 0) };
  else if (state.layout === 'spiral') cameraFly = { pos: new THREE.Vector3(0, 28, 30), target: new THREE.Vector3(0, 0, 0) };
  else if (state.layout === 'scatter') cameraFly = { pos: new THREE.Vector3(24, 16, 28), target: new THREE.Vector3(0, 0, 0) };
  else cameraFly = { pos: new THREE.Vector3(0, 30, 38), target: new THREE.Vector3(0, 0, 0) };
}

// ─── Dedicated 3D Bohr + Monte-Carlo Quantum Orbital Inspector ───────────────
const atomRenderer = new THREE.WebGLRenderer({ canvas: atomCanvas, antialias: true, alpha: true });
atomRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
atomRenderer.outputColorSpace = THREE.SRGBColorSpace;

const atomScene = new THREE.Scene();
const atomCam = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
atomCam.position.set(0, 3.6, 8.5);
const atomControls = new OrbitControls(atomCam, atomCanvas);
atomControls.enableDamping = true;
atomControls.enablePan = false;
atomControls.autoRotate = !prefersReducedMotion;
atomControls.autoRotateSpeed = 1.4;

atomScene.add(new THREE.HemisphereLight(0xeaf4ff, 0x22304d, 1.0));
const aKey = new THREE.DirectionalLight(0xffffff, 1.5);
aKey.position.set(5, 8, 6);
atomScene.add(aKey);

const atomModelGroup = new THREE.Group();
atomScene.add(atomModelGroup);
let atomShellPivots = [];
const nucGeo = new THREE.SphereGeometry(0.6, 24, 18);
const elecGeo = new THREE.SphereGeometry(0.11, 12, 10);

function evalOrbitalWave(key, x, y, z) {
  const r = Math.hypot(x, y, z) + 1e-4;
  if (key === '1s') return Math.exp(-r * 1.15);
  if (key === '2pz') return (z / r) * r * Math.exp(-r * 0.72);
  if (key === '3dz2') return ((3 * z * z - r * r) / (r * r)) * r * r * Math.exp(-r * 0.55);
  if (key === '3dx2y2') return ((x * x - y * y) / (r * r)) * r * r * Math.exp(-r * 0.55);
  // 4fz3
  return ((5 * z * z * z - 3 * z * r * r) / (r * r * r)) * r * r * Math.exp(-r * 0.45);
}

function renderAtomModel(el) {
  while (atomModelGroup.children.length > 0) {
    const c = atomModelGroup.children[0];
    atomModelGroup.remove(c);
    if (c.geometry && c.geometry !== nucGeo && c.geometry !== elecGeo) c.geometry.dispose();
    if (c.material) c.material.dispose();
  }
  atomShellPivots = [];

  const nucMat = new THREE.MeshStandardMaterial({ color: el.cpk, emissive: el.cpk, emissiveIntensity: 0.25, roughness: 0.25 });
  atomModelGroup.add(new THREE.Mesh(nucGeo, nucMat));

  if (state.atomViewMode === 'orbital') {
    const numPts = 2200;
    const pts = [];
    const cols = [];
    const posCol = new THREE.Color(0x6ef3c4);
    const negCol = new THREE.Color(0xf39bd2);
    const boxR = state.orbitalKey === '1s' ? 3.2 : state.orbitalKey === '2pz' ? 4.5 : 5.6;

    let attempts = 0;
    const maxAmp = state.orbitalKey === '1s' ? 0.65 : state.orbitalKey === '2pz' ? 0.52 : 0.72;
    while (pts.length / 3 < numPts && attempts < 28000) {
      attempts++;
      const x = (Math.random() * 2 - 1) * boxR;
      const y = (Math.random() * 2 - 1) * boxR;
      const z = (Math.random() * 2 - 1) * boxR;
      const psi = evalOrbitalWave(state.orbitalKey, x, y, z);
      const prob = (psi * psi) / (maxAmp * maxAmp);
      if (Math.random() < Math.min(1, prob * 1.4)) {
        pts.push(x, y, z);
        const c = psi >= 0 ? posCol : negCol;
        cols.push(c.r, c.g, c.b);
      }
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    pGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const pMat = new THREE.PointsMaterial({ size: 0.14, vertexColors: true, transparent: true, opacity: 0.85 });
    atomModelGroup.add(new THREE.Points(pGeo, pMat));
    atomCam.position.set(boxR * 0.7, boxR * 0.55, boxR * 1.45);
    atomControls.target.set(0, 0, 0);
    atomControls.update();
    return;
  }

  const eMat = new THREE.MeshStandardMaterial({ color: 0x6ef3c4, emissive: 0x28b88a, emissiveIntensity: 0.55 });
  el.shells.forEach((count, sIdx) => {
    const r = 1.2 + sIdx * 0.58;
    const pivot = new THREE.Group();
    pivot.rotation.set(sIdx * 0.34 - 0.5, 0, (sIdx % 2 === 0 ? 1 : -1) * 0.22);
    atomModelGroup.add(pivot);

    const rGeo = new THREE.RingGeometry(r - 0.02, r + 0.02, 48);
    rGeo.rotateX(-Math.PI / 2);
    pivot.add(new THREE.Mesh(rGeo, new THREE.MeshBasicMaterial({ color: 0x8ab4ff, side: THREE.DoubleSide, transparent: true, opacity: 0.32 })));

    for (let k = 0; k < count; k++) {
      const ang = (k / count) * Math.PI * 2;
      const em = new THREE.Mesh(elecGeo, eMat);
      em.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
      pivot.add(em);
    }
    atomShellPivots.push({ pivot, speed: (1.5 - sIdx * 0.14) * (sIdx % 2 === 0 ? 1 : -1) });
  });

  const maxR = 1.2 + el.shells.length * 0.58;
  atomCam.position.set(0, maxR * 0.65, maxR * 2.15);
  atomControls.target.set(0, 0, 0);
  atomControls.update();
}

function resizeAtomCanvas() {
  const rect = atomCanvas.parentElement.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    atomRenderer.setSize(rect.width, rect.height, false);
    atomCam.aspect = rect.width / rect.height;
    atomCam.updateProjectionMatrix();
  }
}
new ResizeObserver(resizeAtomCanvas).observe(atomCanvas.parentElement);

// ─── Optical Emission Spectrum Canvas ────────────────────────────────────────
function wavelengthToCss(nm) {
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = -(nm - 440) / 60; b = 1; }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
  else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
  else { r = 1; }
  return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
}

function drawSpectrum(el) {
  const ctx = specCanvas.getContext('2d');
  const w = specCanvas.width;
  const h = specCanvas.height;
  ctx.fillStyle = '#05070e';
  ctx.fillRect(0, 0, w, h);

  const lines = getSpectralLines(el);
  lines.forEach((nm) => {
    const x = ((nm - 380) / (740 - 380)) * w;
    if (x < 0 || x > w) return;
    const col = wavelengthToCss(nm);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = col;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(x, 2);
    ctx.lineTo(x, h - 2);
    ctx.stroke();
  });
  ctx.shadowBlur = 0;
  specLinesLabel.innerHTML = renderTex(`\\lambda \\in [${lines[0]},\\,${lines[lines.length - 1]}]\\;\\mathrm{nm}`);
}

// ─── Selection, Compare & UI Updates ─────────────────────────────────────────
function updateCompareBox() {
  const elA = ELEMENT_BY_Z.get(state.selectedZ);
  const elB = state.compareZ ? ELEMENT_BY_Z.get(state.compareZ) : null;
  if (!elA || !elB) { compareBox.hidden = true; return; }
  compareBox.hidden = false;

  const dEn = elA.en != null && elB.en != null ? Math.abs(elA.en - elB.en) : null;
  let bondType = 'Metallic / Van der Waals';
  if (elA.category === 'nobleGas' || elB.category === 'nobleGas') bondType = 'Inert (Noble Gas)';
  else if (dEn != null) {
    if (dEn >= 1.7) bondType = 'Ionic Bond';
    else if (dEn >= 0.4) bondType = 'Polar Covalent Bond';
    else if (['nonmetal', 'halogen', 'metalloid'].includes(elA.category) || ['nonmetal', 'halogen', 'metalloid'].includes(elB.category)) bondType = 'Nonpolar Covalent Bond';
    else bondType = 'Metallic Alloy';
  }

  compareBox.innerHTML = `
    <div style="display:flex; justify-content:space-between; font-weight:600;">
      <span>${elA.symbol} (${elA.z}) vs ${elB.symbol} (${elB.z})</span>
      <span style="color:var(--accent);">${bondType}</span>
    </div>
    <div>${renderTex(`\\Delta\\chi = ${dEn != null ? dEn.toFixed(2) : '\\text{—}'},\\quad \\Delta\\mathrm{IE} = ${Math.abs(elA.ie - elB.ie).toFixed(2)}\\;\\mathrm{eV}`)}</div>
    <a class="mini-chip" href="${bridge.urlFor('moleculeBuilder', { elements: `${elA.symbol},${elB.symbol},H,C,O`, addElement: elB.symbol })}" style="justify-content:center;">Build ${elA.symbol}–${elB.symbol} in Molecule Builder →</a>
  `;
}

function selectElement(z, { openInspector = true } = {}) {
  const el = ELEMENT_BY_Z.get(z) || ELEMENT_BY_Z.get(6);
  state.selectedZ = el.z;
  bridge.setLastActiveElementZ(el.z);

  // Match default orbital to element's orbital block
  const blockDefault = { s: '1s', p: '2pz', d: '3dz2', f: '4fz3' };
  state.orbitalKey = blockDefault[el.block] || '2pz';
  orbitalPicker.querySelectorAll('.mini-chip[data-orb]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.orb === state.orbitalKey));
  });

  if (openInspector) {
    document.body.classList.remove('inspector-closed');
    if (window.innerWidth < 1040) {
      document.body.classList.add('drawer-closed');
      drawerToggle.setAttribute('aria-expanded', 'false');
    }
    resizeAtomCanvas();
  }

  const catMeta = ELEMENT_CATEGORIES[el.category];
  const origMeta = COSMIC_ORIGINS[el.origin];
  const forgedMatch = bridge.getForgedElements().find((f) => f.z === el.z);
  const phaseNow = getPhaseAtTemp(el, state.tempK);

  const badges = [
    `<span class="badge" style="border-color:${catMeta.color}; color:${catMeta.color}">${catMeta.label}</span>`,
    `<span class="badge" style="border-color:${origMeta.color}; color:${origMeta.color}">${origMeta.label}</span>`,
    `<span class="badge">${phaseNow} @ ${state.tempK} K</span>`,
  ];
  if (forgedMatch) badges.unshift(`<span class="badge is-gold">Forged (${renderTex(isotopeToTex(forgedMatch.z, forgedMatch.z + forgedMatch.n, el.symbol))})</span>`);
  if (el.inEarthAminoAcids) badges.push(`<span class="badge is-good">Earth 22 AA</span>`);
  else if (el.in500AminoAcids) badges.push(`<span class="badge is-gold">500-AA Space</span>`);
  inspBadges.innerHTML = badges.join('');

  inspName.textContent = el.name;
  inspSub.textContent = `${el.symbol} · Z = ${el.z} · ${el.mass} Da · Discovered ${el.year}`;
  inspConfig.innerHTML = renderTex(electronConfigToTex(el.config));
  inspShells.textContent = `Shells: ${el.shells.join(' · ')}`;

  inspProps.innerHTML = [
    ['Electronegativity', el.en !== null ? renderTex(`\\chi = ${el.en.toFixed(2)}`) : '—'],
    ['Ionization / EA', `${el.ie.toFixed(2)} eV · ${el.electronAffinity != null ? el.electronAffinity + ' kJ/mol' : '—'}`],
    ['MP / BP (K)', `${el.mp ?? '—'} / ${el.bp ?? '—'} K`],
    ['Density / Lattice', `${el.density ?? '—'} g/cm³ · ${el.crystal}`],
  ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${l}</div><div class="prop-val">${v}</div></div>`).join('');

  inspNote.textContent = el.note;
  renderAtomModel(el);
  drawSpectrum(el);
  updateCompareBox();

  // Notable isotopes linking straight to Particle Physics Atom Forge
  const isos = NOTABLE_ISOTOPES[el.z] || [{ a: el.z + el.commonN, n: el.commonN, halfLife: el.z >= 84 ? 'Radioactive' : 'Stable', mode: el.z >= 84 ? 'Alpha' : 'Stable', note: 'Principal isotope' }];
  isotopesList.innerHTML = '';
  isos.forEach((iso) => {
    const aLink = document.createElement('a');
    aLink.className = 'mini-chip';
    aLink.href = bridge.urlFor('particlePhysics', { mode: 'forge', buildZ: el.z, buildN: iso.n });
    aLink.title = `${iso.note} (${iso.halfLife}) — Open in Particle Physics`;
    aLink.innerHTML = `${renderTex(isotopeToTex(el.z, iso.a, el.symbol))} <span style="color:var(--muted)">${iso.halfLife}</span>`;
    isotopesList.appendChild(aLink);
  });

  inspActions.innerHTML = '';
  const pal = bridge.getElementPalette();
  const inPal = pal.includes(el.symbol);
  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'icon-btn primary';
  toggleBtn.textContent = inPal ? `✓ ${el.symbol} in Builder Palette (Click to Remove)` : `+ Add ${el.symbol} to Builder Palette`;
  toggleBtn.addEventListener('click', () => {
    bridge.togglePaletteElement(el.symbol);
    updatePaletteUI();
    selectElement(el.z, { openInspector: false });
    refreshColors();
  });
  inspActions.appendChild(toggleBtn);

  const mbBtn = document.createElement('a');
  mbBtn.className = 'icon-btn';
  mbBtn.href = bridge.urlFor('moleculeBuilder', { elements: bridge.getElementPalette().join(','), addElement: el.symbol });
  mbBtn.textContent = `Build Molecules with ${el.symbol} →`;
  inspActions.appendChild(mbBtn);

  const qmBtn = document.createElement('a');
  qmBtn.className = 'icon-btn';
  qmBtn.href = bridge.urlFor('quantumMechanics', { z: el.z });
  qmBtn.textContent = `Inspect ${el.symbol} 3D Quantum Orbitals →`;
  inspActions.appendChild(qmBtn);

  if (el.z === 1 || el.z === 8) {
    const iceBtn = document.createElement('a');
    iceBtn.className = 'icon-btn';
    iceBtn.href = bridge.urlFor('iceLab');
    iceBtn.textContent = 'Explore H₂O Snowflakes & Ice Lab →';
    inspActions.appendChild(iceBtn);
  }

  const ppBtn = document.createElement('a');
  ppBtn.className = 'icon-btn';
  ppBtn.href = bridge.urlFor('particlePhysics', { mode: 'forge', buildZ: el.z });
  ppBtn.textContent = `Forge ${el.symbol} Nucleus from Quarks →`;
  inspActions.appendChild(ppBtn);

  if (el.in500AminoAcids) {
    const aaBtn = document.createElement('a');
    aaBtn.className = 'icon-btn';
    aaBtn.href = bridge.urlFor('aminoAcids', { element: el.symbol });
    aaBtn.textContent = `Find ${el.symbol} in Amino Acids →`;
    inspActions.appendChild(aaBtn);
  }

  labelNodes.forEach((ln) => {
    if (ln.el.dataset.z) ln.el.classList.toggle('is-selected', Number(ln.el.dataset.z) === el.z);
  });
  elemList.querySelectorAll('.elem-btn').forEach((b) => {
    b.classList.toggle('is-selected', Number(b.dataset.z) === el.z);
  });
  announce(`Selected ${el.name}, atomic number ${el.z}.`);
}

function updateLegendUI() {
  const palMap = getActivePaletteMap();
  const counts = new Map();
  ELEMENTS.forEach((el) => {
    const k = getElementGroupKey(el);
    counts.set(k, (counts.get(k) || 0) + 1);
  });
  legendList.innerHTML = '';
  for (const [k, meta] of Object.entries(palMap)) {
    const c = counts.get(k) || 0;
    if (!c) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'legend-chip' + (state.isolatedGroup && state.isolatedGroup !== k ? ' is-dimmed' : '');
    btn.setAttribute('aria-pressed', String(state.isolatedGroup === k));
    btn.innerHTML = `<span class="legend-dot" style="background:${meta.color}"></span><span>${meta.label}</span><span style="color:var(--muted)">${c}</span>`;
    btn.addEventListener('click', () => {
      state.isolatedGroup = state.isolatedGroup === k ? null : k;
      updateLegendUI();
      computeLayout();
    });
    legendList.appendChild(btn);
  }
}

function updatePaletteUI() {
  const pal = bridge.getElementPalette();
  paletteTray.innerHTML = '';
  pal.forEach((sym) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pal-pill';
    btn.textContent = `${sym} ×`;
    btn.addEventListener('click', () => {
      if (pal.length > 1) {
        bridge.togglePaletteElement(sym);
        updatePaletteUI();
        refreshColors();
      }
    });
    paletteTray.appendChild(btn);
  });
  openBuilderLink.href = bridge.urlFor('moleculeBuilder', { elements: pal.join(',') });
}

function updateDirectory() {
  const q = state.search.trim().toLowerCase();
  const filtered = ELEMENTS.filter((el) => !q || el.name.toLowerCase().includes(q) || el.symbol.toLowerCase().includes(q) || String(el.z) === q);
  elemList.innerHTML = filtered.map((el) => {
    const cat = ELEMENT_CATEGORIES[el.category];
    return `<li><button type="button" class="elem-btn${el.z === state.selectedZ ? ' is-selected' : ''}" data-z="${el.z}">
      <span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${cat.color};margin-right:6px;"></span>${el.z}. ${el.name}</span>
      <span style="color:var(--muted);font-size:0.75rem;">${el.symbol}</span>
    </button></li>`;
  }).join('');
  elemList.querySelectorAll('.elem-btn').forEach((b) => {
    b.addEventListener('click', () => selectElement(Number(b.dataset.z)));
  });
}

// ─── Events ──────────────────────────────────────────────────────────────────
document.querySelectorAll('.scope-btn[data-layout]').forEach((b) => {
  b.addEventListener('click', () => {
    state.layout = b.dataset.layout;
    document.querySelectorAll('.scope-btn[data-layout]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    computeLayout();
    resetCamera();
  });
});

colorModeSelect.addEventListener('change', () => {
  state.colorMode = colorModeSelect.value;
  state.isolatedGroup = null;
  updateLegendUI();
  computeLayout();
});

heightPropSelect.addEventListener('change', () => {
  state.heightProp = heightPropSelect.value;
  computeLayout();
});

function setTemperature(k) {
  state.tempK = Math.max(0, Math.min(6000, k));
  tempSlider.value = state.tempK;
  tempReadout.textContent = `${state.tempK} K (${Math.round(state.tempK - 273.15)} °C)`;
  if (state.colorMode === 'phase') {
    updateLegendUI();
    refreshColors();
  }
  selectElement(state.selectedZ, { openInspector: false });
}
tempSlider.addEventListener('input', () => setTemperature(Number(tempSlider.value)));
document.querySelectorAll('.mini-chip[data-temp]').forEach((b) => {
  b.addEventListener('click', () => {
    colorModeSelect.value = 'phase';
    state.colorMode = 'phase';
    setTemperature(Number(b.dataset.temp));
    updateLegendUI();
    refreshColors();
  });
});

atomViewBohr.addEventListener('click', () => {
  state.atomViewMode = 'bohr';
  atomViewBohr.setAttribute('aria-pressed', 'true');
  atomViewOrbital.setAttribute('aria-pressed', 'false');
  orbitalPicker.hidden = true;
  renderAtomModel(ELEMENT_BY_Z.get(state.selectedZ));
});

atomViewOrbital.addEventListener('click', () => {
  state.atomViewMode = 'orbital';
  atomViewBohr.setAttribute('aria-pressed', 'false');
  atomViewOrbital.setAttribute('aria-pressed', 'true');
  orbitalPicker.hidden = false;
  renderAtomModel(ELEMENT_BY_Z.get(state.selectedZ));
});

orbitalPicker.querySelectorAll('.mini-chip[data-orb]').forEach((b) => {
  b.addEventListener('click', () => {
    state.orbitalKey = b.dataset.orb;
    orbitalPicker.querySelectorAll('.mini-chip[data-orb]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderAtomModel(ELEMENT_BY_Z.get(state.selectedZ));
  });
});

compareSelect.addEventListener('change', () => {
  state.compareZ = compareSelect.value ? Number(compareSelect.value) : null;
  updateCompareBox();
  computeLayout();
});
pinCompareBtn.addEventListener('click', () => {
  state.compareZ = state.selectedZ;
  compareSelect.value = String(state.selectedZ);
  updateCompareBox();
  computeLayout();
});

searchInput.addEventListener('input', () => { state.search = searchInput.value; updateDirectory(); });

drawerToggle.addEventListener('click', () => {
  const closed = document.body.classList.toggle('drawer-closed');
  drawerToggle.setAttribute('aria-expanded', String(!closed));
  if (!closed && window.innerWidth < 1040) document.body.classList.add('inspector-closed');
});
closeInspBtn.addEventListener('click', () => document.body.classList.add('inspector-closed'));
orbitToggle.addEventListener('click', () => {
  state.autoOrbit = !state.autoOrbit;
  controls.autoRotate = state.autoOrbit;
  orbitToggle.setAttribute('aria-pressed', String(state.autoOrbit));
});
resetCamBtn.addEventListener('click', resetCamera);

// Raycasting
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = null;

stageCanvas.addEventListener('pointermove', (e) => {
  const rect = stageCanvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(tileMesh, false);
  if (hits.length > 0) {
    const it = itemState[hits[0].instanceId];
    if (it) {
      stageCanvas.style.cursor = 'pointer';
      hoverTip.hidden = false;
      hoverTip.style.left = `${Math.min(window.innerWidth - 260, e.clientX + 14)}px`;
      hoverTip.style.top = `${Math.min(window.innerHeight - 90, e.clientY + 14)}px`;
      hoverTip.innerHTML = `<strong>${it.el.z}. ${it.el.name} (${it.el.symbol})</strong><span>${getPhaseAtTemp(it.el, state.tempK)} @ ${state.tempK} K · ${it.el.mass} Da</span>`;
      return;
    }
  }
  stageCanvas.style.cursor = 'grab';
  hoverTip.hidden = true;
});

stageCanvas.addEventListener('pointerdown', (e) => { downPos = [e.clientX, e.clientY]; });
stageCanvas.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const dist = Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]);
  downPos = null;
  if (dist > 5) return;
  const rect = stageCanvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(tileMesh, false);
  if (hits.length > 0) {
    const it = itemState[hits[0].instanceId];
    if (it) selectElement(it.el.z);
  }
});

window.addEventListener('keydown', (e) => {
  if (e.target.matches('input, select, textarea')) return;
  if (e.key === 'r' || e.key === 'R') resetCamera();
  else if (e.key === ' ') { e.preventDefault(); orbitToggle.click(); }
});
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

bridge.onWorkspaceSync(() => { updatePaletteUI(); refreshColors(); });

// ─── Animation Loop ──────────────────────────────────────────────────────────
const tmpMat4 = new THREE.Matrix4();
const tmpPos = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();
const tmpScale = new THREE.Vector3();
const yAxis = new THREE.Vector3(0, 1, 0);
const projVec = new THREE.Vector3();
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;
  const alpha = prefersReducedMotion ? 1 : Math.min(1, dt * 7);

  if (cameraFly) {
    camera.position.lerp(cameraFly.pos, alpha);
    controls.target.lerp(cameraFly.target, alpha);
    if (camera.position.distanceTo(cameraFly.pos) < 0.08) cameraFly = null;
  }
  controls.update();

  itemState.forEach((it, idx) => {
    it.pos.lerp(it.target, alpha);
    it.height += (it.targetHeight - it.height) * alpha;
    tmpPos.copy(it.pos);
    if (!prefersReducedMotion && state.colorMode === 'phase') {
      const ph = getPhaseAtTemp(it.el, state.tempK);
      if (ph === 'Gas') tmpPos.y += Math.sin(elapsed * 4.5 + idx) * 0.14;
      else if (ph === 'Liquid') tmpPos.y += Math.sin(elapsed * 2.1 + idx) * 0.05;
    }
    if (state.layout === 'cylinder' && it.el.row <= 7) {
      const ang = ((it.el.col - 1) / 18) * Math.PI * 2;
      tmpQuat.setFromAxisAngle(yAxis, -ang + Math.PI / 2);
    } else {
      tmpQuat.identity();
    }
    tmpScale.set(1, it.height, 1);
    tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
    tileMesh.setMatrixAt(idx, tmpMat4);
  });
  tileMesh.instanceMatrix.needsUpdate = true;

  const selIt = itemState[state.selectedZ - 1];
  if (selIt) selRing.position.set(selIt.pos.x, selIt.pos.y + selIt.height * 0.5 + 0.05, selIt.pos.z);

  const w = window.innerWidth;
  const h = window.innerHeight;
  const leftBound = document.body.classList.contains('drawer-closed') ? 16 : Math.min(370, w - 24);
  const rightBound = document.body.classList.contains('inspector-closed') ? w - 16 : w - Math.min(390, w - 24);

  for (const ln of labelNodes) {
    if (!ln.visible) { ln.el.style.display = 'none'; continue; }
    projVec.copy(ln.posFn()).project(camera);
    if (projVec.z > 1 || projVec.z < -1) { ln.el.style.display = 'none'; continue; }
    const sx = (projVec.x * 0.5 + 0.5) * w;
    const sy = (-projVec.y * 0.5 + 0.5) * h;
    const occluded = w >= 1040 && (sx < leftBound || sx > rightBound || sy < 72);
    ln.el.style.display = '';
    ln.el.style.opacity = occluded ? '0.15' : '';
    ln.el.style.pointerEvents = occluded ? 'none' : 'auto';
    ln.el.style.transform = `translate(-50%, -50%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
  }

  renderer.render(scene, camera);
  if (!prefersReducedMotion) {
    for (const sp of atomShellPivots) sp.pivot.rotation.y += dt * sp.speed;
  }
  atomControls.update();
  atomRenderer.render(atomScene, atomCam);
}

// ─── Boot ────────────────────────────────────────────────────────────────────
renderer.setSize(window.innerWidth, window.innerHeight, false);
resizeAtomCanvas();
updateLegendUI();
updatePaletteUI();
updateDirectory();
computeLayout();
resetCamera();
selectElement(state.selectedZ, { openInspector: true });
animate();
