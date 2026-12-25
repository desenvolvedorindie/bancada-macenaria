import { DerivedDimensions, WorkbenchConfig } from '../../types/workbench';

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
  const isBackOnlyOv = config.overhangMode === 'back_only';
  const ov = config.overhangMm;
  const sideOv = isBackOnlyOv ? 0 : ov;
  const frontOv = isBackOnlyOv ? 0 : ov;
  const apronT = dims.apronT;
  const frameL = dims.frameL;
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
