import { BenchGeometryModel } from '../../types/workbench';
import {
  LinearBarPlan,
  LinearCutSegment,
  LinearCuttingGroupResult,
  optimizeLinearBarCuts
} from '../cuttingOptimizer1D';
import { getPieceMachining2D } from '../pieceMachining2D';

export const TTRACK_COMMERCIAL_LENGTHS_MM = [300, 400, 500, 800, 1000, 1200] as const;

export interface TTrackBarCandidate {
  barLengthMm: number;
  totalBars: number;
  totalPurchasedMm: number;
  totalWasteMm: number;
  efficiencyPct: number;
  spliceCount: number;
  score: number;
}

export interface TTrackBarOptimizationResult {
  best: TTrackBarCandidate;
  candidates: TTrackBarCandidate[];
}

export function summarizeBarCounts(bars: LinearBarPlan[]): Array<{ lengthMm: number; qty: number }> {
  const counts = new Map<number, number>();
  for (const b of bars) {
    counts.set(b.barLengthMm, (counts.get(b.barLengthMm) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([lengthMm, qty]) => ({ lengthMm, qty }))
    .sort((a, b) => b.lengthMm - a.lengthMm);
}

export function collectRawTTrackLengthsMm(
  model: BenchGeometryModel
): Array<{ label: string; moduleName: string; lenMm: number }> {
  const raw: Array<{ label: string; moduleName: string; lenMm: number }> = [];
  const collect = (pieceKey: string, instIdx: number, pL: number, pW: number, moduleName: string) => {
    const shapes = getPieceMachining2D(pieceKey, instIdx, pL, pW, model.config, model.dims);
    for (const sh of shapes) {
      if (
        sh.kind === 'rect' &&
        sh.category === 'tTrack' &&
        !sh.dashed &&
        !sh.label?.includes('Interseção T-Track')
      ) {
        const lenMm = Math.round(sh.cutLengthMm ?? Math.max(sh.w, sh.h));
        if (lenMm >= 40) {
          raw.push({ label: sh.label ?? 'Trilho T-Track', moduleName, lenMm });
        }
      }
    }
  };

  if (model.config.includeTTrack) {
    collect('top_panel', 0, model.config.tableLengthMm, model.config.tableDepthMm, 'Acessórios do Tampo');
  }
  if (model.config.includeFrontApronTTrack) {
    collect('apron_long', 0, model.dims.frameL, model.dims.apronH, 'Quadro Estrutural');
    collect('apron_side', 0, model.dims.frameD - model.dims.apronT, model.dims.apronH, 'Quadro Estrutural');
    collect('apron_side', 1, model.dims.frameD - model.dims.apronT, model.dims.apronH, 'Quadro Estrutural');
  }
  return raw;
}

function buildSegmentsForMaxBar(
  rawTracks: Array<{ label: string; moduleName: string; lenMm: number }>,
  maxBarMm: number
): { segs: LinearCutSegment[]; spliceCount: number } {
  const segs: LinearCutSegment[] = [];
  let spliceCount = 0;

  rawTracks.forEach((tr, idx) => {
    if (tr.lenMm <= maxBarMm) {
      segs.push({
        id: `opt_tt_${idx}`,
        pieceKey: 'ttrack',
        label: tr.label,
        module: tr.moduleName,
        lengthMm: tr.lenMm
      });
    } else {
      const parts = Math.ceil(tr.lenMm / maxBarMm);
      spliceCount += parts - 1;
      let rem = tr.lenMm;
      for (let p = 1; p <= parts; p++) {
        const segLen = Math.min(maxBarMm, rem);
        rem -= segLen;
        segs.push({
          id: `opt_tt_${idx}_p${p}`,
          pieceKey: 'ttrack',
          label: `${tr.label} (Emenda ${p}/${parts})`,
          module: tr.moduleName,
          lengthMm: segLen
        });
      }
    }
  });

  return { segs, spliceCount };
}

function buildResultFromBars(
  bars: LinearBarPlan[],
  unplaced: LinearCutSegment[],
  totalPieces: number,
  kerfMm: number
): LinearCuttingGroupResult {
  const sortedBars = [...bars]
    .sort((a, b) => b.barLengthMm - a.barLengthMm || b.usedMm - a.usedMm)
    .map((b, idx) => ({ ...b, barIndex: idx + 1 }));
  const totalUsedMm = sortedBars.reduce((acc, b) => acc + b.usedMm, 0);
  const totalStockMm = sortedBars.reduce((acc, b) => acc + b.barLengthMm, 0);
  const maxLen = sortedBars.reduce((m, b) => Math.max(m, b.barLengthMm), 0);

  return {
    groupKey: 'ttrack::19x9.5',
    material: 'Alumínio Anodizado',
    sectionLabel: '19×9,5 mm',
    widthMm: 19,
    thicknessMm: 9.5,
    barLengthMm: maxLen || 1000,
    kerfMm,
    bars: sortedBars,
    unplaced,
    totalPieces,
    totalBars: sortedBars.length,
    totalUsedM: Math.round((totalUsedMm / 1000) * 100) / 100,
    totalStockM: Math.round((totalStockMm / 1000) * 100) / 100,
    efficiencyPct: totalStockMm > 0 ? (totalUsedMm / totalStockMm) * 100 : 0
  };
}

function scorePlan(plan: LinearCuttingGroupResult, spliceCount: number): number {
  const totalPurchasedMm = plan.bars.reduce((acc, b) => acc + b.barLengthMm, 0);
  const totalWasteMm = plan.bars.reduce((acc, b) => acc + b.wasteMm, 0);
  return totalWasteMm + totalPurchasedMm * 0.15 + spliceCount * 65 + plan.unplaced.length * 100000;
}

/**
 * Otimiza o corte de T-Tracks combinando os comprimentos de barras marcados pelo usuário
 * para minimizar desperdício, metragem comprada e número de emendas.
 */
export function optimizeMixedTTrackBarCuts(
  rawTracks: Array<{ label: string; moduleName: string; lenMm: number }>,
  availableLengthsMm: number[],
  kerfMm = 3
): LinearCuttingGroupResult {
  const lengths = Array.from(new Set(availableLengthsMm.filter((n) => Number.isFinite(n) && n >= 100))).sort(
    (a, b) => a - b
  );
  const validLengths = lengths.length > 0 ? lengths : [1000];
  if (rawTracks.length === 0) {
    return buildResultFromBars([], [], 0, kerfMm);
  }

  let bestPlan: LinearCuttingGroupResult | null = null;
  let bestScore = Infinity;

  const tryCandidate = (plan: LinearCuttingGroupResult, spliceCount: number) => {
    const s = scorePlan(plan, spliceCount);
    if (s < bestScore) {
      bestScore = s;
      bestPlan = plan;
    }
  };

  // 1. Testa cada tamanho único e também encolhendo cada barra para a menor barra marcada que caiba
  for (const maxLen of validLengths) {
    const { segs, spliceCount } = buildSegmentsForMaxBar(rawTracks, maxLen);
    const singlePlan = optimizeLinearBarCuts(
      segs,
      'ttrack::19x9.5',
      'Alumínio Anodizado',
      '19×9,5 mm',
      19,
      9.5,
      maxLen,
      kerfMm
    );
    tryCandidate(singlePlan, spliceCount);

    const shrunkBars: LinearBarPlan[] = singlePlan.bars.map((bar) => {
      const needed = bar.usedMm + bar.kerfTotalMm;
      const smallestFit = validLengths.find((l) => l >= needed) ?? bar.barLengthMm;
      const wasteMm = Math.max(0, smallestFit - needed);
      return {
        ...bar,
        barLengthMm: smallestFit,
        wasteMm,
        efficiencyPct: smallestFit > 0 ? (bar.usedMm / smallestFit) * 100 : 0
      };
    });
    tryCandidate(buildResultFromBars(shrunkBars, singlePlan.unplaced, segs.length, kerfMm), spliceCount);
  }

  // 2. Guloso por melhor aproveitamento por barra entre os tamanhos marcados
  const maxAvailable = validLengths[validLengths.length - 1];
  const { segs: baseSegs, spliceCount: baseSplices } = buildSegmentsForMaxBar(rawTracks, maxAvailable);
  const remaining = [...baseSegs].sort((a, b) => b.lengthMm - a.lengthMm);
  const greedyBars: LinearBarPlan[] = [];

  while (remaining.length > 0) {
    const largestSeg = remaining[0];
    if (largestSeg.lengthMm > maxAvailable) break;

    let chosenBarLen = maxAvailable;
    let chosenIndices: number[] = [];
    let bestLocalWasteRatio = Infinity;

    for (const barLen of validLengths) {
      if (barLen < largestSeg.lengthMm) continue;
      let used = 0;
      let kerf = 0;
      const picked: number[] = [];
      for (let i = 0; i < remaining.length; i++) {
        const kNeeded = picked.length > 0 ? kerfMm : 0;
        if (used + kerf + kNeeded + remaining[i].lengthMm <= barLen) {
          picked.push(i);
          used += remaining[i].lengthMm;
          kerf += kNeeded;
        }
      }
      if (picked.length === 0) continue;
      const waste = barLen - (used + kerf);
      const wasteRatio = waste / barLen;
      if (wasteRatio < bestLocalWasteRatio - 1e-6 || (Math.abs(wasteRatio - bestLocalWasteRatio) < 1e-6 && barLen > chosenBarLen)) {
        bestLocalWasteRatio = wasteRatio;
        chosenBarLen = barLen;
        chosenIndices = picked;
      }
    }

    if (chosenIndices.length === 0) break;
    const pickedSet = new Set(chosenIndices);
    const segsInBar = remaining.filter((_, i) => pickedSet.has(i));
    for (let i = remaining.length - 1; i >= 0; i--) {
      if (pickedSet.has(i)) remaining.splice(i, 1);
    }
    const usedMm = segsInBar.reduce((s, seg) => s + seg.lengthMm, 0);
    const kerfTotalMm = Math.max(0, segsInBar.length - 1) * kerfMm;
    const wasteMm = Math.max(0, chosenBarLen - usedMm - kerfTotalMm);
    greedyBars.push({
      barIndex: greedyBars.length + 1,
      barLengthMm: chosenBarLen,
      usedMm,
      kerfTotalMm,
      wasteMm,
      efficiencyPct: chosenBarLen > 0 ? (usedMm / chosenBarLen) * 100 : 0,
      segments: segsInBar
    });
  }

  if (greedyBars.length > 0) {
    tryCandidate(buildResultFromBars(greedyBars, remaining, baseSegs.length, kerfMm), baseSplices);
  }

  return bestPlan ?? buildResultFromBars([], baseSegs, baseSegs.length, kerfMm);
}

/**
 * Avalia todas as barras comerciais disponíveis de T-Track (ou as marcadas)
 * e escolhe a que minimiza desperdício + compra total + número de emendas.
 */
export function optimizeBestTTrackBarLength(
  model: BenchGeometryModel,
  kerfMm = 3,
  availableLengthsMm: readonly number[] = TTRACK_COMMERCIAL_LENGTHS_MM
): TTrackBarOptimizationResult | null {
  const rawTracks = collectRawTTrackLengthsMm(model);
  if (rawTracks.length === 0) return null;

  const validLengths = availableLengthsMm.length > 0 ? availableLengthsMm : TTRACK_COMMERCIAL_LENGTHS_MM;
  const candidates: TTrackBarCandidate[] = validLengths.map((barLengthMm) => {
    const { segs, spliceCount } = buildSegmentsForMaxBar(rawTracks, barLengthMm);
    const plan = optimizeLinearBarCuts(
      segs,
      'ttrack::19x9.5',
      'Alumínio Anodizado',
      '19×9,5 mm',
      19,
      9.5,
      barLengthMm,
      kerfMm
    );

    const totalPurchasedMm = plan.totalBars * barLengthMm;
    const totalWasteMm = plan.bars.reduce((acc, b) => acc + b.wasteMm, 0);
    const score = totalWasteMm + totalPurchasedMm * 0.15 + spliceCount * 65;

    return {
      barLengthMm,
      totalBars: plan.totalBars,
      totalPurchasedMm,
      totalWasteMm,
      efficiencyPct: plan.efficiencyPct,
      spliceCount,
      score
    };
  });

  const sorted = [...candidates].sort((a, b) => a.score - b.score || b.barLengthMm - a.barLengthMm);
  return {
    best: sorted[0],
    candidates
  };
}
