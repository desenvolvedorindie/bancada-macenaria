import { DerivedDimensions, WorkbenchConfig } from '../types/workbench';

export const MITER_CUT_WIDTH_MM = 620;
export const MITER_CUT_DEPTH_MM = 640;
export const MITER_CENTER_OFFSET_MM = 55;
export const MITER_EDGE_INSET_MM = 335;
export const MITER_FRONT_ARM_CLEARANCE_MM = 186; // raio externo exato da base do arco semicircular frontal (scaleArcBase: 178 + 8 = 186 mm) encostado rente por dentro do quadro estrutural
export const MITER_REAR_CLEARANCE_MM = 335; // folga traseira atrás do eixo de bisel

export interface MiterCutoutBoundsMm {
  hasMiter: boolean;
  rotDeg: number;
  rotRad: number;
  isRot90: boolean;
  cutW: number;
  cutD: number;
  mCutCX: number;
  mCutCZ: number;
  mCutMinX: number;
  mCutMaxX: number;
  mCutMinZ: number;
  mCutMaxZ: number;
  miterCenterX: number;
  miterCenterZ: number;
  openBack: boolean;
  openFront: boolean;
  openLeft: boolean;
  openRight: boolean;
}

export function computeMiterCutoutBoundsMm(
  config: WorkbenchConfig,
  dims: DerivedDimensions
): MiterCutoutBoundsMm {
  const L = config.tableLengthMm;
  const D = config.tableDepthMm;
  const ov = config.overhangMm;
  const isBackOnlyOv = config.overhangMode === 'back_only';
  const sideOv = isBackOnlyOv ? 0 : ov;
  const frontOv = isBackOnlyOv ? 0 : ov;
  const apronT = dims.apronT;
  const frontInnerZ = D / 2 - frontOv - apronT;
  const backInnerZ = -D / 2 + ov + apronT;
  const leftInnerX = -L / 2 + sideOv + apronT;
  const rightInnerX = L / 2 - sideOv - apronT;

  const rotDeg = config.miterSawRotationDeg ?? 0;
  const rotRad = (rotDeg * Math.PI) / 180;
  const isRot90 = rotDeg === 90 || rotDeg === 270;
  const baseCutW = isRot90 ? MITER_CUT_DEPTH_MM : MITER_CUT_WIDTH_MM;
  const baseCutD = isRot90 ? MITER_CUT_WIDTH_MM : MITER_CUT_DEPTH_MM;
  const hasMiter = Boolean(config.includeMiterSaw) && L >= baseCutW && D >= baseCutD;

  const miterStartX = -L / 2 - 260;
  const maxMiterX = Math.max(0, L / 2 + 260 - baseCutW - miterStartX);
  const miterStartZ = -D / 2 - 260;
  const maxMiterZ = Math.max(0, D / 2 + 260 - baseCutD - miterStartZ);

  const slideX =
    config.miterSawOffsetXMm !== undefined
      ? Math.max(0, Math.min(maxMiterX, config.miterSawOffsetXMm))
      : maxMiterX * 0.62;
  const slideZ =
    config.miterSawOffsetZMm !== undefined
      ? Math.max(0, Math.min(maxMiterZ, config.miterSawOffsetZMm))
      : maxMiterZ * 0.45;

  // Base inferior da serra fica atrás da face interna do quadro estrutural (sem cortar longarina/cabeceira),
  // enquanto o recorte do tampo abre até a borda externa para a mesa giratória passar livre por cima.
  let miterCenterX = 0;
  let miterCenterZ = 0;
  let mCutMinX = 0;
  let mCutMaxX = 0;
  let mCutMinZ = 0;
  let mCutMaxZ = 0;

  if (rotDeg === 0) {
    miterCenterX = miterStartX + baseCutW / 2 + slideX;
    miterCenterZ = frontInnerZ - MITER_FRONT_ARM_CLEARANCE_MM;
    mCutMinX = miterCenterX - MITER_CUT_WIDTH_MM / 2;
    mCutMaxX = miterCenterX + MITER_CUT_WIDTH_MM / 2;
    mCutMinZ = miterCenterZ - MITER_REAR_CLEARANCE_MM;
    mCutMaxZ = D / 2;
  } else if (rotDeg === 180) {
    miterCenterX = miterStartX + baseCutW / 2 + slideX;
    miterCenterZ = backInnerZ + MITER_FRONT_ARM_CLEARANCE_MM;
    mCutMinX = miterCenterX - MITER_CUT_WIDTH_MM / 2;
    mCutMaxX = miterCenterX + MITER_CUT_WIDTH_MM / 2;
    mCutMinZ = -D / 2;
    mCutMaxZ = miterCenterZ + MITER_REAR_CLEARANCE_MM;
  } else if (rotDeg === 90) {
    miterCenterX = rightInnerX - MITER_FRONT_ARM_CLEARANCE_MM;
    miterCenterZ = miterStartZ + baseCutD / 2 + slideZ;
    mCutMinX = miterCenterX - MITER_REAR_CLEARANCE_MM;
    mCutMaxX = L / 2;
    mCutMinZ = miterCenterZ - MITER_CUT_WIDTH_MM / 2;
    mCutMaxZ = miterCenterZ + MITER_CUT_WIDTH_MM / 2;
  } else {
    miterCenterX = leftInnerX + MITER_FRONT_ARM_CLEARANCE_MM;
    miterCenterZ = miterStartZ + baseCutD / 2 + slideZ;
    mCutMinX = -L / 2;
    mCutMaxX = miterCenterX + MITER_REAR_CLEARANCE_MM;
    mCutMinZ = miterCenterZ - MITER_CUT_WIDTH_MM / 2;
    mCutMaxZ = miterCenterZ + MITER_CUT_WIDTH_MM / 2;
  }

  const mCutCX = (mCutMinX + mCutMaxX) / 2;
  const mCutCZ = (mCutMinZ + mCutMaxZ) / 2;
  const cutW = mCutMaxX - mCutMinX;
  const cutD = mCutMaxZ - mCutMinZ;

  return {
    hasMiter,
    rotDeg,
    rotRad,
    isRot90,
    cutW,
    cutD,
    mCutCX,
    mCutCZ,
    mCutMinX,
    mCutMaxX,
    mCutMinZ,
    mCutMaxZ,
    miterCenterX,
    miterCenterZ,
    openBack: hasMiter && mCutMinZ <= -D / 2 + 15,
    openFront: hasMiter && mCutMaxZ >= D / 2 - 15,
    openLeft: hasMiter && mCutMinX <= -L / 2 + 15,
    openRight: hasMiter && mCutMaxX >= L / 2 - 15
  };
}

