import { BenchGeometryModel, DerivedDimensions, WorkbenchConfig } from '../types/workbench';
import { appendApronMachining2D } from './machining2d/apronMachining2D';
import { appendShelfAndStandMachining2D } from './machining2d/shelfAndStandMachining2D';
import { appendTopPanelMachining2D } from './machining2d/topPanelMachining2D';
import { computeApronDogHoleYFromTopMm, computeFrontApronDogHoleXsMm, MachiningCategory, MachiningShape2D } from './machining2d/types';
import { appendWallMountMachining2D } from './machining2d/wallMountMachining2D';

export type { MachiningCategory, MachiningShape2D };
export { computeApronDogHoleYFromTopMm, computeFrontApronDogHoleXsMm };

export function getPieceMachining2D(
  pieceKey: string,
  instanceIndex: number,
  origL: number,
  origW: number,
  config: WorkbenchConfig,
  dims: DerivedDimensions
): MachiningShape2D[] {
  const shapes: MachiningShape2D[] = [];
  const ov = config.overhangMm;

  if (
    pieceKey === 'top_panel' ||
    pieceKey === 'top_panel_2' ||
    pieceKey === 'top_main' ||
    pieceKey === 'top_second'
  ) {
    appendTopPanelMachining2D(shapes, origL, origW, config, dims);
  } else if (pieceKey === 'apron_long' || pieceKey === 'apron_side') {
    appendApronMachining2D(shapes, pieceKey, instanceIndex, origL, origW, config, dims);
  } else if (
    pieceKey === 'lower_shelf' ||
    pieceKey === 'bottom_shelf' ||
    pieceKey === 'miter_stand_top' ||
    pieceKey === 'miter_stand_side' ||
    pieceKey === 'miter_stand_back' ||
    pieceKey === 'miter_stand_front' ||
    pieceKey === 'miter_stand_bottom_front'
  ) {
    appendShelfAndStandMachining2D(shapes, pieceKey, origL, origW, config, dims);
  } else {
    appendWallMountMachining2D(shapes, pieceKey, instanceIndex, origL, origW, ov, dims);
  }

  return shapes;
}

export interface BenchMachiningSummary {
  totalCircularHoles: number;
  dogHoles: number;
  wallAnchorHoles: number;
  latchBoltHoles: number;
  pocketHoles: number;
  cutoutsAndTracks: number;
  totalOperations: number;
}

export function computeBenchMachiningSummary(model: BenchGeometryModel): BenchMachiningSummary {
  let dogHoles = 0;
  let wallAnchorHoles = 0;
  let latchBoltHoles = 0;
  let pocketHoles = 0;
  let cutoutsAndTracks = 0;

  for (const part of model.parts) {
    if (part.kind !== 'sheet') continue;
    const effectiveQty =
      part.key === 'top_panel_2' ? 0 : part.key === 'wall_ledger_lip' ? 1 : part.qty;

    for (let idx = 0; idx < effectiveQty; idx++) {
      const shapes = getPieceMachining2D(
        part.key,
        idx,
        part.lengthMm,
        part.widthMm,
        model.config,
        model.dims
      );
      for (const s of shapes) {
        if (s.label?.startsWith('Caixa Estrutural') || s.label?.startsWith('Travessa Divisória')) {
          continue;
        }
        if (s.kind === 'circle') {
          if (s.label === 'Dog Hole') dogHoles += 1;
          else if (s.label?.startsWith('Furo Chumbador')) wallAnchorHoles += 1;
          else if (s.label?.startsWith('Furo Ferrolho')) latchBoltHoles += 1;
        } else {
          if (s.label?.startsWith('Pocket Hole')) pocketHoles += 1;
          else cutoutsAndTracks += 1;
        }
      }
    }
  }

  const totalCircularHoles = dogHoles + wallAnchorHoles + latchBoltHoles;
  const totalOperations = totalCircularHoles + pocketHoles + cutoutsAndTracks;

  return {
    totalCircularHoles,
    dogHoles,
    wallAnchorHoles,
    latchBoltHoles,
    pocketHoles,
    cutoutsAndTracks,
    totalOperations
  };
}
