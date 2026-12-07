import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ELEMENTS, ELEMENT_BY_Z, ELEMENT_BY_SYMBOL } from '../../../shared/elementsData.js';
import { createBridge, mountAtlasNav } from '../../../shared/matterBridge.js';
import { renderTex } from '../../../shared/latex.js';
import {
  SUBSHELL_LETTERS,
  HYBRID_PRESETS,
  MO_PRESETS,
  orbitalInfo,
  getSlaterZeff,
  sampleOrbitalCloud,
  computeRadialDistribution,
  sampleHybridCloud,
  sampleMolecularOrbital,
  computeTransition,
  getElementSpectrumData,
} from './quantumEngine.js';

const bridge = createBridge('../../');
mountAtlasNav(document.getElementById('atlasNav'), 'quantumMechanics', bridge);

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function renderInlineMath(text) {
  if (!text) return '';
  return String(text).replace(/\$([^$]+)\$/g, (_, tex) => renderTex(tex));
}

function hydrateStaticMath() {
  document.querySelectorAll('.drawer label, .drawer .section-title, .drawer p, .phase-legend span, .slider-head span, .toggle-chip span:first-child, #emitPhotonBtn').forEach((el) => {
    if (el.textContent.includes('$')) {
      el.innerHTML = renderInlineMath(el.textContent);
    }
  });
}

// ─── State & URL Params ──────────────────────────────────────────────────────
const state = {
  mode: 'orbital', // 'orbital' | 'hybrid' | 'mo' | 'spectra'
  z: 6,
  n: 2,
  l: 1,
  m: 0,
  cutaway: false,
  showNodes: true,
  hybridKey: 'sp3',
  showHybridAxes: true,
  moId: 'benzene_pi',
  bondDist: 1.6,
  nUpper: 3,
  nLower: 2,
  autoOrbit: !prefersReducedMotion,
};

const params = new URLSearchParams(window.location.search);
if (params.has('z')) {
  const zVal = parseInt(params.get('z'), 10);
  if (ELEMENT_BY_Z.has(zVal)) {
    state.z = zVal;
    const sl = getSlaterZeff(ELEMENT_BY_Z.get(zVal));
    state.n = sl.n;
    state.l = sl.l;
    state.m = sl.m;
  }
} else {
  const sl = getSlaterZeff(ELEMENT_BY_Z.get(6));
  state.n = sl.n; state.l = sl.l; state.m = sl.m;
}
if (params.has('mode') && ['orbital', 'hybrid', 'mo', 'spectra'].includes(params.get('mode'))) {
  state.mode = params.get('mode');
}
if (params.has('type') && HYBRID_PRESETS[params.get('type')]) {
  state.hybridKey = params.get('type');
  state.mode = 'hybrid';
}
if (params.has('preset')) {
  const pr = params.get('preset').trim();
  const matchedMo = Object.values(MO_PRESETS).find((m) => m.moleculePreset === pr);
  if (matchedMo) {
    state.moId = matchedMo.id;
    state.mode = 'mo';
  } else {
    const matchedHyb = Object.values(HYBRID_PRESETS).find((h) => h.moleculePreset === pr);
    if (matchedHyb) {
      state.hybridKey = matchedHyb.key;
      state.mode = 'hybrid';
    }
  }
}

// ─── DOM References ──────────────────────────────────────────────────────────
const stageCanvas = document.getElementById('stage');
const labelLayer = document.getElementById('labelLayer');
const modeSubtitle = document.getElementById('modeSubtitle');
const scopeBtns = [...document.querySelectorAll('.scope-btn')];
const elemSelect = document.getElementById('elemSelect');

const orbitalControls = document.getElementById('orbitalControls');
const nSlider = document.getElementById('nSlider');
const nVal = document.getElementById('nVal');
const lSelect = document.getElementById('lSelect');
const mButtons = document.getElementById('mButtons');
const cutawayBtn = document.getElementById('cutawayBtn');
const cutawayTag = document.getElementById('cutawayTag');
const nodesBtn = document.getElementById('nodesBtn');
const nodesTag = document.getElementById('nodesTag');

const hybridControls = document.getElementById('hybridControls');
const hybridButtons = document.getElementById('hybridButtons');
const hybridAxesBtn = document.getElementById('hybridAxesBtn');
const hybridAxesTag = document.getElementById('hybridAxesTag');

const moControls = document.getElementById('moControls');
const moButtons = document.getElementById('moButtons');
const bondDistSlider = document.getElementById('bondDistSlider');
const bondDistVal = document.getElementById('bondDistVal');

const spectraControls = document.getElementById('spectraControls');
const nHiSlider = document.getElementById('nHiSlider');
const nHiVal = document.getElementById('nHiVal');
const nLoSlider = document.getElementById('nLoSlider');
const nLoVal = document.getElementById('nLoVal');
const emitPhotonBtn = document.getElementById('emitPhotonBtn');

