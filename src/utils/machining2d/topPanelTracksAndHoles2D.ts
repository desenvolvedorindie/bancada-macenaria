import { DerivedDimensions, WorkbenchConfig } from '../../types/workbench';
import { computeDogHoleGridMm } from '../engine/dimensions';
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
  ribXsMm: number[];
}

export function appendTopTracksAndDogHoles2D(
  shapes: MachiningShape2D[],
  config: WorkbenchConfig,
  dims: DerivedDimensions,
  ctx: TopTracksAndHolesContext
): void {
  const {
    L, D, ov, frontOv, sideOv, frameOffsetZ,
    hasSaw, cutCenterX, cutX0, cutX1, cutY0,
    hasRouter, routerCX, routerCY, routerPlateW, routerPlateD,
    hasMiter, miterIsRot90, miterRotDeg, mCutCX, mCutX0, mCutX1, mCutY0, mCutY1,
    ribXsMm
  } = ctx;

  const dogGrid = computeDogHoleGridMm(config, dims, frameOffsetZ);
  const r = dogGrid.rDog;
  const spacing = dogGrid.spacing;
  const countX = dogGrid.countX;
  const countY = dogGrid.countZ;
  const startX = L / 2 + dogGrid.startXMm;
  const startY = D / 2 + dogGrid.startZMm;
  const lastY = D / 2 + dogGrid.lastZMm;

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
  if (hasSaw) {
    tTrackMidY = D - 510;
  }

  const transRightX = countX >= 2 ? L - startX - spacing * 0.5 : L - sideOv - dims.apronT - 65;
  const transLeftX = L - transRightX;
  const cornerLen = 100;
  const cornerGap = 0;
  const isLShape = tTrackLayout === 'l_shape' && countX >= 2;
  const tTrackLeftX = isLShape ? transLeftX + 9.5 : 0;
  const tTrackRightX = isLShape ? transRightX - 9.5 : L;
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
      const routerRotDeg2D = config.routerRotationDeg ?? 0;
      const routerIsRot90_2D = routerRotDeg2D === 90 || routerRotDeg2D === 270;
      const fenceOffsetMm = (config.routerKitId ?? 'plate_205x164') !== 'plate_205x164' ? 62 : 68;
      const rLeft = routerIsRot90_2D && routerRotDeg2D === 90
        ? routerCX - fenceOffsetMm
        : Math.max(ov + dims.apronT + 50, snapLeftMid(routerCX - routerPlateW / 2 - 45));
      const rMaxX = routerCX + routerPlateW / 2;
      const rRight = routerIsRot90_2D && routerRotDeg2D === 270
        ? routerCX + fenceOffsetMm
        : hasSaw && cutX0 > rMaxX + 50 && cutX0 - rMaxX <= 280
          ? (rMaxX + cutX0) / 2
          : Math.min(L - ov - dims.apronT - 50, snapRightMid(rMaxX + 45));
      const showBack = !hasMiter || !miterIsRot90;
      const yBreaks: number[] = [];
      if (showBack) yBreaks.push(tTrackBackY);
      if (hasFrontLine) yBreaks.push(tTrackFrontY);
      yBreaks.sort((a, b) => a - b);
      const routerSegs2D: Array<[number, number]> = [];
      let curY = 0;
      for (const yb of yBreaks) {
        if (yb - 50 - curY >= 40) routerSegs2D.push([curY, yb - 50]);
        curY = yb + 50;
      }
      if (D - curY >= 40) routerSegs2D.push([curY, D]);
      for (const [ry0, ry1] of routerSegs2D) {
        if (ry1 - ry0 >= 40) {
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
        y0: showBack ? tTrackBackY + 50 : defaultBackY,
        y1: hasFrontLine ? tTrackFrontY - 50 : countY >= 2 ? D - startY - 20 : D - ov - dims.apronT - 60,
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
      if (hasSaw && !config.closeTableSawCutout && yPos >= cutY0 - 35) {
        res = subtractRange2D(res, cutX0, cutX1);
      }
      if (hasRouter && yPos >= routerCY - routerPlateD / 2 - 35 && yPos <= routerCY + routerPlateD / 2 + 35) {
        res = subtractRange2D(res, routerCX - routerPlateW / 2, routerCX + routerPlateW / 2);
      }
      if (hasMiter && !config.closeMiterCutout && yPos >= mCutY0 - 35 && yPos <= mCutY1 + 35) {
        res = subtractRange2D(res, mCutX0, mCutX1);
      }
      return res.filter(([a, b]) => b - a >= 40);
    };
    const filterTrackY2D = (xPos: number, baseIntervals: Array<[number, number]>) => {
      let res = baseIntervals;
      if (hasSaw && !config.closeTableSawCutout && xPos >= cutX0 - 35 && xPos <= cutX1 + 35) {
        res = subtractRange2D(res, cutY0, D);
      }
      if (hasRouter && xPos >= routerCX - routerPlateW / 2 - 35 && xPos <= routerCX + routerPlateW / 2 + 35) {
        res = subtractRange2D(res, routerCY - routerPlateD / 2, routerCY + routerPlateD / 2);
      }
      if (hasMiter && !config.closeMiterCutout && xPos >= mCutX0 - 35 && xPos <= mCutX1 + 35) {
        res = subtractRange2D(res, mCutY0, mCutY1);
      }
      return res.filter(([a, b]) => b - a >= 40);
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
          const addInter2D = (ix: number, iy: number) => {
            shapes.push({
              kind: 'rect',
              category: 'tTrack',
              x: ix - 9.5,
              y: iy - cornerLen / 2,
              w: 19,
              h: cornerLen,
              color: '#0ea5e9',
              fill: 'rgba(14, 165, 233, 0.4)',
              label: 'Interseção T-Track 100 mm',
              sizeLabel: '100 × 19 mm (Junção 90°)'
            });
          };
          if (
            showBackTrack2D &&
            (Math.abs(y0 - (tTrackBackY + 50)) < 5 || Math.abs(y1 - (tTrackBackY - 50)) < 5) &&
            backSegs2D.some(([a, b]) => a <= tr.x + 10 && b >= tr.x - 10)
          ) {
            addInter2D(tr.x, tTrackBackY);
          }
          if (
            hasFrontLine &&
            (Math.abs(y0 - (tTrackFrontY + 50)) < 5 || Math.abs(y1 - (tTrackFrontY - 50)) < 5) &&
            frontSegs2D.some(([a, b]) => a <= tr.x + 10 && b >= tr.x - 10)
          ) {
            addInter2D(tr.x, tTrackFrontY);
          }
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
        const sideY0 = isLShape && backTouchesCorner ? tTrackBackY + 50 : tTrackBackY - 9.5;
        const sideY1 = isLShape && frontTouchesCorner ? tTrackFrontY - 50 : endFrontY;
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
          const addIntersection2D = (cx: number, cy: number) => {
            shapes.push({
              kind: 'rect',
              category: 'tTrack',
              x: cx - 9.5,
              y: cy - cornerLen / 2,
              w: 19,
              h: cornerLen,
              color: '#0ea5e9',
              fill: 'rgba(14, 165, 233, 0.4)',
              label: 'Interseção T-Track 100 mm',
              sizeLabel: '100 × 19 mm (Junção 90°)'
            });
          };
          const transTouchesBack = transSegs2D.some(([a]) => Math.abs(a - sideY0) < 5);
          if (backTouchesCorner && transTouchesBack) {
            addIntersection2D(sideX, tTrackBackY);
          }
          const transTouchesFront = transSegs2D.some(([, b]) => Math.abs(b - sideY1) < 5);
          if (frontTouchesCorner && transTouchesFront) {
            addIntersection2D(sideX, tTrackFrontY);
          }
        }
      }
    }
  }

  if (config.includeDogHoles) {
    const ttMargin = r + 10;

    for (let ix = 0; ix < countX; ix++) {
      const hx = startX + ix * spacing;
      if (ribXsMm.some((rx) => Math.abs(hx - (L / 2 + rx)) < dims.strT / 2 + r + 2)) {
        continue;
      }
      for (let iz = 0; iz < countY; iz++) {
        const hy = startY + iz * spacing;
        if (hasSaw && hx >= cutX0 - r - 15 && hx <= cutX1 + r + 15 && hy >= cutY0 - r - 15) {
          const insideSawCover =
            hx >= cutX0 + r + 15 &&
            hx <= cutX1 - r - 15 &&
            hy >= cutY0 + r + 15 &&
            hy <= D - r - 15;
          if (!insideSawCover) continue;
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
          hx > mCutX0 - r &&
          hx < mCutX1 + r &&
          hy > mCutY0 - r &&
          hy < mCutY1 + r
        ) {
          const insideCover =
            hx >= mCutX0 + r + 4 &&
            hx <= mCutX1 - r - 4 &&
            hy >= mCutY0 + r + 4 &&
            hy <= mCutY1 - r - 4;
          if (!insideCover) continue;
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
