import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { AMINO_ACIDS, GROUPINGS } from './data.js';
import { ELEMENT_INFO } from './molecules.js';
import { ELEMENT_BY_SYMBOL } from '../../../../shared/elementsData.js';
import { createBridge, mountAtlasNav } from '../../../../shared/matterBridge.js';
import { renderTex, renderFormula, greekToTex } from '../../../../shared/latex.js';

const bridge = createBridge('../../../');
mountAtlasNav(document.getElementById('atlasNav'), 'aminoAcids', bridge);

// ─── Utilities ───────────────────────────────────────────────────────────────
function formatFormula(formula) {
  return renderFormula(formula);
}

function shapeIconSvg(shape, color) {
  switch (shape) {
    case 'octahedron':
      return `<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><polygon points="6,1 11,6 6,11 1,6" fill="${color}"/></svg>`;
    case 'box':
      return `<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><rect x="2" y="2" width="8" height="8" rx="1.5" fill="${color}"/></svg>`;
    case 'cone':
    case 'tetra':
      return `<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><polygon points="6,1.5 11,10.5 1,10.5" fill="${color}"/></svg>`;
    case 'torus':
      return `<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><circle cx="6" cy="6" r="4" fill="none" stroke="${color}" stroke-width="2.4"/></svg>`;
    case 'dodeca':
      return `<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><polygon points="6,1 10.5,3.5 10.5,8.5 6,11 1.5,8.5 1.5,3.5" fill="${color}"/></svg>`;
    default:
      return `<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><circle cx="6" cy="6" r="4.5" fill="${color}"/></svg>`;
  }
}

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ─── Application State ───────────────────────────────────────────────────────
const state = {
  scope: 'earth22', // 'canonical20' | 'earth22' | 'all500'
  groupingKey: 'chemistry',
  layout: 'clusters', // 'clusters' | 'scatter' | 'helix'
  isolatedCat: null,
  highlightEarth: false,
  stageShowH: true,
  inspShowH: true,
  inspSpin: true,
  autoOrbit: !prefersReducedMotion,
  search: '',
  elementFilter: null,
  selectedId: 'trp',
  hoveredId: null,
};

// ─── DOM References ──────────────────────────────────────────────────────────
const stageCanvas = document.getElementById('stage');
const labelLayer = document.getElementById('labelLayer');
const hoverTip = document.getElementById('hoverTip');
const scopeSummary = document.getElementById('scopeSummary');
const groupSelect = document.getElementById('groupSelect');
const activeGroupDesc = document.getElementById('activeGroupDesc');
const legendList = document.getElementById('legendList');
const searchInput = document.getElementById('searchInput');
const listCount = document.getElementById('listCount');
const clearFilterBtn = document.getElementById('clearFilterBtn');
const aaListEl = document.getElementById('aaList');
const highlightEarthCheck = document.getElementById('highlightEarthCheck');
const stageHCheck = document.getElementById('stageHCheck');
const drawerToggle = document.getElementById('drawerToggle');
const orbitToggle = document.getElementById('orbitToggle');
const resetCamBtn = document.getElementById('resetCamBtn');
const closeInspBtn = document.getElementById('closeInspBtn');
const focusInStageBtn = document.getElementById('focusInStageBtn');
const editInBuilderBtn = document.getElementById('editInBuilderBtn');
const foldInGeneticsBtn = document.getElementById('foldInGeneticsBtn');
const viewInPeriodicBtn = document.getElementById('viewInPeriodicBtn');
const inspBadges = document.getElementById('inspBadges');
const inspName = document.getElementById('inspName');
const inspSub = document.getElementById('inspSub');
const inspProps = document.getElementById('inspProps');
const inspNote = document.getElementById('inspNote');
const cpkKey = document.getElementById('cpkKey');
const molCanvas = document.getElementById('molCanvas');
const inspHBtn = document.getElementById('inspHBtn');
const inspSpinBtn = document.getElementById('inspSpinBtn');
const liveAnnouncer = document.getElementById('liveAnnouncer');

function announce(msg) {
  liveAnnouncer.textContent = '';
  requestAnimationFrame(() => {
    liveAnnouncer.textContent = msg;
  });
}

// Responsive initial drawer state
if (window.innerWidth < 1040) {
  document.body.classList.add('drawer-closed');
  drawerToggle.setAttribute('aria-expanded', 'false');
}

// ─── Main Stage Three.js Setup ───────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas: stageCanvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x06080f, 0.0055);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.2, 400);
camera.position.set(0, 18, 34);

const controls = new OrbitControls(camera, stageCanvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 5;
controls.maxDistance = 140;
controls.autoRotate = state.autoOrbit;
controls.autoRotateSpeed = 0.45;
orbitToggle.setAttribute('aria-pressed', String(state.autoOrbit));

// Lighting
scene.add(new THREE.HemisphereLight(0xd9ecff, 0x1a2138, 0.95));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
keyLight.position.set(22, 34, 24);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x6ef3c4, 0.65);
rimLight.position.set(-24, -10, -22);
scene.add(rimLight);
const accentLight = new THREE.DirectionalLight(0x8ab4ff, 0.45);
accentLight.position.set(0, -24, 18);
scene.add(accentLight);

// Subtle deep-space starfield
{
  const starCount = 750;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 85 + Math.random() * 140;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    starPos[i * 3 + 2] = r * Math.cos(phi);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0x9eb8ff, size: 0.45, transparent: true, opacity: 0.45 });
  scene.add(new THREE.Points(starGeo, starMat));
}

// Scene containers
const stageGroup = new THREE.Group();
const decorGroup = new THREE.Group();
scene.add(decorGroup);
scene.add(stageGroup);

// Shared geometries & materials for stage molecules & nodes
const unitSphereGeo = new THREE.SphereGeometry(1, 18, 14);
const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1);
const hitSphereGeo = new THREE.SphereGeometry(1, 10, 8);
const ringGeo = new THREE.RingGeometry(0.92, 1.05, 40);
ringGeo.rotateX(-Math.PI / 2);

const shapeGeometries = {
  sphere: new THREE.SphereGeometry(0.56, 20, 14),
  octahedron: new THREE.OctahedronGeometry(0.64, 0),
  box: new THREE.BoxGeometry(0.84, 0.84, 0.84),
  cone: new THREE.ConeGeometry(0.56, 1.0, 14),
  tetra: new THREE.TetrahedronGeometry(0.7, 0),
  dodeca: new THREE.DodecahedronGeometry(0.6, 0),
  torus: new THREE.TorusGeometry(0.46, 0.18, 12, 24),
};

const atomMat = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.12 });
const bondMat = new THREE.MeshStandardMaterial({ color: 0xb8c5de, roughness: 0.42, metalness: 0.15 });
const hitMat = new THREE.MeshBasicMaterial({ visible: false });
const haloMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.88 });

