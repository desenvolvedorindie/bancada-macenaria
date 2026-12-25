import { BenchGeometryModel, DerivedDimensions, WorkbenchConfig } from '../types/workbench';
import { computeCenterRibXsMm, computeMiterCutoutBoundsMm } from './routerOptimizer';

export type MachiningCategory =
  | 'box'
  | 'dogHoles'
  | 'tTrack'
  | 'tableSaw'
  | 'router'
  | 'miterSaw'
  | 'pocketHoles'
  | 'wallHoles'
  | 'shelfCuts'
  | 'rounding';

export type MachiningShape2D =
  | {
    kind: 'circle';
    category: MachiningCategory;
    cx: number;
    cy: number;
    r: number;
    color: string;
    fill?: string;
    label?: string;
    sizeLabel?: string;
  }
  | {
    kind: 'rect';
    category: MachiningCategory;
    x: number;
    y: number;
    w: number;
    h: number;
    color: string;
    fill?: string;
    dashed?: boolean;
    label?: string;
    sizeLabel?: string;
    cutLengthMm?: number;
  }
  | {
    kind: 'cornerArc';
    category: MachiningCategory;
    corner: 'tl' | 'tr' | 'bl' | 'br';
    r: number;
    origL: number;
    origW: number;
    color: string;
    label?: string;
    sizeLabel?: string;
  };

/**
 * Gera os furos, rasgos e recortes de usinagem em coordenadas locais da peça (mm),
 * considerando a orientação original (0..origLengthMm × 0..origWidthMm).
 */
export function computeFrontApronDogHoleXsMm(params: {
  innerFrameL: number;
  strT: number;
  strH?: number;
  dogR: number;
  frontDogYFromTop: number;
  latchOff: number;
  latchHoleYFromTop: number;
  apronNotches: Array<{ minRelX: number; maxRelX: number; depth: number }>;
}): number[] {
  const { innerFrameL, strT, strH, dogR, frontDogYFromTop, latchOff, latchHoleYFromTop, apronNotches } =
    params;
  const endMargin =
    innerFrameL > 2000 && innerFrameL <= 2300
      ? Math.max(65, (innerFrameL - 2000) / 2 + dogR)
      : 65;
  const usableHalf = Math.max(0, innerFrameL / 2 - endMargin);
  const spacing = 100;
  // Paginação simétrica a partir do centro (±50, ±150, ...), alinhada com a malha do tampo
  const count = Math.max(2, Math.floor((usableHalf - spacing / 2) / spacing) * 2 + 2);
  const startX = -((count - 1) * spacing) / 2;
  const centerBlocksDog = strT > 0 && (strH === undefined || strH > frontDogYFromTop - dogR - 6);
  const xs: number[] = [];

  for (let i = 0; i < count; i++) {
    const relX = startX + i * spacing;
    if (Math.abs(relX) > usableHalf + 1) continue;
    if (centerBlocksDog && Math.abs(relX) < strT / 2 + dogR + 4) continue;
    if (
      Math.hypot(relX - latchOff, frontDogYFromTop - latchHoleYFromTop) < dogR + 17.5 ||
      Math.hypot(relX + latchOff, frontDogYFromTop - latchHoleYFromTop) < dogR + 17.5
    ) {
      continue;
    }
    const hitsNotch = apronNotches.some(
      (n) =>
        n.depth > frontDogYFromTop - dogR - 10 &&
        relX >= n.minRelX - dogR - 8 &&
        relX <= n.maxRelX + dogR + 8
    );
    if (hitsNotch) continue;
    xs.push(relX);
  }

  return xs;
}

