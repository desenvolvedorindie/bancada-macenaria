import * as THREE from 'three';
import { SHEET_MATERIAL_CATALOG, WOOD_SPECIES_CATALOG } from '../../../data/catalogs';
import { BenchGeometryModel } from '../../../types/workbench';
import type { ProjectCuttingSummary } from '../../../utils/cuttingGroups';
import type { SceneBuildContext } from '../../../three/builders/sceneBuildTypes';
import { computeTopLayoutData, TopLayoutData } from '../../../three/builders/topLayoutComputed';
import { createWoodTexture } from '../../../three/textures';

export interface GuideSceneContext {
  model: BenchGeometryModel;
  cutting?: ProjectCuttingSummary;
  L: number;
  D: number;
  H: number;
  topT: number;
  frameL: number;
  frameD: number;
  apronT: number;
  apronH: number;
  legW: number;
  legD: number;
  legH: number;
  shelfT: number;
  woodMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  topMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  wheelMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshStandardMaterial;
}

export function createGuideMiniSceneCtx(
  ctx: GuideSceneContext,
  overrides: Partial<SceneBuildContext> = {}
): SceneBuildContext {
  const noop = () => {};
  return {
    model: ctx.model,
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
    selectableMeshes: [],
    ...overrides
  };
}

export function createGoingmakeJig(): THREE.Group {
  const jigMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.4, metalness: 0.6 });
  const jigGroup = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.008, 0.11), jigMat);
  const armX = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.006, 0.028), jigMat);
  armX.position.set(-0.1, 0, 0);
  const armZ = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.006, 0.24), jigMat);
  armZ.position.set(0, 0, -0.1);
  const refRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.022, 0.004, 10, 24),
    new THREE.MeshBasicMaterial({ color: '#38bdf8' })
  );
  refRing.rotation.x = Math.PI / 2;
  refRing.position.set(0, 0.008, 0);
  refRing.userData.animType = 'pulse';
  jigGroup.add(plate, armX, armZ, refRing);
  return jigGroup;
}

export function createGuideBadgeSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const ctx2d = canvas.getContext('2d')!;
  const font = 'bold 26px "JetBrains Mono", monospace';
  ctx2d.font = font;
  const textW = Math.ceil(ctx2d.measureText(text).width);
  canvas.width = textW + 32;
  canvas.height = 48;
  ctx2d.font = font;
  ctx2d.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx2d.strokeStyle = '#38bdf8';
  ctx2d.lineWidth = 3;
  ctx2d.beginPath();
  ctx2d.roundRect(2, 2, canvas.width - 4, canvas.height - 4, 10);
  ctx2d.fill();
  ctx2d.stroke();
  ctx2d.fillStyle = '#f8fafc';
  ctx2d.textAlign = 'center';
  ctx2d.textBaseline = 'middle';
  ctx2d.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
  const tex = new THREE.CanvasTexture(canvas);
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  spr.scale.set(canvas.width * 0.0022, canvas.height * 0.0022, 1);
  spr.renderOrder = 20;
  return spr;
}

export function createGuideSceneContext(
  model: BenchGeometryModel,
  cutting?: ProjectCuttingSummary
): GuideSceneContext {
  const { config: cfg, dims } = model;
  const L = cfg.tableLengthMm / 1000;
  const D = cfg.tableDepthMm / 1000;
  const H = cfg.workingHeightMm / 1000;
  const topT = dims.effectiveTopT / 1000;
  const frameL = dims.frameL / 1000;
  const frameD = dims.frameD / 1000;
  const apronT = dims.apronT / 1000;
  const apronH = dims.apronH / 1000;
  const legW = dims.legW / 1000;
  const legD = dims.legD / 1000;
  const legH = Math.max(0.2, H - topT - dims.casterHeightMm / 1000);
  const shelfT = cfg.shelfThicknessMm / 1000;

  const woodSpec = WOOD_SPECIES_CATALOG[cfg.woodSpecies];
  const sheetSpec = SHEET_MATERIAL_CATALOG[cfg.topMaterial];
  const woodTexH = createWoodTexture(woodSpec.colorHex, woodSpec.grainHex, true);
  const woodTexV = createWoodTexture(woodSpec.colorHex, woodSpec.grainHex, false);
  const topTex = createWoodTexture(sheetSpec.colorHex, sheetSpec.edgeHex, true);

  return {
    model,
    cutting,
    L, D, H, topT, frameL, frameD, apronT, apronH, legW, legD, legH, shelfT,
    woodMat: new THREE.MeshStandardMaterial({ map: woodTexV, roughness: 0.7, metalness: 0.04 }),
    darkWoodMat: new THREE.MeshStandardMaterial({ map: woodTexH, roughness: 0.72, metalness: 0.04 }),
    topMat: new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.56, metalness: 0.05 }),
    steelMat: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.28, metalness: 0.85 }),
    chromeMat: new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.18, metalness: 0.9 }),
    wheelMat: new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.42, metalness: 0.15 }),
    accentMat: new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.4
    }),
    wallMat: new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.9,
      metalness: 0.05,
      transparent: true,
      opacity: 0.32,
      depthWrite: false
    })
  };
}

