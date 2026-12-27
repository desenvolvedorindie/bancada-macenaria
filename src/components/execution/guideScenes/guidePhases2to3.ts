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
        hole.userData.animType = 'pulse';
        g.add(hole);
      }
      if (cfg.flipCasters) {
        const latchHole = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, legD + 0.008, 12), accentMat);
        latchHole.rotation.x = Math.PI / 2;
        latchHole.position.set(x, -legH / 2 + 0.025, 0);
        latchHole.userData.animType = 'pulse';
        g.add(latchHole);
      } else {
        for (const dx of [-0.016, 0.016]) {
          for (const dz of [-0.016, 0.016]) {
            const cHole = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.012, 10), accentMat);
            cHole.position.set(x + dx, -legH / 2, dz);
            g.add(cHole);
          }
        }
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
      if (cfg.includeLowerShelf) {
        const wingX = (dims.lowerShelfLength / 1000) * 0.28;
        for (const bx of [-wingX, wingX]) {
          const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, sH + 0.014, 12), accentMat);
          hole.position.set(bx, 0, z);
          hole.userData.animType = 'pulse';
          g.add(hole);
        }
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
      for (const sz of [-1, 1]) {
        const pHole = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, dims.strH / 1000 + 0.01, 10), accentMat);
        pHole.position.set(x, 0, sz * (ribL / 2 - 0.035));
        pHole.userData.animType = 'pulse';
        g.add(pHole);
      }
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
      for (const cx of [-barL * 0.38, barL * 0.38]) {
        for (const dx of [-0.018, 0.018]) {
          for (const dz of [-0.014, 0.014]) {
            const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, legW + 0.01, 10), accentMat);
            hole.position.set(cx + dx, 0, z + dz);
            hole.userData.animType = 'pulse';
            g.add(hole);
          }
        }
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
      hole.userData.animType = 'pulse';
      g.add(hole);
    }
    return g;
  }

  if (stepId === 'f2-latch-blocks') {
    const g = new THREE.Group();
    const bW = dims.railH / 1000;
    const bH = 0.16;
    const bT = dims.railT / 1000;
    for (const x of [-0.18, 0.18]) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(bW, bH, bT), darkWoodMat);
      block.position.set(x, 0, 0);
      g.add(block);
      // Furo superior escareado Ø 24 mm + passante Ø 10 mm
      const cbHole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, bT + 0.008, 16), accentMat);
      cbHole.rotation.x = Math.PI / 2;
      cbHole.position.set(x, 0.054, 0);
      cbHole.userData.animType = 'pulse';
      g.add(cbHole);
      // 4 furos Ø 4 mm para chapa do trinco ferrolho 4"
      for (const dx of [-0.012, 0.012]) {
        for (const dy of [-0.042, 0.002]) {
          const sHole = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, bT + 0.008, 10), accentMat);
          sHole.rotation.x = Math.PI / 2;
          sHole.position.set(x + dx, dy, 0);
          g.add(sHole);
        }
      }
    }
    g.scale.setScalar(2.4);
    return g;
  }

  // FASE 3: Lixamento & Acabamento
  if (stepId === 'f3-1-pinus') {
    const g = new THREE.Group();
    const barLen = Math.min(2.0, dims.stretcherLength / 1000);
    for (let i = -1; i <= 1; i++) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(barLen, dims.strH / 1000, dims.strT / 1000),
        woodMat
      );
      bar.position.set(0, 0, i * 0.14);
      g.add(bar);
    }
    const sander = new THREE.Group();
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.018, 20),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 })
    );
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.09, 18), accentMat);
    body.position.set(0, 0.055, 0);
    sander.add(pad, body);
    sander.position.set(0, dims.strH / 2000 + 0.012, 0);
    sander.userData.animType = 'orbitalSand';
    sander.userData.rangeX = barLen * 0.42;
    sander.userData.rangeZ = 0.14;
    g.add(sander);
    return g;
  }

  if (
    stepId === 'fase-3-intro' ||
    stepId === 'f3-0' ||
    stepId === 'f3-1' ||
    stepId === 'f3-1-plywood' ||
    stepId === 'f3-edge-banding' ||
    stepId === 'f3-2'
  ) {
    const layout = computeTopLayoutData(model);
    const g = buildMachinedTopGroup(ctx, layout, {
      withSawCutout: true,
      withRouterCutout: true,
      withMiterCutout: true,
      withDogHoles: cfg.includeDogHoles,
      withTTracks: false,
      highlightDogHoles: stepId === 'f3-0' && cfg.includeDogHoles
    });

    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(L, 0.08, 0.036),
      stepId === 'f3-2' ? accentMat : darkWoodMat
    );
    lip.position.set(0, -0.16, -D / 2);
    g.add(lip);

    if (stepId === 'f3-0') {
      // Destaca apenas a crista superior do Sarrafo Batente Frontal (R14/R4 mm) e as 4 arestas do tampo (quebra-quina R2-R3 mm)
      const lipTopHl = new THREE.Mesh(new THREE.BoxGeometry(L + 0.008, 0.014, 0.042), accentMat);
      lipTopHl.position.set(0, -0.16 + 0.04, -D / 2);
      lipTopHl.userData.animType = 'pulse';
      g.add(lipTopHl);

      const hlMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
      for (const sz of [-1, 1]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(L, 0.006, 0.012), hlMat);
        bar.position.set(0, topT / 2 + 0.003, sz * (D / 2 - 0.006));
        bar.userData.animType = 'pulse';
        g.add(bar);
      }
      for (const sx of [-1, 1]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, D), hlMat);
        bar.position.set(sx * (L / 2 - 0.006), topT / 2 + 0.003, 0);
        bar.userData.animType = 'pulse';
        g.add(bar);
      }
    } else if (stepId === 'fase-3-intro') {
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

      // Lata de Verniz Stain + Rolo de Acabamento animado
      const canMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', metalness: 0.4, roughness: 0.35 });
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.14, 20), canMat);
      can.position.set(-L * 0.38, topT / 2 + 0.07, D * 0.32);
      g.add(can);

      const rollerGroup = new THREE.Group();
      const roller = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.18, 16),
        new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5 })
      );
      roller.rotation.x = Math.PI / 2;
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 0.16, 10),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 })
      );
      handle.rotation.z = Math.PI / 4;
      handle.position.set(0.07, 0.06, 0);
      rollerGroup.add(roller, handle);
      rollerGroup.position.set(0, topT / 2 + 0.026, -D * 0.26);
      rollerGroup.userData = { animType: 'sawPass', baseX: 0, rangeX: L * 0.32 };
      g.add(rollerGroup);
    } else if (stepId === 'f3-1' || stepId === 'f3-1-plywood') {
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
    } else if (stepId === 'f3-edge-banding') {
      const bandHlMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true });
      const frontBand = new THREE.Mesh(new THREE.BoxGeometry(L + 0.01, topT + 0.01, 0.012), bandHlMat);
      frontBand.position.set(0, 0, D / 2);
      frontBand.userData.animType = 'pulse';
      g.add(frontBand);
      for (const sx of [-1, 1]) {
        const sideBand = new THREE.Mesh(new THREE.BoxGeometry(0.012, topT + 0.01, D + 0.01), bandHlMat);
        sideBand.position.set(sx * (L / 2), 0, 0);
        sideBand.userData.animType = 'pulse';
        g.add(sideBand);
      }
    } else if (stepId === 'f3-2') {
      const uhmwHl = new THREE.Mesh(
        new THREE.BoxGeometry(L + 0.01, 0.028, 0.014),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
      );
      uhmwHl.position.set(0, 0, -D / 2);
      uhmwHl.userData.animType = 'pulse';
      g.add(uhmwHl);
      // Madeiras maciças (pernas e travessas) ao lado para selagem/verniz
      for (let i = 0; i < 4; i++) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(legW, legD, Math.min(0.85, legH)), woodMat);
        leg.position.set(-L * 0.32 + i * (legW + 0.06), -0.02, D / 2 + 0.28);
        g.add(leg);
      }
      const str = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(L * 0.85, dims.stretcherLength / 1000), dims.strH / 1000, dims.strT / 1000),
        darkWoodMat
      );
      str.position.set(0, -0.02, D / 2 + 0.56);
      g.add(str);

      // Destaque na borda traseira do tampo e crista do batente (área de giro + cera)
      const pivotStrip = new THREE.Mesh(
        new THREE.BoxGeometry(L, topT + 0.012, 0.055),
        new THREE.MeshBasicMaterial({ color: '#f59e0b', wireframe: true })
      );
      pivotStrip.position.set(0, 0, -D / 2 + 0.028);
      pivotStrip.userData.animType = 'pulse';
      g.add(pivotStrip);

      // Lata de verniz + rolo aplicador animado + aplicador de cera no batente
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.065, 0.14, 20),
        new THREE.MeshStandardMaterial({ color: '#1d4ed8', metalness: 0.4, roughness: 0.35 })
      );
      can.position.set(-L * 0.38, topT / 2 + 0.07, D * 0.32);
      g.add(can);

      const rollerGroup = new THREE.Group();
      const roller = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.18, 16),
        new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.45 })
      );
      roller.rotation.x = Math.PI / 2;
      const rHandle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 0.15, 10),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 })
      );
      rHandle.rotation.z = Math.PI / 4;
      rHandle.position.set(0.065, 0.055, 0);
      rollerGroup.add(roller, rHandle);
      rollerGroup.position.set(0, topT / 2 + 0.026, 0);
      rollerGroup.userData = { animType: 'orbitalSand', rangeX: L * 0.3, rangeZ: D * 0.24 };
      g.add(rollerGroup);

      const waxPad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.024, 18),
        new THREE.MeshStandardMaterial({ color: '#fde047', roughness: 0.4 })
      );
      waxPad.position.set(0, -0.16 + 0.052, -D / 2);
      waxPad.userData = { animType: 'sawPass', baseX: 0, rangeX: L * 0.4 };
      g.add(waxPad);
    }
    return g;
  }

  return null;
}
