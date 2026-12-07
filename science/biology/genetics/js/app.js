import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ELEMENT_BY_SYMBOL } from '../../../shared/elementsData.js';
import { createBridge, mountAtlasNav } from '../../../shared/matterBridge.js';
import { renderTex, renderFormula } from '../../../shared/latex.js';
import {
  ALL_AMINO_ACIDS,
  AA_BY_ID,
  EXPANDED_CODE_CANDIDATES,
  BASE_COLORS,
  BASE_PAIRS,
  GENE_PRESETS,
  SECONDARY_ANGLES,
  sanitizeDna,
  transcribeDnaToRna,
  translateRna,
  classifyMutation,
  createDihedralsForMotif,
  buildPeptide3D,
  evaluatePeptideEnergy,
  stepFoldingDihedrals,
} from './geneticsEngine.js';

const bridge = createBridge('../../');
mountAtlasNav(document.getElementById('atlasNav'), 'genetics', bridge);

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function renderInlineMath(text) {
  if (!text) return '';
  return String(text).replace(/\$([^$]+)\$/g, (_, tex) => renderTex(tex));
}

function hydrateStaticMath() {
  document.querySelectorAll('.drawer label, .drawer .section-title, .slider-head span').forEach((el) => {
    if (el.textContent.includes('$')) {
      el.innerHTML = renderInlineMath(el.textContent);
    }
  });
}

// ─── State & URL Deep-Linking ────────────────────────────────────────────────
const initialPreset = GENE_PRESETS[0];
const state = {
  mode: 'dna', // 'dna' | 'codon' | 'fold' | 'mutation'
  presetKey: initialPreset.key,
  wtDna: initialPreset.dna,
  dna: initialPreset.dna,
  amberAaId: null,
  opalAaId: null,
  appendedAaIds: [], // Extra synthetic/canonical residues appended from 500-AA Atlas
  selectedCodonIdx: 0,
  selectedBaseIdx: 0,
  motif: initialPreset.motif || 'alpha',
  dihedrals: [],
  isFolding: false,
  colorMode: 'hydropathy',
  autoOrbit: !prefersReducedMotion,
};

const params = new URLSearchParams(window.location.search);
if (params.has('preset')) {
  const found = GENE_PRESETS.find((p) => p.key === params.get('preset').trim());
  if (found) {
    state.presetKey = found.key;
    state.wtDna = found.dna;
    state.dna = found.dna;
    state.amberAaId = found.amberAaId || null;
    state.opalAaId = found.opalAaId || null;
    state.motif = found.motif || 'alpha';
  }
}
if (params.has('dna')) {
  const s = sanitizeDna(params.get('dna'));
  if (s.length >= 3) {
    state.dna = s;
    state.wtDna = s;
  }
}
if (params.has('mode') && ['dna', 'codon', 'fold', 'mutation'].includes(params.get('mode'))) {
  state.mode = params.get('mode');
}
if (params.has('appendAa')) {
  const aaId = params.get('appendAa').trim();
  const aa = AA_BY_ID.get(aaId);
  if (aa) {
    state.appendedAaIds.push(aa.id);
    if (!params.has('mode')) state.mode = 'fold';
  }
}

// ─── DOM Refs ────────────────────────────────────────────────────────────────
const stageCanvas = document.getElementById('stage');
const labelLayer = document.getElementById('labelLayer');
const hoverTip = document.getElementById('hoverTip');
const modeSubtitle = document.getElementById('modeSubtitle');
const scopeBtns = [...document.querySelectorAll('.scope-btn')];

const presetSelect = document.getElementById('presetSelect');
const dnaInput = document.getElementById('dnaInput');
const resetWtBtn = document.getElementById('resetWtBtn');
const codonStrip = document.getElementById('codonStrip');
const amberSelect = document.getElementById('amberSelect');
const opalSelect = document.getElementById('opalSelect');
const aaAppendSelect = document.getElementById('aaAppendSelect');
const appendAaBtn = document.getElementById('appendAaBtn');

const motifButtons = document.getElementById('motifButtons');
const foldToggleBtn = document.getElementById('foldToggleBtn');
const stepFoldBtn = document.getElementById('stepFoldBtn');
const colorModeSelect = document.getElementById('colorModeSelect');
const phiSlider = document.getElementById('phiSlider');
const phiVal = document.getElementById('phiVal');
const psiSlider = document.getElementById('psiSlider');
const psiVal = document.getElementById('psiVal');

const mutationControls = document.getElementById('mutationControls');
const sickleMutBtn = document.getElementById('sickleMutBtn');
const pointMutBtn = document.getElementById('pointMutBtn');

const drawerToggle = document.getElementById('drawerToggle');
const orbitToggle = document.getElementById('orbitToggle');
const resetCamBtn = document.getElementById('resetCamBtn');
const closeInspBtn = document.getElementById('closeInspBtn');

const inspBadges = document.getElementById('inspBadges');
const inspTitle = document.getElementById('inspTitle');
const inspSub = document.getElementById('inspSub');
const bioPlotCanvas = document.getElementById('bioPlotCanvas');
const plotTag = document.getElementById('plotTag');
const inspEqBox = document.getElementById('inspEqBox');
const inspProps = document.getElementById('inspProps');
const inspNote = document.getElementById('inspNote');
const inspActions = document.getElementById('inspActions');
const liveAnnouncer = document.getElementById('liveAnnouncer');

function announce(msg) { liveAnnouncer.textContent = msg; }

// ─── Derived Translation Helper ──────────────────────────────────────────────
function getTranslation() {
  const { codingDna, templateDna, mrna } = transcribeDnaToRna(state.dna);
  const tr = translateRna(mrna, { amberAaId: state.amberAaId, opalAaId: state.opalAaId });
  const extraResidues = state.appendedAaIds
    .map((id, i) => {
      const aa = AA_BY_ID.get(id);
      return aa ? { aa, codon: '500-AA', dnaCodon: '—', index: tr.residues.length + i, isReassigned: true } : null;
    })
    .filter(Boolean);
  const allResidues = [...tr.residues, ...extraResidues];

  if (state.dihedrals.length !== allResidues.length) {
    state.dihedrals = createDihedralsForMotif(allResidues.length, state.motif);
  }
  if (state.selectedCodonIdx >= Math.max(1, allResidues.length)) {
    state.selectedCodonIdx = Math.max(0, allResidues.length - 1);
  }
  return { codingDna, templateDna, mrna, codons: tr.codons, residues: allResidues, stoppedAt: tr.stoppedAt };
}

