import * as THREE from 'three';
import { buildBoschMiterSaw254 } from '../miterSawGcm254';
import { computeMiterCleatLocalZ } from '../../utils/engine/dimensions';
import type { SceneBuildContext } from './sceneBuildTypes';
import type { TopLayoutData } from './topLayoutComputed';
import { buildMiterCoverAssembly, buildStowedCoverOnShelf } from './miterCoverHelper';

export function buildMiterSawAndStandSection(ctx: SceneBuildContext, layout: TopLayoutData) {
  const { config, dims } = ctx.model;
  if (!config.includeMiterSaw) return;

  const effTopTM = dims.effectiveTopT / 1000;
  const frameL = dims.frameL / 1000;
  const frameD = dims.frameD / 1000;
  const apronT = dims.apronT / 1000;
  const apronH = dims.apronH / 1000;
  const strH = dims.strH / 1000;
  const frameOffsetZ = layout.isBackOnlyOverhang ? layout.ovM / 2 : 0;

  const {
    hasMiterCutout,
    miterRotDeg,
    miterRotRad,
    miterIsRot90,
    miterCutW,
    miterCutD,
    miterOpenBack,
    miterOpenFront,
    miterOpenLeft,
    miterOpenRight,
    miterCenterX,
    miterCenterZ,
    mCutMinX,
    mCutMaxX,
    mCutMinZ,
    mCutMaxZ
  } = layout;

  const miterTableH = 0.1;
  const miterBaseY = hasMiterCutout ? effTopTM - miterTableH : effTopTM;

  const miterModel = buildBoschMiterSaw254(
    config.miterSawAngleDeg ?? 0,
    config.miterSawBevelDeg ?? 0
  );
  miterModel.position.set(miterCenterX, miterBaseY, miterCenterZ);
  miterModel.rotation.y = miterRotRad;
  miterModel.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      if (m.material && !Array.isArray(m.material)) {
        m.material = m.material.clone();
      }
      m.userData = {
        partKey: 'hw_miter_saw',
        label: 'Serra de Esquadria Telescópica Bosch 254 mm',
        module: 'Equipamento Embutido',
        dimensions: hasMiterCutout
          ? `574 × 779 × 645 mm (Rebaixo ${Math.round(miterCutW * 1000)} × ${Math.round(miterCutD * 1000)} mm • Rente ao Tampo)`
          : '574 × 779 × 645 mm • Corte 0°: 90 × 310 mm',
        material: '1.800 W • Disco 254 mm • 4.800 rpm',
        weightLabel: '17.9 kg'
      };
      ctx.selectableMeshes.push(m);
    }
  });
  miterModel.visible = !config.closeMiterCutout;
  ctx.miterSawGroup.add(miterModel);

  if (!hasMiterCutout) return;

  const shelfT = config.shelfThicknessMm / 1000;
  const pedT = shelfT;
  const rawHalfW = miterIsRot90 ? 0.17 : 0.25;
  const rawHalfD = miterIsRot90 ? 0.25 : 0.17;
  const pedCenterX = miterCenterX - Math.sin(miterRotRad) * 0.03;
  const pedCenterZ = miterCenterZ - Math.cos(miterRotRad) * 0.03;
  const minBoundX = -frameL / 2 + apronT;
  const maxBoundX = frameL / 2 - apronT;
  const minBoundZ = frameOffsetZ - (frameD / 2 - apronT);
  const maxBoundZ = frameOffsetZ + (frameD / 2 - apronT);
  const snapThresh = 0.045;
  let standX0 = Math.max(minBoundX, pedCenterX - rawHalfW);
  let standX1 = Math.min(maxBoundX, pedCenterX + rawHalfW);
  let standZ0 = Math.max(minBoundZ, pedCenterZ - rawHalfD);
  let standZ1 = Math.min(maxBoundZ, pedCenterZ + rawHalfD);
  if (miterOpenLeft || standX0 - minBoundX < snapThresh) standX0 = minBoundX;
  if (miterOpenRight || maxBoundX - standX1 < snapThresh) standX1 = maxBoundX;
  if (miterOpenBack || standZ0 - minBoundZ < snapThresh) standZ0 = minBoundZ;
  if (miterOpenFront || maxBoundZ - standZ1 < snapThresh) standZ1 = maxBoundZ;
  const pedW = standX1 - standX0;
  const pedD = standZ1 - standZ0;
  if (pedW < 0.12 || pedD < 0.12) return;

  const deployedStrY =
    -(config.workingHeightMm / 1000 - effTopTM) + config.stretcherHeightFromFloorMm / 1000;
  const shelfTopY = deployedStrY + strH / 2 + shelfT;
  const pedestalH = config.includeLowerShelf ? Math.max(pedT + 0.03, miterBaseY - shelfTopY) : miterTableH + pedT;
  const sideH = Math.max(0.02, pedestalH - pedT);
  const standBottomY = miterBaseY - pedestalH;

  const standGroup = new THREE.Group();
  standGroup.position.set((standX0 + standX1) / 2, 0, (standZ0 + standZ1) / 2);
  standGroup.rotation.y = miterRotRad;
  const boxW = miterIsRot90 ? pedD : pedW;
  const boxD = miterIsRot90 ? pedW : pedD;

  const stPocketDepth = Math.min(0.01, pedT * 0.55);
  const stOuterT = Math.max(0.003, pedT - stPocketDepth);
  const stSlotLen = 0.036;
  const stSlotW = 0.009;
  const stScrewMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.85 });

  const addStandStadium = (shape: THREE.Shape, cx: number, cy: number, horiz: boolean) => {
    const r = stSlotW / 2;
    const hs = stSlotLen / 2 - r;
    const p = new THREE.Path();
    if (!horiz) {
      const topY = cy + stSlotLen / 2;
      const botCY = cy - hs;
      p.moveTo(cx - r, topY);
      p.lineTo(cx + r, topY);
      p.lineTo(cx + r, botCY);
      p.absarc(cx, botCY, r, 0, Math.PI, true);
      p.lineTo(cx - r, topY);
    } else {
      const lx = cx - hs;
      const rx = cx + hs;
      p.moveTo(lx, cy + r);
      p.lineTo(rx, cy + r);
      p.absarc(rx, cy, r, Math.PI / 2, -Math.PI / 2, true);
      p.lineTo(lx, cy - r);
      p.absarc(lx, cy, r, -Math.PI / 2, Math.PI / 2, true);
    }
    shape.holes.push(p);
  };

  const buildStandPanel = (opts: {
    w: number;
    h: number;
    axis: 'x' | 'z';
    pos: [number, number, number];
    inwardSign: number;
    partKey: string;
    label: string;
    dimLabel: string;
    cuts: Array<{ u: number; v: number; horiz: boolean }>;
  }) => {
    const { w, h, axis, pos, inwardSign, partKey, label, dimLabel, cuts } = opts;
    const makeBase = () => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, -h / 2);
      s.lineTo(w / 2, -h / 2);
      s.lineTo(w / 2, h / 2);
      s.lineTo(-w / 2, h / 2);
      s.closePath();
      return s;
    };
    const outerGeo = new THREE.ExtrudeGeometry(makeBase(), { depth: stOuterT, bevelEnabled: false });
    const innerShape = makeBase();
    for (const c of cuts) {
      const hw = c.horiz ? stSlotLen / 2 : stSlotW / 2;
      const hh = c.horiz ? stSlotW / 2 : stSlotLen / 2;
      if (
        c.u - hw > -w / 2 + 0.001 &&
        c.u + hw < w / 2 - 0.001 &&
        c.v - hh > -h / 2 + 0.001 &&
        c.v + hh < h / 2 - 0.001
      ) {
        addStandStadium(innerShape, c.u, c.v, c.horiz);
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.003, 10), stScrewMat);
        if (axis === 'z') {
          screw.rotation.x = Math.PI / 2;
          screw.position.set(pos[0] + c.u, pos[1] + c.v, pos[2] + inwardSign * (pedT / 2 - stPocketDepth + 0.0015));
        } else {
          screw.rotation.z = Math.PI / 2;
          screw.position.set(pos[0] + inwardSign * (pedT / 2 - stPocketDepth + 0.0015), pos[1] + c.v, pos[2] - c.u);
        }
        standGroup.add(screw);
      }
    }
    const innerGeo = new THREE.ExtrudeGeometry(innerShape, { depth: stPocketDepth, bevelEnabled: false });
    const outerMesh = new THREE.Mesh(outerGeo, ctx.makeWoodMat(ctx.woodTexV));
    const innerMesh = new THREE.Mesh(innerGeo, ctx.makeWoodMat(ctx.woodTexV));
    const outerStart = (axis === 'z' ? pos[2] : pos[0]) + (inwardSign > 0 ? -pedT / 2 : pedT / 2 - stOuterT);
    const innerStart = (axis === 'z' ? pos[2] : pos[0]) + (inwardSign > 0 ? pedT / 2 - stPocketDepth : -pedT / 2);
    if (axis === 'z') {
      outerMesh.position.set(pos[0], pos[1], outerStart);
      innerMesh.position.set(pos[0], pos[1], innerStart);
    } else {
      outerMesh.rotation.y = Math.PI / 2;
      innerMesh.rotation.y = Math.PI / 2;
      outerMesh.position.set(outerStart, pos[1], pos[2]);
      innerMesh.position.set(innerStart, pos[1], pos[2]);
    }
    ctx.tagPart(outerMesh, partKey, label, 'Prateleira Inferior', dimLabel, config.topMaterial);
    ctx.tagPart(innerMesh, partKey, label, 'Prateleira Inferior', dimLabel, config.topMaterial);
    standGroup.add(outerMesh, innerMesh);
  };

  const standTop = new THREE.Mesh(new THREE.BoxGeometry(boxW, pedT, boxD), ctx.makeWoodMat(ctx.woodTexH));
  standTop.position.set(0, miterBaseY - pedT / 2, 0);
  ctx.tagPart(
    standTop,
    'miter_stand_top',
    'Base Superior do Apoio (Serra de Esquadria)',
    'Prateleira Inferior',
    `${Math.round(boxW * 1000)} × ${Math.round(boxD * 1000)} × ${config.shelfThicknessMm} mm (Nível -100 mm)`,
    config.topMaterial
  );
  standGroup.add(standTop);

  const miterBoltMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
  const miterHoleMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
  const cosR = Math.cos(miterRotRad);
  const sinR = Math.sin(miterRotRad);
  const standCenterX = (standX0 + standX1) / 2;
  const standCenterZ = (standZ0 + standZ1) / 2;
  for (const [lx, lz] of [
    [-0.19, -0.153],
    [0.19, -0.153],
    [-0.19, 0.103],
    [0.19, 0.103]
  ]) {
    const wx = miterCenterX + lx * cosR + lz * sinR;
    const wz = miterCenterZ - lx * sinR + lz * cosR;
    if (wx >= standX0 + 0.015 && wx <= standX1 - 0.015 && wz >= standZ0 + 0.015 && wz <= standZ1 - 0.015) {
      const dx = wx - standCenterX;
      const dz = wz - standCenterZ;
      const sxLocal = dx * cosR - dz * sinR;
      const szLocal = dx * sinR + dz * cosR;

      const mHole = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, pedT + 0.001, 12), miterHoleMat);
      mHole.position.set(sxLocal, miterBaseY - pedT / 2, szLocal);
      standGroup.add(mHole);

      const mStud = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, pedT + 0.032, 10), miterBoltMat);
      mStud.position.set(sxLocal, miterBaseY - pedT / 2 + 0.004, szLocal);
      ctx.tagHardware(mStud, 'hw_miter_bolts');
      standGroup.add(mStud);

      for (const [ry, geo] of [
        [miterBaseY + 0.017, new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14)],
        [miterBaseY + 0.021, new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6)],
        [miterBaseY - pedT - 0.001, new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14)],
        [miterBaseY - pedT - 0.0055, new THREE.CylinderGeometry(0.007, 0.007, 0.007, 12)],
        [miterBaseY - pedT - 0.0095, new THREE.BoxGeometry(0.028, 0.009, 0.004)]
      ] as Array<[number, THREE.BufferGeometry]>) {
        const mesh = new THREE.Mesh(geo, miterBoltMat);
        mesh.position.set(sxLocal, ry, szLocal);
        ctx.tagHardware(mesh, 'hw_miter_bolts');
        standGroup.add(mesh);
      }
    }
  }

  if (config.includeLowerShelf) {
    const topV = sideH / 2 - stSlotLen / 2 - 0.002;
    for (const sx of [-1, 1]) {
      const sideCuts = [-boxD * 0.34, 0, boxD * 0.34].map((u) => ({ u, v: topV, horiz: false }));
      buildStandPanel({
        w: boxD,
        h: sideH,
        axis: 'x',
        pos: [sx * (boxW / 2 - pedT / 2), standBottomY + sideH / 2, 0],
        inwardSign: -sx,
        partKey: 'miter_stand_side',
        label: 'Lateral do Apoio (Serra de Esquadria)',
        dimLabel: `${Math.round(boxD * 1000)} × ${Math.round(sideH * 1000)} × ${config.shelfThicknessMm} mm`,
        cuts: sideCuts
      });
    }

    const backW = boxW - 2 * pedT;
    const endU = backW / 2 - stSlotLen / 2 - 0.002;
    const backCuts: Array<{ u: number; v: number; horiz: boolean }> = [];
    for (const s of [-1, 1]) {
      backCuts.push({ u: s * endU, v: sideH * 0.25, horiz: true }, { u: s * endU, v: -sideH * 0.25, horiz: true });
    }
    for (const u of [-backW * 0.26, 0, backW * 0.26]) backCuts.push({ u, v: topV, horiz: false });
    buildStandPanel({
      w: backW,
      h: sideH,
      axis: 'z',
      pos: [0, standBottomY + sideH / 2, -boxD / 2 + pedT / 2],
      inwardSign: 1,
      partKey: 'miter_stand_back',
      label: 'Painel Traseiro do Apoio (Serra de Esquadria)',
      dimLabel: `${Math.round(backW * 1000)} × ${Math.round(sideH * 1000)} × ${config.shelfThicknessMm} mm`,
      cuts: backCuts
    });

    const trackBotYM = config.includeFrontApronTTrack ? -apronH + 0.035 - 0.0095 : miterBaseY - pedT;
    const apronBoltY = Math.max(
      -apronH + 0.012,
      Math.min(
        miterBaseY - pedT - 0.012,
        config.includeFrontApronTTrack
          ? (trackBotYM - apronH) / 2
          : miterBaseY - pedT - Math.min(0.055, sideH * 0.4) / 2
      )
    );
    const frontRailH = Math.min(sideH, Math.max(Math.min(0.055, sideH * 0.4), miterBaseY - pedT - apronBoltY + 0.015));
    buildStandPanel({
      w: backW,
      h: frontRailH,
      axis: 'z',
      pos: [0, miterBaseY - pedT - frontRailH / 2, boxD / 2 - pedT / 2],
      inwardSign: -1,
      partKey: 'miter_stand_front',
      label: 'Reforço Frontal do Apoio (Serra de Esquadria)',
      dimLabel: `${Math.round(backW * 1000)} × ${Math.round(frontRailH * 1000)} × ${config.shelfThicknessMm} mm`,
      cuts: [
        { u: -endU, v: 0, horiz: true },
        { u: endU, v: 0, horiz: true },
        { u: 0, v: frontRailH / 2 - stSlotLen / 2 - 0.002, horiz: false }
      ]
    });

    const standApronTouch =
      (miterOpenFront && Math.abs(standZ1 - maxBoundZ) < 0.005) ||
      (miterOpenBack && Math.abs(standZ0 - minBoundZ) < 0.005) ||
      (miterOpenLeft && Math.abs(standX0 - minBoundX) < 0.005) ||
      (miterOpenRight && Math.abs(standX1 - maxBoundX) < 0.005);
    if (standApronTouch && apronBoltY > -apronH + 0.012 && apronBoltY < miterBaseY - pedT - 0.01) {
      for (const bx of [-backW * 0.32, backW * 0.32]) {
        const aHole = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, pedT + 0.001, 12), miterHoleMat);
        aHole.rotation.x = Math.PI / 2;
        aHole.position.set(bx, apronBoltY, boxD / 2 - pedT / 2);
        standGroup.add(aHole);

        const aStud = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, apronT + pedT + 0.022, 10), miterBoltMat);
        aStud.rotation.x = Math.PI / 2;
        aStud.position.set(bx, apronBoltY, boxD / 2 + (apronT - pedT) / 2 - 0.004);
        ctx.tagHardware(aStud, 'hw_miter_saw');
        standGroup.add(aStud);

        for (const [rz, geo, rotX] of [
          [boxD / 2 + apronT + 0.001, new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14), true],
          [boxD / 2 + apronT + 0.005, new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6), true],
          [boxD / 2 - pedT - 0.001, new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14), true],
          [boxD / 2 - pedT - 0.006, new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12), true],
          [boxD / 2 - pedT - 0.01, new THREE.BoxGeometry(0.028, 0.009, 0.004), false]
        ] as Array<[number, THREE.BufferGeometry, boolean]>) {
          const mesh = new THREE.Mesh(geo, miterBoltMat);
          if (rotX) mesh.rotation.x = Math.PI / 2;
          mesh.position.set(bx, apronBoltY, rz);
          ctx.tagHardware(mesh, 'hw_miter_saw');
          standGroup.add(mesh);
        }
      }
    }

    const bottomCleatD = Math.min(0.08, boxD * 0.25);
    const shelfL = dims.lowerShelfLength / 1000;
    const shelfD = dims.lowerShelfDepth / 1000;
    const standCX = (standX0 + standX1) / 2;
    const standCZ = (standZ0 + standZ1) / 2;
    const maxLocalZOnShelf =
      miterRotDeg === 90
        ? shelfL / 2 - standCX
        : miterRotDeg === 270
          ? standCX + shelfL / 2
          : miterRotDeg === 180
            ? standCZ - (frameOffsetZ - shelfD / 2)
            : frameOffsetZ + shelfD / 2 - standCZ;
    const strCount = config.stretcherCount ?? 1;
    const legCrossL = dims.legCrossRailLength / 1000;
    const strT = dims.strT / 1000;
    const strPairZ = Math.min(legCrossL / 2 - strT - 0.04, legCrossL * 0.28);
    const { bottomCleatZ, alignedStretcherZ } = computeMiterCleatLocalZ({
      miterRotDeg,
      boxD,
      pedT,
      bottomCleatD,
      maxLocalZOnShelf,
      standCZ,
      frameOffsetZ,
      strCount,
      strPairZ
    });
    const bottomCleatCuts = [
      { u: -endU, v: 0, horiz: true },
      { u: endU, v: 0, horiz: true }
    ];
    const bcOuterShape = new THREE.Shape();
    bcOuterShape.moveTo(-backW / 2, -bottomCleatD / 2);
    bcOuterShape.lineTo(backW / 2, -bottomCleatD / 2);
    bcOuterShape.lineTo(backW / 2, bottomCleatD / 2);
    bcOuterShape.lineTo(-backW / 2, bottomCleatD / 2);
    bcOuterShape.closePath();
    const bcInnerShape = bcOuterShape.clone();
    for (const c of bottomCleatCuts) {
      addStandStadium(bcInnerShape, c.u, c.v, c.horiz);
      const bcScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0014, 0.026, 8), stScrewMat);
      bcScrew.rotation.z = Math.PI / 2;
      bcScrew.position.set(c.u + (c.u > 0 ? 0.008 : -0.008), standBottomY + pedT - stPocketDepth + 0.0015, bottomCleatZ);
      standGroup.add(bcScrew);
    }
    const bcOuterMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(bcOuterShape, { depth: stOuterT, bevelEnabled: false }), ctx.makeWoodMat(ctx.woodTexH));
    const bcInnerMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(bcInnerShape, { depth: stPocketDepth, bevelEnabled: false }), ctx.makeWoodMat(ctx.woodTexH));
    bcOuterMesh.rotation.x = -Math.PI / 2;
    bcInnerMesh.rotation.x = -Math.PI / 2;
    bcOuterMesh.position.set(0, standBottomY, bottomCleatZ);
    bcInnerMesh.position.set(0, standBottomY + stOuterT, bottomCleatZ);
    const cleatDim = `${Math.round(backW * 1000)} × ${Math.round(bottomCleatD * 1000)} × ${config.shelfThicknessMm} mm`;
    ctx.tagPart(bcOuterMesh, 'miter_stand_bottom_front', 'Base Frontal Rebaixada do Apoio (Serra de Esquadria)', 'Prateleira Inferior', cleatDim, config.topMaterial);
    ctx.tagPart(bcInnerMesh, 'miter_stand_bottom_front', 'Base Frontal Rebaixada do Apoio (Serra de Esquadria)', 'Prateleira Inferior', cleatDim, config.topMaterial);
    standGroup.add(bcOuterMesh, bcInnerMesh);

    const underDepthM = config.includeLowerShelf ? shelfT + (alignedStretcherZ !== null ? strH : 0) : 0;
    const cleatBoltThroughH = pedT + underDepthM;
    for (const bx of [-backW * 0.32, backW * 0.32]) {
      const bHole = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, pedT + 0.001, 12), miterHoleMat);
      bHole.position.set(bx, standBottomY + pedT / 2, bottomCleatZ);
      standGroup.add(bHole);

      const bStudLen = cleatBoltThroughH + 0.022;
      const bStud = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, bStudLen, 10), miterBoltMat);
      bStud.position.set(bx, standBottomY + pedT + 0.011 - bStudLen / 2, bottomCleatZ);
      ctx.tagHardware(bStud, 'hw_miter_saw');
      standGroup.add(bStud);

      for (const [ry, geo] of [
        [standBottomY + pedT + 0.001, new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14)],
        [standBottomY + pedT + 0.006, new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12)],
        [standBottomY + pedT + 0.01, new THREE.BoxGeometry(0.028, 0.009, 0.004)],
        [standBottomY - underDepthM - 0.001, new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14)],
        [standBottomY - underDepthM - 0.005, new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6)]
      ] as Array<[number, THREE.BufferGeometry]>) {
        const mesh = new THREE.Mesh(geo, miterBoltMat);
        mesh.position.set(bx, ry, bottomCleatZ);
        ctx.tagHardware(mesh, 'hw_miter_saw');
        standGroup.add(mesh);
      }
    }
  }

  ctx.miterSawGroup.add(standGroup);

  if (config.closeMiterCutout) {
    buildMiterCoverAssembly(ctx, layout, {
      effTopTM,
      miterTableH,
      miterBaseY,
      pedT,
      standX0,
      standX1,
      standZ0,
      standZ1
    });
    if (config.includeLowerShelf) {
      const standSpanX = standX1 - standX0;
      const standSpanZ = standZ1 - standZ0;
      const coverW = Math.max(0.12, mCutMaxX - mCutMinX - 0.008);
      const coverD = Math.max(0.12, mCutMaxZ - mCutMinZ - 0.004);
      buildStowedCoverOnShelf(ctx, {
        cx: (standX0 + standX1) / 2,
        cz: (standZ0 + standZ1) / 2,
        botW: standSpanX,
        botD: standSpanZ,
        riserH: Math.max(0.015, miterTableH - effTopTM - pedT),
        riserL: Math.max(0.1, Math.min(standSpanZ - 0.004, coverD - 0.02)),
        coverW,
        coverD,
        holes: layout.miterCoverDogHolePoints,
        cutCenterX: (mCutMinX + mCutMaxX) / 2,
        cutCenterZ: (mCutMinZ + mCutMaxZ) / 2,
        labelPrefix: 'miter_cover'
      });
    }
  }
}
