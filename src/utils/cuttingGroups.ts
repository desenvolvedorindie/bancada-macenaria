import { BAR_STANDARDS, SHEET_STANDARDS } from '../data/catalogs';
import { BarLengthStandardId, BenchGeometryModel, CuttingSettings, SheetStandardId } from '../types/workbench';
import { getPieceMachining2D } from './pieceMachining2D';
import {
  LinearCutSegment,
  LinearCuttingGroupResult,
  optimizeLinearBarCuts
} from './cuttingOptimizer1D';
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
} {
  const ov = groupKey ? settings.sheetGroupOverrides?.[groupKey] : undefined;
  const sheetStandard = ov?.sheetStandard ?? settings.sheetStandard;
  const customSheetW = ov?.customSheetW ?? settings.customSheetW;
  const customSheetH = ov?.customSheetH ?? settings.customSheetH;
  const sheetKerfMm = ov?.sheetKerfMm ?? settings.sheetKerfMm;
  const sheetMarginMm = ov?.sheetMarginMm ?? settings.sheetMarginMm;
  const allowRotation = ov?.allowRotation ?? true;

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
    allowRotation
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
  groupKey?: string
): {
  barStandard: BarLengthStandardId;
  customBarLengthMm: number;
  lengthMm: number;
  barKerfMm: number;
} {
  const ov = groupKey ? settings.barGroupOverrides?.[groupKey] : undefined;
  const defaultStd: BarLengthStandardId = groupKey?.startsWith('ttrack::')
    ? 'bar_1000'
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
        entry.pieces.push({
          id: `${part.key}_${i}`,
          pieceKey: part.key,
          label: part.label,
          module: part.module,
          lengthMm: part.lengthMm,
          widthMm: part.widthMm,
          thicknessMm: part.thicknessMm,
          material: part.material,
          canRotate: true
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
        entry.segments.push({
          id: `${part.key}_${i}`,
          pieceKey: part.key,
          label: part.label,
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
        allowRotation: groupSheet.allowRotation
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
    const tTrackBar = resolveBarSettingsForGroup(settings, tTrackGroupKey);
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

    if (tTrackSegs.length > 0) {
      const colorName =
        model.config.tTrackColor === 'blue'
          ? 'Azul'
          : model.config.tTrackColor === 'red'
            ? 'Vermelho'
            : 'Branco/Prata';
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