export function buildMachinedTopGroup(
  ctx: GuideSceneContext,
  layout: TopLayoutData,
  opts: {
    withSawCutout?: boolean;
    withRouterCutout?: boolean;
    withMiterCutout?: boolean;
    withDogHoles?: boolean;
    withTTracks?: boolean;
    highlightDogHoles?: boolean;
    highlightTTracks?: boolean;
  }
): THREE.Group {
  const { L, D, topT, topMat, accentMat } = ctx;
  const g = new THREE.Group();
  const s = new THREE.Shape();

  const miterBack = Boolean(opts.withMiterCutout && layout.hasMiterCutout && layout.miterOpenBack);
  const miterRight = Boolean(opts.withMiterCutout && layout.hasMiterCutout && layout.miterOpenRight);
  const miterFront = Boolean(opts.withMiterCutout && layout.hasMiterCutout && layout.miterOpenFront);
  const miterLeft = Boolean(opts.withMiterCutout && layout.hasMiterCutout && layout.miterOpenLeft);

  s.moveTo(-L / 2, -D / 2);
  if (miterBack) {
    s.lineTo(Math.max(-L / 2, layout.mCutMinX), -D / 2);
    s.lineTo(Math.max(-L / 2, layout.mCutMinX), layout.mCutMaxZ);
    s.lineTo(Math.min(L / 2, layout.mCutMaxX), layout.mCutMaxZ);
    s.lineTo(Math.min(L / 2, layout.mCutMaxX), -D / 2);
  }
  s.lineTo(L / 2, -D / 2);
  if (miterRight) {
    s.lineTo(L / 2, Math.max(-D / 2, layout.mCutMinZ));
    s.lineTo(layout.mCutMinX, Math.max(-D / 2, layout.mCutMinZ));
    s.lineTo(layout.mCutMinX, Math.min(D / 2, layout.mCutMaxZ));
    s.lineTo(L / 2, Math.min(D / 2, layout.mCutMaxZ));
  }
  s.lineTo(L / 2, D / 2);

  const frontNotches: Array<{ minX: number; maxX: number; minZ: number }> = [];
  if (opts.withSawCutout && layout.hasSawCutout) {
    frontNotches.push({ minX: layout.cutMinX, maxX: layout.cutMaxX, minZ: layout.cutMinZ });
  }
  if (miterFront) {
    frontNotches.push({ minX: Math.max(-L / 2, layout.mCutMinX), maxX: Math.min(L / 2, layout.mCutMaxX), minZ: layout.mCutMinZ });
  }
  frontNotches.sort((a, b) => b.maxX - a.maxX);
  for (const n of frontNotches) {
    s.lineTo(n.maxX, D / 2);
    s.lineTo(n.maxX, n.minZ);
    s.lineTo(n.minX, n.minZ);
    s.lineTo(n.minX, D / 2);
  }
  s.lineTo(-L / 2, D / 2);
  if (miterLeft) {
    s.lineTo(-L / 2, Math.min(D / 2, layout.mCutMaxZ));
    s.lineTo(layout.mCutMaxX, Math.min(D / 2, layout.mCutMaxZ));
    s.lineTo(layout.mCutMaxX, Math.max(-D / 2, layout.mCutMinZ));
    s.lineTo(-L / 2, Math.max(-D / 2, layout.mCutMinZ));
  }
  s.closePath();

  if (opts.withRouterCutout && layout.hasRouterCutout) {
    const hole = new THREE.Path();
    hole.moveTo(layout.rMinX, layout.rMinZ);
    hole.lineTo(layout.rMinX, layout.rMaxZ);
    hole.lineTo(layout.rMaxX, layout.rMaxZ);
    hole.lineTo(layout.rMaxX, layout.rMinZ);
    hole.closePath();
    s.holes.push(hole);

    // Borda de apoio (degrau 5 mm abaixo da face superior)
    const rimH = Math.max(0.003, topT - layout.routerRecessDepth);
    const rimShape = new THREE.Shape();
    rimShape.moveTo(layout.rMinX, layout.rMinZ);
    rimShape.lineTo(layout.rMaxX, layout.rMinZ);
    rimShape.lineTo(layout.rMaxX, layout.rMaxZ);
    rimShape.lineTo(layout.rMinX, layout.rMaxZ);
    rimShape.closePath();
    const innerHole = new THREE.Path();
    innerHole.moveTo(layout.rHoleMinX, layout.rHoleMinZ);
    innerHole.lineTo(layout.rHoleMinX, layout.rHoleMaxZ);
    innerHole.lineTo(layout.rHoleMaxX, layout.rHoleMaxZ);
    innerHole.lineTo(layout.rHoleMaxX, layout.rHoleMinZ);
    innerHole.closePath();
    rimShape.holes.push(innerHole);

    const rimGeo = new THREE.ExtrudeGeometry(rimShape, { depth: rimH, bevelEnabled: false });
    rimGeo.rotateX(Math.PI / 2);
    rimGeo.translate(0, rimH / 2, 0);
    const rimMesh = new THREE.Mesh(rimGeo, topMat);
    rimMesh.position.set(0, -topT / 2 + rimH / 2, 0);
    g.add(rimMesh);
  }
  if (opts.withMiterCutout && layout.hasMiterCutout && !layout.miterAnyEdgeOpen) {
    const mHole = new THREE.Path();
    mHole.moveTo(layout.mCutMinX, layout.mCutMinZ);
    mHole.lineTo(layout.mCutMinX, layout.mCutMaxZ);
    mHole.lineTo(layout.mCutMaxX, layout.mCutMaxZ);
    mHole.lineTo(layout.mCutMaxX, layout.mCutMinZ);
    mHole.closePath();
    s.holes.push(mHole);
  }
  if (opts.withDogHoles) {
    for (const pt of layout.dogHolePoints) {
      const dh = new THREE.Path();
      dh.absarc(pt.x, pt.z, pt.r, 0, Math.PI * 2, true);
      s.holes.push(dh);
      if (opts.highlightDogHoles) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(pt.r, pt.r + 0.005, 16),
          accentMat
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pt.x, topT / 2 + 0.002, pt.z);
        g.add(ring);
      }
    }
  }

  const geo = new THREE.ExtrudeGeometry(s, { depth: topT, bevelEnabled: false });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, topT / 2, 0);
  g.add(new THREE.Mesh(geo, topMat));

  if (opts.withTTracks && ctx.model.config.includeTTrack) {
    const tCol =
      ctx.model.config.tTrackColor === 'blue'
        ? '#2563eb'
        : ctx.model.config.tTrackColor === 'red'
          ? '#dc2626'
          : '#e2e8f0';
    const trackMat = opts.highlightTTracks
      ? accentMat
      : new THREE.MeshStandardMaterial({ color: tCol, metalness: 0.65, roughness: 0.3 });
    const showBack = !layout.isZoned || !layout.hasMiterCutout || !layout.miterIsRot90;
    const backSegs = showBack
      ? layout.filterTrackX(layout.tTrackBackZ, [[layout.tTrackLeftBound, layout.tTrackRightBound]])
      : [];
    const frontSegs = layout.hasFrontLine
      ? layout.filterTrackX(layout.tTrackFrontZ, [[layout.tTrackLeftBound, layout.tTrackRightBound]])
      : [];
    const midSegs =
      layout.tTrackLayout === 'double_long'
        ? layout.filterTrackX(layout.tTrackMidZ, [[layout.tTrackLeftBound, layout.tTrackRightBound]])
        : [];

    for (const [zPos, segs] of [
      [layout.tTrackBackZ, backSegs],
      [layout.tTrackFrontZ, frontSegs],
      [layout.tTrackMidZ, midSegs]
    ] as Array<[number, Array<[number, number]>]>) {
      for (const [x0, x1] of segs) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.01, 0.019), trackMat);
        bar.position.set((x0 + x1) / 2, topT / 2 + 0.001, zPos);
        g.add(bar);
      }
    }

    if (layout.isZoned) {
      for (const tr of layout.zonedTransTracks) {
        for (const [z0, z1] of layout.filterTrackZ(tr.x, [[tr.z0, tr.z1]])) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.01, z1 - z0), trackMat);
          bar.position.set(tr.x, topT / 2 + 0.001, (z0 + z1) / 2);
          g.add(bar);
          if (
            showBack &&
            (Math.abs(z0 - (layout.tTrackBackZ + 0.05)) < 0.005 || Math.abs(z1 - (layout.tTrackBackZ - 0.05)) < 0.005)
          ) {
            const inter = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.01, 0.1), trackMat);
            inter.position.set(tr.x, topT / 2 + 0.001, layout.tTrackBackZ);
            g.add(inter);
          }
          if (
            layout.hasFrontLine &&
            (Math.abs(z0 - (layout.tTrackFrontZ + 0.05)) < 0.005 || Math.abs(z1 - (layout.tTrackFrontZ - 0.05)) < 0.005)
          ) {
            const inter = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.01, 0.1), trackMat);
            inter.position.set(tr.x, topT / 2 + 0.001, layout.tTrackFrontZ);
            g.add(inter);
          }
        }
      }
    } else if (layout.isLShape) {
      const endFrontZ = layout.hasFrontLine
        ? layout.tTrackFrontZ - 0.05
        : layout.countZ >= 2
          ? -layout.startZ - 0.02
          : D / 2 - layout.ovM - ctx.apronT - 0.06;
      for (const sideX of [layout.transLeftX, layout.transRightX]) {
        const miterBlocksSide =
          layout.hasMiterCutout &&
          ((sideX < 0 && layout.miterOpenLeft) ||
            (sideX > 0 && layout.miterOpenRight) ||
            Math.abs(layout.mCutCenterX - sideX) < 0.55);
        if (miterBlocksSide) continue;
        for (const [z0, z1] of layout.filterTrackZ(sideX, [[layout.tTrackBackZ + 0.05, endFrontZ]])) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.01, z1 - z0), trackMat);
          bar.position.set(sideX, topT / 2 + 0.001, (z0 + z1) / 2);
          g.add(bar);
        }
        const interBack = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.01, 0.1), trackMat);
        interBack.position.set(sideX, topT / 2 + 0.001, layout.tTrackBackZ);
        g.add(interBack);
        if (layout.hasFrontLine) {
          const interFront = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.01, 0.1), trackMat);
          interFront.position.set(sideX, topT / 2 + 0.001, layout.tTrackFrontZ);
          g.add(interFront);
        }
      }
    }
  }
  return g;
}

