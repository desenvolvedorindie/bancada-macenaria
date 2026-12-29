import { BAR_STANDARDS, SHEET_STANDARDS } from '../data/catalogs';
import { BarLengthStandardId, BenchGeometryModel, CuttingSettings, SheetStandardId } from '../types/workbench';
import { getPieceMachining2D } from './pieceMachining2D';
import {
  LinearCutSegment,
  LinearCuttingGroupResult,
  optimizeLinearBarCuts
} from './cuttingOptimizer1D';
import {
  TTRACK_COMMERCIAL_LENGTHS_MM,
  collectRawTTrackLengthsMm,
  optimizeMixedTTrackBarCuts
} from './optimizer/tTrackBarOptimizer';
import {
  CutPiece2DInput,
  CuttingResult2D,
  optimizeCuttingPlan2D
} from './cuttingOptimizer2D';

export function resolveSheetSettingsForGroup(
  settings: CuttingSettings,
  groupKey?: string
): {
  sheetStandard: SheetStandardId;
  customSheetW: number;
  customSheetH: number;
  widthMm: number;
  heightMm: number;
  sheetKerfMm: number;
  sheetMarginMm: number;
  allowRotation: boolean;
  groupMachiningTogether: boolean;
} {
  const ov = groupKey ? settings.sheetGroupOverrides?.[groupKey] : undefined;
  const sheetStandard = ov?.sheetStandard ?? settings.sheetStandard;
  const customSheetW = ov?.customSheetW ?? settings.customSheetW;
  const customSheetH = ov?.customSheetH ?? settings.customSheetH;
  const sheetKerfMm = ov?.sheetKerfMm ?? settings.sheetKerfMm;
  const sheetMarginMm = ov?.sheetMarginMm ?? settings.sheetMarginMm;
  const allowRotation = ov?.allowRotation ?? true;
  const groupMachiningTogether = ov?.groupMachiningTogether ?? false;

  let widthMm = 2440;
  let heightMm = 1220;
  if (sheetStandard === 'custom') {
    widthMm = Math.max(400, customSheetW);
    heightMm = Math.max(400, customSheetH);
  } else {
    const found = SHEET_STANDARDS.find((s) => s.id === sheetStandard);
    if (found) {
      widthMm = found.widthMm;
      heightMm = found.heightMm;
    }
  }

  return {
    sheetStandard,
    customSheetW,
    customSheetH,
    widthMm,
    heightMm,
    sheetKerfMm,
    sheetMarginMm,
    allowRotation,
    groupMachiningTogether
  };
}

export function resolveSheetDimensions(
  settings: CuttingSettings,
  groupKey?: string
): { widthMm: number; heightMm: number } {
  const { widthMm, heightMm } = resolveSheetSettingsForGroup(settings, groupKey);

  return { widthMm, heightMm };
}

export function resolveBarSettingsForGroup(
  settings: CuttingSettings,
  groupKey?: string,
  tTrackBarLenMm?: number
): {
  barStandard: BarLengthStandardId;
  customBarLengthMm: number;
  lengthMm: number;
  barKerfMm: number;
} {
  const ov = groupKey ? settings.barGroupOverrides?.[groupKey] : undefined;
  const tTrackStdMap: Record<number, BarLengthStandardId> = {
    300: 'bar_300',
    400: 'bar_400',
    500: 'bar_500',
    800: 'bar_800',
    1000: 'bar_1000',
    1200: 'bar_1200'
  };
  const defaultTTrackStd: BarLengthStandardId =
    (tTrackBarLenMm && tTrackStdMap[tTrackBarLenMm]) || 'bar_1000';
  const defaultStd: BarLengthStandardId = groupKey?.startsWith('ttrack::')
    ? defaultTTrackStd
    : groupKey
      ? 'bar_3000'
      : settings.barStandard;
  const barStandard = ov?.barStandard ?? defaultStd;
  const customBarLengthMm = ov?.customBarLengthMm ?? settings.customBarLengthMm;
  const barKerfMm = ov?.barKerfMm ?? settings.barKerfMm;

  let lengthMm = 3000;
  if (barStandard === 'custom') {
    lengthMm = Math.max(400, customBarLengthMm);
  } else {
    const found = BAR_STANDARDS.find((b) => b.id === barStandard);
    if (found) lengthMm = found.lengthMm;
  }

  return { barStandard, customBarLengthMm, lengthMm, barKerfMm };
}

export function resolveBarLengthMm(settings: CuttingSettings, groupKey?: string): number {
  return resolveBarSettingsForGroup(settings, groupKey).lengthMm;
}

export interface ExposedPaintAreaSummary {
  totalM2: number;
  sheetM2: number;
  lumberM2: number;
}

