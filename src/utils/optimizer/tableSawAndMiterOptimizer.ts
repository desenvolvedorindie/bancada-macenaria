import { DerivedDimensions, WorkbenchConfig } from '../../types/workbench';
import {
  computeMiterCutoutBoundsMm,
  MITER_CUT_DEPTH_MM,
  MITER_CUT_WIDTH_MM,
  MITER_EDGE_INSET_MM
} from './miterBounds';

export interface OptimalTableSawResult {
  offsetMm: number;
  reason: string;
}

export interface OptimalMiterSawResult {
  offsetXMm: number;
  offsetZMm: number;
  reason: string;
}

/**
 * Calcula a posição X ideal da Serra de Bancada Bosch GTS 254,
 * alinhando o recorte (690 × 690 mm) entre as colunas de Dog Holes,
 * evitando colisões com Tupia / Esquadria e preservando os T-Tracks.
 */
export function computeOptimalTableSawPosition(
  config: WorkbenchConfig,
  dims: DerivedDimensions
): OptimalTableSawResult {
  const L = config.tableLengthMm;
  const D = config.tableDepthMm;
  const isBackOnlyOv = config.overhangMode === 'back_only';
  const ov = config.overhangMm;
  const frontOv = isBackOnlyOv ? 0 : ov;
  const apronT = dims.apronT;
  const frameL = dims.frameL;
  const frameD = dims.frameD;
  const innerFrameD = dims.innerFrameD;

  const hingeAbsXTop = frameL / 2 - apronT - dims.legW;
  const sawMaxInnerHalfX = Math.max(690 / 2, hingeAbsXTop);
  const maxSawTravel = Math.max(0, Math.floor((sawMaxInnerHalfX * 2 - 690) / 5) * 5);

  const routerMaxInnerHalfX = Math.max(690 / 2, hingeAbsXTop - 55);
  const isFnicelC8 = (config.routerKitId ?? 'plate_205x164') === 'fnicel_c8_240x200';
  const routerRotDeg = config.routerRotationDeg ?? 0;
  const routerIsRot90 = routerRotDeg === 90 || routerRotDeg === 270;
  const baseRouterW = isFnicelC8 ? 240 : 205;
  const baseRouterD = isFnicelC8 ? 200 : 164;
  const routerPlateW = routerIsRot90 ? baseRouterD : baseRouterW;
  const routerPlateD = routerIsRot90 ? baseRouterW : baseRouterD;
  const hasRouter =
    Boolean(config.includeRouterTable) &&
    routerMaxInnerHalfX * 2 >= routerPlateW &&
    innerFrameD >= routerPlateD + 20;
  const maxRouterX = Math.max(0, routerMaxInnerHalfX * 2 - routerPlateW);
  const routerTravelX =
    config.routerOffsetXMm !== undefined
      ? Math.max(0, Math.min(maxRouterX, config.routerOffsetXMm))
      : maxRouterX * 0.15;
  const routerCX = -routerMaxInnerHalfX + routerPlateW / 2 + routerTravelX;
  const maxRouterZ = Math.max(0, innerFrameD - routerPlateD - 20);
  const routerTravelZ =
    config.routerOffsetZMm !== undefined
      ? Math.max(0, Math.min(maxRouterZ, config.routerOffsetZMm))
      : maxRouterZ * 0.5;
  const routerCZ = -(innerFrameD / 2 - 10) + routerPlateD / 2 + routerTravelZ;
  const rMinX = routerCX - routerPlateW / 2;
  const rMaxX = routerCX + routerPlateW / 2;
  const rMaxZ = routerCZ + routerPlateD / 2;

  const miterB2 = computeMiterCutoutBoundsMm(config, dims);
  const hasMiter = miterB2.hasMiter;
  const mCutMinX = miterB2.mCutMinX;
  const mCutMaxX = miterB2.mCutMaxX;
  const mCutMaxZ = miterB2.mCutMaxZ;

  const spacing = 100;
  const rDog = (config.dogHoleDiameterMm ?? 20) / 2;
  const dogMargin = config.dogHoleMarginMm ?? 55;
  const usableHalfX = Math.max(0, frameL / 2 - apronT - rDog - dogMargin);
  const usableHalfZ = Math.max(0, frameD / 2 - apronT - rDog - dogMargin);
  const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
  const countZ = Math.max(1, Math.floor((2 * usableHalfZ) / spacing) + 1);
  const startX = -((countX - 1) * spacing) / 2;
  const startZ = -((countZ - 1) * spacing) / 2;

  const sawMinZ = D / 2 - 690;
  const transRightX = countX >= 2 ? -startX - spacing * 0.5 : L / 2 - ov - apronT - 65;
  const transLeftX = -transRightX;

  let bestScore = -Infinity;
  let bestOffset = maxSawTravel;
  let bestReason = 'Alinhada na bancada';

  for (let ox = 0; ox <= maxSawTravel; ox += 5) {
    const cx = -sawMaxInnerHalfX + 690 / 2 + ox;
    const minX = cx - 690 / 2;
    const maxX = cx + 690 / 2;
    let score = 0;

    if (hasRouter && rMaxZ >= sawMinZ - 50) {
      const dx = Math.max(0, Math.max(rMinX - maxX, minX - rMaxX));
      if (dx < 55) score -= 100000;
      else score += Math.min(200, dx * 0.4);
    }

    if (hasMiter && mCutMaxZ >= sawMinZ - 50) {
      const dx = Math.max(0, Math.max(mCutMinX - maxX, minX - mCutMaxX));
      if (dx < 55) score -= 100000;
      else score += Math.min(200, dx * 0.4);
    }

    if (config.includeDogHoles) {
      let lostHoles = 0;
      let minColClearance = Infinity;
      for (let ix = 0; ix < countX; ix++) {
        const hx = startX + ix * spacing;
        if (hx >= minX - rDog - 15 && hx <= maxX + rDog + 15) {
          for (let iz = 0; iz < countZ; iz++) {
            const hz = startZ + iz * spacing;
            if (hz >= sawMinZ - rDog - 15) lostHoles++;
          }
        } else {
          const d = Math.min(Math.abs(hx - minX), Math.abs(hx - maxX)) - rDog;
          if (d < minColClearance) minColClearance = d;
        }
      }
      score -= lostHoles * 18;
      if (minColClearance < 22) score -= 220;
      else if (minColClearance >= 28 && minColClearance <= 65) score += 140;
    }

    if (config.includeTTrack && (config.tTrackLayout ?? 'double_long') === 'l_shape') {
      if (minX <= transLeftX + 35 && maxX >= transRightX - 35) {
        score -= 150;
      } else if (minX > transLeftX + 40 || maxX < transRightX - 40) {
        score += 120;
      }
    }

    const edgeDist = Math.min(ox, maxSawTravel - ox);
    score += Math.max(0, 100 - edgeDist * 0.15);

    if (score > bestScore) {
      bestScore = score;
      bestOffset = ox;
      bestReason = config.includeDogHoles
        ? 'Alinhada entre colunas de Dog Holes e T-Tracks'
        : 'Posicionada na área livre com preservação dos T-Tracks';
    }
  }

  return { offsetMm: bestOffset, reason: bestReason };
}

