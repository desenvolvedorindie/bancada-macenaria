import * as THREE from 'three';
import { createFnicelC8TopTexture, createProtractorTexture } from './routerTextures';
import { buildRt0700LowerLift } from './rt0700LowerLift';

/**
 * Modelo 3D fiel da Placa de Inserção CNC 240 × 200 × 5 mm (FNICEL C8 ou Placa Vermelha c/ Elevador 101 mm):
 * - Placa alumínio CNC 240 × 200 × 5 mm com escalas, rasgos laterais, canal T-Track frontal e tampas pretas
 * - Encosto bipartido em perfil de alumínio extrudado (60 mm alt.) + coletor acrílico fosco central (38 mm prof.)
 * - Régua de pressão / goniômetro (transferidor 0–180°) no trilho frontal
 * - Base transparente (FNICEL C8) ou Elevador 101 mm com 3 anéis vermelhos (240×200 + Guia 60) + tupia RT0700
 */
export function buildFnicelC8RouterTable(opts?: { redPlate?: boolean; withLift?: boolean }): THREE.Group {
  const root = new THREE.Group();
  root.name = opts?.withLift ? 'Lift240x200RouterTable' : 'FnicelC8RouterTable';

  const plateW = 0.24;
  const plateD = 0.2;
  const plateT = 0.005;
  const miterSlotZ = 0.062;
  const fenceZ = -0.062;

  const plateTopTex = createFnicelC8TopTexture();
  const protractorTex = createProtractorTexture();

  const plateTopMat = new THREE.MeshStandardMaterial({
    map: plateTopTex,
    color: opts?.redPlate ? 0xdc2626 : 0xffffff,
    roughness: 0.3,
    metalness: opts?.redPlate ? 0.55 : 0.72
  });
  const plateSideMat = new THREE.MeshStandardMaterial({
    color: opts?.redPlate ? 0xb91c1c : 0xcbd5e1,
    roughness: 0.28,
    metalness: opts?.redPlate ? 0.55 : 0.8
  });
  const aluExtrudedMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ec,
    roughness: 0.26,
    metalness: 0.82
  });
  const aluDarkChannelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.65
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.9
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.55,
    metalness: 0.12
  });
  const rubberBlackMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.85,
    metalness: 0.05
  });
  const redBitMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.28,
    metalness: 0.55
  });
  const tealMat = new THREE.MeshStandardMaterial({
    color: 0x00798c,
    roughness: 0.36,
    metalness: 0.14
  });
  const frostedAcrylicMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    transparent: true,
    opacity: 0.86,
    roughness: 0.38,
    metalness: 0.02
  });
  const clearBaseMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.42,
    roughness: 0.08,
    metalness: 0.04,
    transmission: 0.45
  });

  const makeRoundedRectShape = (w: number, d: number, r: number) => {
    const hw = w / 2;
    const hd = d / 2;
    const s = new THREE.Shape();
    s.moveTo(-hw + r, -hd);
    s.lineTo(hw - r, -hd);
    s.absarc(hw - r, -hd + r, r, -Math.PI / 2, 0, false);
    s.lineTo(hw, hd - r);
    s.absarc(hw - r, hd - r, r, 0, Math.PI / 2, false);
    s.lineTo(-hw + r, hd);
    s.absarc(-hw + r, hd - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(-hw, -hd + r);
    s.absarc(-hw + r, -hd + r, r, Math.PI, Math.PI * 1.5, false);
    return s;
  };

  const plateShape = makeRoundedRectShape(plateW, plateD, 0.004);

  const centerHole = new THREE.Path();
  centerHole.absarc(0, 0, 0.021, 0, Math.PI * 2, true);
  plateShape.holes.push(centerHole);

  const slotR = 0.00325;
  for (const sx of [-0.096, 0.096]) {
    const slot = new THREE.Path();
    const zTop = -0.084;
    const zBot = -0.004;
    slot.moveTo(sx - slotR, zTop);
    slot.lineTo(sx - slotR, zBot);
    slot.absarc(sx, zBot, slotR, Math.PI, 0, true);
    slot.lineTo(sx + slotR, zTop);
    slot.absarc(sx, zTop, slotR, 0, Math.PI, true);
    plateShape.holes.push(slot);
  }

  const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
    depth: plateT,
    bevelEnabled: false,
    curveSegments: 24
  });
  const posAttr = plateGeo.attributes.position;
  const uvAttr = plateGeo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    uvAttr.setXY(i, (vx + plateW / 2) / plateW, 1 - (vy + plateD / 2) / plateD);
  }
  uvAttr.needsUpdate = true;
  plateGeo.rotateX(Math.PI / 2);

  const plateMesh = new THREE.Mesh(plateGeo, [plateTopMat, plateSideMat]);
  plateMesh.position.set(0, 0, 0);
  root.add(plateMesh);

  const stepRingShape = new THREE.Shape();
  stepRingShape.absarc(0, 0, 0.0285, 0, Math.PI * 2, false);
  const stepRingHole = new THREE.Path();
  stepRingHole.absarc(0, 0, 0.021, 0, Math.PI * 2, true);
  stepRingShape.holes.push(stepRingHole);
  const stepRingGeo = new THREE.ExtrudeGeometry(stepRingShape, {
    depth: 0.0012,
    bevelEnabled: false,
    curveSegments: 32
  });
  stepRingGeo.rotateX(Math.PI / 2);
  const stepRing = new THREE.Mesh(
    stepRingGeo,
    new THREE.MeshStandardMaterial({ color: 0xb6c2cf, roughness: 0.35, metalness: 0.78 })
  );
  stepRing.position.set(0, 0.0002, 0);
  root.add(stepRing);

  const addCountersunkHole = (hx: number, hz: number, hasScrew = false) => {
    const chamfer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0044, 0.0024, 0.0012, 14),
      aluDarkChannelMat
    );
    chamfer.position.set(hx, -0.0003, hz);
    root.add(chamfer);
    if (hasScrew) {
      const head = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0036, 0.0036, 0.0008, 14),
        steelMat
      );
      head.position.set(hx, -0.0001, hz);
      root.add(head);
      for (const rot of [0, Math.PI / 2]) {
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.0042, 0.0004, 0.0008), blackMat);
        cross.rotation.y = rot;
        cross.position.set(hx, 0.0004, hz);
        root.add(cross);
      }
    }
  };
  for (const sx of [-0.0425, 0.0425]) {
    for (const sz of [-0.0425, 0.0425]) {
      addCountersunkHole(sx, sz, false);
    }
  }
  for (const sx of [-0.035, 0.035]) {
    for (const sz of [-0.03, 0.03]) {
      addCountersunkHole(sx, sz, true);
    }
  }
  for (const sx of [-0.098, 0.098]) {
    for (const sz of [-0.082, 0.082]) {
      addCountersunkHole(sx, sz, true);
    }
  }

  const slotChannel = new THREE.Mesh(
    new THREE.BoxGeometry(plateW - 0.002, 0.0025, 0.012),
    aluDarkChannelMat
  );
  slotChannel.position.set(0, -0.0008, miterSlotZ);
  root.add(slotChannel);
  for (const dz of [-0.0065, 0.0065]) {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(plateW - 0.002, 0.0009, 0.0014), aluExtrudedMat);
    lip.position.set(0, 0.0002, miterSlotZ + dz);
    root.add(lip);
  }

  const miterBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.145, 0.0036, 0.0105),
    aluExtrudedMat
  );
  miterBar.position.set(0.035, 0.0006, miterSlotZ);
  root.add(miterBar);

  const gaugeX = 0.055;
  const protR = 0.042;
  const protShape = new THREE.Shape();
  protShape.moveTo(-protR, 0);
  protShape.absarc(0, 0, protR, Math.PI, 0, true);
  protShape.closePath();
  const protGeo = new THREE.ExtrudeGeometry(protShape, {
    depth: 0.0028,
    bevelEnabled: false,
    curveSegments: 32
  });
  const pPos = protGeo.attributes.position;
  const pUv = protGeo.attributes.uv;
  for (let i = 0; i < pPos.count; i++) {
    const vx = pPos.getX(i);
    const vy = pPos.getY(i);
    pUv.setXY(i, (vx + protR) / (2 * protR), vy / protR);
  }
  pUv.needsUpdate = true;
  protGeo.rotateX(-Math.PI / 2);

  const protMat = new THREE.MeshStandardMaterial({
    map: protractorTex,
    roughness: 0.34,
    metalness: 0.55
  });
  const protMesh = new THREE.Mesh(protGeo, [protMat, aluExtrudedMat]);
  protMesh.position.set(gaugeX, 0.0028, miterSlotZ - 0.006);
  protMesh.rotation.y = Math.PI;
  root.add(protMesh);

  const gaugeFence = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.014, 0.095),
    aluExtrudedMat
  );
  gaugeFence.position.set(gaugeX - 0.002, 0.008, miterSlotZ - 0.004);
  gaugeFence.rotation.y = Math.PI / 2;
  root.add(gaugeFence);

  const gaugePivot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0045, 0.0045, 0.005, 16),
    steelMat
  );
  gaugePivot.position.set(gaugeX, 0.0058, miterSlotZ + 0.004);
  root.add(gaugePivot);

  const gaugeKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.007, 0.007, 0.0075, 18),
    steelMat
  );
  gaugeKnob.position.set(gaugeX, 0.007, miterSlotZ + 0.025);
  root.add(gaugeKnob);

  const fenceH = 0.06;
  const wingW = 0.088;
  const wingD = 0.018;
  for (const sx of [-1, 1]) {
    const wx = sx * (0.032 + wingW / 2);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(wingW, fenceH, wingD), aluExtrudedMat);
    wing.position.set(wx, fenceH / 2, fenceZ);
    root.add(wing);

    const topGroove = new THREE.Mesh(
      new THREE.BoxGeometry(wingW + 0.0005, 0.004, 0.005),
      aluDarkChannelMat
    );
    topGroove.position.set(wx, fenceH - 0.0018, fenceZ);
    root.add(topGroove);

    const faceGroove = new THREE.Mesh(
      new THREE.BoxGeometry(wingW + 0.0004, 0.0022, 0.001),
      aluDarkChannelMat
    );
    faceGroove.position.set(wx, fenceH * 0.78, fenceZ + wingD / 2 + 0.0002);
    root.add(faceGroove);

    for (const chY of [0.015, 0.032, 0.048]) {
      const chamber = new THREE.Mesh(
        new THREE.BoxGeometry(0.0015, 0.011, 0.01),
        aluDarkChannelMat
      );
      chamber.position.set(wx + sx * (wingW / 2 + 0.0003), chY, fenceZ);
      root.add(chamber);
    }

    const footTab = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.006, 0.018),
      aluExtrudedMat
    );
    footTab.position.set(sx * 0.096, 0.003, fenceZ - wingD / 2 - 0.009);
    root.add(footTab);

    const stud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.024, 12),
      steelMat
    );
    stud.position.set(sx * 0.096, 0.012, fenceZ - wingD / 2 - 0.01);
    root.add(stud);

    const wingNut = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.007, 0.004),
      steelMat
    );
    wingNut.position.set(sx * 0.096, 0.014, fenceZ - wingD / 2 - 0.01);
    wingNut.rotation.y = sx * 0.35;
    root.add(wingNut);
  }

  const shroudW = 0.064;
  const shroudD = 0.038;
  const shroudBackZ = fenceZ + wingD / 2 - shroudD / 2;
  const shroudShape = new THREE.Shape();
  shroudShape.moveTo(-shroudW / 2, 0);
  shroudShape.lineTo(shroudW / 2, 0);
  shroudShape.lineTo(shroudW / 2, fenceH);
  shroudShape.lineTo(-shroudW / 2, fenceH);
  shroudShape.closePath();
  const dustHole = new THREE.Path();
  dustHole.absarc(0, 0.033, 0.015, 0, Math.PI * 2, true);
  shroudShape.holes.push(dustHole);
  const shroudGeo = new THREE.ExtrudeGeometry(shroudShape, {
    depth: shroudD,
    bevelEnabled: false,
    curveSegments: 22
  });
  shroudGeo.translate(0, 0, -shroudD / 2);
  const shroudMesh = new THREE.Mesh(shroudGeo, frostedAcrylicMat);
  shroudMesh.position.set(0, 0, shroudBackZ);
  root.add(shroudMesh);

  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.026, 12), steelMat);
  shank.position.set(0, 0.004, 0);
  root.add(shank);

  const cutterBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.012, 0.015, 18),
    redBitMat
  );
  cutterBody.position.set(0, 0.012, 0);
  root.add(cutterBody);

  for (const ang of [0, Math.PI]) {
    const flute = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.0024), blackMat);
    flute.rotation.y = ang;
    flute.position.set(0, 0.012, 0);
    root.add(flute);
  }

  const bearing = new THREE.Mesh(new THREE.CylinderGeometry(0.0064, 0.0064, 0.0045, 16), steelMat);
  bearing.position.set(0, 0.022, 0);
  root.add(bearing);

  const bitCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.0025, 6), blackMat);
  bitCap.position.set(0, 0.025, 0);
  root.add(bitCap);

  if (opts?.withLift) {
    const redLiftMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.3,
      metalness: 0.58
    });
    buildRt0700LowerLift(
      root,
      {
        redAnodizedMat: redBitMat,
        redLiftMat,
        aluBrushedMat: aluExtrudedMat,
        chromeMat: steelMat,
        darkSteelMat: aluDarkChannelMat,
        blackMat,
        makitaTealMat: tealMat
      },
      plateT,
      0
    );
    return root;
  }

  const baseFlange = new THREE.Mesh(
    new THREE.BoxGeometry(0.088, 0.01, 0.08),
    clearBaseMat
  );
  baseFlange.position.set(0, -plateT - 0.005, 0);
  root.add(baseFlange);

  const clearCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0365, 0.0365, 0.099, 24, 1, true),
    clearBaseMat
  );
  clearCollar.position.set(0, -plateT - 0.01 - 0.0495, 0);
  root.add(clearCollar);

  const gripBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0372, 0.0372, 0.046, 24),
    rubberBlackMat
  );
  gripBand.position.set(0, -plateT - 0.068, 0);
  root.add(gripBand);

  const clampLug = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.022, 0.014), clearBaseMat);
  clampLug.position.set(0.038, -plateT - 0.068, 0);
  root.add(clampLug);
  const clampLever = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.028), blackMat);
  clampLever.position.set(0.046, -plateT - 0.068, 0.006);
  clampLever.rotation.y = 0.25;
  root.add(clampLever);

  const depthWheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.012, 16),
    blackMat
  );
  depthWheel.rotation.z = Math.PI / 2;
  depthWheel.position.set(-0.042, -plateT - 0.032, 0);
  root.add(depthWheel);

  const routerBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0325, 0.0325, 0.118, 24),
    steelMat
  );
  routerBody.position.set(0, -plateT - 0.072, 0);
  root.add(routerBody);

  const motorHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0345, 0.033, 0.054, 24),
    tealMat
  );
  motorHousing.position.set(0, -plateT - 0.155, 0);
  root.add(motorHousing);

  for (const sx of [-1, 1]) {
    const brushCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 14),
      blackMat
    );
    brushCap.rotation.z = Math.PI / 2;
    brushCap.position.set(sx * 0.035, -plateT - 0.145, 0);
    root.add(brushCap);
  }

  const cordBoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.0045, 0.034, 10),
    blackMat
  );
  cordBoot.position.set(0, -plateT - 0.195, -0.01);
  cordBoot.rotation.x = 0.22;
  root.add(cordBoot);

  return root;
}
