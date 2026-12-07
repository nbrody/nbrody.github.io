import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ELEMENT_BY_Z, computeIsotopeStability } from '../../../shared/elementsData.js';
import { createBridge, mountAtlasNav } from '../../../shared/matterBridge.js';
import { renderTex, isotopeToTex, electronConfigToTex } from '../../../shared/latex.js';
import {
  FUNDAMENTAL_PARTICLES,
  PARTICLE_FAMILIES,
  QUARK_INGREDIENTS,
  HADRON_RECIPES,
  NUCLEAR_PRESETS,
  FUSION_CHAINS,
  evaluateQuarkCombo,
  simulateDecayStep,
} from './particles.js';
import { createParticleGlyph, createGluonSpring, updateGluonSpring } from './glyphs.js';

const bridge = createBridge('../../');
mountAtlasNav(document.getElementById('atlasNav'), 'particlePhysics', bridge);

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function renderInlineMath(text) {
  if (!text) return '';
  return String(text).replace(/\$([^$]+)\$/g, (_, tex) => renderTex(tex));
}

const state = {
  mode: 'standard', // 'standard' | 'hadron' | 'forge' | 'chart'
  smLayout: 'family',
  selectedParticleId: 'u',
  hadronQuarks: ['u', 'u', 'd'],
  z: 6,
  n: 6,
  e: 6,
  fusionChainId: 'tripleAlpha',
  fusionStepIdx: 1,
  lastDecayEqTex: '',
  chartFilter: null,
  autoOrbit: !prefersReducedMotion,
};

const params = new URLSearchParams(window.location.search);
if (params.has('buildZ')) {
  const bz = Math.max(1, Math.min(118, parseInt(params.get('buildZ'), 10) || 6));
  const elem = ELEMENT_BY_Z.get(bz);
  state.mode = 'forge';
  state.z = bz;
  state.n = params.has('buildN') ? Math.max(0, parseInt(params.get('buildN'), 10) || 0) : (elem ? elem.commonN : bz);
  state.e = bz;
} else if (['hadron', 'forge', 'chart'].includes(params.get('mode'))) {
  state.mode = params.get('mode');
}

// ─── DOM Refs ────────────────────────────────────────────────────────────────
const stageCanvas = document.getElementById('stage');
const labelLayer = document.getElementById('labelLayer');
const hoverTip = document.getElementById('hoverTip');
const modeSubtitle = document.getElementById('modeSubtitle');
const smControls = document.getElementById('smControls');
const hadronControls = document.getElementById('hadronControls');
const forgeControls = document.getElementById('forgeControls');
const chartControls = document.getElementById('chartControls');
const smLayoutSelect = document.getElementById('smLayoutSelect');
const smList = document.getElementById('smList');
const quarkButtons = document.getElementById('quarkButtons');
const activeQuarkPills = document.getElementById('activeQuarkPills');
const hadronPresets = document.getElementById('hadronPresets');
const nuclidePresets = document.getElementById('nuclidePresets');
const fusionChainSelect = document.getElementById('fusionChainSelect');
const fusionStepBox = document.getElementById('fusionStepBox');
const chartLegend = document.getElementById('chartLegend');
const chartSelectedEq = document.getElementById('chartSelectedEq');
const drawerToggle = document.getElementById('drawerToggle');
const orbitToggle = document.getElementById('orbitToggle');
const resetCamBtn = document.getElementById('resetCamBtn');
const closeInspBtn = document.getElementById('closeInspBtn');
const inspBadges = document.getElementById('inspBadges');
const inspTitle = document.getElementById('inspTitle');
const inspSub = document.getElementById('inspSub');
const particleCanvas = document.getElementById('particleCanvas');
const particleCanvasTag = document.getElementById('particleCanvasTag');
const triggerBurstBtn = document.getElementById('triggerBurstBtn');
const inspEqBox = document.getElementById('inspEqBox');
const inspProps = document.getElementById('inspProps');
const inspNote = document.getElementById('inspNote');
const inspActions = document.getElementById('inspActions');
const liveAnnouncer = document.getElementById('liveAnnouncer');

function announce(msg) {
  liveAnnouncer.textContent = '';
  requestAnimationFrame(() => { liveAnnouncer.textContent = msg; });
}

if (window.innerWidth < 1040) {
  document.body.classList.add('drawer-closed');
  drawerToggle.setAttribute('aria-expanded', 'false');
}

// ─── Build ~900 Nuclide Dataset for Segrè Chart ──────────────────────────────
const DECAY_CATS = {
  stable: { label: 'Stable',      color: '#6ef3c4' },
  betaM:  { label: 'Beta⁻',       color: '#5ca9ff' },
  betaP:  { label: 'Beta⁺ / EC',  color: '#ff9f59' },
  alpha:  { label: 'Alpha',       color: '#b48eff' },
  drip:   { label: 'Drip / Fast', color: '#ff6b8b' },
};

const NUCLIDES = [];
for (let z = 1; z <= 92; z++) {
  const el = ELEMENT_BY_Z.get(z);
  const centerN = el ? el.commonN : Math.round(z + 0.006 * Math.pow(z, 1.88));
  const halfSpan = z <= 12 ? 3 : z <= 40 ? 5 : 6;
  for (let n = Math.max(0, centerN - halfSpan); n <= centerN + halfSpan; n++) {
    const stab = computeIsotopeStability(z, n);
    let dCat = 'stable';
    if (!stab.stable) {
      if (stab.decayMode.includes('Drip')) dCat = 'drip';
      else if (stab.decayMode.includes('Alpha')) dCat = 'alpha';
      else if (stab.decayMode.includes('Beta⁻')) dCat = 'betaM';
      else dCat = 'betaP';
    }
    NUCLIDES.push({ z, n, a: z + n, el, stab, dCat });
  }
}

// ─── Main Stage Three.js Setup ───────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas: stageCanvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x06080f, 0.0045);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 450);
camera.position.set(0, 12, 26);

const controls = new OrbitControls(camera, stageCanvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 4;
controls.maxDistance = 160;
controls.autoRotate = state.autoOrbit;
controls.autoRotateSpeed = 0.55;
orbitToggle.setAttribute('aria-pressed', String(state.autoOrbit));

scene.add(new THREE.HemisphereLight(0xdff0ff, 0x1c2440, 0.95));
const keyL = new THREE.DirectionalLight(0xffffff, 1.5);
keyL.position.set(22, 34, 24);
scene.add(keyL);
const rimL = new THREE.DirectionalLight(0x6ef3c4, 0.7);
rimL.position.set(-22, -10, -18);
scene.add(rimL);

{
  const cnt = 600;
  const pos = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) {
    const r = 80 + Math.random() * 140;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(theta(ph));
    pos[i * 3 + 2] = r * Math.cos(ph);
  }
  function theta(p) { return p * 3.14; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9ab5ff, size: 0.4, transparent: true, opacity: 0.42 })));
}

