import * as THREE from 'three';
import { buildMiterSawAndStandSection } from '../../../three/builders/miterStandBuilder';
import { buildWallMountSection } from '../../../three/builders/wallMountBuilder';
import { computeWallLatchOffsetMm, getWallStripLayoutMm } from '../../../utils/engine/dimensions';
import type { SceneBuildContext } from '../../../three/builders/sceneBuildTypes';
import { computeTopLayoutData } from '../../../three/builders/topLayoutComputed';
import { buildBenchOverview, GuideSceneContext } from './guideSceneTypes';

export function buildGuideMiterAndWall(ctx: GuideSceneContext, stepId: string): THREE.Group | null {
  const { model, L, D, wallMat } = ctx;
  const { config: cfg, dims } = model;

  const makeMiniCtx = (overrides: Partial<SceneBuildContext>): SceneBuildContext => {
    const noop = () => {};
    return {
      model,
      topGroup: new THREE.Group(),
      apronGroup: new THREE.Group(),
      leftLegPivot: new THREE.Group(),
      rightLegPivot: new THREE.Group(),
      centralStretcherMesh: new THREE.Group(),
      lowerShelfGroup: new THREE.Group(),
      bottomShelfGroup: new THREE.Group(),
      wallMountGroup: new THREE.Group(),
      tableSawGroup: new THREE.Group(),
      routerGroup: new THREE.Group(),
      miterSawGroup: new THREE.Group(),
      humanGroup: new THREE.Group(),
      woodTexH: ctx.darkWoodMat.map as THREE.CanvasTexture,
      woodTexV: ctx.woodMat.map as THREE.CanvasTexture,
      topTex: ctx.topMat.map as THREE.CanvasTexture,
      hingeSteelMat: ctx.chromeMat,
      metalDarkMat: ctx.steelMat,
      makeWoodMat: (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, metalness: 0.04 }),
      makeTopMat: () => ctx.topMat,
      tagPart: noop,
      tagHardware: noop,
      registerExplode: noop,
      latchLevers: [],
      shelfLatchBars: [],
      flipCasterPivots: [],
      legMovingHingeLeaves: [],
      topPocketScrews: [],
      selectableMeshes: [],
      ...overrides
    };
  };

  if (stepId === 'fase-miter-intro' || stepId === 'fm-1' || stepId === 'fm-2' || stepId === 'fm-3' || stepId === 'fm-4') {
    const layout = computeTopLayoutData(model);
    const miterSawGroup = new THREE.Group();
    buildMiterSawAndStandSection(makeMiniCtx({ miterSawGroup }), layout);

    if (stepId !== 'fm-4' && stepId !== 'fase-miter-intro' && miterSawGroup.children.length > 0) {
      miterSawGroup.remove(miterSawGroup.children[0]);
    }

    const g = new THREE.Group();
    miterSawGroup.position.set(-layout.mCutCenterX, 0.25, -layout.mCutCenterZ);
    g.add(miterSawGroup);

    if (stepId === 'fm-1' || stepId === 'fm-2' || stepId === 'fm-3') {
      const boxWire = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.36, 0.44),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      boxWire.position.set(0, -0.02, 0);
      if (stepId === 'fm-3') boxWire.userData.animType = 'pulse';
      g.add(boxWire);
    }
    return g;
  }

  if (stepId === 'fase-7-intro' || stepId === 'f7-pegboard' || stepId === 'f7-1' || stepId === 'f7-top-blocks' || stepId === 'f7-2') {
    const g = new THREE.Group();
    const backH = dims.backPanelHeightMm / 1000;
    const wallMidY = (dims.wallLedgerHeightMm / 1000 - dims.wallLedgerH / 1000) + backH / 2;

    const wall = new THREE.Mesh(new THREE.BoxGeometry(L + 0.5, backH + 0.4, 0.08), wallMat);
    wall.position.set(0, 0, -0.05);
    g.add(wall);

    const wallMountGroup = new THREE.Group();
    wallMountGroup.position.set(0, -wallMidY, 0);

    const wallLatchOffsetM = computeWallLatchOffsetMm(cfg, dims) / 1000;

    const showTopStrip = stepId !== 'f7-1';
    const showLatches = stepId === 'f7-2' || stepId === 'f7-pegboard' || stepId === 'fase-7-intro';
    const showMultiboard = stepId === 'f7-pegboard' || stepId === 'fase-7-intro';

    buildWallMountSection(
      makeMiniCtx({
        wallMountGroup,
        tagPart: (obj, id) => {
          if (!showTopStrip && (id === 'wall_ledger_back_top' || id === 'wall_latch_block')) {
            obj.visible = false;
          }
          if (!showMultiboard && (id === 'hw_multiboard' || id === 'wall_french_cleat' || id === 'wall_center_panel' || id === 'wall_ledger_back')) {
            obj.visible = false;
          }
        },
        tagHardware: (obj, id) => {
          if (id === 'hw_latches' && !showLatches) {
            obj.visible = false;
          }
          if (id === 'hw_wall_anchors' && !showTopStrip && obj.position.y > dims.wallLedgerHeightMm / 1000 + 0.15) {
            obj.visible = false;
          }
        }
      }),
      {
      D,
      ovM: cfg.overhangMm / 1000,
      railT: dims.railT / 1000,
      railH: dims.railH / 1000,
      wallY: dims.wallLedgerHeightMm / 1000,
      wallLedgerL: dims.wallLedgerLength / 1000,
      wallLedgerT: dims.wallLedgerT / 1000,
      wallLedgerH: dims.wallLedgerH / 1000,
      wallLatchOffsetM
    });

    if (!showMultiboard) {
      for (const ch of wallMountGroup.children) {
        if (ch instanceof THREE.InstancedMesh) ch.visible = false;
      }
    }

    if (stepId === 'f7-pegboard') {
      const pegBox = new THREE.Mesh(
        new THREE.BoxGeometry(dims.backPanelLengthMm / 1000 + 0.02, backH + 0.02, dims.backPanelThicknessMm / 1000 + 0.02),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      pegBox.position.set(0, wallMidY, dims.backPanelThicknessMm / 2000);
      pegBox.userData.animType = 'pulse';
      wallMountGroup.add(pegBox);
      wallMountGroup.add(
        createHeightRuler(
          dims.wallLedgerHeightMm / 1000,
          dims.wallLedgerHeightMm / 1000 + backH,
          -L / 2 - 0.14,
          0.08,
          `Painel ${Math.round(dims.backPanelHeightMm)} mm`
        )
      );
    } else if (stepId === 'f7-1') {
      const ledgerBox = new THREE.Mesh(
        new THREE.BoxGeometry(dims.wallLedgerLength / 1000 + 0.02, dims.wallLedgerH / 1000 + 0.06, dims.wallLedgerT / 1000 + 0.05),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      ledgerBox.position.set(0, dims.wallLedgerHeightMm / 1000 - dims.wallLedgerH / 2000, dims.backPanelThicknessMm / 1000 + dims.wallLedgerT / 2000);
      ledgerBox.userData.animType = 'pulse';
      wallMountGroup.add(ledgerBox);
      wallMountGroup.add(
        createHeightRuler(0, dims.wallLedgerHeightMm / 1000, -L / 2 - 0.14, 0.08, `${Math.round(dims.wallLedgerHeightMm)} mm`)
      );
    } else if (stepId === 'f7-top-blocks' || stepId === 'f7-2') {
      for (const sx of [-1, 1]) {
        const latchBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, stepId === 'f7-top-blocks' ? 0.08 : 0.16, 0.09),
          new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
        );
        latchBox.position.set(
          sx * wallLatchOffsetM,
          dims.wallTopHeightMm / 1000 + (stepId === 'f7-top-blocks' ? 0.02 : 0.05),
          dims.backPanelThicknessMm / 1000 + 0.03
        );
        latchBox.userData.animType = 'pulse';
        wallMountGroup.add(latchBox);
      }
      wallMountGroup.add(
        createHeightRuler(
          0,
          dims.wallTopHeightMm / 1000,
          -L / 2 - 0.14,
          0.08,
          stepId === 'f7-top-blocks' ? `${Math.round(dims.wallTopHeightMm)} mm` : `Trincos ${Math.round(dims.wallTopHeightMm)} mm`,
          'left'
        )
      );
      const stripLayoutMm = getWallStripLayoutMm(cfg);
      const bottomTopY = dims.wallLedgerHeightMm / 1000 - dims.wallLedgerH / 1000 + stripLayoutMm.bottomStripH / 1000;
      const topBottomY = dims.wallLedgerHeightMm / 1000 + D + stripLayoutMm.wallTopOffsetMm / 1000 - stripLayoutMm.topStripH / 1000;
      wallMountGroup.add(
        createHeightRuler(
          bottomTopY,
          topBottomY,
          L / 2 + 0.14,
          0.08,
          `Entre ${Math.round((topBottomY - bottomTopY) * 1000)} mm`,
          'right'
        )
      );
    }

    g.add(wallMountGroup);
    const fitScale = Math.min(1, 1.55 / Math.max(1.2, backH));
    g.scale.setScalar(fitScale);
    g.userData.noAutoRotate = true;
    return g;
  }

  if (stepId === 'fase-8-intro' || stepId === 'f8-1' || stepId === 'f8-2' || stepId === 'f8-3' || stepId === 'f8-4') {
    const g = new THREE.Group();
    const backH = dims.backPanelHeightMm / 1000;
    const wallY = dims.wallLedgerHeightMm / 1000;
    const wallZ = -D / 2 - 0.14;
    const floorY = -ctx.H / 2;
    const wallLatchOffsetM = computeWallLatchOffsetMm(cfg, dims) / 1000;

    const wall = new THREE.Mesh(new THREE.BoxGeometry(L + 0.6, backH + 0.6, 0.08), wallMat);
    wall.position.set(0, floorY + wallY + backH / 2 - 0.15, wallZ - 0.05);
    g.add(wall);

    const wallMountGroup = new THREE.Group();
    wallMountGroup.position.set(0, floorY, wallZ);
    buildWallMountSection(makeMiniCtx({ wallMountGroup }), {
      D,
      ovM: cfg.overhangMm / 1000,
      railT: dims.railT / 1000,
      railH: dims.railH / 1000,
      wallY,
      wallLedgerL: dims.wallLedgerLength / 1000,
      wallLedgerT: dims.wallLedgerT / 1000,
      wallLedgerH: dims.wallLedgerH / 1000,
      wallLatchOffsetM
    });
    g.add(wallMountGroup);

    const benchPivot = new THREE.Group();
    benchPivot.position.set(0, floorY + wallY + 0.02, wallZ + 0.08);
    const bench = buildBenchOverview(ctx, false);
    bench.position.set(0, -ctx.H / 2, D / 2);
    benchPivot.add(bench);

    if (stepId === 'f8-1' || stepId === 'f8-3' || stepId === 'fase-8-intro') {
      benchPivot.userData.animType = 'wallFoldCycle';
      benchPivot.userData.foldDir = stepId === 'f8-1' ? 1 : -1;
    } else if (stepId === 'f8-4') {
      benchPivot.rotation.x = -Math.PI / 2;
    }
    g.add(benchPivot);

    if (stepId === 'f8-1' || stepId === 'f8-4') {
      for (const sx of [-1, 1]) {
        const latchHl = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.16, 0.1),
          new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
        );
        latchHl.position.set(sx * wallLatchOffsetM, floorY + dims.wallTopHeightMm / 1000 + 0.05, wallZ + 0.05);
        latchHl.userData.animType = 'pulse';
        g.add(latchHl);
      }
    } else if (stepId === 'f8-2') {
      for (const sx of [-1, 1]) {
        const legHl = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, ctx.H * 0.85, D * 0.85),
          new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
        );
        legHl.position.set(sx * (L / 2 - 0.14), 0, wallZ + D / 2 + 0.08);
        legHl.userData.animType = 'pulse';
        g.add(legHl);
      }
    }

    const totalWallH = wallY + backH + 0.25;
    const fitScale = Math.min(0.68, 1.55 / Math.max(1.8, totalWallH));
    g.scale.setScalar(fitScale);
    g.position.y = -0.35;
    g.userData.noAutoRotate = true;
    return g;
  }

  return buildBenchOverview(ctx, false);
}