const drawerToggle = document.getElementById('drawerToggle');
const orbitToggle = document.getElementById('orbitToggle');
const resetCamBtn = document.getElementById('resetCamBtn');
const closeInspBtn = document.getElementById('closeInspBtn');

const inspBadges = document.getElementById('inspBadges');
const inspTitle = document.getElementById('inspTitle');
const inspSub = document.getElementById('inspSub');
const plotCanvas = document.getElementById('plotCanvas');
const plotTag = document.getElementById('plotTag');
const inspEqBox = document.getElementById('inspEqBox');
const inspProps = document.getElementById('inspProps');
const inspNote = document.getElementById('inspNote');
const inspActions = document.getElementById('inspActions');
const liveAnnouncer = document.getElementById('liveAnnouncer');

function announce(msg) { liveAnnouncer.textContent = msg; }

// ─── Three.js Stage Setup ────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas: stageCanvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(0, 4.5, 13.5);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.autoRotate = state.autoOrbit;
controls.autoRotateSpeed = 0.55;
orbitToggle.setAttribute('aria-pressed', String(state.autoOrbit));

scene.add(new THREE.AmbientLight(0xdce7ff, 0.75));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
keyLight.position.set(10, 14, 12);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x8ab4ff, 0.65);
rimLight.position.set(-10, -8, -10);
scene.add(rimLight);

const stageGroup = new THREE.Group();
scene.add(stageGroup);

function createCloudSpriteTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}
const cloudSpriteTex = createCloudSpriteTexture();

let labelNodes = [];
let cameraFly = null;
let emittedPhotons = [];

function disposeGroup(grp) {
  while (grp.children.length > 0) {
    const c = grp.children[0];
    grp.remove(c);
    if (c.children?.length) disposeGroup(c);
    if (c.geometry) c.geometry.dispose();
    if (c.material) {
      if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
      else c.material.dispose();
    }
  }
}

function makeCloudPoints(sampleResult, pointSize = 0.25, opacity = 0.62) {
  const { positions, signs, count } = sampleResult;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const colors = new Float32Array(count * 3);
  const posCol = new THREE.Color('#6ef3c4');
  const negCol = new THREE.Color('#ff6b8b');
  for (let i = 0; i < count; i++) {
    const col = signs[i] > 0 ? posCol : negCol;
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    size: pointSize,
    map: cloudSpriteTex,
    vertexColors: true,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  return new THREE.Points(geo, mat);
}

function addAxisCrosshair(radius = 5.4) {
  const dirs = [
    [[radius, 0, 0], [-radius, 0, 0], 0x4b5c84],
    [[0, radius, 0], [0, -radius, 0], 0x4b5c84],
    [[0, 0, radius], [0, 0, -radius], 0x4b5c84],
  ];
  dirs.forEach(([a, b, col]) => {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
    stageGroup.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.35 })));
  });
}

function addNucleusCore(el, pos = [0, 0, 0], radius = 0.22) {
  const hex = el?.cpk ?? 0xffd166;
  const nuc = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 16),
    new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.55, roughness: 0.2 })
  );
  nuc.position.set(...pos);
  stageGroup.add(nuc);
  return nuc;
}

function buildOrbitalScene() {
  const el = ELEMENT_BY_Z.get(state.z) || ELEMENTS[5];
  const sl = getSlaterZeff(el);
  const sample = sampleOrbitalCloud({
    n: state.n,
    l: state.l,
    m: state.m,
    zEff: sl.zEff,
    count: 13500,
    cutaway: state.cutaway,
  });

  stageGroup.add(makeCloudPoints(sample, 0.26, 0.65));
  addNucleusCore(el, [0, 0, 0], 0.20);
  addAxisCrosshair(5.5);

  if (state.showNodes) {
    // Angular nodal planes
    if (state.l === 1) {
      const plane = new THREE.Mesh(
        new THREE.RingGeometry(0.35, 4.4, 40),
        new THREE.MeshBasicMaterial({ color: 0x8ab4ff, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
      );
      if (state.m === 0) plane.rotation.x = Math.PI / 2;
      else if (state.m === 1) plane.rotation.y = Math.PI / 2;
      stageGroup.add(plane);
    } else if (state.l >= 2) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(4.2, 0.015, 8, 48),
        new THREE.MeshBasicMaterial({ color: 0x8ab4ff, transparent: true, opacity: 0.22 })
      );
      ring.rotation.x = Math.PI / 2;
      stageGroup.add(ring);
    }

    // Radial node wireframe shells (approximate zero crossings of R_{n,l})
    const rad = computeRadialDistribution(state.n, state.l, sl.zEff, 120);
    let prevSign = null;
    for (let i = 2; i < rad.rValues.length - 4; i++) {
      if (rad.pValues[i] < rad.maxP * 0.018 && rad.pValues[i] <= rad.pValues[i - 1] && rad.pValues[i] <= rad.pValues[i + 1]) {
        const nodeR = rad.rValues[i] * sample.rScale;
        if (nodeR > 0.3 && nodeR < 5.0 && (!prevSign || Math.abs(nodeR - prevSign) > 0.5)) {
          prevSign = nodeR;
          const shell = new THREE.Mesh(
            new THREE.SphereGeometry(nodeR, 20, 14),
            new THREE.MeshBasicMaterial({ color: 0x8ab4ff, wireframe: true, transparent: true, opacity: 0.14 })
          );
          stageGroup.add(shell);
        }
      }
    }
  }
}