// Dynamic stage runtime objects
let activeItems = []; // [{ aa, catKey, catMeta, pos, target, spinOffset, visible }]
let molAtomsMesh = null;
let molBondsMesh = null;
let molAtomMeta = []; // [{ itemIdx, localPos, radius }]
let molBondMeta = []; // [{ itemIdx, midPos, quat, len, thickness }]
let molHalosMesh = null;
let hitMeshes = [];
let shapeMeshes = []; // for 500 mode
let earthHalo500Mesh = null;
let earthHalo500Items = [];
let selectionRing = null;
let labelNodes = []; // [{ el, worldPosFn, item }]
let cameraFlyTarget = null;

// Selection ring on main stage
{
  const selGeo = new THREE.RingGeometry(1.15, 1.32, 48);
  selGeo.rotateX(-Math.PI / 2);
  const selMat = new THREE.MeshBasicMaterial({ color: 0x6ef3c4, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
  selectionRing = new THREE.Mesh(selGeo, selMat);
  selectionRing.visible = false;
  scene.add(selectionRing);
}

// ─── Scope & Grouping Helpers ────────────────────────────────────────────────
function getScopedAminoAcids() {
  if (state.scope === 'canonical20') return AMINO_ACIDS.filter((a) => a.isCanonical);
  if (state.scope === 'earth22') return AMINO_ACIDS.filter((a) => a.isProteinogenic);
  return AMINO_ACIDS;
}

function getCategoryMeta(groupingKey, catKey) {
  return GROUPINGS[groupingKey].categories[catKey];
}

// ─── Target Layout Positions ─────────────────────────────────────────────────
function computeTargets(items, groupingKey, layout) {
  const grouping = GROUPINGS[groupingKey];
  const catOrder = Object.keys(grouping.categories);
  const isLarge = items.length > 40;

  if (layout === 'scatter') {
    const xSpan = isLarge ? 25 : 17;
    const ySpan = isLarge ? 13 : 9;
    const zSpan = isLarge ? 19 : 13;
    return items.map((item) => {
      const aa = item.aa;
      // Hydropathy [-5, +5] -> X
      const x = (aa.hydropathy / 5.0) * xSpan;
      // MW [75..320+] (soft log compression above 280 for T3/T4) -> Y
      const mwClamped = aa.mw <= 300 ? aa.mw : 300 + Math.log2(aa.mw - 299) * 18;
      const y = ((mwClamped - 175) / 145) * ySpan;
      // pI [1.5..11.5] -> Z
      const z = ((aa.pI - 6.2) / 5.0) * zSpan;
      return new THREE.Vector3(x, y, z);
    });
  }

  if (layout === 'helix') {
    const sorted = [...items].sort((a, b) => {
      const ca = catOrder.indexOf(a.catKey);
      const cb = catOrder.indexOf(b.catKey);
      if (ca !== cb) return ca - cb;
      return a.aa.mw - b.aa.mw;
    });
    const map = new Map();
    const n = sorted.length;
    const radius = isLarge ? 16 : 11;
    const turns = isLarge ? 7.5 : 2.3;
    const height = isLarge ? 36 : 16;
    sorted.forEach((item, idx) => {
      const t = n > 1 ? idx / (n - 1) : 0.5;
      const angle = t * Math.PI * 2 * turns;
      const rMod = isLarge ? radius + ((idx % 3) - 1) * 1.4 : radius;
      map.set(item.aa.id, new THREE.Vector3(
        rMod * Math.cos(angle),
        (t - 0.5) * height,
        rMod * Math.sin(angle)
      ));
    });
    return items.map((it) => map.get(it.aa.id));
  }

  // Default: 'clusters' — 3D grouped islands
  const groups = new Map();
  for (const ck of catOrder) groups.set(ck, []);
  for (const it of items) {
    if (!groups.has(it.catKey)) groups.set(it.catKey, []);
    groups.get(it.catKey).push(it);
  }
  const activeCats = [...groups.entries()].filter(([, arr]) => arr.length > 0);
  const kCount = activeCats.length;
  const ringR = isLarge ? Math.max(20, kCount * 3.1) : Math.max(10.5, kCount * 1.95);

  const targets = new Map();
  const clusterCenters = [];

  activeCats.forEach(([ck, arr], cIdx) => {
    const theta = (cIdx / Math.max(1, kCount)) * Math.PI * 2 - Math.PI / 2;
    const elev = kCount > 4 ? Math.sin(cIdx * 1.9) * (isLarge ? 4.5 : 2.2) : 0;
    const cx = kCount === 1 ? 0 : ringR * Math.cos(theta);
    const cz = kCount === 1 ? 0 : ringR * Math.sin(theta);
    const center = new THREE.Vector3(cx, elev, cz);
    clusterCenters.push({ catKey: ck, meta: grouping.categories[ck], center, items: arr });

    // Sort cluster items so Earth 22 appear near top/center
    const sortedArr = [...arr].sort((a, b) => Number(b.aa.isProteinogenic) - Number(a.aa.isProteinogenic) || a.aa.mw - b.aa.mw);

    if (!isLarge) {
      // Arrange full 3D molecules in clean local ring/grid
      const spacing = 4.2;
      const cols = Math.ceil(Math.sqrt(sortedArr.length));
      const rows = Math.ceil(sortedArr.length / cols);
      sortedArr.forEach((it, j) => {
        const col = j % cols;
        const row = Math.floor(j / cols);
        const lx = (col - (cols - 1) / 2) * spacing;
        const lz = (row - (rows - 1) / 2) * spacing;
        targets.set(it.aa.id, new THREE.Vector3(cx + lx, elev, cz + lz));
      });
    } else {
      // Phyllotaxis spherical/disc cloud in 500 mode
      const golden = Math.PI * (3 - Math.sqrt(5));
      const maxR = Math.max(3.6, Math.sqrt(sortedArr.length) * 1.28);
      sortedArr.forEach((it, j) => {
        const frac = (j + 0.5) / sortedArr.length;
        const r = maxR * Math.sqrt(frac);
        const a = j * golden;
        const yOff = (Math.sin(j * 1.37) * 0.5) * Math.min(4.2, maxR * 0.45);
        targets.set(it.aa.id, new THREE.Vector3(
          cx + r * Math.cos(a),
          elev + yOff,
          cz + r * Math.sin(a)
        ));
      });
    }
  });

  return {
    positions: items.map((it) => targets.get(it.aa.id)),
    clusterCenters,
  };
}

// ─── Dispose Helper ──────────────────────────────────────────────────────────
function clearGroup(group) {
  while (group.children.length > 0) {
    const obj = group.children[0];
    group.remove(obj);
    if (obj.geometry && !Object.values(shapeGeometries).includes(obj.geometry) &&
        obj.geometry !== unitSphereGeo && obj.geometry !== unitCylGeo &&
        obj.geometry !== hitSphereGeo && obj.geometry !== ringGeo) {
      obj.geometry.dispose();
    }
    if (obj.material && obj.material !== atomMat && obj.material !== bondMat &&
        obj.material !== hitMat && obj.material !== haloMat) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  }
}

// ─── Rebuild Main 3D Scene ───────────────────────────────────────────────────
const tmpMat4 = new THREE.Matrix4();
const tmpPos = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();
const tmpScale = new THREE.Vector3();
const upVec = new THREE.Vector3(0, 1, 0);

function rebuildStage({ resetView = false } = {}) {
  const scoped = getScopedAminoAcids();
  const grouping = GROUPINGS[state.groupingKey];
  const prevPosMap = new Map(activeItems.map((it) => [it.aa.id, it.pos.clone()]));

  activeItems = scoped.map((aa, i) => {
    const catKey = grouping.classify(aa);
    const catMeta = grouping.categories[catKey];
    const isVisible = (!state.isolatedCat || state.isolatedCat === catKey) && (!state.elementFilter || aa.mol.counts[state.elementFilter] > 0);
    return {
      aa,
      catKey,
      catMeta,
      visible: isVisible,
      spinOffset: i * 0.65,
      pos: prevPosMap.get(aa.id) || new THREE.Vector3(0, 0, 0),
      target: new THREE.Vector3(),
    };
  });

  const layoutRes = computeTargets(activeItems, state.groupingKey, state.layout);
  const targetPositions = Array.isArray(layoutRes) ? layoutRes : layoutRes.positions;
  const clusterCenters = Array.isArray(layoutRes) ? [] : layoutRes.clusterCenters;

  activeItems.forEach((it, idx) => {
    it.target.copy(targetPositions[idx]);
    if (!prevPosMap.has(it.aa.id)) {
      it.pos.copy(it.target);
    }
  });

  clearGroup(stageGroup);
  clearGroup(decorGroup);
  labelLayer.innerHTML = '';
  labelNodes = [];
  hitMeshes = [];
  shapeMeshes = [];
  molAtomsMesh = null;
  molBondsMesh = null;
  molHalosMesh = null;
  molAtomMeta = [];
  molBondMeta = [];
  earthHalo500Mesh = null;
  earthHalo500Items = [];

  // Build cluster / scatter / helix decorations
  if (state.layout === 'clusters' && clusterCenters.length > 0) {
    const isLarge = activeItems.length > 40;
    for (const cl of clusterCenters) {
      const catVisible = !state.isolatedCat || state.isolatedCat === cl.catKey;
      const col = new THREE.Color(cl.meta.color);
      const r = isLarge ? Math.max(4.4, Math.sqrt(cl.items.length) * 1.45) : Math.max(2.6, Math.sqrt(cl.items.length) * 2.35);
      const discGeo = new THREE.RingGeometry(r * 0.94, r, 48);
      discGeo.rotateX(-Math.PI / 2);
      const discMat = new THREE.MeshBasicMaterial({
        color: col,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: catVisible ? 0.34 : 0.06,
      });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.copy(cl.center).setY(cl.center.y - (isLarge ? 2.2 : 1.75));
      decorGroup.add(disc);

      // Cluster HTML label
      const earthInCluster = cl.items.filter((x) => x.aa.isProteinogenic).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cluster-label';
      btn.style.borderColor = cl.meta.color;
      btn.innerHTML = `<span style="color:${cl.meta.color}">●</span> ${cl.meta.label} <span class="count">${cl.items.length}${isLarge && earthInCluster ? ` (${earthInCluster} Earth)` : ''}</span>`;
      btn.addEventListener('click', () => {
        state.isolatedCat = state.isolatedCat === cl.catKey ? null : cl.catKey;
        updateLegendUI();
        updateDirectoryList();
        rebuildStage();
      });
      labelLayer.appendChild(btn);
      const labelWorld = cl.center.clone().add(new THREE.Vector3(0, isLarge ? 3.8 : 2.9, 0));
      labelNodes.push({ el: btn, worldPosFn: () => labelWorld, visible: catVisible });
    }
  } else if (state.layout === 'scatter') {
    const isLarge = activeItems.length > 40;
    const xS = isLarge ? 26 : 18;
    const yS = isLarge ? 14 : 10;
    const zS = isLarge ? 20 : 14;
    const axesPts = [
      -xS, 0, 0, xS, 0, 0,
      0, -yS, 0, 0, yS, 0,
      0, 0, -zS, 0, 0, zS,
    ];
    const axGeo = new THREE.BufferGeometry();
    axGeo.setAttribute('position', new THREE.Float32BufferAttribute(axesPts, 3));
    const axMat = new THREE.LineBasicMaterial({ color: 0x6b8cff, transparent: true, opacity: 0.45 });
    decorGroup.add(new THREE.LineSegments(axGeo, axMat));

    const gridHelper = new THREE.GridHelper(xS * 2, 12, 0x3b4d7d, 0x1a2544);
    gridHelper.position.y = -yS;
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.35;
    decorGroup.add(gridHelper);

    const axisMeta = [
      [new THREE.Vector3(xS + 1.5, 0, 0), 'Hydrophobic (+X)'],
      [new THREE.Vector3(-xS - 1.5, 0, 0), 'Hydrophilic (−X)'],
      [new THREE.Vector3(0, yS + 1.2, 0), 'Higher Mass (+Y)'],
      [new THREE.Vector3(0, 0, zS + 1.5), 'Basic pI (+Z)'],
      [new THREE.Vector3(0, 0, -zS - 1.5), 'Acidic pI (−Z)'],
    ];
    for (const [pos, txt] of axisMeta) {
      const div = document.createElement('div');
      div.className = 'axis-label';
      div.textContent = txt;
      labelLayer.appendChild(div);
      labelNodes.push({ el: div, worldPosFn: () => pos, visible: true });
    }
  }

  // Render full 3D ball-and-stick molecules on main stage for 20/22 scope
  if (activeItems.length <= 25) {
    buildStageMolecules();
  } else {
    buildStage500Nodes();
  }

  if (resetView) {
    resetCamera();
  }
}

function buildStageMolecules() {
  const showH = state.stageShowH;
  const molScale = 0.36;

  // Count total atoms & bonds
  let totalAtoms = 0;
  let totalBonds = 0;
  for (const item of activeItems) {
    const m = item.aa.mol;
    for (const a of m.atoms) {
      if (showH || a.element !== 'H') totalAtoms++;
    }
    for (const b of m.bonds) {
      const aH = m.atoms[b.a].element === 'H' || m.atoms[b.b].element === 'H';
      if (showH || !aH) {
        totalBonds += b.order >= 2 ? b.order : 1;
      }
    }
  }

  molAtomsMesh = new THREE.InstancedMesh(unitSphereGeo, atomMat, Math.max(1, totalAtoms));
  molBondsMesh = new THREE.InstancedMesh(unitCylGeo, bondMat, Math.max(1, totalBonds));
  molHalosMesh = new THREE.InstancedMesh(ringGeo, haloMat, activeItems.length);
  molAtomsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  molBondsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const tmpCol = new THREE.Color();
  let aIdx = 0;
  let bIdx = 0;

  activeItems.forEach((item, itemIdx) => {
    const m = item.aa.mol;
    const catCol = new THREE.Color(item.catMeta.color);
    const haloCol = item.aa.isRareEncoded ? new THREE.Color(0xffd166) : catCol;
    molHalosMesh.setColorAt(itemIdx, haloCol);

    for (const atom of m.atoms) {
      if (!showH && atom.element === 'H') continue;
      const info = ELEMENT_INFO[atom.element] || ELEMENT_INFO.C;
      molAtomMeta.push({
        itemIdx,
        localPos: new THREE.Vector3(atom.pos[0] * molScale, atom.pos[1] * molScale, atom.pos[2] * molScale),
        radius: info.radius * molScale * 0.92,
      });
      tmpCol.setHex(info.color);
      molAtomsMesh.setColorAt(aIdx, tmpCol);
      aIdx++;
    }

    for (const bond of m.bonds) {
      const atA = m.atoms[bond.a];
      const atB = m.atoms[bond.b];
      if (!showH && (atA.element === 'H' || atB.element === 'H')) continue;

      const pA = new THREE.Vector3(atA.pos[0] * molScale, atA.pos[1] * molScale, atA.pos[2] * molScale);
      const pB = new THREE.Vector3(atB.pos[0] * molScale, atB.pos[1] * molScale, atB.pos[2] * molScale);
      const diff = pB.clone().sub(pA);
      const len = diff.length();
      const dir = diff.clone().normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(upVec, dir);
      const mid = pA.clone().add(pB).multiplyScalar(0.5);

      const perp = new THREE.Vector3(0, 0, 1);
      if (Math.abs(dir.dot(perp)) > 0.9) perp.set(1, 0, 0);
      perp.crossVectors(dir, perp).normalize();

      const count = bond.order >= 2 ? bond.order : 1;
      const offsetStep = count === 2 ? 0.045 : count === 3 ? 0.055 : 0;
      const thick = count === 1 ? 0.044 : 0.028;

      for (let k = 0; k < count; k++) {
        const shift = count === 1 ? 0 : (k - (count - 1) / 2) * offsetStep;
        molBondMeta.push({
          itemIdx,
          midPos: mid.clone().addScaledVector(perp, shift),
          quat,
          len,
          thickness: thick,
        });
        bIdx++;
      }
    }

    // Invisible hit sphere per molecule for crisp hover/click
    const hitMesh = new THREE.Mesh(hitSphereGeo, hitMat);
    hitMesh.scale.setScalar(1.8);
    hitMesh.position.copy(item.pos);
    hitMesh.userData = { aaId: item.aa.id, itemIdx };
    stageGroup.add(hitMesh);
    hitMeshes.push(hitMesh);

    // Floating label per molecule
    const lbl = document.createElement('button');
    lbl.type = 'button';
    lbl.className = 'mol-label' + (item.aa.isRareEncoded ? ' is-rare' : '') + (item.aa.id === state.selectedId ? ' is-selected' : '');
    lbl.textContent = `${item.aa.code3} · ${item.aa.code1}`;
    lbl.addEventListener('click', () => selectAminoAcid(item.aa.id));
    labelLayer.appendChild(lbl);
    labelNodes.push({
      el: lbl,
      worldPosFn: () => item.pos.clone().add(new THREE.Vector3(0, -1.65, 0)),
      visible: item.visible,
      aaId: item.aa.id,
    });
  });

  if (molAtomsMesh.instanceColor) molAtomsMesh.instanceColor.needsUpdate = true;
  if (molHalosMesh.instanceColor) molHalosMesh.instanceColor.needsUpdate = true;
  stageGroup.add(molAtomsMesh);
  stageGroup.add(molBondsMesh);
  stageGroup.add(molHalosMesh);
}

function buildStage500Nodes() {
  // Bucket items by shape geometry
  const buckets = new Map();
  for (const item of activeItems) {
    const sh = item.catMeta.shape || 'sphere';
    if (!buckets.has(sh)) buckets.set(sh, []);
    buckets.get(sh).push(item);
  }

  const nodeMat = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.18 });
  const tmpCol = new THREE.Color();

  for (const [shape, items] of buckets.entries()) {
    const geo = shapeGeometries[shape] || shapeGeometries.sphere;
    const mesh = new THREE.InstancedMesh(geo, nodeMat, items.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.userData.items = items;

    items.forEach((item, idx) => {
      const dimNonEarth = state.highlightEarth && !item.aa.isProteinogenic;
      tmpCol.set(item.catMeta.color);
      if (dimNonEarth) tmpCol.multiplyScalar(0.28);
      if (!item.visible) tmpCol.multiplyScalar(0.12);
      mesh.setColorAt(idx, tmpCol);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    stageGroup.add(mesh);
    shapeMeshes.push(mesh);
  }

  // Glowing halo rings around Earth's 22 amino acids inside the 500-molecule universe
  earthHalo500Items = activeItems.filter((it) => it.aa.isProteinogenic);
  if (earthHalo500Items.length > 0) {
    earthHalo500Mesh = new THREE.InstancedMesh(ringGeo, haloMat, earthHalo500Items.length);
    earthHalo500Mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    earthHalo500Items.forEach((it, idx) => {
      tmpCol.setHex(it.aa.isRareEncoded ? 0xffd166 : 0x6ef3c4);
      earthHalo500Mesh.setColorAt(idx, tmpCol);
    });
    if (earthHalo500Mesh.instanceColor) earthHalo500Mesh.instanceColor.needsUpdate = true;
    stageGroup.add(earthHalo500Mesh);
  }

  // Show labels for Earth's 22 when spotlighted
  if (state.highlightEarth) {
    for (const it of earthHalo500Items) {
      const lbl = document.createElement('button');
      lbl.type = 'button';
      lbl.className = 'mol-label' + (it.aa.isRareEncoded ? ' is-rare' : '') + (it.aa.id === state.selectedId ? ' is-selected' : '');
      lbl.textContent = `${it.aa.code3} · ${it.aa.code1}`;
      lbl.addEventListener('click', () => selectAminoAcid(it.aa.id));
      labelLayer.appendChild(lbl);
      labelNodes.push({
        el: lbl,
        worldPosFn: () => it.pos.clone().add(new THREE.Vector3(0, 1.15, 0)),
        visible: it.visible,
        aaId: it.aa.id,
      });
    }
  }
}

function resetCamera() {
  const isLarge = activeItems.length > 40;
  if (state.layout === 'scatter') {
    cameraFlyTarget = {
      pos: new THREE.Vector3(isLarge ? 42 : 26, isLarge ? 24 : 16, isLarge ? 48 : 30),
      target: new THREE.Vector3(0, 0, 0),
    };
  } else if (state.layout === 'helix') {
    cameraFlyTarget = {
      pos: new THREE.Vector3(0, isLarge ? 10 : 6, isLarge ? 62 : 36),
      target: new THREE.Vector3(0, 0, 0),
    };
  } else {
    cameraFlyTarget = {
      pos: new THREE.Vector3(0, isLarge ? 44 : 25, isLarge ? 74 : 44),
      target: new THREE.Vector3(0, 0, 0),
    };
  }
}

// ─── Dedicated Inspector 3D Molecule Viewer ──────────────────────────────────
const inspRenderer = new THREE.WebGLRenderer({ canvas: molCanvas, antialias: true, alpha: true });
inspRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
inspRenderer.outputColorSpace = THREE.SRGBColorSpace;

const inspScene = new THREE.Scene();
const inspCamera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
inspCamera.position.set(0, 1.2, 8);

const inspControls = new OrbitControls(inspCamera, molCanvas);
inspControls.enableDamping = true;
inspControls.dampingFactor = 0.08;
inspControls.enablePan = false;
inspControls.autoRotate = !prefersReducedMotion && state.inspSpin;
inspControls.autoRotateSpeed = 2.0;

inspScene.add(new THREE.HemisphereLight(0xebf4ff, 0x26324d, 1.0));
const inspKey = new THREE.DirectionalLight(0xffffff, 1.5);
inspKey.position.set(5, 8, 6);
inspScene.add(inspKey);
const inspRim = new THREE.DirectionalLight(0x6ef3c4, 0.6);
inspRim.position.set(-5, -3, -5);
inspScene.add(inspRim);

const inspMolGroup = new THREE.Group();
inspScene.add(inspMolGroup);

const inspSphereGeo = new THREE.SphereGeometry(1, 24, 18);
const inspCylGeo = new THREE.CylinderGeometry(1, 1, 1, 14, 1);
const inspElemMats = new Map();
function getElemMat(el) {
  if (!inspElemMats.has(el)) {
    const info = ELEMENT_INFO[el] || ELEMENT_INFO.C;
    inspElemMats.set(el, new THREE.MeshStandardMaterial({ color: info.color, roughness: 0.25, metalness: 0.12 }));
  }
  return inspElemMats.get(el);
}
const inspBondMat = new THREE.MeshStandardMaterial({ color: 0xc2cfe6, roughness: 0.38, metalness: 0.15 });

function renderInspectorMolecule(aa) {
  while (inspMolGroup.children.length > 0) {
    inspMolGroup.remove(inspMolGroup.children[0]);
  }
  const { atoms, bonds } = aa.mol;
  const showH = state.inspShowH;
  const presentElements = new Set();

  let maxR = 1.5;
  for (const atom of atoms) {
    if (!showH && atom.element === 'H') continue;
    presentElements.add(atom.element);
    const info = ELEMENT_INFO[atom.element] || ELEMENT_INFO.C;
    const mesh = new THREE.Mesh(inspSphereGeo, getElemMat(atom.element));
    mesh.position.set(atom.pos[0], atom.pos[1], atom.pos[2]);
    mesh.scale.setScalar(info.radius * 0.92);
    inspMolGroup.add(mesh);
    maxR = Math.max(maxR, Math.hypot(atom.pos[0], atom.pos[1], atom.pos[2]) + info.radius);
  }

  for (const bond of bonds) {
    const atA = atoms[bond.a];
    const atB = atoms[bond.b];
    if (!showH && (atA.element === 'H' || atB.element === 'H')) continue;

    const pA = new THREE.Vector3(atA.pos[0], atA.pos[1], atA.pos[2]);
    const pB = new THREE.Vector3(atB.pos[0], atB.pos[1], atB.pos[2]);
    const diff = pB.clone().sub(pA);
    const len = diff.length();
    const dir = diff.clone().normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(upVec, dir);
    const mid = pA.clone().add(pB).multiplyScalar(0.5);

    const perp = new THREE.Vector3(0, 0, 1);
    if (Math.abs(dir.dot(perp)) > 0.9) perp.set(1, 0, 0);
    perp.crossVectors(dir, perp).normalize();

    const count = bond.order >= 2 ? bond.order : 1;
    const offsetStep = count === 2 ? 0.11 : count === 3 ? 0.14 : 0;
    const thick = count === 1 ? 0.105 : 0.068;

    for (let k = 0; k < count; k++) {
      const shift = count === 1 ? 0 : (k - (count - 1) / 2) * offsetStep;
      const cyl = new THREE.Mesh(inspCylGeo, inspBondMat);
      cyl.position.copy(mid).addScaledVector(perp, shift);
      cyl.quaternion.copy(quat);
      cyl.scale.set(thick, len, thick);
      inspMolGroup.add(cyl);
    }
  }

  // Frame camera to fit molecule cleanly
  const dist = Math.max(5.5, maxR * 2.45);
  inspCamera.position.set(dist * 0.35, dist * 0.25, dist);
  inspControls.target.set(0, 0, 0);
  inspControls.update();

  // CPK legend (clickable links to Periodic Table)
  cpkKey.innerHTML = [...presentElements]
    .map((el) => {
      const info = ELEMENT_INFO[el] || ELEMENT_INFO.C;
      const hex = '#' + info.color.toString(16).padStart(6, '0');
      const z = ELEMENT_BY_SYMBOL.get(el)?.z || 6;
      return `<a class="cpk-item" href="${bridge.urlFor('periodicTable', { z })}" title="Inspect ${info.name} in Periodic Table"><span class="cpk-dot" style="background:${hex}"></span>${el}</a>`;
    })
    .join('');
}

function resizeInspector() {
  const rect = molCanvas.parentElement.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    inspRenderer.setSize(rect.width, rect.height, false);
    inspCamera.aspect = rect.width / rect.height;
    inspCamera.updateProjectionMatrix();
  }
}
new ResizeObserver(resizeInspector).observe(molCanvas.parentElement);

// ─── Selection & UI Updates ──────────────────────────────────────────────────
function selectAminoAcid(id, { openInspector = true, focusCamera = false } = {}) {
  const aa = AMINO_ACIDS.find((a) => a.id === id) || AMINO_ACIDS[0];
  state.selectedId = aa.id;

  if (openInspector) {
    document.body.classList.remove('inspector-closed');
    if (window.innerWidth < 1040) {
      document.body.classList.add('drawer-closed');
      drawerToggle.setAttribute('aria-expanded', 'false');
    }
    resizeInspector();
  }

  const grpMeta = getCategoryMeta(state.groupingKey, GROUPINGS[state.groupingKey].classify(aa));
  const originMeta = GROUPINGS.origin.categories[aa.originGroup];
  const bbMeta = GROUPINGS.backbone.categories[aa.backboneType];

  const badges = [];
  if (aa.isCanonical) badges.push(`<span class="badge is-canonical">Earth Canonical 20</span>`);
  else if (aa.isRareEncoded) badges.push(`<span class="badge is-rare">Earth Rare Encoded (+2)</span>`);
  else badges.push(`<span class="badge">${originMeta?.label || 'Chemical Space'}</span>`);

  badges.push(`<span class="badge" style="border-color:${grpMeta.color}; color:${grpMeta.color}">${grpMeta.label}</span>`);
  if (bbMeta) badges.push(`<span class="badge">${renderTex(greekToTex(bbMeta.label))}</span>`);
  inspBadges.innerHTML = badges.join('');

  inspName.textContent = aa.name;
  const codes = [aa.code3, aa.code1].filter(Boolean).join(' · ');
  inspSub.innerHTML = `${codes ? codes + ' · ' : ''}${formatFormula(aa.formula)}`;

  const chgText = aa.charge > 0 ? `+${aa.charge}` : String(aa.charge);
  const props = [
    ['Mol. Weight', `${aa.mw.toFixed(2)} Da`],
    ['Hydropathy', aa.hydropathy.toFixed(1)],
    [`Isoelectric ${renderTex('\\mathrm{pI}')}`, aa.pI.toFixed(2)],
    ['Charge (pH 7.4)', chgText],
    [`Side-Chain ${renderTex('\\mathrm{p}K_a')}`, aa.pKa != null ? aa.pKa.toFixed(2) : 'Non-ionizable'],
    ['Atoms / Heavy', `${aa.atomCount} / ${aa.heavyAtoms}`],
  ];
  if (aa.codons) {
    props.push(['mRNA Codons', aa.codons.join(', ')]);
    props.push(['Essentiality', aa.essentiality]);
  }
  inspProps.innerHTML = props
    .map(([lbl, val]) => `<div class="prop-card"><div class="prop-label">${lbl}</div><div class="prop-val">${val}</div></div>`)
    .join('');

  inspNote.textContent = aa.note;

  const elems = Object.keys(aa.mol.counts);
  const notableEl = elems.find((s) => !['C', 'H', 'N', 'O'].includes(s)) || elems[0] || 'C';
  editInBuilderBtn.href = bridge.urlFor('moleculeBuilder', { importAminoAcid: aa.id });
  if (foldInGeneticsBtn) foldInGeneticsBtn.href = bridge.urlFor('genetics', { appendAa: aa.id });
  viewInPeriodicBtn.href = bridge.urlFor('periodicTable', { elements: elems.join(','), z: ELEMENT_BY_SYMBOL.get(notableEl)?.z || 6 });

  renderInspectorMolecule(aa);
  updateDirectorySelection();
  updateLabelSelection();

  if (focusCamera) {
    const item = activeItems.find((it) => it.aa.id === aa.id);
    if (item) {
      cameraFlyTarget = {
        pos: item.pos.clone().add(new THREE.Vector3(0, 4.5, activeItems.length > 40 ? 9 : 7.5)),
        target: item.pos.clone(),
      };
    }
  }

  announce(`Selected ${aa.name}, ${aa.formula}, ${aa.mw.toFixed(1)} daltons.`);
}

function updateLabelSelection() {
  for (const ln of labelNodes) {
    if (!ln.aaId) continue;
    ln.el.classList.toggle('is-selected', ln.aaId === state.selectedId);
  }
}

function updateDirectorySelection() {
  aaListEl.querySelectorAll('.aa-item-btn').forEach((btn) => {
    btn.classList.toggle('is-selected', btn.dataset.id === state.selectedId);
  });
}

function updateLegendUI() {
  const scoped = getScopedAminoAcids();
  const grouping = GROUPINGS[state.groupingKey];
  activeGroupDesc.textContent = `— ${grouping.label}`;

  const counts = new Map();
  for (const aa of scoped) {
    const k = grouping.classify(aa);
    counts.set(k, (counts.get(k) || 0) + 1);
  }

  legendList.innerHTML = '';
  for (const [k, meta] of Object.entries(grouping.categories)) {
    const count = counts.get(k) || 0;
    if (count === 0) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'legend-chip' + (state.isolatedCat && state.isolatedCat !== k ? ' is-dimmed' : '');
    btn.setAttribute('aria-pressed', String(state.isolatedCat === k));
    btn.title = meta.desc;
    btn.innerHTML = `<span class="legend-swatch">${shapeIconSvg(meta.shape, meta.color)}</span><span>${meta.label}</span><span class="legend-count">${count}</span>`;
    btn.addEventListener('click', () => {
      state.isolatedCat = state.isolatedCat === k ? null : k;
      updateLegendUI();
      updateDirectoryList();
      rebuildStage();
      announce(state.isolatedCat ? `Filtered to ${meta.label}` : 'Showing all groups');
    });
    legendList.appendChild(btn);
  }
  clearFilterBtn.hidden = !state.isolatedCat && !state.search.trim();
}

function updateDirectoryList() {
  const scoped = getScopedAminoAcids();
  const grouping = GROUPINGS[state.groupingKey];
  const q = state.search.trim().toLowerCase();

  const filtered = scoped.filter((aa) => {
    const catKey = grouping.classify(aa);
    if (state.isolatedCat && catKey !== state.isolatedCat) return false;
    if (state.elementFilter && !(aa.mol.counts[state.elementFilter] > 0)) return false;
    if (!q) return true;
    const catLabel = grouping.categories[catKey]?.label.toLowerCase() || '';
    return (
      aa.name.toLowerCase().includes(q) ||
      (aa.code3 && aa.code3.toLowerCase().includes(q)) ||
      (aa.code1 && aa.code1.toLowerCase() === q) ||
      aa.formula.toLowerCase().includes(q) ||
      catLabel.includes(q)
    );
  });

  listCount.textContent = state.elementFilter
    ? `Showing ${filtered.length} with ${state.elementFilter}`
    : `Showing ${filtered.length} of ${scoped.length}`;
  clearFilterBtn.hidden = !state.isolatedCat && !state.elementFilter && !q;

  const frag = document.createDocumentFragment();
  for (const aa of filtered) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'aa-item-btn' + (aa.id === state.selectedId ? ' is-selected' : '');
    btn.dataset.id = aa.id;

    const catMeta = grouping.categories[grouping.classify(aa)];
    const earthPip = aa.isCanonical
      ? `<span class="earth-pip">${aa.code1}</span>`
      : aa.isRareEncoded
        ? `<span class="earth-pip is-rare">${aa.code1}</span>`
        : '';

    btn.innerHTML = `
      <span class="aa-item-main">
        <span class="aa-dot" style="background:${catMeta.color}"></span>
        <span class="aa-name">${aa.name}</span>
      </span>
      <span class="aa-meta">${earthPip}<span>${aa.mw.toFixed(0)} Da</span></span>
    `;
    btn.addEventListener('click', () => {
      selectAminoAcid(aa.id, { openInspector: true, focusCamera: true });
    });
    li.appendChild(btn);
    frag.appendChild(li);
  }
  aaListEl.innerHTML = '';
  aaListEl.appendChild(frag);
}

function updateScopeSummary() {
  if (state.scope === 'canonical20') {
    scopeSummary.textContent = '20 canonical proteinogenic amino acids';
  } else if (state.scope === 'earth22') {
    scopeSummary.textContent = '22 Earth proteinogenic amino acids (20 + Sec, Pyl)';
  } else {
    scopeSummary.textContent = '500 natural, modified, prebiotic & synthetic amino acids';
  }
}

function setScope(newScope) {
  state.scope = newScope;
  state.isolatedCat = null;
  document.querySelectorAll('.scope-btn').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.scope === newScope));
  });

  // Ensure selected amino acid is in the new scope
  const scoped = getScopedAminoAcids();
  if (!scoped.some((a) => a.id === state.selectedId)) {
    selectAminoAcid(scoped[0].id, { openInspector: false });
  }

  updateScopeSummary();
  updateLegendUI();
  updateDirectoryList();
  rebuildStage({ resetView: true });
  announce(`Switched view to ${scopeSummary.textContent}`);
}

