import { DerivedDimensions, WorkbenchConfig } from '../../types/workbench';
import { MachiningShape2D } from './types';

export function appendMiterStandApronBolts2D(opts: {
  shapes: MachiningShape2D[];
  axis: 'long' | 'side';
  origL: number;
  origW: number;
  config: WorkbenchConfig;
  dims: DerivedDimensions;
  mbApron: {
    rotRad: number;
    isRot90: boolean;
    miterCenterX: number;
    miterCenterZ: number;
    openBack: boolean;
    openFront: boolean;
    openLeft: boolean;
    openRight: boolean;
  };
  frameL: number;
  frameD: number;
  frameOffsetZ: number;
}) {
  const { shapes, axis, origL, origW, config, dims, mbApron, frameL, frameD, frameOffsetZ } = opts;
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

  let backW = 0;
  let standCenter = 0;
  if (axis === 'long') {
    const rawHalfW = mbApron.isRot90 ? 170 : 250;
    const pedCX = mbApron.miterCenterX - Math.sin(miterRotRad) * 30;
    const minBX = -frameL / 2 + dims.apronT;
    const maxBX = frameL / 2 - dims.apronT;
    let sx0 = Math.max(minBX, pedCX - rawHalfW);
    let sx1 = Math.min(maxBX, pedCX + rawHalfW);
    if (mbApron.openLeft || sx0 - minBX < 45) sx0 = minBX;
    if (mbApron.openRight || maxBX - sx1 < 45) sx1 = maxBX;
    backW = sx1 - sx0 - 2 * shelfT;
    standCenter = (sx0 + sx1) / 2;
  } else {
    const rawHalfD = mbApron.isRot90 ? 250 : 170;
    const pedCZ = mbApron.miterCenterZ - Math.cos(miterRotRad) * 30;
    const minBZ = frameOffsetZ - (frameD / 2 - dims.apronT);
    const maxBZ = frameOffsetZ + (frameD / 2 - dims.apronT);
    let sz0 = Math.max(minBZ, pedCZ - rawHalfD);
    let sz1 = Math.min(maxBZ, pedCZ + rawHalfD);
    if (mbApron.openBack || sz0 - minBZ < 45) sz0 = minBZ;
    if (mbApron.openFront || maxBZ - sz1 < 45) sz1 = maxBZ;
    backW = sz1 - sz0 - 2 * shelfT;
    standCenter = (sz0 + sz1) / 2 - frameOffsetZ;
  }

  if (apronBoltY2D < origW - 12 && apronBoltY2D > -(miterBaseY - shelfT) + 10 && backW > 100) {
    for (const b of [-backW * 0.32, backW * 0.32]) {
      const cx = origL / 2 + standCenter + b;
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

export function appendApronSidePocketSlots2D(
  shapes: MachiningShape2D[],
  origL: number,
  innerFrameD: number,
  isInsideNotch: (px: number) => boolean
) {
  const slotLen = 36;
  const slotW = 9;
  const halfSpan = innerFrameD / 2 - 55;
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
