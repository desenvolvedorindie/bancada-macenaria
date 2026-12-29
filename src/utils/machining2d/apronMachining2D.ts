import { DerivedDimensions, WorkbenchConfig } from '../../types/workbench';
import { computeWallLatchOffsetMm, getDogHoleSpacingMm } from '../engine/dimensions';
import { computeMiterCutoutBoundsMm } from '../optimizer/miterBounds';
import { appendApronSidePocketSlots2D, appendMiterStandApronBolts2D } from './apronMiterBolts2D';
import { computeApronDogHoleYFromTopMm, computeFrontApronDogHoleXsMm, MachiningCategory, MachiningShape2D } from './types';

export function appendApronMachining2D(
  shapes: MachiningShape2D[],
  pieceKey: 'apron_long' | 'apron_side',
  instanceIndex: number,
  origL: number,
  origW: number,
  config: WorkbenchConfig,
  dims: DerivedDimensions
): void {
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
  const miterIsRot90 = mbApron.isRot90;
  const hasMiter = mbApron.hasMiter;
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

  const apronNotches: Array<{
    x0: number;
    x1: number;
    h: number;
    category: MachiningCategory;
    color: string;
    fill: string;
    label: string;
  }> = [];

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

  const isInsideNotch = (px: number) => apronNotches.some((n) => px >= n.x0 - 5 && px <= n.x1 + 5);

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
      const latchOff = computeWallLatchOffsetMm(config, dims);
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
        const trackY = origW - 45.5;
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
        let curX = !leftHitMiter ? 9.5 : 0;
        const maxX = origL - (!rightSideHasVise && !rightHitMiter ? 9.5 : 0);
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
        const dogSpacing = getDogHoleSpacingMm(config);
        const dogEdgeGuide = config.dogHoleEdgeGuideMm ?? 96;
        const dogY = computeApronDogHoleYFromTopMm({
          apronH: origW,
          dogR,
          spacing: dogSpacing,
          edgeGuideMm: dogEdgeGuide,
          includeTTrack: Boolean(config.includeFrontApronTTrack)
        });
        const xs = computeFrontApronDogHoleXsMm({
          innerFrameL: origL,
          strT: dims.strT,
          strH: dims.strH,
          dogR,
          spacing: dogSpacing,
          edgeGuideMm: dogEdgeGuide,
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

    if (
      hasMiter &&
      config.includeLowerShelf &&
      ((instanceIndex === 0 && miterOpenFront) || (instanceIndex === 1 && miterOpenBack))
    ) {
      appendMiterStandApronBolts2D({
        shapes,
        axis: 'long',
        origL,
        origW,
        config,
        dims,
        mbApron,
        frameL,
        frameD,
        frameOffsetZ
      });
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
      const sideTrackY = origW - 45.5;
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
        const dogSpacing = getDogHoleSpacingMm(config);
        const dogEdgeGuide = config.dogHoleEdgeGuideMm ?? 96;
        const sideDogY = computeApronDogHoleYFromTopMm({
          apronH: origW,
          dogR,
          spacing: dogSpacing,
          edgeGuideMm: dogEdgeGuide,
          includeTTrack: Boolean(config.includeFrontApronTTrack)
        });
        const xs = computeFrontApronDogHoleXsMm({
          innerFrameL: origL,
          strT: 0,
          dogR,
          spacing: dogSpacing,
          edgeGuideMm: dogEdgeGuide,
          anchorFrom: 'right',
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

    appendApronSidePocketSlots2D(shapes, origL, dims.innerFrameD, isInsideNotch);

    if (
      hasMiter &&
      config.includeLowerShelf &&
      ((instanceIndex === 0 && miterOpenLeft) || (instanceIndex === 1 && miterOpenRight))
    ) {
      appendMiterStandApronBolts2D({
        shapes,
        axis: 'side',
        origL,
        origW,
        config,
        dims,
        mbApron,
        frameL,
        frameD,
        frameOffsetZ
      });
    }
  }
}