// ─── Raycasting (Hover Tooltip & Click Selection) ────────────────────────────
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = null;

function pickAminoAcid(clientX, clientY) {
  const rect = stageCanvas.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  if (activeItems.length <= 25) {
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.itemIdx;
      const item = activeItems[idx];
      if (item && item.visible) return item;
    }
    return null;
  } else {
    const hits = raycaster.intersectObjects(shapeMeshes, false);
    if (hits.length > 0) {
      const h = hits[0];
      const item = h.object.userData.items?.[h.instanceId];
      if (item && item.visible) return item;
    }
    return null;
  }
}

stageCanvas.addEventListener('pointermove', (e) => {
  const item = pickAminoAcid(e.clientX, e.clientY);
  if (item) {
    state.hoveredId = item.aa.id;
    stageCanvas.style.cursor = 'pointer';
    hoverTip.hidden = false;
    hoverTip.style.left = `${Math.min(window.innerWidth - 255, e.clientX + 14)}px`;
    hoverTip.style.top = `${Math.min(window.innerHeight - 90, e.clientY + 14)}px`;
    const badge = item.aa.isCanonical ? ' · Earth 20' : item.aa.isRareEncoded ? ' · Earth +2' : '';
    hoverTip.innerHTML = `<strong>${item.aa.name}${item.aa.code1 ? ` (${item.aa.code1})` : ''}</strong><span>${item.catMeta.label}${badge} · ${formatFormula(item.aa.formula)} · ${item.aa.mw.toFixed(1)} Da</span>`;
  } else {
    state.hoveredId = null;
    stageCanvas.style.cursor = 'grab';
    hoverTip.hidden = true;
  }
});