function buildHybridScene() {
  const el = ELEMENT_BY_Z.get(state.z) || ELEMENTS[5];
  const preset = HYBRID_PRESETS[state.hybridKey] || HYBRID_PRESETS.sp3;
  const sample = sampleHybridCloud(state.hybridKey, 12500);
  stageGroup.add(makeCloudPoints(sample, 0.25, 0.62));
  addNucleusCore(el, [0, 0, 0], 0.26);

  if (state.showHybridAxes) {
    const up = new THREE.Vector3(0, 1, 0);
    preset.axes.forEach((ax, i) => {
      const v = new THREE.Vector3(...ax).normalize();
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 4.4, 10),
        new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.72 })
      );
      cyl.position.copy(v).multiplyScalar(2.2);
      cyl.quaternion.setFromUnitVectors(up, v);
      stageGroup.add(cyl);

      const lbl = document.createElement('div');
      lbl.className = 'mol-label';
      lbl.innerHTML = renderTex(`\\psi_{${i + 1}}`);
      labelLayer.appendChild(lbl);
      const tip = v.clone().multiplyScalar(4.65);
      labelNodes.push({ el: lbl, posFn: () => tip });
    });
  }
}

function buildMOScene() {
  const mo = MO_PRESETS[state.moId] || MO_PRESETS.benzene_pi;
  const res = sampleMolecularOrbital(mo.id, state.bondDist, 13000);
  stageGroup.add(makeCloudPoints(res, 0.25, 0.64));

  res.nuclei.forEach((nu) => {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 20, 14),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(nu.color), emissive: new THREE.Color(nu.color), emissiveIntensity: 0.35 })
    );
    sphere.position.set(nu.x, nu.y, nu.z);
    stageGroup.add(sphere);

    const lbl = document.createElement('div');
    lbl.className = 'mol-label';
    lbl.textContent = nu.label;
    labelLayer.appendChild(lbl);
    labelNodes.push({ el: lbl, posFn: () => sphere.position.clone().add(new THREE.Vector3(0, 0.55, 0)) });
  });

  if (mo.id === 'benzene_pi') {
    for (let i = 0; i < res.nuclei.length; i++) {
      const a = res.nuclei[i];
      const b = res.nuclei[(i + 1) % res.nuclei.length];
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(b.x, b.y, b.z)]);
      stageGroup.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xdbe5ff, transparent: true, opacity: 0.8 })));
    }
  } else {
    const [a, b] = res.nuclei;
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(b.x, b.y, b.z)]);
    stageGroup.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.65 })));
  }

  // Highlight central antibonding nodal plane when present
  if (mo.id === 'h2_sigma_star' || mo.id === 'o2_pi_star') {
    const nodalPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 5.6),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })
    );
    nodalPlane.rotation.y = Math.PI / 2;
    stageGroup.add(nodalPlane);
  }
}

function buildSpectraScene() {
  const el = ELEMENT_BY_Z.get(state.z) || ELEMENTS[0];
  addNucleusCore(el, [0, 0, 0], 0.25);

  const shellCount = Math.max(state.nUpper, 3);
  const tr = computeTransition(state.z, state.nUpper, state.nLower);
  for (let k = 1; k <= shellCount; k++) {
    const r = 0.9 + k * 0.85;
    const isHi = k === state.nUpper;
    const isLo = k === state.nLower;
    const col = isHi ? 0xff6b8b : isLo ? 0x6ef3c4 : 0x566996;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, isHi || isLo ? 0.032 : 0.015, 10, 64),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: isHi || isLo ? 0.85 : 0.28 })
    );
    ring.rotation.x = Math.PI / 2;
    stageGroup.add(ring);

    const lbl = document.createElement('div');
    lbl.className = 'mol-label';
    lbl.innerHTML = renderTex(`n=${k}${isHi ? '\\;(\\text{start})' : isLo ? '\\;(\\text{end})' : ''}`);
    labelLayer.appendChild(lbl);
    labelNodes.push({ el: lbl, posFn: () => new THREE.Vector3(r, 0.2, 0) });
  }

  // Faint lower & upper clouds overlay
  const loCloud = sampleOrbitalCloud({ n: Math.min(5, state.nLower), l: 0, m: 0, zEff: 1.5, count: 4000 });
  stageGroup.add(makeCloudPoints(loCloud, 0.22, 0.35));

  // Spawn an immediate visual photon wave packet representing the active wavelength
  spawnEmittedPhoton(tr.hexColor, tr.wavelengthNm);
}