/**
 * Calcula as posições X (em mm, relativas ao centro da mesa) dos 2 barrotes internos sob o tampo,
 * posicionados no ponto médio entre colunas de Dog Holes (sob os 2 trilhos laterais da tupia quando livre).
 */
export function computeCenterRibXsMm(
  config: WorkbenchConfig,
  dims: DerivedDimensions
): [number, number] {
  const L = config.tableLengthMm;
  const D = config.tableDepthMm;
  const isBackOnlyOv = config.overhangMode === 'back_only';
  const ov = config.overhangMm;
  const sideOv = isBackOnlyOv ? 0 : ov;
  const frontOv = isBackOnlyOv ? 0 : ov;
  const apronT = dims.apronT;
  const frameL = dims.frameL;
  const frameD = dims.frameD;
  const innerFrameD = dims.innerFrameD;
  const strT = dims.strT;

  const hingeAbsXTop = frameL / 2 - apronT - dims.legW;
  const sawMaxInnerHalfX = Math.max(690 / 2, hingeAbsXTop);
  const hasSaw =
    Boolean(config.includeTableSaw) &&
    sawMaxInnerHalfX * 2 >= 690 &&
    innerFrameD >= 690 - (frontOv + apronT);
  const maxSawTravel = Math.max(0, sawMaxInnerHalfX * 2 - 690);
  const sawTravel =
    config.tableSawOffsetMm !== undefined
      ? Math.max(0, Math.min(maxSawTravel, config.tableSawOffsetMm))
      : maxSawTravel;
  const sawCX = -sawMaxInnerHalfX + 690 / 2 + sawTravel;
  const sawMinX = sawCX - 690 / 2;
  const sawMaxX = sawCX + 690 / 2;

  const mb = computeMiterCutoutBoundsMm(config, dims);

  const isFnicelC8 = (config.routerKitId ?? 'plate_205x164') === 'fnicel_c8_240x200';
  const routerRotDeg = config.routerRotationDeg ?? 0;
  const routerIsRot90 = routerRotDeg === 90 || routerRotDeg === 270;
  const baseRouterW = isFnicelC8 ? 240 : 205;
  const baseRouterD = isFnicelC8 ? 200 : 164;
  const routerPlateW = routerIsRot90 ? baseRouterD : baseRouterW;
  const routerPlateD = routerIsRot90 ? baseRouterW : baseRouterD;
  const routerMaxInnerHalfX = Math.max(690 / 2, hingeAbsXTop - 55);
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
  const rMinX = routerCX - routerPlateW / 2;
  const rMaxX = routerCX + routerPlateW / 2;

  const spacing = 100;
  const rDog = (config.dogHoleDiameterMm ?? 20) / 2;
  const dogMargin = config.dogHoleMarginMm ?? 55;
  const usableHalfX = Math.max(0, frameL / 2 - apronT - rDog - dogMargin);
  const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
  const startX = -((countX - 1) * spacing) / 2;

  const snapLeftMid = (limitX: number) => {
    if (countX < 2) return limitX;
    const k = Math.floor((limitX - startX) / spacing - 0.5);
    return startX + (k + 0.5) * spacing;
  };
  const snapRightMid = (limitX: number) => {
    if (countX < 2) return limitX;
    const k = Math.ceil((limitX - startX) / spacing - 0.5);
    return startX + (k + 0.5) * spacing;
  };

  const isRibXValid = (rx: number) => {
    const half = strT / 2 + 8;
    if (rx - half < -frameL / 2 + apronT + 40 || rx + half > frameL / 2 - apronT - 40) return false;
    if (hasSaw && rx + half > sawMinX && rx - half < sawMaxX) return false;
    if (mb.hasMiter && rx + half > mb.mCutMinX && rx - half < mb.mCutMaxX) return false;
    if (hasRouter && rx + half > rMinX && rx - half < rMaxX) return false;
    return true;
  };

  const mids: number[] = [];
  for (let k = 0; k < countX - 1; k++) {
    mids.push(startX + (k + 0.5) * spacing);
  }
  const pickNearestValid = (targetX: number, fallback: number) => {
    const valid = mids.filter(isRibXValid);
    if (valid.length === 0) return fallback;
    return valid.reduce((best, cur) => (Math.abs(cur - targetX) < Math.abs(best - targetX) ? cur : best));
  };

  const defaultLeft = -dims.innerFrameL / 6;
  const defaultRight = dims.innerFrameL / 6;

  if (hasRouter) {
    const rLeft = Math.max(-L / 2 + sideOv + apronT + 50, snapLeftMid(rMinX - 45) - spacing);
    const rRight = Math.min(L / 2 - sideOv - apronT - 50, snapRightMid(rMaxX + 45) + spacing);
    const leftX = isRibXValid(rLeft) ? rLeft : pickNearestValid(rLeft, defaultLeft);
    const rightX = isRibXValid(rRight) ? rRight : pickNearestValid(rRight, defaultRight);
    return leftX <= rightX ? [leftX, rightX] : [rightX, leftX];
  }

  return [pickNearestValid(defaultLeft, defaultLeft), pickNearestValid(defaultRight, defaultRight)];
}

