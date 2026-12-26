import * as THREE from 'three';
import { addLegRailEndJoint } from './legJointHelper';
import { buildCasterAssembly, SceneBuildContext } from './sceneBuildTypes';

export interface LegsBuildParams {
  frameL: number;
  frameOffsetZ: number;
  apronT: number;
  legW: number;
  legD: number;
  legFrameD: number;
  legCrossL: number;
  woodLegL: number;
  railT: number;
  railH: number;
  strT: number;
  casterDia: number;
  casterH: number;
  casterPlate: number;
}

export function buildLegsSection(ctx: SceneBuildContext, p: LegsBuildParams): void {
  const {
    model,
    apronGroup,
    leftLegPivot,
    rightLegPivot,
    woodTexH,
    woodTexV,
    hingeSteelMat,
    metalDarkMat,
    makeWoodMat,
    tagPart,
    tagHardware,
    registerExplode,
    flipCasterPivots,
    legMovingHingeLeaves
  } = ctx;
  const { config, dims } = model;
  const {
    frameL,
    frameOffsetZ,
    apronT,
    legW,
    legD,
    legFrameD,
    legCrossL,
    woodLegL,
    railT,
    railH,
    strT,
    casterDia,
    casterH,
    casterPlate
  } = p;

  const legTex = woodTexV;
  const hingeGap = 0.001;
  const hingeAbsX = frameL / 2 - apronT - legW;
  const legZPos = legFrameD / 2 - legD / 2;
  leftLegPivot.position.set(-hingeAbsX, -hingeGap, frameOffsetZ);
  rightLegPivot.position.set(+hingeAbsX, -hingeGap, frameOffsetZ);

  for (const xSign of [-1, 1]) {
    const inwardDir = -xSign;
    for (const zSign of [-1, 1]) {
      const fixedLeaf = new THREE.Mesh(
        new THREE.BoxGeometry(0.042, 0.0025, Math.min(legD * 0.92, 0.05)),
        metalDarkMat
      );
      fixedLeaf.position.set(xSign * hingeAbsX + inwardDir * 0.021, -0.0012, zSign * legZPos);
      tagHardware(fixedLeaf, 'hw_hinges');
      apronGroup.add(fixedLeaf);

      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, Math.min(legD * 0.95, 0.052), 12),
        hingeSteelMat
      );
      pin.rotation.x = Math.PI / 2;
      pin.position.set(xSign * hingeAbsX, -hingeGap, zSign * legZPos);
      tagHardware(pin, 'hw_hinges');
      apronGroup.add(pin);
    }
  }

  const stretcherOffsetFromPivotY =
    -(dims.legTotalWithCaster - 4 - config.stretcherHeightFromFloorMm) / 1000;
  const strCount = config.stretcherCount ?? 1;
  const strPairZ = Math.min(legCrossL / 2 - strT - 0.04, legCrossL * 0.28);

  const buildLegFrame = (pivotGroup: THREE.Group, side: 'left' | 'right') => {
    const inwardDir = side === 'left' ? 1 : -1;
    const modName = side === 'left' ? 'Pernas Esquerda' : 'Pernas Direita';
    const legKey = side === 'left' ? 'leg_left' : 'leg_right';
    const railKey = side === 'left' ? 'leg_left_rail' : 'leg_right_rail';
    const topRailKey = side === 'left' ? 'leg_left_top_rail' : 'leg_right_top_rail';

    const legCenterX = -inwardDir * (legW / 2);
    const railJoint = config.railJointType ?? 'meia_madeira';
    const topSarrafoT = railT;
    const topSarrafoH = railH;
    let bottomSarrafoCenterY = -woodLegL + topSarrafoH / 2;
    if (config.includeLowerShelf && config.includeBottomShelf) {
      const baseCasterOffsetMm = config.flipCasters ? 0 : dims.casterHeightMm;
      const bShelfTMm = config.bottomShelfThicknessMm ?? config.shelfThicknessMm;
      const minBottomHMm = Math.ceil((baseCasterOffsetMm + dims.railH + 5) / 5) * 5;
      const maxBottomHMm = Math.max(
        minBottomHMm,
        Math.floor(
          (config.stretcherHeightFromFloorMm - dims.strH / 2 - bShelfTMm - 20) / 5
        ) * 5
      );
      const effectiveBottomHMm = Math.min(
        maxBottomHMm,
        Math.max(minBottomHMm, config.bottomShelfHeightFromFloorMm ?? minBottomHMm)
      );
      const offsetAboveLegBottomM = (effectiveBottomHMm - baseCasterOffsetMm) / 1000;
      bottomSarrafoCenterY = -woodLegL + offsetAboveLegBottomM - topSarrafoH / 2;
    }

    const outerPocketD = Math.min(0.008, legD * 0.25);
    const innerLegD = Math.max(0.01, legD - outerPocketD);
    const mortiseDepth = Math.min(0.024, innerLegD * 0.65);
    const coreLegD = Math.max(0.004, innerLegD - mortiseDepth);

    const makeLegLayerGeo = (
      depthZ: number,
      holeR: number,
      includeMortise = false,
      includeLatchHole = false
    ) => {
      const s = new THREE.Shape();
      const xIn = inwardDir * (legW / 2);
      const xOut = -inwardDir * (legW / 2);
      const mortD = 0.0025;
      if (config.flipCasters) {
        s.moveTo(xOut - inwardDir * 0, -woodLegL);
        s.lineTo(xIn, -woodLegL);
        s.lineTo(xIn, -0.05);
        s.lineTo(xIn - inwardDir * mortD, -0.05);
        s.lineTo(xIn - inwardDir * mortD, 0);
        s.lineTo(xOut, 0);
        s.lineTo(xOut, -woodLegL + 0.045);
        s.lineTo(xOut + inwardDir * mortD, -woodLegL + 0.045);
        s.lineTo(xOut + inwardDir * mortD, -woodLegL);
      } else {
        s.moveTo(-legW / 2, -woodLegL);
        s.lineTo(legW / 2, -woodLegL);
        s.lineTo(xIn, -0.05);
        s.lineTo(xIn - inwardDir * mortD, -0.05);
        s.lineTo(xIn - inwardDir * mortD, 0);
        s.lineTo(xOut, 0);
      }
      s.closePath();
      for (const dy of [-railH * 0.24, railH * 0.24]) {
        const hp = new THREE.Path();
        hp.absarc(0, stretcherOffsetFromPivotY + dy, holeR, 0, Math.PI * 2, true);
        s.holes.push(hp);
      }
      if (includeMortise) {
        const mp = new THREE.Path();
        if (railJoint === 'dovetail') {
          const tw = Math.min(legW - 0.006, railT * 0.36);
          const bw = Math.min(legW - 0.006, railT * 0.6);
          const th = railH * 0.64;
          mp.moveTo(-tw / 2, bottomSarrafoCenterY - th / 2);
          mp.lineTo(-bw / 2, bottomSarrafoCenterY + th / 2);
          mp.lineTo(bw / 2, bottomSarrafoCenterY + th / 2);
          mp.lineTo(tw / 2, bottomSarrafoCenterY - th / 2);
        } else {
          const mw =
            railJoint === 'macho_femea'
              ? Math.min(legW - 0.006, railT * 0.46)
              : railJoint === 'meia_madeira'
                ? Math.min(legW - 0.004, railT + 0.002)
                : Math.min(legW - 0.006, railT * 0.56);
          const mh =
            railJoint === 'macho_femea'
              ? railH * 0.94
              : railJoint === 'meia_madeira'
                ? railH * 0.52
                : railH * 0.6;
          const my =
            railJoint === 'meia_madeira' ? bottomSarrafoCenterY - railH * 0.24 : bottomSarrafoCenterY;
          mp.moveTo(-mw / 2, my - mh / 2);
          mp.lineTo(-mw / 2, my + mh / 2);
          mp.lineTo(mw / 2, my + mh / 2);
          mp.lineTo(mw / 2, my - mh / 2);
        }
        mp.closePath();
        s.holes.push(mp);
      }
      if (includeLatchHole) {
        const lh = new THREE.Path();
        lh.absarc(0, -woodLegL + 0.025, 0.0075, 0, Math.PI * 2, true);
        s.holes.push(lh);
      }
      return new THREE.ExtrudeGeometry(s, { depth: depthZ, bevelEnabled: false, curveSegments: 14 });
    };

    for (const zSign of [-1, 1]) {
      const legOuterLayer = new THREE.Mesh(
        makeLegLayerGeo(outerPocketD, 0.0065, false, zSign === 1),
        makeWoodMat(legTex)
      );
      const legCoreLayer = new THREE.Mesh(
        makeLegLayerGeo(coreLegD, 0.0028, false, zSign === 1),
        makeWoodMat(legTex)
      );
      const legMortiseLayer = new THREE.Mesh(
        makeLegLayerGeo(mortiseDepth, 0.0028, true, zSign === 1),
        makeWoodMat(legTex)
      );
      const innerFaceMortiseZStart =
        zSign > 0 ? zSign * legZPos - legD / 2 : zSign * legZPos + legD / 2 - mortiseDepth;
      const coreZStart =
        zSign > 0 ? innerFaceMortiseZStart + mortiseDepth : innerFaceMortiseZStart - coreLegD;
      const outerZStart =
        zSign > 0 ? zSign * legZPos + legD / 2 - outerPocketD : zSign * legZPos - legD / 2;
      legMortiseLayer.position.set(legCenterX, 0, innerFaceMortiseZStart);
      legCoreLayer.position.set(legCenterX, 0, coreZStart);
      legOuterLayer.position.set(legCenterX, 0, outerZStart);

      const legLabel = `Perna Estrutural (${side === 'left' ? 'Esq.' : 'Dir.'})`;
      const legDim = `${Math.round(dims.woodLegLength)} × ${dims.legD} × ${dims.legW} mm`;
      tagPart(legMortiseLayer, legKey, legLabel, modName, legDim, config.woodSpecies);
      tagPart(legCoreLayer, legKey, legLabel, modName, legDim, config.woodSpecies);
      tagPart(legOuterLayer, legKey, legLabel, modName, legDim, config.woodSpecies);
      registerExplode(legMortiseLayer, 0, 0, zSign * 0.12);
      registerExplode(legCoreLayer, 0, 0, zSign * 0.12);
      registerExplode(legOuterLayer, 0, 0, zSign * 0.12);
      pivotGroup.add(legMortiseLayer, legCoreLayer, legOuterLayer);

      const movingLeaf = new THREE.Mesh(
        new THREE.BoxGeometry(0.0025, 0.05, Math.min(legD * 0.92, 0.05)),
        metalDarkMat
      );
      movingLeaf.position.set(inwardDir * 0.0005, -0.025, zSign * legZPos);
      tagHardware(movingLeaf, 'hw_hinges');
      legMovingHingeLeaves.push({
        mesh: movingLeaf,
        basePos: movingLeaf.position.clone(),
        pivot: pivotGroup,
        xSign: side === 'left' ? -1 : 1
      });
      pivotGroup.add(movingLeaf);

      if (!config.flipCasters) {
        const casterObj = buildCasterAssembly(
          casterDia,
          casterH,
          casterPlate,
          config.casterSize === '2in'
        );
        casterObj.position.set(legCenterX, -woodLegL, zSign * legZPos);
        tagHardware(casterObj, 'hw_casters');
        registerExplode(casterObj, 0, -0.1, zSign * 0.12);
        pivotGroup.add(casterObj);
      }
    }

    if (config.flipCasters) {
      const outwardDir = -inwardDir;
      const flipPivot = new THREE.Group();
      const flipBarLen = legFrameD;
      const flipHingeGap = 0.001;
      flipPivot.position.set(outwardDir * (legW + flipHingeGap / 2), -woodLegL + 0.002, 0);
      flipPivot.rotation.z = config.flipCastersDeployed ? inwardDir * Math.PI : 0;

      const barMortD = 0.0025;
      const barShape = new THREE.Shape();
      barShape.moveTo(barMortD, 0);
      barShape.lineTo(legW, 0);
      barShape.lineTo(legW, legD);
      barShape.lineTo(0, legD);
      barShape.lineTo(0, 0.045);
      barShape.lineTo(barMortD, 0.045);
      barShape.closePath();
      const barGeo = new THREE.ExtrudeGeometry(barShape, { depth: flipBarLen, bevelEnabled: false });
      barGeo.translate(0, 0, -flipBarLen / 2);
      if (outwardDir < 0) barGeo.rotateY(Math.PI);
      const flipBar = new THREE.Mesh(barGeo, makeWoodMat(legTex));
      flipBar.position.set(outwardDir * (flipHingeGap / 2), 0, 0);
      tagPart(flipBar, 'caster_flip_bar', `Barrote dos Rodízios Retráteis (${side === 'left' ? 'Esq.' : 'Dir.'})`, modName, `${Math.round(flipBarLen * 1000)} × ${dims.legD} × ${dims.legW} mm`, config.woodSpecies);
      flipPivot.add(flipBar);

      const hingeW = Math.min(legD * 0.88, 0.05);
      const hingeLeafMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.28 });
      for (const zSign of [-1, 1]) {
        const legHingeLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.044, hingeW), hingeLeafMat);
        legHingeLeaf.position.set(outwardDir * (legW - 0.0008), -woodLegL + 0.024, zSign * legZPos);
        tagHardware(legHingeLeaf, 'hw_hinges');
        registerExplode(legHingeLeaf, outwardDir * 0.12, -0.06, 0);
        pivotGroup.add(legHingeLeaf);

        const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, hingeW + 0.008, 12), hingeSteelMat);
        hingePin.rotation.x = Math.PI / 2;
        hingePin.position.set(outwardDir * 0.0005, 0, zSign * legZPos);
        tagHardware(hingePin, 'hw_hinges');
        flipPivot.add(hingePin);

        const barHingeLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.044, hingeW), hingeLeafMat);
        barHingeLeaf.position.set(outwardDir * 0.0012, 0.024, zSign * legZPos);
        tagHardware(barHingeLeaf, 'hw_hinges');
        flipPivot.add(barHingeLeaf);

        const casterObj = buildCasterAssembly(
          casterDia,
          casterH,
          casterPlate,
          config.casterSize === '2in'
        );
        casterObj.rotation.set(0, Math.PI / 2, Math.PI);
        const casterInset = Math.max(casterPlate * 0.65, casterDia * 0.65);
        casterObj.position.set(
          outwardDir * (legW / 2 + flipHingeGap / 2),
          legD,
          zSign * Math.max(0.04, flipBarLen / 2 - casterInset)
        );
        tagHardware(casterObj, 'hw_casters');
        flipPivot.add(casterObj);
      }

      registerExplode(flipPivot, outwardDir * 0.12, -0.06, 0);
      pivotGroup.add(flipPivot);
      flipCasterPivots.push({ pivot: flipPivot, inwardDir });
    }

    const railJointPerEndMm =
      railJoint === 'mortise_tenon' || railJoint === 'dovetail' || railJoint === 'espiga' ? 24 : 20;
    const topRailCutLengthMm = Math.round(dims.legCrossRailLength + 2 * railJointPerEndMm);
    const railCenterX = legCenterX;
    const railLabel = `Sarrafo Inferior c/ Cava (${side === 'left' ? 'Esq.' : 'Dir.'})`;
    const railDimLabel = `${Math.round(dims.legCrossRailLength)} × ${dims.railH} × ${dims.railT} mm (apoiado p/ reajuste)`;
    const notchW = Math.min(legCrossL - 0.04, strT + 0.002);

    if (strCount === 2) {
      const botHalf = new THREE.Mesh(
        new THREE.BoxGeometry(railT, railH / 2, legCrossL),
        makeWoodMat(woodTexH)
      );
      botHalf.position.set(railCenterX, stretcherOffsetFromPivotY - railH / 4, 0);
      tagPart(botHalf, railKey, railLabel, modName, railDimLabel, config.woodSpecies);
      pivotGroup.add(botHalf);

      const outerSegLen = Math.max(0.01, legCrossL / 2 - (strPairZ + notchW / 2));
      for (const zSign of [-1, 1]) {
        const outerSeg = new THREE.Mesh(
          new THREE.BoxGeometry(railT, railH / 2, outerSegLen),
          makeWoodMat(woodTexH)
        );
        outerSeg.position.set(
          railCenterX,
          stretcherOffsetFromPivotY + railH / 4,
          zSign * (strPairZ + notchW / 2 + outerSegLen / 2)
        );
        tagPart(outerSeg, railKey, railLabel, modName, railDimLabel, config.woodSpecies);
        pivotGroup.add(outerSeg);
      }

      const midRailLen = Math.max(0.01, 2 * (strPairZ - notchW / 2));
      const midSeg = new THREE.Mesh(
        new THREE.BoxGeometry(railT, railH / 2, midRailLen),
        makeWoodMat(woodTexH)
      );
      midSeg.position.set(railCenterX, stretcherOffsetFromPivotY + railH / 4, 0);
      tagPart(midSeg, railKey, railLabel, modName, railDimLabel, config.woodSpecies);
      pivotGroup.add(midSeg);
    } else {
      const sideSegLen = Math.max(0.01, (legCrossL - notchW) / 2);
      for (const zSign of [-1, 1]) {
        const seg = new THREE.Mesh(
          new THREE.BoxGeometry(railT, railH, sideSegLen),
          makeWoodMat(woodTexH)
        );
        seg.position.set(railCenterX, stretcherOffsetFromPivotY, zSign * (notchW / 2 + sideSegLen / 2));
        tagPart(seg, railKey, railLabel, modName, railDimLabel, config.woodSpecies);
        pivotGroup.add(seg);
      }
      const notchBottom = new THREE.Mesh(
        new THREE.BoxGeometry(railT, railH / 2, notchW),
        makeWoodMat(woodTexH)
      );
      notchBottom.position.set(railCenterX, stretcherOffsetFromPivotY - railH / 4, 0);
      tagPart(notchBottom, railKey, railLabel, modName, railDimLabel, config.woodSpecies);
      pivotGroup.add(notchBottom);
    }

    const topSarrafoY = bottomSarrafoCenterY;
    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(topSarrafoT, topSarrafoH, legCrossL),
      makeWoodMat(woodTexH)
    );
    topRail.position.set(legCenterX, topSarrafoY, 0);
    tagPart(
      topRail,
      topRailKey,
      `Sarrafo Inferior Interno (${side === 'left' ? 'Esq.' : 'Dir.'})`,
      modName,
      `${topRailCutLengthMm} × ${dims.railH} × ${dims.railT} mm (vão ${Math.round(dims.legCrossRailLength)} + 2×${railJointPerEndMm})`,
      config.woodSpecies
    );
    pivotGroup.add(topRail);

    const chamferMat = new THREE.MeshStandardMaterial({
      color: 0x3b2818,
      roughness: 0.9,
      metalness: 0.05,
      side: THREE.DoubleSide
    });
    const outerScrewHeadMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.25,
      metalness: 0.88
    });
    const phillipsSlotMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.85,
      metalness: 0.1
    });
    const outerLegFaceZ = legFrameD / 2;
    for (const zSign of [-1, 1]) {
      for (const dy of [-railH * 0.24, railH * 0.24]) {
        const sy = stretcherOffsetFromPivotY + dy;
        const chamfer = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0065, 0.0032, 0.006, 14, 1, true),
          chamferMat
        );
        chamfer.rotation.x = zSign > 0 ? Math.PI / 2 : -Math.PI / 2;
        chamfer.position.set(railCenterX, sy, zSign * (outerLegFaceZ - 0.003));
        registerExplode(chamfer, 0, 0, zSign * 0.12);
        pivotGroup.add(chamfer);

        const shaftLen = legD + 0.03;
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0024, 0.0024, shaftLen, 10),
          outerScrewHeadMat
        );
        shaft.rotation.x = Math.PI / 2;
        shaft.position.set(railCenterX, sy, zSign * (outerLegFaceZ - 0.006 - shaftLen / 2));
        tagHardware(shaft, 'hw_screws_struct');
        registerExplode(shaft, 0, 0, zSign * 0.12);
        pivotGroup.add(shaft);

        const screwHead = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0052, 0.0024, 0.0035, 14),
          outerScrewHeadMat
        );
        screwHead.rotation.x = zSign > 0 ? Math.PI / 2 : -Math.PI / 2;
        screwHead.position.set(railCenterX, sy, zSign * (outerLegFaceZ - 0.0055));
        tagHardware(screwHead, 'hw_screws_struct');
        registerExplode(screwHead, 0, 0, zSign * 0.12);
        pivotGroup.add(screwHead);

        const slot1 = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.0012, 0.0012), phillipsSlotMat);
        slot1.position.set(railCenterX, sy, zSign * (outerLegFaceZ - 0.0036));
        registerExplode(slot1, 0, 0, zSign * 0.12);
        pivotGroup.add(slot1);

        const slot2 = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.0055, 0.0012), phillipsSlotMat);
        slot2.position.set(railCenterX, sy, zSign * (outerLegFaceZ - 0.0036));
        registerExplode(slot2, 0, 0, zSign * 0.12);
        pivotGroup.add(slot2);
      }
    }

    addLegRailEndJoint({
      pivotGroup,
      railJoint,
      railY: topSarrafoY,
      railCenterX,
      railT,
      railH,
      legCrossL,
      key: topRailKey,
      label: `Sarrafo Inferior Interno (${side === 'left' ? 'Esq.' : 'Dir.'})`,
      modName,
      dim: `${topRailCutLengthMm} × ${dims.railH} × ${dims.railT} mm (vão ${Math.round(dims.legCrossRailLength)} + 2×${railJointPerEndMm})`,
      woodSpecies: config.woodSpecies,
      woodTexH,
      makeWoodMat,
      tagPart
    });
  };

  buildLegFrame(leftLegPivot, 'left');
  buildLegFrame(rightLegPivot, 'right');
}
