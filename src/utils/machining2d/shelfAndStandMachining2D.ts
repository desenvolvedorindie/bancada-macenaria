import { DerivedDimensions, WorkbenchConfig } from '../../types/workbench';
import { computeMiterCleatLocalZ } from '../engine/dimensions';
import { computeMiterCutoutBoundsMm } from '../optimizer/miterBounds';
import { MachiningShape2D } from './types';

export function appendShelfAndStandMachining2D(
  shapes: MachiningShape2D[],
  pieceKey: string,
  origL: number,
  origW: number,
  config: WorkbenchConfig,
  dims: DerivedDimensions
): void {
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

    if (config.includeMiterSaw) {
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
      const { bottomCleatZ: bottomCleatZM } = computeMiterCleatLocalZ({
        miterRotDeg,
        boxD: boxD / 1000,
        pedT: pedT / 1000,
        bottomCleatD: bottomCleatD / 1000,
        maxLocalZOnShelf: maxLocalZOnShelf / 1000,
        standCZ: standCZ / 1000,
        frameOffsetZ: frameOffsetZ / 1000,
        strCount: config.stretcherCount ?? 1,
        strPairZ: Math.min(dims.legCrossRailLength / 2 - dims.strT - 40, dims.legCrossRailLength * 0.28) / 1000
      });
      const bottomCleatZ = bottomCleatZM * 1000;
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
}
