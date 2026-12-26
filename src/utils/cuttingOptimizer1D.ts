export interface LinearCutSegment {
  id: string;
  pieceKey: string;
  label: string;
  module: string;
  lengthMm: number;
  widthMm?: number;
}

export interface LinearBarPlan {
  barIndex: number;
  barLengthMm: number;
  usedMm: number;
  kerfTotalMm: number;
  wasteMm: number;
  efficiencyPct: number;
  segments: LinearCutSegment[];
}

export interface LinearCuttingGroupResult {
  groupKey: string;
  material: string;
  sectionLabel: string;
  widthMm: number;
  thicknessMm: number;
  barLengthMm: number;
  kerfMm: number;
  bars: LinearBarPlan[];
  unplaced: LinearCutSegment[];
  totalPieces: number;
  totalBars: number;
  totalUsedM: number;
  totalStockM: number;
  efficiencyPct: number;
}

/**
 * Otimizador 1D Best-Fit Decreasing (BFD) para barras/caibros/sarrafos lineares:
 * aloca cada peça na barra que deixa a menor sobra possível.
 */
export function optimizeLinearBarCuts(
  pieces: LinearCutSegment[],
  groupKey: string,
  material: string,
  sectionLabel: string,
  widthMm: number,
  thicknessMm: number,
  barLengthMm = 3000,
  kerfMm = 3
): LinearCuttingGroupResult {
  const sorted = [...pieces].sort((a, b) => b.lengthMm - a.lengthMm);
  const bins: { usedMm: number; kerfTotalMm: number; segments: LinearCutSegment[] }[] = [];
  const unplaced: LinearCutSegment[] = [];

  for (const seg of sorted) {
    if (seg.lengthMm > barLengthMm) {
      unplaced.push(seg);
      continue;
    }

    let bestBin: (typeof bins)[number] | null = null;
    let bestRemaining = Infinity;
    for (const bin of bins) {
      const kerfNeeded = bin.segments.length > 0 ? kerfMm : 0;
      const remaining = barLengthMm - (bin.usedMm + bin.kerfTotalMm + kerfNeeded + seg.lengthMm);
      if (remaining >= 0 && remaining < bestRemaining) {
        bestRemaining = remaining;
        bestBin = bin;
      }
    }

    if (bestBin) {
      const kerfNeeded = bestBin.segments.length > 0 ? kerfMm : 0;
      bestBin.segments.push(seg);
      bestBin.usedMm += seg.lengthMm;
      bestBin.kerfTotalMm += kerfNeeded;
    } else {
      bins.push({
        usedMm: seg.lengthMm,
        kerfTotalMm: 0,
        segments: [seg]
      });
    }
  }

  const bars: LinearBarPlan[] = bins.map((bin, idx) => {
    const consumed = bin.usedMm + bin.kerfTotalMm;
    const wasteMm = Math.max(0, barLengthMm - consumed);
    const efficiencyPct = barLengthMm > 0 ? (bin.usedMm / barLengthMm) * 100 : 0;
    return {
      barIndex: idx + 1,
      barLengthMm,
      usedMm: bin.usedMm,
      kerfTotalMm: bin.kerfTotalMm,
      wasteMm,
      efficiencyPct,
      segments: bin.segments
    };
  });

  const totalUsedMm = bars.reduce((acc, b) => acc + b.usedMm, 0);
  const totalStockMm = bars.length * barLengthMm;

  return {
    groupKey,
    material,
    sectionLabel,
    widthMm,
    thicknessMm,
    barLengthMm,
    kerfMm,
    bars,
    unplaced,
    totalPieces: sorted.length,
    totalBars: bars.length,
    totalUsedM: Math.round((totalUsedMm / 1000) * 100) / 100,
    totalStockM: Math.round((totalStockMm / 1000) * 100) / 100,
    efficiencyPct: totalStockMm > 0 ? (totalUsedMm / totalStockMm) * 100 : 0
  };
}
