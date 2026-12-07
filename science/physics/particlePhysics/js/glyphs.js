import * as THREE from 'three';

/**
 * Physically grounded 3D quantum-field glyphs for Standard Model particles
 * and coiled QCD gluon springs for Quark Forge.
 */

class HelixCurve extends THREE.Curve {
  constructor(radius = 0.35, length = 1.8, turns = 4.5, handedness = 1) {
    super();
    this.radius = radius;
    this.length = length;
    this.turns = turns;
    this.handedness = handedness;
  }

  getPoint(t, target = new THREE.Vector3()) {
    const x = (t - 0.5) * this.length;
    const envelope = Math.sin(Math.PI * t) * 0.25 + 0.75;
    const angle = t * this.turns * Math.PI * 2 * this.handedness;
    const r = this.radius * (t < 0.08 || t > 0.92 ? Math.sin((t < 0.5 ? t : 1 - t) / 0.08 * (Math.PI / 2)) : envelope);
    return target.set(x, Math.cos(angle) * r, Math.sin(angle) * r);
  }
}

function makeSpinHalfArrow(axisColor = 0xffd166, detailed = false) {
  const pivot = new THREE.Group();
  // For s = 1/2, cos(theta) = 1/sqrt(3) -> theta ~ 54.74 deg quantum spin precession angle
  const tilt = new THREE.Group();
  tilt.rotation.z = -Math.acos(1 / Math.sqrt(3));
  pivot.add(tilt);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, detailed ? 1.55 : 1.35, 10),
    new THREE.MeshBasicMaterial({ color: axisColor })
  );
  shaft.position.y = 0.22;
  tilt.add(shaft);

  const head = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.28, 12),
    new THREE.MeshBasicMaterial({ color: axisColor })
  );
  head.position.y = detailed ? 1.05 : 0.94;
  tilt.add(head);

  if (detailed) {
    // Translucent spin precession cone
    const coneH = 0.92;
    const coneR = coneH * Math.tan(Math.acos(1 / Math.sqrt(3)));
    const coneGeo = new THREE.ConeGeometry(coneR, coneH, 28, 1, true);
    coneGeo.rotateX(Math.PI);
    const coneMat = new THREE.MeshBasicMaterial({
      color: axisColor,
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.y = coneH * 0.5;
    pivot.add(cone);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(coneR, 0.015, 8, 36),
      new THREE.MeshBasicMaterial({ color: axisColor, transparent: true, opacity: 0.42 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = coneH;
    pivot.add(rim);
  }

  return pivot;
}

function buildPhotonGlyph(particle, detailed) {
  const root = new THREE.Group();
  const group = new THREE.Group();
  group.rotation.z = 0.28;
  group.rotation.y = -0.35;
  root.add(group);

  const len = detailed ? 2.6 : 2.15;
  const half = len / 2;
  const segs = 48;
  const amp = detailed ? 0.62 : 0.52;
  const k = Math.PI * 3.2;

  // Propagation axis vector k
  const axisGeo = new THREE.CylinderGeometry(0.022, 0.022, len, 8);
  axisGeo.rotateZ(-Math.PI / 2);
  group.add(new THREE.Mesh(axisGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })));

  const tipGeo = new THREE.ConeGeometry(0.095, 0.24, 12);
  tipGeo.rotateZ(-Math.PI / 2);
  const tip = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: 0xffe680 }));
  tip.position.x = half + 0.08;
  group.add(tip);

  // Ribbon meshes for orthogonal E (vertical) and B (horizontal) fields
  const eRibbonGeo = new THREE.BufferGeometry();
  const bRibbonGeo = new THREE.BufferGeometry();
  const eLineGeo = new THREE.BufferGeometry();
  const bLineGeo = new THREE.BufferGeometry();

  const ribbonVertCount = (segs + 1) * 2;
  eRibbonGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ribbonVertCount * 3), 3));
  bRibbonGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ribbonVertCount * 3), 3));
  eLineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((segs + 1) * 3), 3));
  bLineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((segs + 1) * 3), 3));

  const indices = [];
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  eRibbonGeo.setIndex(indices);
  bRibbonGeo.setIndex(indices);

  const eColor = new THREE.Color(particle.color || '#ffe680');
  const bColor = new THREE.Color('#7ad7ff');

  group.add(new THREE.Mesh(eRibbonGeo, new THREE.MeshBasicMaterial({ color: eColor, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })));
  group.add(new THREE.Mesh(bRibbonGeo, new THREE.MeshBasicMaterial({ color: bColor, transparent: true, opacity: 0.30, side: THREE.DoubleSide, depthWrite: false })));
  group.add(new THREE.Line(eLineGeo, new THREE.LineBasicMaterial({ color: eColor })));
  group.add(new THREE.Line(bLineGeo, new THREE.LineBasicMaterial({ color: bColor })));

  // Field vector rungs
  const rungCount = detailed ? 11 : 7;
  const eRungs = [];
  const bRungs = [];
  const rungGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 6);
  const eRungMat = new THREE.MeshBasicMaterial({ color: eColor, transparent: true, opacity: 0.8 });
  const bRungMat = new THREE.MeshBasicMaterial({ color: bColor, transparent: true, opacity: 0.78 });

  for (let i = 0; i < rungCount; i++) {
    const u = (i + 0.5) / rungCount;
    const x = -half + u * len;
    const er = new THREE.Mesh(rungGeo, eRungMat);
    er.position.x = x;
    group.add(er);
    eRungs.push({ mesh: er, x });

    const br = new THREE.Mesh(rungGeo, bRungMat);
    br.rotation.x = Math.PI / 2;
    br.position.x = x;
    group.add(br);
    bRungs.push({ mesh: br, x });
  }

  const updateWave = (t) => {
    const ePos = eRibbonGeo.attributes.position.array;
    const bPos = bRibbonGeo.attributes.position.array;
    const elPos = eLineGeo.attributes.position.array;
    const blPos = bLineGeo.attributes.position.array;
    const phase = t * 3.8;

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const x = -half + u * len;
      const env = Math.sin(u * Math.PI); // Gaussian-like packet taper
      const val = Math.sin(u * k - phase) * amp * (0.35 + 0.65 * env);

      const vi = i * 6;
      ePos[vi] = x; ePos[vi + 1] = 0; ePos[vi + 2] = 0;
      ePos[vi + 3] = x; ePos[vi + 4] = val; ePos[vi + 5] = 0;

      bPos[vi] = x; bPos[vi + 1] = 0; bPos[vi + 2] = 0;
      bPos[vi + 3] = x; bPos[vi + 4] = 0; bPos[vi + 5] = val;

      const li = i * 3;
      elPos[li] = x; elPos[li + 1] = val; elPos[li + 2] = 0;
      blPos[li] = x; blPos[li + 1] = 0; blPos[li + 2] = val;
    }

    eRibbonGeo.attributes.position.needsUpdate = true;
    bRibbonGeo.attributes.position.needsUpdate = true;
    eLineGeo.attributes.position.needsUpdate = true;
    bLineGeo.attributes.position.needsUpdate = true;

    for (const r of eRungs) {
      const u = (r.x + half) / len;
      const env = Math.sin(u * Math.PI);
      const val = Math.sin(u * k - phase) * amp * (0.35 + 0.65 * env);
      r.mesh.scale.y = Math.max(0.02, Math.abs(val));
      r.mesh.position.y = val * 0.5;
    }
    for (const r of bRungs) {
      const u = (r.x + half) / len;
      const env = Math.sin(u * Math.PI);
      const val = Math.sin(u * k - phase) * amp * (0.35 + 0.65 * env);
      r.mesh.scale.y = Math.max(0.02, Math.abs(val));
      r.mesh.position.z = val * 0.5;
    }
  };

  updateWave(0);
  root.userData.animate = (t) => updateWave(t);
  return root;
}