const stageGroup = new THREE.Group();
scene.add(stageGroup);

const sharedGeos = {
  nucleon: new THREE.SphereGeometry(0.42, 20, 14),
  electron: new THREE.SphereGeometry(0.14, 14, 10),
  quark: new THREE.SphereGeometry(0.55, 24, 18),
  nuclideBox: new THREE.BoxGeometry(0.54, 1.0, 0.54),
};

let smMeshes = [];
let smPickMeshes = [];
let labelNodes = [];
let hadronActors = [];
let hadronGluonLines = [];
let forgeNucleusGroup = null;
let forgeElectronActors = [];
let forgeStability = { stable: true };
let decayBursts = []; // flying emitted alpha/beta bursts in Atom Forge
let chartMesh = null;
let chartHighlightRing = null;
let cameraFly = null;

function disposeGroup(grp) {
  while (grp.children.length > 0) {
    const c = grp.children[0];
    grp.remove(c);
    if (c.children?.length) disposeGroup(c);
    if (c.geometry && !Object.values(sharedGeos).includes(c.geometry)) c.geometry.dispose();
    if (c.material) {
      if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
      else c.material.dispose();
    }
  }
}

function getParticlePos(p, idx) {
  if (state.smLayout === 'mass') {
    const logM = p.massMeV <= 0 ? -4.5 : Math.log10(p.massMeV + 1e-4);
    const x = ((logM + 4.5) / 10) * 24 - 12;
    const y = (p.charge * 3.5) + (p.family === 'boson' ? 4 : p.family === 'higgs' ? 5.5 : 0);
    const z = ((idx % 4) - 1.5) * 2.4;
    return new THREE.Vector3(x, y, z);
  }
  if (state.smLayout === 'force') {
    const map = { Strong: -10, Electromagnetic: -3.5, Weak: 4, 'Higgs / Yukawa': 10.5 };
    const primary = p.force.includes('Strong') ? 'Strong' : p.force.includes('EM') || p.force.includes('Electro') ? 'Electromagnetic' : p.force.includes('Higgs') ? 'Higgs / Yukawa' : 'Weak';
    const x = map[primary] ?? 0;
    const same = FUNDAMENTAL_PARTICLES.filter((xP) => {
      const pr = xP.force.includes('Strong') ? 'Strong' : xP.force.includes('EM') || xP.force.includes('Electro') ? 'Electromagnetic' : xP.force.includes('Higgs') ? 'Higgs / Yukawa' : 'Weak';
      return pr === primary;
    });
    const j = same.indexOf(p);
    return new THREE.Vector3(x + ((j % 2) - 0.5) * 2.8, (1.5 - Math.floor(j / 2)) * 2.7, 0);
  }
  if (p.family === 'quark') return new THREE.Vector3(((p.gen - 1) - 1.5) * 4.2, 4.2 - (p.charge > 0 ? 0 : 1) * 3.6, 0);
  if (p.family === 'lepton') return new THREE.Vector3(((p.gen - 1) - 1.5) * 4.2, -3.2 - (p.charge < 0 ? 0 : 1) * 3.6, 0);
  if (p.family === 'boson') return new THREE.Vector3(7.4, 4.4 - ['g', 'gamma', 'Z', 'W'].indexOf(p.id) * 3.5, 0.8);
  return new THREE.Vector3(11.8, 0.8, 1.4);
}

function flyTo(pos, target) {
  cameraFly = { pos, target };
}

function rebuildStage({ resetView = false } = {}) {
  disposeGroup(stageGroup);
  labelLayer.innerHTML = '';
  smMeshes = [];
  smPickMeshes = [];
  labelNodes = [];
  hadronActors = [];
  hadronGluonLines = [];
  forgeNucleusGroup = null;
  forgeElectronActors = [];
  decayBursts = [];
  chartMesh = null;
  chartHighlightRing = null;

  if (state.mode === 'standard') {
    modeSubtitle.textContent = '17 Fundamental Standard Model Particles';
    buildStandardModelScene();
    if (resetView) flyTo(new THREE.Vector3(0, 3, 28), new THREE.Vector3(1.5, -0.5, 0));
  } else if (state.mode === 'hadron') {
    modeSubtitle.textContent = 'Quark Confinement → Hadron Forge';
    buildHadronScene();
    if (resetView) flyTo(new THREE.Vector3(0, 4.5, 13.5), new THREE.Vector3(0, 0, 0));
  } else if (state.mode === 'forge') {
    const el = ELEMENT_BY_Z.get(state.z);
    modeSubtitle.textContent = el ? `Atom Forge — ${el.name}-${state.z + state.n}` : `Atom Forge — Z=${state.z}`;
    buildAtomForgeScene();
    if (resetView) flyTo(new THREE.Vector3(0, 9, 20), new THREE.Vector3(0, 0, 0));
  } else {
    modeSubtitle.textContent = `Segrè Chart — ${NUCLIDES.length} Nuclides & Valley of Stability`;
    buildSegreChartScene();
    if (resetView) flyTo(new THREE.Vector3(-12, 34, 44), new THREE.Vector3(0, 2, 0));
  }
}

function buildStandardModelScene() {
  FUNDAMENTAL_PARTICLES.forEach((p, idx) => {
    const pos = getParticlePos(p, idx);
    const glyph = createParticleGlyph(p, { detailed: false });
    glyph.position.copy(pos);
    glyph.scale.setScalar(p.massMeV > 50000 ? 1.18 : 1.0);
    glyph.userData.spinOffset = idx * 0.5;
    stageGroup.add(glyph);
    smMeshes.push(glyph);
    smPickMeshes.push(glyph.userData.hitTarget);

    const rGeo = new THREE.RingGeometry(1.12, 1.24, 36);
    const rMat = new THREE.MeshBasicMaterial({
      color: p.id === state.selectedParticleId ? 0x6ef3c4 : new THREE.Color(p.color),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: p.id === state.selectedParticleId ? 0.88 : 0.22,
    });
    const ring = new THREE.Mesh(rGeo, rMat);
    ring.position.set(pos.x, pos.y - 1.05, pos.z);
    ring.rotation.x = Math.PI / 2;
    stageGroup.add(ring);

    const lbl = document.createElement('button');
    lbl.type = 'button';
    lbl.className = 'mol-label' + (p.id === state.selectedParticleId ? ' is-selected' : '');
    lbl.innerHTML = `${renderTex(p.tex)} <span style="font-weight:500;opacity:0.85;">· ${p.name}</span>`;
    lbl.addEventListener('click', () => {
      state.selectedParticleId = p.id;
      updateInspector();
      rebuildStage();
    });
    labelLayer.appendChild(lbl);
    labelNodes.push({ el: lbl, posFn: () => pos.clone().add(new THREE.Vector3(0, -1.55, 0)) });
  });
}