stageCanvas.addEventListener('pointerleave', () => {
  hoverTip.hidden = true;
  state.hoveredId = null;
});

stageCanvas.addEventListener('pointerdown', (e) => {
  pointerDownPos = [e.clientX, e.clientY];
});

stageCanvas.addEventListener('pointerup', (e) => {
  if (!pointerDownPos) return;
  const dist = Math.hypot(e.clientX - pointerDownPos[0], e.clientY - pointerDownPos[1]);
  pointerDownPos = null;
  if (dist > 5) return;
  const item = pickAminoAcid(e.clientX, e.clientY);
  if (item) {
    selectAminoAcid(item.aa.id, { openInspector: true });
  }
});

// ─── UI Event Listeners ──────────────────────────────────────────────────────
document.querySelectorAll('.scope-btn').forEach((btn) => {
  btn.addEventListener('click', () => setScope(btn.dataset.scope));
});

groupSelect.addEventListener('change', () => {
  state.groupingKey = groupSelect.value;
  state.isolatedCat = null;
  updateLegendUI();
  updateDirectoryList();
  rebuildStage();
  selectAminoAcid(state.selectedId, { openInspector: false });
  announce(`Grouped by ${GROUPINGS[state.groupingKey].label}`);
});

document.querySelectorAll('.seg-btn[data-layout]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.layout = btn.dataset.layout;
    document.querySelectorAll('.seg-btn[data-layout]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b === btn));
    });
    rebuildStage({ resetView: true });
    announce(`Switched 3D layout to ${btn.textContent}`);
  });
});

