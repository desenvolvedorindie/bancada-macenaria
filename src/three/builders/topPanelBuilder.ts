import * as THREE from 'three';
import type { SceneBuildContext } from './sceneBuildTypes';
import type { TopLayoutData } from './topLayoutComputed';

export function buildTopPanelSection(ctx: SceneBuildContext, layout: TopLayoutData) {
  const { config, dims } = ctx.model;
  const {
    L, D, ovM, isBackOnlyOverhang,
    hasSawCutout, cutMinX, cutMaxX, cutMinZ, cutMaxZ,
    hasRouterCutout, routerRecessDepth, rMinX, rMaxX, rMinZ, rMaxZ,
    rHoleMinX, rHoleMaxX, rHoleMinZ, rHoleMaxZ,
    hasMiterCutout, miterIsRot90, mCutMinX, mCutMaxX, mCutMinZ, mCutMaxZ,
    miterOpenBack, miterOpenFront, miterOpenLeft, miterOpenRight, miterAnyEdgeOpen,
    tTrackLayout, isZoned, isLShape, tTrackBackZ, tTrackMidZ, tTrackFrontZ,
    hasFrontLine, transLeftX, transRightX, zonedTransTracks, dogHolePoints
  } = layout;

  const layers = config.doubleTop ? 2 : 1;
  const secondTopMm = config.doubleTop ? (config.secondTopThicknessMm ?? config.topThicknessMm) : 0;
  const layerThicknessesMm = config.doubleTop ? [secondTopMm, config.topThicknessMm] : [config.topThicknessMm];
  const layerHeightsM = layerThicknessesMm.map((t) => t / 1000);
  let cumTopY = 0;

  const addRectHole = (shape: THREE.Shape, x0: number, x1: number, z0: number, z1: number) => {
    const hp = new THREE.Path();
    hp.moveTo(x0, z0);
    hp.lineTo(x0, z1);
    hp.lineTo(x1, z1);
    hp.lineTo(x1, z0);
    hp.closePath();
    shape.holes.push(hp);
  };

  for (let i = 0; i < layers; i++) {
    const layerH = layerHeightsM[i];
    const layerY = cumTopY + layerH / 2;
    const topKey =
      config.doubleTop && i === 0 && secondTopMm !== config.topThicknessMm ? 'top_panel_2' : 'top_panel';
    const topLabel = config.doubleTop
      ? i === 0
        ? 'Tampo Principal (Camada Inferior)'
        : 'Tampo Principal (Camada Superior)'
      : 'Tampo Principal';
    const topDim = config.doubleTop
      ? `${config.tableLengthMm} × ${config.tableDepthMm} × ${layerThicknessesMm[i]} mm (Total: ${config.topThicknessMm} + ${secondTopMm} = ${dims.effectiveTopT} mm)`
      : `${config.tableLengthMm} × ${config.tableDepthMm} × ${layerThicknessesMm[i]} mm`;

    const baseCornerR = Math.min(0.025, L * 0.45, D * 0.45);
    const backCornerR = ovM <= 0 ? 0 : isBackOnlyOverhang ? Math.min(baseCornerR, ovM) : baseCornerR;
    const frontCornerR = isBackOnlyOverhang || ovM <= 0 ? 0 : baseCornerR;
    const topShape = new THREE.Shape();
    topShape.moveTo(-L / 2 + backCornerR, -D / 2);
    if (miterOpenBack) {
      const bx0 = Math.max(-L / 2 + backCornerR, mCutMinX);
      const bx1 = Math.min(L / 2 - backCornerR, mCutMaxX);
      topShape.lineTo(bx0, -D / 2);
      topShape.lineTo(bx0, mCutMaxZ);
      topShape.lineTo(bx1, mCutMaxZ);
      topShape.lineTo(bx1, -D / 2);
    }
    topShape.lineTo(L / 2 - backCornerR, -D / 2);
    if (backCornerR > 0) {
      topShape.absarc(L / 2 - backCornerR, -D / 2 + backCornerR, backCornerR, -Math.PI / 2, 0, false);
    }
    if (miterOpenRight) {
      const rz0 = Math.max(-D / 2 + backCornerR, mCutMinZ);
      const rz1 = Math.min(D / 2 - frontCornerR, mCutMaxZ);
      topShape.lineTo(L / 2, rz0);
      topShape.lineTo(mCutMinX, rz0);
      topShape.lineTo(mCutMinX, rz1);
      topShape.lineTo(L / 2, rz1);
    }
    topShape.lineTo(L / 2, D / 2 - frontCornerR);
    if (frontCornerR > 0) {
      topShape.absarc(L / 2 - frontCornerR, D / 2 - frontCornerR, frontCornerR, 0, Math.PI / 2, false);
    }
    const frontNotches: Array<{ minX: number; maxX: number; minZ: number }> = [];
    if (hasSawCutout) {
      frontNotches.push({ minX: cutMinX, maxX: cutMaxX, minZ: cutMinZ });
    }
    if (miterOpenFront) {
      frontNotches.push({
        minX: Math.max(-L / 2 + frontCornerR, mCutMinX),
        maxX: Math.min(L / 2 - frontCornerR, mCutMaxX),
        minZ: mCutMinZ
      });
    }
    frontNotches.sort((a, b) => b.maxX - a.maxX);
    for (const n of frontNotches) {
      topShape.lineTo(n.maxX, D / 2);
      topShape.lineTo(n.maxX, n.minZ);
      topShape.lineTo(n.minX, n.minZ);
      topShape.lineTo(n.minX, D / 2);
    }
    topShape.lineTo(-L / 2 + frontCornerR, D / 2);
    if (frontCornerR > 0) {
      topShape.absarc(-L / 2 + frontCornerR, D / 2 - frontCornerR, frontCornerR, Math.PI / 2, Math.PI, false);
    }
    if (miterOpenLeft) {
      const lz0 = Math.max(-D / 2 + backCornerR, mCutMinZ);
      const lz1 = Math.min(D / 2 - frontCornerR, mCutMaxZ);
      topShape.lineTo(-L / 2, lz1);
      topShape.lineTo(mCutMaxX, lz1);
      topShape.lineTo(mCutMaxX, lz0);
      topShape.lineTo(-L / 2, lz0);
    }
    topShape.lineTo(-L / 2, -D / 2 + backCornerR);
    if (backCornerR > 0) {
      topShape.absarc(-L / 2 + backCornerR, -D / 2 + backCornerR, backCornerR, Math.PI, Math.PI * 1.5, false);
    }

    const addCutoutHolesToShape = (shape: THREE.Shape, xMin: number, xMax: number, zMin: number, zMax: number) => {
      const eps = 0.0005;
      for (const hole of dogHolePoints) {
        if (
          hole.x - hole.r >= xMin - eps &&
          hole.x + hole.r <= xMax + eps &&
          hole.z - hole.r >= zMin - eps &&
          hole.z + hole.r <= zMax + eps
        ) {
          const maxR = Math.min(
            hole.r,
            Math.max(0.001, hole.x - xMin - 0.0002),
            Math.max(0.001, xMax - hole.x - 0.0002),
            Math.max(0.001, hole.z - zMin - 0.0002),
            Math.max(0.001, zMax - hole.z - 0.0002)
          );
          const hp = new THREE.Path();
          hp.absarc(hole.x, hole.z, maxR, 0, Math.PI * 2, true);
          shape.holes.push(hp);
        }
      }
    };

    const topHasCarvedTracks = Boolean(config.includeTTrack) && i === layers - 1;
    const topDadoDepth = topHasCarvedTracks ? Math.min(0.0095, Math.max(0.002, layerH - 0.005)) : 0;
    const baseLayerH = layerH - topDadoDepth;

    if (hasRouterCutout) {
      if (i === layers - 1) addRectHole(topShape, rMinX, rMaxX, rMinZ, rMaxZ);
      else addRectHole(topShape, rHoleMinX, rHoleMaxX, rHoleMinZ, rHoleMaxZ);
    }
    if (hasMiterCutout && !miterAnyEdgeOpen) {
      addRectHole(topShape, mCutMinX, mCutMaxX, mCutMinZ, mCutMaxZ);
    }
    addCutoutHolesToShape(topShape, -L / 2, L / 2, -D / 2, D / 2);

    const topGeom = new THREE.ExtrudeGeometry(topShape, {
      depth: baseLayerH,
      bevelEnabled: false,
      curveSegments: 10
    });
    topGeom.rotateX(Math.PI / 2);
    topGeom.translate(0, baseLayerH / 2, 0);

    const topMesh = new THREE.Mesh(topGeom, ctx.makeTopMat());
    topMesh.position.set(0, layerY - topDadoDepth / 2, 0);
    ctx.tagPart(topMesh, topKey, topLabel, 'Tampo', topDim, config.topMaterial);
    if (config.doubleTop && i === 1) ctx.registerExplode(topMesh, 0, 0.09, 0);
    ctx.topGroup.add(topMesh);

    if (topHasCarvedTracks && topDadoDepth > 0.001) {
      const longGroovesZ: number[] = [];
      const showBackGroove = !isZoned || !hasMiterCutout || !miterIsRot90;
      if (showBackGroove) longGroovesZ.push(tTrackBackZ);
      if (hasFrontLine) longGroovesZ.push(tTrackFrontZ);
      if (tTrackLayout === 'double_long') longGroovesZ.push(tTrackMidZ);
      longGroovesZ.sort((a, b) => a - b);

      const filterGrooveRangeZ = (xPos: number, z0: number, z1: number): Array<[number, number]> => {
        let segs: Array<[number, number]> = [[z0, z1]];
        const sub = (minO: number, maxO: number) => {
          const out: Array<[number, number]> = [];
          for (const [a, b] of segs) {
            if (maxO <= a || minO >= b) out.push([a, b]);
            else {
              if (minO - a >= 0.01) out.push([a, minO]);
              if (b - maxO >= 0.01) out.push([maxO, b]);
            }
          }
          segs = out;
        };
        if (hasSawCutout && xPos >= cutMinX - 0.035 && xPos <= cutMaxX + 0.035) sub(cutMinZ - 0.045, cutMaxZ + 0.045);
        if (hasRouterCutout && xPos >= rMinX - 0.035 && xPos <= rMaxX + 0.035) sub(rMinZ, rMaxZ);
        if (hasMiterCutout && xPos >= mCutMinX - 0.035 && xPos <= mCutMaxX + 0.035) sub(mCutMinZ - 0.035, mCutMaxZ + 0.035);
        return segs.filter(([a, b]) => b - a >= 0.04);
      };

      const transGrooves: Array<{ x: number; z0: number; z1: number }> = [];
      if (isZoned) {
        for (const tr of zonedTransTracks) {
          for (const [sz0, sz1] of filterGrooveRangeZ(tr.x, tr.z0, tr.z1)) {
            transGrooves.push({ x: tr.x, z0: sz0, z1: sz1 });
          }
        }
        // Inclui a fresagem das junções de 100 mm nos cruzamentos com os trilhos longitudinais
        for (const gz of longGroovesZ) {
          const xsAtCross = new Set<number>();
          for (const tg of transGrooves) {
            if (Math.abs(tg.z1 - (gz - 0.05)) < 0.008 || Math.abs(tg.z0 - (gz + 0.05)) < 0.008) {
              xsAtCross.add(tg.x);
            }
          }
          for (const tx of xsAtCross) {
            for (const [sz0, sz1] of filterGrooveRangeZ(tx, gz - 0.05, gz + 0.05)) {
              transGrooves.push({ x: tx, z0: sz0, z1: sz1 });
            }
          }
        }
      } else if (isLShape) {
        for (const sx of [transLeftX, transRightX]) {
          const miterBlocksSide =
            hasMiterCutout &&
            ((sx < 0 && miterOpenLeft) || (sx > 0 && miterOpenRight) || Math.abs((mCutMinX + mCutMaxX) / 2 - sx) < 0.55);
          if (!miterBlocksSide) {
            for (const [sz0, sz1] of filterGrooveRangeZ(sx, tTrackBackZ - 0.0095, tTrackFrontZ + 0.0095)) {
              transGrooves.push({ x: sx, z0: sz0, z1: sz1 });
            }
          }
        }
      }

      const cutRects: Array<[number, number, number, number]> = [];
      if (hasSawCutout) cutRects.push([cutMinX, cutMaxX, cutMinZ, cutMaxZ]);
      if (hasRouterCutout) cutRects.push([rMinX, rMaxX, rMinZ, rMaxZ]);
      if (hasMiterCutout) cutRects.push([mCutMinX, mCutMaxX, mCutMinZ, mCutMaxZ]);

      const subtractRect2D = (rects: Array<[number, number, number, number]>, rx0: number, rx1: number, rz0: number, rz1: number) => {
        const out: Array<[number, number, number, number]> = [];
        for (const [ax0, ax1, az0, az1] of rects) {
          if (rx1 <= ax0 + 0.0005 || rx0 >= ax1 - 0.0005 || rz1 <= az0 + 0.0005 || rz0 >= az1 - 0.0005) {
            out.push([ax0, ax1, az0, az1]);
          } else {
            if (rx0 - ax0 > 0.002) out.push([ax0, rx0, az0, az1]);
            if (ax1 - rx1 > 0.002) out.push([rx1, ax1, az0, az1]);
            const midX0 = Math.max(ax0, rx0);
            const midX1 = Math.min(ax1, rx1);
            if (midX1 - midX0 > 0.002) {
              if (rz0 - az0 > 0.002) out.push([midX0, midX1, az0, rz0]);
              if (az1 - rz1 > 0.002) out.push([midX0, midX1, rz1, az1]);
            }
          }
        }
        return out;
      };

      const dadoLayerY = layerY + (layerH - topDadoDepth) / 2;
      let cells: Array<[number, number, number, number]> = [[-L / 2, L / 2, -D / 2, D / 2]];
      for (const [cx0, cx1, cz0, cz1] of cutRects) {
        cells = subtractRect2D(cells, cx0, cx1, cz0, cz1);
      }
      for (const gz of longGroovesZ) {
        for (const [gx0, gx1] of layout.filterTrackX(gz, [[layout.tTrackLeftBound, layout.tTrackRightBound]])) {
          cells = subtractRect2D(cells, gx0, gx1, gz - 0.0095, gz + 0.0095);
        }
      }
      for (const tr of transGrooves) {
        cells = subtractRect2D(cells, tr.x - 0.0095, tr.x + 0.0095, tr.z0, tr.z1);
      }
      for (const [sx0, sx1, sz0, sz1] of cells) {
          const s = new THREE.Shape();
          const rTL = Math.abs(sx0 - (-L / 2)) < 0.001 && Math.abs(sz0 - (-D / 2)) < 0.001 ? backCornerR : 0;
          const rTR = Math.abs(sx1 - L / 2) < 0.001 && Math.abs(sz0 - (-D / 2)) < 0.001 ? backCornerR : 0;
          const rBR = Math.abs(sx1 - L / 2) < 0.001 && Math.abs(sz1 - D / 2) < 0.001 ? frontCornerR : 0;
          const rBL = Math.abs(sx0 - (-L / 2)) < 0.001 && Math.abs(sz1 - D / 2) < 0.001 ? frontCornerR : 0;
          s.moveTo(sx0 + rTL, sz0);
          s.lineTo(sx1 - rTR, sz0);
          if (rTR > 0) s.absarc(sx1 - rTR, sz0 + rTR, rTR, -Math.PI / 2, 0, false);
          s.lineTo(sx1, sz1 - rBR);
          if (rBR > 0) s.absarc(sx1 - rBR, sz1 - rBR, rBR, 0, Math.PI / 2, false);
          s.lineTo(sx0 + rBL, sz1);
          if (rBL > 0) s.absarc(sx0 + rBL, sz1 - rBL, rBL, Math.PI / 2, Math.PI, false);
          s.lineTo(sx0, sz0 + rTL);
          if (rTL > 0) s.absarc(sx0 + rTL, sz0 + rTL, rTL, Math.PI, Math.PI * 1.5, false);
          addCutoutHolesToShape(s, sx0, sx1, sz0, sz1);

          const cellGeom = new THREE.ExtrudeGeometry(s, { depth: topDadoDepth, bevelEnabled: false, curveSegments: 10 });
          cellGeom.rotateX(Math.PI / 2);
          cellGeom.translate(0, topDadoDepth / 2, 0);
          const cellMesh = new THREE.Mesh(cellGeom, ctx.makeTopMat());
          cellMesh.position.set(0, dadoLayerY, 0);
          ctx.tagPart(cellMesh, topKey, topLabel, 'Tampo', topDim, config.topMaterial);
          if (config.doubleTop && i === 1) ctx.registerExplode(cellMesh, 0, 0.09, 0);
          ctx.topGroup.add(cellMesh);
        }
    }

    if (hasRouterCutout && i === layers - 1) {
      const rimH = Math.max(0.003, layerH - routerRecessDepth);
      const rimShape = new THREE.Shape();
      rimShape.moveTo(rMinX, rMinZ);
      rimShape.lineTo(rMaxX, rMinZ);
      rimShape.lineTo(rMaxX, rMaxZ);
      rimShape.lineTo(rMinX, rMaxZ);
      rimShape.closePath();
      addRectHole(rimShape, rHoleMinX, rHoleMaxX, rHoleMinZ, rHoleMaxZ);

      const rimGeom = new THREE.ExtrudeGeometry(rimShape, { depth: rimH, bevelEnabled: false });
      rimGeom.rotateX(Math.PI / 2);
      rimGeom.translate(0, rimH / 2, 0);
      const rimMesh = new THREE.Mesh(rimGeom, ctx.makeTopMat());
      rimMesh.position.set(0, cumTopY + rimH / 2, 0);
      ctx.tagPart(rimMesh, topKey, topLabel, 'Tampo', topDim, config.topMaterial);
      ctx.topGroup.add(rimMesh);
    }

    cumTopY += layerH;
  }

  // Fita de borda nas faces aparentes (frente e laterais) e Fita UHMW atrás do tampo (partidas nos recortes abertos)
  const edgeMat = new THREE.MeshStandardMaterial({ color: '#c89b6e', roughness: 0.55, metalness: 0.04 });
  const uhmwMat = new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.2, metalness: 0.05 });
  const totalTopH = cumTopY;

  const subtractSpan = (segs: Array<[number, number]>, a: number, b: number): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (const [s0, s1] of segs) {
      if (b <= s0 || a >= s1) {
        out.push([s0, s1]);
      } else {
        if (a > s0 + 0.002) out.push([s0, a]);
        if (b < s1 - 0.002) out.push([b, s1]);
      }
    }
    return out;
  };

  const grooveMouthH = config.includeTTrack ? Math.max(0.004, totalTopH - 0.0095) : totalTopH;
  const frontGroovesX: number[] = [];
  const backGroovesX: number[] = [];
  const sideGroovesZ: number[] = [];
  if (config.includeTTrack) {
    const showBackG = !isZoned || !hasMiterCutout || !miterIsRot90;
    if (!isLShape) {
      if (showBackG) sideGroovesZ.push(tTrackBackZ);
      if (hasFrontLine) sideGroovesZ.push(tTrackFrontZ);
      if (tTrackLayout === 'double_long') sideGroovesZ.push(tTrackMidZ);
    }
    if (isZoned) {
      for (const tr of zonedTransTracks) {
        if (tr.z0 <= -D / 2 + 0.01) backGroovesX.push(tr.x);
        if (tr.z1 >= D / 2 - 0.01) frontGroovesX.push(tr.x);
      }
    }
  }

  const edgeBaseCornerR = Math.min(0.025, L * 0.45, D * 0.45);
  const edgeBackCornerR = ovM <= 0 ? 0 : isBackOnlyOverhang ? Math.min(edgeBaseCornerR, ovM) : edgeBaseCornerR;
  const edgeFrontCornerR = isBackOnlyOverhang || ovM <= 0 ? 0 : edgeBaseCornerR;

  let frontSegs: Array<[number, number]> = [[-L / 2 + edgeFrontCornerR, L / 2 - edgeFrontCornerR]];
  if (hasSawCutout) frontSegs = subtractSpan(frontSegs, cutMinX, cutMaxX);
  if (hasMiterCutout && miterOpenFront) frontSegs = subtractSpan(frontSegs, mCutMinX, mCutMaxX);
  for (const gx of frontGroovesX) {
    frontSegs = subtractSpan(frontSegs, gx - 0.0095, gx + 0.0095);
    const mouthEdge = new THREE.Mesh(new THREE.BoxGeometry(0.019, grooveMouthH, 0.0015), edgeMat);
    mouthEdge.position.set(gx, grooveMouthH / 2, D / 2 + 0.0008);
    ctx.tagHardware(mouthEdge, 'hw_edge_banding');
    ctx.topGroup.add(mouthEdge);
  }
  for (const [x0, x1] of frontSegs) {
    const segW = x1 - x0;
    const frontEdge = new THREE.Mesh(new THREE.BoxGeometry(segW, totalTopH, 0.0015), edgeMat);
    frontEdge.position.set((x0 + x1) / 2, totalTopH / 2, D / 2 + 0.0008);
    ctx.tagHardware(frontEdge, 'hw_edge_banding');
    ctx.topGroup.add(frontEdge);
  }

  for (const sx of [-1, 1]) {
    let sideSegs: Array<[number, number]> = [[-D / 2 + edgeBackCornerR, D / 2 - edgeFrontCornerR]];
    if (hasMiterCutout && ((sx < 0 && miterOpenLeft) || (sx > 0 && miterOpenRight))) {
      sideSegs = subtractSpan(sideSegs, mCutMinZ, mCutMaxZ);
    }
    for (const gz of sideGroovesZ) {
      sideSegs = subtractSpan(sideSegs, gz - 0.0095, gz + 0.0095);
      const mouthEdge = new THREE.Mesh(new THREE.BoxGeometry(0.0015, grooveMouthH, 0.019), edgeMat);
      mouthEdge.position.set(sx * (L / 2 + 0.0008), grooveMouthH / 2, gz);
      ctx.tagHardware(mouthEdge, 'hw_edge_banding');
      ctx.topGroup.add(mouthEdge);
    }
    for (const [z0, z1] of sideSegs) {
      const sideEdge = new THREE.Mesh(new THREE.BoxGeometry(0.0015, totalTopH, z1 - z0), edgeMat);
      sideEdge.position.set(sx * (L / 2 + 0.0008), totalTopH / 2, (z0 + z1) / 2);
      ctx.tagHardware(sideEdge, 'hw_edge_banding');
      ctx.topGroup.add(sideEdge);
    }
  }

  let rearSegs: Array<[number, number]> = [[-L / 2 + edgeBackCornerR, L / 2 - edgeBackCornerR]];
  if (hasMiterCutout && miterOpenBack) rearSegs = subtractSpan(rearSegs, mCutMinX, mCutMaxX);
  for (const gx of backGroovesX) {
    rearSegs = subtractSpan(rearSegs, gx - 0.0095, gx + 0.0095);
  }
  for (const [x0, x1] of rearSegs) {
    const rearUhmw = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, Math.min(0.025, totalTopH), 0.002), uhmwMat);
    rearUhmw.position.set((x0 + x1) / 2, Math.min(0.0125, totalTopH / 2), -D / 2 - 0.001);
    ctx.tagHardware(rearUhmw, 'hw_uhmw_tape');
    ctx.topGroup.add(rearUhmw);
  }
}