function spawnEmittedPhoton(colorHex, wavelengthNm) {
  const photonGroup = new THREE.Group();
  const dir = new THREE.Vector3(1, 0.28, 0.32).normalize();
  const segs = 44;
  const len = 2.6;
  const ePts = [];
  const bPts = [];
  const freq = wavelengthNm < 480 ? 4.5 : wavelengthNm < 600 ? 3.5 : 2.6;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = (u - 0.5) * len;
    const env = Math.sin(u * Math.PI);
    const val = Math.sin(u * Math.PI * 2 * freq) * 0.48 * env;
    ePts.push(new THREE.Vector3(x, val, 0));
    bPts.push(new THREE.Vector3(x, 0, val));
  }
  const eLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(ePts),
    new THREE.LineBasicMaterial({ color: colorHex })
  );
  const bLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(bPts),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 })
  );
  const axis = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.28, 10),
    new THREE.MeshBasicMaterial({ color: colorHex })
  );
  axis.rotation.z = -Math.PI / 2;
  axis.position.x = len * 0.5 + 0.1;

  photonGroup.add(eLine, bLine, axis);
  photonGroup.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
  photonGroup.position.copy(dir).multiplyScalar(1.4);
  stageGroup.add(photonGroup);
  emittedPhotons.push({ group: photonGroup, dir, age: 0 });
}

function rebuildStage({ resetView = false } = {}) {
  disposeGroup(stageGroup);
  labelLayer.innerHTML = '';
  labelNodes = [];
  emittedPhotons = [];

  if (state.mode === 'orbital') {
    const el = ELEMENT_BY_Z.get(state.z);
    const sl = getSlaterZeff(el);
    const info = orbitalInfo(state.n, state.l, state.m, sl.zEff);
    modeSubtitle.innerHTML = `${el ? el.name : ''} · ${renderTex(info.orbitalTex)}`;
    buildOrbitalScene();
    if (resetView) cameraFly = { pos: new THREE.Vector3(0, 4.2, 13.5), target: new THREE.Vector3(0, 0, 0) };
  } else if (state.mode === 'hybrid') {
    const preset = HYBRID_PRESETS[state.hybridKey];
    modeSubtitle.innerHTML = `Orbital Hybridization · ${renderTex(preset.tex)}`;
    buildHybridScene();
    if (resetView) cameraFly = { pos: new THREE.Vector3(0, 4.2, 13.0), target: new THREE.Vector3(0, 0, 0) };
  } else if (state.mode === 'mo') {
    const mo = MO_PRESETS[state.moId];
    modeSubtitle.innerHTML = `LCAO Molecular Orbital · ${renderTex(mo.tex)}`;
    buildMOScene();
    if (resetView) cameraFly = { pos: new THREE.Vector3(0, 5.2, 13.5), target: new THREE.Vector3(0, 0, 0) };
  } else {
    const el = ELEMENT_BY_Z.get(state.z);
    const tr = computeTransition(state.z, state.nUpper, state.nLower);
    modeSubtitle.innerHTML = `${el ? el.name : 'Hydrogen'} Emission · ${renderTex(`${tr.wavelengthNm.toFixed(1)}\\;\\mathrm{nm}`)}`;
    buildSpectraScene();
    if (resetView) cameraFly = { pos: new THREE.Vector3(0, 7.5, 13.0), target: new THREE.Vector3(0, 0, 0) };
  }
}

