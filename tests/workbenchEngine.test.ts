import { describe, expect, it } from 'vitest';
import { DEFAULT_CUTTING_SETTINGS, DEFAULT_WORKBENCH_CONFIG, WORKBENCH_PRESETS } from '../src/data/catalogs';
import { computeAllCuttingPlans } from '../src/utils/cuttingGroups';
import { computeWorkbenchModel } from '../src/utils/workbenchEngine';

describe('workbenchEngine — Geometria e Validações', () => {
  it('calcula o preset padrão (2100×850×880 mm) sem erros e com altura total exata', () => {
    const model = computeWorkbenchModel(DEFAULT_WORKBENCH_CONFIG);

    expect(model.hasErrors).toBe(false);
    // Altura total = tampo + folga 4 mm da dobradiça + perna de madeira + rodízio
    const totalHeight =
      model.dims.effectiveTopT +
      4 +
      model.dims.woodLegLength +
      model.dims.casterHeightMm;
    expect(totalHeight).toBe(DEFAULT_WORKBENCH_CONFIG.workingHeightMm);

    // Folga positiva nas baias ao dobrar as pernas
    expect(model.dims.legClearanceMm).toBeGreaterThan(20);
    // Perna 70mm cabe dentro da cavidade de 90mm
    expect(model.dims.cavityDepthClearanceMm).toBeGreaterThanOrEqual(0);
    // 4 rodízios, 4 dobradiças, 2 trincos
    expect(model.hardware.find((h) => h.id === 'hw_casters')?.qty).toBe(4);
    expect(model.hardware.find((h) => h.id === 'hw_hinges')?.qty).toBe(4);
    expect(model.hardware.find((h) => h.id === 'hw_latches')?.qty).toBe(2);
  });

  it('valida todos os presets de fábrica sem erros de colisão e cabendo em 1 folha', () => {
    for (const preset of WORKBENCH_PRESETS) {
      const model = computeWorkbenchModel(preset.config);
      const cutting = computeAllCuttingPlans(model, DEFAULT_CUTTING_SETTINGS);
      expect(model.hasErrors, `Preset ${preset.name} teve erro`).toBe(false);
      expect(model.dims.legClearanceMm).toBeGreaterThanOrEqual(0);
      expect(cutting.totalSheets, `Preset ${preset.name} sem chapas`).toBeGreaterThanOrEqual(1);
    }
  });

  it('alerta quando o tampo excede 1 folha de Compensado Naval ou tampo duplo exige 2 folhas', () => {
    const tooBig = computeWorkbenchModel({
      ...DEFAULT_WORKBENCH_CONFIG,
      tableLengthMm: 2600
    });
    expect(tooBig.hasErrors).toBe(true);
    expect(tooBig.validations.some((v) => v.code === 'TOP_EXCEEDS_SHEET')).toBe(true);

    const doubleTwoSheets = computeWorkbenchModel({
      ...DEFAULT_WORKBENCH_CONFIG,
      doubleTop: true,
      tableDepthMm: 850
    });
    expect(doubleTwoSheets.validations.some((v) => v.code === 'TOP_DOUBLE_EXCEEDS_ONE_SHEET')).toBe(true);
  });

  it('detecta colisão das pernas quando a bancada é curta demais para a altura', () => {
    const model = computeWorkbenchModel({
      ...DEFAULT_WORKBENCH_CONFIG,
      tableLengthMm: 1200,
      workingHeightMm: 950
    });

    expect(model.hasErrors).toBe(true);
    expect(model.validations.some((v) => v.code === 'LEG_FOLD_COLLISION')).toBe(true);
  });

  it('inclui prateleira inferior e tampo duplo corretamente na lista de peças', () => {
    const model = computeWorkbenchModel({
      ...DEFAULT_WORKBENCH_CONFIG,
      doubleTop: true,
      includeLowerShelf: true
    });

    const topPart = model.parts.find((p) => p.key === 'top_panel');
    const shelfPart = model.parts.find((p) => p.key === 'lower_shelf');
    expect(topPart?.qty).toBe(2);
    expect(model.dims.effectiveTopT).toBe(36);
    expect(shelfPart).toBeDefined();
    expect(shelfPart?.qty).toBe(1);
  });

  it('mantém o barrote de parede sempre alinhado à altura da bancada (base do tampo) e usa 1 travessa central', () => {
    const single = computeWorkbenchModel({ ...DEFAULT_WORKBENCH_CONFIG, workingHeightMm: 920 });
    expect(single.dims.wallLedgerHeightMm).toBe(920 - single.dims.effectiveTopT - 10);
    // Topo na parede acompanha o frameD + folga da barra central guardada
    expect(single.dims.wallTopHeightMm).toBeGreaterThanOrEqual(single.dims.wallLedgerHeightMm + single.config.tableDepthMm);

    const stretcher = single.parts.find((p) => p.key === 'stretcher_long');
    expect(stretcher?.qty).toBe(1);
    expect(single.parts.some((p) => p.key.includes('saddle'))).toBe(false);

    // Cada quadro de perna tem sarrafo inferior (entre pernas = legCrossRailLength) e superior
    const leftLower = single.parts.find((p) => p.key === 'leg_left_rail');
    const leftUpper = single.parts.find((p) => p.key === 'leg_left_top_rail');
    expect(leftLower?.lengthMm).toBe(Math.round(single.dims.legCrossRailLength));
    expect(leftUpper?.lengthMm).toBe(Math.round(single.dims.legCrossRailLength + 40));
    expect(leftUpper?.thicknessMm).toBe(single.dims.railT);
    expect(leftUpper?.widthMm).toBe(90);

    const dbl = computeWorkbenchModel({
      ...DEFAULT_WORKBENCH_CONFIG,
      workingHeightMm: 900,
      doubleTop: true,
      topThicknessMm: 18
    });
    expect(dbl.dims.wallLedgerHeightMm).toBe(900 - 36 - 10);
  });
});
