import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createBridge, mountAtlasNav } from '../../../../shared/matterBridge.js';
import { renderTex } from '../../../../shared/latex.js';
import {
  ICE_POLYMORPHS,
  POLYMORPH_BY_ID,
  PLANETARY_PRESETS,
  TANK_LIQUIDS,
  buildIceCrystal3D,
  classifyWaterPhase,
  classifyNakayaHabit,
  generateSnowflakeCells,
  computeIceCubePhysics,
} from './iceEngine.js';

const bridge = createBridge('../../../');
mountAtlasNav(document.getElementById('atlasNav'), 'iceLab', bridge);

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function renderInlineMath(text) {
  if (!text) return '';
  return String(text).replace(/\$([^$]+)\$/g, (_, tex) => renderTex(tex));
}

function hydrateStaticMath() {
  document.querySelectorAll('.drawer label, .drawer .section-title, .slider-head span, .toggle-chip span:first-child, #modeSubtitle').forEach((el) => {
    if (el.textContent.includes('$')) {
      el.innerHTML = renderInlineMath(el.textContent);
    }
  });
}

// Fallback range progress variable for browsers without accent-color
if (!CSS.supports('accent-color', 'auto')) {
  document.querySelectorAll('input[type="range"]').forEach((slider) => {
    const sync = () => {
      const min = parseFloat(slider.min || '0');
      const max = parseFloat(slider.max || '100');
      const val = parseFloat(slider.value || '0');
      const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
      slider.style.setProperty('--progress', `${pct.toFixed(1)}%`);
    };
    slider.addEventListener('input', sync);
    sync();
  });
}

// ─── Application State ───────────────────────────────────────────────────────
const state = {
  mode: 'snowflake', // 'snowflake' | 'cube' | 'polymorphs' | 'phase'
  // Snowflake
  snowTempC: -15,
  snowSat: 0.24,
  snowSteps: 46,
  snowSeed: 7,
  snowGrowLive: false,
  snowCloudHistory: false,
  showSnowAxes: true,
  // Ice Cube
  freezeMode: 'directional',
  freezeProgress: 100,
  cubePolyId: 'Ih',
  liquidKey: 'water',
  tyndall: false,
  // Polymorphs
  polyId: 'Ih',
  showHbonds: true,
  highlightSublattices: true,
  thermalMotion: true,
  // Phase Diagram
  phaseTempK: 255,
  phasePressMPa: 0.1,
  autoOrbit: !prefersReducedMotion,
};

const params = new URLSearchParams(window.location.search);
if (params.has('mode') && ['snowflake', 'cube', 'polymorphs', 'phase'].includes(params.get('mode'))) {
  state.mode = params.get('mode');
}
if (params.has('poly') && POLYMORPH_BY_ID.has(params.get('poly'))) {
  state.polyId = params.get('poly');
  if (!params.has('mode')) state.mode = 'polymorphs';
}

// ─── DOM References ──────────────────────────────────────────────────────────
const stageCanvas = document.getElementById('stage');
const labelLayer = document.getElementById('labelLayer');
const modeSubtitle = document.getElementById('modeSubtitle');
const scopeBtns = [...document.querySelectorAll('.scope-btn')];

const snowControls = document.getElementById('snowControls');
const snowTempSlider = document.getElementById('snowTempSlider');
const snowTempVal = document.getElementById('snowTempVal');
const snowSatSlider = document.getElementById('snowSatSlider');
const snowSatVal = document.getElementById('snowSatVal');
const snowStepsSlider = document.getElementById('snowStepsSlider');
const snowStepsVal = document.getElementById('snowStepsVal');
const snowGrowBtn = document.getElementById('snowGrowBtn');
const snowSeedBtn = document.getElementById('snowSeedBtn');
const snowCloudBtn = document.getElementById('snowCloudBtn');
const snowCloudTag = document.getElementById('snowCloudTag');
const snowAxesBtn = document.getElementById('snowAxesBtn');
const snowAxesTag = document.getElementById('snowAxesTag');

const cubeControls = document.getElementById('cubeControls');
const freezeModeSelect = document.getElementById('freezeModeSelect');
const freezeProgSlider = document.getElementById('freezeProgSlider');
const freezeProgVal = document.getElementById('freezeProgVal');
const cubePolySelect = document.getElementById('cubePolySelect');
const liquidSelect = document.getElementById('liquidSelect');
const tyndallBtn = document.getElementById('tyndallBtn');
const tyndallTag = document.getElementById('tyndallTag');

const polyControls = document.getElementById('polyControls');
const polyGrid = document.getElementById('polyGrid');
const hbondsBtn = document.getElementById('hbondsBtn');
const hbondsTag = document.getElementById('hbondsTag');
const sublatticeBtn = document.getElementById('sublatticeBtn');
const sublatticeTag = document.getElementById('sublatticeTag');
const thermalBtn = document.getElementById('thermalBtn');
const thermalTag = document.getElementById('thermalTag');

const phaseControls = document.getElementById('phaseControls');
const planetSelect = document.getElementById('planetSelect');
const phaseTempSlider = document.getElementById('phaseTempSlider');
const phaseTempVal = document.getElementById('phaseTempVal');
const phasePressSlider = document.getElementById('phasePressSlider');
const phasePressVal = document.getElementById('phasePressVal');

const drawerToggle = document.getElementById('drawerToggle');
const orbitToggle = document.getElementById('orbitToggle');
const resetCamBtn = document.getElementById('resetCamBtn');
const closeInspBtn = document.getElementById('closeInspBtn');

const inspBadges = document.getElementById('inspBadges');
const inspTitle = document.getElementById('inspTitle');
const inspSub = document.getElementById('inspSub');
const icePlotCanvas = document.getElementById('icePlotCanvas');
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
camera.position.set(0, 7.5, 13.5);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.autoRotate = state.autoOrbit;
controls.autoRotateSpeed = 0.45;
orbitToggle.setAttribute('aria-pressed', String(state.autoOrbit));

scene.add(new THREE.AmbientLight(0xdceeff, 0.82));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
keyLight.position.set(12, 18, 14);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x7ad7ff, 0.72);
rimLight.position.set(-14, -8, -12);
scene.add(rimLight);

