import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ELEMENT_BY_SYMBOL } from '../../../shared/elementsData.js';
import { createBridge, mountAtlasNav } from '../../../shared/matterBridge.js';
import { renderTex, renderFormula } from '../../../shared/latex.js';
import { AMINO_ACIDS } from '../../biochemistry/aminoAcids/js/data.js';
import {
  createMoleculeGraph,
  cloneGraph,
  addAtom,
  addBondedAtom,
  connectOrCycleBond,
  replaceAtomElement,
  deleteAtom,
  saturateHydrogens,
  stripHydrogens,
  relaxGeometry,
  stampFunctionalGroup,
  condensePeptide,
  measureDistance,
  measureAngle,
  exportXYZ,
  analyzeMolecule,
  importFromAminoAcid,
  buildPresetMolecule,
  PRESET_GROUPS,
  PRESET_LIST,
  FUNCTIONAL_GROUPS,
} from './builderEngine.js';

const bridge = createBridge('../../');
mountAtlasNav(document.getElementById('atlasNav'), 'moleculeBuilder', bridge);

const state = {
  tool: 'add', // 'add' | 'stamp' | 'connect' | 'replace' | 'measure' | 'delete'
  activeElement: 'C',
  activeStamp: 'cf3',
  bondOrder: 1,
  renderStyle: 'ballStick', // 'ballStick' | 'vdw' | 'sticks' | 'charge'
  showDipole: false,
  selectedAtomId: null,
  connectFirstId: null,
  measureIds: [],
  autoOrbit: false,
  molName: 'Glycine',
  graph: null,
  history: [],
};

const params = new URLSearchParams(window.location.search);
if (params.has('elements')) {
  const syms = params.get('elements').split(',').map((s) => s.trim()).filter((s) => ELEMENT_BY_SYMBOL.has(s));
  if (syms.length) bridge.setElementPalette(syms);
}
if (params.has('addElement')) {
  const sym = params.get('addElement').trim();
  if (ELEMENT_BY_SYMBOL.has(sym)) {
    const pal = bridge.getElementPalette();
    if (!pal.includes(sym)) bridge.setElementPalette([...pal, sym]);
    state.activeElement = sym;
  }
}
if (params.has('importAminoAcid')) {
  const aa = AMINO_ACIDS.find((a) => a.id === params.get('importAminoAcid').trim());
  if (aa) {
    state.graph = importFromAminoAcid(aa);
    state.molName = aa.name;
    const pal = new Set(bridge.getElementPalette());
    Object.keys(aa.mol.counts).forEach((el) => pal.add(el));
    bridge.setElementPalette([...pal]);
  }
}
if (params.has('preset')) {
  const key = params.get('preset').trim();
  const match = PRESET_LIST.find((p) => p.key === key);
  if (match) {
    state.graph = buildPresetMolecule(match.key);
    state.molName = match.name.split(' (')[0];
  }
}
if (!state.graph) {
  state.graph = buildPresetMolecule('glycine');
}

// ─── DOM Refs ────────────────────────────────────────────────────────────────
const stageCanvas = document.getElementById('stage');
const labelLayer = document.getElementById('labelLayer');
const hoverTip = document.getElementById('hoverTip');
const modeHint = document.getElementById('modeHint');
const paletteGrid = document.getElementById('paletteGrid');
const stampGrid = document.getElementById('stampGrid');
const pickMoreLink = document.getElementById('pickMoreLink');
const renderStyleSelect = document.getElementById('renderStyleSelect');
const dipoleToggle = document.getElementById('dipoleToggle');
const presetSelect = document.getElementById('presetSelect');
const aaPresetSelect = document.getElementById('aaPresetSelect');
const saveNameInput = document.getElementById('saveNameInput');
const savedList = document.getElementById('savedList');
const drawerToggle = document.getElementById('drawerToggle');
const orbitToggle = document.getElementById('orbitToggle');
const resetCamBtn = document.getElementById('resetCamBtn');
const closeInspBtn = document.getElementById('closeInspBtn');
const inspBadges = document.getElementById('inspBadges');
const inspTitle = document.getElementById('inspTitle');
const inspFormula = document.getElementById('inspFormula');
const inspProps = document.getElementById('inspProps');
const measureBox = document.getElementById('measureBox');
const aaMatchContainer = document.getElementById('aaMatchContainer');
const elemBreakdown = document.getElementById('elemBreakdown');
const valenceDiag = document.getElementById('valenceDiag');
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

