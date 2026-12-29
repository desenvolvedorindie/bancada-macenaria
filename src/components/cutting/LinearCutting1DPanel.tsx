import React, { useMemo } from 'react';
import { Printer, Sparkles } from 'lucide-react';
import { BAR_STANDARDS } from '../../data/catalogs';
import { useWorkbench } from '../../context/WorkbenchContext';
import { BarGroupOverride, BarLengthStandardId, CuttingSettings, RailJointType } from '../../types/workbench';
import { resolveBarSettingsForGroup } from '../../utils/cuttingGroups';
import { LinearCuttingGroupResult } from '../../utils/cuttingOptimizer1D';
import {
  TTRACK_COMMERCIAL_LENGTHS_MM,
  collectRawTTrackLengthsMm,
  optimizeMixedTTrackBarCuts,
  summarizeBarCounts
} from '../../utils/optimizer/tTrackBarOptimizer';
import { printLinearCuttingPlan } from '../../utils/printPlans';
import {
  BarFace,
  HoveredBarFeature,
  JOINT_LABELS,
  LinearSegmentMachiningSvg
} from './LinearSegmentMachiningSvg';
import { CuttingUnit, formatCutBox, formatCutDim, formatCutVal, formatSectionLabel } from './cuttingUnit';

const BAR_FACES: Array<{ id: BarFace; label: string }> = [
  { id: 'front', label: 'Frente' },
  { id: 'back', label: 'Trás' },
  { id: 'top', label: 'Topo' },
  { id: 'bottom', label: 'Base' }
];

interface LinearCutting1DPanelProps {
  projectName: string;
  group: LinearCuttingGroupResult;
  allGroups: LinearCuttingGroupResult[];
  settings: CuttingSettings;
  onUpdateSettings: (patch: Partial<CuttingSettings>) => void;
  selectedPartKey: string | null;
  onSelectPartKey: (key: string | null) => void;
  paintGroupM2?: number;
  paintTotalM2?: number;
  unit: CuttingUnit;
}

const SEG_COLORS = ['#0284c7', '#059669', '#d97706', '#7c3aed', '#db2777', '#0d9488'];