// ─── 2D Quantum Inspector Plot ───────────────────────────────────────────────
function drawInspectorPlot() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = plotCanvas.clientWidth || 320;
  const h = plotCanvas.clientHeight || 184;
  plotCanvas.width = Math.round(w * dpr);
  plotCanvas.height = Math.round(h * dpr);
  const ctx = plotCanvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  if (state.mode === 'orbital') {
    const el = ELEMENT_BY_Z.get(state.z);
    const sl = getSlaterZeff(el);
    const rad = computeRadialDistribution(state.n, state.l, sl.zEff, 120);
    const padL = 28, padR = 14, padT = 22, padB = 26;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    ctx.strokeStyle = 'rgba(138,180,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + ph); ctx.lineTo(padL + pw, padT + ph);
    ctx.stroke();

    ctx.beginPath();
    rad.pValues.forEach((p, i) => {
      const x = padL + (i / (rad.pValues.length - 1)) * pw;
      const y = padT + ph - (p / rad.maxP) * ph * 0.9;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#6ef3c4';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.lineTo(padL + pw, padT + ph);
    ctx.lineTo(padL, padT + ph);
    ctx.closePath();
    ctx.fillStyle = 'rgba(110,243,196,0.16)';
    ctx.fill();

    ctx.fillStyle = '#b0b9d6';
    ctx.font = '11px Inter, sans-serif';
    ctx.fillText('0 a₀', padL, h - 8);
    ctx.fillText(`${rad.rMax.toFixed(1)} a₀`, w - 48, h - 8);
    return;
  }

  if (state.mode === 'hybrid') {
    const preset = HYBRID_PRESETS[state.hybridKey];
    const bars = state.hybridKey === 'sp' ? [['s', 50], ['p', 50], ['d', 0]]
      : state.hybridKey === 'sp2' ? [['s', 33], ['p', 67], ['d', 0]]
      : state.hybridKey === 'sp3' ? [['s', 25], ['p', 75], ['d', 0]]
      : state.hybridKey === 'sp3d' ? [['s', 20], ['p', 60], ['d', 20]]
      : [['s', 17], ['p', 50], ['d', 33]];

    const cols = ['#6ef3c4', '#8ab4ff', '#f39bd2'];
    bars.forEach(([lbl, pct], idx) => {
      const y = 36 + idx * 42;
      ctx.fillStyle = '#d6e1ff';
      ctx.font = '600 12px Inter, sans-serif';
      ctx.fillText(`${lbl}-character (${pct}%)`, 18, y - 6);
      ctx.fillStyle = 'rgba(138,180,255,0.14)';
      ctx.fillRect(18, y, w - 36, 14);
      ctx.fillStyle = cols[idx];
      ctx.fillRect(18, y, ((w - 36) * pct) / 100, 14);
    });
    ctx.fillStyle = '#ffd166';
    ctx.font = '11px Inter, sans-serif';
    ctx.fillText(`${preset.geometryName} · Bond angle: ${preset.angleDeg}°`, 18, h - 14);
    return;
  }

  if (state.mode === 'mo') {
    const mo = MO_PRESETS[state.moId];
    const midY = h * 0.52;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(20, midY); ctx.lineTo(w - 20, midY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#9aa7c9';
    ctx.font = '10px Inter, sans-serif';
    ctx.fillText('Non-bonding E=0', 22, midY - 5);

    mo.levels.forEach((lv) => {
      const y = midY - lv.energy * 64;
      const barW = 72;
      const x0 = w * 0.5 - barW * 0.5;
      ctx.strokeStyle = lv.role.includes('LUMO') ? '#ff6b8b' : '#6ef3c4';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + barW, y); ctx.stroke();

      ctx.fillStyle = '#f2f5ff';
      ctx.font = '11px Inter, sans-serif';
      ctx.fillText(lv.role, x0 + barW + 10, y + 4);

      // Electron spin arrows
      const slots = lv.electrons > 2 ? 2 : 1;
      for (let s = 0; s < lv.electrons; s++) {
        const pair = Math.floor(s / 2);
        const ax = x0 + 18 + pair * 28 + (s % 2 === 0 ? -4 : 5);
        ctx.fillStyle = '#ffd166';
        ctx.font = '700 13px Inter, sans-serif';
        ctx.fillText(s % 2 === 0 ? '↑' : '↓', ax, y + 4);
      }
    });
    return;
  }

  // Photon Spectra Bar
  const spec = getElementSpectrumData(state.z);
  const tr = computeTransition(state.z, state.nUpper, state.nLower);
  const minNm = 360, maxNm = 760;
  const padL = 16, padR = 16;
  const barW = w - padL - padR;

  ctx.fillStyle = '#04060d';
  ctx.fillRect(padL, 38, barW, 84);
  ctx.strokeStyle = 'rgba(138,180,255,0.35)';
  ctx.strokeRect(padL, 38, barW, 84);

  spec.lines.forEach((ln) => {
    const u = Math.max(0, Math.min(1, (ln.nm - minNm) / (maxNm - minNm)));
    const x = padL + u * barW;
    ctx.strokeStyle = ln.hex;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, 120); ctx.stroke();
  });

  if (tr.wavelengthNm >= minNm && tr.wavelengthNm <= maxNm) {
    const u = (tr.wavelengthNm - minNm) / (maxNm - minNm);
    const x = padL + u * barW;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, 26); ctx.lineTo(x, 132); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillText(`${tr.wavelengthNm.toFixed(1)} nm`, Math.min(w - 65, Math.max(18, x - 20)), 22);
  }

  ctx.fillStyle = '#b0b9d6';
  ctx.font = '11px Inter, sans-serif';
  [380, 480, 580, 680, 750].forEach((nm) => {
    const x = padL + ((nm - minNm) / (maxNm - minNm)) * barW;
    ctx.fillText(`${nm}`, x - 10, 142);
  });
  ctx.fillText(`${spec.el.symbol} ${spec.isMeasuredSet ? 'Optical Lines' : 'Characteristic Lines'} (nm)`, padL, 166);
}

