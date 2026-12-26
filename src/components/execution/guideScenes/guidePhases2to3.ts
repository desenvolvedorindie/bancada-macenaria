import * as THREE from 'three';
import { computeTopLayoutData } from '../../../three/builders/topLayoutComputed';
import { buildMachinedTopGroup, GuideSceneContext } from './guideSceneTypes';

export function buildGuidePhase2to3(ctx: GuideSceneContext, stepId: string): THREE.Group | null {
  const { model, L, D, topT, legW, legD, legH, woodMat, darkWoodMat, accentMat } = ctx;
  const { config: cfg, dims } = model;

  // FASE 2: Usinagem da Madeira Maciça
  if (stepId === 'fase-2-intro') {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(legW, legH, legD), woodMat);
      leg.position.set((i - 1.5) * 0.2, 0.08, -0.35);
      g.add(leg);
    }
    const crossL = dims.legCrossRailLength / 1000;
    for (const z of [0.05, 0.22]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(crossL, dims.railH / 1000, dims.railT / 1000), darkWoodMat);
      rail.position.set(0, -0.15, z);
      g.add(rail);
    }
    const strL = dims.stretcherLength / 1000;
    const str = new THREE.Mesh(new THREE.BoxGeometry(strL, dims.strH / 1000, dims.strT / 1000), woodMat);
    str.position.set(0, -0.15, 0.42);
    g.add(str);
    return g;
  }

  if (stepId === 'f2-legs') {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.26;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(legW, legH, legD), woodMat);
      leg.position.set(x, 0, 0);
      g.add(leg);
      for (const dy of [-legH * 0.22, legH * 0.22]) {
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, legD + 0.006, 12), accentMat);
        hole.rotation.x = Math.PI / 2;
        hole.position.set(x, dy, 0);
        g.add(hole);
      }
    }
    return g;
  }

  if (stepId === 'f2-rails') {
    const g = new THREE.Group();
    const crossL = dims.legCrossRailLength / 1000;
    const rH = dims.railH / 1000;
    const rT = dims.railT / 1000;
    const strCount = cfg.stretcherCount ?? 1;
    const notchOffsets = strCount === 2 ? [-crossL * 0.26, crossL * 0.26] : [0];
    for (const z of [-0.18, 0.18]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(crossL, rH, rT), darkWoodMat);
      rail.position.set(0, 0, z);
      g.add(rail);
      for (const nx of notchOffsets) {
        const notch = new THREE.Mesh(
          new THREE.BoxGeometry(dims.strT / 1000, rH * 0.55, rT + 0.008),
          new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
        );
        notch.position.set(nx, rH * 0.24, z);
        g.add(notch);
      }
    }
    return g;
  }

  if (stepId === 'f2-stretchers') {
    const g = new THREE.Group();
    const strL = dims.stretcherLength / 1000;
    const sH = dims.strH / 1000;
    const sT = dims.strT / 1000;
    const strCount = cfg.stretcherCount ?? 1;
    const zs = strCount === 2 ? [-0.16, 0.16] : [0];
    for (const z of zs) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(strL, sH, sT), woodMat);
      bar.position.set(0, 0, z);
      g.add(bar);
      for (const sx of [-1, 1]) {
        const endNotch = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, sH * 0.52, sT + 0.008),
          new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
        );
        endNotch.position.set(sx * (strL / 2 - 0.045), -sH * 0.24, z);
        g.add(endNotch);
      }
    }
    return g;
  }

  if (stepId === 'f2-center-ribs') {
    const g = new THREE.Group();
    const ribL = dims.innerFrameD / 1000;
    for (const x of [-0.22, 0.22]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(dims.strT / 1000, dims.strH / 1000, ribL), darkWoodMat);
      rib.position.set(x, 0, 0);
      g.add(rib);
    }
    return g;
  }

  if (stepId === 'f2-flip') {
    const g = new THREE.Group();
    const barL = dims.legFrameDepth / 1000;
    for (const z of [-0.16, 0.16]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(barL, legW, legD), woodMat);
      bar.position.set(0, 0, z);
      g.add(bar);
      for (const sx of [-barL * 0.35, barL * 0.35]) {
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, legW + 0.008, 12), accentMat);
        hole.position.set(sx, 0, z);
        g.add(hole);
      }
    }
    return g;
  }

  if (stepId === 'f2-wall-ledger') {
    const g = new THREE.Group();
    const wlL = dims.wallLedgerLength / 1000;
    const wlH = dims.wallLedgerH / 1000;
    const wlT = dims.wallLedgerT / 1000;
    g.add(new THREE.Mesh(new THREE.BoxGeometry(wlL, wlH, wlT), woodMat));
    for (let i = 0; i < 6; i++) {
      const x = ((i - 2.5) / 3) * (wlL * 0.42);
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, wlT + 0.008, 12), accentMat);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(x, 0, 0);
      g.add(hole);
    }
    for (const x of [-wlL * 0.3, wlL * 0.3]) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.045), darkWoodMat);
      block.position.set(x, -0.18, 0);
      g.add(block);
    }
    return g;
  }

  // FASE 3: Lixamento & Acabamento
  if (stepId === 'fase-3-intro' || stepId === 'f3-0' || stepId === 'f3-1' || stepId === 'f3-2') {
    const layout = computeTopLayoutData(model);
    const g = buildMachinedTopGroup(ctx, layout, {
      withSawCutout: true,
      withRouterCutout: true,
      withMiterCutout: true,
      withDogHoles: cfg.includeDogHoles,
      withTTracks: cfg.includeTTrack
    });

    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(L, 0.08, 0.036),
      stepId === 'f3-0' || stepId === 'f3-2' ? accentMat : darkWoodMat
    );
    lip.position.set(0, -0.16, -D / 2);
    g.add(lip);

    if (stepId === 'f3-0') {
      const edgeWire = new THREE.Mesh(
        new THREE.BoxGeometry(L + 0.015, topT + 0.012, D + 0.015),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      g.add(edgeWire);
    } else if (stepId === 'f3-1') {
      const sander = new THREE.Group();
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.018, 20),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 })
      );
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.09, 18), accentMat);
      body.position.set(0, 0.055, 0);
      sander.add(pad, body);
      sander.position.set(0, topT / 2 + 0.012, 0);
      sander.userData.animType = 'orbitalSand';
      sander.userData.rangeX = L * 0.34;
      sander.userData.rangeZ = D * 0.28;
      g.add(sander);
    } else if (stepId === 'f3-2') {
      const pivotStrip = new THREE.Mesh(
        new THREE.BoxGeometry(L, topT + 0.012, 0.06),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      pivotStrip.position.set(0, 0, -D / 2 + 0.03);
      pivotStrip.userData.animType = 'pulse';
      g.add(pivotStrip);
    }
    return g;
  }

  return null;
}