export function getPartCuttingGroupKey(p: BenchGeometryModel['parts'][number]): string {
  if (p.kind === 'sheet') return `sheet::${p.material}::${p.thicknessMm}`;
  const isPineBoard200 = p.key === 'wall_ledger_back_bottom' || p.key === 'wall_ledger_back_top';
  const isPineBoard100 = p.key === 'wall_ledger_lip' && Math.max(p.thicknessMm, p.widthMm) <= 100;
  const secW = Math.min(p.thicknessMm, p.widthMm);
  const secH = isPineBoard200 ? 200 : isPineBoard100 ? 100 : Math.max(p.thicknessMm, p.widthMm);
  return `lumber::${p.material}::${secW}x${secH}`;
}

export function computePartExposedPaintAreaM2(
  p: BenchGeometryModel['parts'][number],
  doubleTop: boolean
): number {
  const l = p.lengthMm / 1000;
  const w = p.widthMm / 1000;
  const t = p.thicknessMm / 1000;
  let facePairs = 2;
  let longEdges = 2;
  let endEdges = 2;

  if (p.key === 'top_main' && doubleTop) facePairs = 1;
  else if (p.key === 'top_second') facePairs = 1;
  else if (p.key === 'apron_long') longEdges = 1;
  else if (p.key === 'apron_side') { longEdges = 1; endEdges = 0; }
  else if (p.key === 'center_rib') { longEdges = 1; endEdges = 0; }
  else if (p.key === 'leg_post' || p.key === 'leg_cross_rail' || p.key === 'stretcher_long') endEdges = 0;
  else if (p.key.startsWith('wall_')) facePairs = 1;
  else if (p.key === 'miter_stand_side') endEdges = 0;
  else if (p.key === 'miter_stand_back') { longEdges = 1; endEdges = 0; }
  else if (p.key === 'miter_stand_bottom_front') { facePairs = 1; endEdges = 0; }

  return (facePairs * l * w + longEdges * l * t + endEdges * w * t) * p.qty;
}

/**
 * Calcula a área externa exposta (m²) para pintura/seladora (total e por grupo de chapa/barrote).
 */
export function computeExposedPaintAreaM2(
  parts: BenchGeometryModel['parts'],
  doubleTop: boolean
): ExposedPaintAreaSummary & { byGroup: Record<string, number> } {
  let sheetM2 = 0;
  let lumberM2 = 0;
  const byGroup: Record<string, number> = {};

  for (const p of parts) {
    const totalPart = computePartExposedPaintAreaM2(p, doubleTop);
    if (p.kind === 'sheet') sheetM2 += totalPart;
    else lumberM2 += totalPart;
    const gk = getPartCuttingGroupKey(p);
    byGroup[gk] = (byGroup[gk] ?? 0) + totalPart;
  }
  for (const k of Object.keys(byGroup)) {
    byGroup[k] = Number(byGroup[k].toFixed(2));
  }

  return {
    totalM2: Number((sheetM2 + lumberM2).toFixed(2)),
    sheetM2: Number(sheetM2.toFixed(2)),
    lumberM2: Number(lumberM2.toFixed(2)),
    byGroup
  };
}

export function buildStainFinishItems(paintAreaM2: number): BenchGeometryModel['hardware'] {
  const litersNeeded = Math.max(0.5, paintAreaM2 / 6); // 3 demãos (~18 m²/L por demão = 6 m²/L acabado)
  let gal36 = Math.floor(litersNeeded / 3.6);
  const remL = litersNeeded - gal36 * 3.6;
  let cans09 = 0;
  if (remL > 1.8) gal36 += 1;
  else if (remL > 0.05) cans09 = Math.ceil(remL / 0.9);
  if (gal36 === 0 && cans09 === 0) cans09 = 1;
  return [
    ...(gal36 > 0 ? [{
      id: 'hw_finish_36',
      name: 'Verniz Stain Balance UV Glass Incolor 3,6 L (Sparlack / Coral)',
      category: 'Acabamento & Cola' as const,
      spec: `Rendimento ~21,6 m²/galão (3 demãos) • Área exposta: ${paintAreaM2.toFixed(2)} m²`,
      qty: gal36,
      unit: 'galão',
      unitWeightKg: 3.6,
      defaultUnitPriceBRL: 269
    }] : []),
    ...(cans09 > 0 ? [{
      id: 'hw_finish',
      name: 'Verniz Stain Balance UV Glass Incolor 0,9 L (Sparlack / Coral)',
      category: 'Acabamento & Cola' as const,
      spec: `Rendimento ~5,4 m²/lata (3 demãos) • Área exposta: ${paintAreaM2.toFixed(2)} m²`,
      qty: cans09,
      unit: 'lata',
      unitWeightKg: 0.9,
      defaultUnitPriceBRL: 81.9
    }] : [])
  ];
}

