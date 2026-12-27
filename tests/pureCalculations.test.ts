import { describe, expect, it } from 'vitest';
import { DEFAULT_CUTTING_SETTINGS, WORKBENCH_PRESETS } from '../src/data/catalogs';
import { computeAllCuttingPlans, computeExposedPaintAreaM2, buildStainFinishItems } from '../src/utils/cuttingGroups';
import { buildSheetDxf } from '../src/utils/dxfExporter';
import { computeMultiboardLayout, getWallStripLayoutMm } from '../src/utils/engine/dimensions';
import { computeMiterCutoutBoundsMm } from '../src/utils/routerOptimizer';
import { computeWorkbenchModel } from '../src/utils/workbenchEngine';

describe('Bancada Studio 3D — Cálculos Puros', () => {
  const baseCfg = WORKBENCH_PRESETS[0].config;

  it('calcula dimensões derivadas, peças e validações com folga de dobra positiva', () => {
    const model = computeWorkbenchModel(baseCfg);
    expect(model.dims.frameL).toBeGreaterThan(0);
    expect(model.dims.frameD).toBeGreaterThan(0);
    expect(model.dims.legClearanceMm).toBeGreaterThan(0);
    expect(model.parts.length).toBeGreaterThan(5);
    expect(model.hardware.length).toBeGreaterThan(3);
  });

  it('gera planos de corte de chapas e barras lineares sem erros', () => {
    const model = computeWorkbenchModel(baseCfg);
    const cutting = computeAllCuttingPlans(model, DEFAULT_CUTTING_SETTINGS);
    expect(cutting.sheetPlans.length).toBeGreaterThan(0);
    expect(cutting.linearPlans.length).toBeGreaterThan(0);
    for (const sp of cutting.sheetPlans) {
      expect(sp.totalSheets).toBeGreaterThan(0);
    }
  });

  it('calcula área de pintura exposta e latas de Stain compatíveis', () => {
    const model = computeWorkbenchModel(baseCfg);
    const paint = computeExposedPaintAreaM2(model.parts, Boolean(baseCfg.doubleTop));
    expect(paint.totalM2).toBeGreaterThan(0);
    const stainItems = buildStainFinishItems(paint.totalM2);
    expect(stainItems.length).toBeGreaterThan(0);
  });

  it('calcula layout Multiboard (até 300×300 mm) e faixas de parede', () => {
    const mb = computeMultiboardLayout(2200, 1200);
    expect(mb.colCells.length).toBeGreaterThan(0);
    expect(mb.rowCells.length).toBeGreaterThan(0);
    expect(Math.max(...mb.colCells) * 25).toBeLessThanOrEqual(300);
    expect(Math.max(...mb.rowCells) * 25).toBeLessThanOrEqual(300);

    const strips = getWallStripLayoutMm(baseCfg);
    expect(strips.bottomStripH).toBe(200);
    expect(strips.topStripH).toBe(200);
  });

  it('calcula recorte da serra meia-esquadria quando habilitada', () => {
    const model = computeWorkbenchModel({ ...baseCfg, includeMiterSaw: true });
    const bounds = computeMiterCutoutBoundsMm(model.config, model.dims);
    expect(bounds.hasMiter).toBe(true);
    expect(bounds.cutW).toBeGreaterThan(0);
    expect(bounds.cutD).toBeGreaterThan(0);
  });

  it('exporta chapa em DXF R12 (mm) com layers CNC', () => {
    const model = computeWorkbenchModel({ ...baseCfg, includeDogHoles: true });
    const cutting = computeAllCuttingPlans(model, DEFAULT_CUTTING_SETTINGS);
    const firstSheet = cutting.sheetPlans[0].sheets[0];
    const dxf = buildSheetDxf(firstSheet, model);
    expect(dxf).toContain('AC1009');
    expect(dxf).toContain('$INSUNITS');
    expect(dxf).toContain('OUTLINE');
    expect(dxf).toContain('POLYLINE');
    expect(dxf).toContain('CIRCLE');
    expect(dxf.trim().endsWith('EOF')).toBe(true);
  });
});