// ─── UI & Inspector Sync ─────────────────────────────────────────────────────
function updateOrbitalSubcontrols() {
  nSlider.value = String(state.n);
  nVal.textContent = String(state.n);
  lSelect.innerHTML = '';
  for (let l = 0; l < state.n; l++) {
    const opt = document.createElement('option');
    opt.value = String(l);
    opt.textContent = `l = ${l} (${SUBSHELL_LETTERS[l]}-orbital)`;
    if (l === state.l) opt.selected = true;
    lSelect.appendChild(opt);
  }
  if (state.l >= state.n) state.l = state.n - 1;

  mButtons.innerHTML = '';
  for (let m = -state.l; m <= state.l; m++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mini-chip' + (m === state.m ? ' is-selected' : '');
    btn.setAttribute('aria-pressed', String(m === state.m));
    btn.innerHTML = renderTex(`m=${m >= 0 && state.l > 0 && m !== 0 ? `+${m}` : m}`);
    btn.addEventListener('click', () => {
      state.m = m;
      updateOrbitalSubcontrols();
      updateInspector();
      rebuildStage();
    });
    mButtons.appendChild(btn);
  }

  cutawayBtn.setAttribute('aria-pressed', String(state.cutaway));
  cutawayTag.textContent = state.cutaway ? 'On' : 'Off';
  nodesBtn.setAttribute('aria-pressed', String(state.showNodes));
  nodesTag.textContent = state.showNodes ? 'On' : 'Off';
}

function updateInspector() {
  const el = ELEMENT_BY_Z.get(state.z) || ELEMENTS[5];
  const sl = getSlaterZeff(el);
  inspActions.innerHTML = '';

  if (state.mode === 'orbital') {
    const info = orbitalInfo(state.n, state.l, state.m, sl.zEff);
    plotTag.textContent = 'Radial Density 4πr²|R|²';
    inspBadges.innerHTML = `<span class="badge">${el.symbol} (Z=${el.z})</span><span class="badge is-good">${renderTex(`Z_{\\mathrm{eff}}=${sl.zEff}`)}</span>`;
    inspTitle.innerHTML = `${el.name} ${renderTex(info.orbitalTex)}`;
    inspSub.innerHTML = `Slater Valence Subshell: ${sl.subshellLabel} · Configuration loaded`;
    inspEqBox.innerHTML = `<div>${renderTex(info.psiTex)}</div>`;
    inspProps.innerHTML = [
      ['Quantum $(n,\\ell,m)$', renderTex(`(${state.n},\\,${state.l},\\,${state.m})`)],
      ['Energy $E_n$', renderTex(`${info.energyEv.toFixed(1)}\\;\\mathrm{eV}`)],
      ['Radial Nodes', String(info.radialNodes)],
      ['Angular Nodes', String(info.angularNodes)],
    ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${renderInlineMath(l)}</div><div class="prop-val">${v}</div></div>`).join('');
    inspNote.textContent = info.desc;
  } else if (state.mode === 'hybrid') {
    const preset = HYBRID_PRESETS[state.hybridKey];
    plotTag.textContent = 'Orbital Character Breakdown';
    inspBadges.innerHTML = `<span class="badge is-good">${preset.geometryName}</span><span class="badge">${renderTex(preset.angleTex)}</span>`;
    inspTitle.innerHTML = `${preset.geometryName} (${renderTex(preset.tex)})`;
    inspSub.textContent = `Example: ${preset.moleculeName}`;
    inspEqBox.innerHTML = `<div>${renderTex(preset.eqTex)}</div>`;
    inspProps.innerHTML = [
      ['Bond Angle', renderTex(preset.angleTex)],
      ['Sigma Lobes', String(preset.axes.length)],
      ['Remaining Orbitals', renderInlineMath(preset.unhybridized)],
      ['Representative Molecule', preset.moleculeName],
    ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${l}</div><div class="prop-val">${v}</div></div>`).join('');
    inspNote.textContent = preset.note;

    const mbBtn = document.createElement('a');
    mbBtn.className = 'icon-btn primary';
    mbBtn.href = bridge.urlFor('moleculeBuilder', { preset: preset.moleculePreset });
    mbBtn.textContent = `Build ${preset.moleculeName.split(' /')[0]} in 3D →`;
    inspActions.appendChild(mbBtn);
  } else if (state.mode === 'mo') {
    const mo = MO_PRESETS[state.moId];
    plotTag.textContent = 'MO Energy Diagram (HOMO / LUMO)';
    inspBadges.innerHTML = `<span class="badge is-good">${renderTex(mo.bondOrderTex)}</span><span class="badge">${mo.moleculeName}</span>`;
    inspTitle.innerHTML = `${mo.name}`;
    inspSub.innerHTML = `Orbital Symmetry: ${renderTex(mo.tex)}`;
    inspEqBox.innerHTML = `<div>${renderTex(mo.eqTex)}</div>`;
    inspProps.innerHTML = [
      ['Bond Order', renderTex(mo.bondOrderTex)],
      ['HOMO–LUMO Gap', renderTex(`${mo.homoLumoGapEv.toFixed(1)}\\;\\mathrm{eV}`)],
      ['Distance $R$', renderTex(`${state.bondDist.toFixed(2)}\\;\\mathrm{\\AA}`)],
      ['Character', mo.id.includes('star') ? 'Antibonding (* Node)' : 'Bonding Constructive'],
    ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${renderInlineMath(l)}</div><div class="prop-val">${v}</div></div>`).join('');
    inspNote.textContent = mo.note;

    const mbBtn = document.createElement('a');
    mbBtn.className = 'icon-btn primary';
    mbBtn.href = bridge.urlFor('moleculeBuilder', { preset: mo.moleculePreset });
    mbBtn.textContent = `Open ${mo.moleculeName.split(' /')[0]} in Molecule Builder →`;
    inspActions.appendChild(mbBtn);
  } else {
    const tr = computeTransition(state.z, state.nUpper, state.nLower);
    plotTag.textContent = `${el.symbol} Optical Emission Lines`;
    inspBadges.innerHTML = `<span class="badge is-good">${tr.series}</span><span class="badge">${tr.band}</span>`;
    inspTitle.innerHTML = `${el.name} Transition (${renderTex(`${state.nUpper} \\to ${state.nLower}`)})`;
    inspSub.innerHTML = `Photon Energy: ${renderTex(`${tr.deltaEv.toFixed(2)}\\;\\mathrm{eV}`)}`;
    inspEqBox.innerHTML = `<div>${renderTex(tr.eqTex)}</div>`;
    inspProps.innerHTML = [
      ['Wavelength $\\lambda$', renderTex(`${tr.wavelengthNm.toFixed(1)}\\;\\mathrm{nm}`)],
      ['Frequency $\\nu$', renderTex(`${tr.freqTHz.toFixed(1)}\\;\\mathrm{THz}`)],
      ['Energy $\\Delta E$', renderTex(`${tr.deltaEv.toFixed(2)}\\;\\mathrm{eV}`)],
      ['Series', tr.series],
    ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${renderInlineMath(l)}</div><div class="prop-val">${v}</div></div>`).join('');
    inspNote.textContent = `When an electron drops from shell n=${state.nUpper} to n=${state.nLower}, energy conservation emits a spin-1 quantized photon with orthogonal E and B waves at λ=${tr.wavelengthNm.toFixed(1)} nm.`;

    const ppBtn = document.createElement('a');
    ppBtn.className = 'icon-btn primary';
    ppBtn.href = bridge.urlFor('particlePhysics', { mode: 'standard' });
    ppBtn.textContent = 'Inspect Photon (γ) & Leptons →';
    inspActions.appendChild(ppBtn);
  }

  const ptBtn = document.createElement('a');
  ptBtn.className = 'icon-btn';
  ptBtn.href = bridge.urlFor('periodicTable', { z: state.z });
  ptBtn.textContent = `Inspect ${el.symbol} in Periodic Table →`;
  inspActions.appendChild(ptBtn);

  const pfBtn = document.createElement('a');
  pfBtn.className = 'icon-btn';
  pfBtn.href = bridge.urlFor('particlePhysics', { mode: 'forge', buildZ: state.z });
  pfBtn.textContent = `Forge ${el.symbol} Nucleus →`;
  inspActions.appendChild(pfBtn);

  drawInspectorPlot();
}

