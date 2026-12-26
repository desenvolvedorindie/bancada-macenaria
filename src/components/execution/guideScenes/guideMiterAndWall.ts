import * as THREE from 'three';
import { buildMiterSawAndStandSection } from '../../../three/builders/miterStandBuilder';
import { buildWallMountSection } from '../../../three/builders/wallMountBuilder';
import { computeWallLatchOffsetMm } from '../../../utils/engine/dimensions';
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

    buildWallMountSection(makeMiniCtx({ wallMountGroup }), {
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

    if (stepId === 'f7-pegboard') {
      const pegBox = new THREE.Mesh(
        new THREE.BoxGeometry(dims.backPanelLengthMm / 1000 + 0.02, backH + 0.02, dims.backPanelThicknessMm / 1000 + 0.02),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      pegBox.position.set(0, wallMidY, dims.backPanelThicknessMm / 2000);
      pegBox.userData.animType = 'pulse';
      wallMountGroup.add(pegBox);
    } else if (stepId === 'f7-1') {
      const ledgerBox = new THREE.Mesh(
        new THREE.BoxGeometry(dims.wallLedgerLength / 1000 + 0.02, dims.wallLedgerH / 1000 + 0.06, dims.wallLedgerT / 1000 + 0.05),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      ledgerBox.position.set(0, dims.wallLedgerHeightMm / 1000 - dims.wallLedgerH / 2000, dims.backPanelThicknessMm / 1000 + dims.wallLedgerT / 2000);
      ledgerBox.userData.animType = 'pulse';
      wallMountGroup.add(ledgerBox);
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
    }

    g.add(wallMountGroup);
    const fitScale = Math.min(1, 1.55 / Math.max(1.2, backH));
    g.scale.setScalar(fitScale);
    return g;
  }

  if (stepId === 'fase-8-intro' || stepId === 'f8-1' || stepId === 'f8-2') {
    const g = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(L + 0.5, 1.8, 0.08), wallMat);
    wall.position.set(0, 0.1, -D / 2 - 0.08);
    g.add(wall);
    const bench = buildBenchOverview(ctx, false);
    bench.userData.animType = 'tiltCycle';
    g.add(bench);
    return g;
  }

  return buildBenchOverview(ctx, false);
}
