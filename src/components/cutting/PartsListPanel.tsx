import React, { useMemo, useState } from 'react';
import { Box, Layers, Search } from 'lucide-react';
import { BenchPart } from '../../types/workbench';
import { CuttingUnit, formatCutBox, formatCutDim, formatSectionLabel } from './cuttingUnit';

interface PartsListPanelProps {
  parts: BenchPart[];
  selectedPartKey: string | null;
  onSelectPart: (part: BenchPart) => void;
  unit: CuttingUnit;
}

export const PartsListPanel: React.FC<PartsListPanelProps> = ({
  parts,
  selectedPartKey,
  onSelectPart,
  unit
}) => {
  const [groupMode, setGroupMode] = useState<'module' | 'material'>('module');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return parts;
    return parts.filter(
      (p) =>
        p.label.toLowerCase().includes(q) ||
        p.module.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        (p.sectionLabel ?? '').toLowerCase().includes(q)
    );
  }, [parts, search]);

  const grouped = useMemo(() => {
    const map = new Map<string, BenchPart[]>();
    for (const p of filtered) {
      const k =
        groupMode === 'module'
          ? p.module
          : p.kind === 'sheet'
            ? `${p.material} ${p.thicknessMm} mm (Chapa)`
            : `${p.material} — ${p.sectionLabel}`;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(p);
    }
    return Array.from(map.entries());
  }, [filtered, groupMode]);

  const totalCount = parts.reduce((acc, p) => acc + p.qty, 0);

  return (
    <aside
      style={{
        width: 370,
        flexShrink: 0,
        borderRight: '1px solid var(--border-color)',
        background: 'var(--bg-elevated)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      <div className="panel-header">
        <span>Lista de Peças ({totalCount} un)</span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            className={`btn ${groupMode === 'module' ? 'active' : ''}`}
            style={{ padding: '3px 7px', fontSize: 11 }}
            onClick={() => setGroupMode('module')}
          >
            <Box size={11} /> Módulo
          </button>
          <button
            className={`btn ${groupMode === 'material' ? 'active' : ''}`}
            style={{ padding: '3px 7px', fontSize: 11 }}
            onClick={() => setGroupMode('material')}
          >
            <Layers size={11} /> Bitola
          </button>
        </div>
      </div>

      <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ position: 'relative' }}>
          <Search
            size={13}
            style={{
              position: 'absolute',
              left: 9,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)'
            }}
          />
          <input
            className="input"
            style={{ paddingLeft: 28 }}
            placeholder="Filtrar peça, módulo ou bitola..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="panel-scroll" style={{ gap: 10 }}>
        {grouped.map(([groupTitle, items]) => (
          <div key={groupTitle} className="card" style={{ padding: 8, gap: 6 }}>
            <div className="card-title" style={{ fontSize: 11 }}>
              <span>{groupTitle}</span>
              <span className="badge badge-info">
                {items.reduce((a, b) => a + b.qty, 0)} pçs
              </span>
            </div>

            {items.map((p) => {
              const isSel = selectedPartKey === p.key;
              return (
                <div
                  key={p.key}
                  onClick={() => onSelectPart(p)}
                  style={{
                    padding: '7px 8px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    background: isSel ? 'var(--primary-bg)' : 'var(--bg-input)',
                    border: isSel
                      ? '1px solid var(--primary)'
                      : '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                    <strong style={{ fontSize: 12 }}>
                      {p.qty}× {p.label}
                    </strong>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 11,
                        color: p.kind === 'sheet' ? 'var(--primary)' : 'var(--accent)',
                        whiteSpace: 'nowrap',
                        fontWeight: 700
                      }}
                    >
                      {p.kind === 'sheet'
                        ? formatCutBox([p.lengthMm, p.widthMm, p.thicknessMm], unit, '×')
                        : formatCutDim(p.lengthMm, unit)}
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 11,
                      color: 'var(--text-muted)'
                    }}
                  >
                    <span>
                      {p.material} {p.sectionLabel ? `(${formatSectionLabel(p.sectionLabel, unit)})` : formatCutDim(p.thicknessMm, unit)}
                    </span>
                    <span>{p.totalWeightKg} kg</span>
                  </div>
                  {p.notes && (
                    <div style={{ fontSize: 10.5, color: 'var(--text-muted)', lineHeight: 1.35 }}>
                      {p.notes}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </aside>
  );
};