function syncBridgeChain(residues) {
  bridge.setPeptideChain(
    residues.map((r) => ({ aaId: r.aa.id, code3: r.aa.code3, code1: r.aa.code1 || 'X', name: r.aa.name, codon: r.codon }))
  );
  bridge.setGeneticSettings({ dna: state.dna, amberAaId: state.amberAaId, opalAaId: state.opalAaId });
}

function residueColorHex(aa, colorMode = state.colorMode) {
  if (colorMode === 'charge') {
    if (aa.charge >= 0.75) return '#5ca9ff';
    if (aa.charge <= -0.5) return '#ff6b8b';
    if (Math.abs(aa.charge) > 0.05) return '#ffd166';
    return '#6ef3c4';
  }
  if (colorMode === 'origin') {
    if (aa.originGroup === 'canonical') return '#6ef3c4';
    if (aa.originGroup === 'rareEncoded') return '#ffd166';
    return '#f39bd2';
  }
  // Hydropathy
  if (aa.hydropathy >= 2.5) return '#ff9f59';
  if (aa.hydropathy >= 0.5) return '#ffd166';
  if (aa.hydropathy > -1.5) return '#6ef3c4';
  return '#5ca9ff';
}

// ─── Three.js Stage Setup ────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas: stageCanvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(0, 4, 24);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.autoRotate = state.autoOrbit;
controls.autoRotateSpeed = 0.45;
orbitToggle.setAttribute('aria-pressed', String(state.autoOrbit));

scene.add(new THREE.AmbientLight(0xdce7ff, 0.78));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
keyLight.position.set(14, 18, 16);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x8ab4ff, 0.65);
rimLight.position.set(-14, -10, -12);
scene.add(rimLight);

const stageGroup = new THREE.Group();
scene.add(stageGroup);

let pickMeshes = [];
let labelNodes = [];
let cameraFly = null;
let animRibosomeRing = null;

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

function addCylinderBetween(parent, pA, pB, radius, colorHex, opacity = 1) {
  const vA = new THREE.Vector3(...pA);
  const vB = new THREE.Vector3(...pB);
  const dir = new THREE.Vector3().subVectors(vB, vA);
  const len = dir.length();
  if (len < 1e-4) return null;
  const geo = new THREE.CylinderGeometry(radius, radius, len, 10);
  const mat = opacity < 1
    ? new THREE.MeshStandardMaterial({ color: colorHex, transparent: true, opacity, roughness: 0.3 })
    : new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, metalness: 0.12 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(vA).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
  return mesh;
}

function buildDnaScene(tr) {
  const seq = tr.codingDna.slice(0, 39); // Display up to 13 codons cleanly
  const n = seq.length;
  if (n === 0) return;

  const helixRadius = 2.9;
  const risePerBp = 0.85;
  const twistPerBp = (34.3 * Math.PI) / 180;
  const strandPtsA = [];
  const strandPtsB = [];

  for (let i = 0; i < n; i++) {
    const b1 = seq[i];
    const b2 = BASE_PAIRS[b1] || 'A';
    const y = (i - (n - 1) * 0.5) * risePerBp;
    const ang = i * twistPerBp;
    const ax = Math.cos(ang) * helixRadius;
    const az = Math.sin(ang) * helixRadius;
    const bx = Math.cos(ang + Math.PI) * helixRadius;
    const bz = Math.sin(ang + Math.PI) * helixRadius;
    strandPtsA.push(new THREE.Vector3(ax, y, az));
    strandPtsB.push(new THREE.Vector3(bx, y, bz));

    const codonIdx = Math.floor(i / 3);
    const isActiveCodon = codonIdx === state.selectedCodonIdx;

    // Two half-rungs meeting at hydrogen bonds
    const mA = addCylinderBetween(stageGroup, [ax, y, az], [ax * 0.15, y, az * 0.15], isActiveCodon ? 0.17 : 0.12, BASE_COLORS[b1]);
    const mB = addCylinderBetween(stageGroup, [bx, y, bz], [bx * 0.15, y, bz * 0.15], isActiveCodon ? 0.17 : 0.12, BASE_COLORS[b2]);
    if (mA) {
      mA.userData = { kind: 'base', baseIdx: i, codonIdx, base: b1, pair: b2 };
      pickMeshes.push(mA);
    }
    if (mB) {
      mB.userData = { kind: 'base', baseIdx: i, codonIdx, base: b2, pair: b1 };
      pickMeshes.push(mB);
    }

    // Hydrogen bonds in center gap (2 for A=T, 3 for G=C)
    const hCount = (b1 === 'G' || b1 === 'C') ? 3 : 2;
    for (let h = 0; h < hCount; h++) {
      const off = (h - (hCount - 1) * 0.5) * 0.18;
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 8, 6),
        new THREE.MeshBasicMaterial({ color: isActiveCodon ? 0xffffff : 0x8ab4ff })
      );
      dot.position.set(off * 0.5, y, off * 0.5);
      stageGroup.add(dot);
    }

    // Sugar-phosphate node spheres
    const pMat = new THREE.MeshStandardMaterial({ color: isActiveCodon ? 0xffd166 : 0x8ab4ff, roughness: 0.3 });
    const sA = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), pMat);
    sA.position.set(ax, y, az);
    const sB = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), pMat.clone());
    sB.position.set(bx, y, bz);
    stageGroup.add(sA, sB);

    if (i % 3 === 1 && codonIdx < tr.codons.length) {
      const cod = tr.codons[codonIdx];
      const lbl = document.createElement('button');
      lbl.type = 'button';
      lbl.className = 'mol-label' + (isActiveCodon ? ' is-selected' : '');
      lbl.innerHTML = `${cod.rna} → ${cod.aa ? cod.aa.code3 : 'STOP'}`;
      lbl.addEventListener('click', () => {
        state.selectedCodonIdx = codonIdx;
        state.selectedBaseIdx = i;
        updateInspector();
        rebuildStage();
      });
      labelLayer.appendChild(lbl);
      labelNodes.push({ el: lbl, posFn: () => new THREE.Vector3(ax * 1.35, y, az * 1.35) });
    }
  }

  if (strandPtsA.length >= 2) {
    const cA = new THREE.CatmullRomCurve3(strandPtsA);
    const cB = new THREE.CatmullRomCurve3(strandPtsB);
    stageGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cA, n * 6, 0.14, 10, false), new THREE.MeshStandardMaterial({ color: 0x6ef3c4, roughness: 0.3 })));
    stageGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cB, n * 6, 0.14, 10, false), new THREE.MeshStandardMaterial({ color: 0x5ca9ff, roughness: 0.3 })));
  }
}

