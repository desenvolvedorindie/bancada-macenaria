import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Printer, RefreshCw, RotateCw } from 'lucide-react';
import { SHEET_STANDARDS } from '../../data/catalogs';
import { CuttingSettings, SheetStandardId } from '../../types/workbench';
import {
  checkPiecePlacement,
  CuttingResult2D,
  PlacedPiece2D,
  recalculateSheetStats,
  SheetPlan2D
} from '../../utils/cuttingOptimizer2D';
import { useWorkbench } from '../../context/WorkbenchContext';
import { computeBenchMachiningSummary, getPieceMachining2D } from '../../utils/pieceMachining2D';
import { printSheetCuttingPlan } from '../../utils/printPlans';

interface SheetCutting2DPanelProps {
  projectName: string;
  plan: CuttingResult2D;
  allPlans: CuttingResult2D[];
  settings: CuttingSettings;
  onUpdateSettings: (patch: Partial<CuttingSettings>) => void;
  selectedPartKey: string | null;
  onSelectPartKey: (key: string | null) => void;
}

const PIECE_COLORS = [
  { fill: 'rgba(56, 189, 248, 0.25)', stroke: '#38bdf8' },
  { fill: 'rgba(16, 185, 129, 0.25)', stroke: '#10b981' },
  { fill: 'rgba(245, 158, 11, 0.25)', stroke: '#f59e0b' },
  { fill: 'rgba(168, 85, 247, 0.25)', stroke: '#a855f7' },
  { fill: 'rgba(244, 63, 94, 0.25)', stroke: '#f43f5e' }
];