// ─── Three.js Stage ──────────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas: stageCanvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 3.2, 9.5);

const controls = new OrbitControls(camera, stageCanvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 2.5;
controls.maxDistance = 55;

scene.add(new THREE.HemisphereLight(0xeef6ff, 0x1e2846, 1.0));
const kL = new THREE.DirectionalLight(0xffffff, 1.55);
kL.position.set(10, 16, 12);
scene.add(kL);
const rL = new THREE.DirectionalLight(0x6ef3c4, 0.65);
rL.position.set(-10, -6, -10);
scene.add(rL);

const molGroup = new THREE.Group();
const overlayGroup = new THREE.Group();
scene.add(molGroup);
scene.add(overlayGroup);

const sphereGeo = new THREE.SphereGeometry(1, 26, 20);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 14, 1);
const selRingGeo = new THREE.RingGeometry(0.55, 0.68, 32);
const bondMat = new THREE.MeshStandardMaterial({ color: 0xc2cfe6, roughness: 0.38, metalness: 0.14 });
const selRingMat = new THREE.MeshBasicMaterial({ color: 0x6ef3c4, side: THREE.DoubleSide });
const selRing = new THREE.Mesh(selRingGeo, selRingMat);
selRing.visible = false;
scene.add(selRing);

let atomPickMeshes = [];
let labelNodes = [];
const upVec = new THREE.Vector3(0, 1, 0);

function pushHistory() {
  state.history.push(cloneGraph(state.graph));
  if (state.history.length > 30) state.history.shift();
}

function chargeToColor(q) {
  const t = Math.max(-1, Math.min(1, q * 2.2));
  const c = new THREE.Color(0xf0f4ff);
  if (t > 0) c.lerp(new THREE.Color(0x4d88ff), t);
  else c.lerp(new THREE.Color(0xff5268), -t);
  return c;
}