function buildCodonStageScene(tr) {
  // Interactive 3D Ribosome Translating mRNA into Nascent Peptide Ribbon
  const codons = tr.codons.slice(0, 18);
  const mrnaPts = [];
  const activeIdx = Math.min(state.selectedCodonIdx, Math.max(0, codons.length - 1));

  codons.forEach((cod, ci) => {
    const x = (ci - activeIdx) * 2.2;
    for (let b = 0; b < 3; b++) {
      const bx = x + (b - 1) * 0.58;
      const by = Math.sin((ci * 3 + b) * 0.4) * 0.25 - 1.5;
      mrnaPts.push(new THREE.Vector3(bx, by, 0));

      const base = cod.rna[b];
      const col = new THREE.Color(BASE_COLORS[base] || '#ffffff');
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(ci === activeIdx ? 0.24 : 0.17, 14, 10),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: ci === activeIdx ? 0.55 : 0.15 })
      );
      sphere.position.set(bx, by, 0);
      sphere.userData = { kind: 'codon', codonIdx: ci };
      stageGroup.add(sphere);
      pickMeshes.push(sphere);
    }

    const lbl = document.createElement('button');
    lbl.type = 'button';
    lbl.className = 'mol-label' + (ci === activeIdx ? ' is-selected' : '') + (cod.isReassigned ? ' is-synthetic' : '');
    lbl.textContent = `${cod.rna} · ${cod.aa ? cod.aa.code3 : 'STOP'}`;
    lbl.addEventListener('click', () => {
      state.selectedCodonIdx = ci;
      updateInspector();
      rebuildStage();
    });
    labelLayer.appendChild(lbl);
    labelNodes.push({ el: lbl, posFn: () => new THREE.Vector3(x, -2.55, 0) });
  });

  if (mrnaPts.length >= 2) {
    const c = new THREE.CatmullRomCurve3(mrnaPts);
    stageGroup.add(new THREE.Mesh(new THREE.TubeGeometry(c, mrnaPts.length * 4, 0.06, 8, false), new THREE.MeshStandardMaterial({ color: 0xf39bd2 })));
  }

  // Stylized Ribosome Subunit Rings surrounding active codon at x=0
  animRibosomeRing = new THREE.Group();
  const largeSub = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.35, 14, 42),
    new THREE.MeshPhysicalMaterial({ color: 0x8ab4ff, transparent: true, opacity: 0.28, roughness: 0.2 })
  );
  largeSub.rotation.y = Math.PI / 2;
  const smallSub = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.22, 12, 36),
    new THREE.MeshBasicMaterial({ color: 0x6ef3c4, wireframe: true, transparent: true, opacity: 0.32 })
  );
  smallSub.position.y = -1.2;
  smallSub.rotation.y = Math.PI / 2;
  animRibosomeRing.add(largeSub, smallSub);
  stageGroup.add(animRibosomeRing);

  // Nascent polypeptide chain emerging upward out of the ribosome tunnel
  const pepPts = [];
  const prefix = tr.residues.slice(0, activeIdx + 1);
  prefix.forEach((res, i) => {
    const distFromExit = prefix.length - 1 - i;
    const py = 0.6 + distFromExit * 0.72;
    const px = Math.sin(distFromExit * 0.85) * 0.9 - distFromExit * 0.25;
    const pz = Math.cos(distFromExit * 0.85) * 0.9;
    pepPts.push(new THREE.Vector3(px, py, pz));

    const rCol = new THREE.Color(residueColorHex(res.aa));
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(0.28 + Math.min(0.18, (res.aa.mw - 75) / 800), 18, 14),
      new THREE.MeshStandardMaterial({ color: rCol, emissive: rCol, emissiveIntensity: i === activeIdx ? 0.5 : 0.16 })
    );
    bead.position.set(px, py, pz);
    stageGroup.add(bead);
  });
  if (pepPts.length >= 2) {
    const pCurve = new THREE.CatmullRomCurve3(pepPts);
    stageGroup.add(new THREE.Mesh(new THREE.TubeGeometry(pCurve, pepPts.length * 8, 0.11, 10, false), new THREE.MeshStandardMaterial({ color: 0xdbe5ff, roughness: 0.25 })));
  }
}

