import * as THREE from 'three';
import { computeCenterRibXsMm } from '../../utils/routerOptimizer';
import { computeWallLatchOffsetMm, getDogHoleSpacingMm } from '../../utils/engine/dimensions';
import { computeApronDogHoleYFromTopMm, computeFrontApronDogHoleXsMm } from '../../utils/pieceMachining2D';
import type { SceneBuildContext } from './sceneBuildTypes';
import type { TopLayoutData } from './topLayoutComputed';
import { addApronEmergencyButton, buildApronPanelWithCuts, type PocketCutSpec } from './apronPanelBuilder';

export function buildApronSection(ctx: SceneBuildContext, layout: TopLayoutData) {
  const { config, dims } = ctx.model;
  const L = config.tableLengthMm / 1000;
  const frameL = dims.frameL / 1000;
  const frameD = dims.frameD / 1000;
  const apronT = dims.apronT / 1000;
  const apronH = dims.apronH / 1000;
  const innerFrameL = dims.innerFrameL / 1000;
  const innerFrameD = dims.innerFrameD / 1000;
  const legW = dims.legW / 1000;
  const railT = dims.railT / 1000;
  const strT = dims.strT / 1000;
  const strH = dims.strH / 1000;
  const frameOffsetZ = layout.isBackOnlyOverhang ? layout.ovM / 2 : 0;

  const {
    hasSawCutout, cutMinX, cutMaxX,
    hasMiterCutout, miterRotRad, miterIsRot90,
    mCutMinX, mCutMaxX, mCutMinZ, mCutMaxZ,
    miterOpenBack, miterOpenFront, miterOpenLeft, miterOpenRight,
    miterCenterX, miterCenterZ
  } = layout;

  const viseMechY = -Math.min(apronH - 0.025, Math.max(0.032, apronH * 0.42));
  const visePos = config.visePosition ?? 'front_left';
  const viseFrontU =
    visePos === 'front_right'
      ? L / 2 - layout.sideOvM - apronT - 0.19
      : -L / 2 + layout.sideOvM + apronT + 0.19;
  const dogHoleR = ((config.dogHoleDiameterMm ?? 20) / 2) / 1000;

  ctx.apronGroup.position.z = frameOffsetZ;
  const longZ = frameD / 2 - apronT / 2;
  const sawNotchDepthM = hasSawCutout ? Math.max(0, 0.036 - dims.effectiveTopT / 1000) : 0;
  const miterNotchDepthM = hasMiterCutout ? Math.max(0, 0.05 - dims.effectiveTopT / 1000) : 0;
  const miterHitsFrontApron = hasMiterCutout && mCutMaxZ >= frameOffsetZ + frameD / 2 - apronT - 0.01;
  const miterHitsBackApron = hasMiterCutout && mCutMinZ <= frameOffsetZ - frameD / 2 + apronT + 0.01;
  const miterHitsLeftApron = hasMiterCutout && mCutMinX <= -frameL / 2 + apronT + 0.01;
  const miterHitsRightApron = hasMiterCutout && mCutMaxX >= frameL / 2 - apronT - 0.01;

  const wallLatchOffsetM = computeWallLatchOffsetMm(config, dims) / 1000;
  const latchHoleLocalY = Math.max(-apronH + 0.012, Math.min(-0.012, -(railT + 0.0075 - dims.effectiveTopT / 1000)));
  const latchHoleR = 0.0075;
  const pocketVertV = -0.036 / 2 - 0.0006;

  const makeApronTTrackMats = () => {
    const tColorHex =
      config.tTrackColor === 'blue' ? 0x2563eb : config.tTrackColor === 'red' ? 0xdc2626 : 0xe2e8f0;
    const colorLabel =
      config.tTrackColor === 'blue'
        ? 'Alumínio Anodizado Azul'
        : config.tTrackColor === 'red'
          ? 'Alumínio Anodizado Vermelho'
          : 'Alumínio Anodizado Branco/Prata';
    const aluMat = new THREE.MeshStandardMaterial({
      color: tColorHex,
      metalness: config.tTrackColor && config.tTrackColor !== 'white' ? 0.55 : 0.78,
      roughness: config.tTrackColor && config.tTrackColor !== 'white' ? 0.32 : 0.25
    });
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.3, roughness: 0.75 });
    return { aluMat, slotMat, colorLabel };
  };

  for (const [sign, sideName] of [
    [1, 'Frontal'],
    [-1, 'Traseira']
  ] as const) {
    const longHalfU = sign === 1 ? frameL / 2 : innerFrameL / 2;
    const longLenMm = sign === 1 ? dims.frameL : dims.innerFrameL;
    const cuts: PocketCutSpec[] = [];
    for (const endSign of [-1, 1]) {
      const endX = sign === 1
        ? endSign * (innerFrameL / 2 + apronT / 2)
        : endSign * (innerFrameL / 2 - 0.036 / 2 - 0.0008);
      cuts.push({ u: endX, v: -apronH * 0.28, orientation: 'horizontal', horizDir: endSign });
      cuts.push({ u: endX, v: -apronH * 0.72, orientation: 'horizontal', horizDir: endSign });
    }
    for (const baySign of [-1, 1]) {
      const bayStart = baySign === -1 ? -innerFrameL / 2 + 0.065 : legW / 2 + 0.04;
      const bayEnd = baySign === -1 ? -legW / 2 - 0.04 : innerFrameL / 2 - 0.065;
      if (bayEnd - bayStart > 0.12) {
        for (const px of [
          bayStart,
          bayStart + 0.055,
          (bayStart + bayEnd) / 2 - 0.025,
          (bayStart + bayEnd) / 2 + 0.025,
          bayEnd - 0.055,
          bayEnd
        ]) {
          cuts.push({ u: px, v: pocketVertV, orientation: 'vertical' });
        }
      }
    }

    const throughHoles: Array<{ u: number; v: number; r: number }> =
      sign === 1
        ? [
            { u: -wallLatchOffsetM, v: latchHoleLocalY, r: latchHoleR },
            { u: wallLatchOffsetM, v: latchHoleLocalY, r: latchHoleR }
          ]
        : [];

    const notchesApron: Array<{ minX: number; maxX: number; depth: number }> = [];
    if (sign === 1 && hasSawCutout && sawNotchDepthM > 0.001) {
      notchesApron.push({
        minX: Math.max(-longHalfU, cutMinX),
        maxX: Math.min(longHalfU, cutMaxX),
        depth: sawNotchDepthM
      });
    }
    if (miterNotchDepthM > 0.001 && ((sign === 1 && miterHitsFrontApron) || (sign === -1 && miterHitsBackApron))) {
      notchesApron.push({
        minX: Math.max(-longHalfU, mCutMinX),
        maxX: Math.min(longHalfU, mCutMaxX),
        depth: miterNotchDepthM
      });
    }
    notchesApron.sort((a, b) => a.minX - b.minX);

    if (sign === 1 && config.includeVise && visePos !== 'side_right') {
      for (const dx of [-0.085, 0, 0.085]) throughHoles.push({ u: viseFrontU + dx, v: viseMechY, r: 0.008 });
      for (const ex of [-0.15, 0.15]) throughHoles.push({ u: viseFrontU + ex, v: viseMechY, r: 0.004 });
    }

    if (hasMiterCutout && config.includeLowerShelf && ((sign === 1 && miterOpenFront) || (sign === -1 && miterOpenBack))) {
      const effTopTM = dims.effectiveTopT / 1000;
      const miterBaseYM = effTopTM - 0.1;
      const shelfT = config.shelfThicknessMm / 1000;
      const deployedStrYM = -(config.workingHeightMm / 1000 - effTopTM) + config.stretcherHeightFromFloorMm / 1000;
      const shelfTopYM = deployedStrYM + strH / 2 + shelfT;
      const pedHM = Math.max(shelfT + 0.03, miterBaseYM - shelfTopYM);
      const sideHM = Math.max(0.02, pedHM - shelfT);
      const frontRailHM = Math.min(0.055, sideHM * 0.4);
      const trackBotYM = config.includeFrontApronTTrack ? -apronH + 0.035 - 0.0095 : miterBaseYM - shelfT;
      const apronBoltYM = Math.max(
        -apronH + 0.012,
        Math.min(
          miterBaseYM - shelfT - 0.012,
          config.includeFrontApronTTrack ? (trackBotYM - apronH) / 2 : miterBaseYM - shelfT - frontRailHM / 2
        )
      );
      const rawHalfWM = miterIsRot90 ? 0.17 : 0.25;
      const pedCX = miterCenterX - Math.sin(miterRotRad) * 0.03;
      const minBX = -frameL / 2 + apronT;
      const maxBX = frameL / 2 - apronT;
      let sx0 = Math.max(minBX, pedCX - rawHalfWM);
      let sx1 = Math.min(maxBX, pedCX + rawHalfWM);
      if (miterOpenLeft || sx0 - minBX < 0.045) sx0 = minBX;
      if (miterOpenRight || maxBX - sx1 < 0.045) sx1 = maxBX;
      const backWM = sx1 - sx0 - 2 * shelfT;
      const standCX = (sx0 + sx1) / 2;
      if (apronBoltYM > -apronH + 0.012 && apronBoltYM < miterBaseYM - shelfT - 0.01 && backWM > 0.1) {
        for (const bx of [-backWM * 0.32, backWM * 0.32]) {
          throughHoles.push({ u: standCX + bx, v: apronBoltYM, r: 0.0045 });
        }
      }
    }

    const frontTrackY = -apronH + 0.0455;
    const dogSpacing = getDogHoleSpacingMm(config);
    const dogEdgeGuide = config.dogHoleEdgeGuideMm ?? 96;
    const frontDogYFromTopMm = computeApronDogHoleYFromTopMm({
      apronH: dims.apronH,
      dogR: dogHoleR * 1000,
      spacing: dogSpacing,
      edgeGuideMm: dogEdgeGuide,
      includeTTrack: Boolean(config.includeFrontApronTTrack)
    });
    const frontDogY = -frontDogYFromTopMm / 1000;
    if (sign === 1 && config.includeFrontApronDogHoles) {
      const xsMm = computeFrontApronDogHoleXsMm({
        innerFrameL: dims.frameL,
        strT: dims.strT,
        strH: dims.strH,
        dogR: dogHoleR * 1000,
        spacing: dogSpacing,
        edgeGuideMm: dogEdgeGuide,
        frontDogYFromTop: frontDogYFromTopMm,
        latchOff: wallLatchOffsetM * 1000,
        latchHoleYFromTop: -latchHoleLocalY * 1000,
        apronNotches: notchesApron.map((n) => ({
          minRelX: n.minX * 1000,
          maxRelX: n.maxX * 1000,
          depth: n.depth * 1000
        }))
      });
      for (const xMm of xsMm) throughHoles.push({ u: xMm / 1000, v: frontDogY, r: dogHoleR });
    }

    buildApronPanelWithCuts(ctx, {
      u0: -longHalfU,
      u1: longHalfU,
      sh: apronH,
      axis: 'z',
      panelCenterPos: sign * longZ,
      inwardSign: -sign,
      partKey: sign === 1 ? 'apron_long' : 'apron_back',
      label: `Longarina do Quadro (${sideName})`,
      dimLabel: `${longLenMm} × ${dims.apronH} × ${dims.apronT} mm`,
      pocketCuts: cuts,
      throughHoles,
      notches: notchesApron,
      dadoTrackY: sign === 1 && config.includeFrontApronTTrack ? frontTrackY : undefined
    });

    if (sign === 1 && config.includeFrontApronTTrack) {
      const addFrontApronTTrackSeg = (x0: number, x1: number) => {
        const lenM = x1 - x0;
        if (lenM < 0.04) return;
        const { aluMat, slotMat, colorLabel } = makeApronTTrackMats();
        const trackZ = frameD / 2 - 0.0095 / 2 + 0.0005;
        const maxBarM = Math.max(0.2, (config.tTrackBarLengthMm ?? 1000) / 1000);
        const parts = lenM > maxBarM + 0.001 ? Math.ceil(lenM / maxBarM) : 1;
        let rem = lenM;
        let curX = x0;
        for (let p = 1; p <= parts; p++) {
          const segLen = parts === 1 ? lenM : Math.min(maxBarM, rem);
          rem -= segLen;
          const visualSegLen = parts > 1 ? Math.max(0.02, segLen - 0.001) : segLen;
          const segCx = curX + segLen / 2;
          curX += segLen;

          const segId = `ttrack_apron_f_${p}_${Math.round(segCx * 1000)}`;
          const rail = new THREE.Mesh(new THREE.BoxGeometry(visualSegLen, 0.019, 0.0095), aluMat.clone());
          rail.position.set(segCx, frontTrackY, trackZ);
          rail.userData.tTrackSegId = segId;
          ctx.tagPart(
            rail,
            'hw_ttrack',
            parts > 1 ? `Trilho T-Track Frontal (Barra ${p}/${parts})` : 'Trilho T-Track Frontal (Avental)',
            'Quadro Estrutural',
            `${Math.round(segLen * 1000)} × 19 × 9,5 mm`,
            colorLabel
          );
          ctx.registerExplode(rail, 0, 0, 0.14);
          ctx.apronGroup.add(rail);

          const slot = new THREE.Mesh(new THREE.BoxGeometry(visualSegLen + 0.0005, 0.008, 0.004), slotMat.clone());
          slot.position.set(segCx, frontTrackY, frameD / 2 - 0.0012);
          ctx.registerExplode(slot, 0, 0, 0.14);
          ctx.apronGroup.add(slot);
        }
      };

      const rightSideHasVise = Boolean(config.includeVise) && visePos === 'side_right';
      const leftHitMiter = miterNotchDepthM > 0.001 && miterHitsLeftApron;
      const rightHitMiter = miterNotchDepthM > 0.001 && miterHitsRightApron;
      const entryGap = 0.0095;
      let txCur = -frameL / 2 + (!leftHitMiter ? entryGap : 0);
      const txMax = frameL / 2 - (!rightSideHasVise && !rightHitMiter ? entryGap : 0);
      for (const n of notchesApron) {
        if (-n.depth < frontTrackY + 0.0095 - 0.001) {
          if (n.minX > txCur + 0.04) addFrontApronTTrackSeg(txCur, Math.min(txMax, n.minX));
          txCur = Math.max(txCur, n.maxX);
        }
      }
      if (txMax > txCur + 0.04) addFrontApronTTrackSeg(txCur, txMax);
    }
  }

  const sideX = frameL / 2 - apronT / 2;
  for (const [sign, sideName] of [
    [-1, 'Esquerda'],
    [1, 'Direita']
  ] as const) {
    const sideU0 = -frameD / 2 + apronT;
    const sideU1 = frameD / 2;
    const sideCenterU = (sideU0 + sideU1) / 2;
    const halfSpan = (sideU1 - sideU0) / 2 - 0.055;
    const sideCuts: PocketCutSpec[] = [
      sideCenterU - halfSpan,
      sideCenterU - halfSpan + 0.05,
      sideCenterU - 0.025,
      sideCenterU + 0.025,
      sideCenterU + halfSpan - 0.05,
      sideCenterU + halfSpan
    ].map((pz) => ({ u: pz, v: pocketVertV, orientation: 'vertical' as const }));
    const hitSideMiter =
      miterNotchDepthM > 0.001 && ((sign === -1 && miterHitsLeftApron) || (sign === 1 && miterHitsRightApron));

    const sideTrackY = -apronH + 0.0455;
    const sideThroughHoles: Array<{ u: number; v: number; r: number }> = [];
    const sideHasVise = Boolean(config.includeVise) && visePos === 'side_right' && sign === 1;
    const sideDogYFromTopMm = computeApronDogHoleYFromTopMm({
      apronH: dims.apronH,
      dogR: dogHoleR * 1000,
      spacing: getDogHoleSpacingMm(config),
      edgeGuideMm: config.dogHoleEdgeGuideMm ?? 96,
      includeTTrack: Boolean(config.includeFrontApronTTrack)
    });
    const sideDogY = -sideDogYFromTopMm / 1000;

    if (sideHasVise) {
      for (const dz of [-0.085, 0, 0.085]) sideThroughHoles.push({ u: dz, v: viseMechY, r: 0.008 });
      for (const ez of [-0.15, 0.15]) sideThroughHoles.push({ u: ez, v: viseMechY, r: 0.004 });
    } else if (!hitSideMiter && config.includeFrontApronDogHoles) {
      const sideXsMm = computeFrontApronDogHoleXsMm({
        innerFrameL: dims.frameD - dims.apronT,
        strT: 0,
        dogR: dogHoleR * 1000,
        spacing: getDogHoleSpacingMm(config),
        edgeGuideMm: config.dogHoleEdgeGuideMm ?? 96,
        anchorFrom: 'right',
        frontDogYFromTop: sideDogYFromTopMm,
        latchOff: 99999,
        latchHoleYFromTop: -latchHoleLocalY * 1000,
        apronNotches: []
      });
      for (const zMm of sideXsMm) sideThroughHoles.push({ u: zMm / 1000, v: sideDogY, r: dogHoleR });
    }

    if (hasMiterCutout && config.includeLowerShelf && ((sign === -1 && miterOpenLeft) || (sign === 1 && miterOpenRight))) {
      const effTopTM = dims.effectiveTopT / 1000;
      const miterBaseYM = effTopTM - 0.1;
      const shelfT = config.shelfThicknessMm / 1000;
      const deployedStrYM = -(config.workingHeightMm / 1000 - effTopTM) + config.stretcherHeightFromFloorMm / 1000;
      const shelfTopYM = deployedStrYM + strH / 2 + shelfT;
      const pedHM = Math.max(shelfT + 0.03, miterBaseYM - shelfTopYM);
      const sideHM = Math.max(0.02, pedHM - shelfT);
      const frontRailHM = Math.min(0.055, sideHM * 0.4);
      const trackBotYM = config.includeFrontApronTTrack ? -apronH + 0.035 - 0.0095 : miterBaseYM - shelfT;
      const apronBoltYM = Math.max(
        -apronH + 0.012,
        Math.min(
          miterBaseYM - shelfT - 0.012,
          config.includeFrontApronTTrack ? (trackBotYM - apronH) / 2 : miterBaseYM - shelfT - frontRailHM / 2
        )
      );
      const rawHalfDM = miterIsRot90 ? 0.25 : 0.17;
      const pedCZ = miterCenterZ - Math.cos(miterRotRad) * 0.03;
      const minBZ = frameOffsetZ - (frameD / 2 - apronT);
      const maxBZ = frameOffsetZ + (frameD / 2 - apronT);
      let sz0 = Math.max(minBZ, pedCZ - rawHalfDM);
      let sz1 = Math.min(maxBZ, pedCZ + rawHalfDM);
      if (miterOpenBack || sz0 - minBZ < 0.045) sz0 = minBZ;
      if (miterOpenFront || maxBZ - sz1 < 0.045) sz1 = maxBZ;
      const backWM = sz1 - sz0 - 2 * shelfT;
      const standCZ = (sz0 + sz1) / 2;
      if (apronBoltYM > -apronH + 0.012 && apronBoltYM < miterBaseYM - shelfT - 0.01 && backWM > 0.1) {
        for (const bz of [-backWM * 0.32, backWM * 0.32]) {
          sideThroughHoles.push({ u: -(standCZ + bz - frameOffsetZ), v: apronBoltYM, r: 0.0045 });
        }
      }
    }

    const sideNotchesList = hitSideMiter
      ? [{ minX: Math.max(sideU0, -(mCutMaxZ - frameOffsetZ)), maxX: Math.min(sideU1, -(mCutMinZ - frameOffsetZ)), depth: miterNotchDepthM }]
      : [];
    buildApronPanelWithCuts(ctx, {
      u0: sideU0,
      u1: sideU1,
      sh: apronH,
      axis: 'x',
      panelCenterPos: sign * sideX,
      inwardSign: -sign,
      partKey: 'apron_side',
      label: `Cabeceira Lateral (${sideName})`,
      dimLabel: `${dims.frameD - dims.apronT} × ${dims.apronH} × ${dims.apronT} mm`,
      pocketCuts: sideCuts,
      throughHoles: sideThroughHoles,
      notches: sideNotchesList,
      dadoTrackY: !sideHasVise && !hitSideMiter && config.includeFrontApronTTrack ? sideTrackY : undefined
    });

    if (!sideHasVise && !hitSideMiter && config.includeFrontApronTTrack) {
      const addSideApronTTrackSeg = (z0: number, z1: number) => {
        const lenM = z1 - z0;
        if (lenM < 0.04) return;
        const { aluMat, slotMat, colorLabel } = makeApronTTrackMats();
        const trackX = sign * (frameL / 2 - 0.0095 / 2 + 0.0005);
        const maxBarM = Math.max(0.2, (config.tTrackBarLengthMm ?? 1000) / 1000);
        const parts = lenM > maxBarM + 0.001 ? Math.ceil(lenM / maxBarM) : 1;
        let rem = lenM;
        let curZ = z1;
        for (let p = 1; p <= parts; p++) {
          const segLen = parts === 1 ? lenM : Math.min(maxBarM, rem);
          rem -= segLen;
          const visualSegLen = parts > 1 ? Math.max(0.01, segLen - 0.001) : segLen;
          const segCz = curZ - segLen / 2;
          curZ -= segLen;

          const segId = `ttrack_apron_s_${sign}_${p}_${Math.round(segCz * 1000)}`;
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.0095, 0.019, visualSegLen), aluMat.clone());
          rail.position.set(trackX, sideTrackY, segCz);
          rail.userData.tTrackSegId = segId;
          ctx.tagPart(
            rail,
            'hw_ttrack',
            parts > 1 ? `Trilho T-Track Lateral (${sideName} - Barra ${p}/${parts})` : `Trilho T-Track Lateral (${sideName})`,
            'Quadro Estrutural',
            `${Math.round(segLen * 1000)} × 19 × 9,5 mm`,
            colorLabel
          );
          ctx.registerExplode(rail, sign * 0.14, 0, 0);
          ctx.apronGroup.add(rail);

          const slot = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.008, visualSegLen + 0.0005), slotMat.clone());
          slot.position.set(sign * (frameL / 2 - 0.0012), sideTrackY, segCz);
          ctx.registerExplode(slot, sign * 0.14, 0, 0);
          ctx.apronGroup.add(slot);
        }
      };

      const tzMin = sideU0;
      const tzMax = sideU1;
      if (hitSideMiter && -miterNotchDepthM < sideTrackY + 0.011) {
        const nZ0 = Math.max(tzMin, mCutMinZ - frameOffsetZ);
        const nZ1 = Math.min(tzMax, mCutMaxZ - frameOffsetZ);
        if (nZ0 > tzMin + 0.04) addSideApronTTrackSeg(tzMin, nZ0);
        if (tzMax > nZ1 + 0.04) addSideApronTTrackSeg(nZ1, tzMax);
      } else {
        addSideApronTTrackSeg(tzMin, tzMax);
      }
    }
  }

  for (const rx of computeCenterRibXsMm(config, dims).map((xMm) => xMm / 1000)) {
    const centerRib = new THREE.Mesh(new THREE.BoxGeometry(strT, strH, innerFrameD), ctx.makeWoodMat(ctx.woodTexH));
    centerRib.position.set(rx, -strH / 2, 0);
    ctx.tagPart(centerRib, 'apron_center', 'Travessa Divisória do Quadro', 'Quadro Estrutural', `${dims.innerFrameD} × ${dims.strH} × ${dims.strT} mm`, config.woodSpecies);
    ctx.registerExplode(centerRib, 0, -0.1, 0);
    ctx.apronGroup.add(centerRib);
  }

  if (config.includeLowerShelf) {
    const zincMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe4, metalness: 0.82, roughness: 0.25 });
    const screwMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.35 });
    const minLatchXMm = Math.ceil((dims.legW / 2 + 40) / 5) * 5;
    const hingeAbsXMm = dims.frameL / 2 - dims.apronT - dims.legW;
    const maxLatchXMm = Math.max(minLatchXMm, Math.floor((hingeAbsXMm - 60) / 5) * 5);
    const rawLatchMm = config.lowerShelfLatchOffsetMm ?? Math.round(config.tableLengthMm * 0.28);
    const latchOffsetM = Math.max(minLatchXMm, Math.min(maxLatchXMm, rawLatchMm)) / 1000;

    const addApronCatchPlate = (lx: number, zSign: number, catchY: number) => {
      const outerFaceZ = zSign * (frameD / 2);
      const catchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.018, 0.003), zincMat);
      catchPlate.position.set(lx, catchY + 0.009, outerFaceZ + zSign * 0.0015);
      ctx.tagHardware(catchPlate, 'hw_shelf_latches');
      ctx.apronGroup.add(catchPlate);
      for (const sx of [-0.0075, 0.0075]) {
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.002, 10), screwMat);
        screw.rotation.x = Math.PI / 2;
        screw.position.set(lx + sx, catchY + 0.011, outerFaceZ + zSign * 0.0035);
        ctx.apronGroup.add(screw);
      }
      const cornerBend = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, 0.008), zincMat);
      cornerBend.position.set(lx, catchY - 0.002, outerFaceZ + zSign * 0.004);
      const hookCurl = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.008, 0.004), zincMat);
      hookCurl.position.set(lx, catchY + 0.002, outerFaceZ + zSign * 0.0075);
      ctx.apronGroup.add(cornerBend, hookCurl);
    };

    const addVeioCatchPlate = (lx: number, zSign: number) => {
      const veioHookZ = zSign * (frameD / 2 - apronT * 0.35);
      const veioPlateZ = zSign * (frameD / 2 - apronT * 0.35 - 0.009);
      const catchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.003, 0.018), zincMat);
      catchPlate.position.set(lx, -apronH - 0.0015, veioPlateZ);
      ctx.tagHardware(catchPlate, 'hw_shelf_latches');
      ctx.apronGroup.add(catchPlate);
      for (const sx of [-0.0075, 0.0075]) {
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.002, 10), screwMat);
        screw.position.set(lx + sx, -apronH - 0.0035, veioPlateZ);
        ctx.apronGroup.add(screw);
      }
      const cornerBend = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.008, 0.004), zincMat);
      cornerBend.position.set(lx, -apronH + 0.002, veioHookZ + zSign * 0.002);
      ctx.tagHardware(cornerBend, 'hw_shelf_latches');
      const hookCurl = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, 0.008), zincMat);
      hookCurl.position.set(lx, -apronH + 0.005, veioHookZ - zSign * 0.001);
      ctx.tagHardware(hookCurl, 'hw_shelf_latches');
      ctx.apronGroup.add(cornerBend, hookCurl);
    };

    const bottomCornerLatchX = Math.max(0.1, (dims.innerFrameL / 1000 - 0.004) / 2 - legW / 2);
    for (const zSign of [-1, 1]) {
      for (const lx of [-latchOffsetM, latchOffsetM]) addApronCatchPlate(lx, zSign, -apronH);
      if (config.includeBottomShelf) {
        for (const blx of [-bottomCornerLatchX, bottomCornerLatchX]) addVeioCatchPlate(blx, zSign);
      }
    }
  }

  // Botão de emergência tipo cogumelo (caixa amarela CP1-E) na quina frontal ao lado da Serra de Bancada
  if (config.includeTableSaw && layout.hasSawCutout) {
    addApronEmergencyButton(ctx, layout.sawCenterX, frameL, frameD, apronH);
  }
}
