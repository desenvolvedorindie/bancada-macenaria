import React from 'react';
import { Printer } from 'lucide-react';
import { BAR_STANDARDS } from '../../data/catalogs';
import { BarLengthStandardId, CuttingSettings } from '../../types/workbench';
import { LinearCuttingGroupResult } from '../../utils/cuttingOptimizer1D';
import { printLinearCuttingPlan } from '../../utils/printPlans';

interface LinearCutting1DPanelProps {
  projectName: string;
  group: LinearCuttingGroupResult;
  allGroups: LinearCuttingGroupResult[];
  settings: CuttingSettings;
  onUpdateSettings: (patch: Partial<CuttingSettings>) => void;
  selectedPartKey: string | null;
  onSelectPartKey: (key: string | null) => void;
}

const SEG_COLORS = ['#0284c7', '#059669', '#d97706', '#7c3aed', '#db2777', '#0d9488'];

export const LinearCutting1DPanel: React.FC<LinearCutting1DPanelProps> = ({
  projectName,
  group,
  allGroups,
  settings,
  onUpdateSettings,
  selectedPartKey,
  onSelectPartKey
}) => {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
      {/* Toolbar 1D */}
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
            style={{ width: 200 }}
            value={settings.barStandard}
            onChange={(e) => onUpdateSettings({ barStandard: e.target.value as BarLengthStandardId })}
          >
            {BAR_STANDARDS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>

          {settings.barStandard === 'custom' && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5 }}>
              Comp.:
              <input
                type="number"
                className="input"
                style={{ width: 82 }}
                min={1000}
                max={6000}
                step={100}
                value={settings.customBarLengthMm}
                onChange={(e) => onUpdateSettings({ customBarLengthMm: Number(e.target.value) })}
              />
              mm
            </label>
          )}

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5 }}>
            Serra (kerf):
            <input
              type="number"
              className="input"
              style={{ width: 60 }}
              min={0}
              max={10}
              step={0.1}
              value={settings.barKerfMm}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0) onUpdateSettings({ barKerfMm: v });
              }}
            />
            mm
          </label>
        </div>

        <button
          className="btn btn-primary"
          onClick={() => printLinearCuttingPlan(projectName, allGroups)}
        >
          <Printer size={13} /> Imprimir Barrotes / PDF
        </button>
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Seção / Material</span>
          <span className="kpi-value" style={{ fontSize: 15 }}>
            {group.sectionLabel}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{group.material}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Barras Comerciais</span>
          <span className="kpi-value" style={{ color: 'var(--accent)' }}>
            {group.totalBars} un
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            de {(group.barLengthMm / 1000).toFixed(2)} m cada
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Metragem Útil / Total</span>
          <span className="kpi-value" style={{ fontSize: 15 }}>
            {group.totalUsedM.toFixed(2)} m / {group.totalStockM.toFixed(2)} m
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Aproveitamento Linear</span>
          <span className="kpi-value" style={{ color: 'var(--success)' }}>
            {group.efficiencyPct.toFixed(1)}%
          </span>
        </div>
      </div>

      {group.unplaced.length > 0 && (
        <div
          className="card"
          style={{ borderColor: 'var(--danger)', background: 'var(--danger-bg)', color: 'var(--danger)' }}
        >
          <strong>Peças maiores que a barra comercial ({group.barLengthMm} mm):</strong>{' '}
          {group.unplaced.map((u) => `${u.label} (${u.lengthMm} mm)`).join(', ')}
        </div>
      )}

      {/* Diagrama Barra a Barra */}
      <div className="panel-scroll" style={{ padding: 0, gap: 10 }}>
        {group.bars.map((bar) => {
          let cursor = 0;
          return (
            <div key={bar.barIndex} className="card" style={{ padding: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                <strong>
                  Barra #{bar.barIndex} ({bar.barLengthMm} mm)
                </strong>
                <div style={{ display: 'flex', gap: 8, fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                  <span style={{ color: 'var(--success)' }}>Uso: {bar.usedMm} mm ({bar.efficiencyPct.toFixed(1)}%)</span>
                  <span style={{ color: 'var(--text-muted)' }}>Retalho: {bar.wasteMm} mm</span>
                </div>
              </div>

              <svg
                viewBox={`0 0 ${bar.barLengthMm} 58`}
                style={{
                  width: '100%',
                  height: 52,
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 6
                }}
              >
                {bar.segments.map((seg, idx) => {
                  const x = cursor;
                  cursor += seg.lengthMm + group.kerfMm;
                  const fill = SEG_COLORS[idx % SEG_COLORS.length];
                  const isSel = selectedPartKey === seg.pieceKey;
                  const showText = seg.lengthMm >= bar.barLengthMm * 0.08;
                  return (
                    <g
                      key={seg.id}
                      transform={`translate(${x}, 5)`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => onSelectPartKey(isSel ? null : seg.pieceKey)}
                    >
                      <title>{`${seg.label} — ${seg.lengthMm} mm (${group.sectionLabel} • ${seg.module})`}</title>
                      <rect
                        width={seg.lengthMm}
                        height={48}
                        rx={4}
                        fill={fill}
                        stroke={isSel ? '#ffffff' : 'rgba(15,23,42,0.5)'}
                        strokeWidth={isSel ? 5 : 2}
                      />
                      {showText && (
                        <>
                          <text
                            x={seg.lengthMm / 2}
                            y={22}
                            textAnchor="middle"
                            fill="#ffffff"
                            fontSize={22}
                            fontWeight={800}
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {seg.lengthMm} mm
                          </text>
                          <text
                            x={seg.lengthMm / 2}
                            y={40}
                            textAnchor="middle"
                            fill="rgba(255,255,255,0.88)"
                            fontSize={14}
                          >
                            {seg.label.slice(0, 24)}
                          </text>
                        </>
                      )}
                    </g>
                  );
                })}

                {/* Retalho visual */}
                {bar.wasteMm > 20 && (
                  <g transform={`translate(${bar.barLengthMm - bar.wasteMm}, 5)`}>
                    <title>{`Sobra / Retalho: ${bar.wasteMm} mm`}</title>
                    <rect
                      width={bar.wasteMm}
                      height={48}
                      rx={4}
                      fill="rgba(148,163,184,0.12)"
                      stroke="rgba(148,163,184,0.35)"
                      strokeDasharray="8,6"
                      strokeWidth={2}
                    />
                    {bar.wasteMm > bar.barLengthMm * 0.08 && (
                      <text
                        x={bar.wasteMm / 2}
                        y={30}
                        textAnchor="middle"
                        fill="#94a3b8"
                        fontSize={18}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        Sobra {bar.wasteMm} mm
                      </text>
                    )}
                  </g>
                )}
              </svg>
            </div>
          );
        })}
      </div>
    </div>
  );
};
