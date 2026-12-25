import { DerivedDimensions, WorkbenchConfig } from '../../types/workbench';
import { MachiningShape2D } from './types';

export interface TopTracksAndHolesContext {
  L: number;
  D: number;
  ov: number;
  frontOv: number;
  sideOv: number;
  frameOffsetZ: number;
  hasSaw: boolean;
  cutCenterX: number;
  cutX0: number;
  cutX1: number;
  cutY0: number;
  hasRouter: boolean;
  routerCX: number;
  routerCY: number;
  routerPlateW: number;
  routerPlateD: number;
  hasMiter: boolean;
  miterIsRot90: boolean;
  miterRotDeg: number;
  mCutCX: number;
  mCutX0: number;
  mCutX1: number;
  mCutY0: number;
  mCutY1: number;
  ribXsMm: [number, number];
}

export function appendTopTracksAndDogHoles2D(
  shapes: MachiningShape2D[],
  config: WorkbenchConfig,
  dims: DerivedDimensions,
  ctx: TopTracksAndHolesContext
): void {
  const {
    L,
    D,
    ov,
    frontOv,
    sideOv,
    frameOffsetZ,
    hasSaw,
    cutCenterX,
    cutX0,
    cutX1,
    cutY0,
    hasRouter,
    routerCX,
    routerCY,
    routerPlateW,
    routerPlateD,
    hasMiter,
    miterIsRot90,
    miterRotDeg,
    mCutCX,
    mCutX0,
    mCutX1,
    mCutY0,
    mCutY1,
    ribXsMm
  } = ctx;

  const r = (config.dogHoleDiameterMm ?? 20) / 2;
  const dogMargin = config.dogHoleMarginMm ?? 55;
  const spacing = 100;
  const usableHalfX = Math.max(0, dims.frameL / 2 - dims.apronT - r - dogMargin);
  const usableHalfY = Math.max(0, dims.frameD / 2 - dims.apronT - r - dogMargin);
  const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
  const countY = Math.max(1, Math.floor((2 * usableHalfY) / spacing) + 1);
  const startX = L / 2 - ((countX - 1) * spacing) / 2;
  const startY = D / 2 + frameOffsetZ - ((countY - 1) * spacing) / 2;
  const lastY = startY + (countY - 1) * spacing;

  const tTrackLayout = config.tTrackLayout ?? 'double_long';
  const isZoned = tTrackLayout === 'zoned';
  const defaultBackY = countY >= 2 ? startY + spacing * 0.5 : ov + dims.apronT + 65;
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
        y1: hasFrontLine ? tTrackFrontY - 45 : countY >= 2 ? D - startY - 20 : D - ov - dims.apronT - 60,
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
        continue;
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
          ) {
            continue;
          }
          if (
            Math.abs(hy - tTrackMidY) < ttMargin &&
            activeMidSegs2D.some(([x0, x1]) => hx >= x0 - ttMargin && hx <= x1 + ttMargin)
          ) {
            continue;
          }
          if (
            activeTransSegs2D.some(
              (t) => Math.abs(hx - t.x) < ttMargin && hy >= t.y0 - ttMargin && hy <= t.y1 + ttMargin
            )
          ) {
            continue;
          }
          if (
            Math.abs(hy - tTrackFrontY) < ttMargin &&
            activeFrontSegs2D.some(([x0, x1]) => hx >= x0 - ttMargin && hx <= x1 + ttMargin)
          ) {
            continue;
          }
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