const stageGroup = new THREE.Group();
scene.add(stageGroup);

let labelNodes = [];
let cameraFly = null;
let cubeActor = null;
let crystalActors = [];
let superionicProtons = [];
let fluidMolecules = [];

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
    ? new THREE.MeshStandardMaterial({ color: colorHex, transparent: true, opacity, roughness: 0.25 })
    : new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.22, metalness: 0.14 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(vA).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
  return mesh;
}

// ─── Mode 1: 3D Snowflake Crystal Builder ────────────────────────────────────
function buildSnowflakeScene() {
  const snow = generateSnowflakeCells({
    tempC: state.snowTempC,
    supersat: state.snowSat,
    steps: state.snowSteps,
    seed: state.snowSeed,
    cloudHistory: state.snowCloudHistory,
  });

  const habit = snow.habitInfo;
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbeeff,
    emissive: 0x1a4468,
    emissiveIntensity: 0.34,
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.90,
  });

  if (habit.family === 'column') {
    // 3D Hollow Hexagonal Column Prism
    const colH = habit.cOverA > 3 ? 6.4 : 4.2;
    const colR = habit.cOverA > 3 ? 0.72 : 1.15;
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(colR, colR, colH, 6, 1, true), iceMat);
    outer.rotation.z = Math.PI / 2;
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(colR * 0.55, colR * 0.55, colH * 0.96, 6, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x8ab4ff, wireframe: true, transparent: true, opacity: 0.45 })
    );
    inner.rotation.z = Math.PI / 2;
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.CylinderGeometry(colR, colR, colH, 6)),
      new THREE.LineBasicMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.75 })
    );
    edges.rotation.z = Math.PI / 2;
    stageGroup.add(outer, inner, edges);
  } else if (habit.family === 'rosette') {
    // 6-armed 3D Bullet Rosette Prism Cluster
    const bulletDirs = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0],
      [0.5, 0, 0.866], [-0.5, 0, -0.866], [-0.5, 0, 0.866], [0.5, 0, -0.866],
    ];
    const up = new THREE.Vector3(0, 1, 0);
    bulletDirs.forEach((d) => {
      const v = new THREE.Vector3(...d).normalize();
      const arm = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 3.2, 6), iceMat);
      shaft.position.y = 1.6;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 6), iceMat);
      tip.position.y = 3.62;
      arm.add(shaft, tip);
      arm.quaternion.setFromUnitVectors(up, v);
      stageGroup.add(arm);
    });
  } else {
    // Faceted 6-Fold Hexagonal Prism InstancedMesh from Reiter Cellular Automaton
    const hexGeo = new THREE.CylinderGeometry(0.145, 0.145, 1.0, 6);
    const mesh = new THREE.InstancedMesh(hexGeo, iceMat, snow.cells.length);
    const dummy = new THREE.Object3D();
    const cCore = new THREE.Color('#78d7ff');
    const cTip = new THREE.Color('#f0faff');
    const tmpCol = new THREE.Color();

    snow.cells.forEach((cell, i) => {
      dummy.position.set(cell.x, 0, cell.z);
      dummy.rotation.set(0, Math.PI / 6, 0);
      dummy.scale.set(1.0, cell.thickness, 1.0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      const tFrac = Math.min(1, cell.stepBorn / Math.max(1, state.snowSteps));
      tmpCol.copy(cCore).lerp(cTip, tFrac);
      mesh.setColorAt(i, tmpCol);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    stageGroup.add(mesh);
  }

  if (state.showSnowAxes) {
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3;
      const r = 6.2;
      const g = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-Math.cos(a) * r, -0.35, -Math.sin(a) * r),
        new THREE.Vector3(Math.cos(a) * r, -0.35, Math.sin(a) * r),
      ]);
      stageGroup.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x6ef3c4, transparent: true, opacity: 0.25 })));

      const lbl = document.createElement('div');
      lbl.className = 'mol-label';
      lbl.innerHTML = renderTex(`a_${k + 1}`);
      labelLayer.appendChild(lbl);
      const lx = Math.cos(a) * 6.4;
      const lz = Math.sin(a) * 6.4;
      labelNodes.push({ el: lbl, posFn: () => new THREE.Vector3(lx, -0.2, lz) });
    }
  }

  return snow;
}