function updateModeUI() {
  scopeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)));
  orbitalControls.hidden = state.mode !== 'orbital';
  hybridControls.hidden = state.mode !== 'hybrid';
  moControls.hidden = state.mode !== 'mo';
  spectraControls.hidden = state.mode !== 'spectra';
}

function setMode(newMode) {
  state.mode = newMode;
  updateModeUI();
  updateOrbitalSubcontrols();
  updateInspector();
  rebuildStage({ resetView: true });
  announce(`Switched to ${newMode} mode.`);
}

// ─── Populate Controls & Wire Events ─────────────────────────────────────────
ELEMENTS.forEach((el) => {
  const opt = document.createElement('option');
  opt.value = String(el.z);
  opt.textContent = `${el.z} · ${el.symbol} (${el.name})`;
  if (el.z === state.z) opt.selected = true;
  elemSelect.appendChild(opt);
});

elemSelect.addEventListener('change', () => {
  state.z = parseInt(elemSelect.value, 10);
  bridge.setLastActiveElementZ(state.z);
  const sl = getSlaterZeff(ELEMENT_BY_Z.get(state.z));
  state.n = sl.n; state.l = sl.l; state.m = sl.m;
  updateOrbitalSubcontrols();
  updateInspector();
  rebuildStage();
});

Object.values(HYBRID_PRESETS).forEach((hp) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mini-chip' + (hp.key === state.hybridKey ? ' is-selected' : '');
  btn.dataset.key = hp.key;
  btn.innerHTML = renderTex(hp.tex);
  btn.addEventListener('click', () => {
    state.hybridKey = hp.key;
    hybridButtons.querySelectorAll('.mini-chip').forEach((b) => b.classList.toggle('is-selected', b.dataset.key === state.hybridKey));
    updateInspector();
    rebuildStage();
  });
  hybridButtons.appendChild(btn);
});

