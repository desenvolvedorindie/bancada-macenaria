import React from 'react';
import { PlacedPiece2D } from '../../utils/cuttingOptimizer2D';
import { MachiningShape2D } from '../../utils/pieceMachining2D';

export interface HoveredMachiningInfo {
  label: string;
  sizeLabel: string;
  posLabel: string;
  pieceLabel: string;
  color: string;
  screenX: number;
  screenY: number;
  guide?: {
    pieceX: number;
    pieceY: number;
    pieceW: number;
    pieceH: number;
    x1: number;
    x2: number;
    y1: number;
    y2: number;
    dL: number;
    dR: number;
    dT: number;
    dB: number;
  };
}

interface SheetPieceMachiningSvgProps {
  piece: PlacedPiece2D;
  px: number;
  py: number;
  shapes: MachiningShape2D[];
  onHoverMachining: (info: HoveredMachiningInfo | null) => void;
}

export const SheetPieceMachiningSvg: React.FC<SheetPieceMachiningSvgProps> = ({
  piece,
  px,
  py,
  shapes,
  onHoverMachining
}) => {
  return (
    <>
      {shapes.map((m, mi) => {
        if (m.kind === 'cornerArc') {
          const rotMap: Record<'tl' | 'tr' | 'bl' | 'br', 'tl' | 'tr' | 'bl' | 'br'> = {
            tl: 'tr',
            tr: 'br',
            br: 'bl',
            bl: 'tl'
          };
          const effCorner = piece.rotated ? rotMap[m.corner] : m.corner;
          const w = piece.w;
          const h = piece.h;
          const r = m.r;
          let d = '';
          let posLabel = '';
          let cornerX1 = 0;
          let cornerY1 = 0;
          if (effCorner === 'tl') {
            d = `M 0,0 L ${r},0 A ${r},${r} 0 0,0 0,${r} Z`;
            posLabel = 'Canto Superior Esquerdo';
            cornerX1 = 0;
            cornerY1 = 0;
          } else if (effCorner === 'tr') {
            d = `M ${w},0 L ${w},${r} A ${r},${r} 0 0,0 ${w - r},0 Z`;
            posLabel = 'Canto Superior Direito';
            cornerX1 = w - r;
            cornerY1 = 0;
          } else if (effCorner === 'br') {
            d = `M ${w},${h} L ${w - r},${h} A ${r},${r} 0 0,0 ${w},${h - r} Z`;
            posLabel = 'Canto Inferior Direito';
            cornerX1 = w - r;
            cornerY1 = h - r;
          } else {
            d = `M 0,${h} L 0,${h - r} A ${r},${r} 0 0,0 ${r},${h} Z`;
            posLabel = 'Canto Inferior Esquerdo';
            cornerX1 = 0;
            cornerY1 = h - r;
          }
          return (
            <path
              key={mi}
              d={d}
              fill="rgba(249, 115, 22, 0.35)"
              stroke={m.color}
              strokeWidth={2.5}
              style={{ cursor: 'help' }}
              onPointerMove={(e) => {
                e.stopPropagation();
                onHoverMachining({
                  label: m.label ?? 'Arredondamento',
                  sizeLabel: m.sizeLabel ?? `Raio R ${r} mm`,
                  posLabel,
                  pieceLabel: piece.label,
                  color: m.color,
                  screenX: e.clientX,
                  screenY: e.clientY,
                  guide: {
                    pieceX: px,
                    pieceY: py,
                    pieceW: piece.w,
                    pieceH: piece.h,
                    x1: cornerX1,
                    x2: cornerX1 + r,
                    y1: cornerY1,
                    y2: cornerY1 + r,
                    dL: Math.round(cornerX1),
                    dR: Math.round(piece.w - (cornerX1 + r)),
                    dT: Math.round(cornerY1),
                    dB: Math.round(piece.h - (cornerY1 + r))
                  }
                });
              }}
              onPointerLeave={() => onHoverMachining(null)}
            >
              <title>{`${m.label ?? 'Arredondamento'} — ${m.sizeLabel ?? `Raio R ${r} mm`} (${posLabel})`}</title>
            </path>
          );
        }

        if (m.kind === 'circle') {
          const cx = piece.rotated ? piece.origWidthMm - m.cy : m.cx;
          const cy = piece.rotated ? m.cx : m.cy;
          const sizeLabel = m.sizeLabel ?? `Ø ${Math.round(m.r * 2)} mm`;
          const dL = Math.round(cx);
          const dR = Math.round(piece.w - cx);
          const dT = Math.round(cy);
          const dB = Math.round(piece.h - cy);
          const posLabel = `Bordas (centro) — Esq: ${dL} mm • Dir: ${dR} mm | Sup: ${dT} mm • Inf: ${dB} mm`;
          return (
            <circle
              key={mi}
              cx={cx}
              cy={cy}
              r={m.r}
              fill={m.fill ?? 'rgba(251, 191, 36, 0.3)'}
              stroke={m.color}
              strokeWidth={2}
              style={{ cursor: 'help' }}
              onPointerMove={(e) => {
                e.stopPropagation();
                onHoverMachining({
                  label: m.label ?? 'Furo',
                  sizeLabel,
                  posLabel,
                  pieceLabel: piece.label,
                  color: m.color,
                  screenX: e.clientX,
                  screenY: e.clientY,
                  guide: {
                    pieceX: px,
                    pieceY: py,
                    pieceW: piece.w,
                    pieceH: piece.h,
                    x1: cx,
                    x2: cx,
                    y1: cy,
                    y2: cy,
                    dL,
                    dR,
                    dT,
                    dB
                  }
                });
              }}
              onPointerLeave={() => onHoverMachining(null)}
            >
              <title>{`${m.label ?? 'Furo'} — ${sizeLabel} (${posLabel})`}</title>
            </circle>
          );
        }

        const rx = piece.rotated ? piece.origWidthMm - m.y - m.h : m.x;
        const ry = piece.rotated ? m.x : m.y;
        const rw = piece.rotated ? m.h : m.w;
        const rh = piece.rotated ? m.w : m.h;
        const sizeLabel = m.sizeLabel ?? `${Math.round(rw)} × ${Math.round(rh)} mm`;
        const dL = Math.round(rx);
        const dR = Math.round(piece.w - (rx + rw));
        const dT = Math.round(ry);
        const dB = Math.round(piece.h - (ry + rh));
        const posLabel = `Bordas — Esq: ${dL} mm • Dir: ${dR} mm | Sup: ${dT} mm • Inf: ${dB} mm`;
        return (
          <rect
            key={mi}
            x={rx}
            y={ry}
            width={rw}
            height={rh}
            fill={m.fill ?? 'rgba(56, 189, 248, 0.25)'}
            stroke={m.color}
            strokeWidth={2}
            strokeDasharray={m.dashed ? '10,6' : undefined}
            style={{ cursor: 'help' }}
            onPointerMove={(e) => {
              e.stopPropagation();
              onHoverMachining({
                label: m.label ?? 'Usinagem',
                sizeLabel,
                posLabel,
                pieceLabel: piece.label,
                color: m.color,
                screenX: e.clientX,
                screenY: e.clientY,
                guide: {
                  pieceX: px,
                  pieceY: py,
                  pieceW: piece.w,
                  pieceH: piece.h,
                  x1: rx,
                  x2: rx + rw,
                  y1: ry,
                  y2: ry + rh,
                  dL,
                  dR,
                  dT,
                  dB
                }
              });
            }}
            onPointerLeave={() => onHoverMachining(null)}
          />
        );
      })}
    </>
  );
};

