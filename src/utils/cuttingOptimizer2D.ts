export interface CutPiece2DInput {
  id: string;
  pieceKey: string;
  label: string;
  module: string;
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  material: string;
  canRotate?: boolean;
  hasMachining?: boolean;
}

export interface PlacedPiece2D {
  id: string;
  pieceKey: string;
  label: string;
  module: string;
  x: number;
  y: number;
  w: number;
  h: number;
  origLengthMm: number;
  origWidthMm: number;
  rotated: boolean;
  thicknessMm: number;
  material: string;
}

export interface SheetPlan2D {
  sheetIndex: number;
  sheetWidthMm: number;
  sheetHeightMm: number;
  material: string;
  thicknessMm: number;
  marginMm: number;
  kerfMm: number;
  placedPieces: PlacedPiece2D[];
  usedAreaM2: number;
  totalAreaM2: number;
  efficiencyPct: number;
  wastePct: number;
}

export interface CuttingResult2D {
  groupKey: string;
  material: string;
  thicknessMm: number;
  sheets: SheetPlan2D[];
  unplacedPieces: CutPiece2DInput[];
  totalPieces: number;
  totalSheets: number;
  overallEfficiencyPct: number;
  totalUsedAreaM2: number;
  totalSheetAreaM2: number;
}

export interface CuttingOptions2D {
  sheetWidthMm?: number;
  sheetHeightMm?: number;
  kerfMm?: number;
  marginMm?: number;
  allowRotation?: boolean;
  groupMachiningTogether?: boolean;
}

interface FreeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function recalculateSheetStats(sheet: SheetPlan2D): SheetPlan2D {
  const totalAreaM2 = (sheet.sheetWidthMm * sheet.sheetHeightMm) / 1_000_000;
  const usedAreaM2 = sheet.placedPieces.reduce((acc, p) => acc + (p.w * p.h) / 1_000_000, 0);
  const efficiencyPct = totalAreaM2 > 0 ? Math.min(100, (usedAreaM2 / totalAreaM2) * 100) : 0;
  return {
    ...sheet,
    totalAreaM2,
    usedAreaM2,
    efficiencyPct,
    wastePct: Math.max(0, 100 - efficiencyPct)
  };
}

export function checkPiecePlacement(
  sheet: SheetPlan2D,
  pieceId: string,
  newX: number,
  newY: number,
  w: number,
  h: number
): { valid: boolean; reason?: string } {
  const m = sheet.marginMm;
  const k = sheet.kerfMm;
  if (newX < m || newY < m || newX + w > sheet.sheetWidthMm - m || newY + h > sheet.sheetHeightMm - m) {
    return { valid: false, reason: 'Fora da área útil (margem de refilo)' };
  }
  for (const other of sheet.placedPieces) {
    if (other.id === pieceId) continue;
    const overlapX = newX < other.x + other.w + k && newX + w + k > other.x;
    const overlapY = newY < other.y + other.h + k && newY + h + k > other.y;
    if (overlapX && overlapY) {
      return { valid: false, reason: `Colide com "${other.label}"` };
    }
  }
  return { valid: true };
}

/**
 * Algoritmo 2D Guillotine Bin Packing (Best-Fit Decreasing com rotação 90°)
 */
