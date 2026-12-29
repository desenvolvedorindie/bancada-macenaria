import { BenchGeometryModel } from '../types/workbench';
import { PlacedPiece2D, SheetPlan2D } from './cuttingOptimizer2D';
import { getPieceMachining2D, MachiningCategory, MachiningShape2D } from './pieceMachining2D';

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

function dxfRoundedRectPolyline(
  layer: string,
  x0: number,
  y0: number,
  w: number,
  h: number,
  radii: { tl: number; tr: number; br: number; bl: number }
): string[] {
  const { tl, tr, br, bl } = radii;
  if (tl <= 0 && tr <= 0 && br <= 0 && bl <= 0) {
    return dxfRectPolyline(layer, x0, y0, w, h);
  }
  const x1 = x0 + w;
  const y1 = y0 + h;
  const pts: Array<[number, number]> = [];
  const pushArc = (cx: number, cy: number, r: number, a0Deg: number, a1Deg: number) => {
    const steps = 12;
    for (let s = 0; s <= steps; s++) {
      const ang = ((a0Deg + ((a1Deg - a0Deg) * s) / steps) * Math.PI) / 180;
      pts.push([cx + r * Math.cos(ang), cy + r * Math.sin(ang)]);
    }
  };

  if (br > 0) pushArc(x1 - br, y0 + br, br, 270, 360);
  else pts.push([x1, y0]);
  if (tr > 0) pushArc(x1 - tr, y1 - tr, tr, 0, 90);
  else pts.push([x1, y1]);
  if (tl > 0) pushArc(x0 + tl, y1 - tl, tl, 90, 180);
  else pts.push([x0, y1]);
  if (bl > 0) pushArc(x0 + bl, y0 + bl, bl, 180, 270);
  else pts.push([x0, y0]);

  const out = ['0', 'POLYLINE', '8', layer, '66', '1', '70', '1'];
  for (const [px, py] of pts) {
    out.push('0', 'VERTEX', '8', layer, '10', fmt(px), '20', fmt(py), '30', '0.000');
  }
  out.push('0', 'SEQEND');
  return out;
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

interface SheetRect {
  layer: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

function mergeCollinearTTrackRects(rects: SheetRect[]): SheetRect[] {
  const horiz = new Map<string, Array<{ x0: number; x1: number; y: number; h: number }>>();
  const vert = new Map<string, Array<{ y0: number; y1: number; x: number; w: number }>>();

  for (const r of rects) {
    if (r.w >= r.h) {
      const key = `${Math.round(r.y * 10)}_${Math.round(r.h * 10)}`;
      const list = horiz.get(key) ?? [];
      list.push({ x0: r.x, x1: r.x + r.w, y: r.y, h: r.h });
      horiz.set(key, list);
    } else {
      const key = `${Math.round(r.x * 10)}_${Math.round(r.w * 10)}`;
      const list = vert.get(key) ?? [];
      list.push({ y0: r.y, y1: r.y + r.h, x: r.x, w: r.w });
      vert.set(key, list);
    }
  }

  const merged: SheetRect[] = [];
  for (const list of horiz.values()) {
    list.sort((a, b) => a.x0 - b.x0);
    let cur = { ...list[0] };
    for (let i = 1; i < list.length; i++) {
      const nxt = list[i];
      if (nxt.x0 <= cur.x1 + 2) {
        cur.x1 = Math.max(cur.x1, nxt.x1);
      } else {
        merged.push({ layer: 'POCKETS', x: cur.x0, y: cur.y, w: cur.x1 - cur.x0, h: cur.h });
        cur = { ...nxt };
      }
    }
    merged.push({ layer: 'POCKETS', x: cur.x0, y: cur.y, w: cur.x1 - cur.x0, h: cur.h });
  }

  for (const list of vert.values()) {
    list.sort((a, b) => a.y0 - b.y0);
    let cur = { ...list[0] };
    for (let i = 1; i < list.length; i++) {
      const nxt = list[i];
      if (nxt.y0 <= cur.y1 + 2) {
        cur.y1 = Math.max(cur.y1, nxt.y1);
      } else {
        merged.push({ layer: 'POCKETS', x: cur.x, y: cur.y0, w: cur.w, h: cur.y1 - cur.y0 });
        cur = { ...nxt };
      }
    }
    merged.push({ layer: 'POCKETS', x: cur.x, y: cur.y0, w: cur.w, h: cur.y1 - cur.y0 });
  }

  return merged;
}

function emitPieceMachiningEntities(
  piece: PlacedPiece2D,
  sheetH: number,
  shapes: MachiningShape2D[],
  out: string[],
  visibleCategories?: Record<MachiningCategory, boolean>
): void {
  const tTrackRects: SheetRect[] = [];

  for (const m of shapes) {
    if (m.category === 'pocketHoles' || m.category === 'box') continue;
    if (visibleCategories && !visibleCategories[m.category]) continue;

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
      if (m.category === 'tTrack') {
        tTrackRects.push({ layer: 'POCKETS', x: sx, y: sy, w: rw, h: rh });
      } else {
        out.push(...dxfRectPolyline(resolveRectLayer(m), sx, sy, rw, rh));
      }
    }
  }

  for (const r of mergeCollinearTTrackRects(tTrackRects)) {
    out.push(...dxfRectPolyline(r.layer, r.x, r.y, r.w, r.h));
  }
}

/** Gera arquivo DXF R12 (mm) com layers CNC para uma chapa do plano de corte. */
export function buildSheetDxf(
  sheet: SheetPlan2D,
  model: BenchGeometryModel,
  visibleCategories?: Record<MachiningCategory, boolean>
): string {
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
  const rotMap: Record<'tl' | 'tr' | 'bl' | 'br', 'tl' | 'tr' | 'bl' | 'br'> = {
    tl: 'tr',
    tr: 'br',
    br: 'bl',
    bl: 'tl'
  };
  for (const piece of sheet.placedPieces) {
    const instIdx = instCountByKey[piece.pieceKey] ?? 0;
    instCountByKey[piece.pieceKey] = instIdx + 1;
    const x = piece.x;
    const y = sheetH - (piece.y + piece.h);
    const shapes = getPieceMachining2D(
      piece.pieceKey,
      instIdx,
      piece.origLengthMm,
      piece.origWidthMm,
      model.config,
      model.dims
    );

    const radii = { tl: 0, tr: 0, br: 0, bl: 0 };
    if (!visibleCategories || visibleCategories.rounding) {
      for (const m of shapes) {
        if (m.kind === 'cornerArc' && m.r > 0) {
          const eff = piece.rotated ? rotMap[m.corner] : m.corner;
          radii[eff] = Math.min(m.r, piece.w * 0.45, piece.h * 0.45);
        }
      }
    }
    lines.push(...dxfRoundedRectPolyline('OUTLINE', x, y, piece.w, piece.h, radii));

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

    emitPieceMachiningEntities(piece, sheetH, shapes, lines, visibleCategories);
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\r\n');
}

export function downloadSheetDxf(
  projectName: string,
  material: string,
  thicknessMm: number,
  sheet: SheetPlan2D,
  model: BenchGeometryModel,
  visibleCategories?: Record<MachiningCategory, boolean>
): void {
  const dxfContent = buildSheetDxf(sheet, model, visibleCategories);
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
