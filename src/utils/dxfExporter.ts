import { BenchGeometryModel } from '../types/workbench';
import { PlacedPiece2D, SheetPlan2D } from './cuttingOptimizer2D';
import { getPieceMachining2D, MachiningShape2D } from './pieceMachining2D';

const DXF_LAYERS: Array<{ name: string; color: number }> = [
  { name: 'SHEET_BORDER', color: 8 },
  { name: 'OUTLINE', color: 7 },
  { name: 'CUTOUTS', color: 1 },
  { name: 'POCKETS', color: 5 },
  { name: 'DRILLING', color: 3 },
  { name: 'LABELS', color: 2 }
];

function sanitizeDxfText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .trim();
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(3) : '0.000';
}

function dxfRectPolyline(layer: string, x: number, y: number, w: number, h: number): string[] {
  const x2 = x + w;
  const y2 = y + h;
  return [
    '0', 'POLYLINE',
    '8', layer,
    '66', '1',
    '70', '1',
    '0', 'VERTEX', '8', layer, '10', fmt(x), '20', fmt(y), '30', '0.000',
    '0', 'VERTEX', '8', layer, '10', fmt(x2), '20', fmt(y), '30', '0.000',
    '0', 'VERTEX', '8', layer, '10', fmt(x2), '20', fmt(y2), '30', '0.000',
    '0', 'VERTEX', '8', layer, '10', fmt(x), '20', fmt(y2), '30', '0.000',
    '0', 'SEQEND'
  ];
}

function dxfCircle(layer: string, cx: number, cy: number, r: number): string[] {
  return [
    '0', 'CIRCLE',
    '8', layer,
    '10', fmt(cx),
    '20', fmt(cy),
    '30', '0.000',
    '40', fmt(r)
  ];
}

function dxfText(layer: string, x: number, y: number, height: number, text: string): string[] {
  return [
    '0', 'TEXT',
    '8', layer,
    '10', fmt(x),
    '20', fmt(y),
    '30', '0.000',
    '40', fmt(height),
    '1', sanitizeDxfText(text)
  ];
}

function resolveRectLayer(shape: Extract<MachiningShape2D, { kind: 'rect' }>): string {
  if (shape.category === 'tTrack') return 'POCKETS';
  if (shape.category === 'router' && shape.dashed) return 'POCKETS';
  if (shape.category === 'tableSaw' || shape.category === 'miterSaw' || shape.category === 'shelfCuts' || shape.category === 'router') {
    return 'CUTOUTS';
  }
  return 'POCKETS';
}

function emitPieceMachiningEntities(
  piece: PlacedPiece2D,
  sheetH: number,
  shapes: MachiningShape2D[],
  out: string[]
): void {
  for (const m of shapes) {
    if (m.kind === 'circle') {
      const lx = piece.rotated ? piece.origWidthMm - m.cy : m.cx;
      const ly = piece.rotated ? m.cx : m.cy;
      const sx = piece.x + lx;
      const sy = sheetH - (piece.y + ly);
      out.push(...dxfCircle('DRILLING', sx, sy, m.r));
    } else if (m.kind === 'rect') {
      const rx = piece.rotated ? piece.origWidthMm - m.y - m.h : m.x;
      const ry = piece.rotated ? m.x : m.y;
      const rw = piece.rotated ? m.h : m.w;
      const rh = piece.rotated ? m.w : m.h;
      const sx = piece.x + rx;
      const sy = sheetH - (piece.y + ry + rh);
      out.push(...dxfRectPolyline(resolveRectLayer(m), sx, sy, rw, rh));
    }
  }
}

/** Gera arquivo DXF R12 (mm) com layers CNC para uma chapa do plano de corte. */
export function buildSheetDxf(sheet: SheetPlan2D, model: BenchGeometryModel): string {
  const sheetW = sheet.sheetWidthMm;
  const sheetH = sheet.sheetHeightMm;
  const lines: string[] = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$ACADVER', '1', 'AC1009',
    '9', '$INSUNITS', '70', '4',
    '9', '$MEASUREMENT', '70', '1',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'TABLES',
    '0', 'TABLE',
    '2', 'LAYER',
    '70', String(DXF_LAYERS.length)
  ];

  for (const layer of DXF_LAYERS) {
    lines.push('0', 'LAYER', '2', layer.name, '70', '0', '62', String(layer.color), '6', 'CONTINUOUS');
  }

  lines.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');

  // Borda da chapa inteira
  lines.push(...dxfRectPolyline('SHEET_BORDER', 0, 0, sheetW, sheetH));

  const instCountByKey: Record<string, number> = {};
  for (const piece of sheet.placedPieces) {
    const instIdx = (instCountByKey[piece.pieceKey] = (instCountByKey[piece.pieceKey] ?? 0) + 1);
    const x = piece.x;
    const y = sheetH - (piece.y + piece.h);
    lines.push(...dxfRectPolyline('OUTLINE', x, y, piece.w, piece.h));

    const labelH = Math.max(8, Math.min(18, Math.min(piece.w, piece.h) * 0.14));
    lines.push(
      ...dxfText(
        'LABELS',
        x + 12,
        y + piece.h * 0.5,
        labelH,
        `${piece.label} (${Math.round(piece.w)}x${Math.round(piece.h)}mm)`
      )
    );

    const shapes = getPieceMachining2D(
      piece.pieceKey,
      instIdx,
      piece.origLengthMm,
      piece.origWidthMm,
      model.config,
      model.dims
    );
    emitPieceMachiningEntities(piece, sheetH, shapes, lines);
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\r\n');
}

export function downloadSheetDxf(
  projectName: string,
  material: string,
  thicknessMm: number,
  sheet: SheetPlan2D,
  model: BenchGeometryModel
): void {
  const dxfContent = buildSheetDxf(sheet, model);
  const blob = new Blob([dxfContent], { type: 'application/dxf' });
  const url = URL.createObjectURL(blob);
  const safeProj = sanitizeDxfText(projectName).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const safeMat = sanitizeDxfText(material).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const filename = `${safeProj || 'bancada'}-chapa-${sheet.sheetIndex}-${safeMat}-${thicknessMm}mm.dxf`;
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
