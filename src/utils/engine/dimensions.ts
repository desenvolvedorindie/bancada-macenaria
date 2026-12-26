import {
  ALL_LUMBER_SECTIONS,
  CASTER_CATALOG,
  SHEET_MATERIAL_CATALOG,
  WOOD_SPECIES_CATALOG
} from '../../data/catalogs';
import {
  BenchPart,
  DerivedDimensions,
  PartModule,
  WorkbenchConfig
} from '../../types/workbench';

export interface SheetLimitOptions {
  sheetWidthMm: number;
  sheetHeightMm: number;
  marginMm: number;
  kerfMm: number;
}

export function getLumberSec(id: string) {
  return ALL_LUMBER_SECTIONS[id] ?? ALL_LUMBER_SECTIONS['45x90'];
}

export function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

export function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

export interface DerivedEngineContext {
  dims: DerivedDimensions;
  secondTopT: number;
  isBackOnlyOverhang: boolean;
  hingeClearanceMm: number;
  railJointPerEndMm: number;
  foldedLegSpan: number;
  foldedCavityNeedMm: number;
  lipAboveLedgerMm: number;
  caster: (typeof CASTER_CATALOG)[keyof typeof CASTER_CATALOG];
  woodMeta: (typeof WOOD_SPECIES_CATALOG)[keyof typeof WOOD_SPECIES_CATALOG];
  sheetMeta: (typeof SHEET_MATERIAL_CATALOG)[keyof typeof SHEET_MATERIAL_CATALOG];
}