/** Braçadeira / Grampo de Ângulo 90° em Liga de Alumínio com alça verde */
export function createCornerClamp90(): THREE.Group {
  const clamp = new THREE.Group();
  const aluMat = new THREE.MeshStandardMaterial({ color: '#788492', roughness: 0.35, metalness: 0.72 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.4 });
  const screwMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.85 });
  const handleMat = new THREE.MeshStandardMaterial({ color: '#2f6f4e', roughness: 0.6, metalness: 0.05 });

  const jawGroup = new THREE.Group();
  // +3π/4 faz +X e +Z locais apontarem simetricamente para -Z (±45°), abraçando as duas tábuas do canto
  jawGroup.rotation.y = (3 * Math.PI) / 4;
  // Braços internos/externos em 90° alinhados exatamente com as duas bordas da madeira
  const jawA = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.048, 0.016), aluMat);
  jawA.position.set(0.055, 0, -0.012);
  const jawB = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.048, 0.11), aluMat);
  jawB.position.set(-0.012, 0, 0.055);
  // Base plana por baixo apoiando o canto da madeira
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.01, 0.095), aluMat);
  basePlate.position.set(0.038, -0.026, 0.038);
  const cornerBlock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.042), aluMat);
  cornerBlock.position.set(-0.015, 0, -0.015);
  jawGroup.add(jawA, jawB, basePlate, cornerBlock);
  clamp.add(jawGroup);

  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.085, 10), screwMat);
  screw.rotation.x = Math.PI / 2;
  screw.position.set(0, -0.004, 0.045);
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.034, 0.02), darkMat);
  bracket.position.set(0, -0.004, 0.085);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.09, 12), handleMat);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, -0.004, 0.138);
  clamp.add(screw, bracket, handle);

  return clamp;
}