export const SheetCutting2DPanel: React.FC<SheetCutting2DPanelProps> = ({
  projectName,
  plan,
  allPlans,
  settings,
  onUpdateSettings,
  selectedPartKey,
  onSelectPartKey
}) => {
  const { model } = useWorkbench();
  const machiningSummary = useMemo(() => computeBenchMachiningSummary(model), [model]);
  const [localPlan, setLocalPlan] = useState<CuttingResult2D>(plan);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [selectedPlacedId, setSelectedPlacedId] = useState<string | null>(null);
  const [showMachining, setShowMachining] = useState(true);
  const [hoveredMachining, setHoveredMachining] = useState<{
    label: string;
    sizeLabel: string;
    posLabel: string;
    pieceLabel: string;
    color: string;
    screenX: number;
    screenY: number;
  } | null>(null);
  const [dragging, setDragging] = useState<{
    pieceId: string;
    offsetX: number;
    offsetY: number;
    x: number;
    y: number;
    valid: boolean;
  } | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    setLocalPlan(plan);
    setActiveSheetIdx(0);
    setSelectedPlacedId(null);
  }, [plan]);

  const currentSheet: SheetPlan2D | null =
    localPlan.sheets[activeSheetIdx] ?? localPlan.sheets[0] ?? null;

  const selectedPiece: PlacedPiece2D | null =
    currentSheet?.placedPieces.find((p) => p.id === selectedPlacedId) ?? null;

  const clientToSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const mapped = pt.matrixTransform(ctm.inverse());
    return { x: mapped.x, y: mapped.y };
  };

  const updateSheets = (nextSheets: SheetPlan2D[]) => {
    const recalculated = nextSheets.map((s, idx) =>
      recalculateSheetStats({ ...s, sheetIndex: idx + 1 })
    );
    const totalUsedAreaM2 = recalculated.reduce((a, s) => a + s.usedAreaM2, 0);
    const totalSheetAreaM2 = recalculated.reduce((a, s) => a + s.totalAreaM2, 0);
    setLocalPlan({
      ...localPlan,
      sheets: recalculated,
      totalSheets: recalculated.length,
      totalUsedAreaM2,
      totalSheetAreaM2,
      overallEfficiencyPct: totalSheetAreaM2 > 0 ? (totalUsedAreaM2 / totalSheetAreaM2) * 100 : 0
    });
  };

  const handlePointerDown = (e: React.PointerEvent, piece: PlacedPiece2D) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setSelectedPlacedId(piece.id);
    onSelectPartKey(piece.pieceKey);
    const pt = clientToSvgCoords(e.clientX, e.clientY);
    setDragging({
      pieceId: piece.id,
      offsetX: pt.x - piece.x,
      offsetY: pt.y - piece.y,
      x: piece.x,
      y: piece.y,
      valid: true
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging || !currentSheet) return;
    const piece = currentSheet.placedPieces.find((p) => p.id === dragging.pieceId);
    if (!piece) return;
    const pt = clientToSvgCoords(e.clientX, e.clientY);
    const nx = Math.round(pt.x - dragging.offsetX);
    const ny = Math.round(pt.y - dragging.offsetY);
    const check = checkPiecePlacement(currentSheet, piece.id, nx, ny, piece.w, piece.h);
    setDragging({ ...dragging, x: nx, y: ny, valid: check.valid });
  };

  const handlePointerUp = () => {
    if (!dragging || !currentSheet) return;
    if (dragging.valid) {
      const nextSheets = localPlan.sheets.map((s, idx) => {
        if (idx !== activeSheetIdx) return s;
        return {
          ...s,
          placedPieces: s.placedPieces.map((p) =>
            p.id === dragging.pieceId ? { ...p, x: dragging.x, y: dragging.y } : p
          )
        };
      });
      updateSheets(nextSheets);
    }
    setDragging(null);
  };

  const handleRotateSelected = () => {
    if (!selectedPiece || !currentSheet) return;
    const newW = selectedPiece.h;
    const newH = selectedPiece.w;
    const check = checkPiecePlacement(
      currentSheet,
      selectedPiece.id,
      selectedPiece.x,
      selectedPiece.y,
      newW,
      newH
    );
    if (!check.valid) {
      alert(`Não foi possível girar 90° nessa posição: ${check.reason}`);
      return;
    }
    const nextSheets = localPlan.sheets.map((s, idx) =>
      idx !== activeSheetIdx
        ? s
        : {
            ...s,
            placedPieces: s.placedPieces.map((p) =>
              p.id === selectedPiece.id
                ? { ...p, w: newW, h: newH, rotated: !p.rotated }
                : p
            )
          }
    );
    updateSheets(nextSheets);
  };

  const handleMoveToSheet = (targetIdx: number) => {
    if (!selectedPiece || !currentSheet || targetIdx === activeSheetIdx) return;
    const targetSheet = localPlan.sheets[targetIdx];
    if (!targetSheet) return;
    const moved: PlacedPiece2D = {
      ...selectedPiece,
      x: targetSheet.marginMm,
      y: targetSheet.marginMm
    };
    const nextSheets = localPlan.sheets.map((s, idx) => {
      if (idx === activeSheetIdx) {
        return { ...s, placedPieces: s.placedPieces.filter((p) => p.id !== selectedPiece.id) };
      }
      if (idx === targetIdx) {
        return { ...s, placedPieces: [...s.placedPieces, moved] };
      }
      return s;
    });
    updateSheets(nextSheets);
    setActiveSheetIdx(targetIdx);
  };

  const handleAddBlankSheet = () => {
    if (!currentSheet) return;
    const blank: SheetPlan2D = {
      ...currentSheet,
      sheetIndex: localPlan.sheets.length + 1,
      placedPieces: [],
      usedAreaM2: 0,
      efficiencyPct: 0,
      wastePct: 100
    };
    updateSheets([...localPlan.sheets, blank]);
    setActiveSheetIdx(localPlan.sheets.length);
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
      {/* Toolbar 2D */}
      <div
        className="card"
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 12px'
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <select
            className="select"
            style={{ width: 'auto', minWidth: 270 }}
            value={settings.sheetStandard}
            onChange={(e) => onUpdateSettings({ sheetStandard: e.target.value as SheetStandardId })}
          >
            {SHEET_STANDARDS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          {settings.sheetStandard === 'custom' && (
            <>
              <input
                type="number"
                className="input"
                style={{ width: 78 }}
                value={settings.customSheetW}
                onChange={(e) => onUpdateSettings({ customSheetW: Number(e.target.value) })}
                title="Largura da chapa (mm)"
              />
              <span>×</span>
              <input
                type="number"
                className="input"
                style={{ width: 78 }}
                value={settings.customSheetH}
                onChange={(e) => onUpdateSettings({ customSheetH: Number(e.target.value) })}
                title="Altura da chapa (mm)"
              />
            </>
          )}

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5 }}>
            Serra:
            <input
              type="number"
              className="input"
              style={{ width: 60 }}
              min={0}
              max={10}
              step={0.1}
              value={settings.sheetKerfMm}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0) onUpdateSettings({ sheetKerfMm: v });
              }}
            />
            mm
          </label>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5 }}>
            Refilo:
            <input
              type="number"
              className="input"
              style={{ width: 54 }}
              min={0}
              max={50}
              value={settings.sheetMarginMm}
              onChange={(e) => onUpdateSettings({ sheetMarginMm: Number(e.target.value) })}
            />
            mm
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5 }}>
            <input
              type="checkbox"
              checked={showMachining}
              onChange={(e) => setShowMachining(e.target.checked)}
            />
            Furos & Usinagem
          </label>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn" onClick={() => setLocalPlan(plan)} title="Reotimizar automaticamente">
            <RefreshCw size={13} /> Reotimizar
          </button>
          <button className="btn" onClick={handleAddBlankSheet}>
            <Plus size={13} /> Chapa
          </button>
          <button
            className="btn btn-primary"
            onClick={() => printSheetCuttingPlan(projectName, allPlans)}
          >
            <Printer size={13} /> Imprimir / PDF
          </button>
        </div>
      </div>

      {/* KPIs e Navegador de Chapas */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {localPlan.sheets.map((s, idx) => (
            <button
              key={s.sheetIndex}
              className={`btn ${idx === activeSheetIdx ? 'active' : ''}`}
              onClick={() => setActiveSheetIdx(idx)}
            >
              Chapa #{s.sheetIndex} ({s.placedPieces.length} pç • {s.efficiencyPct.toFixed(0)}%)
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <span className="badge badge-info">Total: {localPlan.totalSheets} chapa(s)</span>
          <span className="badge badge-ok">
            Aproveitamento: {localPlan.overallEfficiencyPct.toFixed(1)}%
          </span>
          <span className="badge badge-warn">
            Perda: {(100 - localPlan.overallEfficiencyPct).toFixed(1)}%
          </span>
          <span
            className="badge badge-info"
            title={`Dog Holes: ${machiningSummary.dogHoles} • Chumbadores Parede: ${machiningSummary.wallAnchorHoles} • Ferrolhos: ${machiningSummary.latchBoltHoles} • Pocket Holes: ${machiningSummary.pocketHoles} • Recortes/Canais: ${machiningSummary.cutoutsAndTracks}`}
          >
            Furos: {machiningSummary.totalCircularHoles} • Pocket: {machiningSummary.pocketHoles}
          </span>
        </div>
      </div>

      {/* Canvas SVG Interativo */}
      <div
        style={{
          flex: 1,
          minHeight: 280,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-color)',
          borderRadius: 10,
          padding: 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden'
        }}
      >
        {currentSheet ? (
          <svg
            ref={svgRef}
            viewBox={`0 0 ${currentSheet.sheetWidthMm} ${currentSheet.sheetHeightMm}`}
            style={{
              width: '100%',
              height: '100%',
              maxHeight: '100%',
              background: '#172030',
              border: '2px solid #d97706',
              borderRadius: 6
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          >
            {/* Área útil após refilo */}
            <rect
              x={currentSheet.marginMm}
              y={currentSheet.marginMm}
              width={currentSheet.sheetWidthMm - 2 * currentSheet.marginMm}
              height={currentSheet.sheetHeightMm - 2 * currentSheet.marginMm}
              fill="rgba(245, 158, 11, 0.05)"
              stroke="rgba(245, 158, 11, 0.45)"
              strokeDasharray="16,10"
              strokeWidth={3}
            />

            {/* Peças */}
            {(() => {
              const keyCounters: Record<string, number> = {};
              return currentSheet.placedPieces.map((piece, idx) => {
                const instIdx = keyCounters[piece.pieceKey] ?? 0;
                keyCounters[piece.pieceKey] = instIdx + 1;

                const isDraggingThis = dragging?.pieceId === piece.id;
                const px = isDraggingThis ? dragging.x : piece.x;
                const py = isDraggingThis ? dragging.y : piece.y;
                const color = PIECE_COLORS[idx % PIECE_COLORS.length];
                const isSelected =
                  selectedPlacedId === piece.id || selectedPartKey === piece.pieceKey;
                const stroke = isDraggingThis && !dragging.valid
                  ? '#ef4444'
                  : isSelected
                    ? '#ffffff'
                    : color.stroke;
                const fontSize = Math.min(40, Math.max(18, piece.w / 24));
                const machiningShapes = showMachining
                  ? getPieceMachining2D(
                      piece.pieceKey,
                      instIdx,
                      piece.origLengthMm,
                      piece.origWidthMm,
                      model.config,
                      model.dims
                    )
                  : [];

                return (
                  <g
                    key={piece.id}
                    transform={`translate(${px}, ${py})`}
                    style={{ cursor: 'grab' }}
                    onPointerDown={(e) => handlePointerDown(e, piece)}
                  >
                    <title>{`${piece.label} — ${piece.origLengthMm} × ${piece.origWidthMm} × ${piece.thicknessMm} mm (${piece.module})`}</title>
                    <rect
                      width={piece.w}
                      height={piece.h}
                      rx={4}
                      fill={isDraggingThis && !dragging.valid ? 'rgba(239,68,68,0.35)' : color.fill}
                      stroke={stroke}
                      strokeWidth={isSelected ? 6 : 3}
                    />
                    {/* Furos, rasgos e recortes de usinagem */}
                    {machiningShapes.map((m, mi) => {
                      if (m.kind === 'circle') {
                        const cx = piece.rotated ? piece.origWidthMm - m.cy : m.cx;
                        const cy = piece.rotated ? m.cx : m.cy;
                        const sizeLabel = m.sizeLabel ?? `Ø ${Math.round(m.r * 2)} mm`;
                        const posLabel = `Centro: X=${Math.round(cx)} mm, Y=${Math.round(cy)} mm`;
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
                              setHoveredMachining({
                                label: m.label ?? 'Furo',
                                sizeLabel,
                                posLabel,
                                pieceLabel: piece.label,
                                color: m.color,
                                screenX: e.clientX,
                                screenY: e.clientY
                              });
                            }}
                            onPointerLeave={() => setHoveredMachining(null)}
                          />
                        );
                      }
                      const rx = piece.rotated ? piece.origWidthMm - m.y - m.h : m.x;
                      const ry = piece.rotated ? m.x : m.y;
                      const rw = piece.rotated ? m.h : m.w;
                      const rh = piece.rotated ? m.w : m.h;
                      const sizeLabel = m.sizeLabel ?? `${Math.round(rw)} × ${Math.round(rh)} mm`;
                      const posLabel = `Posição: X=${Math.round(rx)} mm, Y=${Math.round(ry)} mm (centro X=${Math.round(rx + rw / 2)}, Y=${Math.round(ry + rh / 2)} mm)`;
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
                            setHoveredMachining({
                              label: m.label ?? 'Usinagem',
                              sizeLabel,
                              posLabel,
                              pieceLabel: piece.label,
                              color: m.color,
                              screenX: e.clientX,
                              screenY: e.clientY
                            });
                          }}
                          onPointerLeave={() => setHoveredMachining(null)}
                        />
                      );
                    })}
                    <text
                      x={piece.w / 2}
                      y={piece.h / 2 - fontSize * 0.45}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#f8fafc"
                      fontSize={fontSize}
                      fontWeight={700}
                    >
                      {piece.label}
                    </text>
                    <text
                      x={piece.w / 2}
                      y={piece.h / 2 + fontSize * 0.75}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#fbbf24"
                      fontSize={Math.max(16, fontSize * 0.8)}
                      fontWeight={700}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {piece.w} × {piece.h} mm {piece.rotated ? '↻' : ''}
                    </text>
                  </g>
                );
              });
            })()}
          </svg>
        ) : (
          <div style={{ color: 'var(--text-muted)' }}>Nenhuma chapa neste grupo.</div>
        )}
      </div>

      {/* Tooltip detalhado ao passar o mouse sobre furos e usinagens */}
      {hoveredMachining && (
        <div
          style={{
            position: 'fixed',
            left: hoveredMachining.screenX + 14,
            top: hoveredMachining.screenY + 14,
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

      {/* Inspetor da Peça Selecionada */}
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
            <button className="btn" onClick={handleRotateSelected}>
              <RotateCw size={13} /> Girar 90°
            </button>
            {localPlan.sheets.length > 1 && (
              <select
                className="select"
                style={{ width: 140 }}
                value={activeSheetIdx}
                onChange={(e) => handleMoveToSheet(Number(e.target.value))}
              >
                {localPlan.sheets.map((s, idx) => (
                  <option key={s.sheetIndex} value={idx}>
                    Mover p/ Chapa #{s.sheetIndex}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