export const LinearCutting1DPanel: React.FC<LinearCutting1DPanelProps> = ({
  projectName,
  group,
  allGroups,
  settings,
  onUpdateSettings,
  selectedPartKey,
  onSelectPartKey,
  paintGroupM2,
  paintTotalM2,
  unit
}) => {
  const { model, updateConfig } = useWorkbench();
  const jointType: RailJointType = model.config.railJointType ?? 'meia_madeira';
  const jointLen = Math.min(45, Math.max(24, model.dims.railT));
  const [faceView, setFaceView] = React.useState<'all' | BarFace>('all');
  const [showBarMachining, setShowBarMachining] = React.useState(true);
  const [barFilters, setBarFilters] = React.useState({
    holes: true,
    joints: true,
    rounding: true
  });
  const [hoveredBarFeature, setHoveredBarFeature] = React.useState<HoveredBarFeature | null>(null);
  const isTTrackGroup = group.groupKey.startsWith('ttrack::');
  const groupBar = useMemo(
    () => resolveBarSettingsForGroup(settings, group.groupKey, model.config.tTrackBarLengthMm),
    [settings, group.groupKey, model.config.tTrackBarLengthMm]
  );

  const updateGroupBarSettings = (patch: Partial<BarGroupOverride>) => {
    onUpdateSettings({
      barGroupOverrides: {
        ...(settings.barGroupOverrides ?? {}),
        [group.groupKey]: {
          ...(settings.barGroupOverrides?.[group.groupKey] ?? {}),
          ...patch
        }
      }
    });
  };

  const availableTTrackLengths =
    model.config.tTrackAvailableBarLengthsMm && model.config.tTrackAvailableBarLengthsMm.length > 0
      ? model.config.tTrackAvailableBarLengthsMm
      : [...TTRACK_COMMERCIAL_LENGTHS_MM];
  const isMixedTTrackActive = isTTrackGroup && Boolean(model.config.tTrackUseMixedBars);

  const toggleTTrackAvailableLength = (lenMm: number) => {
    const exists = availableTTrackLengths.includes(lenMm);
    if (exists && availableTTrackLengths.length <= 1) return;
    const next = exists
      ? availableTTrackLengths.filter((n) => n !== lenMm)
      : [...availableTTrackLengths, lenMm].sort((a, b) => a - b);
    updateConfig({ tTrackAvailableBarLengthsMm: next });
  };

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
          {!isTTrackGroup && (
            <>
              <select
                className="select"
                style={{ width: 200 }}
                value={groupBar.barStandard}
                onChange={(e) =>
                  updateGroupBarSettings({ barStandard: e.target.value as BarLengthStandardId })
                }
              >
                {BAR_STANDARDS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>

              {groupBar.barStandard === 'custom' && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5 }}>
                  Comp.:
                  <input
                    type="number"
                    className="input"
                    style={{ width: 82 }}
                    min={400}
                    max={6000}
                    step={100}
                    value={groupBar.customBarLengthMm}
                    onChange={(e) =>
                      updateGroupBarSettings({ customBarLengthMm: Number(e.target.value) })
                    }
                  />
                  mm
                </label>
              )}
            </>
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
              value={groupBar.barKerfMm}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0) updateGroupBarSettings({ barKerfMm: v });
              }}
            />
            mm
          </label>

          {isTTrackGroup && (() => {
            const rawTracks = collectRawTTrackLengthsMm(model);
            if (rawTracks.length === 0) return null;
            const optPlan = optimizeMixedTTrackBarCuts(rawTracks, availableTTrackLengths, groupBar.barKerfMm);
            const summary = summarizeBarCounts(optPlan.bars)
              .map((c) => `${c.qty}× ${formatCutDim(c.lengthMm, unit)}`)
              .join(' + ');
            return (
              <button
                className={`btn btn-sm ${isMixedTTrackActive ? 'active' : 'btn-primary'}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                title={`Otimização mista nas barras marcadas: ${summary} (${optPlan.efficiencyPct.toFixed(1)}% aprov.)`}
                onClick={() => {
                  if (settings.barGroupOverrides?.[group.groupKey]) {
                    const nextOverrides = { ...(settings.barGroupOverrides ?? {}) };
                    delete nextOverrides[group.groupKey];
                    onUpdateSettings({ barGroupOverrides: nextOverrides });
                  }
                  updateConfig({
                    tTrackUseMixedBars: !isMixedTTrackActive,
                    tTrackBarLengthMm: optPlan.barLengthMm
                  });
                }}
              >
                <Sparkles size={13} />
                {isMixedTTrackActive
                  ? `Otimização Mista Ativa (${optPlan.efficiencyPct.toFixed(1)}%)`
                  : `Otimizar Barras (${optPlan.efficiencyPct.toFixed(1)}%)`}
              </button>
            );
          })()}

          {!isTTrackGroup && (
            <>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 4 }}>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Faces:</span>
                <button
                  className={`btn btn-sm ${faceView === 'all' ? 'active' : ''}`}
                  onClick={() => setFaceView('all')}
                >
                  Todas (4)
                </button>
                {BAR_FACES.map((f) => (
                  <button
                    key={f.id}
                    className={`btn btn-sm ${faceView === f.id ? 'active' : ''}`}
                    onClick={() => setFaceView(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, marginLeft: 4 }}>
                <input
                  type="checkbox"
                  checked={showBarMachining}
                  onChange={(e) => setShowBarMachining(e.target.checked)}
                />
                Furos & Marcações
              </label>
            </>
          )}
        </div>

        <button
          className="btn btn-primary"
          onClick={() => printLinearCuttingPlan(projectName, allGroups, unit)}
        >
          <Printer size={13} /> {isTTrackGroup ? 'Imprimir T-Track / PDF' : 'Imprimir Barrotes / PDF'}
        </button>
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Seção / Material</span>
          <span className="kpi-value" style={{ fontSize: 15 }}>
            {formatSectionLabel(group.sectionLabel, unit)}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{group.material}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Barras Comerciais</span>
          <span className="kpi-value" style={{ color: 'var(--accent)' }}>
            {group.totalBars} un
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {(() => {
              const counts = summarizeBarCounts(group.bars);
              if (counts.length <= 1) {
                return `de ${(group.barLengthMm / 1000).toFixed(2)} m cada`;
              }
              return counts.map((c) => `${c.qty}× ${formatCutDim(c.lengthMm, unit)}`).join(' + ');
            })()}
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
        <div className="kpi-card">
          <span className="kpi-label">Encaixe dos Sarrafos</span>
          <span className="kpi-value" style={{ fontSize: 13, color: 'var(--primary)' }}>
            {JOINT_LABELS[jointType]}
          </span>
        </div>
        {!isTTrackGroup && paintGroupM2 !== undefined && (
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

      {group.unplaced.length > 0 && (
        <div
          className="card"
          style={{ borderColor: 'var(--danger)', background: 'var(--danger-bg)', color: 'var(--danger)' }}
        >
          <strong>Peças maiores que a barra comercial ({group.barLengthMm} mm):</strong>{' '}
          {group.unplaced.map((u) => `${u.label} (${u.lengthMm} mm)`).join(', ')}
        </div>
      )}

      {isTTrackGroup && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            fontSize: 11.5,
            padding: '6px 10px',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-color)',
            borderRadius: 6
          }}
        >
          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Barras disponíveis para otimizar:</span>
          {TTRACK_COMMERCIAL_LENGTHS_MM.map((lenMm) => {
            const checked = availableTTrackLengths.includes(lenMm);
            return (
              <label key={lenMm} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleTTrackAvailableLength(lenMm)}
                />
                <span>{formatCutDim(lenMm, unit)}</span>
              </label>
            );
          })}
        </div>
      )}

      {!isTTrackGroup && showBarMachining && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            fontSize: 11.5,
            padding: '5px 10px',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-color)',
            borderRadius: 6
          }}
        >
          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Marcações:</span>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={barFilters.holes}
              onChange={() => setBarFilters((p) => ({ ...p, holes: !p.holes }))}
            />
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f43f5e', display: 'inline-block' }} />
            <span>Furos (Parede, Borboleta, Pernas, Rodas)</span>
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={barFilters.joints}
              onChange={() => setBarFilters((p) => ({ ...p, joints: !p.joints }))}
            />
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#fbbf24', display: 'inline-block' }} />
            <span>Encaixes & Cavas</span>
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={barFilters.rounding}
              onChange={() => setBarFilters((p) => ({ ...p, rounding: !p.rounding }))}
            />
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f97316', display: 'inline-block' }} />
            <span>Arredondamentos</span>
          </label>
        </div>
      )}

      {/* Diagrama Barra a Barra (com todas as faces ou face selecionada) */}
      <div className="panel-scroll" style={{ padding: 0, gap: 10 }}>
        {group.bars.map((bar) => {
          const facesToShow = isTTrackGroup
            ? [{ id: 'top' as const, label: 'Trilho' }]
            : faceView === 'all'
              ? BAR_FACES
              : BAR_FACES.filter((f) => f.id === faceView);
          return (
            <div key={bar.barIndex} className="card" style={{ padding: 10, gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                <strong>
                  Barra #{bar.barIndex} ({formatCutDim(bar.barLengthMm, unit)})
                </strong>
                <div style={{ display: 'flex', gap: 8, fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                  <span style={{ color: 'var(--success)' }}>Uso: {formatCutDim(bar.usedMm, unit)} ({bar.efficiencyPct.toFixed(1)}%)</span>
                  <span style={{ color: 'var(--text-muted)' }}>Retalho: {formatCutDim(bar.wasteMm, unit)}</span>
                </div>
              </div>

              {facesToShow.map((face) => {
                let cursor = 0;

                return (
                  <div key={face.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        width: 46,
                        flexShrink: 0,
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        textAlign: 'right',
                        textTransform: 'uppercase'
                      }}
                    >
                      {face.label}
                    </span>
                    <svg
                      viewBox={`0 0 ${bar.barLengthMm} 58`}
                      style={{
                        flex: 1,
                        height: faceView === 'all' ? 46 : 52,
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
                        const hasRipCut = !isTTrackGroup && seg.widthMm != null && seg.widthMm > 0 && seg.widthMm < group.widthMm - 1;
                        const segH = hasRipCut ? Math.max(18, Math.round(48 * (seg.widthMm! / group.widthMm))) : 48;
                        const ripRemMm = hasRipCut ? Math.max(0, group.widthMm - seg.widthMm! - group.kerfMm) : 0;
                        return (
                          <g key={seg.id} transform={`translate(${x}, 5)`} style={{ cursor: 'pointer' }} onClick={() => onSelectPartKey(isSel ? null : seg.pieceKey)}>
                            <title>{`${seg.label} (${face.label}) — ${seg.lengthMm}${hasRipCut ? ` × ${seg.widthMm}` : ''} mm (${group.sectionLabel} • ${seg.module})`}</title>
                            <rect width={seg.lengthMm} height={segH} rx={4} fill={fill} stroke={isSel ? '#ffffff' : 'rgba(15,23,42,0.5)'} strokeWidth={isSel ? 5 : 2} />
                            {hasRipCut && (
                              <>
                                <rect x={0} y={segH} width={seg.lengthMm} height={48 - segH} rx={2} fill="rgba(148, 163, 184, 0.14)" stroke="rgba(148, 163, 184, 0.35)" strokeWidth={1.5} strokeDasharray="16 10" />
                                <line x1={0} y1={segH} x2={seg.lengthMm} y2={segH} stroke="#fb923c" strokeWidth={3} strokeDasharray="18 10" />
                                {showText && 48 - segH >= 14 && (
                                  <text x={seg.lengthMm / 2} y={segH + (48 - segH) / 2 + 4} textAnchor="middle" fill="#cbd5e1" fontSize={12} fontWeight={600}>
                                    Desdobro: {formatCutDim(seg.widthMm ?? 0, unit)} (sobra {formatCutBox([ripRemMm, seg.lengthMm], unit)})
                                  </text>
                                )}
                              </>
                            )}
                            <LinearSegmentMachiningSvg seg={seg} segStartMm={x} barIndex={bar.barIndex} faceId={face.id} model={model} jointType={jointType} jointLen={jointLen} showBarMachining={showBarMachining} barFilters={barFilters} onHoverFeature={setHoveredBarFeature} />
                            {showText && (
                              <>
                                <text x={seg.lengthMm / 2} y={hasRipCut ? Math.max(14, segH * 0.56) : 22} textAnchor="middle" fill="#ffffff" fontSize={hasRipCut ? 16 : 22} fontWeight={800} fontFamily="JetBrains Mono, monospace">
                                  {hasRipCut ? formatCutBox([seg.lengthMm, seg.widthMm ?? 0], unit) : formatCutDim(seg.lengthMm, unit)}
                                </text>
                                {!hasRipCut && (
                                  <text
                                    x={seg.lengthMm / 2}
                                    y={40}
                                    textAnchor="middle"
                                    fill="rgba(255,255,255,0.88)"
                                    fontSize={Math.min(14, Math.max(7.5, Math.floor((seg.lengthMm - 14) / Math.max(1, seg.label.length * 0.56))))}
                                  >
                                    {seg.label}
                                  </text>
                                )}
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
                              Sobra {formatCutDim(bar.wasteMm, unit)}
                            </text>
                          )}
                        </g>
                      )}

                      {/* Linhas de cota até os lados da madeira no hover */}
                      {hoveredBarFeature &&
                        hoveredBarFeature.barIndex === bar.barIndex &&
                        hoveredBarFeature.faceId === face.id && (() => {
                          const hb = hoveredBarFeature;
                          const dL = Math.round(hb.x1);
                          const dR = Math.round(hb.segLenMm - hb.x2);
                          const lc = '#facc15';
                          const renderBadge = (bx: number, by: number, txt: string) => {
                            const bw = Math.max(46, txt.length * 10 + 10);
                            return (
                              <g transform={`translate(${bx}, ${by})`}>
                                <rect x={-bw / 2} y={-10} width={bw} height={20} rx={4} fill="rgba(15, 23, 42, 0.94)" stroke={lc} strokeWidth={1.5} />
                                <text
                                  x={0}
                                  y={1}
                                  textAnchor="middle"
                                  dominantBaseline="middle"
                                  fill="#fef08a"
                                  fontSize={14}
                                  fontWeight={800}
                                  fontFamily="JetBrains Mono, monospace"
                                >
                                  {txt}
                                </text>
                              </g>
                            );
                          };
                          return (
                            <g transform={`translate(${hb.segStartMm}, 5)`} style={{ pointerEvents: 'none' }}>
                              {hb.x1 > 0 && (
                                <>
                                  <line x1={0} y1={hb.cy} x2={hb.x1} y2={hb.cy} stroke={lc} strokeWidth={2.5} strokeDasharray="6,4" />
                                  <line x1={0} y1={hb.cy - 10} x2={0} y2={hb.cy + 10} stroke={lc} strokeWidth={2.5} />
                                  <line x1={hb.x1} y1={hb.cy - 8} x2={hb.x1} y2={hb.cy + 8} stroke={lc} strokeWidth={2.5} />
                                  {renderBadge(hb.x1 / 2, hb.cy - 13, `${formatCutVal(dL, unit)} ${unit}`)}
                                </>
                              )}
                              {hb.x2 < hb.segLenMm && (
                                <>
                                  <line x1={hb.x2} y1={hb.cy} x2={hb.segLenMm} y2={hb.cy} stroke={lc} strokeWidth={2.5} strokeDasharray="6,4" />
                                  <line x1={hb.x2} y1={hb.cy - 8} x2={hb.x2} y2={hb.cy + 8} stroke={lc} strokeWidth={2.5} />
                                  <line x1={hb.segLenMm} y1={hb.cy - 10} x2={hb.segLenMm} y2={hb.cy + 10} stroke={lc} strokeWidth={2.5} />
                                  {renderBadge((hb.x2 + hb.segLenMm) / 2, hb.cy - 13, `${formatCutVal(dR, unit)} ${unit}`)}
                                </>
                              )}
                            </g>
                          );
                        })()}
                    </svg>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};
