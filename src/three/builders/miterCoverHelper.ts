import * as THREE from 'three';
import type { SceneBuildContext } from './sceneBuildTypes';
import type { TopLayoutData } from './topLayoutComputed';

/** Constrói a base elevatória removível e o recorte reaproveitado do tampo (com Dog Holes) para fechar o nicho da esquadria. */
export function buildMiterCoverAssembly(
  ctx: SceneBuildContext,
  layout: TopLayoutData,
  opts: {
    effTopTM: number;
    miterTableH: number;
    miterBaseY: number;
    pedT: number;
    standX0: number;
    standX1: number;
    standZ0: number;
    standZ1: number;
  }
): void {
  const { config, dims } = ctx.model;
  const { effTopTM, miterTableH, miterBaseY, pedT, standX0, standX1, standZ0, standZ1 } = opts;
  const { mCutMinX, mCutMaxX, mCutMinZ, mCutMaxZ, miterCoverDogHolePoints, miterOpenBack, miterOpenFront, miterOpenLeft, miterOpenRight } = layout;

  const gap = 0.004;
  const x0 = mCutMinX + (miterOpenLeft ? 0 : gap);
  const x1 = mCutMaxX - (miterOpenRight ? 0 : gap);
  const z0 = mCutMinZ + (miterOpenBack ? 0 : gap);
  const z1 = mCutMaxZ - (miterOpenFront ? 0 : gap);

  const coverGroup = new THREE.Group();
  const cutCenterX = (x0 + x1) / 2;
  const cutCenterZ = (z0 + z1) / 2;
  const coverW = Math.max(0.12, x1 - x0);
  const coverD = Math.max(0.12, z1 - z0);
  const coverRiserH = Math.max(0.015, miterTableH - effTopTM - pedT);
  const standSpanX = standX1 - standX0;
  const standSpanZ = standZ1 - standZ0;
  const coverRiserL = Math.max(0.1, Math.min(standSpanZ - 0.004, coverD - 0.02));
  const coverMatTop = ctx.makeTopMat();
  const coverMatSide = ctx.makeWoodMat(ctx.woodTexV);
  const coverMatBottom = ctx.makeWoodMat(ctx.woodTexH);
  const shelfMatName = ctx.model.parts.find((p) => p.key === 'miter_stand_top')?.material ?? 'Compensado Naval';

  const standCenterX = (standX0 + standX1) / 2;
  const standCenterZ = (standZ0 + standZ1) / 2;

  const coverBottom = new THREE.Mesh(new THREE.BoxGeometry(standSpanX, pedT, standSpanZ), coverMatBottom);
  coverBottom.position.set(standCenterX, miterBaseY + pedT / 2, standCenterZ);
  ctx.tagPart(
    coverBottom,
    'miter_cover_bottom',
    'Base Inferior do Fechamento (Serra de Esquadria)',
    'Prateleira Inferior',
    `${Math.round(standSpanX * 1000)} × ${Math.round(standSpanZ * 1000)} × ${Math.round(pedT * 1000)} mm`,
    shelfMatName
  );
  coverGroup.add(coverBottom);

  const coverShape = new THREE.Shape();
  coverShape.moveTo(-coverW / 2, -coverD / 2);
  coverShape.lineTo(coverW / 2, -coverD / 2);
  coverShape.lineTo(coverW / 2, coverD / 2);
  coverShape.lineTo(-coverW / 2, coverD / 2);
  coverShape.closePath();
  if (config.includeDogHoles && miterCoverDogHolePoints.length > 0) {
    for (const dh of miterCoverDogHolePoints) {
      const lx = dh.x - cutCenterX;
      const lz = dh.z - cutCenterZ;
      if (Math.abs(lx) + dh.r + 0.01 <= coverW / 2 && Math.abs(lz) + dh.r + 0.01 <= coverD / 2) {
        const hp = new THREE.Path();
        hp.absarc(lx, lz, dh.r, 0, Math.PI * 2, true);
        coverShape.holes.push(hp);
      }
    }
  }
  const coverGeo = new THREE.ExtrudeGeometry(coverShape, { depth: effTopTM, bevelEnabled: false, curveSegments: 14 });
  coverGeo.rotateX(Math.PI / 2);
  coverGeo.translate(0, effTopTM / 2, 0);
  const coverTop = new THREE.Mesh(coverGeo, coverMatTop);
  coverTop.position.set(cutCenterX, effTopTM / 2, cutCenterZ);
  ctx.tagPart(
    coverTop,
    'miter_cover_top',
    'Tampa de Fechamento (Recorte Reaproveitado do Tampo)',
    'Tampo',
    `${Math.round(coverW * 1000)} × ${Math.round(coverD * 1000)} × ${dims.effectiveTopT} mm`,
    config.topMaterial
  );
  coverGroup.add(coverTop);

  if (miterOpenBack) {
    const coverUhmw = new THREE.Mesh(
      new THREE.BoxGeometry(coverW, Math.min(0.025, effTopTM), 0.002),
      new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.2, metalness: 0.05 })
    );
    coverUhmw.position.set(cutCenterX, Math.min(0.0125, effTopTM / 2), z0 - 0.001);
    ctx.tagHardware(coverUhmw, 'hw_uhmw_tape');
    coverGroup.add(coverUhmw);
  }
  if (miterOpenFront) {
    const coverFrontEdge = new THREE.Mesh(
      new THREE.BoxGeometry(coverW, effTopTM, 0.0015),
      new THREE.MeshStandardMaterial({ color: '#c89b6e', roughness: 0.55, metalness: 0.04 })
    );
    coverFrontEdge.position.set(cutCenterX, effTopTM / 2, z1 + 0.0008);
    ctx.tagHardware(coverFrontEdge, 'hw_edge_banding');
    coverGroup.add(coverFrontEdge);
  }

  const leftRiserX = Math.max(standX0 + pedT / 2, cutCenterX - coverW / 2 + pedT * 1.5);
  const rightRiserX = Math.min(standX1 - pedT / 2, cutCenterX + coverW / 2 - pedT * 1.5);
  for (const rx of [leftRiserX, rightRiserX]) {
    const riser = new THREE.Mesh(new THREE.BoxGeometry(pedT, coverRiserH, coverRiserL), coverMatSide);
    riser.position.set(rx, miterBaseY + pedT + coverRiserH / 2, standCenterZ);
    ctx.tagPart(
      riser,
      'miter_cover_riser',
      'Lateral da Base de Fechamento (Serra de Esquadria)',
      'Prateleira Inferior',
      `${Math.round(coverRiserL * 1000)} × ${Math.round(coverRiserH * 1000)} × ${Math.round(pedT * 1000)} mm`,
      shelfMatName
    );
    coverGroup.add(riser);
  }
  ctx.miterSawGroup.add(coverGroup);
}