function rebuildMoleculeMesh({ refit = false } = {}) {
  while (molGroup.children.length > 0) {
    const c = molGroup.children[0];
    molGroup.remove(c);
    if (c.material && c.material !== bondMat) c.material.dispose();
  }
  while (overlayGroup.children.length > 0) {
    const c = overlayGroup.children[0];
    overlayGroup.remove(c);
    if (c.geometry) c.geometry.dispose();
    if (c.material) c.material.dispose();
  }
  labelLayer.innerHTML = '';
  atomPickMeshes = [];
  labelNodes = [];

  const g = state.graph;
  if (g.atoms.length === 0) {
    selRing.visible = false;
    return;
  }

  const analysis = analyzeMolecule(g, AMINO_ACIDS);
  let maxR = 2.2;
  const byId = new Map();

  for (const a of g.atoms) {
    byId.set(a.id, a);
    const info = ELEMENT_BY_SYMBOL.get(a.element);
    const baseCol = state.renderStyle === 'charge'
      ? chargeToColor(analysis.charges.get(a.id) ?? 0)
      : new THREE.Color(info ? info.cpk : 0x6ef3c4);

    let rad;
    if (state.renderStyle === 'vdw') {
      rad = a.element === 'H' ? 0.65 : Math.min(1.35, Math.max(0.85, (info?.radius ?? 0.76) * 1.25));
    } else if (state.renderStyle === 'sticks') {
      rad = a.element === 'H' ? 0.12 : 0.14;
    } else {
      rad = a.element === 'H' ? 0.24 : Math.min(0.56, Math.max(0.36, (info?.radius ?? 0.76) * 0.52));
    }

    const isHighlighted = a.id === state.selectedAtomId || a.id === state.connectFirstId || state.measureIds.includes(a.id);
    const mat = new THREE.MeshStandardMaterial({
      color: baseCol,
      emissive: isHighlighted ? 0x2a6f5e : 0x000000,
      roughness: state.renderStyle === 'vdw' ? 0.35 : 0.25,
      metalness: 0.14,
    });
    const m = new THREE.Mesh(sphereGeo, mat);
    m.position.set(a.pos[0], a.pos[1], a.pos[2]);
    m.scale.setScalar(rad);
    m.userData = { atom: a };
    molGroup.add(m);
    atomPickMeshes.push(m);
    maxR = Math.max(maxR, Math.hypot(...a.pos) + rad);

    if (a.element !== 'H' && state.renderStyle !== 'vdw') {
      const lbl = document.createElement('div');
      lbl.className = 'atom-label';
      lbl.textContent = a.element;
      labelLayer.appendChild(lbl);
      labelNodes.push({ el: lbl, pos: new THREE.Vector3(a.pos[0], a.pos[1] + rad + 0.22, a.pos[2]) });
    }
  }

  if (state.renderStyle !== 'vdw') {
    for (const b of g.bonds) {
      const a1 = byId.get(b.a);
      const a2 = byId.get(b.b);
      if (!a1 || !a2) continue;
      const pA = new THREE.Vector3(...a1.pos);
      const pB = new THREE.Vector3(...a2.pos);
      const diff = pB.clone().sub(pA);
      const len = diff.length();
      if (len < 1e-4) continue;
      const dir = diff.clone().normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(upVec, dir);
      const mid = pA.clone().add(pB).multiplyScalar(0.5);

      const perp = new THREE.Vector3(0, 0, 1);
      if (Math.abs(dir.dot(perp)) > 0.9) perp.set(1, 0, 0);
      perp.crossVectors(dir, perp).normalize();

      const count = b.order >= 2 ? b.order : 1;
      const step = count === 2 ? 0.11 : count === 3 ? 0.14 : 0;
      const thick = state.renderStyle === 'sticks' ? (count === 1 ? 0.115 : 0.07) : (count === 1 ? 0.095 : 0.06);
      for (let k = 0; k < count; k++) {
        const shift = count === 1 ? 0 : (k - (count - 1) / 2) * step;
        const cyl = new THREE.Mesh(cylGeo, bondMat);
        cyl.position.copy(mid).addScaledVector(perp, shift);
        cyl.quaternion.copy(quat);
        cyl.scale.set(thick, len, thick);
        molGroup.add(cyl);
      }
    }
  }

  // 3D Dipole Moment Arrow
  if (state.showDipole && analysis.dipole.magnitudeDebye > 0.05) {
    const dv = new THREE.Vector3(...analysis.dipole.vector).normalize();
    const len = Math.min(4.2, Math.max(1.4, analysis.dipole.magnitudeDebye * 0.65));
    const arrow = new THREE.ArrowHelper(dv, dv.clone().multiplyScalar(-len * 0.5), len, 0xffd166, 0.45, 0.25);
    overlayGroup.add(arrow);
  }

  // 3D Measurement Lines
  if (state.measureIds.length >= 2) {
    const pts = [];
    for (const id of state.measureIds) {
      const a = byId.get(id);
      if (a) pts.push(...a.pos);
    }
    if (pts.length >= 6) {
      const lGeo = new THREE.BufferGeometry();
      lGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      overlayGroup.add(new THREE.Line(lGeo, new THREE.LineBasicMaterial({ color: 0xffd166 })));
    }
  }

  if (refit) {
    const dist = Math.max(6.5, maxR * 2.6);
    camera.position.set(dist * 0.25, dist * 0.35, dist);
    controls.target.set(0, 0, 0);
    controls.update();
  }
}