function buildGluonGlyph(detailed) {
  const root = new THREE.Group();
  const coilGroup = new THREE.Group();
  coilGroup.rotation.z = 0.42;
  coilGroup.rotation.y = 0.3;
  root.add(coilGroup);

  const length = detailed ? 2.25 : 1.85;
  const turns = detailed ? 5.5 : 4.5;
  const curve = new HelixCurve(detailed ? 0.44 : 0.36, length, turns, 1);
  const segs = 110;
  const tubeGeo = new THREE.TubeGeometry(curve, segs, detailed ? 0.088 : 0.075, 10, false);

  // Vertex color SU(3)_c gradient: Red -> Gold -> Anti-Red (Cyan)
  const posAttr = tubeGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cRed = new THREE.Color('#ff4d6d');
  const cMid = new THREE.Color('#ffd166');
  const cAnti = new THREE.Color('#3be8ff');
  const tmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const u = Math.min(1, Math.max(0, (posAttr.getX(i) + length * 0.5) / length));
    if (u < 0.5) tmp.copy(cRed).lerp(cMid, u * 2);
    else tmp.copy(cMid).lerp(cAnti, (u - 0.5) * 2);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  tubeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const tubeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: 0x3b2a10,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.22,
  });
  const springMesh = new THREE.Mesh(tubeGeo, tubeMat);
  coilGroup.add(springMesh);

  // QCD color & anticolor vertex endpoints
  const endGeo = new THREE.SphereGeometry(0.16, 16, 12);
  const leftEnd = new THREE.Mesh(endGeo, new THREE.MeshBasicMaterial({ color: 0xff4d6d }));
  leftEnd.position.x = -length * 0.5;
  const rightEnd = new THREE.Mesh(endGeo, new THREE.MeshBasicMaterial({ color: 0x3be8ff }));
  rightEnd.position.x = length * 0.5;
  coilGroup.add(leftEnd, rightEnd);

  if (detailed) {
    const octetColors = [0xff4d6d, 0x5ef29d, 0x5ca9ff];
    octetColors.forEach((col, i) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.72, 0.018, 8, 36),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35 })
      );
      ring.rotation.y = Math.PI / 2;
      ring.position.x = (i - 1) * 0.55;
      coilGroup.add(ring);
    });
  }

  root.userData.animate = (t) => {
    springMesh.rotation.x = t * 2.2;
    coilGroup.scale.x = 1 + 0.05 * Math.sin(t * 3.4);
    coilGroup.rotation.y = 0.3 + t * 0.55;
  };
  return root;
}