// ─── Mode 2: 3D Ice Cube Freezing & Buoyancy Tank ────────────────────────────
function buildCubeScene() {
  const phys = computeIceCubePhysics({
    polyId: state.cubePolyId,
    freezeMode: state.freezeMode,
    freezeProgress: state.freezeProgress,
    liquidKey: state.liquidKey,
    tyndall: state.tyndall,
  });

  // Glass laboratory tank wireframe + subtle rim
  const tankW = 7.4, tankH = 7.8, tankD = 7.4;
  const tankEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(tankW, tankH, tankD)),
    new THREE.LineBasicMaterial({ color: 0x8ab4ff, transparent: true, opacity: 0.45 })
  );
  stageGroup.add(tankEdges);

  // Liquid volume centered at y = -1.25 (height 5.2 -> top waterline at y = +1.35, floor at -3.85)
  const liqH = 5.2;
  const liqCenterY = -1.25;
  const waterlineY = liqCenterY + liqH * 0.5; // +1.35
  const floorY = liqCenterY - liqH * 0.5;     // -3.85

  const liqMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(phys.liquid.color),
    transparent: true,
    opacity: 0.28,
    roughness: 0.1,
    depthWrite: false,
  });
  const liqMesh = new THREE.Mesh(new THREE.BoxGeometry(tankW - 0.18, liqH, tankD - 0.18), liqMat);
  liqMesh.position.y = liqCenterY;
  stageGroup.add(liqMesh);

  // Waterline Meniscus Highlight Ring
  const waterRing = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(tankW - 0.18, tankD - 0.18)),
    new THREE.LineBasicMaterial({ color: 0x9cf7da, transparent: true, opacity: 0.65 })
  );
  waterRing.rotation.x = Math.PI / 2;
  waterRing.position.y = waterlineY;
  stageGroup.add(waterRing);

  // Ice Cube Assembly
  const cubeSize = 2.55;
  const cubeGroup = new THREE.Group();
  const isClear = state.freezeMode === 'directional';
  const cubeShellMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(phys.poly.color === '#ff6b8b' ? '#ffd166' : '#dff4ff'),
    emissive: 0x163858,
    emissiveIntensity: 0.24,
    transparent: true,
    opacity: isClear ? 0.42 : 0.62,
    roughness: isClear ? 0.06 : 0.28,
    metalness: 0.05,
  });
  const cubeMesh = new THREE.Mesh(new THREE.BoxGeometry(cubeSize, cubeSize, cubeSize), cubeShellMat);
  const cubeEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(cubeSize, cubeSize, cubeSize)),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.58 })
  );
  cubeGroup.add(cubeMesh, cubeEdges);

  // Cloudy core when all-sides freezer traps dissolved air inward
  if (state.freezeMode === 'allSides') {
    const coreScale = Math.max(0.2, state.freezeProgress / 100);
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(cubeSize * 0.58 * coreScale, cubeSize * 0.58 * coreScale, cubeSize * 0.58 * coreScale),
      new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.34 })
    );
    cubeGroup.add(core);
  }

  // Trapped micro air bubbles
  const bubGeo = new THREE.SphereGeometry(1, 10, 8);
  const bubMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 });
  phys.bubbles.forEach((b) => {
    const bm = new THREE.Mesh(bubGeo, bubMat);
    bm.position.set(...b.pos);
    bm.scale.setScalar(b.r);
    cubeGroup.add(bm);
  });

  // Tyndall liquid melt flowers along hexagonal basal plane
  if (state.tyndall) {
    const flowerPositions = [[0, 0.2, 0], [-0.45, -0.35, 0.3], [0.48, 0.42, -0.28]];
    flowerPositions.forEach(([fx, fy, fz]) => {
      const fGrp = new THREE.Group();
      fGrp.position.set(fx, fy, fz);
      for (let p = 0; p < 6; p++) {
        const ang = (p * Math.PI) / 3;
        const petal = new THREE.Mesh(
          new THREE.CircleGeometry(0.18, 12),
          new THREE.MeshBasicMaterial({ color: 0x3be8ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
        );
        petal.rotation.x = Math.PI / 2;
        petal.position.set(Math.cos(ang) * 0.22, 0, Math.sin(ang) * 0.22);
        petal.scale.set(1.4, 0.65, 1);
        petal.rotation.z = -ang;
        fGrp.add(petal);
      }
      cubeGroup.add(fGrp);
    });
  }

  // Exact Archimedes target elevation
  const targetY = phys.floats
    ? waterlineY + cubeSize * (0.5 - phys.submergedFraction)
    : floorY + cubeSize * 0.5 + 0.05;

  cubeGroup.position.y = targetY;
  stageGroup.add(cubeGroup);
  cubeActor = { group: cubeGroup, targetY, floats: phys.floats };

  const lbl = document.createElement('div');
  lbl.className = 'mol-label';
  lbl.innerHTML = `${renderTex(phys.poly.tex)} · ${phys.floats ? `${(phys.submergedFraction * 100).toFixed(1)}% submerged` : 'Sinks (ρ > ρ_liq)'}`;
  labelLayer.appendChild(lbl);
  labelNodes.push({ el: lbl, posFn: () => cubeGroup.position.clone().add(new THREE.Vector3(0, cubeSize * 0.65, 0)) });

  return phys;
}

// ─── Mode 3 & 4: Crystalline Ice I–XVIII or Fluid Phase ──────────────────────
function buildCrystalOrFluidScene(polyId, phaseResult = null) {
  if (phaseResult && !phaseResult.poly) {
    // Liquid, Vapor, or Supercritical H2O thermal molecular simulation
    const molCount = phaseResult.state === 'gas' ? 18 : 30;
    const spread = phaseResult.state === 'gas' ? 5.2 : 3.2;
    const oGeo = new THREE.SphereGeometry(0.28, 14, 10);
    const hGeo = new THREE.SphereGeometry(0.15, 10, 8);
    const oMat = new THREE.MeshStandardMaterial({ color: 0xff5268, emissive: 0x451020, roughness: 0.25 });
    const hMat = new THREE.MeshStandardMaterial({ color: 0xeef6ff, roughness: 0.2 });

    for (let i = 0; i < molCount; i++) {
      const m = new THREE.Group();
      m.add(new THREE.Mesh(oGeo, oMat));
      const h1 = new THREE.Mesh(hGeo, hMat);
      h1.position.set(0.32, 0.24, 0);
      const h2 = new THREE.Mesh(hGeo, hMat);
      h2.position.set(-0.32, 0.24, 0);
      m.add(h1, h2);

      const angle = i * 2.39996;
      const rad = Math.cbrt((i + 0.5) / molCount) * spread;
      const basePos = new THREE.Vector3(
        Math.cos(angle) * rad,
        ((i % 5) - 2) * (spread * 0.35),
        Math.sin(angle) * rad
      );
      m.position.copy(basePos);
      m.rotation.set(i * 0.7, i * 1.1, 0);
      stageGroup.add(m);
      fluidMolecules.push({
        group: m,
        basePos,
        phase: i * 1.3,
        speed: phaseResult.state === 'gas' ? 2.8 : phaseResult.state === 'supercritical' ? 2.2 : 1.1,
        amp: phaseResult.state === 'gas' ? 1.4 : 0.45,
      });
    }
    return null;
  }

  const crystal = buildIceCrystal3D(polyId);
  const isSuperionic = polyId === 'XVIII';

  const oGeo = new THREE.SphereGeometry(0.32, 16, 12);
  const hGeo = new THREE.SphereGeometry(0.16, 12, 10);
  const oMatA = new THREE.MeshStandardMaterial({
    color: isSuperionic ? 0xff4f6d : 0xff5268,
    emissive: isSuperionic ? 0x6b1025 : 0x350e18,
    emissiveIntensity: 0.45,
    roughness: 0.22,
  });
  const oMatB = new THREE.MeshStandardMaterial({
    color: state.highlightSublattices ? 0xffd166 : 0xff5268,
    emissive: state.highlightSublattices ? 0x4b3808 : 0x350e18,
    emissiveIntensity: 0.4,
    roughness: 0.22,
  });

  crystal.oxygens.forEach((o) => {
    const mesh = new THREE.Mesh(oGeo, o.sublattice === 1 ? oMatB : oMatA);
    mesh.position.set(...o.pos);
    stageGroup.add(mesh);
    crystalActors.push({ mesh, basePos: new THREE.Vector3(...o.pos), phase: o.idx * 0.9 });
  });

  const hMat = new THREE.MeshStandardMaterial({ color: 0xeaf4ff, roughness: 0.2 });
  const hSymMat = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0x604a10, roughness: 0.18 });
  const hSuperMat = new THREE.MeshStandardMaterial({ color: 0x6ef3c4, emissive: 0x229977, emissiveIntensity: 0.65, roughness: 0.15 });

  crystal.hydrogens.forEach((h) => {
    const mat = h.mobile ? hSuperMat : h.symmetric ? hSymMat : hMat;
    const mesh = new THREE.Mesh(hGeo, mat);
    mesh.position.set(...h.pos);
    stageGroup.add(mesh);
    if (h.mobile) {
      superionicProtons.push({ mesh, basePos: new THREE.Vector3(...h.pos), seed: h.seed });
    }
  });

  crystal.covalentBonds.forEach(([a, b]) => {
    addCylinderBetween(stageGroup, a, b, 0.068, 0xd8e8ff, 0.95);
  });

  if (state.showHbonds) {
    crystal.hBonds.forEach(([hPos, oPos, sub]) => {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...hPos), new THREE.Vector3(...oPos)]);
      const col = (sub === 1 && state.highlightSublattices) ? 0xffd166 : 0x6ef3c4;
      const line = new THREE.Line(g, new THREE.LineDashedMaterial({ color: col, dashSize: 0.18, gapSize: 0.14, transparent: true, opacity: 0.72 }));
      line.computeLineDistances();
      stageGroup.add(line);
    });
  }

  return crystal;
}

