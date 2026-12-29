import React from 'react';
import { Download, Plus, Printer, RefreshCw } from 'lucide-react';
import { SHEET_STANDARDS } from '../../data/catalogs';
import { SheetGroupOverride, SheetStandardId } from '../../types/workbench';
import { MachiningCategory } from '../../utils/pieceMachining2D';
import { CuttingUnit, formatCutBox, formatCutDim } from './cuttingUnit';

interface SheetCuttingToolbarProps {
  groupSheet: Required<SheetGroupOverride>;
  showMachining: boolean;
  showCutLines: boolean;
  visibleCategories: Record<MachiningCategory, boolean>;
  onUpdateGroupSheetSettings: (patch: Partial<SheetGroupOverride>) => void;
  onSetShowMachining: (v: boolean) => void;
  onSetShowCutLines: (v: boolean) => void;
  onToggleCategory: (cat: MachiningCategory) => void;
  onReoptimize: () => void;
  onAddBlankSheet: () => void;
  onExportDxf: () => void;
  onPrint: () => void;
}

const CATEGORY_ITEMS: Array<{ key: MachiningCategory; label: string; color: string }> = [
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
];

export const SheetCuttingToolbar: React.FC<SheetCuttingToolbarProps> = ({
  groupSheet,
  showMachining,
  showCutLines,
  visibleCategories,
  onUpdateGroupSheetSettings,
  onSetShowMachining,
  onSetShowCutLines,
  onToggleCategory,
  onReoptimize,
  onAddBlankSheet,
  onExportDxf,
  onPrint
}) => {
  return (
    <>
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
              onUpdateGroupSheetSettings({ sheetStandard: e.target.value as SheetStandardId })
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
                onChange={(e) => onUpdateGroupSheetSettings({ customSheetW: Number(e.target.value) })}
                title="Largura da chapa (mm)"
              />
              <span>×</span>
              <input
                type="number"
                className="input"
                style={{ width: 78 }}
                value={groupSheet.customSheetH}
                onChange={(e) => onUpdateGroupSheetSettings({ customSheetH: Number(e.target.value) })}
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
                if (Number.isFinite(v) && v >= 0) onUpdateGroupSheetSettings({ sheetKerfMm: v });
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
              onChange={(e) => onUpdateGroupSheetSettings({ sheetMarginMm: Number(e.target.value) })}
            />
            mm
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5 }}>
            <input
              type="checkbox"
              checked={showMachining}
              onChange={(e) => onSetShowMachining(e.target.checked)}
            />
            Furos & Usinagem
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5 }}>
            <input
              type="checkbox"
              checked={groupSheet.allowRotation}
              onChange={(e) => onUpdateGroupSheetSettings({ allowRotation: e.target.checked })}
            />
            Rotacionar Peças (90°)
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5 }}>
            <input
              type="checkbox"
              checked={showCutLines}
              onChange={(e) => onSetShowCutLines(e.target.checked)}
            />
            Linhas de Corte Reto
          </label>
          <label
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5 }}
            title="Prioriza agrupar todas as peças com furos, rasgos ou usinagem CNC na mesma chapa"
          >
            <input
              type="checkbox"
              checked={groupSheet.groupMachiningTogether}
              onChange={(e) => onUpdateGroupSheetSettings({ groupMachiningTogether: e.target.checked })}
            />
            Agrupar Usinagem (1 Chapa)
          </label>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn" onClick={onReoptimize} title="Reotimizar automaticamente">
            <RefreshCw size={13} /> Reotimizar
          </button>
          <button className="btn" onClick={onAddBlankSheet}>
            <Plus size={13} /> Chapa
          </button>
          <button
            className="btn"
            onClick={onExportDxf}
            title="Exportar chapa atual em DXF R12 (mm) com layers CNC (OUTLINE, CUTOUTS, POCKETS, DRILLING)"
          >
            <Download size={13} /> Exportar DXF (CNC)
          </button>
          <button className="btn btn-primary" onClick={onPrint}>
            <Printer size={13} /> Imprimir / PDF
          </button>
        </div>
      </div>
    </>
  );
};