export interface ProjectCuttingSummary {
  sheetPlans: CuttingResult2D[];
  linearPlans: LinearCuttingGroupResult[];
  totalSheets: number;
  totalBars: number;
}

export function computeAllCuttingPlans(
  model: BenchGeometryModel,
  settings: CuttingSettings
): ProjectCuttingSummary {
  const barLen = resolveBarLengthMm(settings);

  // Agrupa chapas por [material + thicknessMm]
  const sheetMap = new Map<
    string,
    { material: string; thicknessMm: number; pieces: CutPiece2DInput[] }
  >();
  // Agrupa barrotes por [material + thicknessMm x widthMm]
  const barMap = new Map<
    string,
    {
      material: string;
      sectionLabel: string;
      widthMm: number;
      thicknessMm: number;
      segments: LinearCutSegment[];
    }
  >();

  for (const part of model.parts) {
    if (part.kind === 'sheet') {
      const key = `sheet::${part.material}::${part.thicknessMm}`;
      if (!sheetMap.has(key)) {
        sheetMap.set(key, {
          material: part.material,
          thicknessMm: part.thicknessMm,
          pieces: []
        });
      }
      const entry = sheetMap.get(key)!;
      for (let i = 0; i < part.qty; i++) {
        const hasMachining = getPieceMachining2D(
          part.key,
          i,
          part.lengthMm,
          part.widthMm,
          model.config,
          model.dims
        ).some(
          (s) =>
            s.category === 'dogHoles' ||
            s.category === 'tTrack' ||
            s.category === 'router' ||
            s.category === 'tableSaw' ||
            s.category === 'miterSaw'
        );
        entry.pieces.push({
          id: `${part.key}_${i}`,
          pieceKey: part.key,
          label: part.label,
          module: part.module,
          lengthMm: part.lengthMm,
          widthMm: part.widthMm,
          thicknessMm: part.thicknessMm,
          material: part.material,
          canRotate: true,
          hasMachining
        });
      }
    } else {
      const isPineBoard200 =
        part.key === 'wall_ledger_back_bottom' || part.key === 'wall_ledger_back_top';
      const isPineBoard100 =
        part.key === 'wall_ledger_lip' && Math.max(part.thicknessMm, part.widthMm) <= 100;
      const secW = Math.min(part.thicknessMm, part.widthMm);
      const secH = isPineBoard200 ? 200 : isPineBoard100 ? 100 : Math.max(part.thicknessMm, part.widthMm);
      const sectionLabel = `${secW}×${secH} mm`;
      const key = `lumber::${part.material}::${secW}x${secH}`;
      if (!barMap.has(key)) {
        barMap.set(key, {
          material: part.material,
          sectionLabel,
          widthMm: secH,
          thicknessMm: secW,
          segments: []
        });
      }
      const entry = barMap.get(key)!;
      for (let i = 0; i < part.qty; i++) {
        let segLabel = part.label;
        if (part.qty === 2) {
          if (part.key === 'caster_flip_bar') {
            segLabel = `${part.label} (${i === 0 ? 'Esq.' : 'Dir.'})`;
          } else if (part.key === 'leg_left' || part.key === 'leg_right' || part.key === 'stretcher_long') {
            segLabel = `${part.label} — ${i === 0 ? 'Frente' : 'Trás'}`;
          } else if (part.key === 'wall_latch_block') {
            segLabel = `${part.label} (${i === 0 ? 'Esq.' : 'Dir.'})`;
          }
        }
        entry.segments.push({
          id: `${part.key}_${i}`,
          pieceKey: part.key,
          label: segLabel,
          module: part.module,
          lengthMm: part.lengthMm,
          widthMm: part.widthMm
        });
      }
    }
  }

  const sheetPlans: CuttingResult2D[] = [];
  for (const [groupKey, g] of sheetMap.entries()) {
    const groupSheet = resolveSheetSettingsForGroup(settings, groupKey);
    sheetPlans.push(
      optimizeCuttingPlan2D(g.pieces, groupKey, g.material, g.thicknessMm, {
        sheetWidthMm: groupSheet.widthMm,
        sheetHeightMm: groupSheet.heightMm,
        kerfMm: groupSheet.sheetKerfMm,
        marginMm: groupSheet.sheetMarginMm,
        allowRotation: groupSheet.allowRotation,
        groupMachiningTogether: groupSheet.groupMachiningTogether
      })
    );
  }

  const linearPlans: LinearCuttingGroupResult[] = [];
  for (const [groupKey, g] of barMap.entries()) {
    const groupBar = resolveBarSettingsForGroup(settings, groupKey);
    linearPlans.push(
      optimizeLinearBarCuts(
        g.segments,
        groupKey,
        g.material,
        g.sectionLabel,
        g.widthMm,
        g.thicknessMm,
        groupBar.lengthMm,
        groupBar.barKerfMm
      )
    );
  }

  if (model.config.includeTTrack || model.config.includeFrontApronTTrack) {
    const tTrackGroupKey = 'ttrack::19x9.5';
    const tTrackBar = resolveBarSettingsForGroup(
      settings,
      tTrackGroupKey,
      model.config.tTrackBarLengthMm
    );
    const tTrackBarLen = tTrackBar.lengthMm;
    const tTrackSegs: LinearCutSegment[] = [];
    const addTTrackFromPiece = (
      pieceKey: string,
      instIdx: number,
      pL: number,
      pW: number,
      moduleName: string
    ) => {
      const shapes = getPieceMachining2D(pieceKey, instIdx, pL, pW, model.config, model.dims);
      let idx = 0;
      for (const sh of shapes) {
        if (
          sh.kind === 'rect' &&
          sh.category === 'tTrack' &&
          !sh.dashed &&
          !sh.label?.includes('Interseção T-Track')
        ) {
          const lenMm = Math.round(sh.cutLengthMm ?? Math.max(sh.w, sh.h));
          if (lenMm >= 40) {
            if (lenMm <= tTrackBarLen) {
              tTrackSegs.push({
                id: `ttrack_${pieceKey}_${instIdx}_${idx++}`,
                pieceKey,
                label: sh.label ?? 'Trilho T-Track',
                module: moduleName,
                lengthMm: lenMm
              });
            } else {
              // Emenda automática em barras comerciais (ex.: 2100 mm -> 1000 + 1000 + 100 mm)
              const totalParts = Math.ceil(lenMm / tTrackBarLen);
              let rem = lenMm;
              for (let p = 1; p <= totalParts; p++) {
                const segLen = Math.min(tTrackBarLen, rem);
                rem -= segLen;
                tTrackSegs.push({
                  id: `ttrack_${pieceKey}_${instIdx}_${idx++}_p${p}`,
                  pieceKey,
                  label: `${sh.label ?? 'Trilho T-Track'} (Emenda ${p}/${totalParts})`,
                  module: moduleName,
                  lengthMm: segLen
                });
              }
            }
          }
        }
      }
    };

    if (model.config.includeTTrack) {
      addTTrackFromPiece(
        'top_panel',
        0,
        model.config.tableLengthMm,
        model.config.tableDepthMm,
        'Acessórios do Tampo'
      );
    }
    if (model.config.includeFrontApronTTrack) {
      addTTrackFromPiece(
        'apron_long',
        0,
        model.dims.frameL,
        model.dims.apronH,
        'Quadro Estrutural'
      );
      addTTrackFromPiece('apron_side', 0, model.dims.frameD - model.dims.apronT, model.dims.apronH, 'Quadro Estrutural');
      addTTrackFromPiece('apron_side', 1, model.dims.frameD - model.dims.apronT, model.dims.apronH, 'Quadro Estrutural');
    }

    const useMixedTTrack = Boolean(model.config.tTrackUseMixedBars);
    const availableTTrackLengths =
      model.config.tTrackAvailableBarLengthsMm && model.config.tTrackAvailableBarLengthsMm.length > 0
        ? model.config.tTrackAvailableBarLengthsMm
        : [...TTRACK_COMMERCIAL_LENGTHS_MM];
    const colorName =
      model.config.tTrackColor === 'blue'
        ? 'Azul'
        : model.config.tTrackColor === 'red'
          ? 'Vermelho'
          : 'Branco/Prata';

    if (useMixedTTrack) {
      const rawTracks = collectRawTTrackLengthsMm(model);
      if (rawTracks.length > 0) {
        const mixedPlan = optimizeMixedTTrackBarCuts(rawTracks, availableTTrackLengths, tTrackBar.barKerfMm);
        linearPlans.push({
          ...mixedPlan,
          material: `Alumínio Anodizado (${colorName})`
        });
      }
    } else if (tTrackSegs.length > 0) {
      linearPlans.push(
        optimizeLinearBarCuts(
          tTrackSegs,
          tTrackGroupKey,
          `Alumínio Anodizado (${colorName})`,
          '19×9,5 mm',
          19,
          9.5,
          tTrackBarLen,
          tTrackBar.barKerfMm
        )
      );
    }
  }

  return {
    sheetPlans,
    linearPlans,
    totalSheets: sheetPlans.reduce((acc, p) => acc + p.totalSheets, 0),
    totalBars: linearPlans.reduce((acc, p) => acc + p.totalBars, 0)
  };
}
