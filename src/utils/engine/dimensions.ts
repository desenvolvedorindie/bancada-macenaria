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
  const frameL = Math.max(
    600,
    isBackOnlyOverhang ? config.tableLengthMm : config.tableLengthMm - 2 * config.overhangMm
  );
  const frameD = Math.max(
    400,
    isBackOnlyOverhang ? config.tableDepthMm - config.overhangMm : config.tableDepthMm - 2 * config.overhangMm
  );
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

  const lipAboveLedgerMm = config.overhangMm;
  const flipWallExtraMm = config.flipCasters ? caster.totalHeightMm + legD - 2 : 0;
  const wallLedgerHeightMm = Math.max(
    400,
    config.workingHeightMm + flipWallExtraMm - effectiveTopT - lipAboveLedgerMm
  );
  const stowedStretchersExtraMm = Math.max(0, strT - config.overhangMm);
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

  const backPanelThicknessMm = config.wallBackThicknessMm ?? 10;
  const backPanelLengthMm = config.tableLengthMm;
  const backPanelHeightMm = Math.min(wallLedgerH + config.tableDepthMm + 112, maxTopDepthMm);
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
