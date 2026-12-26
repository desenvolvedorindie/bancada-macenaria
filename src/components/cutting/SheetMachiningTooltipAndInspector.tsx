import React from 'react';
import { RotateCw } from 'lucide-react';
import { CuttingResult2D, PlacedPiece2D, SheetPlan2D } from '../../utils/cuttingOptimizer2D';
import { HoveredMachiningInfo } from './SheetPieceMachiningSvg';

interface Props {
  hoveredMachining: HoveredMachiningInfo | null;
  selectedPiece: PlacedPiece2D | null;
  localPlan: CuttingResult2D;
  activeSheetIdx: number;
  onRotateSelected: () => void;
  onMoveToSheet: (targetSheetIdx: number) => void;
}

export const SheetMachiningTooltipAndInspector: React.FC<Props> = ({
  hoveredMachining,
  selectedPiece,
  localPlan,
  activeSheetIdx,
  onRotateSelected,
  onMoveToSheet
}) => (
  <>
    {hoveredMachining && (
      <div
        style={{
          position: 'fixed',
          left:
            typeof window !== 'undefined' && hoveredMachining.screenX + 410 > window.innerWidth
              ? Math.max(12, hoveredMachining.screenX - 360)
              : Math.max(12, hoveredMachining.screenX + 68),
          top:
            hoveredMachining.screenY > 170
              ? hoveredMachining.screenY - 128
              : hoveredMachining.screenY + 68,
          zIndex: 60,
          pointerEvents: 'none',
          background: 'rgba(15, 23, 42, 0.96)',
          border: `1px solid ${hoveredMachining.color}`,
          borderRadius: 8,
          padding: '8px 11px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
          minWidth: 210
        }}
      >
        <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', color: hoveredMachining.color }}>
          Usinagem • {hoveredMachining.pieceLabel}
        </div>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#f8fafc', marginTop: 2 }}>
          {hoveredMachining.label}
        </div>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#fbbf24', fontFamily: 'JetBrains Mono, monospace', marginTop: 3 }}>
          Tamanho: {hoveredMachining.sizeLabel}
        </div>
        <div style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'JetBrains Mono, monospace', marginTop: 2 }}>
          {hoveredMachining.posLabel}
        </div>
      </div>
    )}

    {selectedPiece && (
      <div
        className="card"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          padding: '8px 12px'
        }}
      >
        <div>
          <strong>{selectedPiece.label}</strong>{' '}
          <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--primary)', marginLeft: 8 }}>
            {selectedPiece.w} × {selectedPiece.h} mm • X={selectedPiece.x} mm, Y={selectedPiece.y} mm
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button className="btn" onClick={onRotateSelected}>
            <RotateCw size={13} /> Girar 90°
          </button>
          {localPlan.sheets.length > 1 && (
            <select
              className="select"
              style={{ width: 140 }}
              value={activeSheetIdx}
              onChange={(e) => onMoveToSheet(Number(e.target.value))}
            >
              {localPlan.sheets.map((s: SheetPlan2D, idx: number) => (
                <option key={s.sheetIndex} value={idx}>
                  Mover p/ Chapa #{s.sheetIndex}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
    )}
  </>
);
