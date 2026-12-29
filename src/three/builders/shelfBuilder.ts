import * as THREE from 'three';
import { SceneBuildContext } from './sceneBuildTypes';
import { computeMiterCleatLocalZ } from '../../utils/engine/dimensions';
import { addChromeShelfHandle, addShelfClasp } from './shelfLatchesHelper';
import { addShelfPowerStrip } from './apronPanelBuilder';

export interface ShelfBuildParams {
  frameL: number;
  frameD: number;
  frameOffsetZ: number;
  apronT: number;
  legW: number;
  legFrameD: number;
  legCrossL: number;
  railH: number;
  strT: number;
  strH: number;
  hasSawCutout: boolean;
  sawCenterX: number;
  sawCenterZ: number;
  hasMiterCutout: boolean;
  miterRotDeg: number;
  miterRotRad: number;
  miterIsRot90: boolean;
  miterOpenBack: boolean;
  miterOpenFront: boolean;
  miterOpenLeft: boolean;
  miterOpenRight: boolean;
  miterCenterX: number;
  miterCenterZ: number;
}

export function buildShelvesSection(ctx: SceneBuildContext, p: ShelfBuildParams): void {
  const { model, lowerShelfGroup, bottomShelfGroup, topTex, makeWoodMat, tagPart, tagHardware } = ctx;
  const { config, dims } = model;
  if (!config.includeLowerShelf) return;

  const {
    frameL,
    frameD,
    frameOffsetZ,
    apronT,
    legW,
    legFrameD,
    legCrossL,
    railH,
    strT,
    strH,
    hasSawCutout,
    sawCenterX,
    sawCenterZ,
    hasMiterCutout,
    miterRotDeg,
    miterRotRad,
    miterIsRot90,
    miterOpenBack,
    miterOpenFront,
    miterOpenLeft,
    miterOpenRight,
    miterCenterX,
    miterCenterZ
  } = p;

  const strCount = config.stretcherCount ?? 1;
  const strPairZ = Math.min(legCrossL / 2 - strT - 0.04, legCrossL * 0.28);

  const shelfL = dims.lowerShelfLength / 1000;
  const shelfD = dims.lowerShelfDepth / 1000;
  const shelfT = config.shelfThicknessMm / 1000;
  const cleatDir = config.lowerShelfCleatDirection ?? 'transversal';
  const hasBottomShelf = Boolean(config.includeBottomShelf);
  const bShelfL = Math.max(0.3, dims.innerFrameL / 1000 - 0.004);
  const bShelfD = Math.max(0.2, legFrameD - 0.004);
  const bShelfT = (config.bottomShelfThicknessMm ?? config.shelfThicknessMm) / 1000;

  const handleZ = strT / 2 + 0.024;
  const bottomHandleX = Math.min(shelfL * 0.28, bShelfL * 0.28);
  const topHandleX = hasBottomShelf ? shelfL * 0.14 : shelfL * 0.28;
  const topHandles = [-topHandleX, topHandleX].map((hx) => {
    if (!hasSawCutout) return hx;
    const sawMinX = sawCenterX - 0.32;
    const sawMaxX = sawCenterX + 0.32;
    if (hx < sawMinX || hx > sawMaxX) return hx;
    const candLeft = sawMinX - 0.06;
    const candRight = sawMaxX + 0.06;
    const limitX = shelfL * 0.42;
    const leftOk = candLeft >= -limitX;
    const rightOk = candRight <= limitX;
    if (leftOk && rightOk) {
      return Math.abs(hx - candLeft) <= Math.abs(hx - candRight) ? candLeft : candRight;
    }
    return rightOk ? candRight : leftOk ? candLeft : hx;
  });
  const cutHalfW = 0.0625;
  const cutHalfD = 0.035;

  type ShelfHole = { x0: number; x1: number; z0: number; z1: number };
  const handleHoles: ShelfHole[] = hasBottomShelf
    ? [-bottomHandleX, bottomHandleX].map((hx) => ({
        x0: hx - cutHalfW,
        x1: hx + cutHalfW,
        z0: handleZ - cutHalfD,
        z1: handleZ + cutHalfD
      }))
    : [];
  const upperCleatHoles: ShelfHole[] = [];

  const addShelfRectWithHoles = (
    targetGroup: THREE.Group,
    rx0: number,
    rx1: number,
    rz0: number,
    rz1: number,
    thickM: number,
    holes: ShelfHole[],
    partKey: string,
    label: string,
    dimLabel: string
  ) => {
    if (holes.length === 0) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(rx1 - rx0, thickM, rz1 - rz0),
        makeWoodMat(topTex)
      );
      m.position.set((rx0 + rx1) / 2, 0, (rz0 + rz1) / 2);
      tagPart(m, partKey, label, 'Prateleira Inferior', dimLabel, config.topMaterial);
      targetGroup.add(m);
      return;
    }

    const xsRaw = [rx0, rx1];
    const zsRaw = [rz0, rz1];
    for (const h of holes) {
      if (h.x0 > rx0 && h.x0 < rx1) xsRaw.push(h.x0);
      if (h.x1 > rx0 && h.x1 < rx1) xsRaw.push(h.x1);
      if (h.z0 > rz0 && h.z0 < rz1) zsRaw.push(h.z0);
      if (h.z1 > rz0 && h.z1 < rz1) zsRaw.push(h.z1);
    }

    const sortUniq = (arr: number[]) =>
      Array.from(new Set(arr.map((v) => Math.round(v * 10000) / 10000))).sort((a, b) => a - b);
    const xs = sortUniq(xsRaw);
    const zs = sortUniq(zsRaw);

    for (let xi = 0; xi < xs.length - 1; xi++) {
      const x0 = xs[xi];
      const x1 = xs[xi + 1];
      if (x1 - x0 <= 0.002) continue;
      const cx = (x0 + x1) / 2;
      for (let zi = 0; zi < zs.length - 1; zi++) {
        const z0 = zs[zi];
        const z1 = zs[zi + 1];
        if (z1 - z0 <= 0.002) continue;
        const cz = (z0 + z1) / 2;
        const inHole = holes.some((h) => cx > h.x0 && cx < h.x1 && cz > h.z0 && cz < h.z1);
        if (inHole) continue;

        const m = new THREE.Mesh(
          new THREE.BoxGeometry(x1 - x0, thickM, z1 - z0),
          makeWoodMat(topTex)
        );
        m.position.set(cx, 0, cz);
        tagPart(m, partKey, label, 'Prateleira Inferior', dimLabel, config.topMaterial);
        targetGroup.add(m);
      }
    }
  };

  if (cleatDir === 'full') {
    const shelfLabel = 'Prateleira Inferior Completa (c/ Recorte nos Pés)';
    const shelfDimLabel = `${dims.lowerShelfLength} × ${dims.lowerShelfDepth} × ${config.shelfThicknessMm} mm`;
    const centerSpanD = Math.max(0.05, legCrossL - 0.004);
    addShelfRectWithHoles(
      lowerShelfGroup,
      -shelfL / 2,
      shelfL / 2,
      -centerSpanD / 2,
      centerSpanD / 2,
      shelfT,
      handleHoles,
      'lower_shelf',
      shelfLabel,
      shelfDimLabel
    );

    const tabL = Math.max(0.1, dims.innerFrameL / 1000 - 2 * legW - 0.004);
    for (const zSign of [-1, 1]) {
      const tz0 = zSign > 0 ? centerSpanD / 2 : -shelfD / 2;
      const tz1 = zSign > 0 ? shelfD / 2 : -centerSpanD / 2;
      addShelfRectWithHoles(
        lowerShelfGroup,
        -tabL / 2,
        tabL / 2,
        tz0,
        tz1,
        shelfT,
        handleHoles,
        'lower_shelf',
        shelfLabel,
        shelfDimLabel
      );
    }
  } else {
    addShelfRectWithHoles(
      lowerShelfGroup,
      -shelfL / 2,
      shelfL / 2,
      -shelfD / 2,
      shelfD / 2,
      shelfT,
      handleHoles,
      'lower_shelf',
      'Prateleira Inferior Encaixável',
      `${dims.lowerShelfLength} × ${dims.lowerShelfDepth} × ${config.shelfThicknessMm} mm`
    );
  }

  const wingnutMat = new THREE.MeshStandardMaterial({
    color: 0xd4dbe4,
    metalness: 0.85,
    roughness: 0.25
  });
  const boltHoleMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.9,
    metalness: 0.1
  });
  const miterCleatInfo = (() => {
    if (!hasMiterCutout) return null;
    const pedT = shelfT;
    const rawHalfW = miterIsRot90 ? 0.17 : 0.25;
    const rawHalfD = miterIsRot90 ? 0.25 : 0.17;
    const pedCenterX = miterCenterX - Math.sin(miterRotRad) * 0.03;
    const pedCenterZ = miterCenterZ - Math.cos(miterRotRad) * 0.03;
    const minBoundX = -frameL / 2 + apronT;
    const maxBoundX = frameL / 2 - apronT;
    const minBoundZ = frameOffsetZ - (frameD / 2 - apronT);
    const maxBoundZ = frameOffsetZ + (frameD / 2 - apronT);
    let standX0 = Math.max(minBoundX, pedCenterX - rawHalfW);
    let standX1 = Math.min(maxBoundX, pedCenterX + rawHalfW);
    let standZ0 = Math.max(minBoundZ, pedCenterZ - rawHalfD);
    let standZ1 = Math.min(maxBoundZ, pedCenterZ + rawHalfD);
    if (miterOpenLeft || standX0 - minBoundX < 0.045) standX0 = minBoundX;
    if (miterOpenRight || maxBoundX - standX1 < 0.045) standX1 = maxBoundX;
    if (miterOpenBack || standZ0 - minBoundZ < 0.045) standZ0 = minBoundZ;
    if (miterOpenFront || frameOffsetZ + (frameD / 2 - apronT) - standZ1 < 0.045) standZ1 = maxBoundZ;
    const pedW = standX1 - standX0;
    const pedD = standZ1 - standZ0;
    const boxW = miterIsRot90 ? pedD : pedW;
    const boxD = miterIsRot90 ? pedW : pedD;
    const backW = boxW - 2 * pedT;
    const bottomCleatD = Math.min(0.08, boxD * 0.25);
    const standCX = (standX0 + standX1) / 2;
    const standCZ = (standZ0 + standZ1) / 2;
    const maxLocalZOnShelf =
      miterRotDeg === 90 ? shelfL / 2 - standCX : miterRotDeg === 270 ? standCX + shelfL / 2 : miterRotDeg === 180 ? standCZ - (frameOffsetZ - shelfD / 2) : frameOffsetZ + shelfD / 2 - standCZ;
    const { bottomCleatZ, alignedStretcherZ } = computeMiterCleatLocalZ({
      miterRotDeg, boxD, pedT, bottomCleatD, maxLocalZOnShelf, standCZ, frameOffsetZ, strCount, strPairZ
    });
    return { backW, standCX, standCZ, bottomCleatZ, alignedStretcherZ };
  })();
  const alignedMiterSideSign = miterCleatInfo ? Math.sign(miterCleatInfo.standCX) : 0;
  const alignedMiterLocalZ = miterCleatInfo?.alignedStretcherZ !== null && miterCleatInfo?.alignedStretcherZ !== undefined ? miterCleatInfo.alignedStretcherZ - frameOffsetZ : null;
  const wingBoltX = shelfL * 0.28;
  const wingBoltZs = strCount === 2 ? [-strPairZ, strPairZ] : [0];
  for (const bx of [-wingBoltX, wingBoltX]) {
    for (const bz of wingBoltZs) {
      if (alignedMiterLocalZ !== null && Math.sign(bx) === alignedMiterSideSign && Math.abs(bz - alignedMiterLocalZ) < 0.015) continue;
      const hole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0045, 0.0045, shelfT + 0.001, 12),
        boltHoleMat
      );
      hole.position.set(bx, 0, bz);
      lowerShelfGroup.add(hole);

      const studLen = shelfT + strH + 0.014;
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, studLen, 10), wingnutMat);
      stud.position.set(bx, strH / 2 - 0.001, bz);
      tagHardware(stud, 'hw_shelf_wingnuts');
      lowerShelfGroup.add(stud);

      const botWasher = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14), wingnutMat);
      botWasher.position.set(bx, shelfT / 2 + strH + 0.001, bz);
      tagHardware(botWasher, 'hw_shelf_wingnuts');
      lowerShelfGroup.add(botWasher);

      const hexHead = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6), wingnutMat);
      hexHead.position.set(bx, shelfT / 2 + strH + 0.005, bz);
      tagHardware(hexHead, 'hw_shelf_wingnuts');
      lowerShelfGroup.add(hexHead);

      const topWasher = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14), wingnutMat);
      topWasher.position.set(bx, -shelfT / 2 - 0.001, bz);
      tagHardware(topWasher, 'hw_shelf_wingnuts');
      lowerShelfGroup.add(topWasher);

      const nutBody = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12), wingnutMat);
      nutBody.position.set(bx, -shelfT / 2 - 0.006, bz);
      tagHardware(nutBody, 'hw_shelf_wingnuts');
      lowerShelfGroup.add(nutBody);

      const wingBar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.009, 0.004), wingnutMat);
      wingBar.position.set(bx, -shelfT / 2 - 0.01, bz);
      tagHardware(wingBar, 'hw_shelf_wingnuts');
      lowerShelfGroup.add(wingBar);
    }
  }

  if (hasSawCutout) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const gx = sawCenterX + sx * 0.225;
        const gz = -(sawCenterZ - 0.01 + sz * 0.215);

        const sHole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0045, 0.0045, shelfT + 0.001, 12),
          boltHoleMat
        );
        sHole.position.set(gx, 0, gz);
        lowerShelfGroup.add(sHole);

        const sStud = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, shelfT + 0.036, 10), wingnutMat);
        sStud.position.set(gx, -0.012, gz);
        tagHardware(sStud, 'hw_saw_bolts');
        lowerShelfGroup.add(sStud);

        const sBotWasher = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14), wingnutMat);
        sBotWasher.position.set(gx, shelfT / 2 + 0.001, gz);
        tagHardware(sBotWasher, 'hw_saw_bolts');
        lowerShelfGroup.add(sBotWasher);

        const sHexHead = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6), wingnutMat);
        sHexHead.position.set(gx, shelfT / 2 + 0.005, gz);
        tagHardware(sHexHead, 'hw_saw_bolts');
        lowerShelfGroup.add(sHexHead);

        const sTopWasher = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14), wingnutMat);
        sTopWasher.position.set(gx, -shelfT / 2 - 0.024, gz);
        tagHardware(sTopWasher, 'hw_saw_bolts');
        lowerShelfGroup.add(sTopWasher);

        const sNutBody = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12), wingnutMat);
        sNutBody.position.set(gx, -shelfT / 2 - 0.029, gz);
        tagHardware(sNutBody, 'hw_saw_bolts');
        lowerShelfGroup.add(sNutBody);

        const sWingBar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.009, 0.004), wingnutMat);
        sWingBar.position.set(gx, -shelfT / 2 - 0.033, gz);
        tagHardware(sWingBar, 'hw_saw_bolts');
        lowerShelfGroup.add(sWingBar);
      }
    }
  }

  if (miterCleatInfo && miterCleatInfo.backW > 0.08) {
    const { backW, standCX, standCZ, bottomCleatZ } = miterCleatInfo;
    const cosR = Math.cos(miterRotRad);
    const sinR = Math.sin(miterRotRad);
    for (const bx of [-backW * 0.32, backW * 0.32]) {
        const wx = standCX + bx * cosR + bottomCleatZ * sinR;
        const wz = standCZ - bx * sinR + bottomCleatZ * cosR;
        const localX = wx;
        const localZ = -(wz - frameOffsetZ);
        if (Math.abs(localX) <= shelfL / 2 - 0.008 && Math.abs(localZ) <= shelfD / 2 - 0.008) {
          const mShelfHole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0045, 0.0045, shelfT + 0.001, 12),
            boltHoleMat
          );
          mShelfHole.position.set(localX, 0, localZ);
          lowerShelfGroup.add(mShelfHole);
        }
      }
  }

  if (hasBottomShelf) {
    const bWingX = dims.innerFrameL / 2000 - legW / 2;
    const bWingZ = Math.max(0.05, legCrossL - 0.004) * 0.28;
    for (const bx of [-bWingX, bWingX]) {
      for (const bz of [-bWingZ, bWingZ]) {
        const bHole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0045, 0.0045, bShelfT + 0.001, 12),
          boltHoleMat
        );
        bHole.position.set(bx, 0, bz);
        bottomShelfGroup.add(bHole);

        const bStud = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, bShelfT + railH + 0.014, 10), wingnutMat);
        bStud.position.set(bx, railH / 2 - 0.001, bz);
        tagHardware(bStud, 'hw_shelf_wingnuts');
        bottomShelfGroup.add(bStud);

        const bBotWasher = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14), wingnutMat);
        bBotWasher.position.set(bx, bShelfT / 2 + railH + 0.001, bz);
        tagHardware(bBotWasher, 'hw_shelf_wingnuts');
        bottomShelfGroup.add(bBotWasher);

        const bHexHead = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6), wingnutMat);
        bHexHead.position.set(bx, bShelfT / 2 + railH + 0.005, bz);
        tagHardware(bHexHead, 'hw_shelf_wingnuts');
        bottomShelfGroup.add(bHexHead);

        const bTopWasher = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14), wingnutMat);
        bTopWasher.position.set(bx, -bShelfT / 2 - 0.001, bz);
        tagHardware(bTopWasher, 'hw_shelf_wingnuts');
        bottomShelfGroup.add(bTopWasher);

        const bNutBody = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12), wingnutMat);
        bNutBody.position.set(bx, -bShelfT / 2 - 0.006, bz);
        tagHardware(bNutBody, 'hw_shelf_wingnuts');
        bottomShelfGroup.add(bNutBody);

        const bWingBar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.009, 0.004), wingnutMat);
        bWingBar.position.set(bx, -bShelfT / 2 - 0.01, bz);
        tagHardware(bWingBar, 'hw_shelf_wingnuts');
        bottomShelfGroup.add(bWingBar);
      }
    }
  }

  for (const hx of topHandles) {
    addChromeShelfHandle(ctx, lowerShelfGroup, hx, handleZ, shelfT);
  }

  if (config.includeTableSaw && hasSawCutout) {
    addShelfPowerStrip(ctx, lowerShelfGroup, shelfL, shelfD, shelfT, sawCenterX);
  }

  if (hasBottomShelf) {
    const bLabel = 'Prateleira da Base Completa (c/ Recorte nos Pés)';
    const bDim = `${Math.round(bShelfL * 1000)} × ${Math.round(bShelfD * 1000)} × ${Math.round(bShelfT * 1000)} mm`;
    const bCenterSpanD = Math.max(0.05, legCrossL - 0.004);
    addShelfRectWithHoles(
      bottomShelfGroup,
      -bShelfL / 2,
      bShelfL / 2,
      -bCenterSpanD / 2,
      bCenterSpanD / 2,
      bShelfT,
      upperCleatHoles,
      'bottom_shelf',
      bLabel,
      bDim
    );

    const bTabL = Math.max(0.1, dims.innerFrameL / 1000 - 2 * legW - 0.004);
    for (const zSign of [-1, 1]) {
      const tz0 = zSign > 0 ? bCenterSpanD / 2 : -bShelfD / 2;
      const tz1 = zSign > 0 ? bShelfD / 2 : -bCenterSpanD / 2;
      addShelfRectWithHoles(
        bottomShelfGroup,
        -bTabL / 2,
        bTabL / 2,
        tz0,
        tz1,
        bShelfT,
        upperCleatHoles,
        'bottom_shelf',
        bLabel,
        bDim
      );
    }

    for (const hx of [-bottomHandleX, bottomHandleX]) {
      addChromeShelfHandle(ctx, bottomShelfGroup, hx, handleZ, bShelfT);
    }
  }

  const minLatchXMm = Math.ceil((dims.legW / 2 + 40) / 5) * 5;
  const hingeAbsXMm = dims.frameL / 2 - dims.apronT - dims.legW;
  const maxLatchXMm = Math.max(minLatchXMm, Math.floor((hingeAbsXMm - 60) / 5) * 5);
  const rawLatchMm = config.lowerShelfLatchOffsetMm ?? Math.round(config.tableLengthMm * 0.28);
  const latchOffsetM = Math.max(minLatchXMm, Math.min(maxLatchXMm, rawLatchMm)) / 1000;

  const bottomCornerLatchX = Math.max(0.1, (dims.innerFrameL / 1000 - 0.004) / 2 - legW / 2);
  const bCenterDepthM = Math.max(0.05, legCrossL - 0.004);

  for (const zSign of [-1, 1]) {
    for (const lx of [-latchOffsetM, latchOffsetM]) {
      addShelfClasp(ctx, lowerShelfGroup, shelfD, shelfT, lx, zSign, frameD / 2);
    }
    if (hasBottomShelf) {
      for (const blx of [-bottomCornerLatchX, bottomCornerLatchX]) {
        addShelfClasp(
          ctx,
          bottomShelfGroup,
          bCenterDepthM,
          bShelfT,
          blx,
          zSign,
          frameD / 2 - apronT * 0.35
        );
      }
    }
  }
}