function buildWeakBosonGlyph(particle, detailed) {
  const root = new THREE.Group();
  const isChargedW = particle.id === 'W';
  const baseCol = new THREE.Color(particle.color || (isChargedW ? '#ffae42' : '#f5b041'));

  // Dense massive vector core + exponentially damped Yukawa aura
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(detailed ? 0.52 : 0.44, 24, 18),
    new THREE.MeshStandardMaterial({ color: baseCol, emissive: baseCol, emissiveIntensity: 0.4, roughness: 0.2, metalness: 0.3 })
  );
  root.add(core);

  const yukawaAura = new THREE.Mesh(
    new THREE.SphereGeometry(detailed ? 1.12 : 0.96, 18, 14),
    new THREE.MeshBasicMaterial({ color: baseCol, wireframe: true, transparent: true, opacity: 0.18 })
  );
  root.add(yukawaAura);

  // 3 orthogonal massive spin-1 polarization states (transverse + longitudinal)
  const triad = new THREE.Group();
  root.add(triad);
  const axisLen = detailed ? 1.55 : 1.32;
  const rodGeo = new THREE.CylinderGeometry(0.024, 0.024, axisLen, 8);
  const capGeo = new THREE.ConeGeometry(0.075, 0.19, 10);
  const dirs = [
    { rot: [0, 0, -Math.PI / 2], pos: [axisLen * 0.5, 0, 0], col: 0xffe680 },
    { rot: [0, 0, 0], pos: [0, axisLen * 0.5, 0], col: 0xffd166 },
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0, axisLen * 0.5], col: isChargedW ? 0xff6b8b : 0x8ab4ff },
  ];

  dirs.forEach((d) => {
    const mat = new THREE.MeshBasicMaterial({ color: d.col });
    const rod = new THREE.Mesh(rodGeo, mat);
    rod.rotation.set(...d.rot);
    triad.add(rod);

    const capPlus = new THREE.Mesh(capGeo, mat);
    capPlus.rotation.set(...d.rot);
    capPlus.position.set(...d.pos);
    triad.add(capPlus);
  });

  if (isChargedW) {
    // Asymmetric chiral +/- dipole arcs representing W+ / W- charge & parity violation
    const arcPos = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.032, 10, 32, Math.PI * 1.15),
      new THREE.MeshBasicMaterial({ color: 0x6ef3c4 })
    );
    arcPos.rotation.set(0.7, 0.4, 0.2);
    const arcNeg = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.032, 10, 32, Math.PI * 1.15),
      new THREE.MeshBasicMaterial({ color: 0xff6b8b })
    );
    arcNeg.rotation.set(-0.7, 0.4 + Math.PI, -0.2);
    triad.add(arcPos, arcNeg);
  } else {
    // Neutral symmetric Z0 weak-current rings
    const ringA = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.028, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0xffe680, transparent: true, opacity: 0.72 })
    );
    ringA.rotation.x = Math.PI / 3;
    const ringB = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.028, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0x8ab4ff, transparent: true, opacity: 0.58 })
    );
    ringB.rotation.y = Math.PI / 3;
    triad.add(ringA, ringB);
  }

  root.userData.animate = (t) => {
    triad.rotation.y = t * 0.9;
    triad.rotation.x = Math.sin(t * 0.65) * 0.25;
    const pulse = 1 + 0.06 * Math.sin(t * 3.8);
    yukawaAura.scale.setScalar(pulse);
  };
  return root;
}