export interface OptimalRouterResult {
  offsetXMm: number;
  offsetZMm: number;
  reason: string;
}

export interface OptimalTableSawResult {
  offsetMm: number;
  reason: string;
}

/**
 * Calcula a posição ideal (X, Z) da Tupia Makita RT0700CX3 no tampo,
 * evitando colisões com T-Tracks, Serra de Bancada, Serra de Esquadria e barrote central,
 * e maximizando o aproveitamento dos trilhos T-Track como guia lateral/traseira.
 */
export function computeOptimalRouterPosition(
  config: WorkbenchConfig,
  dims: DerivedDimensions
): OptimalRouterResult {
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
  const strT = dims.strT;

  const isFnicelC8 = (config.routerKitId ?? 'plate_205x164') === 'fnicel_c8_240x200';
  const routerRotDeg = config.routerRotationDeg ?? 0;
  const routerIsRot90 = routerRotDeg === 90 || routerRotDeg === 270;
  const baseRouterW = isFnicelC8 ? 240 : 205;
  const baseRouterD = isFnicelC8 ? 200 : 164;
  const routerPlateW = routerIsRot90 ? baseRouterD : baseRouterW;
  const routerPlateD = routerIsRot90 ? baseRouterW : baseRouterD;

  const hingeAbsXTop = frameL / 2 - apronT - dims.legW;
  const maxInnerHalfX = Math.max(690 / 2, hingeAbsXTop - 55);
  const maxRouterX = Math.max(0, Math.floor((maxInnerHalfX * 2 - routerPlateW) / 5) * 5);
  const maxRouterZ = Math.max(0, Math.floor((innerFrameD - routerPlateD - 20) / 5) * 5);

  // Obstáculo: Serra de Bancada GTS 254 (limite até os pés da mesa)
  const sawMaxInnerHalfX = Math.max(690 / 2, hingeAbsXTop);
  const hasSaw =
    Boolean(config.includeTableSaw) &&
    sawMaxInnerHalfX * 2 >= 690 &&
    innerFrameD >= 690 - (frontOv + apronT);
  const maxSawTravel = Math.max(0, sawMaxInnerHalfX * 2 - 690);
  const sawTravel =
    config.tableSawOffsetMm !== undefined
      ? Math.max(0, Math.min(maxSawTravel, config.tableSawOffsetMm))
      : maxSawTravel;
  const sawCX = -sawMaxInnerHalfX + 690 / 2 + sawTravel;
  const sawMinX = sawCX - 690 / 2;
  const sawMaxX = sawCX + 690 / 2;
  const sawMinZ = D / 2 - 690;

  // Obstáculo: Serra de Esquadria Bosch 254 mm
  const miterB1 = computeMiterCutoutBoundsMm(config, dims);
  const hasMiter = miterB1.hasMiter;
  const mCutMinX = miterB1.mCutMinX;
  const mCutMaxX = miterB1.mCutMaxX;
  const mCutMinZ = miterB1.mCutMinZ;
  const mCutMaxZ = miterB1.mCutMaxZ;

  // Posições dos trilhos T-Track (quando não estão em modo 'zoned', são fixas na mesa)
  const spacing = 100;
  const rDog = (config.dogHoleDiameterMm ?? 20) / 2;
  const dogMargin = config.dogHoleMarginMm ?? 55;
  const usableHalfX = Math.max(0, frameL / 2 - apronT - rDog - dogMargin);
  const usableHalfZ = Math.max(0, frameD / 2 - apronT - rDog - dogMargin);
  const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
  const countZ = Math.max(1, Math.floor((2 * usableHalfZ) / spacing) + 1);
  const startX = -((countX - 1) * spacing) / 2;
  const startZ = -((countZ - 1) * spacing) / 2 + frameOffsetZ;
  const lastZ = startZ + (countZ - 1) * spacing;

  const tTrackLayout = config.tTrackLayout ?? 'double_long';
  const hasTTrack = Boolean(config.includeTTrack);
  const tTrackBackZ = countZ >= 2 ? startZ + spacing * 0.5 : -D / 2 + ov + apronT + 65;
  const tTrackFrontZ = countZ >= 2 ? lastZ - spacing * 0.5 : D / 2 - frontOv - apronT - 65;
  let tTrackMidZ = tTrackFrontZ;
  if (hasSaw && countZ >= 2) {
    let bestMidZ = tTrackBackZ + spacing;
    for (let iz = 0; iz < countZ - 1; iz++) {
      const candMidZ = startZ + (iz + 0.5) * spacing;
      if (candMidZ < sawMinZ - 25) bestMidZ = candMidZ;
    }
    tTrackMidZ = bestMidZ;
  }
  const transRightX = countX >= 2 ? -startX - spacing * 0.5 : L / 2 - ov - apronT - 65;
  const transLeftX = -transRightX;

  const fixedHorizTracksZ: number[] = [];
  const fixedVertTracksX: number[] = [];
  if (hasTTrack) {
    if (tTrackLayout === 'zoned') {
      fixedHorizTracksZ.push(tTrackBackZ, tTrackFrontZ);
    } else {
      fixedHorizTracksZ.push(tTrackBackZ);
      if (tTrackLayout === 'double_long') {
        fixedHorizTracksZ.push(tTrackMidZ);
        if (Math.abs(tTrackFrontZ - tTrackMidZ) >= 40) fixedHorizTracksZ.push(tTrackFrontZ);
      } else {
        fixedHorizTracksZ.push(tTrackFrontZ);
        fixedVertTracksX.push(transLeftX, transRightX);
      }
    }
  }

  let bestScore = -Infinity;
  let bestX = Math.round((maxRouterX * 0.15) / 5) * 5;
  let bestZ = Math.round((maxRouterZ * 0.5) / 5) * 5;
  let bestReason = 'Posição livre no tampo';

  const plateLocalHorizRailsZ = isFnicelC8
    ? routerRotDeg === 0
      ? [62]
      : routerRotDeg === 180
        ? [-62]
        : []
    : routerRotDeg === 0
      ? [-56]
      : routerRotDeg === 180
        ? [56]
        : [];
  const plateLocalVertRailsX = isFnicelC8
    ? routerRotDeg === 90
      ? [62]
      : routerRotDeg === 270
        ? [-62]
        : []
    : routerRotDeg === 90
      ? [-56]
      : routerRotDeg === 270
        ? [56]
        : [];

  const oxSet = new Set<number>();
  for (let ox = 0; ox <= maxRouterX; ox += 5) {
    oxSet.add(ox);
  }
  if (config.includeDogHoles && countX >= 2) {
    for (let k = 0; k <= (countX - 1) * 2; k++) {
      const targetCx = startX + k * 0.5 * spacing;
      const baseOx = Math.round(targetCx + maxInnerHalfX - routerPlateW / 2);
      for (let d = -2; d <= 2; d++) {
        const cand = baseOx + d;
        if (cand >= 0 && cand <= maxRouterX) oxSet.add(cand);
      }
    }
  }
  if (hasTTrack) {
    for (const tx of fixedVertTracksX) {
      for (const lx of plateLocalVertRailsX) {
        const cand = Math.round(tx - lx + maxInnerHalfX - routerPlateW / 2);
        if (cand >= 0 && cand <= maxRouterX) oxSet.add(cand);
      }
    }
  }
  const oxCandidates = Array.from(oxSet).sort((a, b) => a - b);

  const ozSet = new Set<number>();
  for (let oz = 0; oz <= maxRouterZ; oz += 5) {
    ozSet.add(oz);
  }
  if (hasTTrack) {
    for (const tz of fixedHorizTracksZ) {
      for (const lz of plateLocalHorizRailsZ) {
        const cand = Math.round(tz - lz - frameOffsetZ + (innerFrameD / 2 - 10) - routerPlateD / 2);
        if (cand >= 0 && cand <= maxRouterZ) ozSet.add(cand);
      }
    }
  }
  const ozCandidates = Array.from(ozSet).sort((a, b) => a - b);

  for (const ox of oxCandidates) {
    const cx = -maxInnerHalfX + routerPlateW / 2 + ox;
    const minX = cx - routerPlateW / 2;
    const maxX = cx + routerPlateW / 2;

    for (const oz of ozCandidates) {
      const cz = -(innerFrameD / 2 - 10) + routerPlateD / 2 + oz + frameOffsetZ;
      const minZ = cz - routerPlateD / 2;
      const maxZ = cz + routerPlateD / 2;

      let score = 0;

      // 1. Não colidir com Serra de Bancada
      if (hasSaw) {
        const dx = Math.max(0, Math.max(sawMinX - maxX, minX - sawMaxX));
        const dz = Math.max(0, Math.max(sawMinZ - maxZ, minZ - D / 2));
        const distSaw = Math.hypot(dx, dz);
        if (distSaw < 55) {
          score -= 100000;
        } else {
          score += Math.min(250, distSaw * 0.5);
        }
      }

      // 3. Não colidir com Serra de Esquadria (incluindo folga para os trilhos telescópicos traseiros e guia da tupia)
      if (hasMiter) {
        const dx = Math.max(0, Math.max(mCutMinX - maxX, minX - mCutMaxX));
        const dz = Math.max(0, Math.max(mCutMinZ - maxZ, minZ - mCutMaxZ));
        const distMiter = Math.hypot(dx, dz);
        const minMiterGap = tTrackLayout === 'zoned' ? 145 : 95;
        if (distMiter < minMiterGap) {
          score -= 100000;
        } else {
          score += Math.min(200, distMiter * 0.4);
        }
      }

      // 4. Considerar T-Tracks longitudinais/transversais:
      // Priorizar alinhamento exato do T-Track da base (placa CCIEAO 205×164 ou FNICEL C8 240×200) com o trilho da bancada
      if (hasTTrack) {
        for (const tz of fixedHorizTracksZ) {
          const distZ = tz < minZ ? minZ - tz : tz > maxZ ? tz - maxZ : 0;
          if (plateLocalHorizRailsZ.length > 0) {
            const bestRailDiff = Math.min(...plateLocalHorizRailsZ.map((lz) => Math.abs(cz + lz - tz)));
            if (bestRailDiff <= 12) {
              score += 3600 - bestRailDiff * 260;
            } else if (distZ < 25) {
              score -= 2500;
            }
          } else if (distZ < 35) {
            score -= 50000;
          } else if (tTrackLayout !== 'zoned' && distZ >= 35 && distZ <= 160) {
            score += 320 - Math.abs(distZ - 75);
          }
        }
        for (const tx of fixedVertTracksX) {
          const distX = tx < minX ? minX - tx : tx > maxX ? tx - maxX : 0;
          if (plateLocalVertRailsX.length > 0) {
            const bestRailDiff = Math.min(...plateLocalVertRailsX.map((lx) => Math.abs(cx + lx - tx)));
            if (bestRailDiff <= 12) {
              score += 3600 - bestRailDiff * 260;
            } else if (distX < 25) {
              score -= 2500;
            }
          } else if (distX < 35) {
            score -= 50000;
          } else if (distX >= 35 && distX <= 160) {
            score += 360 - Math.abs(distX - 75);
          }
        }
        if (tTrackLayout === 'zoned') {
          const leftRoom = minX - (-L / 2 + sideOv + apronT);
          const rightRoom = L / 2 - sideOv - apronT - maxX;
          if (leftRoom < 85 || rightRoom < 85) {
            score -= 5000;
          } else {
            score += 250;
          }
        }
      }

      // 5. Considerar a malha de Dog Holes (100 × 100 mm): centralizar simetricamente entre furos com folga >= 28 mm
      // e contabilizar também os furos bloqueados pelos 2 trilhos T-Track que acompanham a tupia no modo Por Zona
      if (config.includeDogHoles) {
        let lostHoles = 0;
        let minEdgeDistToHole = Infinity;
        let dLeft = Infinity;
        let dRight = Infinity;
        let dTop = Infinity;
        let dBot = Infinity;
        const snapLeftMid = (limitX: number) => {
          if (countX < 2) return limitX;
          const k = Math.floor((limitX - startX) / spacing - 0.5);
          return startX + (k + 0.5) * spacing;
        };
        const snapRightMid = (limitX: number) => {
          if (countX < 2) return limitX;
          const k = Math.ceil((limitX - startX) / spacing - 0.5);
          return startX + (k + 0.5) * spacing;
        };
        const zonedTracksX =
          hasTTrack && tTrackLayout === 'zoned'
            ? [
                Math.max(-L / 2 + ov + apronT + 50, snapLeftMid(minX - 45)),
                hasSaw && sawMinX > maxX + 50 && sawMinX - maxX <= 280
                  ? (maxX + sawMinX) / 2
                  : Math.min(L / 2 - ov - apronT - 50, snapRightMid(maxX + 45))
              ]
            : [];
        const rz0 = minZ >= tTrackFrontZ - 20 ? tTrackFrontZ + 15 : tTrackBackZ + 15;
        const rz1 = minZ >= tTrackFrontZ - 20 ? D / 2 : tTrackFrontZ - 15;

        for (let ix = 0; ix < countX; ix++) {
          const hx = startX + ix * spacing;
          for (let iz = 0; iz < countZ; iz++) {
            const hz = startZ + iz * spacing;
            const hitByPlate =
              hx >= minX - rDog - 15 &&
              hx <= maxX + rDog + 15 &&
              hz >= minZ - rDog - 15 &&
              hz <= maxZ + rDog + 15;
            const hitByZonedTrack =
              zonedTracksX.some((tx) => Math.abs(hx - tx) < 45) &&
              hz >= rz0 - 45 &&
              hz <= rz1 + 45;

            if (hitByPlate || hitByZonedTrack) {
              lostHoles++;
            } else {
              const dx = Math.max(0, Math.max(minX - hx, hx - maxX));
              const dz = Math.max(0, Math.max(minZ - hz, hz - maxZ));
              const d = Math.hypot(dx, dz) - rDog;
              if (d < minEdgeDistToHole) minEdgeDistToHole = d;
              if (hz >= minZ && hz <= maxZ) {
                if (hx < minX) dLeft = Math.min(dLeft, minX - hx - rDog);
                if (hx > maxX) dRight = Math.min(dRight, hx - maxX - rDog);
              }
              if (hx >= minX && hx <= maxX) {
                if (hz < minZ) dTop = Math.min(dTop, minZ - hz - rDog);
                if (hz > maxZ) dBot = Math.min(dBot, hz - maxZ - rDog);
              }
            }
          }
        }
        score -= lostHoles * 80;
        if (minEdgeDistToHole < 28) {
          score -= 2000;
        } else {
          score += 120;
        }
        if (Number.isFinite(dLeft) && Number.isFinite(dRight)) {
          score -= Math.abs(dLeft - dRight) * 20;
        }
        if (Number.isFinite(dTop) && Number.isFinite(dBot)) {
          score -= Math.abs(dTop - dBot) * 20;
        }
        if (zonedTracksX.length === 2) {
          const rawLeft = snapLeftMid(minX - 45);
          const rawRight = snapRightMid(maxX + 45);
          if (
            rawLeft < -L / 2 + ov + apronT + 50 ||
            rawRight > L / 2 - ov - apronT - 50
          ) {
            score -= 3000;
          }
          const distLeftTrack = minX - zonedTracksX[0];
          const distRightTrack = zonedTracksX[1] - maxX;
          const trackDiff = Math.abs(distLeftTrack - distRightTrack);
          score -= trackDiff * 150;
          if (trackDiff <= 1.5) {
            score += 500;
          }
        }
      }

      // 6. Ergonomia: preferir área frontal/média acessível (+Z moderado) e, para placa avulsa,
      // posicionar mais próximo à quina (após o primeiro furo/trilho) para liberar o vão livre central
      const frontPref = 1 - Math.abs(cz - D * 0.12) / (D * 0.6);
      score += frontPref * 120;
      const cornerPref = Math.abs(cx) / (L / 2);
      score += cornerPref * 750;

      // Evitar sobrepor a morsa se estiver na frente
      if (config.includeVise) {
        const vPos = config.visePosition ?? 'front_left';
        const viseX =
          vPos === 'side_right'
            ? L / 2 - 120
            : vPos === 'front_right'
              ? L / 2 - ov - apronT - 190
              : -L / 2 + ov + apronT + 190;
        const viseZ = vPos === 'side_right' ? 0 : D / 2 - 80;
        if (Math.abs(cx - viseX) < 180 && Math.abs(cz - viseZ) < 160) {
          score -= 400;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestX = Math.round(ox);
        bestZ = Math.round(oz);
        bestReason =
          hasTTrack && tTrackLayout !== 'zoned'
            ? config.includeDogHoles
              ? 'Alinhada junto ao T-Track e centralizada entre Dog Holes'
              : 'Alinhada junto ao T-Track sem colisões'
            : hasTTrack
              ? config.includeDogHoles
                ? 'Centralizada entre Dog Holes c/ folga p/ T-Tracks'
                : 'Centralizada com folga p/ os 2 T-Tracks da tupia'
              : config.includeDogHoles
                ? 'Alinhada entre Dog Holes sem colisões'
                : 'Posição livre de colisões no tampo';
      }
    }
  }

  return {
    offsetXMm: bestX,
    offsetZMm: bestZ,
    reason: bestReason
  };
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
  const sideOv = isBackOnlyOv ? 0 : ov;
  const frontOv = isBackOnlyOv ? 0 : ov;
  const frameOffsetZ = isBackOnlyOv ? ov / 2 : 0;
  const apronT = dims.apronT;
  const frameL = dims.frameL;
  const frameD = dims.frameD;
  const innerFrameD = dims.innerFrameD;

  const hingeAbsXTop = frameL / 2 - apronT - dims.legW;
  const sawMaxInnerHalfX = Math.max(690 / 2, hingeAbsXTop);
  const maxSawTravel = Math.max(0, Math.floor((sawMaxInnerHalfX * 2 - 690) / 5) * 5);

  // Obstáculo: Tupia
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

  // Obstáculo: Serra de Esquadria
  const miterB2 = computeMiterCutoutBoundsMm(config, dims);
  const hasMiter = miterB2.hasMiter;
  const mCutMinX = miterB2.mCutMinX;
  const mCutMaxX = miterB2.mCutMaxX;
  const mCutMinZ = miterB2.mCutMinZ;
  const mCutMaxZ = miterB2.mCutMaxZ;

  // Malha de Dog Holes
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

    // 1. Não colidir com Tupia
    if (hasRouter && rMaxZ >= sawMinZ - 50) {
      const dx = Math.max(0, Math.max(rMinX - maxX, minX - rMaxX));
      if (dx < 55) score -= 100000;
      else score += Math.min(200, dx * 0.4);
    }

    // 2. Não colidir com Serra de Esquadria
    if (hasMiter && mCutMaxZ >= sawMinZ - 50) {
      const dx = Math.max(0, Math.max(mCutMinX - maxX, minX - mCutMaxX));
      if (dx < 55) score -= 100000;
      else score += Math.min(200, dx * 0.4);
    }

    // 3. Alinhamento com Dog Holes (centralizar corte entre colunas de furos, evitando desperdício)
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

    // 4. Preservar T-Track transversal da extremidade oposta (não cortar trilho lateral sem necessidade)
    if (config.includeTTrack && (config.tTrackLayout ?? 'double_long') === 'l_shape') {
      if (minX <= transLeftX + 35 && maxX >= transRightX - 35) {
        score -= 150;
      } else if (minX > transLeftX + 40 || maxX < transRightX - 40) {
        score += 120;
      }
    }

    // 5. Leve preferência pelas extremidades (deixar área contínua maior no meio/outro lado)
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

export interface OptimalMiterSawResult {
  offsetXMm: number;
  offsetZMm: number;
  reason: string;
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

  // Obstáculo: Serra de Bancada (limite até os pés da mesa)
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

  // Obstáculo: Tupia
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

  // Malha de Dog Holes (mesma fórmula do SceneManager)
  const spacing = 100;
  const rDog = (config.dogHoleDiameterMm ?? 20) / 2;
  const dogMargin = config.dogHoleMarginMm ?? 55;
  const usableHalfX = Math.max(0, frameL / 2 - apronT - rDog - dogMargin);
  const usableHalfZ = Math.max(0, frameD / 2 - apronT - rDog - dogMargin);
  const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
  const countZ = Math.max(1, Math.floor((2 * usableHalfZ) / spacing) + 1);
  const startX = -((countX - 1) * spacing) / 2;
  const startZ = -((countZ - 1) * spacing) / 2 + frameOffsetZ;

  // Candidatos para X e Z: mantém na borda ativa (parafusos frontais 15 mm antes da longarina)
  // e desliza entre as pernas no eixo paralelo alinhando entre Dog Holes quando possível.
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
    // Fixado na borda esquerda (270°) ou direita (90°); desliza ao longo de Z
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
    // Fixado na borda frontal (0°) ou traseira (180°); desliza ao longo de X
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

      // 1. Não colidir com Serra de Bancada
      if (hasTableSaw) {
        const dx = Math.max(0, Math.max(sawMinX - maxX, minX - sawMaxX));
        const dz = Math.max(0, Math.max(sawMinZ - maxZ, minZ - sawMaxZ));
        const gap = Math.max(dx, dz);
        if (gap < 55) score -= 100000;
        else score += Math.min(200, gap * 0.4);
      }

      // 2. Não colidir com Tupia
      if (hasRouter) {
        const dx = Math.max(0, Math.max(rMinX - maxX, minX - rMaxX));
        const dz = Math.max(0, Math.max(rMinZ - maxZ, minZ - rMaxZ));
        const gap = Math.max(dx, dz);
        if (gap < 55) score -= 100000;
        else score += Math.min(200, gap * 0.4);
      }

      // 3. Manter batente dentro dos limites úteis do tampo para o T-Track
      if (isRot90) {
        if (fenceX < -L / 2 + sideOv + apronT + 50 || fenceX > L / 2 - sideOv - apronT - 50) {
          score -= 5000;
        }
      } else {
        if (fenceZ < -D / 2 + ov + apronT + 50 || fenceZ > D / 2 - frontOv - apronT - 50) {
          score -= 5000;
        }
      }

      // 4. Preservar Dog Holes (evitar furos perdidos e bordas muito próximas dos furos)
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

      // 5. Desempate suave para manter próximo à região atual quando equivalente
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
