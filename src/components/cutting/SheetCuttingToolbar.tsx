import React from 'react';
import { Plus, Printer, RefreshCw } from 'lucide-react';
import { SHEET_STANDARDS } from '../../data/catalogs';
import { SheetGroupOverride, SheetStandardId } from '../../types/workbench';
import { MachiningCategory } from '../../utils/pieceMachining2D';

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
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn" onClick={onReoptimize} title="Reotimizar automaticamente">
            <RefreshCw size={13} /> Reotimizar
          </button>
          <button className="btn" onClick={onAddBlankSheet}>
            <Plus size={13} /> Chapa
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
}> = ({ visibleCategories, onToggleCategory }) => (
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
