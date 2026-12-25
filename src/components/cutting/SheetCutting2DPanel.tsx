import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Printer, RefreshCw, RotateCw } from 'lucide-react';
import { SHEET_STANDARDS } from '../../data/catalogs';
import { CuttingSettings, SheetGroupOverride, SheetStandardId } from '../../types/workbench';
import { resolveSheetSettingsForGroup } from '../../utils/cuttingGroups';
import {
  checkPiecePlacement,
  CuttingResult2D,
  PlacedPiece2D,
  recalculateSheetStats,
  SheetPlan2D
} from '../../utils/cuttingOptimizer2D';
import { useWorkbench } from '../../context/WorkbenchContext';
import {
  computeBenchMachiningSummary,
  getPieceMachining2D,
  MachiningCategory
} from '../../utils/pieceMachining2D';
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
  const [showMachiningByGroup, setShowMachiningByGroup] = useState<Record<string, boolean>>({});
  const [showCutLinesByGroup, setShowCutLinesByGroup] = useState<Record<string, boolean>>({});
  const showMachining = showMachiningByGroup[plan.groupKey] ?? true;
  const showCutLines = showCutLinesByGroup[plan.groupKey] ?? true;
  const setShowMachining = (v: boolean) =>
    setShowMachiningByGroup((prev) => ({ ...prev, [plan.groupKey]: v }));
  const setShowCutLines = (v: boolean) =>
    setShowCutLinesByGroup((prev) => ({ ...prev, [plan.groupKey]: v }));

  const groupSheet = useMemo(
    () => resolveSheetSettingsForGroup(settings, plan.groupKey),
    [settings, plan.groupKey]
  );

  const updateGroupSheetSettings = (patch: Partial<SheetGroupOverride>) => {
    onUpdateSettings({
      sheetGroupOverrides: {
        ...(settings.sheetGroupOverrides ?? {}),
        [plan.groupKey]: {
          ...(settings.sheetGroupOverrides?.[plan.groupKey] ?? {}),
          ...patch
        }
      }
    });
  };
  const [visibleCategories, setVisibleCategories] = useState<Record<MachiningCategory, boolean>>({
    box: true,
    dogHoles: true,
    tTrack: true,
    tableSaw: true,
    router: true,
    miterSaw: true,
    pocketHoles: true,
    wallHoles: true,
    shelfCuts: true,
    rounding: true
  });
  const toggleCategory = (cat: MachiningCategory) =>
    setVisibleCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  const [hoveredMachining, setHoveredMachining] = useState<{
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
            value={groupSheet.sheetStandard}
            onChange={(e) =>
              updateGroupSheetSettings({ sheetStandard: e.target.value as SheetStandardId })
            }
          >
            {SHEET_STANDARDS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          {groupSheet.sheetStandard === 'custom' && (
            <>
              <input
                type="number"
                className="input"
                style={{ width: 78 }}
                value={groupSheet.customSheetW}
                onChange={(e) => updateGroupSheetSettings({ customSheetW: Number(e.target.value) })}
                title="Largura da chapa (mm)"
              />
              <span>×</span>
              <input
                type="number"
                className="input"
                style={{ width: 78 }}
                value={groupSheet.customSheetH}
                onChange={(e) => updateGroupSheetSettings({ customSheetH: Number(e.target.value) })}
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
              value={groupSheet.sheetKerfMm}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0) updateGroupSheetSettings({ sheetKerfMm: v });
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
              value={groupSheet.sheetMarginMm}
              onChange={(e) => updateGroupSheetSettings({ sheetMarginMm: Number(e.target.value) })}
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
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5 }}>
            <input
              type="checkbox"
              checked={showCutLines}
              onChange={(e) => setShowCutLines(e.target.checked)}
            />
            Linhas de Corte Reto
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

      {/* Filtros individuais de elementos de usinagem */}
      {showMachining && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            fontSize: 11.5,
            padding: '5px 10px',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-color)',
            borderRadius: 6
          }}
        >
          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Elementos:</span>
          {(
            [
              { key: 'box', label: 'Caixa Estrutural', color: '#10b981' },
              { key: 'dogHoles', label: 'Dog Holes', color: '#fbbf24' },
              { key: 'tTrack', label: 'T-Track', color: '#38bdf8' },
              { key: 'tableSaw', label: 'Serra GTS 254', color: '#f43f5e' },
              { key: 'router', label: 'Tupia RT0700', color: '#a855f7' },
              { key: 'miterSaw', label: 'Serra Esquadria', color: '#3b82f6' },
              { key: 'pocketHoles', label: 'Pocket Holes', color: '#38bdf8' },
              { key: 'wallHoles', label: 'Furos Parede/Ferrolhos', color: '#f43f5e' },
              { key: 'shelfCuts', label: 'Recortes Prateleira', color: '#f43f5e' },
              { key: 'rounding', label: 'Arredondamentos', color: '#f97316' }
            ] as Array<{ key: MachiningCategory; label: string; color: string }>
          ).map((item) => (
            <label
              key={item.key}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}
            >
              <input
                type="checkbox"
                checked={visibleCategories[item.key]}
                onChange={() => toggleCategory(item.key)}
              />
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: item.color,
                  display: 'inline-block'
                }}
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      )}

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

            {/* Linhas de Corte Reto (consequência do corte das peças na chapa) */}
            {showCutLines && (() => {
              const m = currentSheet.marginMm;
              const minX = m;
              const maxX = currentSheet.sheetWidthMm - m;
              const minY = m;
              const maxY = currentSheet.sheetHeightMm - m;
              const pieces = currentSheet.placedPieces;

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
            })()}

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
                    ).filter((m) => visibleCategories[m.category])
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
                              setHoveredMachining({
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
                            onPointerLeave={() => setHoveredMachining(null)}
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
                              setHoveredMachining({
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
                            onPointerLeave={() => setHoveredMachining(null)}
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
                            setHoveredMachining({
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
            {/* Linhas de cota até as bordas da madeira ao passar o mouse */}
            {hoveredMachining?.guide && (() => {
              const g = hoveredMachining.guide;
              const midX = (g.x1 + g.x2) / 2;
              const midY = (g.y1 + g.y2) / 2;
              const lineColor = '#facc15';
              const renderTag = (tx: number, ty: number, txt: string) => {
                const w = Math.max(54, txt.length * 14 + 14);
                const h = 28;
                return (
                  <g transform={`translate(${tx}, ${ty})`}>
                    <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={5} fill="rgba(15, 23, 42, 0.92)" stroke={lineColor} strokeWidth={1.8} />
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
                  {/* Esquerda */}
                  {g.x1 > 0 && (
                    <>
                      <line x1={0} y1={midY} x2={g.x1} y2={midY} stroke={lineColor} strokeWidth={2.5} strokeDasharray="8,5" />
                      <line x1={0} y1={midY - 12} x2={0} y2={midY + 12} stroke={lineColor} strokeWidth={2.5} />
                      <line x1={g.x1} y1={midY - 10} x2={g.x1} y2={midY + 10} stroke={lineColor} strokeWidth={2.5} />
                      {renderTag(g.x1 / 2, midY - 18, `${g.dL} mm`)}
                    </>
                  )}
                  {/* Direita */}
                  {g.x2 < g.pieceW && (
                    <>
                      <line x1={g.x2} y1={midY} x2={g.pieceW} y2={midY} stroke={lineColor} strokeWidth={2.5} strokeDasharray="8,5" />
                      <line x1={g.x2} y1={midY - 10} x2={g.x2} y2={midY + 10} stroke={lineColor} strokeWidth={2.5} />
                      <line x1={g.pieceW} y1={midY - 12} x2={g.pieceW} y2={midY + 12} stroke={lineColor} strokeWidth={2.5} />
                      {renderTag((g.x2 + g.pieceW) / 2, midY - 18, `${g.dR} mm`)}
                    </>
                  )}
                  {/* Topo */}
                  {g.y1 > 0 && (
                    <>
                      <line x1={midX} y1={0} x2={midX} y2={g.y1} stroke={lineColor} strokeWidth={2.5} strokeDasharray="8,5" />
                      <line x1={midX - 12} y1={0} x2={midX + 12} y2={0} stroke={lineColor} strokeWidth={2.5} />
                      <line x1={midX - 10} y1={g.y1} x2={midX + 10} y2={g.y1} stroke={lineColor} strokeWidth={2.5} />
                      {renderTag(midX + 42, g.y1 / 2, `${g.dT} mm`)}
                    </>
                  )}
                  {/* Base */}
                  {g.y2 < g.pieceH && (
                    <>
                      <line x1={midX} y1={g.y2} x2={midX} y2={g.pieceH} stroke={lineColor} strokeWidth={2.5} strokeDasharray="8,5" />
                      <line x1={midX - 10} y1={g.y2} x2={midX + 10} y2={g.y2} stroke={lineColor} strokeWidth={2.5} />
                      <line x1={midX - 12} y1={g.pieceH} x2={midX + 12} y2={g.pieceH} stroke={lineColor} strokeWidth={2.5} />
                      {renderTag(midX + 42, (g.y2 + g.pieceH) / 2, `${g.dB} mm`)}
                    </>
                  )}
                </g>
              );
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