export function buildBenchOverview(ctx: GuideSceneContext, withDimensionsBox = false): THREE.Group {
  const { model, L, D, H, topT, frameL, frameD, apronT, apronH, legW, legD, legH, shelfT, woodMat, darkWoodMat, topMat, steelMat, wheelMat, accentMat } = ctx;
  const { config: cfg, dims } = model;
  const g = new THREE.Group();
  const topY = H / 2 - topT / 2;

  const layout = computeTopLayoutData(model);
  const topMesh = buildMachinedTopGroup(ctx, layout, {
    withSawCutout: true,
    withRouterCutout: true,
    withMiterCutout: true,
    withDogHoles: cfg.includeDogHoles,
    withTTracks: cfg.includeTTrack
  });
  topMesh.position.set(0, topY, 0);
  g.add(topMesh);

  const apronY = topY - topT / 2 - apronH / 2;
  for (const zSign of [-1, 1]) {
    const longApron = new THREE.Mesh(new THREE.BoxGeometry(frameL - 2 * apronT, apronH, apronT), topMat);
    longApron.position.set(0, apronY, zSign * (frameD / 2 - apronT / 2));
    g.add(longApron);
  }
  for (const xSign of [-1, 1]) {
    const sideApron = new THREE.Mesh(new THREE.BoxGeometry(apronT, apronH, frameD), topMat);
    sideApron.position.set(xSign * (frameL / 2 - apronT / 2), apronY, 0);
    g.add(sideApron);
  }

  const legX = frameL / 2 - apronT - legW / 2;
  const legZ = frameD / 2 - apronT - legD / 2;
  const legCenterY = topY - topT / 2 - legH / 2;
  const wheelR = (dims.casterWheelDiaMm / 1000) / 2;
  for (const xs of [-1, 1]) {
    for (const zs of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(legW, legH, legD), woodMat);
      leg.position.set(xs * legX, legCenterY, zs * legZ);
      g.add(leg);

      const plate = new THREE.Mesh(new THREE.BoxGeometry(legW * 0.9, 0.005, legD * 0.9), steelMat);
      plate.position.set(xs * legX, -H / 2 + wheelR * 2 + 0.008, zs * legZ);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, 0.032, 20), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(xs * legX, -H / 2 + wheelR, zs * legZ);
      g.add(plate, wheel);
    }
  }

  if (cfg.includeLowerShelf) {
    const shelfY = -H / 2 + cfg.stretcherHeightFromFloorMm / 1000 + shelfT;
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(dims.lowerShelfLength / 1000, shelfT, dims.lowerShelfDepth / 1000),
      darkWoodMat
    );
    shelf.position.set(0, shelfY, 0);
    g.add(shelf);
  }

  if (withDimensionsBox) {
    const wire = new THREE.Mesh(
      new THREE.BoxGeometry(L + 0.04, H + 0.02, D + 0.04),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, transparent: true, opacity: 0.48 })
    );
    g.add(wire);
    const barL = new THREE.Mesh(new THREE.BoxGeometry(L, 0.022, 0.022), accentMat);
    barL.position.set(0, H / 2 + 0.08, D / 2 + 0.08);
    const barD = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, D), accentMat);
    barD.position.set(L / 2 + 0.08, H / 2 + 0.08, 0);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(0.022, H, 0.022), accentMat);
    barH.position.set(L / 2 + 0.08, 0, D / 2 + 0.08);
    g.add(barL, barD, barH);
  }
  return g;
}
