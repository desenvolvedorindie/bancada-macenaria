import { BenchGeometryModel, BenchPart, WorkbenchConfig } from '../types/workbench';
import {
  computeDerivedEngineContext,
  createPartHelpers,
  SheetLimitOptions
} from './engine/dimensions';
import { appendTopAndApronParts } from './engine/topAndApronParts';
import { appendLegsWallAndShelfParts } from './engine/legsWallShelfParts';
import { computeExposedPaintAreaM2 } from './cuttingGroups';
import {
  buildHardwareList,
  computeWeightAndValidations
} from './engine/hardwareAndValidations';

export type { SheetLimitOptions };

export function computeWorkbenchModel(
  config: WorkbenchConfig,
  sheetLimit: SheetLimitOptions = {
    sheetWidthMm: 2440,
    sheetHeightMm: 1220,
    marginMm: 10,
    kerfMm: 3
  }
): BenchGeometryModel {
  const ctx = computeDerivedEngineContext(config, sheetLimit);
  const parts: BenchPart[] = [];
  const helpers = createPartHelpers(config, ctx, parts);

  appendTopAndApronParts(config, ctx, helpers);
  appendLegsWallAndShelfParts(config, ctx, helpers);

  const paintArea = computeExposedPaintAreaM2(parts, Boolean(config.doubleTop));
  const hardware = buildHardwareList(config, ctx, paintArea.totalM2);
  const summary = computeWeightAndValidations(config, ctx, parts, hardware, sheetLimit);

  return {
    config,
    dims: ctx.dims,
    parts,
    hardware,
    ...summary
  };
}
