import * as THREE from 'three';
import { buildApronSection } from '../../../three/builders/apronBuilder';
import { buildShelvesSection } from '../../../three/builders/shelfBuilder';
import type { SceneBuildContext } from '../../../three/builders/sceneBuildTypes';
import { computeTopLayoutData } from '../../../three/builders/topLayoutComputed';
import { buildDetailedHardwareKit } from './guideHardwareKit';
import { buildGuidePhase2to3 } from './guidePhases2to3';
import {
  buildBenchOverview,
  buildMachinedTopGroup,
  createGoingmakeJig,
  createGuideBadgeSprite,
  createGuideMiniSceneCtx,
  GuideSceneContext
} from './guideSceneTypes';

export function buildGuidePhase0to3(ctx: GuideSceneContext, stepId: string): THREE.Group | null {
  const { model, L, D, topT, frameL, apronT, apronH, legW, legD, legH, shelfT, woodMat, darkWoodMat, topMat, accentMat } = ctx;
  const { config: cfg, dims } = model;

  // FASE 0: Conferência & Compras
  if (stepId === 'fase-0-intro') return buildBenchOverview(ctx, false);
  if (stepId === 'f0-1') return buildBenchOverview(ctx, true);

  if (stepId === 'f0-2') {
    const g = new THREE.Group();
    const sheetPlans = ctx.cutting?.sheetPlans ?? [];
    if (sheetPlans.length > 0) {
      const gapX = 0.22;
      const totalSpanX = sheetPlans.reduce((acc, sp) => acc + ((sp.sheets[0]?.sheetWidthMm ?? 2440) / 1000) * 0.45, 0) + (sheetPlans.length - 1) * gapX;
      let xCur = -totalSpanX / 2;
      sheetPlans.forEach((sp, gIdx) => {
        const sw = ((sp.sheets[0]?.sheetWidthMm ?? 2440) / 1000) * 0.45;
        const sh = ((sp.sheets[0]?.sheetHeightMm ?? 1220) / 1000) * 0.45;
        const pt = Math.max(0.014, (sp.thicknessMm / 1000) * 1.4);
        const cx = xCur + sw / 2;
        xCur += sw + gapX;
        const mat = gIdx % 2 === 0 ? topMat : darkWoodMat;
        for (let q = 0; q < sp.totalSheets; q++) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(sw, pt, sh), mat);
          m.position.set(cx, -0.25 + q * (pt + 0.025), 0);
          m.userData.animType = 'float';
          m.userData.floatIdx = gIdx * 4 + q;
          m.userData.baseY = m.position.y;
          g.add(m);
        }
        const badge = createGuideBadgeSprite(`${sp.totalSheets}× ${sp.thicknessMm} mm`);
        badge.position.set(cx, -0.25 + sp.totalSheets * (pt + 0.025) + 0.14, 0);
        g.add(badge);
      });
    }
    return g;
  }

  if (stepId === 'f1-1') {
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
    const lumberPlans = (ctx.cutting?.linearPlans ?? []).filter((lp) => !lp.groupKey.startsWith('ttrack::'));
    if (lumberPlans.length > 0) {
      let zCur = -((lumberPlans.length - 1) * 0.28) / 2;
      lumberPlans.forEach((lp, idx) => {
        const bl = Math.min(2.2, (lp.barLengthMm / 1000) * 0.65);
        const bw = Math.max(0.024, lp.widthMm / 1000);
        const bt = Math.max(0.024, lp.thicknessMm / 1000);
        const mat = idx % 2 === 0 ? woodMat : darkWoodMat;
        for (let q = 0; q < lp.totalBars; q++) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(bl, bt, bw), mat);
          m.position.set(0, -0.22 + q * (bt + 0.016), zCur);
          g.add(m);
        }
        const badge = createGuideBadgeSprite(`${lp.totalBars}× ${lp.sectionLabel}`);
        badge.position.set(0, -0.22 + lp.totalBars * (bt + 0.016) + 0.12, zCur);
        g.add(badge);
        zCur += Math.max(0.24, bw + 0.14);
      });
      return g;
    }
    return g;
  }

  if (stepId === 'f0-3') {
    return buildDetailedHardwareKit(ctx);
  }

  // FASE 1: Cortes & Usinagem de Chapas
  if (stepId === 'fase-1-intro') {
    const g = new THREE.Group();
    const { steelMat, chromeMat } = ctx;
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.032, 1.15), topMat);
    sheet.position.set(0, -0.05, 0);
    g.add(sheet);

    // Trilho guia + rasgo de corte da serra circular
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.01, 0.13), steelMat);
    rail.position.set(0, -0.028, -0.26);
    const kerf = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.004, 0.008), accentMat);
    kerf.position.set(0, -0.032, -0.185);
    g.add(rail, kerf);

    // Serra Circular de Trilho animada
    const sawGroup = new THREE.Group();
    const sawBodyMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35, metalness: 0.25 });
    const sawBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.01, 0.17), steelMat);
    const sawHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 24, 1, false, 0, Math.PI), sawBodyMat);
    sawHousing.rotation.x = Math.PI / 2;
    sawHousing.position.set(0, 0.05, 0.055);
    const sawMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 16), sawBodyMat);
    sawMotor.rotation.x = Math.PI / 2;
    sawMotor.position.set(-0.02, 0.08, -0.03);
    const sawBlade = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.005, 24), chromeMat);
    sawBlade.rotation.x = Math.PI / 2;
    sawBlade.position.set(0, 0.012, 0.075);
    sawGroup.add(sawBase, sawHousing, sawMotor, sawBlade);
    sawGroup.position.set(0, -0.018, -0.26);
    sawGroup.userData = { animType: 'sawPass', baseX: 0, rangeX: 0.7, blade: sawBlade };
    g.add(sawGroup);

    // Canal / rebaixo fresado + Tupia Manual animada
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.004, 0.36), accentMat);
    pocket.position.set(0.15, -0.032, 0.28);
    g.add(pocket);

    const routerGroup = new THREE.Group();
    const routerMat = new THREE.MeshStandardMaterial({ color: '#0d9488', roughness: 0.35, metalness: 0.3 });
    const rBase = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.014, 24), steelMat);
    const rBody = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.15, 20), routerMat);
    rBody.position.set(0, 0.08, 0);
    const rBit = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 10), chromeMat);
    rBit.position.set(0, -0.012, 0);
    routerGroup.add(rBase, rBody, rBit);
    routerGroup.position.set(0.15, -0.025, 0.28);
    routerGroup.userData = { animType: 'routerPass', baseX: 0.15, baseZ: 0.28, rangeX: 0.24, rangeZ: 0.12, bit: rBit };
    g.add(routerGroup);

    return g;
  }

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
    const g = buildMachinedTopGroup(ctx, layout, {
      withSawCutout: true,
      withRouterCutout: true,
      withMiterCutout: true,
      withDogHoles: true,
      highlightDogHoles: true
    });
    const edgeRefM = (cfg.dogHoleEdgeGuideMm ?? 96) / 1000;
    const refX = L / 2 - edgeRefM;
    const refZ = D / 2 - edgeRefM;
    const jigGroup = createGoingmakeJig();
    jigGroup.position.set(refX, topT / 2 + 0.004, refZ);
    const badge = createGuideBadgeSprite(`INÍCIO: FRONTAL DIREITO (${cfg.dogHoleEdgeGuideMm ?? 96} mm)`);
    badge.position.set(refX - 0.14, topT / 2 + 0.14, refZ);
    g.add(jigGroup, badge);
    return g;
  }

  if (stepId === 'f1-ttrack') {
    const layout = computeTopLayoutData(model);
    return buildMachinedTopGroup(ctx, layout, {
      withSawCutout: true,
      withRouterCutout: true,
      withMiterCutout: true,
      withDogHoles: cfg.includeDogHoles,
      withTTracks: true,
      highlightTTracks: true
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
    buildApronSection(createGuideMiniSceneCtx(ctx, { apronGroup }), layout);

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

    const isFront = stepId === 'f1-apron-front-ttrack' || stepId === 'f1-apron-front-dogs';
    for (let i = apronGroup.children.length - 1; i >= 0; i--) {
      const ch = apronGroup.children[i];
      const lbl = (ch.userData.guideLabel as string) || '';
      const key = (ch.userData.guideKey as string) || '';
      const keepSide =
        (key === 'apron_side' || lbl.includes('Trilho T-Track Lateral')) &&
        !(ch.position.x < -0.1 && !leftSideFree) &&
        !(ch.position.x > 0.1 && !rightSideFree);
      const keep = isFront
        ? lbl.includes('(Frontal)') || lbl.includes('Trilho T-Track Frontal')
        : keepSide;
      if (!keep) {
        apronGroup.remove(ch);
      }
    }

    const frameD = dims.frameD / 1000;
    const singleSideShiftX = !isFront && freeSideSigns.length === 1 ? -freeSideSigns[0] * (frameL / 2 - apronT / 2) : 0;
    apronGroup.position.set(singleSideShiftX, apronH / 2, isFront ? -(frameD / 2 - apronT / 2) : 0);
    const g = new THREE.Group();
    g.add(apronGroup);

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
        ring.position.set(sx * (frameL / 2 - apronT / 2) + singleSideShiftX, -apronH / 2 + 0.035, 0);
        ring.userData.animType = 'pulse';
        g.add(ring);
      }
    } else if (stepId === 'f1-apron-front-dogs') {
      const edgeRefM = (cfg.dogHoleEdgeGuideMm ?? 96) / 1000;
      const dogY = apronH / 2 - Math.max(0.064, apronH / 3);
      const ring = new THREE.Mesh(
        new THREE.BoxGeometry(frameL - 0.1, 0.04, apronT + 0.02),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      ring.position.set(0, dogY, 0);
      ring.userData.animType = 'pulse';
      const jig = createGoingmakeJig();
      jig.rotation.x = Math.PI / 2;
      jig.position.set(frameL / 2 - edgeRefM, dogY, apronT / 2 + 0.004);
      const badge = createGuideBadgeSprite(`INÍCIO: DIREITA (${cfg.dogHoleEdgeGuideMm ?? 96} mm) • 64 mm DO TOPO`);
      badge.position.set(frameL / 2 - edgeRefM - 0.18, apronH / 2 + 0.14, apronT / 2 + 0.02);
      g.add(ring, jig, badge);
    } else {
      const edgeRefM = (cfg.dogHoleEdgeGuideMm ?? 96) / 1000;
      const dogY = apronH / 2 - Math.max(0.064, apronH / 3);
      for (const sx of freeSideSigns) {
        const ring = new THREE.Mesh(
          new THREE.BoxGeometry(apronT + 0.02, 0.04, frameD - 0.1),
          new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
        );
        ring.position.set(sx * (frameL / 2 - apronT / 2) + singleSideShiftX, dogY, 0);
        ring.userData.animType = 'pulse';
        const jigHolder = new THREE.Group();
        const jig = createGoingmakeJig();
        jig.rotation.x = Math.PI / 2;
        jigHolder.add(jig);
        jigHolder.rotation.y = sx * (Math.PI / 2);
        jigHolder.position.set(sx * (frameL / 2 + 0.004) + singleSideShiftX, dogY, frameOffsetZ + (dims.innerFrameD / 2000 - edgeRefM));
        const badge = createGuideBadgeSprite(`INÍCIO: DIREITA (${cfg.dogHoleEdgeGuideMm ?? 96} mm) • 64 mm DO TOPO`);
        badge.position.set(sx * (frameL / 2 + 0.06) + singleSideShiftX, apronH / 2 + 0.14, frameOffsetZ + (dims.innerFrameD / 2000 - edgeRefM));
        g.add(ring, jigHolder, badge);
      }
    }
    void frameOffsetZ;
    return g;
  }

  if (stepId === 'f1-shelf' || stepId === 'f1-bottom-shelf') {
    const layout = computeTopLayoutData(model);
    const lowerShelfGroup = new THREE.Group();
    const bottomShelfGroup = new THREE.Group();
    const miniCtx = createGuideMiniSceneCtx(ctx, { lowerShelfGroup, bottomShelfGroup });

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

    const hlMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true });
    const addHlBox = (w: number, d: number, x: number, z: number) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, shelfT + 0.012, d), hlMat);
      box.position.set(x, 0, z);
      box.userData.animType = 'pulse';
      g.add(box);
    };
    const shL = dims.lowerShelfLength / 1000;
    const shD = dims.lowerShelfDepth / 1000;
    if (stepId === 'f1-shelf') {
      const topHandleX = cfg.includeBottomShelf ? shL * 0.14 : shL * 0.28;
      const handleZ = dims.strT / 1000 / 2 + 0.024;
      for (const sx of [-1, 1]) addHlBox(0.095, 0.048, sx * topHandleX, handleZ);
      const wingX = shL * 0.28;
      const strCount = cfg.stretcherCount ?? 1;
      const strPairZ = Math.min(dims.legCrossRailLength / 2000 - dims.strT / 1000 - 0.04, (dims.legCrossRailLength / 1000) * 0.28);
      for (const bx of [-wingX, wingX]) {
        for (const bz of strCount === 2 ? [-strPairZ, strPairZ] : [0]) {
          const wHole = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, shelfT + 0.014, 12), accentMat);
          wHole.position.set(bx, 0, bz);
          wHole.userData.animType = 'pulse';
          g.add(wHole);
        }
      }
      if ((cfg.lowerShelfCleatDirection ?? 'transversal') === 'full') {
        const nX = legW + 0.008;
        const nD = legD + 0.008;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) addHlBox(nX, nD, sx * (shL / 2 - nX / 2), sz * (shD / 2 - nD / 2));
      }
    } else {
      const bL = (dims.innerFrameL - 4) / 1000;
      const bD = (dims.innerFrameD - 4) / 1000;
      const nX = legW + 0.004;
      const nD = legD + 0.004;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) addHlBox(nX, nD, sx * (bL / 2 - nX / 2), sz * (bD / 2 - nD / 2));
      const bHandleX = Math.min(shL * 0.28, Math.max(0.18, bL * 0.22));
      for (const sx of [-1, 1]) addHlBox(0.095, 0.048, sx * bHandleX, 0);
    }
    return g;
  }

  return buildGuidePhase2to3(ctx, stepId);
}