/** Constrói a caixa removível de fechamento (base + 2 laterais + recorte do tampo c/ Dog Holes) para a Serra de Bancada. */
export function buildSawCoverAssembly(ctx: SceneBuildContext, layout: TopLayoutData): void {
  const { config, dims } = ctx.model;
  const { cutMinX, cutMaxX, cutMinZ, cutMaxZ, sawCenterX, sawCenterZ, sawCoverDogHolePoints } = layout;
  const effTopTM = dims.effectiveTopT / 1000;
  const pedT = config.shelfThicknessMm / 1000;
  const strH = dims.strH / 1000;
  const deployedStrY =
    -(config.workingHeightMm / 1000 - effTopTM) + config.stretcherHeightFromFloorMm / 1000;
  const shelfTopY = config.includeLowerShelf ? deployedStrY + strH / 2 + pedT : -0.34;

  const gap = 0.004;
  const sx0 = cutMinX + gap;
  const sx1 = cutMaxX - gap;
  const sz0 = cutMinZ + gap;
  const sz1 = cutMaxZ;

  const coverGroup = new THREE.Group();
  const cutCenterX = (sx0 + sx1) / 2;
  const cutCenterZ = (sz0 + sz1) / 2;
  const coverW = Math.max(0.12, sx1 - sx0);
  const coverD = Math.max(0.12, sz1 - sz0);
  const riserH = Math.max(0.02, -shelfTopY - pedT);
  const botW = 0.54;
  const botD = 0.52;
  const riserL = 0.5;
  const shelfMatName = ctx.model.parts.find((p) => p.key === 'lower_shelf')?.material ?? 'Compensado Naval';

  const coverBottom = new THREE.Mesh(new THREE.BoxGeometry(botW, pedT, botD), ctx.makeWoodMat(ctx.woodTexH));
  coverBottom.position.set(sawCenterX, shelfTopY + pedT / 2, sawCenterZ - 0.01);
  ctx.tagPart(
    coverBottom,
    'saw_cover_bottom',
    'Base Inferior do Fechamento (Serra de Bancada)',
    'Prateleira Inferior',
    `${Math.round(botW * 1000)} × ${Math.round(botD * 1000)} × ${Math.round(pedT * 1000)} mm`,
    shelfMatName
  );
  coverGroup.add(coverBottom);

  const coverShape = new THREE.Shape();
  coverShape.moveTo(-coverW / 2, -coverD / 2);
  coverShape.lineTo(coverW / 2, -coverD / 2);
  coverShape.lineTo(coverW / 2, coverD / 2);
  coverShape.lineTo(-coverW / 2, coverD / 2);
  coverShape.closePath();
  if (config.includeDogHoles && sawCoverDogHolePoints.length > 0) {
    for (const dh of sawCoverDogHolePoints) {
      const lx = dh.x - cutCenterX;
      const lz = dh.z - cutCenterZ;
      if (Math.abs(lx) + dh.r + 0.01 <= coverW / 2 && Math.abs(lz) + dh.r + 0.01 <= coverD / 2) {
        const hp = new THREE.Path();
        hp.absarc(lx, lz, dh.r, 0, Math.PI * 2, true);
        coverShape.holes.push(hp);
      }
    }
  }
  const coverGeo = new THREE.ExtrudeGeometry(coverShape, { depth: effTopTM, bevelEnabled: false, curveSegments: 14 });
  coverGeo.rotateX(Math.PI / 2);
  coverGeo.translate(0, effTopTM / 2, 0);
  const coverTop = new THREE.Mesh(coverGeo, ctx.makeTopMat());
  coverTop.position.set(cutCenterX, effTopTM / 2, cutCenterZ);
  ctx.tagPart(
    coverTop,
    'saw_cover_top',
    'Tampa de Fechamento (Recorte Reaproveitado da Serra)',
    'Tampo',
    `${Math.round(coverW * 1000)} × ${Math.round(coverD * 1000)} × ${dims.effectiveTopT} mm`,
    config.topMaterial
  );
  coverGroup.add(coverTop);

  const sawFrontEdge = new THREE.Mesh(
    new THREE.BoxGeometry(coverW, effTopTM, 0.0015),
    new THREE.MeshStandardMaterial({ color: '#c89b6e', roughness: 0.55, metalness: 0.04 })
  );
  sawFrontEdge.position.set(cutCenterX, effTopTM / 2, sz1 + 0.0008);
  ctx.tagHardware(sawFrontEdge, 'hw_edge_banding');
  coverGroup.add(sawFrontEdge);

  for (const sx of [-1, 1]) {
    const riser = new THREE.Mesh(new THREE.BoxGeometry(pedT, riserH, riserL), ctx.makeWoodMat(ctx.woodTexV));
    riser.position.set(sawCenterX + sx * (botW / 2 - pedT * 1.5), shelfTopY + pedT + riserH / 2, sawCenterZ - 0.01);
    ctx.tagPart(
      riser,
      'saw_cover_riser',
      'Lateral da Base de Fechamento (Serra de Bancada)',
      'Prateleira Inferior',
      `${Math.round(riserL * 1000)} × ${Math.round(riserH * 1000)} × ${Math.round(pedT * 1000)} mm`,
      shelfMatName
    );
    coverGroup.add(riser);
  }
  ctx.tableSawGroup.add(coverGroup);
}