/** Frasco de Cola PVA amarela/branca para madeira */
export function createGlueBottle(): THREE.Group {
  const bottle = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, 0.11, 14),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 })
  );
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.031, 0.052, 14),
    new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 })
  );
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.012, 0.036, 12),
    new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.4 })
  );
  cap.position.y = 0.072;
  bottle.add(body, band, cap);
  return bottle;
}

/** Adiciona braçadeiras 90°, cola PVA ou destaque dos trilhos T-Track na Fase 4 */
export function addPhase4StepDetails(
  g: THREE.Group,
  stepId: string,
  frameL: number,
  frameD: number,
  apronT: number,
  apronH: number,
  topT: number,
  includeTTrack: boolean,
  includeApronTTrack: boolean,
  hasSideTTrack: boolean
): void {
  if (stepId === 'fase-4-intro' || stepId === 'f4-2') {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const clamp = createCornerClamp90();
        clamp.position.set(sx * (frameL / 2 + 0.002), -apronH / 2 + 0.022, sz * (frameD / 2 + 0.002));
        clamp.rotation.y = Math.atan2(sx, sz);
        clamp.userData.animType = 'pulse';
        g.add(clamp);
      }
    }
  }
  const glueMat = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#eab308', emissiveIntensity: 0.48, roughness: 0.35 });
  if (stepId === 'f4-2') {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bead = new THREE.Mesh(new THREE.BoxGeometry(0.012, apronH * 0.88, 0.012), glueMat);
        bead.position.set(sx * (frameL / 2 - apronT), 0, sz * (frameD / 2 - apronT * 0.5));
        bead.userData.animType = 'pulse';
        g.add(bead);
      }
    }
    for (const sz of [-1, 1]) {
      const ribBead = new THREE.Mesh(new THREE.BoxGeometry(apronT * 0.9, apronH * 0.85, 0.01), glueMat);
      ribBead.position.set(0, 0, sz * (frameD / 2 - apronT));
      ribBead.userData.animType = 'pulse';
      g.add(ribBead);
    }
    const bottle = createGlueBottle();
    bottle.position.set(frameL / 2 - 0.14, apronH / 2 + 0.12, frameD / 2 - 0.12);
    bottle.rotation.set(0.35, 0, -0.45);
    bottle.userData.animType = 'float';
    bottle.userData.baseY = apronH / 2 + 0.12;
    g.add(bottle);
  } else if (stepId === 'f4-3') {
    const glueY = apronH / 2 + 0.003;
    for (const sz of [-1, 1]) {
      const longGlue = new THREE.Mesh(new THREE.BoxGeometry(frameL - 0.03, 0.006, 0.01), glueMat);
      longGlue.position.set(0, glueY, sz * (frameD / 2 - apronT / 2));
      longGlue.userData.animType = 'pulse';
      g.add(longGlue);
    }
    for (const sx of [-1, 0, 1]) {
      const sideGlue = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.006, frameD - apronT * 2), glueMat);
      sideGlue.position.set(sx * (frameL / 2 - apronT / 2), glueY, 0);
      sideGlue.userData.animType = 'pulse';
      g.add(sideGlue);
    }
    const bottle = createGlueBottle();
    bottle.position.set(-frameL / 2 + 0.25, apronH / 2 + 0.16, frameD / 2 - apronT / 2);
    bottle.rotation.set(0.4, 0.2, -0.5);
    bottle.userData.animType = 'float';
    bottle.userData.baseY = apronH / 2 + 0.16;
    g.add(bottle);
  } else if (stepId === 'f4-4') {
    const trackHlMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 0.55, roughness: 0.35 });
    if (includeApronTTrack) {
      const frontRail = new THREE.Mesh(new THREE.BoxGeometry(frameL - apronT * 2, 0.018, 0.012), trackHlMat);
      frontRail.position.set(0, 0, frameD / 2 + 0.004);
      frontRail.userData.animType = 'pulse';
      g.add(frontRail);
      if (hasSideTTrack) {
        const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, frameD - apronT * 2), trackHlMat);
        sideRail.position.set(-frameL / 2 - 0.004, 0, 0);
        sideRail.userData.animType = 'pulse';
        g.add(sideRail);
      }
    }
    if (includeTTrack) {
      const topRailHl = new THREE.Mesh(new THREE.BoxGeometry(frameL * 0.85, 0.008, 0.022), trackHlMat);
      topRailHl.position.set(0, apronH / 2 + topT + 0.006, 0);
      topRailHl.userData.animType = 'pulse';
      g.add(topRailHl);
    }
  }
}

