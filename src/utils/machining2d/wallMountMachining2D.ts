import { DerivedDimensions } from '../../types/workbench';
import { MachiningShape2D } from './types';

export function appendWallMountMachining2D(
  shapes: MachiningShape2D[],
  pieceKey: string,
  instanceIndex: number,
  origL: number,
  origW: number,
  ov: number,
  dims: DerivedDimensions
): void {
  if (pieceKey === 'wall_ledger_lip') {
    const cornerR = Math.min(25, origL * 0.45, origW * 0.45);
    for (const corner of ['bl', 'br'] as const) {
      shapes.push({
        kind: 'cornerArc',
        category: 'rounding',
        corner,
        r: cornerR,
        origL,
        origW,
        color: '#f97316',
        label: 'Arredondamento Inferior (Parede)',
        sizeLabel: `Raio R ${Math.round(cornerR)} mm (2 cantos inferiores)`
      });
    }
    const backTMm = dims.backPanelThicknessMm;
    const isOuterLip = instanceIndex === 1;
    const rOuterMm = Math.round(Math.min(14, backTMm - 2, Math.max(4, ov * 0.65)));
    const rInnerMm = Math.round(Math.min(4, backTMm * 0.35, Math.max(2, ov * 0.25)));
    const topProfileR = isOuterLip ? rOuterMm : rInnerMm;
    shapes.push({
      kind: 'rect',
      category: 'rounding',
      x: 0,
      y: 0,
      w: origL,
      h: topProfileR,
      color: '#f97316',
      fill: 'rgba(249, 115, 22, 0.22)',
      dashed: true,
      label: isOuterLip
        ? 'Arredondamento Superior Externo (Basculamento)'
        : 'Quebra-Quina Superior Interno (Trava do Canal)',
      sizeLabel: isOuterLip
        ? `Chapa Externa: Raio R ${rOuterMm} mm na aresta frontal superior (rampa p/ giro do tampo)`
        : `Chapa Interna: Raio R ${rInnerMm} mm na aresta interna superior (preserva retenção)`
    });
    const boltY = ov + dims.wallLedgerH / 2;
    for (const frac of [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42]) {
      shapes.push({
        kind: 'circle',
        category: 'wallHoles',
        cx: origL / 2 + frac * origL,
        cy: boltY,
        r: 6,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.45)',
        label: 'Furo Chumbador Parede (Barrote)',
        sizeLabel: 'Ø 12 mm (passante)'
      });
    }
  }

  if (pieceKey === 'wall_ledger_back') {
    const cornerR = Math.min(25, origL * 0.45, origW * 0.45);
    for (const corner of ['bl', 'br'] as const) {
      shapes.push({
        kind: 'cornerArc',
        category: 'rounding',
        corner,
        r: cornerR,
        origL,
        origW,
        color: '#f97316',
        label: 'Arredondamento Inferior (Parede)',
        sizeLabel: `Raio R ${Math.round(cornerR)} mm (2 cantos inferiores)`
      });
    }
    for (const frac of [-0.44, -0.15, 0.15, 0.44]) {
      shapes.push({
        kind: 'circle',
        category: 'wallHoles',
        cx: origL / 2 + frac * origL,
        cy: 45,
        r: 6,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.45)',
        label: 'Furo Chumbador Parede (Superior)',
        sizeLabel: 'Ø 12 mm (passante)'
      });
    }
    for (const frac of [-0.44, 0, 0.44]) {
      shapes.push({
        kind: 'circle',
        category: 'wallHoles',
        cx: origL / 2 + frac * origL,
        cy: origW * 0.52,
        r: 6,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.45)',
        label: 'Furo Chumbador Parede (Meio)',
        sizeLabel: 'Ø 12 mm (passante)'
      });
    }
    const bottomBoltY = origW - dims.wallLedgerH / 2;
    for (const frac of [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42]) {
      shapes.push({
        kind: 'circle',
        category: 'wallHoles',
        cx: origL / 2 + frac * dims.wallLedgerLength,
        cy: bottomBoltY,
        r: 6,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.45)',
        label: 'Furo Chumbador Parede (Barrote)',
        sizeLabel: 'Ø 12 mm (passante)'
      });
    }
  }

  if (pieceKey === 'wall_ledger_back_top') {
    for (const frac of [-0.44, -0.15, 0.15, 0.44]) {
      shapes.push({
        kind: 'circle',
        category: 'wallHoles',
        cx: origL / 2 + frac * origL,
        cy: 45,
        r: 6,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.45)',
        label: 'Furo Chumbador Parede (Superior)',
        sizeLabel: 'Ø 12 mm (passante)'
      });
    }
    const minWallLatchMm = Math.ceil((dims.railH / 2 + 25) / 5) * 5;
    const maxWallLatchSpanMm = Math.min(dims.backPanelLengthMm, origL);
    const maxWallLatchMm = Math.max(minWallLatchMm, Math.floor((maxWallLatchSpanMm / 2 - dims.railH / 2 - 15) / 5) * 5);
    const rawWallLatchMm = Math.round(origL * 0.36);
    const wallLatchOff = Math.max(minWallLatchMm, Math.min(maxWallLatchMm, rawWallLatchMm));
    const topExtraAboveMm = Math.max(0, Math.round((origW - 200) / 2));
    for (const lx of [-wallLatchOff, wallLatchOff]) {
      shapes.push({
        kind: 'circle',
        category: 'wallHoles',
        cx: origL / 2 + lx,
        cy: 26 + topExtraAboveMm,
        r: 6,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.45)',
        label: 'Furo Parafuso Escareado (Calço do Trinco)',
        sizeLabel: 'Ø 12 mm (passante c/ calço)'
      });
    }
  }

  if (pieceKey === 'wall_ledger_back_bottom') {
    const cornerR = Math.min(25, origL * 0.45, origW * 0.45);
    for (const corner of ['bl', 'br'] as const) {
      shapes.push({
        kind: 'cornerArc',
        category: 'rounding',
        corner,
        r: cornerR,
        origL,
        origW,
        color: '#f97316',
        label: 'Arredondamento Inferior (Parede)',
        sizeLabel: `Raio R ${Math.round(cornerR)} mm (2 cantos inferiores)`
      });
    }
    const bottomBoltY = origW - dims.wallLedgerH / 2;
    for (const frac of [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42]) {
      shapes.push({
        kind: 'circle',
        category: 'wallHoles',
        cx: origL / 2 + frac * dims.wallLedgerLength,
        cy: bottomBoltY,
        r: 6,
        color: '#f43f5e',
        fill: 'rgba(244, 63, 94, 0.45)',
        label: 'Furo Chumbador Parede (Barrote)',
        sizeLabel: 'Ø 12 mm (passante)'
      });
    }
  }

  if (pieceKey === 'wall_pegboard') {
    const holeStep = 32;
    const cols = Math.max(1, Math.floor((origL - 60) / holeStep) + 1);
    const rows = Math.max(1, Math.floor((origW - 60) / holeStep) + 1);
    const startHX = origL / 2 - ((cols - 1) * holeStep) / 2;
    const startHY = origW / 2 - ((rows - 1) * holeStep) / 2;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        shapes.push({
          kind: 'circle',
          category: 'wallHoles',
          cx: startHX + c * holeStep,
          cy: startHY + r * holeStep,
          r: 3,
          color: '#d97706',
          fill: 'rgba(217, 119, 6, 0.35)',
          label: 'Furo Pegboard',
          sizeLabel: 'Ø 6 mm (passo 32 mm)'
        });
      }
    }
  }
}
