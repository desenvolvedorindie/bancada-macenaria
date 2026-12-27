import { describe, expect, it } from 'vitest';
import { DEFAULT_WORKBENCH_CONFIG } from '../src/data/catalogs';
import { computeWeightAnalysis } from '../src/utils/weightAnalysis';
import { computeWorkbenchModel } from '../src/utils/workbenchEngine';

describe('weightAnalysis — Pesos, Esforço e Segurança dos Rodízios', () => {
  it('calcula somas coerentes com o modelo e esforço de basculamento', () => {
    const model = computeWorkbenchModel({
      ...DEFAULT_WORKBENCH_CONFIG,
      includeLowerShelf: true
    });
    const report = computeWeightAnalysis(model, 0);

    expect(report.totalBenchKg).toBeGreaterThan(20);
    expect(report.wallMountedKg).toBeLessThan(report.totalBenchKg); // prateleira solta não vai na parede
    expect(report.removableKg).toBeGreaterThan(0);
    expect(report.wallFixedKg).toBeGreaterThan(0);
    expect(report.liftEffortWithStretchersKgf).toBe(
      Math.round(report.wallMountedKg * 0.5 * 10) / 10
    );
    expect(report.liftEffortWithoutStretchersKgf).toBeLessThan(report.liftEffortWithStretchersKgf);
    expect(report.shearPerBoltKg).toBe(
      Math.round((report.wallMountedKg / report.wallLedgerBolts) * 10) / 10
    );

    const modSum = report.byModule.reduce((a, m) => a + m.weightKg, 0);
    expect(Math.abs(modSum - report.totalBenchKg)).toBeLessThan(1.0);
  });

  it('detecta alerta e sobrecarga nos rodízios conforme carga útil simulada', () => {
    const model = computeWorkbenchModel(DEFAULT_WORKBENCH_CONFIG);
    const base = computeWeightAnalysis(model, 0);
    const warnPayload = Math.round(base.castersTotalCapacityKg * 0.88 - base.totalBenchKg);
    const overPayload = Math.round(base.castersTotalCapacityKg * 1.15 - base.totalBenchKg);

    const ok = computeWeightAnalysis(model, 50);
    expect(ok.casterStatus).toBe('ok');

    const warn = computeWeightAnalysis(model, warnPayload);
    expect(warn.casterStatus).toBe('warning');

    const over = computeWeightAnalysis(model, overPayload);
    expect(over.casterStatus).toBe('overload');
    expect(over.remainingPayloadKg).toBeLessThan(0);
  });
});