function buildHiggsGlyph(particle, detailed) {
  const root = new THREE.Group();
  const baseCol = new THREE.Color(particle.color || '#f39bd2');

  // Spin-0 scalar excitation: NO spin arrow!
  // 3D "Mexican-hat" quartic potential V(phi) = -mu^2 |phi|^2 + lambda |phi|^4
  const wellGroup = new THREE.Group();
  wellGroup.position.y = -0.2;
  wellGroup.rotation.x = 0.28;
  root.add(wellGroup);

  const pts = [];
  const valleyR = detailed ? 0.85 : 0.72;
  const maxR = detailed ? 1.32 : 1.12;
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const r = (i / steps) * maxR;
    const u = r / valleyR;
    const v = 0.55 * Math.pow(u * u - 1, 2) - 0.35;
    pts.push(new THREE.Vector2(r, v));
  }
  const latheGeo = new THREE.LatheGeometry(pts, 28);
  const latheMat = new THREE.MeshBasicMaterial({
    color: baseCol,
    wireframe: true,
    transparent: true,
    opacity: detailed ? 0.26 : 0.20,
  });
  wellGroup.add(new THREE.Mesh(latheGeo, latheMat));

  // Vacuum valley ring (v = 246 GeV broken symmetry circle)
  const vevRing = new THREE.Mesh(
    new THREE.TorusGeometry(valleyR, 0.025, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.72 })
  );
  vevRing.rotation.x = Math.PI / 2;
  vevRing.position.y = -0.35;
  wellGroup.add(vevRing);

  // Isotropic scalar core pulsing radially in the broken-symmetry potential
  const scalarCore = new THREE.Mesh(
    new THREE.SphereGeometry(detailed ? 0.44 : 0.38, 24, 18),
    new THREE.MeshStandardMaterial({ color: baseCol, emissive: baseCol, emissiveIntensity: 0.48, roughness: 0.18 })
  );
  scalarCore.position.y = 0.18;
  root.add(scalarCore);

  // Outward isotropic Yukawa scalar wave shells (spin-0 spherical symmetry)
  const rippleA = new THREE.Mesh(
    new THREE.SphereGeometry(0.65, 18, 14),
    new THREE.MeshBasicMaterial({ color: baseCol, transparent: true, opacity: 0.18, depthWrite: false })
  );
  rippleA.position.y = 0.18;
  const rippleB = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, depthWrite: false })
  );
  rippleB.position.y = 0.18;
  root.add(rippleA, rippleB);

  // Goldstone vacuum marble circling inside the Mexican-hat trough
  const vevOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd166 })
  );
  wellGroup.add(vevOrb);

  root.userData.animate = (t) => {
    const s = 1 + 0.11 * Math.sin(t * 3.0);
    scalarCore.scale.setScalar(s);
    const rPhaseA = (t * 0.6) % 1;
    rippleA.scale.setScalar(0.65 + rPhaseA * 0.9);
    rippleA.material.opacity = 0.24 * (1 - rPhaseA);
    const rPhaseB = (t * 0.6 + 0.5) % 1;
    rippleB.scale.setScalar(0.55 + rPhaseB * 0.85);
    rippleB.material.opacity = 0.20 * (1 - rPhaseB);

    vevOrb.position.set(Math.cos(t * 1.4) * valleyR, -0.34, Math.sin(t * 1.4) * valleyR);
    wellGroup.rotation.y = t * 0.25;
  };
  return root;
}