function drawPeptideModel(residues, dihedrals, { opacity = 1.0, offset = [0, 0, 0], highlightIdx = -1, interactive = true } = {}) {
  const geom = buildPeptide3D(residues, dihedrals);
  const coords = geom.residues;
  const metrics = evaluatePeptideEnergy(residues, coords, dihedrals);
  if (coords.length === 0) return { metrics, coords };

  const grp = new THREE.Group();
  grp.position.set(...offset);
  stageGroup.add(grp);

  // Smooth C_alpha backbone ribbon spline
  if (coords.length >= 2) {
    const caCurve = new THREE.CatmullRomCurve3(coords.map((c) => new THREE.Vector3(...c.CA)));
    const ribbonMat = opacity < 1
      ? new THREE.MeshStandardMaterial({ color: 0x7c8db5, transparent: true, opacity, roughness: 0.4 })
      : new THREE.MeshStandardMaterial({ color: 0xd8e4ff, roughness: 0.25, metalness: 0.15 });
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(caCurve, coords.length * 10, opacity < 1 ? 0.14 : 0.22, 12, false), ribbonMat));
  }

  coords.forEach((r, idx) => {
    const colHex = residueColorHex(r.aa);
    const isSel = idx === state.selectedCodonIdx && interactive;
    const isDiff = idx === highlightIdx;
    const rad = 0.28 + Math.min(0.28, Math.max(0, (r.aa.mw - 75) / 650));

    // Side-chain bond & globular sidechain sphere
    addCylinderBetween(grp, r.CA, r.CB, opacity < 1 ? 0.05 : 0.085, colHex, opacity);

    const sideMat = opacity < 1
      ? new THREE.MeshStandardMaterial({ color: colHex, transparent: true, opacity, roughness: 0.3 })
      : new THREE.MeshStandardMaterial({
          color: colHex,
          emissive: colHex,
          emissiveIntensity: isSel || isDiff ? 0.5 : 0.18,
          roughness: 0.22,
        });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(rad, 18, 14), sideMat);
    sphere.position.set(...r.CB);
    grp.add(sphere);

    if (interactive) {
      sphere.userData = { kind: 'residue', codonIdx: idx, aa: r.aa };
      pickMeshes.push(sphere);
    }

    // Highlight halo for selected residue, synthetic 500-AA residue, or mutated position
    if ((isSel || isDiff || !r.aa.isCanonical) && opacity >= 1) {
      const ringCol = isDiff ? 0xff6b8b : isSel ? 0x6ef3c4 : 0xf39bd2;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(rad + 0.18, 0.032, 8, 28),
        new THREE.MeshBasicMaterial({ color: ringCol })
      );
      ring.position.set(...r.CB);
      ring.rotation.x = Math.PI / 2.4;
      grp.add(ring);
    }

    // Carbonyl oxygen subtle red dot
    if (opacity >= 1) {
      addCylinderBetween(grp, r.C, r.O, 0.045, 0xff5268, 0.85);
    }

    if (interactive && (coords.length <= 24 || isSel || isDiff || !r.aa.isCanonical)) {
      const lbl = document.createElement('button');
      lbl.type = 'button';
      lbl.className = 'mol-label' + (isSel ? ' is-selected' : '') + (!r.aa.isCanonical ? ' is-synthetic' : '');
      lbl.textContent = `${idx + 1} ${r.aa.code3}`;
      lbl.addEventListener('click', () => {
        state.selectedCodonIdx = idx;
        updateInspector();
        rebuildStage();
      });
      labelLayer.appendChild(lbl);
      labelNodes.push({ el: lbl, posFn: () => new THREE.Vector3(r.CB[0] + offset[0], r.CB[1] + offset[1] + rad + 0.35, r.CB[2] + offset[2]) });
    }
  });

  // Render detected backbone Hydrogen Bonds (dashed green) & Disulfide Bridges (gold)
  if (opacity >= 1) {
    metrics.hbonds.forEach(([i, j]) => {
      const pts = [new THREE.Vector3(...coords[i].O), new THREE.Vector3(...coords[j].N)];
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(lineGeo, new THREE.LineDashedMaterial({ color: 0x6ef3c4, dashSize: 0.25, gapSize: 0.15, transparent: true, opacity: 0.78 }));
      line.computeLineDistances();
      grp.add(line);
    });
    metrics.disulfides.forEach(([i, j]) => {
      addCylinderBetween(grp, coords[i].CB, coords[j].CB, 0.09, 0xffd166, 0.95);
    });
  }

  return { metrics, coords };
}

function buildFoldScene(tr) {
  const { metrics } = drawPeptideModel(tr.residues, state.dihedrals, { interactive: true });
  return metrics;
}

function buildMutationScene(tr) {
  const cmp = classifyMutation(state.wtDna, state.dna, { amberAaId: state.amberAaId, opalAaId: state.opalAaId });
  const wtDih = createDihedralsForMotif(cmp.wtResidues.length, state.motif);
  drawPeptideModel(cmp.wtResidues, wtDih, { opacity: 0.32, offset: [0, 0, -2.5], interactive: false });
  drawPeptideModel(tr.residues, state.dihedrals, { opacity: 1.0, offset: [0, 0, 2.5], highlightIdx: cmp.diffIdx, interactive: true });
}

function rebuildStage({ resetView = false } = {}) {
  disposeGroup(stageGroup);
  labelLayer.innerHTML = '';
  pickMeshes = [];
  labelNodes = [];
  animRibosomeRing = null;

  const tr = getTranslation();
  syncBridgeChain(tr.residues);

  if (state.mode === 'dna') {
    modeSubtitle.textContent = `3D B-DNA Double Helix (${tr.codingDna.length} bp · ${tr.codons.length} codons)`;
    buildDnaScene(tr);
    if (resetView) cameraFly = { pos: new THREE.Vector3(0, 2, 23), target: new THREE.Vector3(0, 0, 0) };
  } else if (state.mode === 'codon') {
    modeSubtitle.textContent = `Ribosome mRNA Translation (${tr.residues.length} residues)`;
    buildCodonStageScene(tr);
    if (resetView) cameraFly = { pos: new THREE.Vector3(0, 3.2, 16), target: new THREE.Vector3(0, 0.5, 0) };
  } else if (state.mode === 'fold') {
    modeSubtitle.textContent = `3D Peptide Fold (${tr.residues.length} aa · ${state.motif})`;
    buildFoldScene(tr);
    if (resetView) cameraFly = { pos: new THREE.Vector3(0, 5, 19), target: new THREE.Vector3(0, 0, 0) };
  } else {
    modeSubtitle.textContent = `Mutation Overlay (Wild-Type vs Mutant)`;
    buildMutationScene(tr);
    if (resetView) cameraFly = { pos: new THREE.Vector3(0, 6, 20), target: new THREE.Vector3(0, 0, 0) };
  }
}