function buildHadronScene() {
  const bagGeo = new THREE.SphereGeometry(4.2, 32, 24);
  const bagMat = new THREE.MeshPhysicalMaterial({ color: 0x6ef3c4, transparent: true, opacity: 0.08, roughness: 0.15, side: THREE.BackSide });
  stageGroup.add(new THREE.Mesh(bagGeo, bagMat));

  const wireGeo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(4.2, 1));
  stageGroup.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x4d88ff, transparent: true, opacity: 0.18 })));

  const qcdColors = ['#ff5268', '#6ef39e', '#5ca9ff', '#ffd166', '#b48eff'];
  const n = state.hadronQuarks.length;

  state.hadronQuarks.forEach((qk, idx) => {
    const info = QUARK_INGREDIENTS[qk];
    const colHex = qcdColors[idx % qcdColors.length];
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colHex), emissive: new THREE.Color(colHex), emissiveIntensity: 0.3, roughness: 0.22 });
    const mesh = new THREE.Mesh(sharedGeos.quark, mat);
    stageGroup.add(mesh);
    const act = { mesh, baseAngle: (idx / Math.max(1, n)) * Math.PI * 2, radius: n <= 1 ? 0 : 2.15, phase: idx * 1.3 };
    mesh.position.set(Math.cos(act.baseAngle) * act.radius, Math.sin(act.phase) * 0.65, Math.sin(act.baseAngle) * act.radius);
    hadronActors.push(act);

    const lbl = document.createElement('div');
    lbl.className = 'cluster-label';
    lbl.style.borderColor = colHex;
    lbl.innerHTML = `${renderTex(info.tex)} (${['R', 'G', 'B', 'c̄', 'c'][idx % 5]})`;
    labelLayer.appendChild(lbl);
    labelNodes.push({ el: lbl, posFn: () => mesh.position.clone().add(new THREE.Vector3(0, 0.9, 0)) });
  });

  for (let i = 0; i < hadronActors.length; i++) {
    for (let j = i + 1; j < hadronActors.length; j++) {
      const spring = createGluonSpring();
      stageGroup.add(spring);
      updateGluonSpring(spring, hadronActors[i].mesh.position, hadronActors[j].mesh.position, 0);
      hadronGluonLines.push({ line: spring, a: hadronActors[i], b: hadronActors[j] });
    }
  }
}

function buildAtomForgeScene() {
  forgeStability = computeIsotopeStability(state.z, state.n);
  forgeNucleusGroup = new THREE.Group();
  stageGroup.add(forgeNucleusGroup);

  const totalNuc = state.z + state.n;
  const protonMat = new THREE.MeshStandardMaterial({ color: 0xff5268, emissive: 0x601020, roughness: 0.25 });
  const neutronMat = new THREE.MeshStandardMaterial({ color: 0x5ca9ff, emissive: 0x102550, roughness: 0.3 });

  const mixed = [];
  let pi = 0, ni = 0;
  while (pi < state.z || ni < state.n) {
    if (pi < state.z) { mixed.push('p'); pi++; }
    if (ni < state.n) { mixed.push('n'); ni++; }
    if (ni < state.n && state.n > state.z) { mixed.push('n'); ni++; }
  }

  const nucScale = totalNuc > 60 ? 0.68 : 0.92;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  mixed.forEach((kind, i) => {
    const r = totalNuc === 1 ? 0 : 0.42 * Math.cbrt(i + 0.5) * 1.45 * nucScale;
    const y = totalNuc === 1 ? 0 : 1 - (2 * (i + 0.5)) / mixed.length;
    const radAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const mesh = new THREE.Mesh(sharedGeos.nucleon, kind === 'p' ? protonMat : neutronMat);
    mesh.scale.setScalar(nucScale);
    mesh.position.set(Math.cos(theta) * radAtY * r, y * r, Math.sin(theta) * radAtY * r);
    forgeNucleusGroup.add(mesh);
  });

  const shellCaps = [2, 8, 18, 32, 32, 18, 8];
  let remE = state.e;
  const eMat = new THREE.MeshStandardMaterial({ color: 0x6ef3c4, emissive: 0x30b88f, emissiveIntensity: 0.6 });
  let shellIdx = 0;
  while (remE > 0 && shellIdx < shellCaps.length) {
    const count = Math.min(remE, shellCaps[shellIdx]);
    const shellR = 3.2 + shellIdx * 1.65;
    const orbitPivot = new THREE.Group();
    orbitPivot.rotation.set((shellIdx % 2 === 0 ? 0.35 : -0.45) * (shellIdx * 0.28), 0, (shellIdx % 3 === 1 ? 0.3 : -0.25));
    stageGroup.add(orbitPivot);

    const ringGeo = new THREE.RingGeometry(shellR - 0.025, shellR + 0.025, 64);
    ringGeo.rotateX(-Math.PI / 2);
    orbitPivot.add(new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x6ef3c4, side: THREE.DoubleSide, transparent: true, opacity: 0.25 })));

    for (let k = 0; k < count; k++) {
      const ang = (k / count) * Math.PI * 2;
      const eMesh = new THREE.Mesh(sharedGeos.electron, eMat);
      eMesh.position.set(Math.cos(ang) * shellR, 0, Math.sin(ang) * shellR);
      orbitPivot.add(eMesh);
      forgeElectronActors.push({ pivot: orbitPivot, speed: (1.4 - shellIdx * 0.14) * (shellIdx % 2 === 0 ? 1 : -1) });
    }
    remE -= count;
    shellIdx++;
  }
}