export const SheetMachiningLegend: React.FC<{
  visibleCategories: Record<MachiningCategory, boolean>;
  onToggleCategory: (cat: MachiningCategory) => void;
  onSetAllCategories: (checked: boolean) => void;
}> = ({ visibleCategories, onToggleCategory, onSetAllCategories }) => {
  const allChecked = CATEGORY_ITEMS.every((item) => visibleCategories[item.key]);
  return (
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
      <button
        type="button"
        className="btn btn-sm"
        style={{ fontSize: 10.5, padding: '2px 7px' }}
        onClick={() => onSetAllCategories(!allChecked)}
      >
        {allChecked ? 'Desmarcar todos' : 'Marcar todos'}
      </button>
      {CATEGORY_ITEMS.map((item) => (
      <label
        key={item.key}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}
      >
        <input
          type="checkbox"
          checked={visibleCategories[item.key]}
          onChange={() => onToggleCategory(item.key)}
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
  );
};

interface SheetKpiGridProps {
  thicknessMm: number;
  material: string;
  sheetW: number;
  sheetH: number;
  totalSheets: number;
  totalPieces: number;
  overallEfficiencyPct: number;
  machiningSummary: {
    dogHoles: number;
    wallAnchorHoles: number;
    latchBoltHoles: number;
    pocketHoles: number;
    cutoutsAndTracks: number;
    totalCircularHoles: number;
  };
  paintGroupM2?: number;
  paintTotalM2?: number;
  unit: CuttingUnit;
}

export const SheetKpiGrid: React.FC<SheetKpiGridProps> = ({
  thicknessMm,
  material,
  sheetW,
  sheetH,
  totalSheets,
  totalPieces,
  overallEfficiencyPct,
  machiningSummary,
  paintGroupM2,
  paintTotalM2,
  unit
}) => (
  <div className="kpi-grid">
    <div className="kpi-card">
      <span className="kpi-label">Chapa / Espessura</span>
      <span className="kpi-value" style={{ fontSize: 15 }}>
        {formatCutDim(thicknessMm, unit)}
      </span>
      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
        {material} ({formatCutBox([sheetW, sheetH], unit, '×')})
      </span>
    </div>
    <div className="kpi-card">
      <span className="kpi-label">Chapas Comerciais</span>
      <span className="kpi-value" style={{ color: 'var(--accent)' }}>
        {totalSheets} un
      </span>
      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
        {totalPieces} peças distribuídas
      </span>
    </div>
    <div className="kpi-card">
      <span className="kpi-label">Aproveitamento</span>
      <span className="kpi-value" style={{ color: 'var(--success)' }}>
        {overallEfficiencyPct.toFixed(1)}%
      </span>
      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
        Perda: {(100 - overallEfficiencyPct).toFixed(1)}%
      </span>
    </div>
    <div
      className="kpi-card"
      title={`Dog Holes: ${machiningSummary.dogHoles} • Chumbadores Parede: ${machiningSummary.wallAnchorHoles} • Ferrolhos: ${machiningSummary.latchBoltHoles} • Pocket Holes: ${machiningSummary.pocketHoles} • Recortes/Canais: ${machiningSummary.cutoutsAndTracks}`}
    >
      <span className="kpi-label">Usinagem</span>
      <span className="kpi-value" style={{ fontSize: 15, color: 'var(--primary)' }}>
        {machiningSummary.totalCircularHoles} furos
      </span>
      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
        Pocket: {machiningSummary.pocketHoles} • Rasgos: {machiningSummary.cutoutsAndTracks}
      </span>
    </div>
    {paintGroupM2 !== undefined && (
      <div className="kpi-card">
        <span className="kpi-label">Área Exposta (Pintura)</span>
        <span className="kpi-value" style={{ fontSize: 15, color: '#38bdf8' }}>
          {paintGroupM2.toFixed(2)} m²
        </span>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          Total projeto: {(paintTotalM2 ?? paintGroupM2).toFixed(2)} m²
        </span>
      </div>
    )}
  </div>
);