function rebuildStage({ resetView = false } = {}) {
  disposeGroup(stageGroup);
  labelLayer.innerHTML = '';
  labelNodes = [];
  cubeActor = null;
  crystalActors = [];
  superionicProtons = [];
  fluidMolecules = [];

  if (state.mode === 'snowflake') {
    const snow = buildSnowflakeScene();
    modeSubtitle.innerHTML = `Nakaya Snowflake · ${snow.habitInfo.habit}`;
    if (resetView) cameraFly = { pos: new THREE.Vector3(0, 8.5, 11.5), target: new THREE.Vector3(0, 0, 0) };
  } else if (state.mode === 'cube') {
    const phys = buildCubeScene();
    modeSubtitle.innerHTML = `Ice Cube Tank · ${renderTex(phys.poly.tex)} in ${phys.liquid.name}`;
    if (resetView) cameraFly = { pos: new THREE.Vector3(0, 4.2, 14.5), target: new THREE.Vector3(0, -0.4, 0) };
  } else if (state.mode === 'polymorphs') {
    const poly = POLYMORPH_BY_ID.get(state.polyId) || ICE_POLYMORPHS[0];
    buildCrystalOrFluidScene(poly.id);
    modeSubtitle.innerHTML = `Crystalline Structure · ${poly.name} (${renderTex(poly.spaceGroupTex)})`;
    if (resetView) cameraFly = { pos: new THREE.Vector3(0, 5.5, 13.5), target: new THREE.Vector3(0, 0, 0) };
  } else {
    const ph = classifyWaterPhase(state.phaseTempK, state.phasePressMPa);
    buildCrystalOrFluidScene(ph.poly?.id || 'Ih', ph);
    modeSubtitle.innerHTML = `Water Phase Diagram · ${ph.label}`;
    if (resetView) cameraFly = { pos: new THREE.Vector3(0, 5.5, 13.5), target: new THREE.Vector3(0, 0, 0) };
  }
}