function buildSegreChartScene() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.15 });
  chartMesh = new THREE.InstancedMesh(sharedGeos.nuclideBox, mat, NUCLIDES.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const col = new THREE.Color();

  const xMid = 72;
  const zMid = 46;

  NUCLIDES.forEach((nu, idx) => {
    const h = Math.max(0.35, nu.stab.bindingPerNucleon * 0.85);
    const x = (nu.n - xMid) * 0.62;
    const z = (zMid - nu.z) * 0.62;
    p.set(x, h * 0.5, z);
    const vis = !state.chartFilter || nu.dCat === state.chartFilter;
    s.set(vis ? 1 : 0.25, vis ? h : 0.15, vis ? 1 : 0.25);
    m4.compose(p, q, s);
    chartMesh.setMatrixAt(idx, m4);
    col.set(DECAY_CATS[nu.dCat].color);
    if (!vis) col.multiplyScalar(0.18);
    chartMesh.setColorAt(idx, col);
  });
  chartMesh.instanceMatrix.needsUpdate = true;
  if (chartMesh.instanceColor) chartMesh.instanceColor.needsUpdate = true;
  stageGroup.add(chartMesh);

  // Magic number lines (2, 8, 20, 28, 50, 82, 126)
  const magicPts = [];
  for (const m of [2, 8, 20, 28, 50, 82]) {
    const zPos = (zMid - m) * 0.62;
    magicPts.push(-50, 0.05, zPos, 50, 0.05, zPos);
  }
  for (const m of [2, 8, 20, 28, 50, 82, 126]) {
    const xPos = (m - xMid) * 0.62;
    magicPts.push(xPos, 0.05, -35, xPos, 0.05, 35);
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.Float32BufferAttribute(magicPts, 3));
  stageGroup.add(new THREE.LineSegments(mGeo, new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.28 })));

  // Highlight selected (z, n) pillar
  const selH = Math.max(0.4, computeIsotopeStability(state.z, state.n).bindingPerNucleon * 0.85);
  const rGeo = new THREE.RingGeometry(0.42, 0.56, 24);
  rGeo.rotateX(-Math.PI / 2);
  chartHighlightRing = new THREE.Mesh(rGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  chartHighlightRing.position.set((state.n - xMid) * 0.62, selH + 0.15, (zMid - state.z) * 0.62);
  stageGroup.add(chartHighlightRing);

  // Axis labels
  const axLabels = [
    [new THREE.Vector3(46, 1, 28), 'More Neutrons (N →)'],
    [new THREE.Vector3(-44, 1, -28), 'More Protons (Z →)'],
    [new THREE.Vector3(-42, 8.5, 0), 'Binding Energy / A (MeV)'],
  ];
  for (const [ap, txt] of axLabels) {
    const div = document.createElement('div');
    div.className = 'cluster-label';
    div.textContent = txt;
    labelLayer.appendChild(div);
    labelNodes.push({ el: div, posFn: () => ap });
  }
}

// ─── Dedicated 3D Quantum Inspector Canvas ───────────────────────────────────
const pRenderer = new THREE.WebGLRenderer({ canvas: particleCanvas, antialias: true, alpha: true });
pRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
pRenderer.outputColorSpace = THREE.SRGBColorSpace;

const pScene = new THREE.Scene();
const pCam = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
pCam.position.set(0, 1.8, 6.2);
const pControls = new OrbitControls(pCam, particleCanvas);
pControls.enableDamping = true;
pControls.enablePan = false;
pControls.autoRotate = !prefersReducedMotion;
pControls.autoRotateSpeed = 1.6;

pScene.add(new THREE.HemisphereLight(0xeaf4ff, 0x22304d, 1.0));
const pkL = new THREE.DirectionalLight(0xffffff, 1.5);
pkL.position.set(5, 8, 6);
pScene.add(pkL);

const pGroup = new THREE.Group();
pScene.add(pGroup);
let burstParticles = [];
let inspectorGlyph = null;

function renderQuantumInspector3D(target = 0x6ef3c4, ringCount = 2) {
  disposeGroup(pGroup);
  burstParticles = [];
  inspectorGlyph = null;

  if (target && typeof target === 'object' && target.id && target.family) {
    const glyph = createParticleGlyph(target, { detailed: true });
    glyph.scale.setScalar(1.22);
    pGroup.add(glyph);
    inspectorGlyph = glyph;
    return;
  }

  const colorHex = typeof target === 'number' ? target : 0x6ef3c4;
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 28, 20),
    new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.35, roughness: 0.2 })
  );
  pGroup.add(core);

  // Spin axis arrow
  const arrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1.5, 0), 3.0, 0xffd166, 0.45, 0.28);
  pGroup.add(arrow);

  for (let i = 0; i < ringCount; i++) {
    const tGeo = new THREE.TorusGeometry(1.45 + i * 0.42, 0.035, 12, 48);
    const tMat = new THREE.MeshBasicMaterial({ color: i === 0 ? colorHex : 0x8ab4ff, transparent: true, opacity: 0.65 });
    const tMesh = new THREE.Mesh(tGeo, tMat);
    tMesh.rotation.set(Math.PI / 3 + i * 0.7, i * 0.8, 0);
    pGroup.add(tMesh);
  }
}

function triggerQuantumBurst(colors = [0x6ef3c4, 0xff6b8b, 0xffd166]) {
  for (let i = 0; i < 3; i++) {
    const dir = new THREE.Vector3(Math.cos(i * 2.1), 0.35 * (i - 1), Math.sin(i * 2.1)).normalize();
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 12),
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], emissive: colors[i % colors.length], emissiveIntensity: 0.6 })
    );
    pGroup.add(m);
    burstParticles.push({ mesh: m, dir, life: 0 });
  }
}

function resizeInspectorCanvas() {
  const rect = particleCanvas.parentElement.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    pRenderer.setSize(rect.width, rect.height, false);
    pCam.aspect = rect.width / rect.height;
    pCam.updateProjectionMatrix();
  }
}
new ResizeObserver(resizeInspectorCanvas).observe(particleCanvas.parentElement);

// ─── UI Sync & Inspector ─────────────────────────────────────────────────────
function updateModeUI() {
  document.querySelectorAll('.scope-btn[data-mode]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode));
  });
  smControls.hidden = state.mode !== 'standard';
  hadronControls.hidden = state.mode !== 'hadron';
  forgeControls.hidden = state.mode !== 'forge';
  chartControls.hidden = state.mode !== 'chart';
  updateInspector();
}

function updateHadronUI() {
  activeQuarkPills.innerHTML = state.hadronQuarks.map((qk, i) => {
    const q = QUARK_INGREDIENTS[qk];
    return `<span class="q-pill" style="border-color:${q.color}; color:${q.color}">${renderTex(q.tex)} #${i + 1}</span>`;
  }).join('');
}