export function computeDerivedEngineContext(
  config: WorkbenchConfig,
  sheetLimit: SheetLimitOptions
): DerivedEngineContext {
  const apronSec = getLumberSec(config.apronSectionId);
  const legSec = getLumberSec(config.legSectionId);
  const strSec = getLumberSec(config.stretcherSectionId);
  const caster = CASTER_CATALOG[config.casterSize] ?? CASTER_CATALOG['3in'];
  const woodMeta =
    WOOD_SPECIES_CATALOG[config.woodSpecies] ?? WOOD_SPECIES_CATALOG['Pinus Aparelhado'];
  const sheetMeta =
    SHEET_MATERIAL_CATALOG[config.topMaterial] ?? SHEET_MATERIAL_CATALOG['Compensado Naval'];

  const secondTopT = config.doubleTop ? (config.secondTopThicknessMm ?? config.topThicknessMm) : 0;
  const effectiveTopT = config.topThicknessMm + secondTopT;
  const apronT = config.apronThicknessMm ?? config.topThicknessMm;
  const apronH = config.apronHeightMm ?? apronSec.heightMm;
  const legW = legSec.widthMm;
  const legD = legSec.heightMm;
  const railT = strSec.widthMm;
  const railH = strSec.heightMm;
  const strT = strSec.widthMm;
  const strH = strSec.heightMm;
  const wallLedgerT = Math.max(railT, effectiveTopT + 5);
  const wallLedgerH = railH;

  const isBackOnlyOverhang = config.overhangMode === 'back_only';
  const wallLipWidthMm = config.wallLipWidthMm ?? 100;
  const backOverhangMm = Math.max(0, wallLipWidthMm - wallLedgerH);
  const lipAboveLedgerMm = backOverhangMm;
  const frontOverhangMm = isBackOnlyOverhang ? 0 : config.overhangMm;
  const sideOverhangMm = isBackOnlyOverhang ? 0 : config.overhangMm;
  const frameL = Math.max(600, config.tableLengthMm - 2 * sideOverhangMm);
  const frameD = Math.max(400, config.tableDepthMm - backOverhangMm - frontOverhangMm);
  const innerFrameL = frameL - 2 * apronT;
  const innerFrameD = frameD - 2 * apronT;
  const bayClearL = (innerFrameL - strT) / 2;

  const hingeClearanceMm = 4;
  const legTotalWithCaster = config.workingHeightMm - effectiveTopT;
  const woodLegLength = config.flipCasters
    ? Math.max(100, legTotalWithCaster - hingeClearanceMm)
    : Math.max(100, legTotalWithCaster - caster.totalHeightMm - hingeClearanceMm);
  const legFrameDepth = Math.max(200, innerFrameD - 8);
  const legCrossRailLength = Math.max(100, legFrameDepth - 2 * legD);
  const railJoint = config.railJointType ?? 'meia_madeira';
  const railJointPerEndMm =
    railJoint === 'mortise_tenon' || railJoint === 'dovetail' || railJoint === 'espiga' ? 24 : 20;
  const stretcherLength = Math.round(frameL - 2 * apronT - legW + railT + 40);

  const foldedLegSpan = config.flipCasters
    ? woodLegLength + legW
    : legTotalWithCaster - hingeClearanceMm + legW;
  const legClearanceMm = round1(bayClearL - foldedLegSpan);
  const casterDepthMm = Math.max(
    caster.wheelDiameterMm,
    config.casterSize === '2in' ? 50 : caster.plateSizeMm
  );
  const foldedCavityNeedMm = config.flipCasters
    ? hingeClearanceMm + legW + 4 + legW / 2 + Math.max(legW, casterDepthMm) / 2
    : hingeClearanceMm + Math.max(legW, caster.plateSizeMm);
  const cavityDepthClearanceMm = round1(apronH - foldedCavityNeedMm);

  const flipWallExtraMm = config.flipCasters ? caster.totalHeightMm + legD - 2 : 0;
  const wallLedgerHeightMm = Math.max(
    400,
    config.workingHeightMm + flipWallExtraMm - effectiveTopT - lipAboveLedgerMm
  );
  const stowedStretchersExtraMm = Math.max(0, strT - backOverhangMm);
  const wallTopHeightMm = wallLedgerHeightMm + config.tableDepthMm + stowedStretchersExtraMm;

  const shelfDir = config.lowerShelfCleatDirection ?? 'transversal';
  const lowerShelfLength =
    shelfDir === 'transversal'
      ? Math.max(300, Math.round(innerFrameL - 2 * legW - 4))
      : Math.max(300, Math.round(innerFrameL - 4));
  const lowerShelfDepth =
    shelfDir === 'longitudinal'
      ? Math.max(200, Math.round(legCrossRailLength - 2))
      : Math.max(200, Math.round(legFrameDepth - 4));
  const maxTopLengthMm = Math.max(sheetLimit.sheetWidthMm, sheetLimit.sheetHeightMm);
  const maxTopDepthMm = Math.min(sheetLimit.sheetWidthMm, sheetLimit.sheetHeightMm);

  const backPanelThicknessMm = config.wallBackThicknessMm ?? config.topThicknessMm;
  const backPanelLengthMm = config.tableLengthMm;
  const backPanelHeightMm = Math.min(wallLedgerH + config.tableDepthMm + 180, maxTopDepthMm);
  const wallLedgerLength = config.tableLengthMm;

  const dims: DerivedDimensions = {
    effectiveTopT,
    frameL,
    frameD,
    apronT,
    apronH,
    innerFrameL,
    innerFrameD,
    bayClearL,
    legW,
    legD,
    railT,
    railH,
    strT,
    strH,
    casterHeightMm: caster.totalHeightMm,
    casterWheelDiaMm: caster.wheelDiameterMm,
    casterPlateMm: caster.plateSizeMm,
    legTotalWithCaster,
    woodLegLength,
    legFrameDepth,
    legCrossRailLength,
    stretcherLength,
    legClearanceMm,
    cavityDepthClearanceMm,
    wallLedgerHeightMm,
    wallTopHeightMm,
    lowerShelfLength,
    lowerShelfDepth,
    wallLedgerLength,
    wallLedgerT,
    wallLedgerH,
    backPanelLengthMm,
    backPanelHeightMm,
    backPanelThicknessMm,
    maxTopLengthMm,
    maxTopDepthMm
  };

  return {
    dims,
    secondTopT,
    isBackOnlyOverhang,
    hingeClearanceMm,
    railJointPerEndMm,
    foldedLegSpan,
    foldedCavityNeedMm,
    lipAboveLedgerMm,
    caster,
    woodMeta,
    sheetMeta
  };
}