// ─── Inspector & Palette UI ──────────────────────────────────────────────────
function updatePaletteUI() {
  const pal = bridge.getElementPalette();
  if (!pal.includes(state.activeElement)) state.activeElement = pal[0] || 'C';
  paletteGrid.innerHTML = '';
  pal.forEach((sym) => {
    const el = ELEMENT_BY_SYMBOL.get(sym);
    const hex = el ? `#${el.cpk.toString(16).padStart(6, '0')}` : '#6ef3c4';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'el-chip';
    btn.setAttribute('aria-pressed', String(state.activeElement === sym));
    btn.innerHTML = `<span class="el-dot" style="background:${hex}"></span><span>${sym}</span>`;
    btn.addEventListener('click', () => {
      state.activeElement = sym;
      updatePaletteUI();
    });
    paletteGrid.appendChild(btn);
  });
  pickMoreLink.href = bridge.urlFor('periodicTable', { elements: pal.join(',') });
}

function updateStampUI() {
  stampGrid.innerHTML = '';
  FUNCTIONAL_GROUPS.forEach((fg) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'el-chip';
    btn.title = fg.label;
    btn.setAttribute('aria-pressed', String(state.activeStamp === fg.key));
    btn.innerHTML = renderTex(fg.tex);
    btn.addEventListener('click', () => {
      state.activeStamp = fg.key;
      setTool('stamp');
      updateStampUI();
    });
    stampGrid.appendChild(btn);
  });
}

function updateMeasurementUI() {
  if (state.measureIds.length < 2) {
    measureBox.hidden = true;
    return;
  }
  measureBox.hidden = false;
  if (state.measureIds.length === 2) {
    const d = measureDistance(state.graph, state.measureIds[0], state.measureIds[1]);
    measureBox.innerHTML = renderTex(`d(\\#${state.measureIds[0]},\\;\\#${state.measureIds[1]}) = ${d}\\;\\text{\\AA}`);
  } else {
    const ang = measureAngle(state.graph, state.measureIds[0], state.measureIds[1], state.measureIds[2]);
    const d1 = measureDistance(state.graph, state.measureIds[0], state.measureIds[1]);
    const d2 = measureDistance(state.graph, state.measureIds[1], state.measureIds[2]);
    measureBox.innerHTML = renderTex(`\\theta = ${ang}^\\circ,\\quad d_{12}=${d1}\\;\\text{\\AA},\\;d_{23}=${d2}\\;\\text{\\AA}`);
  }
}

