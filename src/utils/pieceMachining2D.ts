import { BenchGeometryModel, DerivedDimensions, WorkbenchConfig } from '../types/workbench';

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
    const cornerR = Math.min(25, L * 0.45, D * 0.45);
    for (const corner of ['tl', 'tr', 'bl', 'br'] as const) {
      shapes.push({
        kind: 'cornerArc',
        category: 'rounding',
        corner,
        r: cornerR,
        origL: L,
        origW: D,
        color: '#f97316',
        label: 'Arredondamento de Quina (Tampo)',
        sizeLabel: `Raio R ${Math.round(cornerR)} mm (4 cantos)`
      });
    }
    const frameL = dims.frameL;
    const frameD = dims.frameD;
    const innerFrameD = dims.innerFrameD;
    const hingeAbsXTop = frameL / 2 - dims.apronT - dims.legW;

    // Demarcação onde passa a caixa estrutural sob o tampo (beiral + parede das longarinas/cabeceiras + travessa central)
    shapes.push({
      kind: 'rect',
      category: 'box',
      x: ov,
      y: ov,
      w: frameL,
      h: frameD,
      color: '#10b981',
      fill: 'none',
      dashed: true,
      label: 'Caixa Estrutural (Contorno Externo)',
      sizeLabel: `${Math.round(frameL)} × ${Math.round(frameD)} mm (beiral ${ov} mm)`
    });
    shapes.push({
      kind: 'rect',
      category: 'box',
      x: ov + dims.apronT,
      y: ov + dims.apronT,
      w: dims.innerFrameL,
      h: dims.innerFrameD,
      color: '#10b981',
      fill: 'none',
      dashed: true,
      label: 'Caixa Estrutural (Contorno Interno)',
      sizeLabel: `${Math.round(dims.innerFrameL)} × ${Math.round(dims.innerFrameD)} mm (parede ${dims.apronT} mm)`
    });
    shapes.push({
      kind: 'rect',
      category: 'box',
      x: L / 2 - dims.strT / 2,
      y: ov + dims.apronT,
      w: dims.strT,
      h: dims.innerFrameD,
      color: '#10b981',
      fill: 'rgba(16, 185, 129, 0.08)',
      dashed: true,
      label: 'Travessa Divisória Central (Caixa)',
      sizeLabel: `${dims.strT} × ${Math.round(dims.innerFrameD)} mm`
    });
    const sawCutAlongX = 690;
    const sawCutAlongZ = 690;
    const maxInnerHalfX = Math.max(sawCutAlongX / 2, hingeAbsXTop - 55);
    const totalSpanX = maxInnerHalfX * 2;
    const hasSaw =
      Boolean(config.includeTableSaw) &&
      totalSpanX >= sawCutAlongX &&
      innerFrameD >= sawCutAlongZ - (ov + dims.apronT);

    const maxSawTravel = Math.max(0, totalSpanX - sawCutAlongX);
    const sawTravel =
      config.tableSawOffsetMm !== undefined
        ? Math.max(0, Math.min(maxSawTravel, config.tableSawOffsetMm))
        : maxSawTravel;
    const cutCenterX = L / 2 - maxInnerHalfX + sawCutAlongX / 2 + sawTravel;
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

    const routerPlateW = 205;
    const routerPlateD = 164;
    const routerThroughW = 136;
    const routerThroughD = 136;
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
    const routerCY = D / 2 - (innerFrameD / 2 - 10) + routerPlateD / 2 + routerTravelZ;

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
        label: 'Rebaixo Tupia RT0700',
        sizeLabel: '205 × 164 mm (prof. 5 mm)'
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
        label: 'Furo Passante Tupia RT0700',
        sizeLabel: '136 × 136 mm (passante)'
      });
    }

    const miterRotDeg = config.miterSawRotationDeg ?? 0;
    const miterIsRot90 = miterRotDeg === 90 || miterRotDeg === 270;
    const miterCutW = miterIsRot90 ? 660 : 620;
    const miterCutD = miterIsRot90 ? 620 : 660;
    const hasMiter = Boolean(config.includeMiterSaw) && L >= miterCutW && D >= miterCutD;
    const miterStartX = -260;
    const maxMiterX = Math.max(0, L + 260 - miterCutW - miterStartX);
    const miterTravelX =
      config.miterSawOffsetXMm !== undefined
        ? Math.max(0, Math.min(maxMiterX, config.miterSawOffsetXMm))
        : maxMiterX * 0.62;
    const mCutCX = miterStartX + miterCutW / 2 + miterTravelX;
    const miterStartY = -260;
    const maxMiterZ = Math.max(0, D + 260 - miterCutD - miterStartY);
    const miterTravelZ =
      config.miterSawOffsetZMm !== undefined
        ? Math.max(0, Math.min(maxMiterZ, config.miterSawOffsetZMm))
        : maxMiterZ * 0.45;
    const mCutCY = miterStartY + miterCutD / 2 + miterTravelZ;
    const mCutX0 = mCutCX - miterCutW / 2;
    const mCutX1 = mCutCX + miterCutW / 2;
    const mCutY0 = mCutCY - miterCutD / 2;
    const mCutY1 = mCutCY + miterCutD / 2;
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
        sizeLabel: `${Math.round(mCutDrawW)} × ${Math.round(mCutDrawH)} mm (passante p/ apoio -95 mm)`
      });
    }

    const r = (config.dogHoleDiameterMm ?? 20) / 2;
    const spacing = 100;
    const usableHalfX = Math.max(0, frameL / 2 - dims.apronT - r - 15);
    const usableHalfY = Math.max(0, frameD / 2 - dims.apronT - r - 15);
    const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
    const countY = Math.max(1, Math.floor((2 * usableHalfY) / spacing) + 1);
    const startX = L / 2 - ((countX - 1) * spacing) / 2;
    const startY = D / 2 - ((countY - 1) * spacing) / 2;

    const tTrackLayout = config.tTrackLayout ?? 'double_long';
    const isZoned = tTrackLayout === 'zoned';
    const defaultBackY = countY >= 2 ? startY + spacing * 0.5 : ov + dims.apronT + 65;
    const miterRotRad = (miterRotDeg * Math.PI) / 180;
    const mCenterX = mCutCX - Math.sin(miterRotRad) * 100;
    const mCenterY = mCutCY - Math.cos(miterRotRad) * 100;
    const miterFenceX = mCenterX - Math.sin(miterRotRad) * 72;
    const miterFenceY = mCenterY - Math.cos(miterRotRad) * 72;
    const tTrackBackY =
      isZoned && hasMiter && !miterIsRot90
        ? Math.max(ov + dims.apronT + 50, Math.min(D - ov - dims.apronT - 50, miterFenceY))
        : defaultBackY;
    const miterVerticalFenceX =
      isZoned && hasMiter && miterIsRot90
        ? Math.max(ov + dims.apronT + 50, Math.min(L - ov - dims.apronT - 50, miterFenceX))
        : null;
    let tTrackMidY = countY >= 2 ? D - startY - spacing * 0.5 : D - ov - dims.apronT - 65;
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
    const transRightX = countX >= 2 ? L - startX - spacing * 0.5 : L - ov - dims.apronT - 65;
    const transLeftX = L - transRightX;
    const cornerLen = 100;
    const cornerGap = 1;
    const isLShape = tTrackLayout === 'l_shape' && countX >= 2;
    const defHalfX = Math.max(200, L / 2 - (ov + dims.apronT + 60));
    const tTrackLeftX = isLShape ? transLeftX + cornerLen + cornerGap : L / 2 - defHalfX;
    const tTrackRightX = isLShape ? transRightX - cornerLen - cornerGap : L / 2 + defHalfX;
    const tTrackFrontY = countY >= 2 ? D - startY - spacing * 0.5 : D - ov - dims.apronT - 65;
    const hasFrontLine =
      config.includeTTrack &&
      !(tTrackLayout === 'double_long' && Math.abs(tTrackFrontY - tTrackMidY) < 40);
    const tTrackTransY0 = isLShape ? tTrackBackY + cornerLen + cornerGap : tTrackBackY + 45;
    const tTrackTransY1 = Math.max(
      tTrackTransY0 + 200,
      hasFrontLine
        ? tTrackFrontY - cornerLen - cornerGap
        : countY >= 2
          ? D - startY - 20
          : D - ov - dims.apronT - 60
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
        const ry0 = showBack ? tTrackBackY + 45 : defaultBackY;
        const ry1 = hasFrontLine ? tTrackFrontY - 45 : (countY >= 2 ? D - startY - 20 : D - ov - dims.apronT - 60);
        zonedTransTracks.push(
          { x: rLeft, y0: ry0, y1: ry1, label: 'Canal T-Track (Guia Esq. Tupia)' },
          { x: rRight, y0: ry0, y1: ry1, label: 'Canal T-Track (Guia Dir. Tupia)' }
        );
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
      if (!routerCoversFreeSide && !zonedTransTracks.some((t) => Math.abs(t.x - freeSideX) < 80)) {
        const showBack = !hasMiter || !miterIsRot90;
        zonedTransTracks.push({
          x: freeSideX,
          y0: showBack ? tTrackBackY + 45 : defaultBackY,
          y1: hasFrontLine ? tTrackFrontY - 45 : (countY >= 2 ? D - startY - 20 : D - ov - dims.apronT - 60),
          label: 'Canal T-Track (Área Livre)'
        });
      }
    }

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
          res = subtractRange2D(res, cutX0 - 45, cutX1 + 45);
        }
        if (hasRouter && yPos >= routerCY - routerPlateD / 2 - 35 && yPos <= routerCY + routerPlateD / 2 + 35) {
          res = subtractRange2D(res, routerCX - routerPlateW / 2 - 35, routerCX + routerPlateW / 2 + 35);
        }
        if (hasMiter && yPos >= mCutY0 - 35 && yPos <= mCutY1 + 35) {
          res = subtractRange2D(res, mCutX0 - 35, mCutX1 + 35);
        }
        return res.filter(([a, b]) => b - a >= 120);
      };
      const filterTrackY2D = (xPos: number, baseIntervals: Array<[number, number]>) => {
        let res = baseIntervals;
        if (hasSaw && xPos >= cutX0 - 35 && xPos <= cutX1 + 35) {
          res = subtractRange2D(res, cutY0 - 45, D + 45);
        }
        if (hasRouter && xPos >= routerCX - routerPlateW / 2 - 35 && xPos <= routerCX + routerPlateW / 2 + 35) {
          res = subtractRange2D(res, routerCY - routerPlateD / 2 - 35, routerCY + routerPlateD / 2 + 35);
        }
        if (hasMiter && xPos >= mCutX0 - 35 && xPos <= mCutX1 + 35) {
          res = subtractRange2D(res, mCutY0 - 35, mCutY1 + 35);
        }
        return res.filter(([a, b]) => b - a >= 120);
      };

      const showBackTrack2D = !isZoned || !hasMiter || !miterIsRot90;
      const backSegs2D = showBackTrack2D ? filterTrackX2D(tTrackBackY, [[tTrackLeftX, tTrackRightX]]) : [];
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
      const frontSegs2D = hasFrontLine ? filterTrackX2D(tTrackFrontY, [[tTrackLeftX, tTrackRightX]]) : [];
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
        const midSegs2D = filterTrackX2D(tTrackMidY, [[tTrackLeftX, tTrackRightX]]);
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
        for (const sideX of [transLeftX, transRightX]) {
          const isRight = sideX > L / 2;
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
        if (Math.abs(hx - L / 2) < dims.strT / 2 + r + 2) {
          continue; // evita furar sobre o barrote central sob o tampo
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
            const backMinX = isLShape ? transLeftX - 15 : tTrackLeftX;
            const backMaxX = isLShape ? transRightX + 15 : tTrackRightX;
            const hasBackLine2D = !isZoned || !hasMiter || !miterIsRot90;
            if (hasBackLine2D && Math.abs(hy - tTrackBackY) < ttMargin && hx >= backMinX - ttMargin && hx <= backMaxX + ttMargin) continue;
            if (tTrackLayout === 'double_long' && Math.abs(hy - tTrackMidY) < ttMargin && hx >= tTrackLeftX - ttMargin && hx <= tTrackRightX + ttMargin) continue;
            if (
              isLShape &&
              (Math.abs(hx - transLeftX) < ttMargin || Math.abs(hx - transRightX) < ttMargin) &&
              hy >= tTrackBackY - ttMargin &&
              hy <= (hasFrontLine ? tTrackFrontY : tTrackTransY1) + ttMargin
            ) continue;
            if (
              isZoned &&
              zonedTransTracks.some(
                (t) => Math.abs(hx - t.x) < ttMargin && hy >= t.y0 - ttMargin && hy <= t.y1 + ttMargin
              )
            ) continue;
            if (
              hasFrontLine &&
              Math.abs(hy - tTrackFrontY) < ttMargin &&
              hx >= backMinX - ttMargin &&
              hx <= backMaxX + ttMargin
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
    const maxInnerHalfX = Math.max(690 / 2, hingeAbsXTop - 55);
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

    const miterRotDeg = config.miterSawRotationDeg ?? 0;
    const miterIsRot90 = miterRotDeg === 90 || miterRotDeg === 270;
    const miterCutW = miterIsRot90 ? 660 : 620;
    const miterCutD = miterIsRot90 ? 620 : 660;
    const hasMiter = Boolean(config.includeMiterSaw) && L >= miterCutW && D >= miterCutD;
    const miterStartX = -260;
    const maxMiterX = Math.max(0, L + 260 - miterCutW - miterStartX);
    const miterTravelX =
      config.miterSawOffsetXMm !== undefined
        ? Math.max(0, Math.min(maxMiterX, config.miterSawOffsetXMm))
        : maxMiterX * 0.62;
    const mCutCX = miterStartX + miterCutW / 2 + miterTravelX;
    const miterStartY = -260;
    const maxMiterZ = Math.max(0, D + 260 - miterCutD - miterStartY);
    const miterTravelZ =
      config.miterSawOffsetZMm !== undefined
        ? Math.max(0, Math.min(maxMiterZ, config.miterSawOffsetZMm))
        : maxMiterZ * 0.45;
    const mCutCY = miterStartY + miterCutD / 2 + miterTravelZ;
    const mCutX0 = mCutCX - miterCutW / 2;
    const mCutX1 = mCutCX + miterCutW / 2;
    const mCutY0 = mCutCY - miterCutD / 2;
    const mCutY1 = mCutCY + miterCutD / 2;
    const miterNotchDepth = hasMiter ? Math.max(0, 95 - dims.effectiveTopT) : 0;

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
      const hitsFront = hasMiter && mCutY1 >= D / 2 + frameD / 2 - dims.apronT - 10;
      const hitsBack = hasMiter && mCutY0 <= D / 2 - frameD / 2 + dims.apronT + 10;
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
        const nz0 = Math.max(0, origL / 2 + (mCutY0 - D / 2));
        const nz1 = Math.min(origL, origL / 2 + (mCutY1 - D / 2));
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
      }
    } else {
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
      const maxInnerHalfX = Math.max(345, hingeAbsXTop - 55);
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
    for (const bx of [origL / 2 - 190, origL / 2 + 190]) {
      for (const by of [origW / 2 - 223, origW / 2 + 33]) {
        if (bx >= 15 && bx <= origL - 15 && by >= 15 && by <= origW - 15) {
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