export function computeOverhangsMm(config: WorkbenchConfig, wallLedgerH: number) {
  const isBackOnly = config.overhangMode === 'back_only';
  const backOv = Math.max(0, (config.wallLipWidthMm ?? 100) - wallLedgerH);
  const frontOv = isBackOnly ? 0 : config.overhangMm;
  const sideOv = isBackOnly ? 0 : config.overhangMm;
  const frameOffsetZMm = (backOv - frontOv) / 2;
  return { isBackOnly, backOv, frontOv, sideOv, frameOffsetZMm };
}

export function getDogHoleSpacingMm(config: WorkbenchConfig): 96 | 100 {
  return config.dogHoleSpacingMm ?? 96;
}

export function computeDogHoleGridMm(
  config: WorkbenchConfig,
  dims: Pick<DerivedDimensions, 'frameL' | 'frameD' | 'apronT' | 'wallLedgerH'>,
  frameOffsetZMm: number
) {
  const spacing = getDogHoleSpacingMm(config);
  const rDog = (config.dogHoleDiameterMm ?? 20) / 2;
  const L = config.tableLengthMm;
  const D = config.tableDepthMm;

  if (spacing === 96) {
    const ovData = computeOverhangsMm(config, dims.wallLedgerH);
    const minLeft = ovData.sideOv + dims.apronT + rDog + 8;
    const minRight = ovData.sideOv + dims.apronT + rDog + 8;
    const minFront = ovData.frontOv + dims.apronT + rDog + 8;
    const minBack = ovData.backOv + dims.apronT + rDog + 8;
    const requested = config.dogHoleEdgeGuideMm ?? 96;
    const snap32 = (minV: number) => Math.max(requested, Math.min(256, Math.ceil(Math.max(64, minV) / 32) * 32));
    const effRight = snap32(minRight);
    const effFront = snap32(minFront);
    const lastXMm = L / 2 - effRight;
    const countX = Math.max(2, Math.floor((lastXMm - (-L / 2 + minLeft)) / 96) + 1);
    const startXMm = lastXMm - (countX - 1) * 96;
    const lastZMm = D / 2 - effFront;
    const countZ = Math.max(1, Math.floor((lastZMm - (-D / 2 + minBack)) / 96) + 1);
    const startZMm = lastZMm - (countZ - 1) * 96;
    return {
      spacing,
      rDog,
      countX,
      countZ,
      startXMm,
      startZMm,
      lastZMm,
      distLeftCenterMm: Math.round(L / 2 + startXMm),
      distRightCenterMm: Math.round(effRight),
      distFrontCenterMm: Math.round(effFront),
      distBackCenterMm: Math.round(D / 2 + startZMm)
    };
  }

  const dogMargin = config.dogHoleMarginMm ?? 55;
  const usableHalfX = Math.max(0, dims.frameL / 2 - dims.apronT - rDog - dogMargin);
  const usableHalfZ = Math.max(0, dims.frameD / 2 - dims.apronT - rDog - dogMargin);
  const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
  const countZ = Math.max(1, Math.floor((2 * usableHalfZ) / spacing) + 1);
  const startXMm = -((countX - 1) * spacing) / 2;
  const startZMm = -((countZ - 1) * spacing) / 2 + frameOffsetZMm;
  const lastZMm = startZMm + (countZ - 1) * spacing;
  return {
    spacing,
    rDog,
    countX,
    countZ,
    startXMm,
    startZMm,
    lastZMm,
    distLeftCenterMm: Math.round(L / 2 + startXMm),
    distRightCenterMm: Math.round(L / 2 + startXMm),
    distFrontCenterMm: Math.round(D / 2 - lastZMm),
    distBackCenterMm: Math.round(D / 2 + startZMm)
  };
}

