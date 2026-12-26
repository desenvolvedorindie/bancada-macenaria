import * as THREE from 'three';
import { buildApronSection } from '../../../three/builders/apronBuilder';
import { buildShelvesSection } from '../../../three/builders/shelfBuilder';
import type { SceneBuildContext } from '../../../three/builders/sceneBuildTypes';
import { computeTopLayoutData } from '../../../three/builders/topLayoutComputed';
import { buildDetailedHardwareKit } from './guideHardwareKit';
import { buildGuidePhase2to3 } from './guidePhases2to3';
import { buildBenchOverview, buildMachinedTopGroup, GuideSceneContext } from './guideSceneTypes';

export function buildGuidePhase0to3(ctx: GuideSceneContext, stepId: string): THREE.Group | null {
  const { model, L, D, topT, frameL, apronT, apronH, legW, legD, legH, shelfT, woodMat, darkWoodMat, topMat, accentMat } = ctx;
  const { config: cfg, dims } = model;

  // FASE 0: Conferência & Compras
  if (stepId === 'fase-0-intro') return buildBenchOverview(ctx, false);
  if (stepId === 'f0-1') return buildBenchOverview(ctx, true);

  if (stepId === 'f0-2' || stepId === 'f1-1') {
    const g = new THREE.Group();
    const sheets: Array<{ size: [number, number, number]; y: number; mat: THREE.Material }> = [
      { size: [L, cfg.topThicknessMm / 1000, D], y: 0.44, mat: topMat }
    ];
    if (cfg.doubleTop) {
      sheets.push({ size: [L, (cfg.secondTopThicknessMm ?? cfg.topThicknessMm) / 1000, D], y: 0.3, mat: darkWoodMat });
    }
    sheets.push(
      { size: [frameL, apronT, apronH], y: 0.12, mat: topMat },
      { size: [dims.backPanelLengthMm / 1000, dims.backPanelThicknessMm / 1000, dims.backPanelHeightMm / 1000], y: -0.08, mat: topMat }
    );
    if (cfg.includeLowerShelf) {
      sheets.push({ size: [dims.lowerShelfLength / 1000, shelfT, dims.lowerShelfDepth / 1000], y: -0.28, mat: darkWoodMat });
    }
    sheets.forEach((s, idx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...s.size), s.mat);
      m.position.set(0, s.y, 0);
      m.userData.animType = 'float';
      m.userData.floatIdx = idx;
      m.userData.baseY = s.y;
      g.add(m);
    });
    return g;
  }

  if (stepId === 'f0-lumber') {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(legW, legH, legD), woodMat);
      leg.position.set((i - 1.5) * 0.18, 0.12, -0.34);
      g.add(leg);
    }
    const crossL = dims.legCrossRailLength / 1000;
    for (const z of [0.02, 0.16]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(crossL, dims.railH / 1000, dims.railT / 1000), darkWoodMat);
      rail.position.set(0, -0.18, z);
      g.add(rail);
    }
    const strL = dims.stretcherLength / 1000;
    const strCount = cfg.stretcherCount ?? 1;
    for (let i = 0; i < strCount; i++) {
      const str = new THREE.Mesh(new THREE.BoxGeometry(strL, dims.strH / 1000, dims.strT / 1000), woodMat);
      str.position.set(0, -0.18, 0.32 + i * 0.14);
      g.add(str);
    }
    const wl = new THREE.Mesh(
      new THREE.BoxGeometry(dims.wallLedgerLength / 1000, dims.wallLedgerH / 1000, dims.wallLedgerT / 1000),
      darkWoodMat
    );
    wl.position.set(0, -0.18, 0.62);
    g.add(wl);
    return g;
  }

  if (stepId === 'f0-3') {
    return buildDetailedHardwareKit(ctx);
  }

  // FASE 1: Cortes & Usinagem de Chapas
  if (stepId === 'fase-1-intro') return buildBenchOverview(ctx, false);

  if (stepId === 'f1-double') {
    const g = new THREE.Group();
    const top1 = new THREE.Mesh(new THREE.BoxGeometry(L, cfg.topThicknessMm / 1000, D), topMat);
    top1.position.set(0, 0.22, 0);
    top1.userData.animType = 'pressTop';
    top1.userData.baseY = 0.08;
    const top2 = new THREE.Mesh(new THREE.BoxGeometry(L, (cfg.secondTopThicknessMm ?? cfg.topThicknessMm) / 1000, D), darkWoodMat);
    top2.position.set(0, 0, 0);
    g.add(top1, top2);
    return g;
  }

  if (stepId === 'f1-saw-top') {
    const layout = computeTopLayoutData(model);
    const g = buildMachinedTopGroup(ctx, layout, { withSawCutout: true });

    if (layout.hasSawCutout) {
      const cutW = layout.cutMaxX - layout.cutMinX;
      const cutD = layout.cutMaxZ - layout.cutMinZ;
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(cutW, topT + 0.008, cutD),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      rim.position.set(layout.cutCenterX, 0, (layout.cutMinZ + layout.cutMaxZ) / 2);
      g.add(rim);
    }
    return g;
  }

  if (stepId === 'f1-saw-apron') {
    const layout = computeTopLayoutData(model);
    const g = new THREE.Group();
    const innerL = dims.innerFrameL / 1000;
    const notchDepth = Math.max(0.008, 0.036 - topT);
    const nMinX = Math.max(-innerL / 2 + 0.01, layout.cutMinX);
    const nMaxX = Math.min(innerL / 2 - 0.01, layout.cutMaxX);

    const s = new THREE.Shape();
    s.moveTo(-innerL / 2, -apronH / 2);
    s.lineTo(innerL / 2, -apronH / 2);
    s.lineTo(innerL / 2, apronH / 2);
    if (layout.hasSawCutout && nMaxX > nMinX) {
      s.lineTo(nMaxX, apronH / 2);
      s.lineTo(nMaxX, apronH / 2 - notchDepth);
      s.lineTo(nMinX, apronH / 2 - notchDepth);
      s.lineTo(nMinX, apronH / 2);
    }
    s.lineTo(-innerL / 2, apronH / 2);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, { depth: apronT, bevelEnabled: false });
    geo.translate(0, 0, -apronT / 2);
    g.add(new THREE.Mesh(geo, topMat));

    if (layout.hasSawCutout && nMaxX > nMinX) {
      const highlight = new THREE.Mesh(
        new THREE.BoxGeometry(nMaxX - nMinX, notchDepth, apronT + 0.008),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      highlight.position.set((nMinX + nMaxX) / 2, apronH / 2 - notchDepth / 2, 0);
      g.add(highlight);
    }
    return g;
  }

  if (stepId === 'f1-router') {
    const layout = computeTopLayoutData(model);
    const g = buildMachinedTopGroup(ctx, layout, {
      withSawCutout: true,
      withRouterCutout: true
    });

    if (layout.hasRouterCutout) {
      const recess = new THREE.Mesh(
        new THREE.BoxGeometry(layout.routerPlateW, 0.008, layout.routerPlateD),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      recess.position.set(layout.routerCenterX, topT / 2 + 0.004, layout.routerCenterZ);
      g.add(recess);
    }
    return g;
  }

  if (stepId === 'f1-miter-top') {
    const layout = computeTopLayoutData(model);
    const g = buildMachinedTopGroup(ctx, layout, {
      withSawCutout: true,
      withRouterCutout: true,
      withMiterCutout: true
    });
    if (layout.hasMiterCutout) {
      const mW = layout.mCutMaxX - layout.mCutMinX;
      const mD = layout.mCutMaxZ - layout.mCutMinZ;
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(mW, topT + 0.008, mD),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      rim.position.set(layout.mCutCenterX, 0, layout.mCutCenterZ);
      g.add(rim);
    }
    return g;
  }

  if (stepId === 'f1-dogholes') {
    const layout = computeTopLayoutData(model);
    return buildMachinedTopGroup(ctx, layout, {
      withSawCutout: true,
      withRouterCutout: true,
      withMiterCutout: true,
      withDogHoles: true,
      highlightDogHoles: true
    });
  }

  if (stepId === 'f1-ttrack') {
    const layout = computeTopLayoutData(model);
    return buildMachinedTopGroup(ctx, layout, {
      withSawCutout: true,
      withRouterCutout: true,
      withMiterCutout: true,
      withDogHoles: cfg.includeDogHoles,
      withTTracks: true
    });
  }

  if (
    stepId === 'f1-apron-front-ttrack' ||
    stepId === 'f1-apron-side-ttrack' ||
    stepId === 'f1-apron-front-dogs' ||
    stepId === 'f1-apron-side-dogs'
  ) {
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
      tagPart: (mesh, key, label) => {
        mesh.userData.guideKey = key;
        mesh.userData.guideLabel = label;
      },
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

    const isFront = stepId === 'f1-apron-front-ttrack' || stepId === 'f1-apron-front-dogs';
    for (let i = apronGroup.children.length - 1; i >= 0; i--) {
      const ch = apronGroup.children[i];
      const lbl = (ch.userData.guideLabel as string) || '';
      const key = (ch.userData.guideKey as string) || '';
      const keep = isFront
        ? lbl.includes('(Frontal)') || lbl.includes('Trilho T-Track Frontal')
        : key === 'apron_side' || lbl.includes('Trilho T-Track Lateral');
      if (!keep) {
        apronGroup.remove(ch);
      }
    }

    const frameD = dims.frameD / 1000;
    apronGroup.position.set(0, apronH / 2, isFront ? -(frameD / 2 - apronT / 2) : 0);
    const g = new THREE.Group();
    g.add(apronGroup);

    const frameOffsetZ = layout.isBackOnlyOverhang ? layout.ovM / 2 : 0;
    const miterNotchDepthM = layout.hasMiterCutout ? Math.max(0, 0.05 - topT) : 0;
    const leftSideFree = !(miterNotchDepthM > 0.001 && layout.mCutMinX <= -frameL / 2 + apronT + 0.01);
    const rightSideFree =
      !(cfg.includeVise && (cfg.visePosition ?? 'front_left') === 'side_right') &&
      !(miterNotchDepthM > 0.001 && layout.mCutMaxX >= frameL / 2 - apronT - 0.01);
    const freeSideSigns = [
      ...(leftSideFree ? [-1] : []),
      ...(rightSideFree ? [1] : [])
    ];

    if (stepId === 'f1-apron-front-ttrack') {
      const ring = new THREE.Mesh(
        new THREE.BoxGeometry(frameL + 0.02, 0.032, apronT + 0.02),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      ring.position.set(0, -apronH / 2 + 0.035, 0);
      ring.userData.animType = 'pulse';
      g.add(ring);
    } else if (stepId === 'f1-apron-side-ttrack') {
      for (const sx of freeSideSigns) {
        const ring = new THREE.Mesh(
          new THREE.BoxGeometry(apronT + 0.02, 0.032, frameD + 0.02),
          new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
        );
        ring.position.set(sx * (frameL / 2 - apronT / 2), -apronH / 2 + 0.035, 0);
        ring.userData.animType = 'pulse';
        g.add(ring);
      }
    } else if (stepId === 'f1-apron-front-dogs') {
      const ring = new THREE.Mesh(
        new THREE.BoxGeometry(frameL - 0.1, 0.04, apronT + 0.02),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      ring.position.set(0, apronH / 2 - apronH * (1 / 3), 0);
      ring.userData.animType = 'pulse';
      g.add(ring);
    } else {
      for (const sx of freeSideSigns) {
        const ring = new THREE.Mesh(
          new THREE.BoxGeometry(apronT + 0.02, 0.04, frameD - 0.1),
          new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
        );
        ring.position.set(sx * (frameL / 2 - apronT / 2), apronH / 2 - apronH * (1 / 3), 0);
        ring.userData.animType = 'pulse';
        g.add(ring);
      }
    }
    void frameOffsetZ;
    return g;
  }

  if (stepId === 'f1-shelf' || stepId === 'f1-bottom-shelf') {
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
      frameD: dims.frameD / 1000,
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

    const g = new THREE.Group();
    const targetGroup = stepId === 'f1-shelf' ? lowerShelfGroup : bottomShelfGroup;
    targetGroup.position.set(0, 0, -frameOffsetZ);
    g.add(targetGroup);
    return g;
  }

  return buildGuidePhase2to3(ctx, stepId);
}