// ─── 2D Interactive Inspector Plots (Ramachandran + 64-Codon Wheel) ───────────
const WHEEL_BASES = ['U', 'C', 'A', 'G'];
let plotHitAreas = [];

function drawInspectorPlot(tr, coords, metrics) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = bioPlotCanvas.clientWidth || 320;
  const h = bioPlotCanvas.clientHeight || 215;
  bioPlotCanvas.width = Math.round(w * dpr);
  bioPlotCanvas.height = Math.round(h * dpr);
  const ctx = bioPlotCanvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  plotHitAreas = [];

  if (state.mode === 'codon' || state.mode === 'dna') {
    plotTag.textContent = "Interactive 64-Codon Wheel (5' → 3')";
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.min(w, h) * 0.46;
    const r0 = maxR * 0.14;
    const r1 = maxR * 0.40;
    const r2 = maxR * 0.68;
    const r3 = maxR;

    const activeCodon = tr.codons[state.selectedCodonIdx]?.rna || 'AUG';

    // Ring 1 (4 sectors), Ring 2 (16), Ring 3 (64)
    for (let i1 = 0; i1 < 4; i1++) {
      const aStart1 = (i1 / 4) * Math.PI * 2 - Math.PI / 2;
      const aEnd1 = ((i1 + 1) / 4) * Math.PI * 2 - Math.PI / 2;
      const b1 = WHEEL_BASES[i1];

      ctx.beginPath();
      ctx.arc(cx, cy, r1, aStart1, aEnd1);
      ctx.arc(cx, cy, r0, aEnd1, aStart1, true);
      ctx.closePath();
      ctx.fillStyle = activeCodon[0] === b1 ? 'rgba(110,243,196,0.34)' : 'rgba(20,32,60,0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(138,180,255,0.45)';
      ctx.stroke();

      const am1 = (aStart1 + aEnd1) * 0.5;
      ctx.fillStyle = BASE_COLORS[b1];
      ctx.font = '700 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b1, cx + Math.cos(am1) * (r0 + r1) * 0.5, cy + Math.sin(am1) * (r0 + r1) * 0.5);

      for (let i2 = 0; i2 < 4; i2++) {
        const span2 = (aEnd1 - aStart1) / 4;
        const aStart2 = aStart1 + i2 * span2;
        const aEnd2 = aStart2 + span2;
        const b2 = WHEEL_BASES[i2];

        ctx.beginPath();
        ctx.arc(cx, cy, r2, aStart2, aEnd2);
        ctx.arc(cx, cy, r1, aEnd2, aStart2, true);
        ctx.closePath();
        ctx.fillStyle = (activeCodon[0] === b1 && activeCodon[1] === b2) ? 'rgba(110,243,196,0.28)' : 'rgba(14,22,44,0.82)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(138,180,255,0.3)';
        ctx.stroke();

        const am2 = (aStart2 + aEnd2) * 0.5;
        ctx.fillStyle = BASE_COLORS[b2];
        ctx.font = '600 9px Inter, sans-serif';
        ctx.fillText(b2, cx + Math.cos(am2) * (r1 + r2) * 0.5, cy + Math.sin(am2) * (r1 + r2) * 0.5);

        for (let i3 = 0; i3 < 4; i3++) {
          const span3 = span2 / 4;
          const aStart3 = aStart2 + i3 * span3;
          const aEnd3 = aStart3 + span3;
          const b3 = WHEEL_BASES[i3];
          const triplet = b1 + b2 + b3;
          const isSel = triplet === activeCodon;

          ctx.beginPath();
          ctx.arc(cx, cy, r3, aStart3, aEnd3);
          ctx.arc(cx, cy, r2, aEnd3, aStart3, true);
          ctx.closePath();
          ctx.fillStyle = isSel ? '#6ef3c4' : 'rgba(12,18,36,0.9)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(138,180,255,0.22)';
          ctx.stroke();

          const am3 = (aStart3 + aEnd3) * 0.5;
          const tmpTr = translateRna(triplet, { amberAaId: state.amberAaId, opalAaId: state.opalAaId });
          const aaSym = tmpTr.residues[0]?.aa?.code1 || '*';
          ctx.fillStyle = isSel ? '#06080f' : (aaSym === '*' ? '#ff6b8b' : '#dbe5ff');
          ctx.font = '700 7.5px Inter, sans-serif';
          ctx.fillText(aaSym, cx + Math.cos(am3) * (r2 + r3) * 0.5, cy + Math.sin(am3) * (r2 + r3) * 0.5);

          plotHitAreas.push({ type: 'wheel', aStart: aStart3, aEnd: aEnd3, rMin: r2, rMax: r3, cx, cy, triplet });
        }
      }
    }
    return;
  }

  // Ramachandran (phi, psi) Map for Peptide Fold & Mutation Lab
  plotTag.textContent = 'Ramachandran (φ, ψ) Map';
  const padL = 32, padR = 14, padT = 16, padB = 24;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const toX = (phi) => padL + ((phi + 180) / 360) * pw;
  const toY = (psi) => padT + ((180 - psi) / 360) * ph;

  // Quadrant crosshair axes (0, 0)
  ctx.strokeStyle = 'rgba(138,180,255,0.28)';
  ctx.strokeRect(padL, padT, pw, ph);
  ctx.beginPath();
  ctx.moveTo(toX(0), padT); ctx.lineTo(toX(0), padT + ph);
  ctx.moveTo(padL, toY(0)); ctx.lineTo(padL + pw, toY(0));
  ctx.stroke();

  // Allowed conformational basins: Beta sheet, Right Alpha-helix, Left Alpha-helix
  const drawBasin = (phi0, psi0, rw, rh, label) => {
    const bx = toX(phi0);
    const by = toY(psi0);
    ctx.beginPath();
    ctx.ellipse(bx, by, (rw / 360) * pw, (rh / 360) * ph, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(110, 243, 196, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 243, 196, 0.35)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(176, 185, 214, 0.8)';
    ctx.font = '10px Inter, sans-serif';
    ctx.fillText(label, bx - 10, by + 3);
  };
  drawBasin(-125, 130, 62, 52, 'β-sheet');
  drawBasin(-62, -42, 48, 42, 'α_R');
  drawBasin(58, 42, 34, 34, 'α_L');

  // Plot every residue
  tr.residues.forEach((res, idx) => {
    const dih = state.dihedrals[idx] || { phi: -57, psi: -47 };
    const x = toX(dih.phi);
    const y = toY(dih.psi);
    const isSel = idx === state.selectedCodonIdx;
    ctx.beginPath();
    ctx.arc(x, y, isSel ? 5.5 : 3.4, 0, Math.PI * 2);
    ctx.fillStyle = isSel ? '#ffffff' : residueColorHex(res.aa);
    ctx.fill();
    if (isSel) {
      ctx.strokeStyle = '#6ef3c4';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    plotHitAreas.push({ type: 'rama', x, y, idx });
  });

  ctx.fillStyle = '#b0b9d6';
  ctx.font = '10px Inter, sans-serif';
  ctx.fillText('-180°', padL, h - 7);
  ctx.fillText('φ', padL + pw * 0.5 - 4, h - 7);
  ctx.fillText('+180°', w - 34, h - 7);
  ctx.fillText('ψ', 10, padT + ph * 0.5);
}

// ─── Update Inspector & Controls ─────────────────────────────────────────────
function updateCodonStrip(tr) {
  codonStrip.innerHTML = '';
  tr.codons.forEach((c) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'codon-pill'
      + (c.index === state.selectedCodonIdx ? ' is-active' : '')
      + (c.isStop ? ' is-stop' : '')
      + (c.isReassigned ? ' is-reassigned' : '');
    btn.textContent = `${c.rna}:${c.aa ? c.aa.code1 || c.aa.code3 : '*'}`;
    btn.addEventListener('click', () => {
      state.selectedCodonIdx = c.index;
      state.selectedBaseIdx = c.index * 3;
      updateInspector();
      rebuildStage();
    });
    codonStrip.appendChild(btn);
  });
}