highlightEarthCheck.addEventListener('change', () => {
  state.highlightEarth = highlightEarthCheck.checked;
  if (state.highlightEarth && state.scope !== 'all500') {
    setScope('all500');
  } else {
    rebuildStage();
  }
});

stageHCheck.addEventListener('change', () => {
  state.stageShowH = stageHCheck.checked;
  rebuildStage();
});

searchInput.addEventListener('input', () => {
  state.search = searchInput.value;
  updateDirectoryList();
  clearFilterBtn.hidden = !state.isolatedCat && !state.search.trim();
});

clearFilterBtn.addEventListener('click', () => {
  state.isolatedCat = null;
  state.elementFilter = null;
  state.search = '';
  searchInput.value = '';
  updateLegendUI();
  updateDirectoryList();
  rebuildStage();
});

drawerToggle.addEventListener('click', () => {
  const closed = document.body.classList.toggle('drawer-closed');
  drawerToggle.setAttribute('aria-expanded', String(!closed));
  if (!closed && window.innerWidth < 1040) {
    document.body.classList.add('inspector-closed');
  }
});

orbitToggle.addEventListener('click', () => {
  state.autoOrbit = !state.autoOrbit;
  controls.autoRotate = state.autoOrbit;
  orbitToggle.setAttribute('aria-pressed', String(state.autoOrbit));
});

