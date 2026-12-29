import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CuttingSettings, SheetGroupOverride } from '../../types/workbench';
import { SheetCuttingToolbar, SheetKpiGrid, SheetMachiningLegend } from './SheetCuttingToolbar';
import { SheetMachiningTooltipAndInspector } from './SheetMachiningTooltipAndInspector';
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
import { downloadSheetDxf } from '../../utils/dxfExporter';
import { CuttingUnit, formatCutBox } from './cuttingUnit';
import { SheetStraightCutLinesSvg } from './SheetStraightCutLinesSvg';
import {
  HoveredMachiningInfo,
  SheetHoverGuidesSvg,
  SheetPieceMachiningSvg
} from './SheetPieceMachiningSvg';

interface SheetCutting2DPanelProps {
  projectName: string;
  plan: CuttingResult2D;
  allPlans: CuttingResult2D[];
  settings: CuttingSettings;
  onUpdateSettings: (patch: Partial<CuttingSettings>) => void;
  selectedPartKey: string | null;
  onSelectPartKey: (key: string | null) => void;
  paintGroupM2?: number;
  paintTotalM2?: number;
  unit: CuttingUnit;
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
  onSelectPartKey,
  paintGroupM2,
  paintTotalM2,
  unit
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
  const DEFAULT_VISIBLE_CATEGORIES: Record<MachiningCategory, boolean> = {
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
  };
  const SHEET_ELEMENTS_STORAGE_KEY = 'bancada_studio_sheet_elements_v1';
  const [savedCategoriesBySheet, setSavedCategoriesBySheet] = useState<
    Record<string, Partial<Record<MachiningCategory, boolean>>>
  >(() => {
    try {
      const raw = localStorage.getItem(SHEET_ELEMENTS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const sheetFilterKey = `${plan.groupKey}::${activeSheetIdx}`;
  const visibleCategories: Record<MachiningCategory, boolean> = useMemo(
    () => ({
      ...DEFAULT_VISIBLE_CATEGORIES,
      ...(savedCategoriesBySheet[sheetFilterKey] ?? {})
    }),
    [savedCategoriesBySheet, sheetFilterKey]
  );
  const updateSheetCategories = (next: Record<MachiningCategory, boolean>) => {
    setSavedCategoriesBySheet((prev) => {
      const updated = { ...prev, [sheetFilterKey]: next };
      try {
        localStorage.setItem(SHEET_ELEMENTS_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }
      return updated;
    });
  };
  const toggleCategory = (cat: MachiningCategory) =>
    updateSheetCategories({ ...visibleCategories, [cat]: !visibleCategories[cat] });
  const setAllCategories = (checked: boolean) => {
    const next = { ...DEFAULT_VISIBLE_CATEGORIES };
    (Object.keys(next) as MachiningCategory[]).forEach((k) => {
      next[k] = checked;
    });
    updateSheetCategories(next);
  };
  const [hoveredMachining, setHoveredMachining] = useState<HoveredMachiningInfo | null>(null);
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
      <SheetCuttingToolbar
        groupSheet={groupSheet}
        showMachining={showMachining}
        showCutLines={showCutLines}
        visibleCategories={visibleCategories}
        onUpdateGroupSheetSettings={updateGroupSheetSettings}
        onSetShowMachining={setShowMachining}
        onSetShowCutLines={setShowCutLines}
        onToggleCategory={toggleCategory}
        onReoptimize={() => setLocalPlan(plan)}
        onAddBlankSheet={handleAddBlankSheet}
        onExportDxf={() => {
          if (currentSheet) {
            downloadSheetDxf(
              projectName,
              localPlan.material,
              localPlan.thicknessMm,
              currentSheet,
              model,
              visibleCategories
            );
          }
        }}
        onPrint={() => printSheetCuttingPlan(projectName, allPlans, unit)}
      />

      {/* KPIs estilo barrotes */}
      <SheetKpiGrid
        thicknessMm={localPlan.thicknessMm}
        material={localPlan.material}
        sheetW={currentSheet?.sheetWidthMm ?? 2440}
        sheetH={currentSheet?.sheetHeightMm ?? 1220}
        totalSheets={localPlan.totalSheets}
        totalPieces={localPlan.sheets.reduce((a, s) => a + s.placedPieces.length, 0)}
        overallEfficiencyPct={localPlan.overallEfficiencyPct}
        machiningSummary={machiningSummary}
        paintGroupM2={paintGroupM2}
        paintTotalM2={paintTotalM2}
        unit={unit}
      />

      {/* Navegador de Chapas */}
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

      {/* Filtros individuais de elementos de usinagem */}
      {showMachining && (
        <SheetMachiningLegend
          visibleCategories={visibleCategories}
          onToggleCategory={toggleCategory}
          onSetAllCategories={setAllCategories}
        />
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
            {showCutLines && <SheetStraightCutLinesSvg sheet={currentSheet} />}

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
                const isVerticalText = piece.h > piece.w * 1.35;
                const availW = (isVerticalText ? piece.h : piece.w) - 16;
                const availH = (isVerticalText ? piece.w : piece.h) - 8;
                const fontSize = Math.min(36, Math.max(10, Math.min(availW / 18, availH * 0.26)));
                const dimFontSize = Math.max(9, fontSize * 0.8);
                const maxLabelChars = Math.max(6, Math.floor(availW / (fontSize * 0.56)));
                const displayLabel =
                  piece.label.length > maxLabelChars
                    ? `${piece.label.slice(0, maxLabelChars - 1)}…`
                    : piece.label;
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
                    <SheetPieceMachiningSvg
                      piece={piece}
                      px={px}
                      py={py}
                      shapes={machiningShapes}
                      onHoverMachining={setHoveredMachining}
                    />
                    <g
                      transform={
                        isVerticalText
                          ? `rotate(-90 ${piece.w / 2} ${piece.h / 2})`
                          : undefined
                      }
                    >
                      <text
                        x={piece.w / 2}
                        y={piece.h / 2 - fontSize * 0.45}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="#f8fafc"
                        fontSize={fontSize}
                        fontWeight={700}
                      >
                        {displayLabel}
                      </text>
                      <text
                        x={piece.w / 2}
                        y={piece.h / 2 + fontSize * 0.75}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="#fbbf24"
                        fontSize={dimFontSize}
                        fontWeight={700}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {formatCutBox([piece.w, piece.h], unit)} {piece.rotated ? '↻' : ''}
                      </text>
                    </g>
                  </g>
                );
              });
            })()}
            {/* Linhas de cota até as bordas da madeira ao passar o mouse */}
            {hoveredMachining?.guide && <SheetHoverGuidesSvg guide={hoveredMachining.guide} />}
          </svg>
        ) : (
          <div style={{ color: 'var(--text-muted)' }}>Nenhuma chapa neste grupo.</div>
        )}
      </div>

      <SheetMachiningTooltipAndInspector
        hoveredMachining={hoveredMachining}
        selectedPiece={selectedPiece}
        localPlan={localPlan}
        activeSheetIdx={activeSheetIdx}
        onRotateSelected={handleRotateSelected}
        onMoveToSheet={handleMoveToSheet}
      />
    </div>
  );
};