export function optimizeCuttingPlan2D(
  pieces: CutPiece2DInput[],
  groupKey: string,
  material: string,
  thicknessMm: number,
  options?: CuttingOptions2D
): CuttingResult2D {
  const sheetWidthMm = options?.sheetWidthMm ?? 2440;
  const sheetHeightMm = options?.sheetHeightMm ?? 1220;
  const kerfMm = options?.kerfMm ?? 3;
  const marginMm = options?.marginMm ?? 10;
  const allowRotation = options?.allowRotation ?? true;
  const groupMachiningTogether = options?.groupMachiningTogether ?? false;

  const sorted = [...pieces].sort((a, b) => {
    if (groupMachiningTogether) {
      const mDiff = (b.hasMachining ? 1 : 0) - (a.hasMachining ? 1 : 0);
      if (mDiff !== 0) return mDiff;
    }
    const areaDiff = b.lengthMm * b.widthMm - a.lengthMm * a.widthMm;
    if (Math.abs(areaDiff) > 100) return areaDiff;
    return Math.max(b.lengthMm, b.widthMm) - Math.max(a.lengthMm, a.widthMm);
  });

  interface SheetState {
    plan: SheetPlan2D;
    freeRects: FreeRect[];
  }

  const sheetStates: SheetState[] = [];
  const unplacedPieces: CutPiece2DInput[] = [];

  const addSheet = (): SheetState => {
    const plan: SheetPlan2D = {
      sheetIndex: sheetStates.length + 1,
      sheetWidthMm,
      sheetHeightMm,
      material,
      thicknessMm,
      marginMm,
      kerfMm,
      placedPieces: [],
      usedAreaM2: 0,
      totalAreaM2: (sheetWidthMm * sheetHeightMm) / 1_000_000,
      efficiencyPct: 0,
      wastePct: 100
    };
    const freeRects: FreeRect[] = [
      {
        x: marginMm,
        y: marginMm,
        w: Math.max(0, sheetWidthMm - 2 * marginMm),
        h: Math.max(0, sheetHeightMm - 2 * marginMm)
      }
    ];
    const st: SheetState = { plan, freeRects };
    sheetStates.push(st);
    return st;
  };

  const tryPlaceInSheet = (state: SheetState, item: CutPiece2DInput): boolean => {
    let bestRectIdx = -1;
    let bestRotated = false;
    let bestScore = Number.POSITIVE_INFINITY;

    const canRot = allowRotation && (item.canRotate ?? true) && item.lengthMm !== item.widthMm;

    for (let i = 0; i < state.freeRects.length; i++) {
      const r = state.freeRects[i];
      // Normal (corte no comprido — prioridade sobre rotação)
      if (item.lengthMm <= r.w && item.widthMm <= r.h) {
        const leftover = Math.min(r.w - item.lengthMm, r.h - item.widthMm);
        const score = r.y * 0.5 + leftover;
        if (score < bestScore) {
          bestScore = score;
          bestRectIdx = i;
          bestRotated = false;
        }
      }
      // Rotated 90° (compara pelo melhor encaixe, com leve desempate a favor de sem rotação)
      if (canRot && item.widthMm <= r.w && item.lengthMm <= r.h) {
        const leftover = Math.min(r.w - item.widthMm, r.h - item.lengthMm);
        const score = 2 + r.y * 0.5 + leftover;
        if (score < bestScore) {
          bestScore = score;
          bestRectIdx = i;
          bestRotated = true;
        }
      }
    }

    if (bestRectIdx === -1) return false;

    const r = state.freeRects[bestRectIdx];
    const pw = bestRotated ? item.widthMm : item.lengthMm;
    const ph = bestRotated ? item.lengthMm : item.widthMm;

    state.plan.placedPieces.push({
      id: item.id,
      pieceKey: item.pieceKey,
      label: item.label,
      module: item.module,
      x: Math.round(r.x),
      y: Math.round(r.y),
      w: Math.round(pw),
      h: Math.round(ph),
      origLengthMm: Math.round(item.lengthMm),
      origWidthMm: Math.round(item.widthMm),
      rotated: bestRotated,
      thicknessMm: item.thicknessMm,
      material: item.material
    });

    // Guillotine split (Best Area Split: preserva o maior retângulo contínuo e agrupa peças de mesma altura lado a lado)
    state.freeRects.splice(bestRectIdx, 1);
    const remRightW = r.w - pw - kerfMm;
    const remBottomH = r.h - ph - kerfMm;

    if (remRightW * r.h > r.w * remBottomH) {
      if (remRightW > 0) {
        state.freeRects.push({ x: r.x + pw + kerfMm, y: r.y, w: remRightW, h: r.h });
      }
      if (remBottomH > 0) {
        state.freeRects.push({ x: r.x, y: r.y + ph + kerfMm, w: pw, h: remBottomH });
      }
    } else {
      if (remBottomH > 0) {
        state.freeRects.push({ x: r.x, y: r.y + ph + kerfMm, w: r.w, h: remBottomH });
      }
      if (remRightW > 0) {
        state.freeRects.push({ x: r.x + pw + kerfMm, y: r.y, w: remRightW, h: ph });
      }
    }

    return true;
  };

  if (sorted.length > 0) {
    addSheet();
  }

  for (const item of sorted) {
    // Chapa inteira sem refilo (ex.: Painel Protetor de Parede no tamanho comercial completo)
    const isFullNormal = item.lengthMm === sheetWidthMm && item.widthMm === sheetHeightMm;
    const isFullRotated =
      allowRotation &&
      (item.canRotate ?? true) &&
      item.widthMm === sheetWidthMm &&
      item.lengthMm === sheetHeightMm;
    if (isFullNormal || isFullRotated) {
      const emptySt = sheetStates.find((s) => s.plan.placedPieces.length === 0);
      const st = emptySt ?? addSheet();
      st.freeRects = [];
      st.plan.placedPieces.push({
        id: item.id,
        pieceKey: item.pieceKey,
        label: item.label,
        module: item.module,
        x: 0,
        y: 0,
        w: sheetWidthMm,
        h: sheetHeightMm,
        origLengthMm: Math.round(item.lengthMm),
        origWidthMm: Math.round(item.widthMm),
        rotated: !isFullNormal && isFullRotated,
        thicknessMm: item.thicknessMm,
        material: item.material
      });
      continue;
    }

    const usableW = sheetWidthMm - 2 * marginMm;
    const usableH = sheetHeightMm - 2 * marginMm;
    const fitsNormal = item.lengthMm <= usableW && item.widthMm <= usableH;
    const fitsRot =
      allowRotation &&
      (item.canRotate ?? true) &&
      item.widthMm <= usableW &&
      item.lengthMm <= usableH;

    if (!fitsNormal && !fitsRot) {
      // Se excede apenas a margem de refilo mas cabe na chapa comercial bruta, posiciona sem margem
      const fitsRawNormal = item.lengthMm <= sheetWidthMm && item.widthMm <= sheetHeightMm;
      const fitsRawRot =
        allowRotation &&
        (item.canRotate ?? true) &&
        item.widthMm <= sheetWidthMm &&
        item.lengthMm <= sheetHeightMm;
      if (fitsRawNormal || fitsRawRot) {
        let placedRaw = false;
        for (const st of sheetStates) {
          // Se a chapa já tem uma faixa livre que ocupa toda a largura/altura útil, expande para a borda bruta (sem refilo)
          for (const r of st.freeRects) {
            if (r.x === marginMm && r.w === usableW) {
              r.x = 0;
              r.w = sheetWidthMm;
            }
            if (r.y === marginMm && r.h === usableH) {
              r.y = 0;
              r.h = sheetHeightMm;
            }
          }
          if (tryPlaceInSheet(st, item)) {
            placedRaw = true;
            break;
          }
        }
        if (placedRaw) continue;

        const emptySt = sheetStates.find((s) => s.plan.placedPieces.length === 0);
        const st = emptySt ?? addSheet();
        st.freeRects = [{ x: 0, y: 0, w: sheetWidthMm, h: sheetHeightMm }];
        if (tryPlaceInSheet(st, item)) {
          continue;
        }
      }
      unplacedPieces.push(item);
      continue;
    }

    let placed = false;
    for (const st of sheetStates) {
      if (tryPlaceInSheet(st, item)) {
        placed = true;
        break;
      }
    }
    if (!placed) {
      const next = addSheet();
      if (!tryPlaceInSheet(next, item)) {
        unplacedPieces.push(item);
      }
    }
  }

  const sheets = sheetStates.map((s) => recalculateSheetStats(s.plan));
  const totalUsedAreaM2 = sheets.reduce((acc, s) => acc + s.usedAreaM2, 0);
  const totalSheetAreaM2 = sheets.reduce((acc, s) => acc + s.totalAreaM2, 0);
  const overallEfficiencyPct = totalSheetAreaM2 > 0 ? (totalUsedAreaM2 / totalSheetAreaM2) * 100 : 0;

  return {
    groupKey,
    material,
    thicknessMm,
    sheets,
    unplacedPieces,
    totalPieces: sorted.length,
    totalSheets: sheets.length,
    overallEfficiencyPct,
    totalUsedAreaM2,
    totalSheetAreaM2
  };
}