function updateInspector() {
  const info = analyzeMolecule(state.graph, AMINO_ACIDS);
  inspTitle.textContent = state.molName || 'Custom Molecule';
  inspFormula.innerHTML = renderFormula(info.formula);

  inspBadges.innerHTML = [
    `<span class="badge ${info.issues.length === 0 && info.atomCount > 0 ? 'is-good' : 'is-warn'}">${info.atomCount === 0 ? 'Empty' : info.issues.length === 0 ? 'Valid Valences' : `${info.issues.length} Open / Hypervalent`}</span>`,
    info.rings > 0 ? `<span class="badge">${info.rings} Ring${info.rings > 1 ? 's' : ''}</span>` : '',
    info.atomCount > 0 ? `<span class="badge ${info.lipinskiPass ? 'is-good' : 'is-gold'}">${info.lipinskiPass ? 'Lipinski Ro5 Pass' : 'Ro5 Exceeded'}</span>` : '',
  ].filter(Boolean).join('');

  inspProps.innerHTML = [
    ['Exact Mass', `${info.mw.toFixed(2)} Da`],
    ['Dipole Moment', renderTex(`|\\vec{\\mu}| = ${info.dipole.magnitudeDebye.toFixed(2)}\\;\\mathrm{D}`)],
    ['HBD / HBA', `${info.hbd} / ${info.hba}`],
    ['Est. TPSA', renderTex(`${info.tpsa}\\;\\text{\\AA}^2`)],
  ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${l}</div><div class="prop-val">${v}</div></div>`).join('');

  updateMeasurementUI();

  if (info.aaMatches.length > 0) {
    const first = info.aaMatches[0];
    const names = info.aaMatches.slice(0, 3).map((m) => m.name).join(', ') + (info.aaMatches.length > 3 ? ` (+${info.aaMatches.length - 3})` : '');
    aaMatchContainer.innerHTML = `
      <div class="aa-match-box">
        <strong style="font-size:0.81rem; color:var(--accent);">Matches Amino Acid Formula!</strong>
        <span style="font-size:0.77rem; color:var(--ink);">${names}</span>
        <a class="icon-btn primary" href="${bridge.urlFor('aminoAcids', { aminoAcid: first.id })}" style="justify-content:center;">Inspect ${first.name} in Amino Acid Atlas →</a>
        <a class="icon-btn" href="${bridge.urlFor('genetics', { appendAa: first.id })}" style="justify-content:center;">Fold ${first.name} in Genetics &amp; Peptides →</a>
      </div>`;
  } else {
    aaMatchContainer.innerHTML = '';
  }

  elemBreakdown.innerHTML = '';
  Object.entries(info.counts).forEach(([sym, count]) => {
    const el = ELEMENT_BY_SYMBOL.get(sym);
    const hex = el ? `#${el.cpk.toString(16).padStart(6, '0')}` : '#6ef3c4';
    const a = document.createElement('a');
    a.className = 'el-chip';
    a.href = bridge.urlFor('periodicTable', { z: el?.z || 6 });
    a.title = `Inspect ${el?.name || sym} in Periodic Table`;
    a.innerHTML = `<span class="el-dot" style="background:${hex}"></span><span>${renderTex(`\\mathrm{${sym}}_{${count}}`)}</span>`;
    elemBreakdown.appendChild(a);
  });

  valenceDiag.textContent = info.issues.length === 0
    ? 'All atoms satisfy standard neutral covalent valences.'
    : info.issues.slice(0, 5).join(' · ') + (info.issues.length > 5 ? ` (+${info.issues.length - 5} more)` : '');

  inspActions.innerHTML = '';
  const syms = Object.keys(info.counts).filter((s) => s !== 'C' && s !== 'H');
  const focusSym = syms[0] || 'C';
  const ptLink = document.createElement('a');
  ptLink.className = 'icon-btn';
  ptLink.href = bridge.urlFor('periodicTable', { elements: Object.keys(info.counts).join(','), z: ELEMENT_BY_SYMBOL.get(focusSym)?.z || 6 });
  ptLink.textContent = 'View Elements in Periodic Table →';
  inspActions.appendChild(ptLink);

  const qmPreset = (info.counts.C || 0) >= 5 ? 'benzene' : state.graph.bonds.some((b) => b.order >= 2) ? 'formaldehyde' : 'methane';
  const qmLink = document.createElement('a');
  qmLink.className = 'icon-btn';
  qmLink.href = bridge.urlFor('quantumMechanics', { mode: qmPreset === 'benzene' ? 'mo' : 'hybrid', preset: qmPreset });
  qmLink.textContent = 'Inspect Hybridization & MOs →';
  inspActions.appendChild(qmLink);

  if (info.counts.H && info.counts.O) {
    const iceLink = document.createElement('a');
    iceLink.className = 'icon-btn';
    iceLink.href = bridge.urlFor('iceLab');
    iceLink.textContent = 'Explore H₂O Snowflakes & Ice Lab →';
    inspActions.appendChild(iceLink);
  }

  if (syms.some((s) => ELEMENT_BY_SYMBOL.get(s)?.in500AminoAcids)) {
    const aaEl = syms.find((s) => ELEMENT_BY_SYMBOL.get(s)?.in500AminoAcids) || 'C';
    const aaLink = document.createElement('a');
    aaLink.className = 'icon-btn';
    aaLink.href = bridge.urlFor('aminoAcids', { element: aaEl });
    aaLink.textContent = `Explore ${aaEl} Amino Acids →`;
    inspActions.appendChild(aaLink);
  }
}