export function getPieceMachining2D(
  pieceKey: string,
  instanceIndex: number,
  origL: number,
  origW: number,
  config: WorkbenchConfig,
  dims: DerivedDimensions
): MachiningShape2D[] {
  const shapes: MachiningShape2D[] = [];
  const ov = config.overhangMm;

  // 1. TAMPO (top_panel / top_panel_2)
  if (
    pieceKey === 'top_panel' ||
    pieceKey === 'top_panel_2' ||
    pieceKey === 'top_main' ||
    pieceKey === 'top_second'
  ) {
    const L = origL;
    const D = origW;
    const isBackOnlyOvTop = config.overhangMode === 'back_only';
    const baseCornerR = Math.min(25, L * 0.45, D * 0.45);
    const cornerR = ov <= 0 ? 0 : isBackOnlyOvTop ? Math.min(baseCornerR, ov) : baseCornerR;
    const roundCorners: Array<'tl' | 'tr' | 'bl' | 'br'> =
      ov <= 0 ? [] : isBackOnlyOvTop ? ['tl', 'tr'] : ['tl', 'tr', 'bl', 'br'];
    for (const corner of roundCorners) {
      shapes.push({
        kind: 'cornerArc',
        category: 'rounding',
        corner,
        r: cornerR,
        origL: L,
        origW: D,
        color: '#f97316',
        label: 'Arredondamento de Quina (Tampo)',
        sizeLabel: `Raio R ${Math.round(cornerR)} mm (${roundCorners.length} cantos)`
      });
    }
    // Quebra-quina traseiro discreto (R2–R3 mm) para giro sobre o batente preservando o apoio plano no barrote
    shapes.push({
      kind: 'rect',
      category: 'rounding',
      x: cornerR,
      y: 0,
      w: Math.max(20, L - 2 * cornerR),
      h: 3,
      color: '#f97316',
      fill: 'rgba(249, 115, 22, 0.22)',
      dashed: true,
      label: 'Quebra-Quina Traseiro (Apoio no Barrote)',
      sizeLabel: 'R2–R3 mm inf./sup. (preserva apoio plano sobre o barrote)'
    });
    const frameL = dims.frameL;
    const frameD = dims.frameD;
    const innerFrameD = dims.innerFrameD;
    const hingeAbsXTop = frameL / 2 - dims.apronT - dims.legW;

    const isBackOnlyOv = config.overhangMode === 'back_only';
    const sideOv = isBackOnlyOv ? 0 : ov;
    const frontOv = isBackOnlyOv ? 0 : ov;
    const frameOffsetZ = isBackOnlyOv ? ov / 2 : 0;

    // Demarcação onde passa a caixa estrutural sob o tampo (beiral + parede das longarinas/cabeceiras + travessa central)
    shapes.push({
      kind: 'rect',
      category: 'box',
      x: sideOv,
      y: ov,
      w: frameL,
      h: frameD,
      color: '#10b981',
      fill: 'none',
      dashed: true,
      label: 'Caixa Estrutural (Contorno Externo)',
      sizeLabel: `${Math.round(frameL)} × ${Math.round(frameD)} mm (${isBackOnlyOv ? `beiral traseiro ${ov} mm` : `beiral ${ov} mm`})`
    });
    shapes.push({
      kind: 'rect',
      category: 'box',
      x: sideOv + dims.apronT,
      y: ov + dims.apronT,
      w: dims.innerFrameL,
      h: dims.innerFrameD,
      color: '#10b981',
      fill: 'none',
      dashed: true,
      label: 'Caixa Estrutural (Contorno Interno)',
      sizeLabel: `${Math.round(dims.innerFrameL)} × ${Math.round(dims.innerFrameD)} mm (parede ${dims.apronT} mm)`
    });
    const ribXsMm = computeCenterRibXsMm(config, dims);
    for (const rx of ribXsMm) {
      shapes.push({
        kind: 'rect',
        category: 'box',
        x: L / 2 + rx - dims.strT / 2,
        y: ov + dims.apronT,
        w: dims.strT,
        h: dims.innerFrameD,
        color: '#10b981',
        fill: 'rgba(16, 185, 129, 0.08)',
        dashed: true,
        label: 'Travessa Divisória do Quadro (Caixa)',
        sizeLabel: `${dims.strT} × ${Math.round(dims.innerFrameD)} mm`
      });
    }
    const sawCutAlongX = 690;
    const sawCutAlongZ = 690;
    const sawMaxInnerHalfX = Math.max(sawCutAlongX / 2, hingeAbsXTop);
    const sawTotalSpanX = sawMaxInnerHalfX * 2;
    const maxInnerHalfX = Math.max(sawCutAlongX / 2, hingeAbsXTop - 55);
    const totalSpanX = maxInnerHalfX * 2;
    const hasSaw =
      Boolean(config.includeTableSaw) &&
      sawTotalSpanX >= sawCutAlongX &&
      innerFrameD >= sawCutAlongZ - (frontOv + dims.apronT);

    const maxSawTravel = Math.max(0, sawTotalSpanX - sawCutAlongX);
    const sawTravel =
      config.tableSawOffsetMm !== undefined
        ? Math.max(0, Math.min(maxSawTravel, config.tableSawOffsetMm))
        : maxSawTravel;
    const cutCenterX = L / 2 - sawMaxInnerHalfX + sawCutAlongX / 2 + sawTravel;
    const cutX0 = cutCenterX - sawCutAlongX / 2;
    const cutX1 = cutCenterX + sawCutAlongX / 2;
    const cutY0 = D - sawCutAlongZ;

    if (hasSaw) {
      shapes.push({
        kind: 'rect',
        category: 'tableSaw',
        x: Math.max(0, cutX0),
        y: Math.max(0, cutY0),
        w: Math.min(L, cutX1) - Math.max(0, cutX0),
        h: D - Math.max(0, cutY0),
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.22)',
        dashed: true,
        label: 'Recorte Bosch GTS 254',
        sizeLabel: `${Math.round(Math.min(L, cutX1) - Math.max(0, cutX0))} × ${Math.round(D - Math.max(0, cutY0))} mm (passante)`
      });
    }

    const isFnicelC8 = (config.routerKitId ?? 'plate_205x164') === 'fnicel_c8_240x200';
    const routerRotDeg = config.routerRotationDeg ?? 0;
    const routerIsRot90 = routerRotDeg === 90 || routerRotDeg === 270;
    const baseRouterW = isFnicelC8 ? 240 : 205;
    const baseRouterD = isFnicelC8 ? 200 : 164;
    const routerPlateW = routerIsRot90 ? baseRouterD : baseRouterW;
    const routerPlateD = routerIsRot90 ? baseRouterW : baseRouterD;
    const baseThroughW = isFnicelC8 ? 170 : 136;
    const baseThroughD = isFnicelC8 ? 140 : 136;
    const routerThroughW = routerIsRot90 ? baseThroughD : baseThroughW;
    const routerThroughD = routerIsRot90 ? baseThroughW : baseThroughD;
    const hasRouter =
      Boolean(config.includeRouterTable) &&
      totalSpanX >= routerPlateW &&
      innerFrameD >= routerPlateD + 20;
    const maxRouterX = Math.max(0, maxInnerHalfX * 2 - routerPlateW);
    const routerTravelX =
      config.routerOffsetXMm !== undefined
        ? Math.max(0, Math.min(maxRouterX, config.routerOffsetXMm))
        : maxRouterX * 0.15;
    const routerCX = L / 2 - maxInnerHalfX + routerPlateW / 2 + routerTravelX;

    const maxRouterZ = Math.max(0, innerFrameD - routerPlateD - 20);
    const routerTravelZ =
      config.routerOffsetZMm !== undefined
        ? Math.max(0, Math.min(maxRouterZ, config.routerOffsetZMm))
        : maxRouterZ * 0.5;
    const routerCY = D / 2 + frameOffsetZ - (innerFrameD / 2 - 10) + routerPlateD / 2 + routerTravelZ;

    if (hasRouter) {
      shapes.push({
        kind: 'rect',
        category: 'router',
        x: routerCX - routerPlateW / 2,
        y: routerCY - routerPlateD / 2,
        w: routerPlateW,
        h: routerPlateD,
        color: '#a855f7',
        fill: 'rgba(168, 85, 247, 0.2)',
        dashed: true,
        label: isFnicelC8 ? 'Rebaixo Placa FNICEL C8 240×200' : 'Rebaixo Tupia RT0700',
        sizeLabel: `${routerPlateW} × ${routerPlateD} mm (prof. 5 mm)`
      });
      shapes.push({
        kind: 'rect',
        category: 'router',
        x: routerCX - routerThroughW / 2,
        y: routerCY - routerThroughD / 2,
        w: routerThroughW,
        h: routerThroughD,
        color: '#c084fc',
        fill: 'rgba(192, 132, 252, 0.32)',
        label: isFnicelC8 ? 'Furo Passante Placa FNICEL C8' : 'Furo Passante Tupia RT0700',
        sizeLabel: `${routerThroughW} × ${routerThroughD} mm (passante)`
      });
    }

    const mbTop = computeMiterCutoutBoundsMm(config, dims);
    const miterRotDeg = mbTop.rotDeg;
    const miterIsRot90 = mbTop.isRot90;
    const hasMiter = mbTop.hasMiter;
    const mCutCX = L / 2 + mbTop.mCutCX;
    const mCutCY = D / 2 + mbTop.mCutCZ;
    const mCutX0 = L / 2 + mbTop.mCutMinX;
    const mCutX1 = L / 2 + mbTop.mCutMaxX;
    const mCutY0 = D / 2 + mbTop.mCutMinZ;
    const mCutY1 = D / 2 + mbTop.mCutMaxZ;
    const mCutDrawW = Math.min(L, mCutX1) - Math.max(0, mCutX0);
    const mCutDrawH = Math.min(D, mCutY1) - Math.max(0, mCutY0);

    if (hasMiter && mCutDrawW > 0 && mCutDrawH > 0) {
      shapes.push({
        kind: 'rect',
        category: 'miterSaw',
        x: Math.max(0, mCutX0),
        y: Math.max(0, mCutY0),
        w: mCutDrawW,
        h: mCutDrawH,
        color: '#3b82f6',
        fill: 'rgba(59, 130, 246, 0.22)',
        dashed: true,
        label: 'Rebaixo Serra de Esquadria Bosch 254 mm',
        sizeLabel: `${Math.round(mCutDrawW)} × ${Math.round(mCutDrawH)} mm (passante p/ apoio -100 mm)`
      });
    }

    const r = (config.dogHoleDiameterMm ?? 20) / 2;
    const dogMargin = config.dogHoleMarginMm ?? 55;
    const spacing = 100;
    const usableHalfX = Math.max(0, frameL / 2 - dims.apronT - r - dogMargin);
    const usableHalfY = Math.max(0, frameD / 2 - dims.apronT - r - dogMargin);
    const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
    const countY = Math.max(1, Math.floor((2 * usableHalfY) / spacing) + 1);
    const startX = L / 2 - ((countX - 1) * spacing) / 2;
    const startY = D / 2 + frameOffsetZ - ((countY - 1) * spacing) / 2;
    const lastY = startY + (countY - 1) * spacing;

    const tTrackLayout = config.tTrackLayout ?? 'double_long';
    const isZoned = tTrackLayout === 'zoned';
    const defaultBackY = countY >= 2 ? startY + spacing * 0.5 : ov + dims.apronT + 65;
    const miterRotRad = mbTop.rotRad;
    const mCenterX = L / 2 + mbTop.miterCenterX;
    const mCenterY = D / 2 + mbTop.miterCenterZ;
    const miterFenceX = mCenterX - Math.sin(miterRotRad) * 72;
    const miterFenceY = mCenterY - Math.cos(miterRotRad) * 72;
    const snapToMidY2D = (targetY: number) => {
      if (countY < 2) {
        return Math.max(ov + dims.apronT + 50, Math.min(D - frontOv - dims.apronT - 50, targetY));
      }
      const k = Math.max(0, Math.min(countY - 2, Math.round((targetY - startY) / spacing - 0.5)));
      return startY + (k + 0.5) * spacing;
    };
    const snapToMidX2D = (targetX: number) => {
      if (countX < 2) {
        return Math.max(sideOv + dims.apronT + 50, Math.min(L - sideOv - dims.apronT - 50, targetX));
      }
      const k = Math.max(0, Math.min(countX - 2, Math.round((targetX - startX) / spacing - 0.5)));
      return startX + (k + 0.5) * spacing;
    };
    const tTrackBackY = defaultBackY;
    const miterVerticalFenceX =
      isZoned && hasMiter && miterIsRot90
        ? miterRotDeg === 270
          ? startX + spacing * 0.5
          : L - startX - spacing * 0.5
        : null;
    let tTrackMidY = countY >= 2 ? lastY - spacing * 0.5 : D - frontOv - dims.apronT - 65;
    if (hasSaw && countY >= 2) {
      let bestMidY = tTrackBackY + spacing;
      for (let iy = 0; iy < countY - 1; iy++) {
        const candMidY = startY + (iy + 0.5) * spacing;
        if (candMidY < cutY0 - 25) {
          bestMidY = candMidY;
        }
      }
      tTrackMidY = bestMidY;
    }
    const transRightX = countX >= 2 ? L - startX - spacing * 0.5 : L - sideOv - dims.apronT - 65;
    const transLeftX = L - transRightX;
    const cornerLen = 100;
    const cornerGap = 1;
    const isLShape = tTrackLayout === 'l_shape' && countX >= 2;
    const tTrackLeftX = isLShape ? transLeftX + cornerLen + cornerGap : 0;
    const tTrackRightX = isLShape ? transRightX - cornerLen - cornerGap : L;
    const tTrackFrontY = countY >= 2 ? lastY - spacing * 0.5 : D - frontOv - dims.apronT - 65;
    const hasFrontLine =
      config.includeTTrack &&
      !(tTrackLayout === 'double_long' && Math.abs(tTrackFrontY - tTrackMidY) < 40);
    const tTrackTransY0 = isLShape ? tTrackBackY + cornerLen + cornerGap : tTrackBackY + 45;
    const tTrackTransY1 = Math.max(
      tTrackTransY0 + 200,
      hasFrontLine
        ? tTrackFrontY - cornerLen - cornerGap
        : countY >= 2
          ? lastY - 20
          : D - frontOv - dims.apronT - 60
    );

    const zonedTransTracks: Array<{ x: number; y0: number; y1: number; label: string }> = [];
    if (isZoned) {
      if (hasRouter) {
        const snapLeftMid = (limitX: number) => {
          if (!config.includeDogHoles || countX < 2) return limitX;
          const k = Math.floor((limitX - startX) / spacing - 0.5);
          return startX + (k + 0.5) * spacing;
        };
        const snapRightMid = (limitX: number) => {
          if (!config.includeDogHoles || countX < 2) return limitX;
          const k = Math.ceil((limitX - startX) / spacing - 0.5);
          return startX + (k + 0.5) * spacing;
        };
        const snapTopMid = (limitY: number) => {
          if (!config.includeDogHoles || countY < 2) return limitY;
          const k = Math.floor((limitY - startY) / spacing - 0.5);
          return startY + (k + 0.5) * spacing;
        };
        const snapBotMid = (limitY: number) => {
          if (!config.includeDogHoles || countY < 2) return limitY;
          const k = Math.ceil((limitY - startY) / spacing - 0.5);
          return startY + (k + 0.5) * spacing;
        };
        const rLeft = Math.max(ov + dims.apronT + 50, snapLeftMid(routerCX - routerPlateW / 2 - 45));
        const rMaxX = routerCX + routerPlateW / 2;
        const rRight =
          hasSaw && cutX0 > rMaxX + 50 && cutX0 - rMaxX <= 280
            ? (rMaxX + cutX0) / 2
            : Math.min(L - ov - dims.apronT - 50, snapRightMid(rMaxX + 45));
        const showBack = !hasMiter || !miterIsRot90;
        const baseY0 = showBack ? tTrackBackY + 15 : 0;
        const baseY1 = hasFrontLine ? tTrackFrontY - 15 : D;
        const rMinY2D = routerCY - routerPlateD / 2;
        const rMaxY2D = routerCY + routerPlateD / 2;
        const routerInFrontZone = hasFrontLine && rMinY2D >= tTrackFrontY - 20;
        const routerCrossesFront = hasFrontLine && rMinY2D < tTrackFrontY - 20 && rMaxY2D > tTrackFrontY + 20;
        const routerInBackZone = showBack && rMaxY2D <= tTrackBackY + 20;
        const routerSegs2D: Array<[number, number]> = routerInFrontZone
          ? [[tTrackFrontY + 15, D]]
          : routerInBackZone
            ? [[0, tTrackBackY - 15]]
            : routerCrossesFront
              ? [
                  [baseY0, tTrackFrontY - 15],
                  [tTrackFrontY + 15, D]
                ]
              : [[baseY0, baseY1]];
        for (const [ry0, ry1] of routerSegs2D) {
          if (ry1 - ry0 >= 120) {
            zonedTransTracks.push(
              { x: rLeft, y0: ry0, y1: ry1, label: 'Canal T-Track (Guia Esq. Tupia)' },
              { x: rRight, y0: ry0, y1: ry1, label: 'Canal T-Track (Guia Dir. Tupia)' }
            );
          }
        }
      }
      if (miterVerticalFenceX !== null && !zonedTransTracks.some((t) => Math.abs(t.x - miterVerticalFenceX) < 80)) {
        zonedTransTracks.push({
          x: miterVerticalFenceX,
          y0: Math.max(ov + dims.apronT + 50, mCutY0 - 550),
          y1: Math.min(D - ov - dims.apronT - 50, mCutY1 + 550),
          label: 'Canal T-Track (Batente Esquadria)'
        });
      }
      const freeSideX = hasSaw && cutCenterX > L / 2 ? transLeftX : transRightX;
      const routerCoversFreeSide = hasRouter && Math.abs(routerCX - freeSideX) < 650;
      const miterCoversFreeSide = hasMiter && Math.abs(mCutCX - freeSideX) < 650;
      if (
        !routerCoversFreeSide &&
        !miterCoversFreeSide &&
        !zonedTransTracks.some((t) => Math.abs(t.x - freeSideX) < 80)
      ) {
        const showBack = !hasMiter || !miterIsRot90;
        zonedTransTracks.push({
          x: freeSideX,
          y0: showBack ? tTrackBackY + 45 : defaultBackY,
          y1: hasFrontLine ? tTrackFrontY - 45 : (countY >= 2 ? D - startY - 20 : D - ov - dims.apronT - 60),
          label: 'Canal T-Track (Área Livre)'
        });
      }
    }

    let activeBackSegs2D: Array<[number, number]> = [];
    let activeFrontSegs2D: Array<[number, number]> = [];
    let activeMidSegs2D: Array<[number, number]> = [];
    const activeTransSegs2D: Array<{ x: number; y0: number; y1: number }> = [];

    if (config.includeTTrack) {
      const subtractRange2D = (
        list: Array<[number, number]>,
        obsMin: number,
        obsMax: number
      ): Array<[number, number]> => {
        const next: Array<[number, number]> = [];
        for (const [a, b] of list) {
          if (obsMax <= a || obsMin >= b) {
            next.push([a, b]);
          } else {
            if (obsMin - a >= 10) next.push([a, obsMin]);
            if (b - obsMax >= 10) next.push([obsMax, b]);
          }
        }
        return next;
      };
      const filterTrackX2D = (yPos: number, baseIntervals: Array<[number, number]>) => {
        let res = baseIntervals;
        if (hasSaw && yPos >= cutY0 - 35) {
          res = subtractRange2D(res, cutX0, cutX1);
        }
        if (hasRouter && yPos >= routerCY - routerPlateD / 2 - 35 && yPos <= routerCY + routerPlateD / 2 + 35) {
          res = subtractRange2D(res, routerCX - routerPlateW / 2, routerCX + routerPlateW / 2);
        }
        if (hasMiter && yPos >= mCutY0 - 35 && yPos <= mCutY1 + 35) {
          res = subtractRange2D(res, mCutX0, mCutX1);
        }
        return res.filter(([a, b]) => b - a >= 120);
      };
      const filterTrackY2D = (xPos: number, baseIntervals: Array<[number, number]>) => {
        let res = baseIntervals;
        if (hasSaw && xPos >= cutX0 - 35 && xPos <= cutX1 + 35) {
          res = subtractRange2D(res, cutY0, D);
        }
        if (hasRouter && xPos >= routerCX - routerPlateW / 2 - 35 && xPos <= routerCX + routerPlateW / 2 + 35) {
          res = subtractRange2D(res, routerCY - routerPlateD / 2, routerCY + routerPlateD / 2);
        }
        if (hasMiter && xPos >= mCutX0 - 35 && xPos <= mCutX1 + 35) {
          res = subtractRange2D(res, mCutY0, mCutY1);
        }
        return res.filter(([a, b]) => b - a >= 120);
      };

      const showBackTrack2D = !isZoned || !hasMiter || !miterIsRot90;
      const backSegs2D = showBackTrack2D ? filterTrackX2D(tTrackBackY, [[tTrackLeftX, tTrackRightX]]) : [];
      activeBackSegs2D = showBackTrack2D
        ? filterTrackX2D(tTrackBackY, [[isLShape ? transLeftX - 15 : tTrackLeftX, isLShape ? transRightX + 15 : tTrackRightX]])
        : [];
      const addDado2D = (x0: number, y0: number, w: number, h: number) => {
        shapes.push({
          kind: 'rect',
          category: 'tTrack',
          x: x0,
          y: y0,
          w,
          h,
          color: '#fb923c',
          fill: 'rgba(251, 146, 60, 0.12)',
          dashed: true,
          label: 'Rasgo Fresado T-Track (Canto a Canto)',
          sizeLabel: `${Math.round(Math.max(w, h))} × 19 × 9,5 mm`
        });
      };
      for (const [x0, x1] of showBackTrack2D ? filterTrackX2D(tTrackBackY, [[0, L]]) : []) {
        addDado2D(x0, tTrackBackY - 9.5, x1 - x0, 19);
      }
      for (const [x0, x1] of backSegs2D) {
        shapes.push({
          kind: 'rect',
          category: 'tTrack',
          x: x0,
          y: tTrackBackY - 9.5,
          w: x1 - x0,
          h: 19,
          color: '#38bdf8',
          fill: 'rgba(56, 189, 248, 0.28)',
          label: isZoned && hasMiter ? 'Canal T-Track (Batente Esquadria)' : 'Canal T-Track',
          sizeLabel: `${Math.round(x1 - x0)} × 19 mm (prof. 9,5 mm)`
        });
      }
      for (const [x0, x1] of hasFrontLine ? filterTrackX2D(tTrackFrontY, [[0, L]]) : []) {
        addDado2D(x0, tTrackFrontY - 9.5, x1 - x0, 19);
      }
      const frontSegs2D = hasFrontLine ? filterTrackX2D(tTrackFrontY, [[tTrackLeftX, tTrackRightX]]) : [];
      activeFrontSegs2D = hasFrontLine
        ? filterTrackX2D(tTrackFrontY, [[isLShape ? transLeftX - 15 : tTrackLeftX, isLShape ? transRightX + 15 : tTrackRightX]])
        : [];
      for (const [x0, x1] of frontSegs2D) {
        shapes.push({
          kind: 'rect',
          category: 'tTrack',
          x: x0,
          y: tTrackFrontY - 9.5,
          w: x1 - x0,
          h: 19,
          color: '#38bdf8',
          fill: 'rgba(56, 189, 248, 0.28)',
          label: 'Canal T-Track Frontal',
          sizeLabel: `${Math.round(x1 - x0)} × 19 mm (prof. 9,5 mm)`
        });
      }
      if (tTrackLayout === 'double_long') {
        for (const [x0, x1] of filterTrackX2D(tTrackMidY, [[0, L]])) {
          addDado2D(x0, tTrackMidY - 9.5, x1 - x0, 19);
        }
        const midSegs2D = filterTrackX2D(tTrackMidY, [[tTrackLeftX, tTrackRightX]]);
        activeMidSegs2D = midSegs2D;
        for (const [x0, x1] of midSegs2D) {
          shapes.push({
            kind: 'rect',
            category: 'tTrack',
            x: x0,
            y: tTrackMidY - 9.5,
            w: x1 - x0,
            h: 19,
            color: '#38bdf8',
            fill: 'rgba(56, 189, 248, 0.28)',
            label: 'Canal T-Track',
            sizeLabel: `${Math.round(x1 - x0)} × 19 mm (prof. 9,5 mm)`
          });
        }
      } else if (isZoned) {
        for (const tr of zonedTransTracks) {
          const transSegs2D = filterTrackY2D(tr.x, [[tr.y0, tr.y1]]);
          for (const [y0, y1] of transSegs2D) {
            activeTransSegs2D.push({ x: tr.x, y0, y1 });
            shapes.push({
              kind: 'rect',
              category: 'tTrack',
              x: tr.x - 9.5,
              y: y0,
              w: 19,
              h: y1 - y0,
              color: '#38bdf8',
              fill: 'rgba(56, 189, 248, 0.28)',
              label: tr.label,
              sizeLabel: `19 × ${Math.round(y1 - y0)} mm (prof. 9,5 mm)`
            });
          }
        }
      } else {
        const endFrontY = hasFrontLine
          ? tTrackFrontY + 9.5
          : countY >= 2
            ? D - startY - 20
            : D - ov - dims.apronT - 60;
        const miterOpenLeft2D = hasMiter && mCutX0 <= 15;
        const miterOpenRight2D = hasMiter && mCutX1 >= L - 15;
        for (const sideX of [transLeftX, transRightX]) {
          const isRight = sideX > L / 2;
          const miterBlocksSide =
            hasMiter &&
            ((!isRight && miterOpenLeft2D) ||
              (isRight && miterOpenRight2D) ||
              Math.abs(mCutCX - sideX) < 550);
          if (miterBlocksSide) continue;
          const backTouchesCorner = backSegs2D.some(([a, b]) =>
            isRight ? Math.abs(b - tTrackRightX) < 5 : Math.abs(a - tTrackLeftX) < 5
          );
          const frontTouchesCorner =
            hasFrontLine &&
            frontSegs2D.some(([a, b]) =>
              isRight ? Math.abs(b - tTrackRightX) < 5 : Math.abs(a - tTrackLeftX) < 5
            );
          const sideY0 = isLShape && backTouchesCorner ? tTrackBackY + cornerLen + cornerGap : tTrackBackY - 9.5;
          const sideY1 = isLShape && frontTouchesCorner ? tTrackFrontY - cornerLen - cornerGap : endFrontY;
          const transSegs2D = filterTrackY2D(sideX, [[sideY0, sideY1]]);
          for (const [y0, y1] of transSegs2D) {
            activeTransSegs2D.push({ x: sideX, y0, y1 });
            shapes.push({
              kind: 'rect',
              category: 'tTrack',
              x: sideX - 9.5,
              y: y0,
              w: 19,
              h: y1 - y0,
              color: '#38bdf8',
              fill: 'rgba(56, 189, 248, 0.28)',
              label: 'Canal T-Track Transversal',
              sizeLabel: `19 × ${Math.round(y1 - y0)} mm (prof. 9,5 mm)`
            });
          }
          if (isLShape) {
            const addCorner2D = (cx: number, cy: number, dirX: number, dirY: number) => {
              shapes.push({
                kind: 'rect',
                category: 'tTrack',
                x: dirX !== 0 ? (dirX < 0 ? cx - cornerLen : cx) : cx - 9.5,
                y: dirY !== 0 ? (dirY < 0 ? cy - cornerLen : cy) : cy - 9.5,
                w: dirX !== 0 ? cornerLen : 19,
                h: dirY !== 0 ? cornerLen : 19,
                color: '#0ea5e9',
                fill: 'rgba(14, 165, 233, 0.4)',
                label: 'Conector Quina T-Track 100 mm',
                sizeLabel: '100 × 19 mm (Corte Duplo 45°)'
              });
            };
            const transTouchesBack = transSegs2D.some(([a]) => Math.abs(a - sideY0) < 5);
            if (backTouchesCorner && transTouchesBack) {
              addCorner2D(sideX, tTrackBackY, isRight ? -1 : 1, 0);
              addCorner2D(sideX, tTrackBackY, 0, 1);
            }
            const transTouchesFront = transSegs2D.some(([, b]) => Math.abs(b - sideY1) < 5);
            if (frontTouchesCorner && transTouchesFront) {
              addCorner2D(sideX, tTrackFrontY, isRight ? -1 : 1, 0);
              addCorner2D(sideX, tTrackFrontY, 0, -1);
            }
          }
        }
      }
    }

    if (config.includeDogHoles) {
      const ttMargin = isZoned ? Math.max(r + 35, 45) : r + 20;

      for (let ix = 0; ix < countX; ix++) {
        const hx = startX + ix * spacing;
        if (ribXsMm.some((rx) => Math.abs(hx - (L / 2 + rx)) < dims.strT / 2 + r + 2)) {
          continue; // evita furar sobre os 2 barrotes longitudinais sob o tampo
        }
        for (let iz = 0; iz < countY; iz++) {
          const hy = startY + iz * spacing;
          if (hasSaw && hx >= cutX0 - r - 15 && hx <= cutX1 + r + 15 && hy >= cutY0 - r - 15) {
            continue;
          }
          if (
            hasRouter &&
            hx >= routerCX - routerPlateW / 2 - r - 15 &&
            hx <= routerCX + routerPlateW / 2 + r + 15 &&
            hy >= routerCY - routerPlateD / 2 - r - 15 &&
            hy <= routerCY + routerPlateD / 2 + r + 15
          ) {
            continue;
          }
          if (
            hasMiter &&
            hx >= mCutX0 - r - 15 &&
            hx <= mCutX1 + r + 15 &&
            hy >= mCutY0 - r - 15 &&
            hy <= mCutY1 + r + 15
          ) {
            continue;
          }
          if (config.includeTTrack) {
            if (
              Math.abs(hy - tTrackBackY) < ttMargin &&
              activeBackSegs2D.some(([x0, x1]) => hx >= x0 - ttMargin && hx <= x1 + ttMargin)
            ) continue;
            if (
              Math.abs(hy - tTrackMidY) < ttMargin &&
              activeMidSegs2D.some(([x0, x1]) => hx >= x0 - ttMargin && hx <= x1 + ttMargin)
            ) continue;
            if (
              activeTransSegs2D.some(
                (t) => Math.abs(hx - t.x) < ttMargin && hy >= t.y0 - ttMargin && hy <= t.y1 + ttMargin
              )
            ) continue;
            if (
              Math.abs(hy - tTrackFrontY) < ttMargin &&
              activeFrontSegs2D.some(([x0, x1]) => hx >= x0 - ttMargin && hx <= x1 + ttMargin)
            ) continue;
          }
          shapes.push({
            kind: 'circle',
            category: 'dogHoles',
            cx: hx,
            cy: hy,
            r,
            color: '#fbbf24',
            fill: 'rgba(251, 191, 36, 0.35)',
            label: 'Dog Hole',
            sizeLabel: `Ø ${r * 2} mm (passante)`
          });
        }
      }
    }
  }

  // 2. LONGARINAS DO QUADRO (apron_long: idx 0 = Frontal, idx 1 = Traseira) e CABECEIRAS (apron_side: idx 0 = Esq, idx 1 = Dir)
  if (pieceKey === 'apron_long' || pieceKey === 'apron_side') {
    const L = config.tableLengthMm;
    const D = config.tableDepthMm;
    const ov = config.overhangMm;
    const frameL = dims.frameL;
    const frameD = dims.frameD;
    const innerFrameD = dims.innerFrameD;
    const hingeAbsXTop = frameL / 2 - dims.apronT - dims.legW;
    const maxInnerHalfX = Math.max(690 / 2, hingeAbsXTop);
    const totalSpanX = maxInnerHalfX * 2;

    const hasSaw =
      Boolean(config.includeTableSaw) &&
      totalSpanX >= 690 &&
      innerFrameD >= 690 - (ov + dims.apronT);
    const maxSawTravel = Math.max(0, totalSpanX - 690);
    const sawTravel =
      config.tableSawOffsetMm !== undefined
        ? Math.max(0, Math.min(maxSawTravel, config.tableSawOffsetMm))
        : maxSawTravel;
    const sawCX = L / 2 - maxInnerHalfX + 690 / 2 + sawTravel;
    const sawX0 = sawCX - 690 / 2;
    const sawX1 = sawCX + 690 / 2;
    const sawNotchDepth = hasSaw ? Math.max(0, 35 - dims.effectiveTopT) : 0;

    const mbApron = computeMiterCutoutBoundsMm(config, dims);
    const miterRotDeg = mbApron.rotDeg;
    const miterIsRot90 = mbApron.isRot90;
    const hasMiter = mbApron.hasMiter;
    const mCutCX = L / 2 + mbApron.mCutCX;
    const mCutCY = D / 2 + mbApron.mCutCZ;
    const mCutX0 = L / 2 + mbApron.mCutMinX;
    const mCutX1 = L / 2 + mbApron.mCutMaxX;
    const mCutY0 = D / 2 + mbApron.mCutMinZ;
    const mCutY1 = D / 2 + mbApron.mCutMaxZ;
    const miterNotchDepth = hasMiter ? Math.max(0, 50 - dims.effectiveTopT) : 0;
    const frameOffsetZ = config.overhangMode === 'back_only' ? ov / 2 : 0;
    const miterOpenBack = mbApron.openBack;
    const miterOpenFront = mbApron.openFront;
    const miterOpenLeft = mbApron.openLeft;
    const miterOpenRight = mbApron.openRight;

    const apronNotches: Array<{ x0: number; x1: number; h: number; category: MachiningCategory; color: string; fill: string; label: string }> = [];
    if (pieceKey === 'apron_long') {
      if (instanceIndex === 0 && hasSaw && sawNotchDepth > 1) {
        const nx0 = Math.max(0, origL / 2 + (sawX0 - L / 2));
        const nx1 = Math.min(origL, origL / 2 + (sawX1 - L / 2));
        if (nx1 - nx0 > 2) {
          apronNotches.push({
            x0: nx0,
            x1: nx1,
            h: Math.min(origW - 20, sawNotchDepth),
            category: 'tableSaw',
            color: '#f43f5e',
            fill: 'rgba(244, 63, 94, 0.25)',
            label: 'Cava Serra GTS 254'
          });
        }
      }
      const hitsFront = hasMiter && mCutY1 >= D / 2 + frameOffsetZ + frameD / 2 - dims.apronT - 10;
      const hitsBack = hasMiter && mCutY0 <= D / 2 + frameOffsetZ - frameD / 2 + dims.apronT + 10;
      if (miterNotchDepth > 1 && ((instanceIndex === 0 && hitsFront) || (instanceIndex === 1 && hitsBack))) {
        const nx0 = Math.max(0, origL / 2 + (mCutX0 - L / 2));
        const nx1 = Math.min(origL, origL / 2 + (mCutX1 - L / 2));
        if (nx1 - nx0 > 2) {
          apronNotches.push({
            x0: nx0,
            x1: nx1,
            h: Math.min(origW - 20, miterNotchDepth),
            category: 'miterSaw',
            color: '#3b82f6',
            fill: 'rgba(59, 130, 246, 0.25)',
            label: 'Cava Serra de Esquadria'
          });
        }
      }
    } else {
      const hitsLeft = hasMiter && mCutX0 <= L / 2 - frameL / 2 + dims.apronT + 10;
      const hitsRight = hasMiter && mCutX1 >= L / 2 + frameL / 2 - dims.apronT - 10;
      if (miterNotchDepth > 1 && ((instanceIndex === 0 && hitsLeft) || (instanceIndex === 1 && hitsRight))) {
        const nz0 = Math.max(0, origL / 2 + (mCutY0 - D / 2 - frameOffsetZ));
        const nz1 = Math.min(origL, origL / 2 + (mCutY1 - D / 2 - frameOffsetZ));
        if (nz1 - nz0 > 2) {
          apronNotches.push({
            x0: nz0,
            x1: nz1,
            h: Math.min(origW - 20, miterNotchDepth),
            category: 'miterSaw',
            color: '#3b82f6',
            fill: 'rgba(59, 130, 246, 0.25)',
            label: 'Cava Serra de Esquadria'
          });
        }
      }
    }

    for (const n of apronNotches) {
      shapes.push({
        kind: 'rect',
        category: n.category,
        x: n.x0,
        y: 0,
        w: n.x1 - n.x0,
        h: n.h,
        color: n.color,
        fill: n.fill,
        dashed: true,
        label: n.label,
        sizeLabel: `${Math.round(n.x1 - n.x0)} × ${Math.round(n.h)} mm (cava)`
      });
    }

    const isInsideNotch = (px: number) =>
      apronNotches.some((n) => px >= n.x0 - 5 && px <= n.x1 + 5);

    if (pieceKey === 'apron_long') {
      const slotLen = 36;
      const slotW = 9;
      for (const endSign of [-1, 1]) {
        const cx = origL / 2 + endSign * (origL / 2 - slotLen / 2 - 1);
        for (const yFrac of [0.28, 0.72]) {
          shapes.push({
            kind: 'rect',
            category: 'pocketHoles',
            x: cx - slotLen / 2,
            y: origW * yFrac - slotW / 2,
            w: slotLen,
            h: slotW,
            color: '#38bdf8',
            fill: 'rgba(56, 189, 248, 0.25)',
            label: 'Pocket Hole (Canto)',
            sizeLabel: '36 × 9 mm (prof. ~10 mm)'
          });
        }
      }
      for (const baySign of [-1, 1]) {
        const bayStart = baySign === -1 ? 65 : origL / 2 + dims.legW / 2 + 40;
        const bayEnd = baySign === -1 ? origL / 2 - dims.legW / 2 - 40 : origL - 65;
        if (bayEnd - bayStart > 120) {
          for (const px of [
            bayStart,
            bayStart + 55,
            (bayStart + bayEnd) / 2 - 25,
            (bayStart + bayEnd) / 2 + 25,
            bayEnd - 55,
            bayEnd
          ]) {
            if (isInsideNotch(px)) continue;
            shapes.push({
              kind: 'rect',
              category: 'pocketHoles',
              x: px - slotW / 2,
              y: 1,
              w: slotW,
              h: slotLen,
              color: '#38bdf8',
              fill: 'rgba(56, 189, 248, 0.25)',
              label: 'Pocket Hole (Tampo)',
              sizeLabel: '9 × 36 mm (prof. ~10 mm)'
            });
          }
        }
      }
      if (instanceIndex === 0) {
        const minWallLatchMm = Math.ceil((dims.railH / 2 + 25) / 5) * 5;
        const maxWallLatchSpanMm = Math.min(dims.backPanelLengthMm, config.tableLengthMm);
        const maxWallLatchMm = Math.max(
          minWallLatchMm,
          Math.floor((maxWallLatchSpanMm / 2 - dims.railH / 2 - 15) / 5) * 5
        );
        const rawWallLatchMm = config.wallLatchOffsetMm ?? Math.round(config.tableLengthMm * 0.36);
        const latchOff = Math.max(minWallLatchMm, Math.min(maxWallLatchMm, rawWallLatchMm));
        const holeY = Math.max(12, Math.min(origW - 12, dims.railT + 7.5 - dims.effectiveTopT));
        for (const sx of [-1, 1]) {
          shapes.push({
            kind: 'circle',
            category: 'wallHoles',
            cx: origL / 2 + sx * latchOff,
            cy: holeY,
            r: 7.5,
            color: '#f43f5e',
            fill: 'rgba(244, 63, 94, 0.45)',
            label: 'Furo Ferrolho da Parede',
            sizeLabel: 'Ø 15 mm (passante)'
          });
        }

        if (config.includeFrontApronTTrack) {
          const tTrackHex =
            config.tTrackColor === 'blue'
              ? '#2563eb'
              : config.tTrackColor === 'red'
                ? '#dc2626'
                : '#e2e8f0';
          const trackY = origW * (2 / 3);
          shapes.push({
            kind: 'rect',
            category: 'tTrack',
            x: 0,
            y: trackY - 9.5,
            w: origL,
            h: 19,
            color: '#fb923c',
            fill: 'rgba(251, 146, 60, 0.12)',
            dashed: true,
            label: 'Rasgo Fresado T-Track (Canto a Canto)',
            sizeLabel: `${Math.round(origL)} × 19 × 9,5 mm`
          });
          const sortedNotches = [...apronNotches].sort((a, b) => a.x0 - b.x0);
          const rightSideHasVise =
            Boolean(config.includeVise) && (config.visePosition ?? 'front_left') === 'side_right';
          const leftHitMiter =
            hasMiter && miterNotchDepth > 1 && mCutX0 <= L / 2 - frameL / 2 + dims.apronT + 10;
          const rightHitMiter =
            hasMiter && miterNotchDepth > 1 && mCutX1 >= L / 2 + frameL / 2 - dims.apronT - 10;
          const leftExt = leftHitMiter ? dims.apronT : 0;
          const rightExt = rightSideHasVise || rightHitMiter ? dims.apronT : 0;
          let curX = 0;
          const maxX = origL;
          const spans: Array<[number, number]> = [];
          for (const n of sortedNotches) {
            if (n.h > trackY - 9.5 + 1) {
              if (n.x0 > curX + 40) spans.push([curX, Math.min(maxX, n.x0)]);
              curX = Math.max(curX, n.x1);
            }
          }
          if (maxX > curX + 40) spans.push([curX, maxX]);
          for (const [sx0, sx1] of spans) {
            const fullCutLen =
              sx1 - sx0 + (sx0 <= 0.5 ? leftExt : 0) + (sx1 >= origL - 0.5 ? rightExt : 0);
            shapes.push({
              kind: 'rect',
              category: 'tTrack',
              x: sx0,
              y: trackY - 9.5,
              w: sx1 - sx0,
              h: 19,
              color: tTrackHex,
              fill: `${tTrackHex}38`,
              label: 'Trilho T-Track Frontal (Avental)',
              sizeLabel: `${Math.round(fullCutLen)} × 19 × 9,5 mm`,
              cutLengthMm: Math.round(fullCutLen)
            });
          }
        }

        if (config.includeFrontApronDogHoles) {
          const dogDia = config.dogHoleDiameterMm ?? 20;
          const dogR = dogDia / 2;
          const frontTrackY2D = origW * (2 / 3);
          const dogY = config.includeFrontApronTTrack
            ? Math.max(dogR + 12, Math.min(frontTrackY2D - 9.5 - dogR - 10, origW / 3))
            : origW / 3;
          const xs = computeFrontApronDogHoleXsMm({
            innerFrameL: origL,
            strT: dims.strT,
            strH: dims.strH,
            dogR,
            frontDogYFromTop: dogY,
            latchOff,
            latchHoleYFromTop: holeY,
            apronNotches: apronNotches.map((n) => ({
              minRelX: n.x0 - origL / 2,
              maxRelX: n.x1 - origL / 2,
              depth: n.h
            }))
          });
          for (const relX of xs) {
            shapes.push({
              kind: 'circle',
              category: 'dogHoles',
              cx: origL / 2 + relX,
              cy: dogY,
              r: dogR,
              color: '#f59e0b',
              fill: 'rgba(245, 158, 11, 0.35)',
              label: 'Dog Hole Frontal',
              sizeLabel: `Ø ${dogDia} mm (passante)`
            });
          }
        }
        if (config.includeVise && (config.visePosition ?? 'front_left') !== 'side_right') {
          const sideOvMm = config.overhangMode === 'back_only' ? 0 : ov;
          const visePos = config.visePosition ?? 'front_left';
          const viseRelX =
            visePos === 'front_right'
              ? L / 2 - sideOvMm - dims.apronT - 190
              : -L / 2 + sideOvMm + dims.apronT + 190;
          const viseY = Math.min(origW - 25, Math.max(32, origW * 0.42));
          for (const dx of [-85, 0, 85]) {
            shapes.push({
              kind: 'circle',
              category: 'wallHoles',
              cx: origL / 2 + viseRelX + dx,
              cy: viseY,
              r: 8,
              color: '#f43f5e',
              fill: 'rgba(244, 63, 94, 0.45)',
              label: dx === 0 ? 'Furo Fuso Morsa (1/2")' : 'Furo Guia Morsa',
              sizeLabel: 'Ø 16 mm (passante)'
            });
          }
          for (const ex of [-150, 150]) {
            shapes.push({
              kind: 'circle',
              category: 'wallHoles',
              cx: origL / 2 + viseRelX + ex,
              cy: viseY,
              r: 4,
              color: '#f43f5e',
              fill: 'rgba(244, 63, 94, 0.45)',
              label: 'Furo Fixação Morsa',
              sizeLabel: 'Ø 8 mm (passante)'
            });
          }
        }
      }
      // 2 Furos Ø 8 mm na longarina para prender a caixa de apoio da Serra de Esquadria (porca borboleta)
      if (
        hasMiter &&
        config.includeLowerShelf &&
        ((instanceIndex === 0 && miterOpenFront) || (instanceIndex === 1 && miterOpenBack))
      ) {
        const miterRotRad = mbApron.rotRad;
        const miterBaseY = dims.effectiveTopT - 100;
        const shelfT = config.shelfThicknessMm;
        const deployedStrY = -(config.workingHeightMm - dims.effectiveTopT) + config.stretcherHeightFromFloorMm;
        const shelfTopY = deployedStrY + dims.strH / 2 + shelfT;
        const pedH = Math.max(shelfT + 30, miterBaseY - shelfTopY);
        const sideH = Math.max(20, pedH - shelfT);
        const frontRailH = Math.min(55, sideH * 0.4);
        const trackBotY2D = config.includeFrontApronTTrack ? origW * (2 / 3) + 9.5 : -(miterBaseY - shelfT);
        const apronBoltY2D = Math.min(
          origW - 12,
          Math.max(
            -(miterBaseY - shelfT) + 12,
            config.includeFrontApronTTrack ? (trackBotY2D + origW) / 2 : -(miterBaseY - shelfT - frontRailH / 2)
          )
        );
        const rawHalfW = miterIsRot90 ? 170 : 250;
        const miterCenterX = mbApron.miterCenterX;
        const pedCX = miterCenterX - Math.sin(miterRotRad) * 30;
        const minBX = -frameL / 2 + dims.apronT;
        const maxBX = frameL / 2 - dims.apronT;
        let sx0 = Math.max(minBX, pedCX - rawHalfW);
        let sx1 = Math.min(maxBX, pedCX + rawHalfW);
        if (miterOpenLeft || sx0 - minBX < 45) sx0 = minBX;
        if (miterOpenRight || maxBX - sx1 < 45) sx1 = maxBX;
        const backW = sx1 - sx0 - 2 * shelfT;
        const standCX = (sx0 + sx1) / 2;
        if (apronBoltY2D < origW - 12 && apronBoltY2D > -(miterBaseY - shelfT) + 10 && backW > 100) {
          for (const bx of [-backW * 0.32, backW * 0.32]) {
            const cx = origL / 2 + standCX + bx;
            if (cx >= 8 && cx <= origL - 8) {
              shapes.push({
                kind: 'circle',
                category: 'miterSaw',
                cx,
                cy: apronBoltY2D,
                r: 4,
                color: '#3b82f6',
                fill: 'rgba(59, 130, 246, 0.45)',
                label: 'Furo Fixação Caixa Esquadria (Borboleta)',
                sizeLabel: 'Ø 8 mm (passante)'
              });
            }
          }
        }
      }
    } else {
      const sideHasVise =
        instanceIndex === 1 &&
        Boolean(config.includeVise) &&
        (config.visePosition ?? 'front_left') === 'side_right';
      if (sideHasVise) {
        const viseY = Math.min(origW - 25, Math.max(32, origW * 0.42));
        for (const dz of [-85, 0, 85]) {
          shapes.push({
            kind: 'circle',
            category: 'wallHoles',
            cx: origL / 2 + dz,
            cy: viseY,
            r: 8,
            color: '#f43f5e',
            fill: 'rgba(244, 63, 94, 0.45)',
            label: dz === 0 ? 'Furo Fuso Morsa (1/2")' : 'Furo Guia Morsa',
            sizeLabel: 'Ø 16 mm (passante)'
          });
        }
        for (const ez of [-150, 150]) {
          shapes.push({
            kind: 'circle',
            category: 'wallHoles',
            cx: origL / 2 + ez,
            cy: viseY,
            r: 4,
            color: '#f43f5e',
            fill: 'rgba(244, 63, 94, 0.45)',
            label: 'Furo Fixação Morsa',
            sizeLabel: 'Ø 8 mm (passante)'
          });
        }
      } else if (apronNotches.length === 0) {
        const sideTrackY = origW * (2 / 3);
        if (config.includeFrontApronTTrack) {
          shapes.push({
            kind: 'rect',
            category: 'tTrack',
            x: 0,
            y: sideTrackY - 9.5,
            w: origL,
            h: 19,
            color: '#fb923c',
            fill: 'rgba(251, 146, 60, 0.12)',
            dashed: true,
            label: 'Rasgo Fresado T-Track (Canto a Canto)',
            sizeLabel: `${Math.round(origL)} × 19 × 9,5 mm`
          });
          const tTrackHex =
            config.tTrackColor === 'blue'
              ? '#2563eb'
              : config.tTrackColor === 'red'
                ? '#dc2626'
                : '#e2e8f0';
          const sortedNotches = [...apronNotches].sort((a, b) => a.x0 - b.x0);
          let curX = 0;
          const maxX = origL - 25;
          const spans: Array<[number, number]> = [];
          for (const n of sortedNotches) {
            if (n.h > sideTrackY - 11) {
              if (n.x0 > curX + 40) spans.push([curX, Math.min(maxX, n.x0)]);
              curX = Math.max(curX, n.x1);
            }
          }
          if (maxX > curX + 40) spans.push([curX, maxX]);
          for (const [sx0, sx1] of spans) {
            shapes.push({
              kind: 'rect',
              category: 'tTrack',
              x: sx0,
              y: sideTrackY - 9.5,
              w: sx1 - sx0,
              h: 19,
              color: tTrackHex,
              fill: `${tTrackHex}38`,
              label: 'Trilho T-Track Lateral (Cabeceira)',
              sizeLabel: `${Math.round(sx1 - sx0)} × 19 × 9,5 mm`
            });
          }
        }
        if (config.includeFrontApronDogHoles) {
          const dogDia = config.dogHoleDiameterMm ?? 20;
          const dogR = dogDia / 2;
          const sideDogY = config.includeFrontApronTTrack
            ? Math.max(dogR + 12, Math.min(sideTrackY - 9.5 - dogR - 10, origW / 3))
            : origW / 3;
          const xs = computeFrontApronDogHoleXsMm({
            innerFrameL: dims.innerFrameD,
            strT: 0,
            dogR,
            frontDogYFromTop: sideDogY,
            latchOff: 99999,
            latchHoleYFromTop: Math.max(12, Math.min(origW - 12, dims.railT + 7.5 - dims.effectiveTopT)),
            apronNotches: apronNotches.map((n) => ({
              minRelX: n.x0 - origL / 2,
              maxRelX: n.x1 - origL / 2,
              depth: n.h
            }))
          });
          for (const relX of xs) {
            shapes.push({
              kind: 'circle',
              category: 'dogHoles',
              cx: origL / 2 + relX,
              cy: sideDogY,
              r: dogR,
              color: '#f59e0b',
              fill: 'rgba(245, 158, 11, 0.35)',
              label: 'Dog Hole Lateral',
              sizeLabel: `Ø ${dogDia} mm (passante)`
            });
          }
        }
      }
      const slotLen = 36;
      const slotW = 9;
      const halfSpan = dims.innerFrameD / 2 - 55;
      for (const dz of [-halfSpan, -halfSpan + 50, -25, 25, halfSpan - 50, halfSpan]) {
        const px = origL / 2 + dz;
        if (isInsideNotch(px)) continue;
        shapes.push({
          kind: 'rect',
          category: 'pocketHoles',
          x: px - slotW / 2,
          y: 1,
          w: slotW,
          h: slotLen,
          color: '#38bdf8',
          fill: 'rgba(56, 189, 248, 0.25)',
          label: 'Pocket Hole (Tampo)',
          sizeLabel: '9 × 36 mm (prof. ~10 mm)'
        });
      }
      // 2 Furos Ø 8 mm na cabeceira lateral para prender a caixa de apoio da Serra de Esquadria (porca borboleta)
      if (
        hasMiter &&
        config.includeLowerShelf &&
        ((instanceIndex === 0 && miterOpenLeft) || (instanceIndex === 1 && miterOpenRight))
      ) {
        const miterRotRad = mbApron.rotRad;
        const miterBaseY = dims.effectiveTopT - 100;
        const shelfT = config.shelfThicknessMm;
        const deployedStrY = -(config.workingHeightMm - dims.effectiveTopT) + config.stretcherHeightFromFloorMm;
        const shelfTopY = deployedStrY + dims.strH / 2 + shelfT;
        const pedH = Math.max(shelfT + 30, miterBaseY - shelfTopY);
        const sideH = Math.max(20, pedH - shelfT);
        const frontRailH = Math.min(55, sideH * 0.4);
        const trackBotY2D = config.includeFrontApronTTrack ? origW * (2 / 3) + 9.5 : -(miterBaseY - shelfT);
        const apronBoltY2D = Math.min(
          origW - 12,
          Math.max(
            -(miterBaseY - shelfT) + 12,
            config.includeFrontApronTTrack ? (trackBotY2D + origW) / 2 : -(miterBaseY - shelfT - frontRailH / 2)
          )
        );
        const rawHalfD = miterIsRot90 ? 250 : 170;
        const miterCenterZ = mbApron.miterCenterZ;
        const pedCZ = miterCenterZ - Math.cos(miterRotRad) * 30;
        const minBZ = frameOffsetZ - (frameD / 2 - dims.apronT);
        const maxBZ = frameOffsetZ + (frameD / 2 - dims.apronT);
        let sz0 = Math.max(minBZ, pedCZ - rawHalfD);
        let sz1 = Math.min(maxBZ, pedCZ + rawHalfD);
        if (miterOpenBack || sz0 - minBZ < 45) sz0 = minBZ;
        if (miterOpenFront || maxBZ - sz1 < 45) sz1 = maxBZ;
        const backW = sz1 - sz0 - 2 * shelfT;
        const standCZ = (sz0 + sz1) / 2;
        if (apronBoltY2D < origW - 12 && apronBoltY2D > -(miterBaseY - shelfT) + 10 && backW > 100) {
          for (const bz of [-backW * 0.32, backW * 0.32]) {
            const cx = origL / 2 + (standCZ + bz - frameOffsetZ);
            if (cx >= 8 && cx <= origL - 8) {
              shapes.push({
                kind: 'circle',
                category: 'miterSaw',
                cx,
                cy: apronBoltY2D,
                r: 4,
                color: '#3b82f6',
                fill: 'rgba(59, 130, 246, 0.45)',
                label: 'Furo Fixação Caixa Esquadria (Borboleta)',
                sizeLabel: 'Ø 8 mm (passante)'
              });
            }
          }
        }
      }
    }
  }

  // 4. PRATELEIRA INFERIOR (lower_shelf)
  if (pieceKey === 'lower_shelf') {
    if ((config.lowerShelfCleatDirection ?? 'transversal') === 'full') {
      const notchX = Math.round(dims.legW / 2 + dims.railT / 2 + 2);
      const notchY = Math.round(dims.legD + 2);
      for (const [cx, cy] of [
        [0, 0],
        [origL - notchX, 0],
        [0, origW - notchY],
        [origL - notchX, origW - notchY]
      ]) {
        shapes.push({
          kind: 'rect',
          category: 'shelfCuts',
          x: cx,
          y: cy,
          w: notchX,
          h: notchY,
          color: '#f43f5e',
          fill: 'rgba(244, 63, 94, 0.22)',
          dashed: true,
          label: 'Recorte de Canto (Pé)',
          sizeLabel: `${notchX} × ${notchY} mm (passante)`
        });
      }
    }
    if (config.includeBottomShelf) {
      const handleZ = origW / 2 + dims.strT / 2 + 24;
      const bottomHandleX = Math.min(origL * 0.28, (dims.innerFrameL - 4) * 0.28);
      for (const sx of [-1, 1]) {
        shapes.push({
          kind: 'rect',
          category: 'shelfCuts',
          x: origL / 2 + sx * bottomHandleX - 62.5,
          y: handleZ - 35,
          w: 125,
          h: 70,
          color: '#f43f5e',
          fill: 'rgba(244, 63, 94, 0.22)',
          dashed: true,
          label: 'Recorte Passagem Puxador',
          sizeLabel: '125 × 70 mm (passante)'
        });
      }
    }
    const strCount = config.stretcherCount ?? 1;
    const strPairZ = Math.min(dims.legCrossRailLength / 2 - dims.strT - 40, dims.legCrossRailLength * 0.28);
    const wingBoltX = origL * 0.28;
    const wingBoltZs = strCount === 2 ? [-strPairZ, strPairZ] : [0];
    for (const sx of [-1, 1]) {
      for (const bz of wingBoltZs) {
        shapes.push({
          kind: 'circle',
          category: 'shelfCuts',
          cx: origL / 2 + sx * wingBoltX,
          cy: origW / 2 + bz,
          r: 4,
          color: '#f43f5e',
          fill: 'rgba(244, 63, 94, 0.45)',
          label: 'Furo Parafuso + Borboleta (Barrote)',
          sizeLabel: 'Ø 8 mm (passante)'
        });
      }
    }
    // Furos dos 2 puxadores na face inferior da prateleira
    const topHandleX = config.includeBottomShelf ? origL * 0.14 : origL * 0.28;
    const handleZ = dims.strT / 2 + 24;
    for (const sx of [-1, 1]) {
      for (const dz of [-38, 38]) {
        shapes.push({
          kind: 'circle',
          category: 'shelfCuts',
          cx: origL / 2 + sx * topHandleX + dz * Math.cos((15 * Math.PI) / 180),
          cy: origW / 2 + handleZ - sx * dz * Math.sin((15 * Math.PI) / 180),
          r: 2.5,
          color: '#38bdf8',
          fill: 'rgba(56, 189, 248, 0.45)',
          label: 'Furo Puxador (Ø 5 mm)',
          sizeLabel: 'Ø 5 mm (passante)'
        });
      }
    }

    // 4 furos Ø 8 mm para fixar os 4 pés da Serra Bosch GTS 254 na prateleira
    if (config.includeTableSaw) {
      const hingeAbsXTop = dims.frameL / 2 - dims.apronT - dims.legW;
      const maxInnerHalfX = Math.max(345, hingeAbsXTop);
      const maxSawTravel = Math.max(0, maxInnerHalfX * 2 - 690);
      const sawTravel =
        config.tableSawOffsetMm !== undefined
          ? Math.max(0, Math.min(maxSawTravel, config.tableSawOffsetMm))
          : maxSawTravel;
      const sawCenterX = -maxInnerHalfX + 345 + sawTravel + 16;
      const sawCenterWorldZ = config.tableDepthMm / 2 - 412.5;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const gx = origL / 2 + sawCenterX + sx * 225;
          const gy = origW / 2 - (sawCenterWorldZ - 10 + sz * 215);
          if (gx >= 10 && gx <= origL - 10 && gy >= 10 && gy <= origW - 10) {
            shapes.push({
              kind: 'circle',
              category: 'shelfCuts',
              cx: gx,
              cy: gy,
              r: 4,
              color: '#f43f5e',
              fill: 'rgba(244, 63, 94, 0.45)',
              label: 'Furo Fixação Serra GTS 254',
              sizeLabel: 'Ø 8 mm (passante)'
            });
          }
        }
      }
    }

    // 2 furos Ø 8 mm para prender a caixa de apoio da Serra de Esquadria na prateleira com porca borboleta
    if (config.includeMiterSaw) {
      const L = config.tableLengthMm;
      const D = config.tableDepthMm;
      const isBackOnlyOv = config.overhangMode === 'back_only';
      const frameOffsetZ = isBackOnlyOv ? config.overhangMm / 2 : 0;
      const mbShelf = computeMiterCutoutBoundsMm(config, dims);
      const miterRotDeg = mbShelf.rotDeg;
      const miterRotRad = mbShelf.rotRad;
      const miterIsRot90 = mbShelf.isRot90;
      const miterOpenBack = mbShelf.openBack;
      const miterOpenFront = mbShelf.openFront;
      const miterOpenLeft = mbShelf.openLeft;
      const miterOpenRight = mbShelf.openRight;
      const miterCenterX = mbShelf.miterCenterX;
      const miterCenterZ = mbShelf.miterCenterZ;
      const rawHalfW = miterIsRot90 ? 170 : 250;
      const rawHalfD = miterIsRot90 ? 250 : 170;
      const pedCenterX = miterCenterX - Math.sin(miterRotRad) * 30;
      const pedCenterZ = miterCenterZ - Math.cos(miterRotRad) * 30;
      const minBoundX = -dims.frameL / 2 + dims.apronT;
      const maxBoundX = dims.frameL / 2 - dims.apronT;
      const minBoundZ = frameOffsetZ - (dims.frameD / 2 - dims.apronT);
      const maxBoundZ = frameOffsetZ + (dims.frameD / 2 - dims.apronT);
      let standX0 = Math.max(minBoundX, pedCenterX - rawHalfW);
      let standX1 = Math.min(maxBoundX, pedCenterX + rawHalfW);
      let standZ0 = Math.max(minBoundZ, pedCenterZ - rawHalfD);
      let standZ1 = Math.min(maxBoundZ, pedCenterZ + rawHalfD);
      if (miterOpenLeft || standX0 - minBoundX < 45) standX0 = minBoundX;
      if (miterOpenRight || maxBoundX - standX1 < 45) standX1 = maxBoundX;
      if (miterOpenBack || standZ0 - minBoundZ < 45) standZ0 = minBoundZ;
      if (miterOpenFront || maxBoundZ - standZ1 < 45) standZ1 = maxBoundZ;
      const pedW = standX1 - standX0;
      const pedD = standZ1 - standZ0;
      const boxW = miterIsRot90 ? pedD : pedW;
      const boxD = miterIsRot90 ? pedW : pedD;
      const pedT = config.shelfThicknessMm;
      const backW = boxW - 2 * pedT;
      const bottomCleatD = Math.min(80, boxD * 0.25);
      const standCX = (standX0 + standX1) / 2;
      const standCZ = (standZ0 + standZ1) / 2;
      const maxLocalZOnShelf =
        miterRotDeg === 90
          ? origL / 2 - standCX
          : miterRotDeg === 270
            ? standCX + origL / 2
            : miterRotDeg === 180
              ? standCZ - (frameOffsetZ - origW / 2)
              : frameOffsetZ + origW / 2 - standCZ;
      const bottomCleatFrontZ = Math.max(
        -boxD / 2 + pedT + bottomCleatD,
        Math.min(boxD / 2, maxLocalZOnShelf - 8)
      );
      const bottomCleatZ = bottomCleatFrontZ - bottomCleatD / 2;
      const cosR = Math.cos(miterRotRad);
      const sinR = Math.sin(miterRotRad);
      if (backW > 80) {
        for (const bx of [-backW * 0.32, backW * 0.32]) {
          const wx = standCX + bx * cosR + bottomCleatZ * sinR;
          const wz = standCZ - bx * sinR + bottomCleatZ * cosR;
          const gx = origL / 2 + wx;
          const gy = origW / 2 - (wz - frameOffsetZ);
          if (gx >= 8 && gx <= origL - 8 && gy >= 8 && gy <= origW - 8) {
            shapes.push({
              kind: 'circle',
              category: 'miterSaw',
              cx: gx,
              cy: gy,
              r: 4,
              color: '#3b82f6',
              fill: 'rgba(59, 130, 246, 0.45)',
              label: 'Furo Fixação Caixa Esquadria (Borboleta)',
              sizeLabel: 'Ø 8 mm (passante)'
            });
          }
        }
      }
    }
  }

  // 5. 2ª PRATELEIRA DA BASE (bottom_shelf)
  if (pieceKey === 'bottom_shelf') {
    const notchX = dims.legW + 4;
    const notchY = dims.legD + 4;
    for (const [cx, cy] of [
      [0, 0],
      [origL - notchX, 0],
      [0, origW - notchY],
      [origL - notchX, origW - notchY]
    ]) {
      shapes.push({
        kind: 'rect',
        category: 'shelfCuts',
        x: cx,
        y: cy,
        w: notchX,
        h: notchY,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.22)',
        dashed: true,
        label: 'Recorte de Canto (Pé)',
        sizeLabel: `${notchX} × ${notchY} mm (passante)`
      });
    }
    const bWingX = dims.innerFrameL / 2 - dims.legW / 2;
    const bWingZ = (dims.legCrossRailLength - 4) * 0.28;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        shapes.push({
          kind: 'circle',
          category: 'shelfCuts',
          cx: origL / 2 + sx * bWingX,
          cy: origW / 2 + sz * bWingZ,
          r: 4,
          color: '#f43f5e',
          fill: 'rgba(244, 63, 94, 0.45)',
          label: 'Furo Parafuso + Borboleta (Base)',
          sizeLabel: 'Ø 8 mm (passante)'
        });
      }
    }
  }

  // 6. CHAPAS DE FIXAÇÃO NA PAREDE (Sarrafo Batente Frontal + Painel / Faixas Traseiras)
  if (pieceKey === 'wall_ledger_lip') {
    const cornerR = Math.min(25, origL * 0.45, origW * 0.45);
    for (const corner of ['bl', 'br'] as const) {
      shapes.push({
        kind: 'cornerArc',
        category: 'rounding',
        corner,
        r: cornerR,
        origL,
        origW,
        color: '#f97316',
        label: 'Arredondamento Inferior (Parede)',
        sizeLabel: `Raio R ${Math.round(cornerR)} mm (2 cantos inferiores)`
      });
    }
    const backTMm = dims.backPanelThicknessMm;
    const isOuterLip = instanceIndex === 1;
    const rOuterMm = Math.round(Math.min(14, backTMm - 2, Math.max(4, ov * 0.65)));
    const rInnerMm = Math.round(Math.min(4, backTMm * 0.35, Math.max(2, ov * 0.25)));
    const topProfileR = isOuterLip ? rOuterMm : rInnerMm;
    shapes.push({
      kind: 'rect',
      category: 'rounding',
      x: 0,
      y: 0,
      w: origL,
      h: topProfileR,
      color: '#f97316',
      fill: 'rgba(249, 115, 22, 0.22)',
      dashed: true,
      label: isOuterLip
        ? 'Arredondamento Superior Externo (Basculamento)'
        : 'Quebra-Quina Superior Interno (Trava do Canal)',
      sizeLabel: isOuterLip
        ? `Chapa Externa: Raio R ${rOuterMm} mm na aresta frontal superior (rampa p/ giro do tampo)`
        : `Chapa Interna: Raio R ${rInnerMm} mm na aresta interna superior (preserva retenção)`
    });
    const boltY = ov + dims.wallLedgerH / 2;
    for (const frac of [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42]) {
      shapes.push({
        kind: 'circle',
        category: 'wallHoles',
        cx: origL / 2 + frac * origL,
        cy: boltY,
        r: 6,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.45)',
        label: 'Furo Chumbador Parede (Barrote)',
        sizeLabel: 'Ø 12 mm (passante)'
      });
    }
  }

  if (pieceKey === 'wall_ledger_back') {
    const cornerR = Math.min(25, origL * 0.45, origW * 0.45);
    for (const corner of ['bl', 'br'] as const) {
      shapes.push({
        kind: 'cornerArc',
        category: 'rounding',
        corner,
        r: cornerR,
        origL,
        origW,
        color: '#f97316',
        label: 'Arredondamento Inferior (Parede)',
        sizeLabel: `Raio R ${Math.round(cornerR)} mm (2 cantos inferiores)`
      });
    }
    for (const frac of [-0.44, -0.15, 0.15, 0.44]) {
      shapes.push({
        kind: 'circle',
        category: 'wallHoles',
        cx: origL / 2 + frac * origL,
        cy: 45,
        r: 6,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.45)',
        label: 'Furo Chumbador Parede (Superior)',
        sizeLabel: 'Ø 12 mm (passante)'
      });
    }
    for (const frac of [-0.44, 0, 0.44]) {
      shapes.push({
        kind: 'circle',
        category: 'wallHoles',
        cx: origL / 2 + frac * origL,
        cy: origW * 0.52,
        r: 6,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.45)',
        label: 'Furo Chumbador Parede (Meio)',
        sizeLabel: 'Ø 12 mm (passante)'
      });
    }
    const bottomBoltY = origW - dims.wallLedgerH / 2;
    for (const frac of [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42]) {
      shapes.push({
        kind: 'circle',
        category: 'wallHoles',
        cx: origL / 2 + frac * dims.wallLedgerLength,
        cy: bottomBoltY,
        r: 6,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.45)',
        label: 'Furo Chumbador Parede (Barrote)',
        sizeLabel: 'Ø 12 mm (passante)'
      });
    }
  }

  if (pieceKey === 'wall_ledger_back_top') {
    for (const frac of [-0.44, -0.15, 0.15, 0.44]) {
      shapes.push({
        kind: 'circle',
        category: 'wallHoles',
        cx: origL / 2 + frac * origL,
        cy: 45,
        r: 6,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.45)',
        label: 'Furo Chumbador Parede (Superior)',
        sizeLabel: 'Ø 12 mm (passante)'
      });
    }
  }

  if (pieceKey === 'wall_ledger_back_bottom') {
    const cornerR = Math.min(25, origL * 0.45, origW * 0.45);
    for (const corner of ['bl', 'br'] as const) {
      shapes.push({
        kind: 'cornerArc',
        category: 'rounding',
        corner,
        r: cornerR,
        origL,
        origW,
        color: '#f97316',
        label: 'Arredondamento Inferior (Parede)',
        sizeLabel: `Raio R ${Math.round(cornerR)} mm (2 cantos inferiores)`
      });
    }
    const bottomBoltY = origW - dims.wallLedgerH / 2;
    for (const frac of [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42]) {
      shapes.push({
        kind: 'circle',
        category: 'wallHoles',
        cx: origL / 2 + frac * dims.wallLedgerLength,
        cy: bottomBoltY,
        r: 6,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.45)',
        label: 'Furo Chumbador Parede (Barrote)',
        sizeLabel: 'Ø 12 mm (passante)'
      });
    }
  }

  // 6b. PEGBOARD PERFURADO DE PAREDE (wall_pegboard) — grade Ø 6 mm passo 32 mm
  if (pieceKey === 'wall_pegboard') {
    const holeStep = 32;
    const cols = Math.max(1, Math.floor((origL - 60) / holeStep) + 1);
    const rows = Math.max(1, Math.floor((origW - 60) / holeStep) + 1);
    const startHX = origL / 2 - ((cols - 1) * holeStep) / 2;
    const startHY = origW / 2 - ((rows - 1) * holeStep) / 2;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        shapes.push({
          kind: 'circle',
          category: 'wallHoles',
          cx: startHX + c * holeStep,
          cy: startHY + r * holeStep,
          r: 3,
          color: '#d97706',
          fill: 'rgba(217, 119, 6, 0.35)',
          label: 'Furo Pegboard',
          sizeLabel: 'Ø 6 mm (passo 32 mm)'
        });
      }
    }
  }

  // 7. CAIXA DE APOIO DA SERRA DE ESQUADRIA: Furos na base superior + Pocket Holes nas laterais/traseira
  if (pieceKey === 'miter_stand_top') {
    const isBackOnlyOv = config.overhangMode === 'back_only';
    const frameOffsetZ = isBackOnlyOv ? config.overhangMm / 2 : 0;
    const mbStand = computeMiterCutoutBoundsMm(config, dims);
    const miterRotRad = mbStand.rotRad;
    const miterIsRot90 = mbStand.isRot90;
    const miterOpenBack = mbStand.openBack;
    const miterOpenFront = mbStand.openFront;
    const miterOpenLeft = mbStand.openLeft;
    const miterOpenRight = mbStand.openRight;
    const miterCenterX = mbStand.miterCenterX;
    const miterCenterZ = mbStand.miterCenterZ;
    const rawHalfW = miterIsRot90 ? 170 : 250;
    const rawHalfD = miterIsRot90 ? 250 : 170;
    const pedCenterX = miterCenterX - Math.sin(miterRotRad) * 30;
    const pedCenterZ = miterCenterZ - Math.cos(miterRotRad) * 30;
    const minBoundX = -dims.frameL / 2 + dims.apronT;
    const maxBoundX = dims.frameL / 2 - dims.apronT;
    const minBoundZ = frameOffsetZ - (dims.frameD / 2 - dims.apronT);
    const maxBoundZ = frameOffsetZ + (dims.frameD / 2 - dims.apronT);
    let standX0 = Math.max(minBoundX, pedCenterX - rawHalfW);
    let standX1 = Math.min(maxBoundX, pedCenterX + rawHalfW);
    let standZ0 = Math.max(minBoundZ, pedCenterZ - rawHalfD);
    let standZ1 = Math.min(maxBoundZ, pedCenterZ + rawHalfD);
    if (miterOpenLeft || standX0 - minBoundX < 45) standX0 = minBoundX;
    if (miterOpenRight || maxBoundX - standX1 < 45) standX1 = maxBoundX;
    if (miterOpenBack || standZ0 - minBoundZ < 45) standZ0 = minBoundZ;
    if (miterOpenFront || maxBoundZ - standZ1 < 45) standZ1 = maxBoundZ;
    const standCenterX = (standX0 + standX1) / 2;
    const standCenterZ = (standZ0 + standZ1) / 2;
    const cosR = Math.cos(miterRotRad);
    const sinR = Math.sin(miterRotRad);

    for (const [lx, lz] of [
      [-190, -153],
      [190, -153],
      [-190, 103],
      [190, 103]
    ]) {
      const wx = miterCenterX + lx * cosR + lz * sinR;
      const wz = miterCenterZ - lx * sinR + lz * cosR;
      const dx = wx - standCenterX;
      const dz = wz - standCenterZ;
      const sxLocal = dx * cosR - dz * sinR;
      const szLocal = dx * sinR + dz * cosR;
      const bx = origL / 2 + sxLocal;
      const by = origW / 2 + szLocal;
      if (bx >= 10 && bx <= origL - 10 && by >= 10 && by <= origW - 10) {
        shapes.push({
          kind: 'circle',
          category: 'miterSaw',
          cx: bx,
          cy: by,
          r: 4,
          color: '#3b82f6',
          fill: 'rgba(59, 130, 246, 0.35)',
          label: 'Furo Fixação Serra Esquadria',
          sizeLabel: 'Ø 8 mm (passante p/ M8 + borboleta)'
        });
      }
    }
  }
  if (pieceKey === 'miter_stand_side' || pieceKey === 'miter_stand_back' || pieceKey === 'miter_stand_front') {
    const slotLen = 36;
    const slotW = 9;
    const addVertPocket = (cx: number, atBottom: boolean, label: string) => {
      shapes.push({
        kind: 'rect',
        category: 'pocketHoles',
        x: cx - slotW / 2,
        y: atBottom ? Math.max(1, origW - slotLen - 2) : 2,
        w: slotW,
        h: slotLen,
        color: '#38bdf8',
        fill: 'rgba(56, 189, 248, 0.25)',
        label,
        sizeLabel: '9 × 36 mm (prof. ~10 mm)'
      });
    };
    const addHorizPocket = (atRight: boolean, cy: number, label: string) => {
      shapes.push({
        kind: 'rect',
        category: 'pocketHoles',
        x: atRight ? Math.max(1, origL - slotLen - 2) : 2,
        y: cy - slotW / 2,
        w: slotLen,
        h: slotW,
        color: '#38bdf8',
        fill: 'rgba(56, 189, 248, 0.25)',
        label,
        sizeLabel: '36 × 9 mm (prof. ~10 mm)'
      });
    };

    if (pieceKey === 'miter_stand_side') {
      for (const uFrac of [0.16, 0.5, 0.84]) {
        addVertPocket(origL * uFrac, false, 'Pocket Hole (Base Apoio)');
      }
    } else if (pieceKey === 'miter_stand_back') {
      for (const yFrac of [0.25, 0.75]) {
        addHorizPocket(false, origW * yFrac, 'Pocket Hole (Lateral Apoio)');
        addHorizPocket(true, origW * yFrac, 'Pocket Hole (Lateral Apoio)');
      }
      for (const uFrac of [0.24, 0.5, 0.76]) {
        addVertPocket(origL * uFrac, false, 'Pocket Hole (Base Apoio)');
      }
    } else {
      addHorizPocket(false, origW * 0.5, 'Pocket Hole (Lateral Apoio)');
      addHorizPocket(true, origW * 0.5, 'Pocket Hole (Lateral Apoio)');
      addVertPocket(origL * 0.5, false, 'Pocket Hole (Base Apoio)');
      for (const bx of [origL * 0.18, origL * 0.82]) {
        shapes.push({
          kind: 'circle',
          category: 'miterSaw',
          cx: bx,
          cy: origW * 0.5,
          r: 4,
          color: '#3b82f6',
          fill: 'rgba(59, 130, 246, 0.35)',
          label: 'Furo Fixação no Quadro (Borboleta)',
          sizeLabel: 'Ø 8 mm (passante p/ M8 + borboleta)'
        });
      }
    }
  }
  if (pieceKey === 'miter_stand_bottom_front') {
    const slotLen = 36;
    const slotW = 9;
    for (const atRight of [false, true]) {
      shapes.push({
        kind: 'rect',
        category: 'pocketHoles',
        x: atRight ? Math.max(1, origL - slotLen - 2) : 2,
        y: origW / 2 - slotW / 2,
        w: slotLen,
        h: slotW,
        color: '#38bdf8',
        fill: 'rgba(56, 189, 248, 0.25)',
        label: 'Pocket Hole (Lateral Apoio)',
        sizeLabel: '36 × 9 mm (prof. ~10 mm)'
      });
    }
    for (const bx of [origL * 0.18, origL * 0.82]) {
      shapes.push({
        kind: 'circle',
        category: 'miterSaw',
        cx: bx,
        cy: origW / 2,
        r: 4,
        color: '#3b82f6',
        fill: 'rgba(59, 130, 246, 0.35)',
        label: 'Furo Fixação Caixa (Borboleta)',
        sizeLabel: 'Ø 8 mm (passante p/ M8 + borboleta)'
      });
    }
  }

  return shapes;
}