// ─── Interactive 2D Plots (Nakaya / Buoyancy / Water T-P Phase) ─────────────
function drawInspectorPlot() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = icePlotCanvas.clientWidth || 320;
  const h = icePlotCanvas.clientHeight || 215;
  icePlotCanvas.width = Math.round(w * dpr);
  icePlotCanvas.height = Math.round(h * dpr);
  const ctx = icePlotCanvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  if (state.mode === 'snowflake') {
    plotTag.textContent = 'Nakaya Morphology Diagram (Click T, σ)';
    const padL = 32, padR = 14, padT = 18, padB = 26;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const toX = (tC) => padL + ((0 - tC) / 40) * pw; // 0 C on left -> -40 C on right
    const toY = (sat) => padT + ph - (sat / 0.34) * ph;

    // Habit bands matching Nakaya regimes
    const bands = [
      [0, -4.2, 'rgba(110,243,196,0.14)', 'Plates'],
      [-4.2, -9.8, 'rgba(138,180,255,0.16)', 'Cols'],
      [-9.8, -22, 'rgba(92,169,255,0.16)', 'Dendrites / Plates'],
      [-22, -40, 'rgba(243,155,210,0.13)', 'Rosettes / Cols'],
    ];
    bands.forEach(([t0, t1, fill, lbl]) => {
      const x0 = toX(t0), x1 = toX(t1);
      ctx.fillStyle = fill;
      ctx.fillRect(x0, padT, x1 - x0, ph);
      ctx.fillStyle = '#b0b9d6';
      ctx.font = '10px Inter, sans-serif';
      ctx.fillText(lbl, x0 + 4, padT + 14);
    });

    ctx.strokeStyle = 'rgba(138,180,255,0.3)';
    ctx.strokeRect(padL, padT, pw, ph);

    // Water saturation threshold curve indicator
    ctx.strokeStyle = 'rgba(255,209,102,0.55)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const tc = -i;
      const satLine = 0.04 + 0.11 * Math.sin((i / 40) * Math.PI);
      if (i === 0) ctx.moveTo(toX(tc), toY(satLine));
      else ctx.lineTo(toX(tc), toY(satLine));
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Active crosshair
    const cx = toX(state.snowTempC);
    const cy = toY(state.snowSat);
    ctx.strokeStyle = '#6ef3c4';
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#6ef3c4';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b0b9d6';
    ctx.font = '10px Inter, sans-serif';
    ctx.fillText('0 °C', padL, h - 7);
    ctx.fillText('-15 °C', toX(-15) - 14, h - 7);
    ctx.fillText('-40 °C', w - 34, h - 7);
    ctx.fillText('σ', 10, padT + ph * 0.5);
    return;
  }

  if (state.mode === 'cube') {
    plotTag.textContent = 'Density Comparison (g/cm³)';
    const phys = computeIceCubePhysics({
      polyId: state.cubePolyId,
      liquidKey: state.liquidKey,
    });
    const refs = [
      ['Ice XVI (Porous)', 0.81, '#9cf7da'],
      [`Selected: Ice ${phys.poly.roman}`, phys.poly.density, '#6ef3c4'],
      [phys.liquid.name.split(' (')[0], phys.liquid.density, '#5ca9ff'],
      ['Ice VI (High-P)', 1.31, '#f39bd2'],
      ['Ice VII (Mantle)', 1.65, '#ff9f59'],
    ];
    refs.forEach(([lbl, rho, col], i) => {
      const y = 24 + i * 36;
      ctx.fillStyle = '#d6e1ff';
      ctx.font = '600 11px Inter, sans-serif';
      ctx.fillText(`${lbl} (${rho.toFixed(3)})`, 16, y);
      ctx.fillStyle = 'rgba(138,180,255,0.14)';
      ctx.fillRect(16, y + 6, w - 32, 12);
      ctx.fillStyle = col;
      ctx.fillRect(16, y + 6, Math.min(w - 32, (rho / 2.0) * (w - 32)), 12);
    });
    return;
  }

  // Interactive Water (T, log10 P) Phase Diagram for Polymorphs & Phase Modes
  plotTag.textContent = 'Water (T, P) Phase Diagram (Click to jump)';
  const padL = 34, padR = 14, padT = 16, padB = 26;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const toX = (tK) => padL + (Math.max(0, Math.min(1, (tK - 50) / 3550))) * pw;
  const toY = (pMPa) => {
    const lp = Math.log10(Math.max(0.0001, pMPa));
    return padT + ph - ((lp - (-4)) / 9.4) * ph; // 10^-4 to 10^5.4 MPa
  };

  // Shaded thermodynamic domains
  const domains = [
    [50, 273, 0.0001, 210, 'rgba(110,243,196,0.14)', 'Ih/XI'],
    [50, 350, 210, 2150, 'rgba(138,180,255,0.16)', 'II·III·V·VI'],
    [50, 1100, 2150, 62000, 'rgba(255,159,89,0.15)', 'VII / VIII'],
    [50, 1500, 62000, 250000, 'rgba(255,209,102,0.15)', 'Ice X'],
    [1750, 3600, 95000, 250000, 'rgba(255,107,139,0.22)', 'XVIII'],
    [273, 647, 0.0006, 210, 'rgba(59,130,246,0.16)', 'Liquid'],
    [647, 3600, 22, 95000, 'rgba(180,142,255,0.12)', 'Supercritical'],
  ];
  domains.forEach(([t0, t1, p0, p1, fill, lbl]) => {
    const x0 = toX(t0), x1 = toX(t1);
    const y0 = toY(p1), y1 = toY(p0);
    ctx.fillStyle = fill;
    ctx.fillRect(x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0));
    ctx.fillStyle = 'rgba(220,232,255,0.82)';
    ctx.font = '9px Inter, sans-serif';
    if (x1 - x0 > 24 && y1 - y0 > 13) ctx.fillText(lbl, x0 + 3, y0 + 11);
  });

  ctx.strokeStyle = 'rgba(138,180,255,0.32)';
  ctx.strokeRect(padL, padT, pw, ph);

  // Triple point & critical point markers
  [[273.16, 0.000612, '#ffd166'], [647.1, 22.064, '#f39bd2']].forEach(([tk, pm, col]) => {
    ctx.beginPath();
    ctx.arc(toX(tk), toY(pm), 3.2, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  });

  // Active point
  const activeT = state.mode === 'phase' ? state.phaseTempK : (POLYMORPH_BY_ID.get(state.polyId)?.tRepK ?? 255);
  const activeP = state.mode === 'phase' ? state.phasePressMPa : (POLYMORPH_BY_ID.get(state.polyId)?.pRepMPa ?? 0.1);
  ctx.beginPath();
  ctx.arc(toX(activeT), toY(activeP), 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#6ef3c4';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.lineWidth = 1;

  ctx.fillStyle = '#b0b9d6';
  ctx.font = '10px Inter, sans-serif';
  ctx.fillText('50 K', padL, h - 7);
  ctx.fillText('1800 K', toX(1800) - 16, h - 7);
  ctx.fillText('3600 K', w - 36, h - 7);
  ctx.fillText('P', 10, padT + ph * 0.5);
}

// ─── Inspector & UI Updates ──────────────────────────────────────────────────
function updateInspector() {
  inspActions.innerHTML = '';

  if (state.mode === 'snowflake') {
    const snow = generateSnowflakeCells({
      tempC: state.snowTempC,
      supersat: state.snowSat,
      steps: state.snowSteps,
      seed: state.snowSeed,
      cloudHistory: state.snowCloudHistory,
    });
    inspBadges.innerHTML = `<span class="badge is-good">${renderTex('D_{6h}')} Symmetry</span><span class="badge">${snow.habitInfo.family}</span>`;
    inspTitle.textContent = snow.habitInfo.habit;
    inspSub.innerHTML = `Hexagonal ${renderTex('\\mathrm{I_h}')} Lattice · ${snow.cellCount} crystal cells`;
    inspEqBox.innerHTML = `<div>${renderTex(`T = ${state.snowTempC.toFixed(1)}\\;^\\circ\\mathrm{C},\\; \\sigma = ${state.snowSat.toFixed(2)}\\;\\mathrm{g/m^3}`)}</div><div class="eq-meta">Growth follows anisotropic basal vs. prism edge kinetics of Ice ${renderTex('\\mathrm{I_h}')}.</div>`;
    inspProps.innerHTML = [
      ['Diameter', `${snow.diameterMm.toFixed(2)} mm`],
      ['Crystal Mass', renderTex(`${snow.massUg.toFixed(2)}\\;\\mu\\mathrm{g}`)],
      ['Aspect Ratio c/a', snow.habitInfo.cOverA.toFixed(2)],
      ['Crystal Basis', renderTex('a = 4.52\\;\\mathrm{\\AA},\\; c = 7.36\\;\\mathrm{\\AA}')],
    ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${l}</div><div class="prop-val">${v}</div></div>`).join('');
    inspNote.textContent = snow.habitInfo.note;
  } else if (state.mode === 'cube') {
    const phys = computeIceCubePhysics({
      polyId: state.cubePolyId,
      freezeMode: state.freezeMode,
      freezeProgress: state.freezeProgress,
      liquidKey: state.liquidKey,
      tyndall: state.tyndall,
    });
    inspBadges.innerHTML = [
      `<span class="badge ${phys.floats ? 'is-good' : 'is-warn'}">${phys.floats ? 'Floats' : 'Sinks'}</span>`,
      `<span class="badge">Clarity ${phys.clarityPct}%</span>`,
    ].join('');
    inspTitle.innerHTML = `Ice ${renderTex(phys.poly.tex)} Cube`;
    inspSub.textContent = `Immersed in ${phys.liquid.name}`;
    inspEqBox.innerHTML = `<div>${renderTex(`f_{\\text{sub}} = \\frac{\\rho_{\\text{ice}}}{\\rho_{\\text{liq}}} = \\frac{${phys.poly.density.toFixed(3)}}{${phys.liquid.density.toFixed(3)}} = ${(phys.poly.density / phys.liquid.density).toFixed(3)}`)}</div>`;
    inspProps.innerHTML = [
      ['Ice Density', renderTex(`${phys.poly.density.toFixed(3)}\\;\\mathrm{g/cm^3}`)],
      ['Submerged Volume', phys.floats ? `${(phys.submergedFraction * 100).toFixed(1)}%` : '100% (Bottom)'],
      ['Expansion ΔV/V', `${phys.volumeExpansionPct >= 0 ? '+' : ''}${phys.volumeExpansionPct.toFixed(1)}%`],
      ['Trapped Bubbles', `${phys.bubbles.length} (${state.freezeMode})`],
    ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${l}</div><div class="prop-val">${v}</div></div>`).join('');
    inspNote.textContent = state.freezeMode === 'directional'
      ? 'Insulated top-down freezing pushes dissolved N₂/O₂ gases down ahead of the flat ice front, yielding 97% optically clear ice.'
      : state.freezeMode === 'allSides'
        ? 'Ordinary freezer trays freeze inward from all 6 walls, trapping dissolved air bubbles inside a cloudy fractured core.'
        : 'Flash freezing nucleates thousands of microscopic crystals & air pockets instantaneously.';
  } else if (state.mode === 'polymorphs') {
    const poly = POLYMORPH_BY_ID.get(state.polyId) || ICE_POLYMORPHS[0];
    const cr = buildIceCrystal3D(poly.id);
    inspBadges.innerHTML = `<span class="badge is-good">${poly.crystalSystem}</span><span class="badge">${poly.protonOrder}</span>`;
    inspTitle.innerHTML = `${poly.name} (${renderTex(poly.tex)})`;
    inspSub.innerHTML = `Space Group: ${renderTex(poly.spaceGroupTex)} · ${poly.ringSizes}`;
    inspEqBox.innerHTML = `<div>${renderTex(`\\rho = ${poly.density.toFixed(3)}\\;\\mathrm{g/cm^3},\\; d_{\\mathrm{O\\text{-}O}} \\approx ${cr.stats.ooDistA.toFixed(2)}\\;\\mathrm{\\AA}`)}</div><div class="eq-meta">Lattice cell sample: ${cr.stats.oCount} O, ${cr.stats.hCount} H</div>`;
    inspProps.innerHTML = [
      ['Temp Range', poly.tRangeK],
      ['Pressure Range', poly.pRangeMPa],
      ['O–O Neighbors', String(cr.stats.coordNum)],
      ['Where Found', poly.environment],
    ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${l}</div><div class="prop-val">${v}</div></div>`).join('');
    inspNote.textContent = poly.note;
  } else {
    const ph = classifyWaterPhase(state.phaseTempK, state.phasePressMPa);
    inspBadges.innerHTML = `<span class="badge is-good">${ph.state.toUpperCase()}</span><span class="badge">${ph.phaseId}</span>`;
    inspTitle.textContent = ph.label;
    inspSub.innerHTML = ph.poly ? `Space Group ${renderTex(ph.poly.spaceGroupTex)}` : 'Disordered Molecular / Fluid State';
    inspEqBox.innerHTML = `<div>${renderTex(`T = ${state.phaseTempK}\\;\\mathrm{K},\\; P = ${state.phasePressMPa < 1 ? state.phasePressMPa.toFixed(4) : state.phasePressMPa.toFixed(1)}\\;\\mathrm{MPa}`)}</div>`;
    inspProps.innerHTML = [
      ['Phase State', ph.label],
      ['Density ρ', ph.poly ? renderTex(`${ph.poly.density.toFixed(3)}\\;\\mathrm{g/cm^3}`) : ph.state === 'gas' ? 'Low vapor' : '~1.0 g/cm³'],
      ['Proton Order', ph.poly ? ph.poly.protonOrder : 'Thermal tumbling'],
      ['Ring Topology', ph.poly ? ph.poly.ringSizes : 'Transient H-bonds'],
    ].map(([l, v]) => `<div class="prop-card"><div class="prop-label">${l}</div><div class="prop-val">${v}</div></div>`).join('');
    inspNote.textContent = ph.poly ? ph.poly.note : 'Thermal kinetic energy exceeds hydrogen-bond lattice locking, allowing water molecules to diffuse or expand freely.';
  }

  // Bidirectional Matter Atlas links
  const mbBtn = document.createElement('a');
  mbBtn.className = 'icon-btn primary';
  mbBtn.href = bridge.urlFor('moleculeBuilder', { preset: 'water' });
  mbBtn.textContent = 'Inspect H₂O Molecule in 3D →';
  inspActions.appendChild(mbBtn);

  const qmBtn = document.createElement('a');
  qmBtn.className = 'icon-btn';
  qmBtn.href = bridge.urlFor('quantumMechanics', { mode: 'hybrid', type: 'sp3' });
  qmBtn.textContent = 'Inspect sp³ Orbitals of O (104.5°) →';
  inspActions.appendChild(qmBtn);

  const ptBtn = document.createElement('a');
  ptBtn.className = 'icon-btn';
  ptBtn.href = bridge.urlFor('periodicTable', { z: 8, elements: 'H,O' });
  ptBtn.textContent = 'Inspect H & O in Periodic Table →';
  inspActions.appendChild(ptBtn);

  drawInspectorPlot();
}

function updateModeUI() {
  scopeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)));
  snowControls.hidden = state.mode !== 'snowflake';
  cubeControls.hidden = state.mode !== 'cube';
  polyControls.hidden = state.mode !== 'polymorphs';
  phaseControls.hidden = state.mode !== 'phase';
}

function setMode(newMode) {
  state.mode = newMode;
  updateModeUI();
  updateInspector();
  rebuildStage({ resetView: true });
  announce(`Switched Ice Lab to ${newMode} mode.`);
}

// ─── Populate Controls & Wire Events ─────────────────────────────────────────
ICE_POLYMORPHS.forEach((p) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mini-chip' + (p.id === state.polyId ? ' is-selected' : '');
  btn.dataset.id = p.id;
  btn.innerHTML = renderTex(p.tex);
  btn.addEventListener('click', () => {
    state.polyId = p.id;
    polyGrid.querySelectorAll('.mini-chip').forEach((b) => b.classList.toggle('is-selected', b.dataset.id === state.polyId));
    updateInspector();
    rebuildStage();
  });
  polyGrid.appendChild(btn);

  const opt = document.createElement('option');
  opt.value = p.id;
  opt.textContent = `${p.name} (${p.density.toFixed(2)} g/cm³)`;
  if (p.id === state.cubePolyId) opt.selected = true;
  cubePolySelect.appendChild(opt);
});

Object.values(TANK_LIQUIDS).forEach((liq) => {
  const opt = document.createElement('option');
  opt.value = liq.key;
  opt.textContent = `${liq.name} (${liq.density.toFixed(3)} g/cm³)`;
  if (liq.key === state.liquidKey) opt.selected = true;
  liquidSelect.appendChild(opt);
});

PLANETARY_PRESETS.forEach((pr) => {
  const opt = document.createElement('option');
  opt.value = pr.key;
  opt.textContent = pr.name;
  planetSelect.appendChild(opt);
});

// Snowflake events
snowTempSlider.addEventListener('input', () => {
  state.snowTempC = parseFloat(snowTempSlider.value);
  snowTempVal.textContent = `${state.snowTempC.toFixed(1)} °C`;
  updateInspector();
  rebuildStage();
});
snowSatSlider.addEventListener('input', () => {
  state.snowSat = parseFloat(snowSatSlider.value);
  snowSatVal.textContent = `${state.snowSat.toFixed(2)} g/m³`;
  updateInspector();
  rebuildStage();
});
snowStepsSlider.addEventListener('input', () => {
  state.snowSteps = parseInt(snowStepsSlider.value, 10);
  snowStepsVal.textContent = String(state.snowSteps);
  updateInspector();
  rebuildStage();
});
snowGrowBtn.addEventListener('click', () => {
  state.snowGrowLive = !state.snowGrowLive;
  if (state.snowGrowLive && state.snowSteps >= 72) state.snowSteps = 14;
  snowGrowBtn.setAttribute('aria-pressed', String(state.snowGrowLive));
  snowGrowBtn.textContent = state.snowGrowLive ? '⏸ Pause Growth' : '▶ Grow Live';
});
snowSeedBtn.addEventListener('click', () => {
  state.snowSeed = (state.snowSeed + 1) % 999;
  updateInspector();
  rebuildStage();
});
snowCloudBtn.addEventListener('click', () => {
  state.snowCloudHistory = !state.snowCloudHistory;
  snowCloudBtn.setAttribute('aria-pressed', String(state.snowCloudHistory));
  snowCloudTag.textContent = state.snowCloudHistory ? 'On' : 'Off';
  updateInspector();
  rebuildStage();
});
snowAxesBtn.addEventListener('click', () => {
  state.showSnowAxes = !state.showSnowAxes;
  snowAxesBtn.setAttribute('aria-pressed', String(state.showSnowAxes));
  snowAxesTag.textContent = state.showSnowAxes ? 'On' : 'Off';
  rebuildStage();
});

// Cube events
freezeModeSelect.addEventListener('change', () => {
  state.freezeMode = freezeModeSelect.value;
  updateInspector();
  rebuildStage();
});
freezeProgSlider.addEventListener('input', () => {
  state.freezeProgress = parseInt(freezeProgSlider.value, 10);
  freezeProgVal.textContent = `${state.freezeProgress}%`;
  updateInspector();
  rebuildStage();
});
cubePolySelect.addEventListener('change', () => {
  state.cubePolyId = cubePolySelect.value;
  updateInspector();
  rebuildStage();
});
liquidSelect.addEventListener('change', () => {
  state.liquidKey = liquidSelect.value;
  updateInspector();
  rebuildStage();
});
tyndallBtn.addEventListener('click', () => {
  state.tyndall = !state.tyndall;
  tyndallBtn.setAttribute('aria-pressed', String(state.tyndall));
  tyndallTag.textContent = state.tyndall ? 'On' : 'Off';
  updateInspector();
  rebuildStage();
});

// Polymorph toggles
hbondsBtn.addEventListener('click', () => {
  state.showHbonds = !state.showHbonds;
  hbondsBtn.setAttribute('aria-pressed', String(state.showHbonds));
  hbondsTag.textContent = state.showHbonds ? 'On' : 'Off';
  rebuildStage();
});
sublatticeBtn.addEventListener('click', () => {
  state.highlightSublattices = !state.highlightSublattices;
  sublatticeBtn.setAttribute('aria-pressed', String(state.highlightSublattices));
  sublatticeTag.textContent = state.highlightSublattices ? 'On' : 'Off';
  rebuildStage();
});
thermalBtn.addEventListener('click', () => {
  state.thermalMotion = !state.thermalMotion;
  thermalBtn.setAttribute('aria-pressed', String(state.thermalMotion));
  thermalTag.textContent = state.thermalMotion ? 'On' : 'Off';
});

// Phase diagram events
function syncPhaseReadouts() {
  phaseTempVal.textContent = `${state.phaseTempK} K`;
  phasePressVal.textContent = state.phasePressMPa >= 1000
    ? `${(state.phasePressMPa / 1000).toFixed(1)} GPa`
    : state.phasePressMPa >= 1
      ? `${state.phasePressMPa.toFixed(1)} MPa`
      : `${state.phasePressMPa.toFixed(4)} MPa`;
}

planetSelect.addEventListener('change', () => {
  const pr = PLANETARY_PRESETS.find((x) => x.key === planetSelect.value);
  if (!pr) return;
  state.phaseTempK = pr.tempK;
  state.phasePressMPa = pr.pressMPa;
  phaseTempSlider.value = String(pr.tempK);
  phasePressSlider.value = String(Math.log10(Math.max(0.0001, pr.pressMPa)));
  syncPhaseReadouts();
  updateInspector();
  rebuildStage();
});
phaseTempSlider.addEventListener('input', () => {
  state.phaseTempK = parseInt(phaseTempSlider.value, 10);
  syncPhaseReadouts();
  updateInspector();
  rebuildStage();
});
phasePressSlider.addEventListener('input', () => {
  state.phasePressMPa = Math.pow(10, parseFloat(phasePressSlider.value));
  syncPhaseReadouts();
  updateInspector();
  rebuildStage();
});

// Clickable 2D Canvas Plots (Nakaya & Phase Diagram)
icePlotCanvas.addEventListener('click', (e) => {
  const rect = icePlotCanvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const w = rect.width;
  const h = rect.height;

  if (state.mode === 'snowflake') {
    const padL = 32, padR = 14, padT = 18, padB = 26;
    const u = Math.max(0, Math.min(1, (x - padL) / (w - padL - padR)));
    const v = Math.max(0, Math.min(1, 1 - (y - padT) / (h - padT - padB)));
    state.snowTempC = Number((-u * 40).toFixed(1));
    state.snowSat = Number((0.02 + v * 0.30).toFixed(2));
    snowTempSlider.value = String(state.snowTempC);
    snowTempVal.textContent = `${state.snowTempC} °C`;
    snowSatSlider.value = String(state.snowSat);
    snowSatVal.textContent = `${state.snowSat} g/m³`;
    updateInspector();
    rebuildStage();
  } else if (state.mode === 'phase' || state.mode === 'polymorphs') {
    const padL = 34, padR = 14, padT = 16, padB = 26;
    const u = Math.max(0, Math.min(1, (x - padL) / (w - padL - padR)));
    const v = Math.max(0, Math.min(1, 1 - (y - padT) / (h - padT - padB)));
    state.phaseTempK = Math.round(50 + u * 3550);
    state.phasePressMPa = Math.pow(10, -4 + v * 9.4);
    if (state.mode !== 'phase') state.mode = 'phase';
    phaseTempSlider.value = String(state.phaseTempK);
    phasePressSlider.value = String(Math.log10(Math.max(0.0001, state.phasePressMPa)));
    syncPhaseReadouts();
    updateModeUI();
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
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  if (e.key === '1') setMode('snowflake');
  else if (e.key === '2') setMode('cube');
  else if (e.key === '3') setMode('polymorphs');
  else if (e.key === '4') setMode('phase');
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
let snowGrowAccum = 0;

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

  if (state.mode === 'snowflake' && state.snowGrowLive && !prefersReducedMotion) {
    snowGrowAccum += dt;
    if (snowGrowAccum > 0.12) {
      snowGrowAccum = 0;
      if (state.snowSteps < 76) {
        state.snowSteps += 2;
        snowStepsSlider.value = String(state.snowSteps);
        snowStepsVal.textContent = String(state.snowSteps);
        updateInspector();
        rebuildStage();
      } else {
        state.snowGrowLive = false;
        snowGrowBtn.setAttribute('aria-pressed', 'false');
        snowGrowBtn.textContent = '▶ Grow Live';
      }
    }
  } else if (state.mode === 'cube' && cubeActor && !prefersReducedMotion) {
    const bob = cubeActor.floats ? Math.sin(t * 1.4) * 0.08 : 0;
    cubeActor.group.position.y = cubeActor.targetY + bob;
    cubeActor.group.rotation.y = Math.sin(t * 0.4) * 0.14;
  } else if ((state.mode === 'polymorphs' || state.mode === 'phase') && state.thermalMotion && !prefersReducedMotion) {
    for (const o of crystalActors) {
      o.mesh.position.set(
        o.basePos.x + Math.sin(t * 5.0 + o.phase) * 0.025,
        o.basePos.y + Math.cos(t * 4.5 + o.phase) * 0.025,
        o.basePos.z
      );
    }
    for (const sp of superionicProtons) {
      sp.mesh.position.set(
        sp.basePos.x + Math.sin(t * 4.2 + sp.seed) * 0.85,
        sp.basePos.y + Math.cos(t * 3.7 + sp.seed * 1.3) * 0.85,
        sp.basePos.z + Math.sin(t * 4.9 + sp.seed * 0.7) * 0.85
      );
    }
    for (const fm of fluidMolecules) {
      fm.group.position.set(
        fm.basePos.x + Math.sin(t * fm.speed + fm.phase) * fm.amp,
        fm.basePos.y + Math.cos(t * fm.speed * 0.9 + fm.phase) * fm.amp,
        fm.basePos.z + Math.sin(t * fm.speed * 1.1 + fm.phase * 0.7) * fm.amp
      );
      fm.group.rotation.x = t * 0.9 + fm.phase;
      fm.group.rotation.y = t * 0.7 + fm.phase;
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
syncPhaseReadouts();
renderer.setSize(window.innerWidth, window.innerHeight, false);
setMode(state.mode);
animate();
