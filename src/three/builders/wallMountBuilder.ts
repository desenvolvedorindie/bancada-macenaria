import * as THREE from 'three';
import { createRoundedTopBoxGeometry, SceneBuildContext } from './sceneBuildTypes';
import { computeMultiboardLayout, getWallStripLayoutMm } from '../../utils/engine/dimensions';
import { buildWallSafetyChains } from './safetyChainHelper';

export interface WallMountBuildParams {
  D: number;
  ovM: number;
  railT: number;
  railH: number;
  wallY: number;
  wallLedgerL: number;
  wallLedgerT: number;
  wallLedgerH: number;
  wallLatchOffsetM: number;
}

export function buildWallMountSection(
  ctx: SceneBuildContext,
  p: WallMountBuildParams
): void {
  const {
    model,
    wallMountGroup,
    woodTexH,
    topTex,
    hingeSteelMat,
    metalDarkMat,
    makeWoodMat,
    tagPart,
    tagHardware,
    registerExplode,
    latchLevers
  } = ctx;
  const { config, dims } = model;
  const { D, ovM, railT, railH, wallY, wallLedgerL, wallLedgerT, wallLedgerH, wallLatchOffsetM } = p;

  const lipAboveWallY = Math.max(0, (config.wallLipWidthMm ?? 100) - dims.wallLedgerH) / 1000;
  const backT = dims.backPanelThicknessMm / 1000;
  const isPlywoodWall = (config.wallStripMaterialMode ?? 'lumber') === 'plywood';
  const stripT = isPlywoodWall ? backT : 0.02;
  const stripTex = isPlywoodWall ? topTex : woodTexH;
  const stripMatLabel = isPlywoodWall ? config.topMaterial : config.woodSpecies;
  const wallMountBaseT = (config.wallBackMode ?? 'full') === 'strips' ? stripT : backT;
  const lipT = isPlywoodWall ? backT : 0.02;
  const backL = dims.backPanelLengthMm / 1000;
  const backH = dims.backPanelHeightMm / 1000;
  const makeRoundedWallBottom = (
    w: number,
    h: number,
    d: number,
    radius = 0.025,
    holes?: Array<{ x: number; z: number; r: number }>
  ) => {
    const r = Math.min(radius, w * 0.45, h * 0.45);
    const g = createRoundedTopBoxGeometry(w, d, h, { bl: r, br: r }, holes);
    g.rotateX(Math.PI / 2);
    return g;
  };

  const stripLayoutMm = getWallStripLayoutMm(config);
  const ledgerBoltFracs = [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42];
  const topPanelBoltFracs = [-0.44, -0.15, 0.15, 0.44];
  const midPanelBoltFracs = [-0.44, 0, 0.44];
  const ledgerBoltY = wallY - wallLedgerH / 2;
  const wallTopYOffsetM = stripLayoutMm.wallTopOffsetMm / 1000;
  const topPanelBoltY = wallY + D + wallTopYOffsetM - 0.045;
  const midPanelBoltY = wallY + D * 0.45;
  const wallHoleR = 0.006;

  if ((config.wallBackMode ?? 'full') === 'strips') {
    const bottomStripH = stripLayoutMm.bottomStripH / 1000;
    const bottomStripCenterY = wallY - wallLedgerH + bottomStripH / 2;
    const bottomHoles = ledgerBoltFracs.map((f) => ({
      x: f * wallLedgerL,
      z: -(ledgerBoltY - bottomStripCenterY),
      r: wallHoleR
    }));
    const bottomStrip = new THREE.Mesh(
      makeRoundedWallBottom(backL, bottomStripH, stripT, 0.025, bottomHoles),
      makeWoodMat(stripTex)
    );
    bottomStrip.position.set(0, bottomStripCenterY, stripT / 2);
    tagPart(
      bottomStrip,
      'wall_ledger_back_bottom',
      'Faixa Protetora de Parede (Inferior)',
      'Fixação na Parede',
      `${dims.backPanelLengthMm} × 200 × ${Math.round(stripT * 1000)} mm`,
      stripMatLabel
    );
    wallMountGroup.add(bottomStrip);

    const topStripH = stripLayoutMm.topStripH / 1000;
    const topStripCenterY = wallY + D + wallTopYOffsetM - topStripH / 2;
    const latchBlockBoltY = wallY + D + 0.154;
    const topStripHoles = [
      ...topPanelBoltFracs.map((f) => ({
        x: f * backL,
        z: -(topPanelBoltY - topStripCenterY),
        r: wallHoleR
      })),
      ...[-wallLatchOffsetM, wallLatchOffsetM].map((lx) => ({
        x: lx,
        z: -(latchBlockBoltY - topStripCenterY),
        r: wallHoleR
      }))
    ];
    const topStrip = new THREE.Mesh(
      makeRoundedWallBottom(backL, topStripH, stripT, 0.001, topStripHoles),
      makeWoodMat(stripTex)
    );
    topStrip.position.set(0, topStripCenterY, stripT / 2);
    tagPart(
      topStrip,
      'wall_ledger_back_top',
      'Faixa Protetora de Parede (Superior)',
      'Fixação na Parede',
      `${dims.backPanelLengthMm} × 200 × ${Math.round(stripT * 1000)} mm`,
      stripMatLabel
    );
    wallMountGroup.add(topStrip);

    const orgMode = config.wallCenterOrganizer ?? 'none';
    const bottomTopY = wallY - wallLedgerH + bottomStripH;
    const topBotY = wallY + D + wallTopYOffsetM - topStripH;
    const gapH = topBotY - bottomTopY - 0.02;
    const gapCenterY = (bottomTopY + topBotY) / 2;

    if (orgMode !== 'none' && gapH > 0.15) {
      if (orgMode === 'multiboard' || orgMode === 'pegboard') {
        const { colCells, rowCells, totalTiles } = computeMultiboardLayout(dims.backPanelLengthMm, Math.round(gapH * 1000));
        const octStep = 0.025;
        const seam = 0.002;
        const tileT = 0.0064;
        const totalW = colCells.reduce((a, c) => a + c * octStep, 0) + (colCells.length - 1) * seam;
        const totalH = rowCells.reduce((a, r) => a + r * octStep, 0) + (rowCells.length - 1) * seam;
        const tileMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, metalness: 0.08 });
        const holeGeo = new THREE.CylinderGeometry(0.0072, 0.0072, 0.0014, 8);
        holeGeo.rotateX(Math.PI / 2);
        const holeMat = new THREE.MeshStandardMaterial({ color: 0x3b0707, roughness: 0.9 });
        const holeInst = new THREE.InstancedMesh(holeGeo, holeMat, colCells.reduce((a, b) => a + b, 0) * rowCells.reduce((a, b) => a + b, 0));
        const dummy = new THREE.Object3D();
        let idx = 0;
        let curX = -totalW / 2;
        for (const cxCells of colCells) {
          const tw = cxCells * octStep;
          const tcx = curX + tw / 2;
          curX += tw + seam;
          let curY = gapCenterY - totalH / 2;
          for (const ryCells of rowCells) {
            const th = ryCells * octStep;
            const tcy = curY + th / 2;
            curY += th + seam;
            const tileMesh = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tileT), tileMat);
            tileMesh.position.set(tcx, tcy, tileT / 2 + 0.004);
            tagPart(tileMesh, 'hw_multiboard', `Placa Multiboard 3D (${colCells.length}×${rowCells.length} = ${totalTiles} un)`, 'Fixação na Parede', `${Math.round(tw * 1000)} × ${Math.round(th * 1000)} × 6,4 mm (${cxCells}×${ryCells} • passo 25 mm)`, 'Filamento Vermelho (PETG / PLA • Impressão 3D)');
            wallMountGroup.add(tileMesh);
            for (let gx = 0; gx < cxCells; gx++) {
              for (let gy = 0; gy < ryCells; gy++) {
                dummy.position.set(tcx + (gx - (cxCells - 1) / 2) * octStep, tcy + (gy - (ryCells - 1) / 2) * octStep, tileT + 0.0042);
                dummy.updateMatrix();
                holeInst.setMatrixAt(idx++, dummy.matrix);
              }
            }
          }
        }
        holeInst.instanceMatrix.needsUpdate = true;
        holeInst.name = 'hw_multiboard_holes';
        wallMountGroup.add(holeInst);
      } else if (orgMode === 'french_cleat') {
        const cleatH = 0.075;
        const cleatStep = 0.16;
        const cleatCount = Math.max(2, Math.floor((gapH - 0.04) / cleatStep) + 1);
        const cleatStartY = gapCenterY - ((cleatCount - 1) * cleatStep) / 2;
        for (let ci = 0; ci < cleatCount; ci++) {
          const cy = cleatStartY + ci * cleatStep;
          const cleatShape = new THREE.Shape();
          cleatShape.moveTo(0, -cleatH / 2);
          cleatShape.lineTo(backT, -cleatH / 2);
          cleatShape.lineTo(backT, cleatH / 2 - backT);
          cleatShape.lineTo(0, cleatH / 2);
          cleatShape.closePath();
          const cleatGeo = new THREE.ExtrudeGeometry(cleatShape, {
            depth: backL,
            bevelEnabled: false
          });
          cleatGeo.rotateY(Math.PI / 2);
          cleatGeo.translate(-backL / 2, 0, 0);
          const cleatMesh = new THREE.Mesh(cleatGeo, makeWoodMat(woodTexH));
          cleatMesh.position.set(0, cy, 0);
          tagPart(
            cleatMesh,
            'wall_french_cleat',
            'Régua French Cleat (Mão Amiga 45°)',
            'Fixação na Parede',
            `${dims.backPanelLengthMm} × ${Math.round(cleatH * 1000)} × ${dims.backPanelThicknessMm} mm`,
            config.topMaterial
          );
          wallMountGroup.add(cleatMesh);
        }
      } else if (orgMode === 'solid') {
        const solidMesh = new THREE.Mesh(
          new THREE.BoxGeometry(backL, gapH, backT),
          makeWoodMat(topTex)
        );
        solidMesh.position.set(0, gapCenterY, backT / 2);
        tagPart(
          solidMesh,
          'wall_center_panel',
          'Placa Organizadora Central (Parede)',
          'Fixação na Parede',
          `${dims.backPanelLengthMm} × ${Math.round(gapH * 1000)} × ${dims.backPanelThicknessMm} mm`,
          config.topMaterial
        );
        wallMountGroup.add(solidMesh);
      }
    }
  } else {
    const backCenterY = wallY - wallLedgerH + backH / 2;
    const backHoles = [
      ...topPanelBoltFracs.map((f) => ({ x: f * backL, z: -(topPanelBoltY - backCenterY), r: wallHoleR })),
      ...midPanelBoltFracs.map((f) => ({ x: f * backL, z: -(midPanelBoltY - backCenterY), r: wallHoleR })),
      ...ledgerBoltFracs.map((f) => ({ x: f * wallLedgerL, z: -(ledgerBoltY - backCenterY), r: wallHoleR }))
    ];
    const backPanel = new THREE.Mesh(
      makeRoundedWallBottom(backL, backH, backT, 0.025, backHoles),
      makeWoodMat(topTex)
    );
    backPanel.position.set(0, backCenterY, backT / 2);
    tagPart(
      backPanel,
      'wall_ledger_back',
      'Painel Protetor de Parede (Traseiro)',
      'Fixação na Parede',
      `${dims.backPanelLengthMm} × ${dims.backPanelHeightMm} × ${dims.backPanelThicknessMm} mm`,
      config.topMaterial
    );
    wallMountGroup.add(backPanel);
  }

  const ledgerHoles = ledgerBoltFracs.map((f) => ({
    x: f * wallLedgerL,
    z: 0,
    r: wallHoleR
  }));
  const ledgerMesh = new THREE.Mesh(
    makeRoundedWallBottom(wallLedgerL, wallLedgerH, wallLedgerT, 0.025, ledgerHoles),
    makeWoodMat(woodTexH)
  );
  ledgerMesh.position.set(0, wallY - wallLedgerH / 2, wallMountBaseT + wallLedgerT / 2);
  tagPart(
    ledgerMesh,
    'wall_ledger',
    'Barrote de Apoio Inferior de Parede',
    'Fixação na Parede',
    `${dims.wallLedgerLength} × ${dims.wallLedgerH} × ${dims.wallLedgerT} mm`,
    config.woodSpecies
  );
  registerExplode(ledgerMesh, 0, 0, 0.1);
  wallMountGroup.add(ledgerMesh);

  const lipH = wallLedgerH + lipAboveWallY;
  const lipBottomY = wallY - wallLedgerH;
  const lipTopY = wallY + lipAboveWallY;
  const lipRInner = Math.min(0.004, lipT * 0.25, Math.max(0.002, lipAboveWallY * 0.25));
  const lipROuter = Math.min(0.012, lipT * 0.6, Math.max(0.004, lipAboveWallY * 0.65));
  const maxLipR = Math.max(lipRInner, lipROuter);
  const lipDimLabel = `${dims.wallLedgerLength} × ${dims.wallLedgerH + Math.round(lipAboveWallY * 1000)} × ${Math.round(lipT * 1000)} mm`;
  const bodyH = Math.max(0.03, lipH - maxLipR);
  const bodyCenterY = lipBottomY + bodyH / 2;
  const layerZ = wallMountBaseT + wallLedgerT + lipT / 2;
  const layerExpZ = 0.18;
  const layerHoles = ledgerBoltFracs.map((f) => ({
    x: f * wallLedgerL,
    z: -(ledgerBoltY - bodyCenterY),
    r: wallHoleR
  }));

  const lipLayer = new THREE.Mesh(
    makeRoundedWallBottom(wallLedgerL, bodyH, lipT, 0.025, layerHoles),
    makeWoodMat(stripTex)
  );
  lipLayer.position.set(0, bodyCenterY, layerZ);
  tagPart(
    lipLayer,
    'wall_ledger_lip',
    'Sarrafo Batente Frontal (Parede)',
    'Fixação na Parede',
    lipDimLabel,
    stripMatLabel
  );
  registerExplode(lipLayer, 0, 0, layerExpZ);
  wallMountGroup.add(lipLayer);

  const crownShape = new THREE.Shape();
  crownShape.moveTo(-lipT / 2, 0);
  crownShape.lineTo(lipT / 2, 0);
  crownShape.lineTo(lipT / 2, maxLipR - lipROuter);
  crownShape.absarc(lipT / 2 - lipROuter, maxLipR - lipROuter, lipROuter, 0, Math.PI / 2, false);
  crownShape.lineTo(-lipT / 2 + lipRInner, maxLipR);
  crownShape.absarc(-lipT / 2 + lipRInner, maxLipR - lipRInner, lipRInner, Math.PI / 2, Math.PI, false);
  crownShape.closePath();
  const crownGeom = new THREE.ExtrudeGeometry(crownShape, {
    depth: wallLedgerL,
    bevelEnabled: false,
    curveSegments: 14
  });
  crownGeom.translate(0, 0, -wallLedgerL / 2);
  crownGeom.rotateY(-Math.PI / 2);
  const crownMesh = new THREE.Mesh(crownGeom, makeWoodMat(stripTex));
  crownMesh.position.set(0, lipTopY - maxLipR, layerZ);
  tagPart(
    crownMesh,
    'wall_ledger_lip',
    'Sarrafo Batente Frontal (Parede)',
    'Fixação na Parede',
    lipDimLabel,
    stripMatLabel
  );
  registerExplode(crownMesh, 0, 0, layerExpZ);
  wallMountGroup.add(crownMesh);

  const lipUhmw = new THREE.Mesh(
    new THREE.BoxGeometry(wallLedgerL, 0.002, 0.016),
    new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.2, metalness: 0.05 })
  );
  lipUhmw.position.set(0, lipTopY + 0.001, layerZ);
  tagHardware(lipUhmw, 'hw_uhmw_tape');
  registerExplode(lipUhmw, 0, 0, layerExpZ);
  wallMountGroup.add(lipUhmw);

  const wallChamferMat = new THREE.MeshStandardMaterial({
    color: 0x3b2818,
    roughness: 0.9,
    metalness: 0.05,
    side: THREE.DoubleSide
  });
  const addWallHexBolt = (
    bx: number,
    by: number,
    bzFront: number,
    radius = 0.0085,
    expZ = 0,
    wallSection: 'bottom' | 'top' = 'bottom'
  ) => {
    const chamfer = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.45, 0.0055, 0.005, 16, 1, true),
      wallChamferMat
    );
    chamfer.rotation.x = Math.PI / 2;
    chamfer.position.set(bx, by, bzFront - 0.0025);
    chamfer.userData.wallSection = wallSection;
    if (expZ) registerExplode(chamfer, 0, 0, expZ);
    wallMountGroup.add(chamfer);

    const boltShaftLen = 0.095;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0048, 0.0048, boltShaftLen, 12),
      hingeSteelMat
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(bx, by, bzFront - boltShaftLen / 2);
    tagHardware(shaft, 'hw_wall_anchors');
    shaft.userData.wallSection = wallSection;
    if (expZ) registerExplode(shaft, 0, 0, expZ);
    wallMountGroup.add(shaft);

    const washer = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.45, radius * 1.45, 0.0025, 16),
      hingeSteelMat
    );
    washer.rotation.x = Math.PI / 2;
    washer.position.set(bx, by, bzFront - 0.001);
    tagHardware(washer, 'hw_wall_anchors');
    washer.userData.wallSection = wallSection;
    if (expZ) registerExplode(washer, 0, 0, expZ);
    wallMountGroup.add(washer);

    const hexHead = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 0.0065, 6),
      metalDarkMat
    );
    hexHead.rotation.x = Math.PI / 2;
    hexHead.position.set(bx, by, bzFront + 0.003);
    tagHardware(hexHead, 'hw_wall_anchors');
    hexHead.userData.wallSection = wallSection;
    if (expZ) registerExplode(hexHead, 0, 0, expZ);
    wallMountGroup.add(hexHead);
  };

  const lipFrontZ = wallMountBaseT + wallLedgerT + lipT;
  for (const frac of ledgerBoltFracs) {
    addWallHexBolt(frac * wallLedgerL, ledgerBoltY, lipFrontZ, 0.0085, 0.26, 'bottom');
  }
  for (const frac of topPanelBoltFracs) {
    addWallHexBolt(frac * backL, topPanelBoltY, wallMountBaseT, 0.0065, 0, 'top');
  }
  if ((config.wallBackMode ?? 'full') === 'full') {
    for (const frac of midPanelBoltFracs) {
      addWallHexBolt(frac * backL, midPanelBoltY, backT, 0.0065, 0, 'bottom');
    }
  }

  const foldedTopEdgeY = wallY + D;
  const latchPlateMat = new THREE.MeshStandardMaterial({
    color: 0xd4dbe4,
    metalness: 0.85,
    roughness: 0.25
  });
  const latchBoltMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.9,
    roughness: 0.2
  });

  const makeCounterboredLatchBlock = (w: number, h: number, depth: number, cbDepth: number, cbR: number, holeR: number, holeOffsetY: number) => {
    const buildLayer = (d: number, r: number) => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, -h / 2);
      s.lineTo(w / 2, -h / 2);
      s.lineTo(w / 2, h / 2);
      s.lineTo(-w / 2, h / 2);
      s.closePath();
      const hole = new THREE.Path();
      hole.absarc(0, holeOffsetY, r, 0, Math.PI * 2, true);
      s.holes.push(hole);
      return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 20 });
    };
    const backDepth = Math.max(0.005, depth - cbDepth);
    const backGeo = buildLayer(backDepth, holeR);
    const frontGeo = buildLayer(cbDepth, cbR);
    frontGeo.translate(0, 0, backDepth);
    return { backGeo, frontGeo };
  };

  for (const lx of [-wallLatchOffsetM, wallLatchOffsetM]) {
    const cbDepth = Math.min(0.012, railT * 0.45);
    const holeOffsetY = 0.154 - 0.1; // 0.054 m acima do centro do calço (160 mm)
    const { backGeo, frontGeo } = makeCounterboredLatchBlock(railH, 0.16, railT, cbDepth, 0.012, 0.005, holeOffsetY);
    const blockMat = makeWoodMat(woodTexH);
    const blockBack = new THREE.Mesh(backGeo, blockMat);
    blockBack.position.set(lx, foldedTopEdgeY + 0.1, wallMountBaseT);
    const blockFront = new THREE.Mesh(frontGeo, blockMat);
    blockFront.position.set(lx, foldedTopEdgeY + 0.1, wallMountBaseT);
    for (const part of [blockBack, blockFront]) {
      tagPart(
        part,
        'wall_latch_block',
        'Calço de Madeira do Trinco',
        'Fixação na Parede',
        `160 × ${dims.railH} × ${dims.railT} mm`,
        config.woodSpecies
      );
      registerExplode(part, 0, 0.08, 0.1);
      wallMountGroup.add(part);
    }

    // Parafuso maior escareado (rebaixado 12 mm na face frontal) acima do ferrolho prendendo o calço + faixa na parede
    addWallHexBolt(lx, foldedTopEdgeY + 0.154, wallMountBaseT + railT - cbDepth, 0.008, 0.12);

    const latchZ = wallMountBaseT + railT + 0.002;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.095, 0.003), latchPlateMat);
    plate.position.set(lx, foldedTopEdgeY + 0.075, latchZ);
    tagHardware(plate, 'hw_latches');
    registerExplode(plate, 0, 0.08, 0.14);
    wallMountGroup.add(plate);

    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0065, 0.0065, 0.052, 12),
      latchPlateMat
    );
    sleeve.position.set(lx, foldedTopEdgeY + 0.056, latchZ + 0.0055);
    tagHardware(sleeve, 'hw_latches');
    registerExplode(sleeve, 0, 0.08, 0.14);
    wallMountGroup.add(sleeve);

    const boltGroup = new THREE.Group();
    const apronTM = dims.apronT / 1000;
    const legDM = dims.legD / 1000;
    const penDepth = apronTM + Math.min(0.03, legDM * 0.6);
    const boltLen = 0.133 + penDepth;
    const tipClosedY = foldedTopEdgeY - penDepth;
    const boltBaseY = tipClosedY + boltLen / 2;
    boltGroup.position.set(lx, boltBaseY, latchZ + 0.0055);
    boltGroup.userData.baseY = boltBaseY;
    boltGroup.userData.baseZ = latchZ + 0.0055;
    boltGroup.userData.liftDistance = penDepth + 0.015;

    const boltRod = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, boltLen, 12), latchBoltMat);
    boltGroup.add(boltRod);

    const boltHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.024, 10), latchBoltMat);
    boltHandle.rotation.x = Math.PI / 2;
    boltHandle.position.set(0, boltLen / 2 - 0.032, 0.011);
    boltGroup.add(boltHandle);

    tagHardware(boltGroup, 'hw_latches');
    boltGroup.userData.wallSection = 'top';
    wallMountGroup.add(boltGroup);
    latchLevers.push(boltGroup);
  }

  buildWallSafetyChains(ctx, { backL, wallY, topPanelBoltY, wallMountBaseT, wallLedgerT, wallLedgerH, lipT });
}