function updateForgeCounters() {
  document.getElementById('pVal').textContent = state.z;
  document.getElementById('nVal').textContent = state.n;
  document.getElementById('eVal').textContent = state.e;
}

function updateFusionUI() {
  const chain = FUSION_CHAINS.find((c) => c.id === state.fusionChainId) || FUSION_CHAINS[0];
  const step = chain.steps[state.fusionStepIdx] || chain.steps[0];
  fusionStepBox.innerHTML = `
    <div>${renderTex(step.eqTex)}</div>
    <div class="eq-meta">Step ${state.fusionStepIdx + 1}/${chain.steps.length}: ${step.note}</div>
  `;
}

function updateInspector() {
  inspActions.innerHTML = '';

  if (state.mode === 'standard') {
    const p = FUNDAMENTAL_PARTICLES.find((x) => x.id === state.selectedParticleId) || FUNDAMENTAL_PARTICLES[0];
    const fam = PARTICLE_FAMILIES[p.family];
    particleCanvasTag.textContent = p.id === 'H'
      ? 'Spin-0 Scalar Field'
      : p.id === 'gamma'
        ? 'Transverse EM Wave'
        : p.id === 'g'
          ? 'QCD Coiled Propagator'
          : (p.id === 'W' || p.id === 'Z')
            ? 'Massive Spin-1 Vector'
            : (p.id === 'nue' || p.id === 'numu' || p.id === 'nutau')
              ? 'Left-Handed Helical Packet'
              : 'Spin-1/2 Quantum Field';
    triggerBurstBtn.textContent = 'Trigger Decay Burst';

    inspBadges.innerHTML = `<span class="badge" style="border-color:${fam.color}; color:${fam.color}">${fam.label}</span><span class="badge">Generation ${p.gen}</span>`;
    inspTitle.innerHTML = `${p.name} (${renderTex(p.tex)})`;
    inspSub.innerHTML = `Antiparticle: ${renderTex(p.antiTex)} · Discovered ${p.year}`;
    inspEqBox.innerHTML = `<div><strong>Channel:</strong> ${renderTex(p.decays[0].eqTex)}</div><div class="eq-meta">Mediator: ${renderTex(p.decays[0].mediator)} · ${p.decays[0].prob}</div>`;

    inspProps.innerHTML = [
      ['Rest Mass', renderTex(p.massTex)],
      ['Charge / Spin', renderTex(`Q=${p.chargeTex},\\; s=${p.spinTex}`)],
      ['Isospin / Hyperchg', `I₃=${p.isospin} · Y=${p.hypercharge}`],
      ['Mean Lifetime', p.lifetime],
    ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${l}</div><div class="prop-val">${v}</div></div>`).join('');
    inspNote.innerHTML = `<div>${renderInlineMath(p.note)}</div><div style="margin-top:8px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.08); font-size:0.9em;"><strong>Field Visualization:</strong> ${renderInlineMath(p.visualModel)}</div>`;

    renderQuantumInspector3D(p);

    if (['u', 'd', 's', 'c', 'b'].includes(p.id)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'icon-btn primary';
      btn.innerHTML = `Use ${renderTex(p.tex)} in Quark Forge →`;
      btn.addEventListener('click', () => {
        state.hadronQuarks = [p.id, 'u', 'd'];
        setMode('hadron');
      });
      inspActions.appendChild(btn);
    } else if (p.id === 'e' || p.id === 'gamma') {
      if (p.id === 'e') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'icon-btn primary';
        btn.textContent = 'Build Electron Shells in Atom Forge →';
        btn.addEventListener('click', () => setMode('forge'));
        inspActions.appendChild(btn);
      }
      const qmLink = document.createElement('a');
      qmLink.className = p.id === 'gamma' ? 'icon-btn primary' : 'icon-btn';
      qmLink.href = bridge.urlFor('quantumMechanics', { mode: p.id === 'gamma' ? 'spectra' : 'orbital', z: 1 });
      qmLink.textContent = p.id === 'gamma' ? 'Explore Emission Photons & Spectra →' : 'Inspect 3D Quantum Orbitals →';
      inspActions.appendChild(qmLink);
    }
    return;
  }

  if (state.mode === 'hadron') {
    const res = evaluateQuarkCombo(state.hadronQuarks);
    particleCanvasTag.textContent = 'QCD Color Neutrality';
    triggerBurstBtn.textContent = 'Jet Hadronization';

    inspBadges.innerHTML = `<span class="badge ${res.colorNeutral ? 'is-good' : 'is-warn'}">${res.colorNeutral ? 'Color Neutral (White)' : 'Color Unbound'}</span>`;
    inspTitle.innerHTML = res.matched ? `${res.matched.name} (${renderTex(res.matched.nameTex)})` : res.kind;
    inspSub.innerHTML = `Quarks: ${renderTex(res.quarksTex)}`;
    inspEqBox.innerHTML = `<div>${renderTex(`Q=${res.chargeTex},\\; B=${res.baryon},\\; S=${res.strangeness},\\; C=${res.charm}`)}</div>`;

    inspProps.innerHTML = [
      ['Net Charge', renderTex(res.chargeTex)],
      ['Baryon Number', String(res.baryon)],
      ['Strangeness / Charm', `S=${res.strangeness} · C=${res.charm}`],
      ['Mass', res.matched ? `${res.matched.massMeV} MeV/c²` : 'Confined state'],
    ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${l}</div><div class="prop-val">${v}</div></div>`).join('');
    inspNote.textContent = res.matched ? res.matched.note : 'In QCD, free quarks are never isolated—only color-neutral baryons (qqq), mesons (qq̄), or exotic multiquarks escape confinement.';

    renderQuantumInspector3D(res.colorNeutral ? 0x6ef3c4 : 0xff6b8b, Math.max(1, state.hadronQuarks.length));

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'icon-btn primary';
    btn.textContent = 'Push Nucleon to Atom Forge →';
    btn.addEventListener('click', () => {
      if (res.matched?.id === 'proton') state.z = Math.min(118, state.z + 1);
      else if (res.matched?.id === 'neutron') state.n = Math.min(180, state.n + 1);
      setMode('forge');
    });
    inspActions.appendChild(btn);
    return;
  }

  // Atom Forge & Segrè Chart Inspector
  const el = ELEMENT_BY_Z.get(state.z);
  const A = state.z + state.n;
  const netCharge = state.z - state.e;
  const stab = computeIsotopeStability(state.z, state.n);
  const upQuarks = 2 * state.z + state.n;
  const downQuarks = state.z + 2 * state.n;
  const sym = el ? el.symbol : 'X';
  const isoTex = isotopeToTex(state.z, A, sym, netCharge);

  particleCanvasTag.textContent = stab.stable ? 'Stable Nuclear Core' : `Unstable (${stab.decayMode})`;
  triggerBurstBtn.textContent = 'Emit Decay Particle';

  inspBadges.innerHTML = [
    `<span class="badge ${stab.stable ? 'is-good' : 'is-warn'}">${stab.status}</span>`,
    el?.inEarthAminoAcids ? `<span class="badge is-good">Earth Life Element</span>` : el?.in500AminoAcids ? `<span class="badge is-gold">500-AA Element</span>` : '',
  ].filter(Boolean).join('');

  inspTitle.innerHTML = `${el ? `${el.name}-${A}` : `Nuclide A=${A}`} (${renderTex(isoTex)})`;
  inspSub.innerHTML = el ? renderTex(electronConfigToTex(el.config)) : `Z=${state.z}, N=${state.n}`;

  const previewDecay = simulateDecayStep(state.z, state.n);
  inspEqBox.innerHTML = state.lastDecayEqTex
    ? `<div><strong>Last reaction:</strong> ${renderTex(state.lastDecayEqTex)}</div>`
    : `<div><strong>Channel:</strong> ${renderTex(previewDecay.eqTex)}</div>`;
  chartSelectedEq.innerHTML = `<div>${renderTex(isoTex)} · ${renderTex(previewDecay.eqTex)}</div>`;

  inspProps.innerHTML = [
    ['Mass Number (A)', String(A)],
    ['Net Ion Charge', netCharge === 0 ? 'Neutral (0)' : renderTex(`${netCharge > 0 ? '+' : ''}${netCharge}e`)],
    ['Binding Energy / A', `${stab.bindingPerNucleon.toFixed(2)} MeV`],
    ['Quark Tally', renderTex(`${upQuarks}u + ${downQuarks}d`)],
  ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${l}</div><div class="prop-val">${v}</div></div>`).join('');

  inspNote.textContent = el ? el.note : 'Adjust proton and neutron counts to synthesize any of the 118 elements.';
  renderQuantumInspector3D(el ? el.cpk : 0x6ef3c4, el ? Math.min(4, el.shells.length) : 2);

  if (el) {
    const ptBtn = document.createElement('a');
    ptBtn.className = 'icon-btn primary';
    ptBtn.href = bridge.urlFor('periodicTable', { z: state.z, n: state.n, e: state.e, forged: 1 });
    ptBtn.textContent = `Send ${el.symbol}-${A} to Periodic Table →`;
    ptBtn.addEventListener('click', () => {
      bridge.recordForgedElement({ z: state.z, n: state.n, e: state.e, symbol: el.symbol, name: el.name, status: stab.status });
    });
    inspActions.appendChild(ptBtn);

    const mbBtn = document.createElement('a');
    mbBtn.className = 'icon-btn';
    mbBtn.href = bridge.urlFor('moleculeBuilder', { addElement: el.symbol });
    mbBtn.textContent = `Build Molecules with ${el.symbol} →`;
    mbBtn.addEventListener('click', () => {
      bridge.recordForgedElement({ z: state.z, n: state.n, e: state.e, symbol: el.symbol, name: el.name, status: stab.status });
    });
    inspActions.appendChild(mbBtn);

    const qmBtn = document.createElement('a');
    qmBtn.className = 'icon-btn';
    qmBtn.href = bridge.urlFor('quantumMechanics', { z: state.z });
    qmBtn.textContent = `Inspect ${el.symbol} Quantum Orbitals →`;
    inspActions.appendChild(qmBtn);

    if (el.in500AminoAcids) {
      const aaBtn = document.createElement('a');
      aaBtn.className = 'icon-btn';
      aaBtn.href = bridge.urlFor('aminoAcids', { element: el.symbol });
      aaBtn.textContent = `Explore ${el.symbol} in Amino Acids →`;
      inspActions.appendChild(aaBtn);
    }
  }
}

function stepRadioactiveDecay() {
  const step = simulateDecayStep(state.z, state.n);
  if (step.stable) {
    state.lastDecayEqTex = step.eqTex;
    triggerQuantumBurst([0x6ef3c4]);
    updateInspector();
    announce('Isotope is already stable.');
    return;
  }
  state.lastDecayEqTex = step.eqTex;
  state.z = step.nextZ;
  state.n = step.nextN;
  state.e = Math.min(state.e, state.z);
  updateForgeCounters();
  updateInspector();
  rebuildStage();
  triggerQuantumBurst(step.mode === 'Alpha' ? [0xff5268, 0x5ca9ff] : [0x6ef3c4, 0xffd166]);

  // Spawn 3D burst in main stage Atom Forge
  if (state.mode === 'forge') {
    const burstMesh = new THREE.Mesh(
      sharedGeos.nucleon,
      new THREE.MeshStandardMaterial({ color: step.mode === 'Alpha' ? 0xffd166 : 0x6ef3c4, emissive: 0x6ef3c4, emissiveIntensity: 0.7 })
    );
    stageGroup.add(burstMesh);
    decayBursts.push({ mesh: burstMesh, dir: new THREE.Vector3(1, 0.5, 0.4).normalize(), life: 0 });
  }
  announce(`Decayed via ${step.mode}`);
}

function setMode(newMode) {
  state.mode = newMode;
  state.lastDecayEqTex = '';
  updateModeUI();
  updateForgeCounters();
  updateHadronUI();
  updateFusionUI();
  rebuildStage({ resetView: true });
  announce(`Switched to ${modeSubtitle.textContent}`);
}

// ─── Populate Controls ───────────────────────────────────────────────────────
FUNDAMENTAL_PARTICLES.forEach((p) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mini-chip';
  btn.innerHTML = `${renderTex(p.tex)} <span>${p.name.split(' ')[0]}</span>`;
  btn.addEventListener('click', () => {
    state.selectedParticleId = p.id;
    updateInspector();
    rebuildStage();
  });
  smList.appendChild(btn);
});

Object.entries(QUARK_INGREDIENTS).forEach(([k, q]) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mini-chip';
  btn.innerHTML = `+ ${renderTex(q.tex)}`;
  btn.addEventListener('click', () => {
    if (state.hadronQuarks.length < 6) {
      state.hadronQuarks.push(k);
      updateHadronUI();
      updateInspector();
      rebuildStage();
    }
  });
  quarkButtons.appendChild(btn);
});

HADRON_RECIPES.forEach((r) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mini-chip';
  btn.innerHTML = `${renderTex(r.nameTex)} <span style="color:var(--muted);font-size:0.7rem;">(${renderTex(r.quarksTex)})</span>`;
  btn.addEventListener('click', () => {
    state.hadronQuarks = [...r.quarks];
    updateHadronUI();
    updateInspector();
    rebuildStage();
  });
  hadronPresets.appendChild(btn);
});

NUCLEAR_PRESETS.forEach((np) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mini-chip';
  const el = ELEMENT_BY_Z.get(np.z);
  btn.innerHTML = renderTex(isotopeToTex(np.z, np.z + np.n, el?.symbol || 'X'));
  btn.addEventListener('click', () => {
    state.z = np.z; state.n = np.n; state.e = np.e; state.lastDecayEqTex = '';
    updateForgeCounters();
    updateInspector();
    rebuildStage();
  });
  nuclidePresets.appendChild(btn);
});

FUSION_CHAINS.forEach((fc) => {
  const opt = document.createElement('option');
  opt.value = fc.id;
  opt.textContent = fc.name;
  fusionChainSelect.appendChild(opt);
});
fusionChainSelect.value = state.fusionChainId;
fusionChainSelect.addEventListener('change', () => {
  state.fusionChainId = fusionChainSelect.value;
  state.fusionStepIdx = 0;
  const st = FUSION_CHAINS.find((c) => c.id === state.fusionChainId).steps[0];
  state.z = st.z; state.n = st.n; state.e = st.e; state.lastDecayEqTex = '';
  updateForgeCounters();
  updateFusionUI();
  updateInspector();
  rebuildStage();
});

function stepFusion(delta) {
  const chain = FUSION_CHAINS.find((c) => c.id === state.fusionChainId);
  if (!chain) return;
  state.fusionStepIdx = (state.fusionStepIdx + delta + chain.steps.length) % chain.steps.length;
  const st = chain.steps[state.fusionStepIdx];
  state.z = st.z; state.n = st.n; state.e = st.e; state.lastDecayEqTex = '';
  updateForgeCounters();
  updateFusionUI();
  updateInspector();
  rebuildStage();
}
document.getElementById('fusionPrevBtn').addEventListener('click', () => stepFusion(-1));
document.getElementById('fusionNextBtn').addEventListener('click', () => stepFusion(1));

Object.entries(DECAY_CATS).forEach(([k, meta]) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mini-chip';
  btn.setAttribute('aria-pressed', 'false');
  btn.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:${meta.color};display:inline-block;"></span>${meta.label}`;
  btn.addEventListener('click', () => {
    state.chartFilter = state.chartFilter === k ? null : k;
    chartLegend.querySelectorAll('.mini-chip').forEach((c) => c.setAttribute('aria-pressed', 'false'));
    if (state.chartFilter) btn.setAttribute('aria-pressed', 'true');
    rebuildStage();
  });
  chartLegend.appendChild(btn);
});

