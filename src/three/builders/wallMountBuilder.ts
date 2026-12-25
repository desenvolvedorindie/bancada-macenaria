import * as THREE from 'three';
import { createRoundedTopBoxGeometry, SceneBuildContext } from './sceneBuildTypes';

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

  const lipAboveWallY = config.overhangMm / 1000;
  const backT = dims.backPanelThicknessMm / 1000;
  const lipT = backT * 2;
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

  const ledgerBoltFracs = [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42];
  const topPanelBoltFracs = [-0.44, -0.15, 0.15, 0.44];
  const midPanelBoltFracs = [-0.44, 0, 0.44];
  const ledgerBoltY = wallY - wallLedgerH / 2;
  const topPanelBoltY = wallY + D + 0.112 - 0.045;
  const midPanelBoltY = wallY + D * 0.45;
  const wallHoleR = 0.006;

  if ((config.wallBackMode ?? 'full') === 'strips') {
    const bottomStripH = wallLedgerH + 0.12;
    const bottomStripCenterY = wallY - wallLedgerH + bottomStripH / 2;
    const bottomHoles = ledgerBoltFracs.map((f) => ({
      x: f * wallLedgerL,
      z: -(ledgerBoltY - bottomStripCenterY),
      r: wallHoleR
    }));
    const bottomStrip = new THREE.Mesh(
      makeRoundedWallBottom(backL, bottomStripH, backT, 0.025, bottomHoles),
      makeWoodMat(topTex)
    );
    bottomStrip.position.set(0, bottomStripCenterY, backT / 2);
    tagPart(
      bottomStrip,
      'wall_ledger_back_bottom',
      'Faixa Protetora de Parede (Inferior)',
      'Fixação na Parede',
      `${dims.backPanelLengthMm} × ${dims.wallLedgerH + 120} × ${dims.backPanelThicknessMm} mm`,
      config.topMaterial
    );
    wallMountGroup.add(bottomStrip);

    const topStripH = 0.22;
    const topStripCenterY = wallY + D + 0.112 - topStripH / 2;
    const topStripHoles = topPanelBoltFracs.map((f) => ({
      x: f * backL,
      z: -(topPanelBoltY - topStripCenterY),
      r: wallHoleR
    }));
    const topStrip = new THREE.Mesh(
      makeRoundedWallBottom(backL, topStripH, backT, 0.001, topStripHoles),
      makeWoodMat(topTex)
    );
    topStrip.position.set(0, topStripCenterY, backT / 2);
    tagPart(
      topStrip,
      'wall_ledger_back_top',
      'Faixa Protetora de Parede (Superior)',
      'Fixação na Parede',
      `${dims.backPanelLengthMm} × 220 × ${dims.backPanelThicknessMm} mm`,
      config.topMaterial
    );
    wallMountGroup.add(topStrip);

    const orgMode = config.wallCenterOrganizer ?? 'none';
    const bottomTopY = wallY - wallLedgerH + bottomStripH;
    const topBotY = wallY + D + 0.112 - topStripH;
    const gapH = topBotY - bottomTopY - 0.02;
    const gapCenterY = (bottomTopY + topBotY) / 2;

    if (orgMode !== 'none' && gapH > 0.15) {
      if (orgMode === 'pegboard') {
        const pegT = Math.min(backT, 0.006);
        const pegMat = new THREE.MeshStandardMaterial({
          color: 0xcba678,
          roughness: 0.72,
          metalness: 0.04
        });
        const pegMesh = new THREE.Mesh(new THREE.BoxGeometry(backL, gapH, pegT), pegMat);
        pegMesh.position.set(0, gapCenterY, pegT / 2);
        tagPart(
          pegMesh,
          'wall_pegboard',
          'Pegboard Perfurado de Parede',
          'Fixação na Parede',
          `${dims.backPanelLengthMm} × ${Math.round(gapH * 1000)} × ${Math.round(pegT * 1000)} mm (furos Ø 6 mm / 32 mm)`,
          'Eucatex / MDF Perfurado'
        );
        wallMountGroup.add(pegMesh);

        const holeStep = 0.032;
        const cols = Math.max(1, Math.floor((backL - 0.06) / holeStep) + 1);
        const rows = Math.max(1, Math.floor((gapH - 0.06) / holeStep) + 1);
        const holeCount = cols * rows;
        const holeGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.001, 10);
        holeGeo.rotateX(Math.PI / 2);
        const holeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
        const holeInst = new THREE.InstancedMesh(holeGeo, holeMat, holeCount);
        const dummy = new THREE.Object3D();
        const startHX = -((cols - 1) * holeStep) / 2;
        const startHY = gapCenterY - ((rows - 1) * holeStep) / 2;
        let idx = 0;
        for (let c = 0; c < cols; c++) {
          for (let r = 0; r < rows; r++) {
            dummy.position.set(startHX + c * holeStep, startHY + r * holeStep, pegT + 0.0003);
            dummy.updateMatrix();
            holeInst.setMatrixAt(idx++, dummy.matrix);
          }
        }
        holeInst.instanceMatrix.needsUpdate = true;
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
  ledgerMesh.position.set(0, wallY - wallLedgerH / 2, backT + wallLedgerT / 2);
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
  const lipRInner = Math.min(0.004, backT * 0.35, Math.max(0.002, lipAboveWallY * 0.25));
  const lipROuter = Math.min(0.014, backT - 0.002, Math.max(0.004, lipAboveWallY * 0.65));
  const lipDimLabel = `${dims.wallLedgerLength} × ${dims.wallLedgerH + config.overhangMm} × ${dims.backPanelThicknessMm} mm (×2 = ${dims.backPanelThicknessMm * 2} mm)`;
  for (let li = 0; li < 2; li++) {
    const rTop = li === 0 ? lipRInner : lipROuter;
    const bodyH = Math.max(0.03, lipH - rTop);
    const bodyCenterY = lipBottomY + bodyH / 2;
    const layerZ = backT + wallLedgerT + backT / 2 + li * backT;
    const layerExpZ = 0.18 + li * 0.08;
    const layerHoles = ledgerBoltFracs.map((f) => ({
      x: f * wallLedgerL,
      z: -(ledgerBoltY - bodyCenterY),
      r: wallHoleR
    }));

    const lipLayer = new THREE.Mesh(
      makeRoundedWallBottom(wallLedgerL, bodyH, backT, 0.025, layerHoles),
      makeWoodMat(topTex)
    );
    lipLayer.position.set(0, bodyCenterY, layerZ);
    tagPart(
      lipLayer,
      'wall_ledger_lip',
      'Sarrafo Batente Frontal (Parede)',
      'Fixação na Parede',
      lipDimLabel,
      config.topMaterial
    );
    registerExplode(lipLayer, 0, 0, layerExpZ);
    wallMountGroup.add(lipLayer);

    const crownShape = new THREE.Shape();
    if (li === 0) {
      crownShape.moveTo(-backT / 2, 0);
      crownShape.lineTo(backT / 2, 0);
      crownShape.lineTo(backT / 2, rTop);
      crownShape.lineTo(-backT / 2 + rTop, rTop);
      crownShape.absarc(-backT / 2 + rTop, 0, rTop, Math.PI / 2, Math.PI, false);
    } else {
      crownShape.moveTo(-backT / 2, 0);
      crownShape.lineTo(backT / 2, 0);
      crownShape.absarc(backT / 2 - rTop, 0, rTop, 0, Math.PI / 2, false);
      crownShape.lineTo(-backT / 2, rTop);
      crownShape.closePath();
    }
    const crownGeom = new THREE.ExtrudeGeometry(crownShape, {
      depth: wallLedgerL,
      bevelEnabled: false,
      curveSegments: 14
    });
    crownGeom.translate(0, 0, -wallLedgerL / 2);
    crownGeom.rotateY(-Math.PI / 2);
    const crownMesh = new THREE.Mesh(crownGeom, makeWoodMat(topTex));
    crownMesh.position.set(0, lipTopY - rTop, layerZ);
    tagPart(
      crownMesh,
      'wall_ledger_lip',
      'Sarrafo Batente Frontal (Parede)',
      'Fixação na Parede',
      lipDimLabel,
      config.topMaterial
    );
    registerExplode(crownMesh, 0, 0, layerExpZ);
    wallMountGroup.add(crownMesh);
  }

  const wallChamferMat = new THREE.MeshStandardMaterial({
    color: 0x3b2818,
    roughness: 0.9,
    metalness: 0.05,
    side: THREE.DoubleSide
  });
  const addWallHexBolt = (bx: number, by: number, bzFront: number, radius = 0.0085, expZ = 0) => {
    const chamfer = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.45, 0.0055, 0.005, 16, 1, true),
      wallChamferMat
    );
    chamfer.rotation.x = Math.PI / 2;
    chamfer.position.set(bx, by, bzFront - 0.0025);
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
    if (expZ) registerExplode(shaft, 0, 0, expZ);
    wallMountGroup.add(shaft);

    const washer = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.45, radius * 1.45, 0.0025, 16),
      hingeSteelMat
    );
    washer.rotation.x = Math.PI / 2;
    washer.position.set(bx, by, bzFront - 0.001);
    tagHardware(washer, 'hw_wall_anchors');
    if (expZ) registerExplode(washer, 0, 0, expZ);
    wallMountGroup.add(washer);

    const hexHead = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 0.0065, 6),
      metalDarkMat
    );
    hexHead.rotation.x = Math.PI / 2;
    hexHead.position.set(bx, by, bzFront + 0.003);
    tagHardware(hexHead, 'hw_wall_anchors');
    if (expZ) registerExplode(hexHead, 0, 0, expZ);
    wallMountGroup.add(hexHead);
  };

  const lipFrontZ = backT + wallLedgerT + lipT;
  for (const frac of ledgerBoltFracs) {
    addWallHexBolt(frac * wallLedgerL, ledgerBoltY, lipFrontZ, 0.0085, 0.26);
  }
  for (const frac of topPanelBoltFracs) {
    addWallHexBolt(frac * backL, topPanelBoltY, backT, 0.0065);
  }
  if ((config.wallBackMode ?? 'full') === 'full') {
    for (const frac of midPanelBoltFracs) {
      addWallHexBolt(frac * backL, midPanelBoltY, backT, 0.0065);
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

  for (const lx of [-wallLatchOffsetM, wallLatchOffsetM]) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(railH, 0.11, railT), makeWoodMat(woodTexH));
    block.position.set(lx, foldedTopEdgeY + 0.057, backT + railT / 2);
    tagPart(
      block,
      'wall_latch_block',
      'Calço de Madeira do Trinco',
      'Fixação na Parede',
      `110 × ${dims.railH} × ${dims.railT} mm`,
      config.woodSpecies
    );
    registerExplode(block, 0, 0.08, 0.1);
    wallMountGroup.add(block);

    const latchZ = backT + railT + 0.002;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.095, 0.003), latchPlateMat);
    plate.position.set(lx, foldedTopEdgeY + 0.057, latchZ);
    tagHardware(plate, 'hw_latches');
    registerExplode(plate, 0, 0.08, 0.14);
    wallMountGroup.add(plate);

    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0065, 0.0065, 0.052, 12),
      latchPlateMat
    );
    sleeve.position.set(lx, foldedTopEdgeY + 0.038, latchZ + 0.0055);
    tagHardware(sleeve, 'hw_latches');
    registerExplode(sleeve, 0, 0.08, 0.14);
    wallMountGroup.add(sleeve);

    const boltGroup = new THREE.Group();
    const boltLen = 0.115 + ovM;
    const tipClosedY = foldedTopEdgeY - ovM - 0.025;
    const boltBaseY = tipClosedY + boltLen / 2;
    boltGroup.position.set(lx, boltBaseY, latchZ + 0.0055);
    boltGroup.userData.baseY = boltBaseY;
    boltGroup.userData.baseZ = latchZ + 0.0055;
    boltGroup.userData.liftDistance = ovM + 0.035;

    const boltRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, boltLen, 12),
      latchBoltMat
    );
    boltRod.position.set(0, 0, 0);
    boltGroup.add(boltRod);

    const boltHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.024, 10),
      latchBoltMat
    );
    boltHandle.rotation.x = Math.PI / 2;
    boltHandle.position.set(0, boltLen / 2 - 0.032, 0.011);
    boltGroup.add(boltHandle);

    tagHardware(boltGroup, 'hw_latches');
    wallMountGroup.add(boltGroup);
    latchLevers.push(boltGroup);
  }
}