function updateSavedList() {
  const list = bridge.getCustomMolecules();
  savedList.innerHTML = list.length === 0
    ? '<li style="font-size:0.75rem; color:var(--muted);">No saved molecules yet.</li>'
    : list.map((m) => `<li><button type="button" class="saved-btn" data-id="${m.id}"><span>${m.name}</span><span style="color:var(--muted)">${renderFormula(m.formula)}</span></button></li>`).join('');
  savedList.querySelectorAll('.saved-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rec = bridge.getCustomMolecules().find((x) => x.id === btn.dataset.id);
      if (!rec) return;
      pushHistory();
      state.graph = {
        nextId: Math.max(1, ...rec.atoms.map((a) => a.id + 1)),
        atoms: rec.atoms.map((a) => ({ ...a, pos: [...a.pos] })),
        bonds: rec.bonds.map((b) => ({ ...b })),
      };
      state.molName = rec.name;
      rebuildMoleculeMesh({ refit: true });
      updateInspector();
    });
  });
}

// ─── Tool & Control Listeners ────────────────────────────────────────────────
const toolHints = {
  add: 'Click an atom to attach & bond from your Element Palette',
  stamp: 'Click any atom to stamp the selected functional group in 3D',
  connect: 'Click two atoms sequentially to create or cycle Single / Double / Triple bonds',
  replace: 'Click any atom to transmute it into your active Element Palette atom',
  measure: 'Click 2 atoms for bond distance (Å) or 3 atoms for bond angle (°)',
  delete: 'Click any atom to remove it and its attached bonds',
};

function setTool(tool) {
  state.tool = tool;
  state.connectFirstId = null;
  if (tool !== 'measure') state.measureIds = [];
  document.querySelectorAll('.scope-btn[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === tool)));
  modeHint.textContent = toolHints[tool];
  rebuildMoleculeMesh();
  updateMeasurementUI();
}

document.querySelectorAll('.scope-btn[data-tool]').forEach((btn) => {
  btn.addEventListener('click', () => setTool(btn.dataset.tool));
});

document.querySelectorAll('.seg-btn[data-order]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.bondOrder = Number(btn.dataset.order);
    document.querySelectorAll('.seg-btn[data-order]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
  });
});

renderStyleSelect.addEventListener('change', () => {
  state.renderStyle = renderStyleSelect.value;
  rebuildMoleculeMesh();
});
dipoleToggle.addEventListener('change', () => {
  state.showDipole = dipoleToggle.checked;
  rebuildMoleculeMesh();
});

document.getElementById('fillHBtn').addEventListener('click', () => {
  pushHistory(); saturateHydrogens(state.graph); relaxGeometry(state.graph, 35); rebuildMoleculeMesh(); updateInspector();
});
document.getElementById('stripHBtn').addEventListener('click', () => {
  pushHistory(); stripHydrogens(state.graph); rebuildMoleculeMesh(); updateInspector();
});
document.getElementById('relaxBtn').addEventListener('click', () => {
  pushHistory(); relaxGeometry(state.graph, 60); rebuildMoleculeMesh(); updateInspector();
});
document.getElementById('undoBtn').addEventListener('click', () => {
  const prev = state.history.pop();
  if (!prev) return;
  state.graph = prev; state.connectFirstId = null; state.measureIds = [];
  rebuildMoleculeMesh(); updateInspector();
});
document.getElementById('clearBtn').addEventListener('click', () => {
  pushHistory(); state.graph = createMoleculeGraph(); state.molName = 'Custom Molecule';
  state.selectedAtomId = null; state.connectFirstId = null; state.measureIds = [];
  rebuildMoleculeMesh(); updateInspector();
});

// Populate 24 Presets with <optgroup>
PRESET_GROUPS.forEach((grp) => {
  const og = document.createElement('optgroup');
  og.label = grp.label;
  grp.items.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.key;
    opt.textContent = p.name;
    og.appendChild(opt);
  });
  presetSelect.appendChild(og);
});
presetSelect.addEventListener('change', () => {
  pushHistory();
  state.graph = buildPresetMolecule(presetSelect.value);
  state.molName = PRESET_LIST.find((p) => p.key === presetSelect.value)?.name.split(' (')[0] || 'Molecule';
  state.selectedAtomId = null; state.measureIds = [];
  rebuildMoleculeMesh({ refit: true });
  updateInspector();
});