/** Régua vertical de cota com altura marcada para guia de instalação na parede */
function createHeightRuler(
  yStart: number,
  yEnd: number,
  x: number,
  z: number,
  label: string,
  labelSide: 'left' | 'right' = 'left'
): THREE.Group {
  const ruler = new THREE.Group();
  const len = Math.max(0.05, yEnd - yStart);
  const lineMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.012, len, 0.012), lineMat);
  bar.position.set(x, yStart + len / 2, z);
  ruler.add(bar);

  const tickDir = labelSide === 'left' ? 1 : -1;
  for (const ty of [yStart, yEnd]) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.012), lineMat);
    tick.position.set(x + tickDir * 0.035, ty, z);
    ruler.add(tick);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const c2d = canvas.getContext('2d');
  if (c2d) {
    c2d.fillStyle = '#0f172a';
    c2d.fillRect(4, 4, 248, 56);
    c2d.strokeStyle = '#38bdf8';
    c2d.lineWidth = 4;
    c2d.strokeRect(4, 4, 248, 56);
    c2d.fillStyle = '#f8fafc';
    c2d.font = 'bold 28px sans-serif';
    c2d.textAlign = 'center';
    c2d.textBaseline = 'middle';
    c2d.fillText(label, 128, 34);
  }
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sprite.position.set(x + (labelSide === 'left' ? -0.15 : 0.17), yStart + len / 2, z + 0.04);
  sprite.scale.set(0.38, 0.095, 1);
  ruler.add(sprite);
  return ruler;
}
