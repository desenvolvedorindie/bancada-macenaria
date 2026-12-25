import * as THREE from 'three';
import { createPlateTopTexture, createProtractorTexture } from './routerTextures';
import { buildRt0700LowerLift } from './rt0700LowerLift';

/**
 * Modelo 3D fiel da Placa Elevatória CCIEAO (205 × 164 × 5 mm) com guia paralela extrudada,
 * goniômetro semicircular com transferidor, elevador 3 anéis vazado (115 × 101 mm) e Tupia Makita RT0700CX3.
 * Origem (0, 0, 0) no centro da face SUPERIOR da placa vermelha (y = 0 = nível rente ao tampo).
 */
export function buildRouterTableRt0700(options?: { underOnly?: boolean }): THREE.Group {
  const root = new THREE.Group();
  root.name = 'RouterTableRT0700CX3';
  const underOnly = Boolean(options?.underOnly);

  const redAnodizedMat = new THREE.MeshStandardMaterial({
    color: 0xc81e24,
    roughness: 0.3,
    metalness: 0.62
  });
  const redLiftMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.32,
    metalness: 0.58
  });
  const aluMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.25,
    metalness: 0.84
  });
  const aluBrushedMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.32,
    metalness: 0.78
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe8eef5,
    roughness: 0.16,
    metalness: 0.92
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.72
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x141418,
    roughness: 0.55,
    metalness: 0.12
  });
  const makitaTealMat = new THREE.MeshStandardMaterial({
    color: 0x007b8a,
    roughness: 0.42,
    metalness: 0.12
  });
  const bitYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.28,
    metalness: 0.42
  });

  const plateW = 0.205;
  const plateD = 0.164;
  const plateT = 0.005;
  const bitZ = underOnly ? 0 : -0.008;

  if (!underOnly) {
    const cornerR = 0.003;
    const miterSlotZ = -0.056;
    const miterSlotHalfW = 0.006;
    const slotXAbs = 0.089;
    const slotZ0 = -0.008;
    const slotZ1 = 0.072;
    const slotHalfW = 0.0032;
    const bitRingR = 0.022;

    const makePlateShape = (includeMiterCut: boolean) => {
      const s = new THREE.Shape();
      const hw = plateW / 2;
      const hd = plateD / 2;
      const notchW = 0.0022;
      const notchH = 0.0028;

      s.moveTo(-hw + cornerR, -hd);
      s.lineTo(hw - cornerR, -hd);
      s.absarc(hw - cornerR, -hd + cornerR, cornerR, -Math.PI / 2, 0, false);

      if (includeMiterCut) {
        s.lineTo(hw, miterSlotZ - miterSlotHalfW);
        s.lineTo(-hw, miterSlotZ - miterSlotHalfW);
        s.lineTo(-hw, -hd + cornerR);
        s.absarc(-hw + cornerR, -hd + cornerR, cornerR, Math.PI, Math.PI * 1.5, false);
        return s;
      }

      s.lineTo(hw, bitZ - notchH);
      s.lineTo(hw - notchW, bitZ);
      s.lineTo(hw, bitZ + notchH);
      s.lineTo(hw, hd - cornerR);
      s.absarc(hw - cornerR, hd - cornerR, cornerR, 0, Math.PI / 2, false);
      s.lineTo(-hw + cornerR, hd);
      s.absarc(-hw + cornerR, hd - cornerR, cornerR, Math.PI / 2, Math.PI, false);
      s.lineTo(-hw, bitZ + notchH);
      s.lineTo(-hw + notchW, bitZ);
      s.lineTo(-hw, bitZ - notchH);
      s.lineTo(-hw, -hd + cornerR);
      s.absarc(-hw + cornerR, -hd + cornerR, cornerR, Math.PI, Math.PI * 1.5, false);
      return s;
    };

    const addPlateThroughHoles = (shape: THREE.Shape, minZ = -1, maxZ = 1) => {
      if (bitZ - bitRingR > minZ && bitZ + bitRingR < maxZ) {
        const centerH = new THREE.Path();
        centerH.absarc(0, bitZ, bitRingR, 0, Math.PI * 2, true);
        shape.holes.push(centerH);
      }

      if (slotZ0 > minZ && slotZ1 < maxZ) {
        for (const sx of [-1, 1]) {
          const cx = sx * slotXAbs;
          const p = new THREE.Path();
          p.moveTo(cx - slotHalfW, slotZ0 + slotHalfW);
          p.lineTo(cx - slotHalfW, slotZ1 - slotHalfW);
          p.absarc(cx, slotZ1 - slotHalfW, slotHalfW, Math.PI, 0, true);
          p.lineTo(cx + slotHalfW, slotZ0 + slotHalfW);
          p.absarc(cx, slotZ0 + slotHalfW, slotHalfW, 0, Math.PI, true);
          shape.holes.push(p);
        }
      }

      for (const [hx, hz] of [
        [-0.072, -0.07],
        [0.072, -0.07],
        [-0.072, 0.068],
        [0.072, 0.068]
      ]) {
        if (hz - 0.004 > minZ && hz + 0.004 < maxZ) {
          const hp = new THREE.Path();
          hp.absarc(hx, hz, 0.0032, 0, Math.PI * 2, true);
          shape.holes.push(hp);
        }
      }

      const mountPairs: Array<[number, number]> = [
        [-0.035, bitZ - 0.031],
        [-0.029, bitZ - 0.024],
        [0.035, bitZ - 0.031],
        [0.029, bitZ - 0.024],
        [-0.035, bitZ + 0.031],
        [-0.029, bitZ + 0.024],
        [0.035, bitZ + 0.031],
        [0.029, bitZ + 0.024]
      ];
      for (const [hx, hz] of mountPairs) {
        if (hz - 0.003 > minZ && hz + 0.003 < maxZ) {
          const hp = new THREE.Path();
          hp.absarc(hx, hz, 0.0028, 0, Math.PI * 2, true);
          shape.holes.push(hp);
        }
      }

      const crankZ = bitZ + 0.044;
      if (crankZ - 0.005 > minZ && crankZ + 0.005 < maxZ) {
        const ch = new THREE.Path();
        ch.absarc(0, crankZ, 0.0045, 0, Math.PI * 2, true);
        shape.holes.push(ch);
      }
    };

    const botT = 0.0022;
    const topT = plateT - botT;
    const botShape = makePlateShape(false);
    addPlateThroughHoles(botShape);
    const botGeo = new THREE.ExtrudeGeometry(botShape, {
      depth: botT,
      bevelEnabled: false,
      curveSegments: 16
    });
    botGeo.rotateX(Math.PI / 2);
    const botPlateMesh = new THREE.Mesh(botGeo, redAnodizedMat);
    botPlateMesh.position.set(0, -topT, 0);
    root.add(botPlateMesh);

    const backBandShape = makePlateShape(true);
    addPlateThroughHoles(backBandShape, -plateD / 2, miterSlotZ - miterSlotHalfW);
    const backBandGeo = new THREE.ExtrudeGeometry(backBandShape, {
      depth: topT,
      bevelEnabled: false,
      curveSegments: 16
    });
    backBandGeo.rotateX(Math.PI / 2);
    const backBandMesh = new THREE.Mesh(backBandGeo, redAnodizedMat);
    root.add(backBandMesh);

    const frontBandShape = new THREE.Shape();
    const hw = plateW / 2;
    const hd = plateD / 2;
    const notchW = 0.0022;
    const notchH = 0.0028;
    const fz0 = miterSlotZ + miterSlotHalfW;
    frontBandShape.moveTo(-hw, fz0);
    frontBandShape.lineTo(hw, fz0);
    frontBandShape.lineTo(hw, bitZ - notchH);
    frontBandShape.lineTo(hw - notchW, bitZ);
    frontBandShape.lineTo(hw, bitZ + notchH);
    frontBandShape.lineTo(hw, hd - cornerR);
    frontBandShape.absarc(hw - cornerR, hd - cornerR, cornerR, 0, Math.PI / 2, false);
    frontBandShape.lineTo(-hw + cornerR, hd);
    frontBandShape.absarc(-hw + cornerR, hd - cornerR, cornerR, Math.PI / 2, Math.PI, false);
    frontBandShape.lineTo(-hw, bitZ + notchH);
    frontBandShape.lineTo(-hw + notchW, bitZ);
    frontBandShape.lineTo(-hw, bitZ - notchH);
    frontBandShape.closePath();
    addPlateThroughHoles(frontBandShape, fz0, hd);

    const frontBandGeo = new THREE.ExtrudeGeometry(frontBandShape, {
      depth: topT,
      bevelEnabled: false,
      curveSegments: 16
    });
    const posAttr = frontBandGeo.attributes.position;
    const uvAttr = frontBandGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      uvAttr.setXY(i, (vx + hw) / plateW, 1 - (vy + hd) / plateD);
    }
    uvAttr.needsUpdate = true;
    frontBandGeo.rotateX(Math.PI / 2);

    const plateTopTex = createPlateTopTexture();
    const plateTopMat = new THREE.MeshStandardMaterial({
      map: plateTopTex,
      roughness: 0.3,
      metalness: 0.56
    });
    const frontBandMesh = new THREE.Mesh(frontBandGeo, plateTopMat);
    root.add(frontBandMesh);

    const chamferMat = new THREE.MeshStandardMaterial({
      color: 0x8f151b,
      roughness: 0.35,
      metalness: 0.65,
      side: THREE.DoubleSide
    });
    for (const [hx, hz] of [
      [-0.072, -0.07],
      [0.072, -0.07],
      [-0.072, 0.068],
      [0.072, 0.068]
    ]) {
      const cone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0032, 0.0022, 16, 1, true),
        chamferMat
      );
      cone.position.set(hx, -0.001, hz);
      root.add(cone);
    }
    for (const [hx, hz] of [
      [-0.035, bitZ - 0.031],
      [0.035, bitZ - 0.031],
      [-0.035, bitZ + 0.031],
      [0.035, bitZ + 0.031]
    ]) {
      const screw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0036, 0.0024, 0.0018, 12),
        chromeMat
      );
      screw.position.set(hx, -0.0008, hz);
      root.add(screw);
    }

    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, bitRingR - 0.0003, 0, Math.PI * 2, false);
    const ringHole = new THREE.Path();
    ringHole.absarc(0, 0, 0.0095, 0, Math.PI * 2, true);
    ringShape.holes.push(ringHole);
    const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
      depth: 0.0024,
      bevelEnabled: false,
      curveSegments: 28
    });
    ringGeo.rotateX(Math.PI / 2);
    const insertRing = new THREE.Mesh(ringGeo, blackMat);
    insertRing.position.set(0, 0.0002, bitZ);
    root.add(insertRing);

    const pryNotch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.0012, 12),
      chamferMat
    );
    pryNotch.position.set(0, -0.0004, bitZ + bitRingR + 0.001);
    root.add(pryNotch);

    const bitShank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.018, 12),
      chromeMat
    );
    bitShank.position.set(0, 0.006, bitZ);
    root.add(bitShank);

    const bearing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0065, 0.0065, 0.005, 18),
      chromeMat
    );
    bearing.position.set(0, 0.004, bitZ);
    root.add(bearing);

    const bitBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0072, 0.0072, 0.015, 16),
      bitYellowMat
    );
    bitBody.position.set(0, 0.014, bitZ);
    root.add(bitBody);

    for (const ang of [0, Math.PI]) {
      const flute = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.0145, 0.004), darkSteelMat);
      flute.position.set(Math.cos(ang) * 0.0062, 0.014, bitZ + Math.sin(ang) * 0.0062);
      flute.rotation.y = ang;
      root.add(flute);
    }

    const fenceZ = 0.068;
    const fenceH = 0.02;
    const fenceD = 0.017;
    const fp = new THREE.Shape();
    fp.moveTo(-fenceD / 2, 0);
    fp.lineTo(fenceD / 2, 0);
    fp.lineTo(fenceD / 2, 0.005);
    fp.lineTo(fenceD / 2 - 0.004, 0.005);
    fp.lineTo(fenceD / 2 - 0.004, 0.011);
    fp.lineTo(fenceD / 2, 0.011);
    fp.lineTo(fenceD / 2, fenceH);
    fp.lineTo(0.0032, fenceH);
    fp.lineTo(0.0032, fenceH - 0.0025);
    fp.lineTo(0.0052, fenceH - 0.0025);
    fp.lineTo(0.0052, fenceH - 0.0075);
    fp.lineTo(-0.0052, fenceH - 0.0075);
    fp.lineTo(-0.0052, fenceH - 0.0025);
    fp.lineTo(-0.0032, fenceH - 0.0025);
    fp.lineTo(-0.0032, fenceH);
    fp.lineTo(-fenceD / 2, fenceH);
    fp.lineTo(-fenceD / 2, 0.011);
    fp.lineTo(-fenceD / 2 + 0.004, 0.011);
    fp.lineTo(-fenceD / 2 + 0.004, 0.005);
    fp.lineTo(-fenceD / 2, 0.005);
    fp.closePath();

    const fenceGeo = new THREE.ExtrudeGeometry(fp, {
      depth: plateW + 0.004,
      bevelEnabled: false
    });
    fenceGeo.rotateY(Math.PI / 2);
    fenceGeo.translate(-(plateW + 0.004) / 2, 0, 0);
    const fenceMesh = new THREE.Mesh(fenceGeo, aluMat);
    fenceMesh.position.set(0, 0, fenceZ);
    root.add(fenceMesh);

    for (const sx of [-1, 1]) {
      const fx = sx * slotXAbs;
      const stud = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0028, 0.0028, fenceH + 0.015, 10),
        chromeMat
      );
      stud.position.set(fx, (fenceH + 0.015) / 2 - 0.003, fenceZ);
      root.add(stud);

      const washer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.0014, 14),
        chromeMat
      );
      washer.position.set(fx, fenceH + 0.0008, fenceZ);
      root.add(washer);

      const wingHub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0048, 0.0048, 0.0065, 12),
        chromeMat
      );
      wingHub.position.set(fx, fenceH + 0.0045, fenceZ);
      root.add(wingHub);

      for (const wSide of [-1, 1]) {
        const wingEar = new THREE.Mesh(
          new THREE.BoxGeometry(0.0095, 0.0075, 0.0026),
          chromeMat
        );
        wingEar.position.set(fx + wSide * 0.0068, fenceH + 0.0075, fenceZ);
        wingEar.rotation.z = wSide * 0.32;
        wingEar.rotation.y = sx * 0.45;
        root.add(wingEar);
      }
    }

    const gaugeX = -0.008;
    const miterBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.0032, miterSlotHalfW * 1.9),
      aluBrushedMat
    );
    miterBar.position.set(0.028, -0.0011, miterSlotZ);
    root.add(miterBar);

    const protR = 0.032;
    const protShape = new THREE.Shape();
    protShape.absarc(0, 0, protR, 0, Math.PI, false);
    protShape.closePath();

    const arcSlot = new THREE.Path();
    const rIn = 0.02;
    const rOut = 0.025;
    arcSlot.absarc(0, 0, rOut, 0.28, Math.PI - 0.28, false);
    arcSlot.absarc(0, 0, rIn, Math.PI - 0.28, 0.28, true);
    arcSlot.closePath();
    protShape.holes.push(arcSlot);

    const protGeo = new THREE.ExtrudeGeometry(protShape, {
      depth: 0.0032,
      bevelEnabled: false,
      curveSegments: 28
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
    protGeo.rotateY(Math.PI / 2);

    const protMat = new THREE.MeshStandardMaterial({
      map: createProtractorTexture(),
      roughness: 0.28,
      metalness: 0.72
    });
    const protractorMesh = new THREE.Mesh(protGeo, protMat);
    protractorMesh.position.set(gaugeX + 0.012, 0.0008, miterSlotZ);
    root.add(protractorMesh);

    const miterFence = new THREE.Mesh(
      new THREE.BoxGeometry(0.0038, 0.016, 0.078),
      aluMat
    );
    miterFence.position.set(gaugeX + 0.014, 0.0085, miterSlotZ + 0.003);
    root.add(miterFence);

    const pivotScrew = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.0055, 12),
      chromeMat
    );
    pivotScrew.position.set(gaugeX + 0.007, 0.0045, miterSlotZ);
    root.add(pivotScrew);

    const lockKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0062, 0.0062, 0.0085, 18),
      chromeMat
    );
    lockKnob.position.set(gaugeX - 0.011, 0.006, miterSlotZ);
    root.add(lockKnob);
  }

  buildRt0700LowerLift(
    root,
    {
      redAnodizedMat,
      redLiftMat,
      aluBrushedMat,
      chromeMat,
      darkSteelMat,
      blackMat,
      makitaTealMat
    },
    plateT,
    bitZ
  );

  return root;
}