resetCamBtn.addEventListener('click', resetCamera);

closeInspBtn.addEventListener('click', () => {
  document.body.classList.add('inspector-closed');
});

focusInStageBtn.addEventListener('click', () => {
  selectAminoAcid(state.selectedId, { openInspector: true, focusCamera: true });
});

inspHBtn.addEventListener('click', () => {
  state.inspShowH = !state.inspShowH;
  inspHBtn.setAttribute('aria-pressed', String(state.inspShowH));
  inspHBtn.textContent = `Hydrogens: ${state.inspShowH ? 'On' : 'Off'}`;
  const aa = AMINO_ACIDS.find((a) => a.id === state.selectedId);
  if (aa) renderInspectorMolecule(aa);
});

inspSpinBtn.addEventListener('click', () => {
  state.inspSpin = !state.inspSpin;
  inspControls.autoRotate = state.inspSpin;
  inspSpinBtn.setAttribute('aria-pressed', String(state.inspSpin));
  inspSpinBtn.textContent = `Spin: ${state.inspSpin ? 'On' : 'Off'}`;
});

window.addEventListener('keydown', (e) => {
  if (e.target.matches('input, select, textarea')) return;
  if (e.key === '1') setScope('canonical20');
  else if (e.key === '2') setScope('earth22');
  else if (e.key === '3') setScope('all500');
  else if (e.key === 'r' || e.key === 'R') resetCamera();
  else if (e.key === 'u' || e.key === 'U') drawerToggle.click();
  else if (e.key === ' ') {
    e.preventDefault();
    orbitToggle.click();
  } else if (e.key === 'Escape') {
    if (state.isolatedCat) {
      clearFilterBtn.click();
    } else {
      document.body.classList.add('inspector-closed');
    }
  }
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// ─── Main Animation Loop ─────────────────────────────────────────────────────
const projVec = new THREE.Vector3();
const spinQuat = new THREE.Quaternion();
const yAxis = new THREE.Vector3(0, 1, 0);
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;
  const lerpAlpha = prefersReducedMotion ? 1 : Math.min(1, dt * 6.5);

  // Smooth camera fly-to
  if (cameraFlyTarget) {
    camera.position.lerp(cameraFlyTarget.pos, lerpAlpha * 1.1);
    controls.target.lerp(cameraFlyTarget.target, lerpAlpha * 1.1);
    if (camera.position.distanceTo(cameraFlyTarget.pos) < 0.08) {
      cameraFlyTarget = null;
    }
  }

  controls.update();

  // Interpolate positions
  for (const item of activeItems) {
    item.pos.lerp(item.target, lerpAlpha);
  }

  // Update 20/22 ball-and-stick stage molecules
  if (activeItems.length <= 25 && molAtomsMesh && molBondsMesh) {
    const spinSpeed = prefersReducedMotion ? 0 : 0.35;

    for (let i = 0; i < molAtomMeta.length; i++) {
      const m = molAtomMeta[i];
      const item = activeItems[m.itemIdx];
      if (!item.visible) {
        tmpScale.setScalar(0);
        tmpMat4.compose(item.pos, tmpQuat.identity(), tmpScale);
      } else {
        const ang = elapsed * spinSpeed + item.spinOffset;
        spinQuat.setFromAxisAngle(yAxis, ang);
        tmpPos.copy(m.localPos).applyQuaternion(spinQuat).add(item.pos);
        const s = item.aa.id === state.selectedId ? m.radius * 1.15 : m.radius;
        tmpScale.setScalar(s);
        tmpMat4.compose(tmpPos, tmpQuat.identity(), tmpScale);
      }
      molAtomsMesh.setMatrixAt(i, tmpMat4);
    }
    molAtomsMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < molBondMeta.length; i++) {
      const b = molBondMeta[i];
      const item = activeItems[b.itemIdx];
      if (!item.visible) {
        tmpScale.setScalar(0);
        tmpMat4.compose(item.pos, tmpQuat.identity(), tmpScale);
      } else {
        const ang = elapsed * spinSpeed + item.spinOffset;
        spinQuat.setFromAxisAngle(yAxis, ang);
        tmpPos.copy(b.midPos).applyQuaternion(spinQuat).add(item.pos);
        tmpQuat.multiplyQuaternions(spinQuat, b.quat);
        const sc = item.aa.id === state.selectedId ? 1.15 : 1.0;
        tmpScale.set(b.thickness * sc, b.len * sc, b.thickness * sc);
        tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
      }
      molBondsMesh.setMatrixAt(i, tmpMat4);
    }
    molBondsMesh.instanceMatrix.needsUpdate = true;

    activeItems.forEach((item, idx) => {
      const s = item.visible ? (item.aa.id === state.selectedId ? 1.55 : 1.25) : 0;
      tmpPos.copy(item.pos).setY(item.pos.y - 1.25);
      tmpScale.setScalar(s);
      tmpMat4.compose(tmpPos, tmpQuat.identity(), tmpScale);
      molHalosMesh.setMatrixAt(idx, tmpMat4);
      if (hitMeshes[idx]) {
        hitMeshes[idx].position.copy(item.pos);
      }
    });
    molHalosMesh.instanceMatrix.needsUpdate = true;
  }

  // Update 500 chemical-space nodes
  if (activeItems.length > 25) {
    for (const mesh of shapeMeshes) {
      const items = mesh.userData.items;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (!it.visible) {
          tmpScale.setScalar(0);
        } else {
          const isEarth = it.aa.isProteinogenic;
          const isSel = it.aa.id === state.selectedId;
          let sc = isEarth ? 1.25 : 0.72;
          if (state.highlightEarth) sc = isEarth ? 1.55 : 0.42;
          if (isSel) sc *= 1.35;
          tmpScale.setScalar(sc);
        }
        const rot = prefersReducedMotion ? 0 : elapsed * 0.4 + it.spinOffset;
        tmpQuat.setFromAxisAngle(yAxis, rot);
        tmpMat4.compose(it.pos, tmpQuat, tmpScale);
        mesh.setMatrixAt(i, tmpMat4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    if (earthHalo500Mesh) {
      earthHalo500Items.forEach((it, idx) => {
        const sc = it.visible ? (state.highlightEarth ? 1.3 : 0.95) : 0;
        tmpScale.setScalar(sc);
        tmpQuat.setFromAxisAngle(yAxis, elapsed * 0.5);
        tmpMat4.compose(it.pos, tmpQuat, tmpScale);
        earthHalo500Mesh.setMatrixAt(idx, tmpMat4);
      });
      earthHalo500Mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // Update selection ring
  const selItem = activeItems.find((it) => it.aa.id === state.selectedId);
  if (selItem && selItem.visible) {
    selectionRing.visible = true;
    selectionRing.position.copy(selItem.pos).setY(selItem.pos.y - (activeItems.length <= 25 ? 1.35 : 0));
    selectionRing.scale.setScalar(activeItems.length <= 25 ? 1.35 : 1.05);
  } else {
    selectionRing.visible = false;
  }

  // Project floating HTML labels
  const w = window.innerWidth;
  const h = window.innerHeight;
  const leftBound = document.body.classList.contains('drawer-closed') ? 16 : Math.min(370, w - 24);
  const rightBound = document.body.classList.contains('inspector-closed') ? w - 16 : w - Math.min(386, w - 24);
  for (const ln of labelNodes) {
    if (!ln.visible) {
      ln.el.style.display = 'none';
      continue;
    }
    projVec.copy(ln.worldPosFn()).project(camera);
    if (projVec.z > 1 || projVec.z < -1) {
      ln.el.style.display = 'none';
      continue;
    }
    const sx = (projVec.x * 0.5 + 0.5) * w;
    const sy = (-projVec.y * 0.5 + 0.5) * h;
    if (sx < -40 || sx > w + 40 || sy < -20 || sy > h + 20) {
      ln.el.style.display = 'none';
      continue;
    }
    const occluded = w >= 1040 && (sx < leftBound || sx > rightBound || sy < 72);
    ln.el.style.display = '';
    ln.el.style.opacity = occluded ? '0.15' : '';
    ln.el.style.pointerEvents = occluded ? 'none' : 'auto';
    ln.el.style.transform = `translate(-50%, -50%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
  }

  renderer.render(scene, camera);
  inspControls.update();
  inspRenderer.render(inspScene, inspCamera);
}

// ─── Boot & Incoming Interop Params ──────────────────────────────────────────
const urlParams = new URLSearchParams(window.location.search);
let initialId = 'trp';
if (urlParams.has('aminoAcid')) {
  const req = AMINO_ACIDS.find((a) => a.id === urlParams.get('aminoAcid'));
  if (req) {
    initialId = req.id;
    if (!req.isProteinogenic) {
      state.scope = 'all500';
      document.querySelectorAll('.scope-btn').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.scope === 'all500'));
      });
    }
  }
} else if (urlParams.has('element')) {
  const sym = urlParams.get('element').trim();
  if (ELEMENT_BY_SYMBOL.has(sym)) {
    state.elementFilter = sym;
    const inEarth = AMINO_ACIDS.filter((a) => a.isProteinogenic && a.mol.counts[sym] > 0);
    if (inEarth.length === 0) {
      state.scope = 'all500';
      document.querySelectorAll('.scope-btn').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.scope === 'all500'));
      });
    }
    const firstMatch = AMINO_ACIDS.find((a) => (state.scope === 'all500' || a.isProteinogenic) && a.mol.counts[sym] > 0);
    if (firstMatch) initialId = firstMatch.id;
  }
}

renderer.setSize(window.innerWidth, window.innerHeight, false);
resizeInspector();
updateScopeSummary();
updateLegendUI();
updateDirectoryList();
rebuildStage({ resetView: true });
selectAminoAcid(initialId, { openInspector: true });
animate();