export function getWallStripLayoutMm(config: WorkbenchConfig): {
  bottomStripH: number;
  topStripH: number;
  topExtraAboveMm: number;
  wallTopOffsetMm: number;
} {
  const isPlywood = (config.wallStripMaterialMode ?? 'lumber') === 'plywood';
  if (!isPlywood) {
    return { bottomStripH: 200, topStripH: 200, topExtraAboveMm: 0, wallTopOffsetMm: 180 };
  }
  const h = Math.max(200, Math.min(450, Math.round(config.wallStripHeightMm ?? 260)));
  const topExtraAboveMm = Math.round((h - 200) / 2);
  return {
    bottomStripH: h,
    topStripH: h,
    topExtraAboveMm,
    wallTopOffsetMm: 180 + topExtraAboveMm
  };
}

export function getWallCenterGapHMm(config: WorkbenchConfig, dims: { wallLedgerH: number }): number {
  const { bottomStripH, topStripH, wallTopOffsetMm } = getWallStripLayoutMm(config);
  return Math.max(0, Math.round(dims.wallLedgerH + config.tableDepthMm + wallTopOffsetMm - bottomStripH - topStripH - 20));
}

export function computeMiterCleatLocalZ(params: {
  miterRotDeg: number;
  boxD: number;
  pedT: number;
  bottomCleatD: number;
  maxLocalZOnShelf: number;
  standCZ: number;
  frameOffsetZ: number;
  strCount: number;
  strPairZ: number;
}): { bottomCleatZ: number; alignedStretcherZ: number | null } {
  const { miterRotDeg, boxD, pedT, bottomCleatD, maxLocalZOnShelf, standCZ, frameOffsetZ, strCount, strPairZ } = params;
  const minCleatZ = -boxD / 2 + pedT + bottomCleatD / 2;
  const maxCleatZ = Math.min(boxD / 2 - bottomCleatD / 2, maxLocalZOnShelf - bottomCleatD / 2 - 0.008);
  const defaultFrontZ = Math.max(-boxD / 2 + pedT + bottomCleatD, Math.min(boxD / 2, maxLocalZOnShelf - 0.008));
  let bottomCleatZ = defaultFrontZ - bottomCleatD / 2;
  let alignedStretcherZ: number | null = null;

  if (miterRotDeg === 0 || miterRotDeg === 180) {
    const strZs = strCount === 2 ? [frameOffsetZ - strPairZ, frameOffsetZ + strPairZ] : [frameOffsetZ];
    const defaultWorldZ = miterRotDeg === 180 ? standCZ - bottomCleatZ : standCZ + bottomCleatZ;
    let bestStrZ = strZs[0];
    for (const sz of strZs) {
      if (Math.abs(sz - defaultWorldZ) < Math.abs(bestStrZ - defaultWorldZ)) bestStrZ = sz;
    }
    const desiredLocalZ = miterRotDeg === 180 ? standCZ - bestStrZ : bestStrZ - standCZ;
    const clampedZ = Math.max(minCleatZ, Math.min(maxCleatZ, desiredLocalZ));
    if (Math.abs(clampedZ - desiredLocalZ) < 0.015) {
      bottomCleatZ = clampedZ;
      alignedStretcherZ = bestStrZ;
    }
  }
  return { bottomCleatZ, alignedStretcherZ };
}