function buildQuarkGlyph(particle, detailed) {
  const root = new THREE.Group();
  const baseCol = new THREE.Color(particle.color || '#ff6b8b');
  const genRadius = 0.34 + (particle.gen - 1) * 0.085;

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(genRadius, 24, 18),
    new THREE.MeshStandardMaterial({ color: baseCol, emissive: baseCol, emissiveIntensity: 0.36, roughness: 0.22 })
  );
  root.add(core);

  // Massive top quark extra Yukawa corona
  if (particle.id === 't') {
    const corona = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.035, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0xf39bd2, transparent: true, opacity: 0.55 })
    );
    corona.rotation.x = Math.PI / 2;
    root.add(corona);
  }

  // Spin-1/2 precession arrow
  const spinPivot = makeSpinHalfArrow(0xffd166, detailed);
  root.add(spinPivot);

  // SU(3)_c Red / Green / Blue confinement flux loops (unique to color-charged quarks)
  const colorGroup = new THREE.Group();
  root.add(colorGroup);
  const qcdColors = [0xff4d6d, 0x5ef29d, 0x5ca9ff];
  const loopR = detailed ? 0.96 : 0.82;

  qcdColors.forEach((col, i) => {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(loopR, detailed ? 0.03 : 0.025, 8, 36),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72 })
    );
    loop.rotation.set(Math.PI / 3, (i * Math.PI) / 3, i * 0.55);
    colorGroup.add(loop);

    const node = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial({ color: col }));
    const theta = (i / 3) * Math.PI * 2;
    node.position.set(Math.cos(theta) * loopR * 0.85, Math.sin(theta) * 0.35, Math.sin(theta) * loopR * 0.85);
    colorGroup.add(node);
  });

  root.userData.animate = (t) => {
    spinPivot.rotation.y = t * 1.9;
    colorGroup.rotation.y = -t * 0.75;
    colorGroup.rotation.z = Math.sin(t * 0.6) * 0.18;
  };
  return root;
}

function buildChargedLeptonGlyph(particle, detailed) {
  const root = new THREE.Group();
  const baseCol = new THREE.Color(particle.color || '#6ef3c4');
  const genRadius = 0.28 + (particle.gen - 1) * 0.095;

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(genRadius, 24, 18),
    new THREE.MeshStandardMaterial({ color: baseCol, emissive: baseCol, emissiveIntensity: 0.42, roughness: 0.18 })
  );
  root.add(core);

  const spinPivot = makeSpinHalfArrow(0xffe680, detailed);
  root.add(spinPivot);

  // Generation shells (1 for e, 2 for mu, 3 for tau) — pure electroweak, zero color arcs
  const shellsGroup = new THREE.Group();
  root.add(shellsGroup);
  for (let g = 0; g < particle.gen; g++) {
    const r = 0.58 + g * 0.23;
    const shell = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.022, 8, 40),
      new THREE.MeshBasicMaterial({ color: baseCol, transparent: true, opacity: 0.7 - g * 0.15 })
    );
    shell.rotation.set(Math.PI / 2.4 + g * 0.45, g * 0.7, 0);
    shellsGroup.add(shell);
  }

  // Radial U(1)_EM electric field needles
  const dirs = detailed
    ? [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0.7,0.7,0],[-0.7,0.7,0],[0,0.7,0.7],[0,0.7,-0.7]]
    : [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]];
  const needleGeo = new THREE.CylinderGeometry(0.015, 0.015, detailed ? 0.44 : 0.36, 6);
  const needleMat = new THREE.MeshBasicMaterial({ color: 0x8ab4ff, transparent: true, opacity: 0.72 });
  const up = new THREE.Vector3(0, 1, 0);

  for (const d of dirs) {
    const v = new THREE.Vector3(...d).normalize();
    const nMesh = new THREE.Mesh(needleGeo, needleMat);
    nMesh.position.copy(v).multiplyScalar(genRadius + 0.34);
    nMesh.quaternion.setFromUnitVectors(up, v);
    shellsGroup.add(nMesh);
  }

  root.userData.animate = (t) => {
    spinPivot.rotation.y = t * 2.1;
    shellsGroup.rotation.y = t * 0.65;
  };
  return root;
}