export const SheetHoverGuidesSvg: React.FC<{ guide: NonNullable<HoveredMachiningInfo['guide']> }> = ({
  guide: g
}) => {
  const midX = (g.x1 + g.x2) / 2;
  const midY = (g.y1 + g.y2) / 2;
  const lineColor = '#facc15';
  const renderTag = (tx: number, ty: number, txt: string) => {
    const w = Math.max(54, txt.length * 14 + 14);
    const h = 28;
    return (
      <g transform={`translate(${tx}, ${ty})`}>
        <rect
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          rx={5}
          fill="rgba(15, 23, 42, 0.92)"
          stroke={lineColor}
          strokeWidth={1.8}
        />
        <text
          x={0}
          y={1}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#fef08a"
          fontSize={20}
          fontWeight={800}
          fontFamily="JetBrains Mono, monospace"
        >
          {txt}
        </text>
      </g>
    );
  };
  return (
    <g transform={`translate(${g.pieceX}, ${g.pieceY})`} style={{ pointerEvents: 'none' }}>
      {g.x1 > 0 && (
        <>
          <line x1={0} y1={midY} x2={g.x1} y2={midY} stroke={lineColor} strokeWidth={2.5} strokeDasharray="8,5" />
          <line x1={0} y1={midY - 12} x2={0} y2={midY + 12} stroke={lineColor} strokeWidth={2.5} />
          <line x1={g.x1} y1={midY - 10} x2={g.x1} y2={midY + 10} stroke={lineColor} strokeWidth={2.5} />
          {renderTag(g.x1 / 2, midY + 22, `${g.dL} mm`)}
        </>
      )}
      {g.x2 < g.pieceW && (
        <>
          <line x1={g.x2} y1={midY} x2={g.pieceW} y2={midY} stroke={lineColor} strokeWidth={2.5} strokeDasharray="8,5" />
          <line x1={g.x2} y1={midY - 10} x2={g.x2} y2={midY + 10} stroke={lineColor} strokeWidth={2.5} />
          <line x1={g.pieceW} y1={midY - 12} x2={g.pieceW} y2={midY + 12} stroke={lineColor} strokeWidth={2.5} />
          {renderTag((g.x2 + g.pieceW) / 2, midY - 22, `${g.dR} mm`)}
        </>
      )}
      {g.y1 > 0 && (
        <>
          <line x1={midX} y1={0} x2={midX} y2={g.y1} stroke={lineColor} strokeWidth={2.5} strokeDasharray="8,5" />
          <line x1={midX - 12} y1={0} x2={midX + 12} y2={0} stroke={lineColor} strokeWidth={2.5} />
          <line x1={midX - 10} y1={g.y1} x2={midX + 10} y2={g.y1} stroke={lineColor} strokeWidth={2.5} />
          {renderTag(midX - 48, g.y1 / 2, `${g.dT} mm`)}
        </>
      )}
      {g.y2 < g.pieceH && (
        <>
          <line x1={midX} y1={g.y2} x2={midX} y2={g.pieceH} stroke={lineColor} strokeWidth={2.5} strokeDasharray="8,5" />
          <line x1={midX - 10} y1={g.y2} x2={midX + 10} y2={g.y2} stroke={lineColor} strokeWidth={2.5} />
          <line x1={midX - 12} y1={g.pieceH} x2={midX + 12} y2={g.pieceH} stroke={lineColor} strokeWidth={2.5} />
          {renderTag(midX + 48, (g.y2 + g.pieceH) / 2, `${g.dB} mm`)}
        </>
      )}
    </g>
  );
};