/**
 * Calcula a posição ideal (X, Z) da Serra de Esquadria Bosch 254 mm,
 * alinhando o batente (e o T-Track da esquadria) exatamente no ponto médio entre
 * Dog Holes, sem colidir com a Serra de Bancada ou a Tupia.
 */
export function computeOptimalMiterSawPosition(
  config: WorkbenchConfig,
  dims: DerivedDimensions
): OptimalMiterSawResult {
  const L = config.tableLengthMm;
  const D = config.tableDepthMm;
  const isBackOnlyOv = config.overhangMode === 'back_only';
  const ov = config.overhangMm;
  const sideOv = isBackOnlyOv ? 0 : ov;
  const frontOv = isBackOnlyOv ? 0 : ov;
  const frameOffsetZ = isBackOnlyOv ? ov / 2 : 0;
  const apronT = dims.apronT;
  const frameL = dims.frameL;
  const frameD = dims.frameD;
  const innerFrameD = dims.innerFrameD;

  const rotDeg = config.miterSawRotationDeg ?? 0;
  const rotRad = (rotDeg * Math.PI) / 180;
  const isRot90 = rotDeg === 90 || rotDeg === 270;
  const cutW = isRot90 ? MITER_CUT_DEPTH_MM : MITER_CUT_WIDTH_MM;
  const cutD = isRot90 ? MITER_CUT_WIDTH_MM : MITER_CUT_DEPTH_MM;

  const miterStartX = -L / 2 - 260;
  const maxMiterX = Math.max(0, L / 2 + 260 - cutW - miterStartX);
  const miterStartZ = -D / 2 - 260;
  const maxMiterZ = Math.max(0, D / 2 + 260 - cutD - miterStartZ);

  const curX =
    config.miterSawOffsetXMm !== undefined
      ? Math.max(0, Math.min(maxMiterX, config.miterSawOffsetXMm))
      : Math.round((maxMiterX * 0.62) / 5) * 5;
  const curZ =
    config.miterSawOffsetZMm !== undefined
      ? Math.max(0, Math.min(maxMiterZ, config.miterSawOffsetZMm))
      : Math.round((maxMiterZ * 0.45) / 5) * 5;

  const hingeAbsXTop = frameL / 2 - apronT - dims.legW;
  const sawMaxInnerHalfX = Math.max(690 / 2, hingeAbsXTop);
  const hasTableSaw = Boolean(config.includeTableSaw) && sawMaxInnerHalfX * 2 >= 690 && D >= 690;
  const maxSawTravel = Math.max(0, Math.floor((sawMaxInnerHalfX * 2 - 690) / 5) * 5);
  const sawTravel =
    config.tableSawOffsetMm !== undefined
      ? Math.max(0, Math.min(maxSawTravel, config.tableSawOffsetMm))
      : maxSawTravel;
  const sawCX = -sawMaxInnerHalfX + 690 / 2 + sawTravel;
  const sawMinX = sawCX - 690 / 2;
  const sawMaxX = sawCX + 690 / 2;
  const sawMinZ = D / 2 - 690;
  const sawMaxZ = D / 2;

  const routerMaxInnerHalfX = Math.max(690 / 2, hingeAbsXTop - 55);
  const isFnicelC8 = (config.routerKitId ?? 'plate_205x164') === 'fnicel_c8_240x200';
  const routerRotDeg = config.routerRotationDeg ?? 0;
  const routerIsRot90 = routerRotDeg === 90 || routerRotDeg === 270;
  const baseRouterW = isFnicelC8 ? 240 : 205;
  const baseRouterD = isFnicelC8 ? 200 : 164;
  const routerPlateW = routerIsRot90 ? baseRouterD : baseRouterW;
  const routerPlateD = routerIsRot90 ? baseRouterW : baseRouterD;
  const hasRouter =
    Boolean(config.includeRouterTable) &&
    routerMaxInnerHalfX * 2 >= routerPlateW &&
    innerFrameD >= routerPlateD + 20;
  const maxRouterX = Math.max(0, routerMaxInnerHalfX * 2 - routerPlateW);
  const routerTravelX =
    config.routerOffsetXMm !== undefined
      ? Math.max(0, Math.min(maxRouterX, config.routerOffsetXMm))
      : maxRouterX * 0.15;
  const routerCX = -routerMaxInnerHalfX + routerPlateW / 2 + routerTravelX;
  const maxRouterZ = Math.max(0, innerFrameD - routerPlateD - 20);
  const routerTravelZ =
    config.routerOffsetZMm !== undefined
      ? Math.max(0, Math.min(maxRouterZ, config.routerOffsetZMm))
      : maxRouterZ * 0.5;
  const routerCZ = -(innerFrameD / 2 - 10) + routerPlateD / 2 + routerTravelZ;
  const rMinX = routerCX - routerPlateW / 2;
  const rMaxX = routerCX + routerPlateW / 2;
  const rMinZ = routerCZ - routerPlateD / 2;
  const rMaxZ = routerCZ + routerPlateD / 2;

  const spacing = 100;
  const rDog = (config.dogHoleDiameterMm ?? 20) / 2;
  const dogMargin = config.dogHoleMarginMm ?? 55;
  const usableHalfX = Math.max(0, frameL / 2 - apronT - rDog - dogMargin);
  const usableHalfZ = Math.max(0, frameD / 2 - apronT - rDog - dogMargin);
  const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
  const countZ = Math.max(1, Math.floor((2 * usableHalfZ) / spacing) + 1);
  const startX = -((countX - 1) * spacing) / 2;
  const startZ = -((countZ - 1) * spacing) / 2 + frameOffsetZ;

  const candX: number[] = [];
  const candZ: number[] = [];
  const miterInnerHalfX = Math.max(cutW / 2, hingeAbsXTop - 55);
  const miterInnerHalfZ = Math.max(cutD / 2, frameD / 2 - apronT - dims.legD - 15);
  const edgeSlideXMin = Math.max(0, Math.round(L / 2 + 260 - miterInnerHalfX));
  const edgeSlideXMax = Math.max(edgeSlideXMin, Math.round(L / 2 + 260 + miterInnerHalfX - cutW));
  const edgeSlideZMin = Math.max(0, Math.round(D / 2 + 260 + frameOffsetZ - miterInnerHalfZ));
  const edgeSlideZMax = Math.max(
    edgeSlideZMin,
    Math.round(D / 2 + 260 + frameOffsetZ + miterInnerHalfZ - cutD)
  );
  const frontInnerZ = D / 2 - frontOv - apronT;
  const backInnerZ = -D / 2 + ov + apronT;
  const leftInnerX = -L / 2 + sideOv + apronT;
  const rightInnerX = L / 2 - sideOv - apronT;

  if (isRot90) {
    const targetX =
      rotDeg === 90
        ? Math.round(rightInnerX - MITER_EDGE_INSET_MM - cutW / 2 - miterStartX)
        : Math.round(leftInnerX + MITER_EDGE_INSET_MM - cutW / 2 - miterStartX);
    candX.push(Math.max(0, Math.min(maxMiterX, targetX)));
    if (config.includeDogHoles && countZ >= 2) {
      for (let k = 0; k < countZ - 1; k++) {
        const targetZ = startZ + (k + 0.5) * spacing;
        const oz = Math.round(targetZ - miterStartZ - cutD / 2);
        if (oz >= edgeSlideZMin && oz <= edgeSlideZMax) candZ.push(oz);
      }
    }
    if (candZ.length === 0) {
      for (let oz = edgeSlideZMin; oz <= edgeSlideZMax; oz += 20) candZ.push(oz);
    }
  } else {
    const targetZ =
      rotDeg === 180
        ? Math.round(backInnerZ + MITER_EDGE_INSET_MM - cutD / 2 - miterStartZ)
        : Math.round(frontInnerZ - MITER_EDGE_INSET_MM - cutD / 2 - miterStartZ);
    candZ.push(Math.max(0, Math.min(maxMiterZ, targetZ)));
    if (config.includeDogHoles && countX >= 2) {
      for (let k = 0; k < countX - 1; k++) {
        const targetX = startX + (k + 0.5) * spacing;
        const ox = Math.round(targetX - miterStartX - cutW / 2);
        if (ox >= edgeSlideXMin && ox <= edgeSlideXMax) candX.push(ox);
      }
    }
    if (candX.length === 0) {
      for (let ox = edgeSlideXMin; ox <= edgeSlideXMax; ox += 20) candX.push(ox);
    }
  }

  let bestScore = -Infinity;
  let bestX = curX;
  let bestZ = curZ;

  for (const ox of candX) {
    for (const oz of candZ) {
      const mb = computeMiterCutoutBoundsMm(
        { ...config, miterSawOffsetXMm: ox, miterSawOffsetZMm: oz },
        dims
      );
      const minX = mb.mCutMinX;
      const maxX = mb.mCutMaxX;
      const minZ = mb.mCutMinZ;
      const maxZ = mb.mCutMaxZ;
      const fenceX = mb.miterCenterX - Math.sin(rotRad) * 72;
      const fenceZ = mb.miterCenterZ - Math.cos(rotRad) * 72;

      let score = 0;

      if (hasTableSaw) {
        const dx = Math.max(0, Math.max(sawMinX - maxX, minX - sawMaxX));
        const dz = Math.max(0, Math.max(sawMinZ - maxZ, minZ - sawMaxZ));
        const gap = Math.max(dx, dz);
        if (gap < 55) score -= 100000;
        else score += Math.min(200, gap * 0.4);
      }

      if (hasRouter) {
        const dx = Math.max(0, Math.max(rMinX - maxX, minX - rMaxX));
        const dz = Math.max(0, Math.max(rMinZ - maxZ, minZ - rMaxZ));
        const gap = Math.max(dx, dz);
        if (gap < 55) score -= 100000;
        else score += Math.min(200, gap * 0.4);
      }

      if (isRot90) {
        if (fenceX < -L / 2 + sideOv + apronT + 50 || fenceX > L / 2 - sideOv - apronT - 50) {
          score -= 5000;
        }
      } else {
        if (fenceZ < -D / 2 + ov + apronT + 50 || fenceZ > D / 2 - frontOv - apronT - 50) {
          score -= 5000;
        }
      }

      if (config.includeDogHoles) {
        let lostHoles = 0;
        let minEdgeClearance = Infinity;
        for (let ix = 0; ix < countX; ix++) {
          const hx = startX + ix * spacing;
          for (let iz = 0; iz < countZ; iz++) {
            const hz = startZ + iz * spacing;
            const inX = hx >= minX - rDog - 15 && hx <= maxX + rDog + 15;
            const inZ = hz >= minZ - rDog - 15 && hz <= maxZ + rDog + 15;
            if (inX && inZ) {
              lostHoles++;
            } else {
              const dx = hx < minX ? minX - hx : hx > maxX ? hx - maxX : 0;
              const dz = hz < minZ ? minZ - hz : hz > maxZ ? hz - maxZ : 0;
              const d = Math.hypot(dx, dz) - rDog;
              if (d < minEdgeClearance) minEdgeClearance = d;
            }
          }
        }
        score -= lostHoles * 18;
        if (minEdgeClearance < 22) score -= 180;
        else if (minEdgeClearance >= 28 && minEdgeClearance <= 70) score += 120;
      }

      score -= 0.02 * (Math.abs(ox - curX) + Math.abs(oz - curZ));

      if (score > bestScore) {
        bestScore = score;
        bestX = ox;
        bestZ = oz;
      }
    }
  }

  return {
    offsetXMm: bestX,
    offsetZMm: bestZ,
    reason: config.includeDogHoles
      ? 'Batente alinhado entre Dog Holes (T-Track coincidente)'
      : 'Posicionada na área livre sem colisões'
  };
}