// ─── Event Listeners ─────────────────────────────────────────────────────────
document.querySelectorAll('.scope-btn[data-mode]').forEach((b) => {
  b.addEventListener('click', () => setMode(b.dataset.mode));
});
smLayoutSelect.addEventListener('change', () => { state.smLayout = smLayoutSelect.value; rebuildStage({ resetView: true }); });
document.getElementById('popQuarkBtn').addEventListener('click', () => { state.hadronQuarks.pop(); updateHadronUI(); updateInspector(); rebuildStage(); });
document.getElementById('clearQuarksBtn').addEventListener('click', () => { state.hadronQuarks = []; updateHadronUI(); updateInspector(); rebuildStage(); });
document.getElementById('pushHadronToAtomBtn').addEventListener('click', () => {
  const res = evaluateQuarkCombo(state.hadronQuarks);
  if (res.matched?.id === 'proton') state.z = Math.min(118, state.z + 1);
  else if (res.matched?.id === 'neutron') state.n = Math.min(180, state.n + 1);
  setMode('forge');
});

function adjustForge(key, delta, min, max) {
  state[key] = Math.max(min, Math.min(max, state[key] + delta));
  state.lastDecayEqTex = '';
  updateForgeCounters();
  updateInspector();
  rebuildStage();
}
document.getElementById('pMinus').addEventListener('click', () => adjustForge('z', -1, 1, 118));
document.getElementById('pPlus').addEventListener('click', () => adjustForge('z', 1, 1, 118));
document.getElementById('nMinus').addEventListener('click', () => adjustForge('n', -1, 0, 180));
document.getElementById('nPlus').addEventListener('click', () => adjustForge('n', 1, 0, 180));
document.getElementById('eMinus').addEventListener('click', () => adjustForge('e', -1, 0, 118));
document.getElementById('ePlus').addEventListener('click', () => adjustForge('e', 1, 0, 118));
document.getElementById('fuseAlphaBtn').addEventListener('click', () => {
  state.z = Math.min(118, state.z + 2); state.n = Math.min(180, state.n + 2); state.e = Math.min(118, state.e + 2);
  state.lastDecayEqTex = '';
  updateForgeCounters(); updateInspector(); rebuildStage();
});
document.getElementById('balanceBtn').addEventListener('click', () => {
  const el = ELEMENT_BY_Z.get(state.z);
  state.n = el ? el.commonN : state.z; state.e = state.z; state.lastDecayEqTex = '';
  updateForgeCounters(); updateInspector(); rebuildStage();
});
document.getElementById('decayNuclideBtn').addEventListener('click', stepRadioactiveDecay);
document.getElementById('chartDecayBtn').addEventListener('click', stepRadioactiveDecay);
document.getElementById('chartToForgeBtn').addEventListener('click', () => setMode('forge'));
triggerBurstBtn.addEventListener('click', () => {
  if (state.mode === 'forge' || state.mode === 'chart') stepRadioactiveDecay();
  else triggerQuantumBurst();
});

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
resetCamBtn.addEventListener('click', () => rebuildStage({ resetView: true }));