function buildNeutrinoGlyph(particle, detailed) {
  const root = new THREE.Group();
  const baseCol = new THREE.Color(particle.color || '#9cf7da');

  // Ghostly minimal wave-packet core (virtually massless, neutral, weak-only)
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 16, 12),
    new THREE.MeshPhysicalMaterial({ color: baseCol, emissive: baseCol, emissiveIntensity: 0.3, transparent: true, opacity: 0.45, roughness: 0.1 })
  );
  root.add(core);

  // Left-handed chiral helix around momentum axis (weak force couples to left-handed chirality)
  const helixGroup = new THREE.Group();
  helixGroup.rotation.z = 0.35;
  root.add(helixGroup);

  const curve = new HelixCurve(detailed ? 0.38 : 0.32, detailed ? 2.1 : 1.75, 2.5 + particle.gen * 0.6, -1);
  const ribbonMat = new THREE.MeshBasicMaterial({ color: baseCol, transparent: true, opacity: 0.78 });
  const helixMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, 0.045, 8, false), ribbonMat);
  helixGroup.add(helixMesh);

  // Momentum / opposite spin vector arrows indicating left-handed helicity (S dot p < 0)
  const spinPivot = makeSpinHalfArrow(0x8de2f7, detailed);
  spinPivot.scale.setScalar(0.8);
  root.add(spinPivot);

  const flavorPhaseColor = [new THREE.Color('#9cf7da'), new THREE.Color('#8de2f7'), new THREE.Color('#b48eff')];

  root.userData.animate = (t) => {
    helixMesh.rotation.x = -t * 2.4;
    spinPivot.rotation.y = -t * 1.5;
    // Subtle PMNS 3-flavor oscillation shimmer
    const mixIdx = Math.floor((t * 0.45 + particle.gen - 1) % 3);
    const nextIdx = (mixIdx + 1) % 3;
    const f = (t * 0.45 + particle.gen - 1) % 1;
    ribbonMat.color.copy(flavorPhaseColor[mixIdx]).lerp(flavorPhaseColor[nextIdx], f);
  };
  return root;
}

export function createParticleGlyph(particle, { detailed = false } = {}) {
  let glyph;
  if (particle.id === 'gamma') glyph = buildPhotonGlyph(particle, detailed);
  else if (particle.id === 'g') glyph = buildGluonGlyph(detailed);
  else if (particle.id === 'W' || particle.id === 'Z') glyph = buildWeakBosonGlyph(particle, detailed);
  else if (particle.id === 'H') glyph = buildHiggsGlyph(particle, detailed);
  else if (particle.family === 'quark') glyph = buildQuarkGlyph(particle, detailed);
  else if (particle.id === 'nue' || particle.id === 'numu' || particle.id === 'nutau') glyph = buildNeutrinoGlyph(particle, detailed);
  else glyph = buildChargedLeptonGlyph(particle, detailed);

  // Invisible raycasting sphere for smooth picking across non-spherical glyphs
  const hitTarget = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 12, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitTarget.userData = { particle };
  glyph.add(hitTarget);

  glyph.userData.particle = particle;
  glyph.userData.hitTarget = hitTarget;
  return glyph;
}

const GLUON_SPRING_PTS = 72;

export function createGluonSpring() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GLUON_SPRING_PTS * 3), 3));
  const colors = new Float32Array(GLUON_SPRING_PTS * 3);
  const cA = new THREE.Color('#ff4d6d');
  const cMid = new THREE.Color('#ffd166');
  const cB = new THREE.Color('#3be8ff');
  const tmp = new THREE.Color();

  for (let i = 0; i < GLUON_SPRING_PTS; i++) {
    const u = i / (GLUON_SPRING_PTS - 1);
    if (u < 0.5) tmp.copy(cA).lerp(cMid, u * 2);
    else tmp.copy(cMid).lerp(cB, (u - 0.5) * 2);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  return new THREE.Line(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }));
}

const _dir = new THREE.Vector3();
const _up = new THREE.Vector3();
const _u = new THREE.Vector3();
const _v = new THREE.Vector3();

export function updateGluonSpring(line, posA, posB, t) {
  const arr = line.geometry.attributes.position.array;
  _dir.subVectors(posB, posA);
  const len = _dir.length();
  if (len < 1e-4) return;
  _dir.divideScalar(len);

  _up.set(0, 1, 0);
  if (Math.abs(_dir.y) > 0.92) _up.set(1, 0, 0);
  _u.crossVectors(_dir, _up).normalize();
  _v.crossVectors(_dir, _u).normalize();

  const turns = 6;
  const amp = Math.min(0.24, len * 0.09);

  for (let i = 0; i < GLUON_SPRING_PTS; i++) {
    const s = i / (GLUON_SPRING_PTS - 1);
    const envelope = Math.sin(s * Math.PI);
    const angle = s * turns * Math.PI * 2 - t * 6.0;
    const r = amp * envelope;
    const cx = posA.x + _dir.x * (s * len);
    const cy = posA.y + _dir.y * (s * len);
    const cz = posA.z + _dir.z * (s * len);

    const cosA = Math.cos(angle) * r;
    const sinA = Math.sin(angle) * r;
    const idx = i * 3;
    arr[idx] = cx + _u.x * cosA + _v.x * sinA;
    arr[idx + 1] = cy + _u.y * cosA + _v.y * sinA;
    arr[idx + 2] = cz + _u.z * cosA + _v.z * sinA;
  }
  line.geometry.attributes.position.needsUpdate = true;
}