function updateInspector() {
  const tr = getTranslation();
  updateCodonStrip(tr);

  const selIdx = Math.min(state.selectedCodonIdx, Math.max(0, tr.residues.length - 1));
  const selRes = tr.residues[selIdx];
  const selAa = selRes?.aa || ALL_AMINO_ACIDS[0];
  const selDih = state.dihedrals[selIdx] || { phi: -57, psi: -47 };
  phiSlider.value = String(Math.round(selDih.phi));
  phiVal.textContent = `${Math.round(selDih.phi)}°`;
  psiSlider.value = String(Math.round(selDih.psi));
  psiVal.textContent = `${Math.round(selDih.psi)}°`;

  const geom = buildPeptide3D(tr.residues, state.dihedrals);
  const metrics = evaluatePeptideEnergy(tr.residues, geom.residues, state.dihedrals);
  const cmp = classifyMutation(state.wtDna, state.dna, { amberAaId: state.amberAaId, opalAaId: state.opalAaId });

  inspActions.innerHTML = '';

  if (state.mode === 'mutation') {
    inspBadges.innerHTML = `<span class="badge ${cmp.kind.includes('Wild-Type') || cmp.kind.includes('Silent') ? 'is-good' : 'is-warn'}">${cmp.kind}</span>`;
    inspTitle.textContent = cmp.kind;
    inspSub.textContent = `Wild-Type (${cmp.wtResidues.length} aa) → Mutant (${cmp.mutResidues.length} aa)`;
    inspEqBox.innerHTML = `<div>${renderTex(`\\Delta\\mathrm{MW} = ${cmp.dMw >= 0 ? '+' : ''}${cmp.dMw.toFixed(2)}\\;\\mathrm{Da},\\; \\Delta Q = ${cmp.dCharge >= 0 ? '+' : ''}${cmp.dCharge.toFixed(1)},\\; \\Delta H = ${cmp.dHydropathy >= 0 ? '+' : ''}${cmp.dHydropathy.toFixed(2)}`)}</div>`;
    inspProps.innerHTML = [
      ['Altered Site', cmp.diffIdx >= 0 ? `Residue #${cmp.diffIdx + 1}` : 'None'],
      ['Wild-Type Residue', cmp.diffIdx >= 0 && cmp.wtResidues[cmp.diffIdx] ? cmp.wtResidues[cmp.diffIdx].aa.code3 : '—'],
      ['Mutant Residue', cmp.diffIdx >= 0 && cmp.mutResidues[cmp.diffIdx] ? cmp.mutResidues[cmp.diffIdx].aa.code3 : 'Truncated / Same'],
      ['H-Bonds / S–S', `${metrics.hbonds.length} / ${metrics.disulfides.length}`],
    ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${l}</div><div class="prop-val">${v}</div></div>`).join('');
    inspNote.textContent = cmp.desc;
  } else {
    const nonCanonCount = tr.residues.filter((r) => !r.aa.isCanonical).length;
    inspBadges.innerHTML = [
      `<span class="badge is-good">${tr.residues.length} Residues</span>`,
      nonCanonCount > 0 ? `<span class="badge is-gold">${nonCanonCount} Rare / 500-AA</span>` : '',
      metrics.disulfides.length > 0 ? `<span class="badge is-good">${metrics.disulfides.length} S–S Bridge</span>` : '',
    ].filter(Boolean).join('');

    inspTitle.textContent = `Residue #${selIdx + 1}: ${selAa.name} (${selAa.code3})`;
    inspSub.innerHTML = `Codon: ${selRes?.codon || '—'} · Formula: ${renderFormula(selAa.formula)}`;
    inspEqBox.innerHTML = `<div>${renderTex(`E_{\\mathrm{fold}} = ${metrics.totalEnergy.toFixed(2)}\\;\\mathrm{kcal/mol},\\; R_g = ${metrics.rg.toFixed(2)}\\;\\mathrm{\\AA}`)}</div><div class="eq-meta">${renderTex(`(\\phi, \\psi) = (${Math.round(selDih.phi)}^\\circ, ${Math.round(selDih.psi)}^\\circ)`)} · H-bonds: ${metrics.hbonds.length}</div>`;
    inspProps.innerHTML = [
      ['Peptide Mass', renderTex(`${metrics.mw.toFixed(1)}\\;\\mathrm{Da}`)],
      ['Net Peptide Charge', renderTex(`${metrics.netCharge >= 0 ? '+' : ''}${metrics.netCharge.toFixed(1)}`)],
      ['Radius of Gyration', renderTex(`${metrics.rg.toFixed(2)}\\;\\mathrm{\\AA}`)],
      ['Selected Hydropathy', `${selAa.hydropathy.toFixed(1)} (${selAa.isCanonical ? 'Canonical' : selAa.originGroup})`],
    ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${l}</div><div class="prop-val">${v}</div></div>`).join('');
    inspNote.textContent = selAa.note;
  }

  // Cross-App Matter Atlas Buttons
  const aaBtn = document.createElement('a');
  aaBtn.className = 'icon-btn primary';
  aaBtn.href = bridge.urlFor('aminoAcids', { aminoAcid: selAa.id });
  aaBtn.textContent = `Inspect ${selAa.code3} in 500 Amino Acids →`;
  inspActions.appendChild(aaBtn);

  const mbAaBtn = document.createElement('a');
  mbAaBtn.className = 'icon-btn';
  mbAaBtn.href = bridge.urlFor('moleculeBuilder', { importAminoAcid: selAa.id });
  mbAaBtn.textContent = `Edit ${selAa.name} in Molecule Builder →`;
  inspActions.appendChild(mbAaBtn);

  const activeBase = (tr.codingDna[state.selectedBaseIdx] || 'A').toUpperCase();
  const basePresetMap = { A: 'adenine', T: 'thymine', C: 'cytosine', G: 'guanine' };
  const baseNameMap = { A: 'Adenine', T: 'Thymine', C: 'Cytosine', G: 'Guanine' };
  const nbBtn = document.createElement('a');
  nbBtn.className = 'icon-btn';
  nbBtn.href = bridge.urlFor('moleculeBuilder', { preset: basePresetMap[activeBase] || 'adenine' });
  nbBtn.textContent = `Inspect ${baseNameMap[activeBase] || 'Adenine'} Nucleobase →`;
  inspActions.appendChild(nbBtn);

  drawInspectorPlot(tr, geom.residues, metrics);
}

function updateModeUI() {
  scopeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)));
  mutationControls.hidden = state.mode !== 'mutation';
}

function setMode(newMode) {
  state.mode = newMode;
  updateModeUI();
  updateInspector();
  rebuildStage({ resetView: true });
  announce(`Switched to ${newMode} mode.`);
}

// ─── Populate Controls ───────────────────────────────────────────────────────
GENE_PRESETS.forEach((pr) => {
  const opt = document.createElement('option');
  opt.value = pr.key;
  opt.textContent = pr.name;
  if (pr.key === state.presetKey) opt.selected = true;
  presetSelect.appendChild(opt);
});

EXPANDED_CODE_CANDIDATES.forEach((c) => {
  const o1 = document.createElement('option');
  o1.value = c.id || '';
  o1.textContent = c.label;
  if ((c.id || null) === state.amberAaId) o1.selected = true;
  amberSelect.appendChild(o1);

  const o2 = document.createElement('option');
  o2.value = c.id || '';
  o2.textContent = c.label;
  if ((c.id || null) === state.opalAaId) o2.selected = true;
  opalSelect.appendChild(o2);
});

ALL_AMINO_ACIDS.forEach((aa) => {
  const opt = document.createElement('option');
  opt.value = aa.id;
  opt.textContent = `${aa.name} (${aa.code3})${aa.isCanonical ? '' : ' ★500'}`;
  aaAppendSelect.appendChild(opt);
});
aaAppendSelect.value = state.appendedAaIds[0] || 'trp';

Object.entries(SECONDARY_ANGLES).forEach(([key, info]) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mini-chip' + (key === state.motif ? ' is-selected' : '');
  btn.dataset.motif = key;
  btn.textContent = info.label;
  btn.addEventListener('click', () => {
    state.motif = key;
    const tr = getTranslation();
    state.dihedrals = createDihedralsForMotif(tr.residues.length, key);
    motifButtons.querySelectorAll('.mini-chip').forEach((b) => b.classList.toggle('is-selected', b.dataset.motif === key));
    updateInspector();
    rebuildStage();
  });
  motifButtons.appendChild(btn);
});

dnaInput.value = state.dna;

// ─── Event Listeners ─────────────────────────────────────────────────────────
presetSelect.addEventListener('change', () => {
  const found = GENE_PRESETS.find((p) => p.key === presetSelect.value);
  if (!found) return;
  state.presetKey = found.key;
  state.wtDna = found.dna;
  state.dna = found.dna;
  state.amberAaId = found.amberAaId || null;
  state.opalAaId = found.opalAaId || null;
  state.appendedAaIds = [];
  state.motif = found.motif || 'alpha';
  dnaInput.value = state.dna;
  amberSelect.value = state.amberAaId || '';
  opalSelect.value = state.opalAaId || '';
  state.dihedrals = [];
  updateInspector();
  rebuildStage({ resetView: true });
});

dnaInput.addEventListener('input', () => {
  state.dna = sanitizeDna(dnaInput.value);
  state.dihedrals = [];
  updateInspector();
  rebuildStage();
});

document.querySelectorAll('[data-addbase]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.dna = `${state.dna}${btn.dataset.addbase}`;
    dnaInput.value = state.dna;
    state.dihedrals = [];
    updateInspector();
    rebuildStage();
  });
});

resetWtBtn.addEventListener('click', () => {
  state.dna = state.wtDna;
  dnaInput.value = state.dna;
  state.appendedAaIds = [];
  state.dihedrals = [];
  updateInspector();
  rebuildStage();
});

amberSelect.addEventListener('change', () => {
  state.amberAaId = amberSelect.value || null;
  state.dihedrals = [];
  updateInspector();
  rebuildStage();
});

opalSelect.addEventListener('change', () => {
  state.opalAaId = opalSelect.value || null;
  state.dihedrals = [];
  updateInspector();
  rebuildStage();
});

appendAaBtn.addEventListener('click', () => {
  const aa = AA_BY_ID.get(aaAppendSelect.value);
  if (!aa) return;
  state.appendedAaIds.push(aa.id);
  const tr = getTranslation();
  state.selectedCodonIdx = Math.max(0, tr.residues.length - 1);
  if (state.mode !== 'fold') setMode('fold');
  else {
    updateInspector();
    rebuildStage();
  }
  announce(`Appended ${aa.name} to peptide chain.`);
});

foldToggleBtn.addEventListener('click', () => {
  state.isFolding = !state.isFolding;
  foldToggleBtn.setAttribute('aria-pressed', String(state.isFolding));
  foldToggleBtn.textContent = state.isFolding ? '⏸ Pause Folding' : '▶ Run Folding Physics';
});

stepFoldBtn.addEventListener('click', () => {
  const tr = getTranslation();
  for (let k = 0; k < 10; k++) {
    const res = stepFoldingDihedrals(tr.residues, state.dihedrals, { stepDeg: 10, temp: 0.45 });
    state.dihedrals = res.dihedrals;
  }
  updateInspector();
  rebuildStage();
});

colorModeSelect.addEventListener('change', () => {
  state.colorMode = colorModeSelect.value;
  updateInspector();
  rebuildStage();
});

phiSlider.addEventListener('input', () => {
  const tr = getTranslation();
  const idx = Math.min(state.selectedCodonIdx, Math.max(0, tr.residues.length - 1));
  if (state.dihedrals[idx]) {
    state.dihedrals[idx].phi = parseInt(phiSlider.value, 10);
    updateInspector();
    rebuildStage();
  }
});

psiSlider.addEventListener('input', () => {
  const tr = getTranslation();
  const idx = Math.min(state.selectedCodonIdx, Math.max(0, tr.residues.length - 1));
  if (state.dihedrals[idx]) {
    state.dihedrals[idx].psi = parseInt(psiSlider.value, 10);
    updateInspector();
    rebuildStage();
  }
});

sickleMutBtn.addEventListener('click', () => {
  const hbb = GENE_PRESETS.find((p) => p.key === 'sickleHbb');
  if (!hbb) return;
  state.presetKey = hbb.key;
  presetSelect.value = hbb.key;
  state.wtDna = hbb.dna;
  state.dna = hbb.mutatedDna;
  dnaInput.value = state.dna;
  state.dihedrals = [];
  updateInspector();
  rebuildStage();
  announce('Applied Sickle-Cell Glu6Val (GAG to GTG) mutation.');
});

pointMutBtn.addEventListener('click', () => {
  const bases = ['A', 'T', 'C', 'G'];
  const arr = [...state.dna];
  const idx = Math.min(arr.length - 1, state.selectedCodonIdx * 3 + 1);
  if (idx >= 0) {
    const cur = arr[idx];
    const next = bases.find((b) => b !== cur) || 'T';
    arr[idx] = next;
    state.dna = arr.join('');
    dnaInput.value = state.dna;
    state.dihedrals = [];
    updateInspector();
    rebuildStage();
  }
});

// Interactive 2D Plot clicks (Codon Wheel or Ramachandran)
bioPlotCanvas.addEventListener('click', (e) => {
  const rect = bioPlotCanvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  for (const hit of plotHitAreas) {
    if (hit.type === 'rama' && Math.hypot(x - hit.x, y - hit.y) < 10) {
      state.selectedCodonIdx = hit.idx;
      updateInspector();
      rebuildStage();
      return;
    }
    if (hit.type === 'wheel') {
      const dx = x - hit.cx;
      const dy = y - hit.cy;
      const r = Math.hypot(dx, dy);
      if (r >= hit.rMin && r <= hit.rMax) {
        let ang = Math.atan2(dy, dx);
        if (ang < -Math.PI / 2) ang += Math.PI * 2;
        if (ang >= hit.aStart && ang <= hit.aEnd) {
          // Replace active codon DNA with clicked codon!
          const dnaTrip = hit.triplet.replace(/U/g, 'T');
          const cIdx = state.selectedCodonIdx * 3;
          if (cIdx + 3 <= state.dna.length) {
            state.dna = state.dna.slice(0, cIdx) + dnaTrip + state.dna.slice(cIdx + 3);
            dnaInput.value = state.dna;
            state.dihedrals = [];
            updateInspector();
            rebuildStage();
            announce(`Replaced codon #${state.selectedCodonIdx + 1} with ${hit.triplet}`);
          }
          return;
        }
      }
    }
  }
});

