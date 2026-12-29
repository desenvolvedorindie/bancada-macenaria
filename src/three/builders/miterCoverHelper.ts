import * as THREE from 'three';
import type { SceneBuildContext } from './sceneBuildTypes';
import type { TopLayoutData } from './topLayoutComputed';

function addCoverTopWithTracksAndHoles(
  ctx: SceneBuildContext,
  layout: TopLayoutData,
  targetGroup: THREE.Group,
  opts: {
    x0: number;
    x1: number;
    z0: number;
    z1: number;
    effTopTM: number;
    holes: Array<{ x: number; z: number; r: number }>;
    partKey: string;
    label: string;
    dimLabel: string;
  }
): void {
  const { config } = ctx.model;
  const { x0, x1, z0, z1, effTopTM, holes, partKey, label, dimLabel } = opts;
  const cutCenterX = (x0 + x1) / 2;
  const cutCenterZ = (z0 + z1) / 2;
  const coverW = Math.max(0.12, x1 - x0);
  const coverD = Math.max(0.12, z1 - z0);
  const coverMatTop = ctx.makeTopMat();

  const grooveRects: Array<[number, number, number, number]> = [];
  if (config.includeTTrack) {
    const showBack = !layout.isZoned || !layout.hasMiterCutout || !layout.miterIsRot90;
    const hLines: number[] = [];
    if (showBack) hLines.push(layout.tTrackBackZ);
    if (layout.hasFrontLine) hLines.push(layout.tTrackFrontZ);
    if (layout.tTrackLayout === 'double_long') hLines.push(layout.tTrackMidZ);
    for (const gz of hLines) {
      if (gz + 0.0095 > z0 + 0.001 && gz - 0.0095 < z1 - 0.001) {
        grooveRects.push([x0, x1, Math.max(z0, gz - 0.0095), Math.min(z1, gz + 0.0095)]);
      }
    }
    const vLines: Array<{ x: number; zA: number; zB: number }> = [];
    if (layout.isZoned) {
      for (const tr of layout.zonedTransTracks) vLines.push({ x: tr.x, zA: tr.z0, zB: tr.z1 });
    } else if (layout.isLShape) {
      for (const sx of [layout.transLeftX, layout.transRightX]) {
        vLines.push({ x: sx, zA: layout.tTrackBackZ - 0.0095, zB: layout.tTrackFrontZ + 0.0095 });
      }
    }
    for (const vl of vLines) {
      if (vl.x + 0.0095 > x0 + 0.001 && vl.x - 0.0095 < x1 - 0.001 && vl.zB > z0 + 0.001 && vl.zA < z1 - 0.001) {
        grooveRects.push([Math.max(x0, vl.x - 0.0095), Math.min(x1, vl.x + 0.0095), Math.max(z0, vl.zA), Math.min(z1, vl.zB)]);
      }
    }
  }

  const dadoDepth = grooveRects.length > 0 ? Math.min(0.0095, Math.max(0.002, effTopTM - 0.005)) : 0;
  const baseH = effTopTM - dadoDepth;

  const extrudeCell = (cx0: number, cx1: number, cz0: number, cz1: number, h: number, yPos: number) => {
    const cw = cx1 - cx0;
    const cd = cz1 - cz0;
    if (cw < 0.002 || cd < 0.002) return;
    const ccx = (cx0 + cx1) / 2;
    const ccz = (cz0 + cz1) / 2;
    const s = new THREE.Shape();
    s.moveTo(-cw / 2, -cd / 2);
    s.lineTo(cw / 2, -cd / 2);
    s.lineTo(cw / 2, cd / 2);
    s.lineTo(-cw / 2, cd / 2);
    s.closePath();
    if (config.includeDogHoles && holes.length > 0) {
      for (const dh of holes) {
        const lx = dh.x - ccx;
        const lz = dh.z - ccz;
        if (Math.abs(lx) + dh.r <= cw / 2 && Math.abs(lz) + dh.r <= cd / 2) {
          const hp = new THREE.Path();
          hp.absarc(lx, lz, dh.r, 0, Math.PI * 2, true);
          s.holes.push(hp);
        }
      }
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 14 });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, h / 2, 0);
    const mesh = new THREE.Mesh(geo, coverMatTop);
    mesh.position.set(ccx, yPos, ccz);
    ctx.tagPart(mesh, partKey, label, 'Tampo', dimLabel, config.topMaterial);
    targetGroup.add(mesh);
  };

  extrudeCell(cutCenterX - coverW / 2, cutCenterX + coverW / 2, cutCenterZ - coverD / 2, cutCenterZ + coverD / 2, baseH, baseH / 2);

  if (dadoDepth > 0.001) {
    let cells: Array<[number, number, number, number]> = [[x0, x1, z0, z1]];
    for (const [rx0, rx1, rz0, rz1] of grooveRects) {
      const next: Array<[number, number, number, number]> = [];
      for (const [ax0, ax1, az0, az1] of cells) {
        if (rx1 <= ax0 + 0.0005 || rx0 >= ax1 - 0.0005 || rz1 <= az0 + 0.0005 || rz0 >= az1 - 0.0005) {
          next.push([ax0, ax1, az0, az1]);
        } else {
          if (rx0 - ax0 > 0.002) next.push([ax0, rx0, az0, az1]);
          if (ax1 - rx1 > 0.002) next.push([rx1, ax1, az0, az1]);
          const midX0 = Math.max(ax0, rx0);
          const midX1 = Math.min(ax1, rx1);
          if (midX1 - midX0 > 0.002) {
            if (rz0 - az0 > 0.002) next.push([midX0, midX1, az0, rz0]);
            if (az1 - rz1 > 0.002) next.push([midX0, midX1, rz1, az1]);
          }
        }
      }
      cells = next;
    }
    const dadoY = baseH + dadoDepth / 2;
    for (const [cx0, cx1, cz0, cz1] of cells) {
      extrudeCell(cx0, cx1, cz0, cz1, dadoDepth, dadoY);
    }
  }
}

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

  addCoverTopWithTracksAndHoles(ctx, layout, coverGroup, {
    x0,
    x1,
    z0,
    z1,
    effTopTM,
    holes: miterCoverDogHolePoints,
    partKey: 'miter_cover_top',
    label: 'Tampa de Fechamento (Recorte Reaproveitado do Tampo)',
    dimLabel: `${Math.round(coverW * 1000)} × ${Math.round(coverD * 1000)} × ${dims.effectiveTopT} mm`
  });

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

  addCoverTopWithTracksAndHoles(ctx, layout, coverGroup, {
    x0: sx0,
    x1: sx1,
    z0: sz0,
    z1: sz1,
    effTopTM,
    holes: sawCoverDogHolePoints,
    partKey: 'saw_cover_top',
    label: 'Tampa de Fechamento (Recorte Reaproveitado da Serra)',
    dimLabel: `${Math.round(coverW * 1000)} × ${Math.round(coverD * 1000)} × ${dims.effectiveTopT} mm`
  });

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
      if (Math.abs(lx) + dh.r <= coverW / 2 && Math.abs(lz) + dh.r <= coverD / 2) {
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