const sortedAAs = [...AMINO_ACIDS].sort((a, b) => Number(b.isProteinogenic) - Number(a.isProteinogenic) || a.name.localeCompare(b.name));
sortedAAs.forEach((aa) => {
  const opt = document.createElement('option');
  opt.value = aa.id;
  opt.textContent = `${aa.isProteinogenic ? '★ ' : ''}${aa.name} (${aa.formula})`;
  aaPresetSelect.appendChild(opt);
});
aaPresetSelect.value = 'ala';

function loadSelectedAA(condense = false) {
  const aa = AMINO_ACIDS.find((x) => x.id === aaPresetSelect.value);
  if (!aa) return;
  pushHistory();
  if (condense && state.graph.atoms.length > 0) {
    condensePeptide(state.graph, aa);
    state.molName = `${state.molName}–${aa.code3 || aa.name}`;
    announce(`Condensed ${aa.name} via peptide bond (-H2O).`);
  } else {
    state.graph = importFromAminoAcid(aa);
    state.molName = aa.name;
  }
  const pal = new Set(bridge.getElementPalette());
  Object.keys(aa.mol.counts).forEach((el) => pal.add(el));
  bridge.setElementPalette([...pal]);
  updatePaletteUI();
  rebuildMoleculeMesh({ refit: true });
  updateInspector();
}
document.getElementById('importAABtn').addEventListener('click', () => loadSelectedAA(false));
document.getElementById('condenseAABtn').addEventListener('click', () => loadSelectedAA(true));

document.getElementById('saveMolBtn').addEventListener('click', () => {
  const info = analyzeMolecule(state.graph, AMINO_ACIDS);
  if (info.atomCount === 0) return;
  const name = saveNameInput.value.trim() || state.molName || info.formula;
  state.molName = name;
  bridge.saveCustomMolecule({
    id: `mol_${Date.now()}`, name, formula: info.formula, mw: info.mw,
    atoms: state.graph.atoms, bonds: state.graph.bonds,
  });
  saveNameInput.value = '';
  updateSavedList();
  updateInspector();
  announce(`Saved ${name} to workspace.`);
});