export interface BenchMachiningSummary {
  totalCircularHoles: number;
  dogHoles: number;
  wallAnchorHoles: number;
  latchBoltHoles: number;
  pocketHoles: number;
  cutoutsAndTracks: number;
  totalOperations: number;
}

/**
 * Calcula a contagem total de furos, rasgos Pocket Hole e recortes/canais na bancada.
 */
export function computeBenchMachiningSummary(model: BenchGeometryModel): BenchMachiningSummary {
  let dogHoles = 0;
  let wallAnchorHoles = 0;
  let latchBoltHoles = 0;
  let pocketHoles = 0;
  let cutoutsAndTracks = 0;

  for (const part of model.parts) {
    if (part.kind !== 'sheet') continue;
    // Tampo duplo e sarrafo batente duplo são furados juntos (posições únicas na bancada)
    const effectiveQty =
      part.key === 'top_panel_2' ? 0 : part.key === 'wall_ledger_lip' ? 1 : part.qty;

    for (let idx = 0; idx < effectiveQty; idx++) {
      const shapes = getPieceMachining2D(
        part.key,
        idx,
        part.lengthMm,
        part.widthMm,
        model.config,
        model.dims
      );
      for (const s of shapes) {
        if (s.label?.startsWith('Caixa Estrutural') || s.label?.startsWith('Travessa Divisória')) {
          continue; // apenas linhas guia visuais
        }
        if (s.kind === 'circle') {
          if (s.label === 'Dog Hole') dogHoles += 1;
          else if (s.label?.startsWith('Furo Chumbador')) wallAnchorHoles += 1;
          else if (s.label?.startsWith('Furo Ferrolho')) latchBoltHoles += 1;
        } else {
          if (s.label?.startsWith('Pocket Hole')) pocketHoles += 1;
          else cutoutsAndTracks += 1;
        }
      }
    }
  }

  const totalCircularHoles = dogHoles + wallAnchorHoles + latchBoltHoles;
  const totalOperations = totalCircularHoles + pocketHoles + cutoutsAndTracks;

  return {
    totalCircularHoles,
    dogHoles,
    wallAnchorHoles,
    latchBoltHoles,
    pocketHoles,
    cutoutsAndTracks,
    totalOperations
  };
}