export function computeMultiboardLayout(backLenMm: number, gapHMm: number) {
  const splitCells = (total: number) => {
    const count = Math.max(1, Math.ceil(total / 12));
    const base = Math.floor(total / count);
    const rem = total % count;
    return Array.from({ length: count }, (_, i) => base + (i < rem ? 1 : 0));
  };
  const cellsX = Math.max(1, Math.floor((backLenMm - 10) / 25));
  const cellsY = Math.max(1, Math.floor((gapHMm - 10) / 25));
  const colCells = splitCells(cellsX);
  const rowCells = splitCells(cellsY);
  const maxW = Math.max(...colCells) * 25;
  const maxH = Math.max(...rowCells) * 25;
  return { colCells, rowCells, totalTiles: colCells.length * rowCells.length, maxW, maxH };
}

export function computeWallLatchOffsetMm(_config: WorkbenchConfig, dims: DerivedDimensions): number {
  const hingeAbsXMm = dims.frameL / 2 - dims.apronT - dims.legW;
  return Math.max(dims.railH / 2 + 25, Math.round(hingeAbsXMm - dims.woodLegLength + 25));
}

export interface PartHelpers {
  addSheetPart: (
    key: string,
    label: string,
    module: PartModule,
    lengthMm: number,
    widthMm: number,
    thicknessMm: number,
    qty: number,
    notes?: string,
    cutoutAreaM2Each?: number,
    materialOverride?: string
  ) => void;
  addLumberPart: (
    key: string,
    label: string,
    module: PartModule,
    lengthMm: number,
    widthMm: number,
    thicknessMm: number,
    qty: number,
    notes?: string,
    cutoutVolMm3Each?: number
  ) => void;
}

export function createPartHelpers(
  config: WorkbenchConfig,
  ctx: DerivedEngineContext,
  parts: BenchPart[]
): PartHelpers {
  return {
    addSheetPart: (
      key,
      label,
      module,
      lengthMm,
      widthMm,
      thicknessMm,
      qty,
      notes,
      cutoutAreaM2Each = 0,
      materialOverride
    ) => {
      const areaM2Each = (lengthMm * widthMm) / 1_000_000;
      const netAreaM2Each = Math.max(0.001, areaM2Each - cutoutAreaM2Each);
      const volM3Each = (netAreaM2Each * thicknessMm) / 1000;
      const weightKgEach = volM3Each * ctx.sheetMeta.densityKgM3;
      parts.push({
        id: key,
        key,
        label,
        module,
        kind: 'sheet',
        material: materialOverride ?? config.topMaterial,
        lengthMm: Math.round(lengthMm),
        widthMm: Math.round(widthMm),
        thicknessMm,
        qty,
        areaM2Each: round3(areaM2Each),
        totalAreaM2: round3(areaM2Each * qty),
        linearMEach: 0,
        totalLinearM: 0,
        weightKgEach: round1(weightKgEach),
        totalWeightKg: round1(weightKgEach * qty),
        notes
      });
    },
    addLumberPart: (
      key,
      label,
      module,
      lengthMm,
      widthMm,
      thicknessMm,
      qty,
      notes,
      cutoutVolMm3Each = 0
    ) => {
      const secW = Math.min(widthMm, thicknessMm);
      const secH = Math.max(widthMm, thicknessMm);
      const linearMEach = lengthMm / 1000;
      const rawVolMm3 = lengthMm * secW * secH;
      const netVolMm3 = Math.max(1000, rawVolMm3 - cutoutVolMm3Each);
      const volM3Each = netVolMm3 / 1_000_000_000;
      const weightKgEach = volM3Each * ctx.woodMeta.densityKgM3;
      parts.push({
        id: key,
        key,
        label,
        module,
        kind: 'lumber',
        material: config.woodSpecies,
        sectionLabel: `${secW}×${secH} mm`,
        lengthMm: Math.round(lengthMm),
        widthMm: secH,
        thicknessMm: secW,
        qty,
        areaM2Each: 0,
        totalAreaM2: 0,
        linearMEach: round3(linearMEach),
        totalLinearM: round3(linearMEach * qty),
        weightKgEach: round1(weightKgEach),
        totalWeightKg: round1(weightKgEach * qty),
        notes
      });
    }
  };
}
