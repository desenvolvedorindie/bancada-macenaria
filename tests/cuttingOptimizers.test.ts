import { describe, expect, it } from 'vitest';
import { DEFAULT_CUTTING_SETTINGS, DEFAULT_WORKBENCH_CONFIG } from '../src/data/catalogs';
import { syncPurchasesFromModel } from '../src/utils/bomSync';
import { computeAllCuttingPlans } from '../src/utils/cuttingGroups';
import { optimizeLinearBarCuts } from '../src/utils/cuttingOptimizer1D';
import { checkPiecePlacement, optimizeCuttingPlan2D } from '../src/utils/cuttingOptimizer2D';
import { optimizeBestTTrackBarLength } from '../src/utils/optimizer/tTrackBarOptimizer';
import { computeWorkbenchModel } from '../src/utils/workbenchEngine';

describe('Cutting Optimizers 2D / 1D e Sincronização BOM', () => {
  it('posiciona peças 2D sem sobreposição e respeitando margem e kerf', () => {
    const result = optimizeCuttingPlan2D(
      [
        {
          id: 'p1',
          pieceKey: 'top',
          label: 'Tampo Principal',
          module: 'Tampo',
          lengthMm: 2000,
          widthMm: 850,
          thicknessMm: 18,
          material: 'Compensado Naval'
        },
        {
          id: 'p2',
          pieceKey: 'shelf',
          label: 'Prateleira Inferior',
          module: 'Prateleira Inferior',
          lengthMm: 1700,
          widthMm: 690,
          thicknessMm: 18,
          material: 'Compensado Naval'
        }
      ],
      'sheet::Compensado Naval::18',
      'Compensado Naval',
      18,
      { sheetWidthMm: 2440, sheetHeightMm: 1220, kerfMm: 3, marginMm: 10 }
    );

    expect(result.unplacedPieces).toHaveLength(0);
    expect(result.totalSheets).toBeGreaterThanOrEqual(1);

    for (const sheet of result.sheets) {
      for (const p of sheet.placedPieces) {
        const check = checkPiecePlacement(sheet, p.id, p.x, p.y, p.w, p.h);
        expect(check.valid, check.reason).toBe(true);
      }
    }
  });

  it('otimiza cortes lineares 1D respeitando comprimento comercial e kerf', () => {
    const res = optimizeLinearBarCuts(
      [
        { id: '1', pieceKey: 'a', label: 'Longarina 1', module: 'Quadro', lengthMm: 1950 },
        { id: '2', pieceKey: 'a', label: 'Longarina 2', module: 'Quadro', lengthMm: 1950 },
        { id: '3', pieceKey: 'b', label: 'Cabeceira 1', module: 'Quadro', lengthMm: 710 },
        { id: '4', pieceKey: 'b', label: 'Cabeceira 2', module: 'Quadro', lengthMm: 710 }
      ],
      'lumber::Pinus::45x90',
      'Pinus Aparelhado',
      '45×90 mm',
      90,
      45,
      3000,
      3
    );

    expect(res.unplaced).toHaveLength(0);
    expect(res.totalBars).toBe(2); // 1950 + 710 + 3 = 2663 <= 3000 em cada barra!
    for (const bar of res.bars) {
      expect(bar.usedMm + bar.kerfTotalMm + bar.wasteMm).toBe(3000);
    }
  });

  it('sincroniza BOM preservando preços editados e itens customizados', () => {
    const model = computeWorkbenchModel(DEFAULT_WORKBENCH_CONFIG);
    const cutting = computeAllCuttingPlans(model, DEFAULT_CUTTING_SETTINGS);
    const initialBom = syncPurchasesFromModel(model, cutting, DEFAULT_CUTTING_SETTINGS, []);

    expect(initialBom.length).toBeGreaterThan(8);
    expect(initialBom.some((i) => i.category === 'Chapas')).toBe(true);
    expect(initialBom.some((i) => i.category === 'Madeira Maciça')).toBe(true);

    // Simula edição do usuário + item customizado
    const modified = initialBom.map((it, idx) =>
      idx === 0 ? { ...it, unitPriceBRL: 999, purchased: true } : it
    );
    modified.push({
      id: 'custom_1',
      sourceKey: 'custom_1',
      name: 'Lixa 120 e 220',
      category: 'Extras',
      spec: 'Pacote com 10 folhas',
      qty: 1,
      unit: 'pct',
      unitPriceBRL: 25,
      purchased: false,
      isCustom: true
    });

    const resynced = syncPurchasesFromModel(model, cutting, DEFAULT_CUTTING_SETTINGS, modified);
    expect(resynced[0].unitPriceBRL).toBe(999);
    expect(resynced[0].purchased).toBe(true);
    expect(resynced.some((i) => i.id === 'custom_1')).toBe(true);
  });

  it('otimiza o melhor comprimento comercial de barra T-Track dentre os 6 presets', () => {
    const model = computeWorkbenchModel({ ...DEFAULT_WORKBENCH_CONFIG, includeTTrack: true });
    const result = optimizeBestTTrackBarLength(model, 3);
    expect(result).not.toBeNull();
    expect(result!.candidates).toHaveLength(6);
    expect([300, 400, 500, 800, 1000, 1200]).toContain(result!.best.barLengthMm);
    expect(result!.best.totalBars).toBeGreaterThan(0);
    expect(result!.best.efficiencyPct).toBeGreaterThan(50);
  });
});
