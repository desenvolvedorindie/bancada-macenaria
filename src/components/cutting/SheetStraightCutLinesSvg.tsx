import React from 'react';
import { SheetPlan2D } from '../../utils/cuttingOptimizer2D';

interface SheetStraightCutLinesSvgProps {
  sheet: SheetPlan2D;
}

export const SheetStraightCutLinesSvg: React.FC<SheetStraightCutLinesSvgProps> = ({ sheet }) => {
  const m = sheet.marginMm;
  const minX = m;
  const maxX = sheet.sheetWidthMm - m;
  const minY = m;
  const maxY = sheet.sheetHeightMm - m;
  const pieces = sheet.placedPieces;

  const subtractSegs = (
    list: Array<[number, number]>,
    oMin: number,
    oMax: number
  ): Array<[number, number]> => {
    const next: Array<[number, number]> = [];
    for (const [a, b] of list) {
      if (oMax <= a || oMin >= b) {
        next.push([a, b]);
      } else {
        if (oMin - a >= 1) next.push([a, oMin]);
        if (b - oMax >= 1) next.push([oMax, b]);
      }
    }
    return next;
  };

  const yCoords = Array.from(
    new Set(pieces.flatMap((p) => [Math.round(p.y * 10) / 10, Math.round((p.y + p.h) * 10) / 10]))
  );
  const xCoords = Array.from(
    new Set(pieces.flatMap((p) => [Math.round(p.x * 10) / 10, Math.round((p.x + p.w) * 10) / 10]))
  );

  const cutLines: Array<{ x1: number; y1: number; x2: number; y2: number; horiz: boolean; coord: number }> = [];

  for (const cy of yCoords) {
    if (cy <= minY + 0.5 || cy >= maxY - 0.5) continue;
    let segs: Array<[number, number]> = [[minX, maxX]];
    for (const p of pieces) {
      if (p.y + 0.5 < cy && cy < p.y + p.h - 0.5) {
        segs = subtractSegs(segs, p.x + 0.5, p.x + p.w - 0.5);
      }
    }
    for (const [a, b] of segs) {
      if (b - a < 10) continue;
      const touchesPiece = pieces.some(
        (p) =>
          (Math.abs(p.y - cy) < 1 || Math.abs(p.y + p.h - cy) < 1) &&
          p.x < b - 0.5 &&
          p.x + p.w > a + 0.5
      );
      if (touchesPiece) {
        cutLines.push({ x1: a, y1: cy, x2: b, y2: cy, horiz: true, coord: Math.round(cy) });
      }
    }
  }

  for (const cx of xCoords) {
    if (cx <= minX + 0.5 || cx >= maxX - 0.5) continue;
    let segs: Array<[number, number]> = [[minY, maxY]];
    for (const p of pieces) {
      if (p.x + 0.5 < cx && cx < p.x + p.w - 0.5) {
        segs = subtractSegs(segs, p.y + 0.5, p.y + p.h - 0.5);
      }
    }
    for (const [a, b] of segs) {
      if (b - a < 10) continue;
      const touchesPiece = pieces.some(
        (p) =>
          (Math.abs(p.x - cx) < 1 || Math.abs(p.x + p.w - cx) < 1) &&
          p.y < b - 0.5 &&
          p.y + p.h > a + 0.5
      );
      if (touchesPiece) {
        cutLines.push({ x1: cx, y1: a, x2: cx, y2: b, horiz: false, coord: Math.round(cx) });
      }
    }
  }

  return (
    <g>
      {cutLines.map((ln, li) => {
        const len = Math.round(ln.horiz ? ln.x2 - ln.x1 : ln.y2 - ln.y1);
        return (
          <line
            key={li}
            x1={ln.x1}
            y1={ln.y1}
            x2={ln.x2}
            y2={ln.y2}
            stroke="#fb7185"
            strokeWidth={3}
            strokeDasharray="18,10"
            strokeOpacity={0.82}
            style={{ cursor: 'help' }}
          >
            <title>
              {ln.horiz
                ? `Corte Reto Horizontal — Comp.: ${len} mm (Y=${ln.coord} mm)`
                : `Corte Reto Vertical — Comp.: ${len} mm (X=${ln.coord} mm)`}
            </title>
          </line>
        );
      })}
    </g>
  );
};