/** Adiciona versão fixada na face externa da prateleira inferior quando recolhida na parede (t <= topRemoveEnd). */
export function buildStowedCoverOnShelf(
  ctx: SceneBuildContext,
  opts: {
    cx: number;
    cz: number;
    botW: number;
    botD: number;
    riserH: number;
    riserL: number;
    coverW: number;
    coverD: number;
    holes: Array<{ x: number; z: number; r: number }>;
    cutCenterX: number;
    cutCenterZ: number;
    labelPrefix: string;
  }
): void {
  const { config, dims } = ctx.model;
  const effTopTM = dims.effectiveTopT / 1000;
  const pedT = config.shelfThicknessMm / 1000;
  const shelfT = pedT;
  const { cx, cz, botW, botD, riserH, riserL, coverW, coverD, holes, cutCenterX, cutCenterZ, labelPrefix } = opts;
  const shelfMatName = ctx.model.parts.find((p) => p.key === 'lower_shelf')?.material ?? 'Compensado Naval';

  const grp = new THREE.Group();
  grp.userData.stowedCover = true;

  // Em lowerShelfGroup (rotation=0 quando recolhido na parede), -Y aponta para fora da bancada
  const bot = new THREE.Mesh(new THREE.BoxGeometry(botW, pedT, botD), ctx.makeWoodMat(ctx.woodTexH));
  bot.position.set(cx, -shelfT / 2 - pedT / 2, -cz);
  ctx.tagPart(bot, `${labelPrefix}_stowed_bot`, 'Base Inferior do Fechamento (Recolhida)', 'Prateleira Inferior', `${Math.round(botW * 1000)} × ${Math.round(botD * 1000)} × ${Math.round(pedT * 1000)} mm`, shelfMatName);
  grp.add(bot);

  for (const sx of [-1, 1]) {
    const riser = new THREE.Mesh(new THREE.BoxGeometry(pedT, riserH, riserL), ctx.makeWoodMat(ctx.woodTexV));
    riser.position.set(cx + sx * (botW / 2 - pedT * 1.5), -shelfT / 2 - pedT - riserH / 2, -cz);
    ctx.tagPart(riser, `${labelPrefix}_stowed_riser`, 'Lateral da Base de Fechamento (Recolhida)', 'Prateleira Inferior', `${Math.round(riserL * 1000)} × ${Math.round(riserH * 1000)} × ${Math.round(pedT * 1000)} mm`, shelfMatName);
    grp.add(riser);
  }

  const shape = new THREE.Shape();
  shape.moveTo(-coverW / 2, -coverD / 2);
  shape.lineTo(coverW / 2, -coverD / 2);
  shape.lineTo(coverW / 2, coverD / 2);
  shape.lineTo(-coverW / 2, coverD / 2);
  shape.closePath();
  if (config.includeDogHoles && holes.length > 0) {
    for (const dh of holes) {
      const lx = dh.x - cutCenterX;
      const lz = dh.z - cutCenterZ;
      if (Math.abs(lx) + dh.r + 0.01 <= coverW / 2 && Math.abs(lz) + dh.r + 0.01 <= coverD / 2) {
        const hp = new THREE.Path();
        hp.absarc(lx, lz, dh.r, 0, Math.PI * 2, true);
        shape.holes.push(hp);
      }
    }
  }
  const topGeo = new THREE.ExtrudeGeometry(shape, { depth: effTopTM, bevelEnabled: false, curveSegments: 14 });
  topGeo.rotateX(Math.PI / 2);
  topGeo.translate(0, effTopTM / 2, 0);
  const top = new THREE.Mesh(topGeo, ctx.makeTopMat());
  top.position.set(cx, -shelfT / 2 - pedT - riserH - effTopTM / 2, -cz);
  ctx.tagPart(top, `${labelPrefix}_stowed_top`, 'Tampa de Fechamento (Presa na Prateleira)', 'Tampo', `${Math.round(coverW * 1000)} × ${Math.round(coverD * 1000)} × ${dims.effectiveTopT} mm`, config.topMaterial);
  grp.add(top);

  ctx.lowerShelfGroup.add(grp);
}