// Raycasting
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = null;

stageCanvas.addEventListener('pointermove', (e) => {
  const rect = stageCanvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  if (state.mode === 'standard') {
    const hits = raycaster.intersectObjects(smPickMeshes, false);
    if (hits.length > 0) {
      const p = hits[0].object.userData.particle;
      stageCanvas.style.cursor = 'pointer';
      hoverTip.hidden = false;
      hoverTip.style.left = `${Math.min(window.innerWidth - 260, e.clientX + 14)}px`;
      hoverTip.style.top = `${Math.min(window.innerHeight - 90, e.clientY + 14)}px`;
      hoverTip.innerHTML = `<strong>${p.name} (${renderTex(p.tex)})</strong><span>${PARTICLE_FAMILIES[p.family].label} · ${renderTex(p.chargeTex)}</span>`;
      return;
    }
  } else if (state.mode === 'chart' && chartMesh) {
    const hits = raycaster.intersectObject(chartMesh, false);
    if (hits.length > 0) {
      const nu = NUCLIDES[hits[0].instanceId];
      if (nu) {
        stageCanvas.style.cursor = 'pointer';
        hoverTip.hidden = false;
        hoverTip.style.left = `${Math.min(window.innerWidth - 260, e.clientX + 14)}px`;
        hoverTip.style.top = `${Math.min(window.innerHeight - 90, e.clientY + 14)}px`;
        hoverTip.innerHTML = `<strong>${renderTex(isotopeToTex(nu.z, nu.a, nu.el?.symbol || 'X'))} (${nu.el?.name || ''})</strong><span>${nu.stab.status} · B/A = ${nu.stab.bindingPerNucleon} MeV</span>`;
        return;
      }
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

  if (state.mode === 'standard') {
    const hits = raycaster.intersectObjects(smPickMeshes, false);
    if (hits.length > 0) {
      state.selectedParticleId = hits[0].object.userData.particle.id;
      document.body.classList.remove('inspector-closed');
      updateInspector();
      rebuildStage();
    }
  } else if (state.mode === 'chart' && chartMesh) {
    const hits = raycaster.intersectObject(chartMesh, false);
    if (hits.length > 0) {
      const nu = NUCLIDES[hits[0].instanceId];
      if (nu) {
        state.z = nu.z; state.n = nu.n; state.e = nu.z; state.lastDecayEqTex = '';
        document.body.classList.remove('inspector-closed');
        updateForgeCounters();
        updateInspector();
        rebuildStage();
      }
    }
  }
});

window.addEventListener('keydown', (e) => {
  if (e.target.matches('input, select, textarea')) return;
  if (e.key === '1') setMode('standard');
  else if (e.key === '2') setMode('hadron');
  else if (e.key === '3') setMode('forge');
  else if (e.key === '4') setMode('chart');
  else if (e.key === 'r' || e.key === 'R') rebuildStage({ resetView: true });
  else if (e.key === ' ') { e.preventDefault(); orbitToggle.click(); }
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// ─── Animation Loop ──────────────────────────────────────────────────────────
const projVec = new THREE.Vector3();
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;

  if (cameraFly) {
    const a = prefersReducedMotion ? 1 : Math.min(1, dt * 6);
    camera.position.lerp(cameraFly.pos, a);
    controls.target.lerp(cameraFly.target, a);
    if (camera.position.distanceTo(cameraFly.pos) < 0.08) cameraFly = null;
  }
  controls.update();

  if (state.mode === 'standard' && !prefersReducedMotion) {
    for (const g of smMeshes) {
      if (typeof g.userData?.animate === 'function') {
        g.userData.animate(t + (g.userData.spinOffset || 0));
      }
    }
  } else if (state.mode === 'hadron') {
    const spd = prefersReducedMotion ? 0 : 1.1;
    hadronActors.forEach((act) => {
      const a = act.baseAngle + t * spd;
      act.mesh.position.set(Math.cos(a) * act.radius, Math.sin(t * 2 + act.phase) * 0.65, Math.sin(a) * act.radius);
    });
    for (const gl of hadronGluonLines) {
      updateGluonSpring(gl.line, gl.a.mesh.position, gl.b.mesh.position, prefersReducedMotion ? 0 : t);
    }
  } else if (state.mode === 'forge') {
    if (forgeNucleusGroup && !prefersReducedMotion) {
      forgeNucleusGroup.rotation.y = t * 0.35;
      if (!forgeStability.stable) forgeNucleusGroup.position.set(Math.sin(t * 24) * 0.05, Math.cos(t * 28) * 0.05, 0);
      else forgeNucleusGroup.position.set(0, 0, 0);
    }
    if (!prefersReducedMotion) {
      for (const ea of forgeElectronActors) ea.pivot.rotation.y = t * ea.speed;
    }
    for (let i = decayBursts.length - 1; i >= 0; i--) {
      const db = decayBursts[i];
      db.life += dt;
      db.mesh.position.addScaledVector(db.dir, dt * 8);
      if (db.life > 1.8) { stageGroup.remove(db.mesh); db.mesh.material.dispose(); decayBursts.splice(i, 1); }
    }
  }

  if (!prefersReducedMotion && inspectorGlyph && typeof inspectorGlyph.userData?.animate === 'function') {
    inspectorGlyph.userData.animate(t);
  }

  // Quantum inspector burst animation
  for (let i = burstParticles.length - 1; i >= 0; i--) {
    const bp = burstParticles[i];
    bp.life += dt;
    bp.mesh.position.addScaledVector(bp.dir, dt * 3.5);
    bp.mesh.scale.setScalar(Math.max(0.01, 1 - bp.life * 0.5));
    if (bp.life > 1.8) { pGroup.remove(bp.mesh); bp.mesh.geometry.dispose(); bp.mesh.material.dispose(); burstParticles.splice(i, 1); }
  }

  // Project labels
  const w = window.innerWidth;
  const h = window.innerHeight;
  const leftBound = document.body.classList.contains('drawer-closed') ? 16 : Math.min(370, w - 24);
  const rightBound = document.body.classList.contains('inspector-closed') ? w - 16 : w - Math.min(390, w - 24);
  for (const ln of labelNodes) {
    projVec.copy(ln.posFn()).project(camera);
    if (projVec.z > 1 || projVec.z < -1) { ln.el.style.display = 'none'; continue; }
    const sx = (projVec.x * 0.5 + 0.5) * w;
    const sy = (-projVec.y * 0.5 + 0.5) * h;
    const occluded = w >= 1040 && (sx < leftBound || sx > rightBound || sy < 72);
    ln.el.style.display = '';
    ln.el.style.opacity = occluded ? '0.15' : '';
    ln.el.style.transform = `translate(-50%, -50%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
  }

  renderer.render(scene, camera);
  pControls.update();
  pRenderer.render(pScene, pCam);
}

// ─── Boot ────────────────────────────────────────────────────────────────────
renderer.setSize(window.innerWidth, window.innerHeight, false);
resizeInspectorCanvas();
setMode(state.mode);
animate();
