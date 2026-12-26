import { DerivedDimensions, WorkbenchConfig } from '../../types/workbench';
import { computeDogHoleGridMm, computeOverhangsMm } from '../engine/dimensions';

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
): number[] {
  if (!config.includeDogHoles) return [0];
  const ovData = computeOverhangsMm(config, dims.wallLedgerH);
  const { startXMm, spacing } = computeDogHoleGridMm(config, dims, ovData.frameOffsetZMm);
  const k = Math.round((0 - startXMm) / spacing - 0.5);
  return [Math.round(startXMm + (k + 0.5) * spacing)];
}
