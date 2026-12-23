import { BAR_STANDARDS, SHEET_STANDARDS } from '../data/catalogs';
import { BenchGeometryModel, CuttingSettings } from '../types/workbench';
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

export function resolveSheetDimensions(settings: CuttingSettings): { widthMm: number; heightMm: number } {
  if (settings.sheetStandard === 'custom') {
    return {
      widthMm: Math.max(400, settings.customSheetW),
      heightMm: Math.max(400, settings.customSheetH)
    };
  }
  const found = SHEET_STANDARDS.find((s) => s.id === settings.sheetStandard);
  return found ? { widthMm: found.widthMm, heightMm: found.heightMm } : { widthMm: 2440, heightMm: 1220 };
}

export function resolveBarLengthMm(settings: CuttingSettings): number {
  if (settings.barStandard === 'custom') {
    return Math.max(1000, settings.customBarLengthMm);
  }
  const found = BAR_STANDARDS.find((b) => b.id === settings.barStandard);
  return found ? found.lengthMm : 3000;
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
  const { widthMm: sheetW, heightMm: sheetH } = resolveSheetDimensions(settings);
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
      const secW = Math.min(part.thicknessMm, part.widthMm);
      const secH = Math.max(part.thicknessMm, part.widthMm);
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
          lengthMm: part.lengthMm
        });
      }
    }
  }

  const sheetPlans: CuttingResult2D[] = [];
  for (const [groupKey, g] of sheetMap.entries()) {
    sheetPlans.push(
      optimizeCuttingPlan2D(g.pieces, groupKey, g.material, g.thicknessMm, {
        sheetWidthMm: sheetW,
        sheetHeightMm: sheetH,
        kerfMm: settings.sheetKerfMm,
        marginMm: settings.sheetMarginMm,
        allowRotation: true
      })
    );
  }

  const linearPlans: LinearCuttingGroupResult[] = [];
  for (const [groupKey, g] of barMap.entries()) {
    linearPlans.push(
      optimizeLinearBarCuts(
        g.segments,
        groupKey,
        g.material,
        g.sectionLabel,
        g.widthMm,
        g.thicknessMm,
        barLen,
        settings.barKerfMm
      )
    );
  }

  return {
    sheetPlans,
    linearPlans,
    totalSheets: sheetPlans.reduce((acc, p) => acc + p.totalSheets, 0),
    totalBars: linearPlans.reduce((acc, p) => acc + p.totalBars, 0)
  };
}