document.getElementById('copyXyzBtn').addEventListener('click', async () => {
  const xyz = exportXYZ(state.graph, state.molName);
  try {
    await navigator.clipboard.writeText(xyz);
    announce(`Copied ${state.graph.atoms.length}-atom XYZ coordinates to clipboard.`);
  } catch {
    announce('Clipboard unavailable; XYZ export ready.');
  }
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
resetCamBtn.addEventListener('click', () => rebuildMoleculeMesh({ refit: true }));

// ─── Raycasting & Canvas Interaction ─────────────────────────────────────────
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = null;

function pickAtom(clientX, clientY) {
  const rect = stageCanvas.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(atomPickMeshes, false);
  return hits.length > 0 ? hits[0].object.userData.atom : null;
}

stageCanvas.addEventListener('pointermove', (e) => {
  const atom = pickAtom(e.clientX, e.clientY);
  if (atom) {
    const el = ELEMENT_BY_SYMBOL.get(atom.element);
    stageCanvas.style.cursor = 'pointer';
    hoverTip.hidden = false;
    hoverTip.style.left = `${Math.min(window.innerWidth - 260, e.clientX + 14)}px`;
    hoverTip.style.top = `${Math.min(window.innerHeight - 90, e.clientY + 14)}px`;
    hoverTip.innerHTML = `<strong>${el ? el.name : atom.element} (${atom.element}#${atom.id})</strong><span>Click to ${state.tool === 'add' ? `bond ${state.activeElement}` : state.tool}</span>`;
  } else {
    stageCanvas.style.cursor = 'grab';
    hoverTip.hidden = true;
  }
});

stageCanvas.addEventListener('pointerdown', (e) => { downPos = [e.clientX, e.clientY]; });
stageCanvas.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const dist = Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]);
  downPos = null;
  if (dist > 5) return;

  const atom = pickAtom(e.clientX, e.clientY);
  if (!atom) {
    if (state.graph.atoms.length === 0 && state.tool === 'add') {
      pushHistory();
      state.selectedAtomId = addAtom(state.graph, state.activeElement, [0, 0, 0]);
      state.molName = 'Custom Molecule';
      rebuildMoleculeMesh({ refit: true });
      updateInspector();
    }
    return;
  }

  if (state.tool === 'measure') {
    if (state.measureIds.length >= 3) state.measureIds = [];
    if (!state.measureIds.includes(atom.id)) state.measureIds.push(atom.id);
    state.selectedAtomId = atom.id;
    rebuildMoleculeMesh();
    updateMeasurementUI();
    return;
  }

  pushHistory();
  if (state.tool === 'add') {
    const newId = addBondedAtom(state.graph, atom.id, state.activeElement, state.bondOrder);
    relaxGeometry(state.graph, 20);
    state.selectedAtomId = newId;
    state.molName = 'Custom Molecule';
  } else if (state.tool === 'stamp') {
    stampFunctionalGroup(state.graph, atom.id, state.activeStamp);
    state.selectedAtomId = atom.id;
    state.molName = 'Custom Molecule';
  } else if (state.tool === 'connect') {
    if (state.connectFirstId == null) {
      state.connectFirstId = atom.id;
      state.selectedAtomId = atom.id;
    } else {
      connectOrCycleBond(state.graph, state.connectFirstId, atom.id);
      relaxGeometry(state.graph, 20);
      state.connectFirstId = null;
      state.selectedAtomId = atom.id;
      state.molName = 'Custom Molecule';
    }
  } else if (state.tool === 'replace') {
    replaceAtomElement(state.graph, atom.id, state.activeElement);
    relaxGeometry(state.graph, 20);
    state.selectedAtomId = atom.id;
    state.molName = 'Custom Molecule';
  } else if (state.tool === 'delete') {
    deleteAtom(state.graph, atom.id);
    if (state.selectedAtomId === atom.id) state.selectedAtomId = null;
    state.molName = 'Custom Molecule';
  }

  rebuildMoleculeMesh();
  updateInspector();
});

window.addEventListener('keydown', (e) => {
  if (e.target.matches('input, select, textarea')) return;
  if (e.key === 'r' || e.key === 'R') rebuildMoleculeMesh({ refit: true });
  else if (e.key === ' ') { e.preventDefault(); orbitToggle.click(); }
});
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

bridge.onWorkspaceSync(() => { updatePaletteUI(); updateSavedList(); });

// ─── Animation Loop ──────────────────────────────────────────────────────────
const projVec = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  controls.update();

  const selId = state.connectFirstId ?? state.selectedAtomId;
  const selAtom = selId != null ? state.graph.atoms.find((a) => a.id === selId) : null;
  if (selAtom) {
    selRing.visible = true;
    selRing.position.set(...selAtom.pos);
    selRing.lookAt(camera.position);
  } else {
    selRing.visible = false;
  }

  const w = window.innerWidth;
  const h = window.innerHeight;
  for (const ln of labelNodes) {
    projVec.copy(ln.pos).project(camera);
    if (projVec.z > 1 || projVec.z < -1) { ln.el.style.display = 'none'; continue; }
    const sx = (projVec.x * 0.5 + 0.5) * w;
    const sy = (-projVec.y * 0.5 + 0.5) * h;
    ln.el.style.display = '';
    ln.el.style.transform = `translate(-50%, -50%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
  }

  renderer.render(scene, camera);
}

// ─── Boot ────────────────────────────────────────────────────────────────────
renderer.setSize(window.innerWidth, window.innerHeight, false);
updatePaletteUI();
updateStampUI();
updateSavedList();
rebuildMoleculeMesh({ refit: true });
updateInspector();
animate();
