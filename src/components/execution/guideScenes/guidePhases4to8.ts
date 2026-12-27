import * as THREE from 'three';
import { buildApronSection } from '../../../three/builders/apronBuilder';
import { buildLegsSection } from '../../../three/builders/legsBuilder';
import { buildMiterSawAndStandSection } from '../../../three/builders/miterStandBuilder';
import { buildShelvesSection } from '../../../three/builders/shelfBuilder';
import { computeTopLayoutData } from '../../../three/builders/topLayoutComputed';
import { buildWallMountSection } from '../../../three/builders/wallMountBuilder';
import type { SceneBuildContext } from '../../../three/builders/sceneBuildTypes';
import { buildBoschMiterSaw254 } from '../../../three/miterSawGcm254';
import { buildBoschGts254 } from '../../../three/tableSawGts254';
import { buildFnicelC8RouterTable, buildRouterTableRt0700 } from '../../../three/routerTableRt0700';
import { addPhase4StepDetails, buildGuideMiterAndWall, createGlueBottle } from './guideMiterAndWall';
import { buildBenchOverview, buildMachinedTopGroup, GuideSceneContext } from './guideSceneTypes';

export function buildGuidePhase4to8(ctx: GuideSceneContext, stepId: string): THREE.Group | null {
  const { model, L, D, H, topT, frameL, frameD, apronT, apronH, legW, legD, legH, shelfT, woodMat, darkWoodMat, steelMat, wheelMat, accentMat, wallMat } = ctx;
  const { config: cfg, dims } = model;

  // FASE 4: Quadro Estrutural & Tampo (usa buildApronSection real)
  if (stepId === 'fase-4-intro' || stepId === 'f4-1' || stepId === 'f4-2' || stepId === 'f4-3' || stepId === 'f4-4' || stepId === 'f4-5') {
    const g = new THREE.Group();
    const layout = computeTopLayoutData(model);
    const apronGroup = new THREE.Group();
    const noop = () => {};
    const miniCtx: SceneBuildContext = {
      model,
      topGroup: new THREE.Group(),
      apronGroup,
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
      selectableMeshes: []
    };

    buildApronSection(miniCtx, layout);
    apronGroup.position.y = apronH / 2;
    apronGroup.position.z = 0;
    g.add(apronGroup);

    if (stepId === 'fase-4-intro' || stepId === 'f4-1' || stepId === 'f4-2') {
      const boxWire = new THREE.Mesh(
        new THREE.BoxGeometry(frameL + 0.02, apronH + 0.02, frameD + 0.02),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      boxWire.position.set(0, 0, 0);
      g.add(boxWire);
    }

    if (stepId === 'f4-1' || stepId === 'f4-3') {
      // Destaca todos os rasgos Pocket Hole do topo (via topPocketScrews reais)
      for (const sc of miniCtx.topPocketScrews) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.04, 0.016), accentMat);
        hl.position.set(sc.basePos.x, sc.basePos.y + apronH / 2, sc.basePos.z);
        hl.userData.animType = 'pulse';
        g.add(hl);
      }
    }

    if (stepId === 'f4-1' || stepId === 'f4-2') {
      // Destaca os rasgos Pocket Hole dos 4 cantos (união da caixa)
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          for (const dy of [-apronH * 0.25, apronH * 0.25]) {
            const cHl = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.042), accentMat);
            cHl.position.set(sx * (frameL / 2 - apronT - 0.008), dy, sz * (frameD / 2 - apronT - 0.035));
            cHl.userData.animType = 'pulse';
            g.add(cHl);
          }
        }
      }
    }

    addPhase4StepDetails(
      g,
      stepId,
      frameL,
      frameD,
      apronT,
      apronH,
      topT,
      Boolean(cfg.includeTTrack),
      Boolean(cfg.includeFrontApronTTrack),
      !layout.hasMiterCutout || layout.miterCenterX >= 0
    );

    if (stepId === 'f4-3' || stepId === 'f4-4' || stepId === 'f4-5' || stepId === 'fase-4-intro') {
      const showTTracks = (stepId === 'f4-4' || stepId === 'f4-5') && cfg.includeTTrack;
      const top = buildMachinedTopGroup(ctx, layout, {
        withSawCutout: true,
        withRouterCutout: true,
        withMiterCutout: true,
        withDogHoles: cfg.includeDogHoles,
        withTTracks: showTTracks
      });
      const targetTopY = apronH / 2 + topT / 2;
      if (stepId === 'fase-4-intro') {
        top.position.set(0, targetTopY + 0.16, 0);
      } else if (stepId === 'f4-3') {
        top.position.set(0, targetTopY + 0.22, 0);
        top.userData.animType = 'pressTop';
        top.userData.baseY = targetTopY;
      } else {
        top.position.set(0, targetTopY, 0);
      }
      g.add(top);

      if (stepId === 'f4-5') {
        if (layout.hasSawCutout) {
          const saw = buildBoschGts254(0);
          saw.rotation.y = -Math.PI / 2;
          saw.position.set(layout.sawCenterX, apronH / 2 + topT, layout.sawCenterZ);
          g.add(saw);
        }
        if (layout.hasRouterCutout) {
          const router =
            cfg.routerKitId === 'fnicel_c8_240x200' ? buildFnicelC8RouterTable() : buildRouterTableRt0700();
          router.position.set(layout.routerCenterX, apronH / 2 + topT, layout.routerCenterZ);
          g.add(router);
        }
        if (layout.hasMiterCutout) {
          const miter = buildBoschMiterSaw254(0, 0);
          miter.rotation.y = layout.miterRotRad;
          miter.position.set(layout.miterCenterX, apronH / 2 + topT - 0.1, layout.miterCenterZ);
          g.add(miter);
        }
      }
    }
    return g;
  }

  // FASE 5: Pernas, Dobradiças & Rodízios (usa buildLegsSection + buildApronSection reais)
  if (stepId === 'fase-5-intro' || stepId === 'f5-1' || stepId === 'f5-2' || stepId === 'f5-3' || stepId === 'f5-4' || stepId === 'f5-5' || stepId === 'f5-6') {
    const g = new THREE.Group();
    const layout = computeTopLayoutData(model);
    const apronGroup = new THREE.Group();
    const leftLegPivot = new THREE.Group();
    const rightLegPivot = new THREE.Group();
    const flipCasterPivots: Array<{ pivot: THREE.Group; inwardDir: number }> = [];
    const noop = () => {};

    const miniCtx: SceneBuildContext = {
      model,
      topGroup: new THREE.Group(),
      apronGroup,
      leftLegPivot,
      rightLegPivot,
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
      flipCasterPivots,
      legMovingHingeLeaves: [],
      topPocketScrews: [],
      selectableMeshes: []
    };

    const frameOffsetZ = layout.isBackOnlyOverhang ? layout.ovM / 2 : 0;
    buildLegsSection(miniCtx, {
      frameL,
      frameOffsetZ,
      apronT,
      legW,
      legD,
      legFrameD: dims.legFrameDepth / 1000,
      legCrossL: dims.legCrossRailLength / 1000,
      woodLegL: dims.woodLegLength / 1000,
      railT: dims.railT / 1000,
      railH: dims.railH / 1000,
      strT: dims.strT / 1000,
      casterDia: dims.casterWheelDiaMm / 1000,
      casterH: dims.casterHeightMm / 1000,
      casterPlate: dims.casterPlateMm / 1000
    });

    if (stepId === 'f5-1' || stepId === 'f5-2' || stepId === 'f5-3') {
      // Foca apenas nos conjuntos de pernas (sem tampo/quadro)
      leftLegPivot.position.y = H / 2 - topT;
      leftLegPivot.position.z = 0;
      rightLegPivot.position.y = H / 2 - topT;
      rightLegPivot.position.z = 0;
      g.add(leftLegPivot, rightLegPivot);

      if (stepId === 'f5-1') {
        const glueMat = new THREE.MeshStandardMaterial({
          color: '#fef08a',
          emissive: '#eab308',
          emissiveIntensity: 0.45,
          roughness: 0.35
        });
        const legBaseY = H / 2 - topT - dims.woodLegLength / 1000 + 0.06;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const legJointGlue = new THREE.Mesh(new THREE.BoxGeometry(legW * 1.1, 0.055, 0.012), glueMat);
            legJointGlue.position.set(sx * (frameL / 2 - apronT - legW / 2), legBaseY, sz * (dims.legFrameDepth / 2000 - legD / 2));
            legJointGlue.userData.animType = 'pulse';
            g.add(legJointGlue);
          }
        }
        const bottle = createGlueBottle();
        bottle.position.set(0, legBaseY + 0.14, 0.15);
        bottle.rotation.set(0.35, 0, -0.4);
        bottle.userData.animType = 'float';
        bottle.userData.baseY = legBaseY + 0.14;
        g.add(bottle);
      } else if (stepId === 'f5-2') {
        const casterY = H / 2 - topT - dims.woodLegLength / 1000 - 0.02;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const cRing = new THREE.Mesh(
              new THREE.BoxGeometry(0.08, 0.07, 0.08),
              new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
            );
            cRing.position.set(sx * (frameL / 2 - apronT - legW / 2), casterY, sz * (dims.legFrameDepth / 2000 - legD / 2));
            cRing.userData.animType = 'pulse';
            g.add(cRing);
          }
        }
      } else if (stepId === 'f5-3' && cfg.flipCasters) {
        leftLegPivot.userData.flipCasters = flipCasterPivots.filter((f) => f.inwardDir === 1);
        rightLegPivot.userData.flipCasters = flipCasterPivots.filter((f) => f.inwardDir === -1);
        leftLegPivot.userData.animType = 'animateFlipCasters';
        rightLegPivot.userData.animType = 'animateFlipCasters';
      }
      return g;
    }

    // fase-5-intro, f5-4, f5-5, f5-6: Bancada completa com tampo usinado + quadro real + pernas reais
    const topY = H / 2 - topT / 2;
    const top = buildMachinedTopGroup(ctx, layout, {
      withSawCutout: true,
      withRouterCutout: true,
      withMiterCutout: true,
      withDogHoles: cfg.includeDogHoles,
      withTTracks: cfg.includeTTrack
    });
    top.position.set(0, topY, 0);
    g.add(top);

    buildApronSection(miniCtx, layout);
    apronGroup.position.set(0, topY - topT / 2, 0);
    g.add(apronGroup);

    leftLegPivot.position.y = topY - topT / 2;
    leftLegPivot.position.z = 0;
    rightLegPivot.position.y = topY - topT / 2;
    rightLegPivot.position.z = 0;
    g.add(leftLegPivot, rightLegPivot);

    if (stepId === 'f5-4' || stepId === 'f5-5') {
      const hingeX = frameL / 2 - apronT - legW;
      for (const xSign of [-1, 1]) {
        const ring = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.08, frameD * 0.9),
          new THREE.MeshBasicMaterial({ color: stepId === 'f5-4' ? '#f59e0b' : '#38bdf8', wireframe: true })
        );
        ring.position.set(xSign * hingeX, topY - topT / 2 - 0.02, 0);
        ring.userData.animType = 'pulse';
        g.add(ring);
      }
    } else if (stepId === 'f5-6') {
      leftLegPivot.userData.animType = 'foldLeg';
      leftLegPivot.userData.xSign = -1;
      rightLegPivot.userData.animType = 'foldLeg';
      rightLegPivot.userData.xSign = 1;
    }
    return g;
  }

  // FASE 6: Prateleiras & Travas Rápidas Sem Folga (usa buildShelvesSection real com animações por passo)
  if (stepId === 'fase-6-intro' || stepId === 'f6-1' || stepId === 'f6-2' || stepId === 'f6-skip') {
    const g = buildBenchOverview(ctx, false);
    if (!cfg.includeLowerShelf || stepId === 'f6-skip') return g;

    const layout = computeTopLayoutData(model);
    const lowerShelfGroup = new THREE.Group();
    const bottomShelfGroup = new THREE.Group();
    const noop = () => {};
    const miniCtx: SceneBuildContext = {
      model,
      topGroup: new THREE.Group(),
      apronGroup: new THREE.Group(),
      leftLegPivot: new THREE.Group(),
      rightLegPivot: new THREE.Group(),
      centralStretcherMesh: new THREE.Group(),
      lowerShelfGroup,
      bottomShelfGroup,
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
      selectableMeshes: []
    };

    const frameOffsetZ = layout.isBackOnlyOverhang ? layout.ovM / 2 : 0;
    buildShelvesSection(miniCtx, {
      frameL,
      frameD,
      frameOffsetZ,
      apronT,
      legW,
      legFrameD: dims.legFrameDepth / 1000,
      legCrossL: dims.legCrossRailLength / 1000,
      railH: dims.railH / 1000,
      strT: dims.strT / 1000,
      strH: dims.strH / 1000,
      hasSawCutout: layout.hasSawCutout,
      sawCenterX: layout.sawCenterX,
      sawCenterZ: layout.sawCenterZ,
      hasMiterCutout: layout.hasMiterCutout,
      miterRotDeg: layout.miterRotDeg,
      miterRotRad: layout.miterRotRad,
      miterIsRot90: layout.miterIsRot90,
      miterOpenBack: layout.miterOpenBack,
      miterOpenFront: layout.miterOpenFront,
      miterOpenLeft: layout.miterOpenLeft,
      miterOpenRight: layout.miterOpenRight,
      miterCenterX: layout.miterCenterX,
      miterCenterZ: layout.miterCenterZ
    });

    const shelfY = -H / 2 + cfg.stretcherHeightFromFloorMm / 1000 + shelfT;
    if (stepId === 'fase-6-intro') {
      lowerShelfGroup.position.set(0, shelfY, 0);
      lowerShelfGroup.userData.animType = 'slideShelf';
      lowerShelfGroup.userData.baseZ = 0;
      g.add(lowerShelfGroup);
      if (cfg.includeBottomShelf) {
        bottomShelfGroup.position.set(0, shelfY - 0.14, 0);
        bottomShelfGroup.userData.animType = 'slideShelf';
        bottomShelfGroup.userData.baseZ = 0;
        g.add(bottomShelfGroup);
      }
      return g;
    }

    // Em f6-1 e f6-2 foca diretamente nas prateleiras com animações nos puxadores/borboletas (f6-1) ou travas (f6-2)
    const focused = new THREE.Group();
    lowerShelfGroup.position.set(0, cfg.includeBottomShelf ? 0.1 : 0, 0);
    focused.add(lowerShelfGroup);
    if (cfg.includeBottomShelf) {
      bottomShelfGroup.position.set(0, -0.14, 0);
      focused.add(bottomShelfGroup);
    }

    if (stepId === 'f6-1') {
      const sL = dims.lowerShelfLength / 1000;
      for (const hx of [-sL * 0.25, sL * 0.25]) {
        const ring = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.04, 0.08),
          new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
        );
        ring.position.set(hx, cfg.includeBottomShelf ? 0.12 : 0.02, dims.lowerShelfDepth / 2000 - 0.04);
        ring.userData.animType = 'pulse';
        focused.add(ring);
      }
    } else if (stepId === 'f6-2') {
      const minLatchX = Math.ceil((dims.legW / 2 + 40) / 5) * 5;
      const hingeAbsX = dims.frameL / 2 - dims.apronT - dims.legW;
      const maxLatchX = Math.max(minLatchX, Math.floor((hingeAbsX - 60) / 5) * 5);
      const latchOff = Math.max(minLatchX, Math.min(maxLatchX, cfg.lowerShelfLatchOffsetMm ?? Math.round(cfg.tableLengthMm * 0.28))) / 1000;
      for (const zSign of [-1, 1]) {
        for (const lx of [-latchOff, latchOff]) {
          const claspRing = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 0.08, 0.08),
            new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
          );
          claspRing.position.set(lx, cfg.includeBottomShelf ? 0.1 : 0, zSign * (frameD / 2));
          claspRing.userData.animType = 'pulse';
          focused.add(claspRing);
        }
      }
    }
    return focused;
  }

  return buildGuideMiterAndWall(ctx, stepId);
}