// Raycasting on 3D canvas
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = null;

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
  const hits = raycaster.intersectObjects(pickMeshes, false);
  if (hits.length > 0) {
    const ud = hits[0].object.userData;
    if (ud.codonIdx !== undefined) state.selectedCodonIdx = ud.codonIdx;
    if (ud.baseIdx !== undefined) state.selectedBaseIdx = ud.baseIdx;
    updateInspector();
    rebuildStage();
  }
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
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  if (e.key === '1') setMode('dna');
  else if (e.key === '2') setMode('codon');
  else if (e.key === '3') setMode('fold');
  else if (e.key === '4') setMode('mutation');
  else if (e.key === 'r' || e.key === 'R') resetCamBtn.click();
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
let foldAccum = 0;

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

  if (animRibosomeRing && !prefersReducedMotion) {
    animRibosomeRing.rotation.x = Math.sin(t * 1.4) * 0.08;
  }

  if (state.isFolding && (state.mode === 'fold' || state.mode === 'mutation')) {
    foldAccum += dt;
    if (foldAccum > 0.14) {
      foldAccum = 0;
      const tr = getTranslation();
      const res = stepFoldingDihedrals(tr.residues, state.dihedrals, { stepDeg: 7, temp: 0.4 });
      state.dihedrals = res.dihedrals;
      updateInspector();
      rebuildStage();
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