Object.values(MO_PRESETS).forEach((mo) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mini-chip' + (mo.id === state.moId ? ' is-selected' : '');
  btn.dataset.key = mo.id;
  btn.innerHTML = renderTex(mo.tex);
  btn.addEventListener('click', () => {
    state.moId = mo.id;
    moButtons.querySelectorAll('.mini-chip').forEach((b) => b.classList.toggle('is-selected', b.dataset.key === state.moId));
    updateInspector();
    rebuildStage();
  });
  moButtons.appendChild(btn);
});

nSlider.addEventListener('input', () => {
  state.n = parseInt(nSlider.value, 10);
  if (state.l >= state.n) state.l = state.n - 1;
  if (Math.abs(state.m) > state.l) state.m = 0;
  updateOrbitalSubcontrols();
  updateInspector();
  rebuildStage();
});

lSelect.addEventListener('change', () => {
  state.l = parseInt(lSelect.value, 10);
  if (Math.abs(state.m) > state.l) state.m = 0;
  updateOrbitalSubcontrols();
  updateInspector();
  rebuildStage();
});

cutawayBtn.addEventListener('click', () => {
  state.cutaway = !state.cutaway;
  updateOrbitalSubcontrols();
  rebuildStage();
});

nodesBtn.addEventListener('click', () => {
  state.showNodes = !state.showNodes;
  updateOrbitalSubcontrols();
  rebuildStage();
});

hybridAxesBtn.addEventListener('click', () => {
  state.showHybridAxes = !state.showHybridAxes;
  hybridAxesBtn.setAttribute('aria-pressed', String(state.showHybridAxes));
  hybridAxesTag.textContent = state.showHybridAxes ? 'On' : 'Off';
  rebuildStage();
});

bondDistSlider.addEventListener('input', () => {
  state.bondDist = parseFloat(bondDistSlider.value);
  bondDistVal.textContent = `${state.bondDist.toFixed(2)} Å`;
  updateInspector();
  rebuildStage();
});

nHiSlider.addEventListener('input', () => {
  state.nUpper = parseInt(nHiSlider.value, 10);
  if (state.nLower >= state.nUpper) {
    state.nLower = state.nUpper - 1;
    nLoSlider.value = String(state.nLower);
  }
  nHiVal.textContent = String(state.nUpper);
  nLoVal.textContent = String(state.nLower);
  updateInspector();
  rebuildStage();
});

nLoSlider.addEventListener('input', () => {
  state.nLower = parseInt(nLoSlider.value, 10);
  if (state.nLower >= state.nUpper) {
    state.nUpper = Math.min(6, state.nLower + 1);
    nHiSlider.value = String(state.nUpper);
  }
  nHiVal.textContent = String(state.nUpper);
  nLoVal.textContent = String(state.nLower);
  updateInspector();
  rebuildStage();
});

emitPhotonBtn.addEventListener('click', () => {
  const tr = computeTransition(state.z, state.nUpper, state.nLower);
  spawnEmittedPhoton(tr.hexColor, tr.wavelengthNm);
  announce(`Emitted photon at ${tr.wavelengthNm.toFixed(1)} nanometers.`);
});

scopeBtns.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
drawerToggle.addEventListener('click', () => {
  const closed = document.body.classList.toggle('drawer-closed');
  drawerToggle.setAttribute('aria-expanded', String(!closed));
});
closeInspBtn.addEventListener('click', () => document.body.classList.add('inspector-closed'));
orbitToggle.addEventListener('click', () => {
  state.autoOrbit = !state.autoOrbit;
  controls.autoRotate = state.autoOrbit;
  orbitToggle.setAttribute('aria-pressed', String(state.autoOrbit));
});
resetCamBtn.addEventListener('click', () => rebuildStage({ resetView: true }));

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  if (e.key === '1') setMode('orbital');
  else if (e.key === '2') setMode('hybrid');
  else if (e.key === '3') setMode('mo');
  else if (e.key === '4') setMode('spectra');
  else if (e.key === 'r' || e.key === 'R') resetCamBtn.click();
  else if (e.key === ' ') { e.preventDefault(); orbitToggle.click(); }
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  drawInspectorPlot();
});

// ─── Animation Loop ──────────────────────────────────────────────────────────
const projVec = new THREE.Vector3();
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());

  if (cameraFly) {
    const a = prefersReducedMotion ? 1 : Math.min(1, dt * 6);
    camera.position.lerp(cameraFly.pos, a);
    controls.target.lerp(cameraFly.target, a);
    if (camera.position.distanceTo(cameraFly.pos) < 0.08) cameraFly = null;
  }
  controls.update();

  for (let i = emittedPhotons.length - 1; i >= 0; i--) {
    const ph = emittedPhotons[i];
    ph.age += dt;
    if (!prefersReducedMotion) ph.group.position.addScaledVector(ph.dir, dt * 3.8);
    if (ph.age > 3.2) {
      stageGroup.remove(ph.group);
      emittedPhotons.splice(i, 1);
    }
  }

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
}

// ─── Boot ────────────────────────────────────────────────────────────────────
hydrateStaticMath();
renderer.setSize(window.innerWidth, window.innerHeight, false);
setMode(state.mode);
animate();
