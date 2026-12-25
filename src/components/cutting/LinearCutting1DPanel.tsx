import React, { useMemo } from 'react';
import { Printer } from 'lucide-react';
import { BAR_STANDARDS } from '../../data/catalogs';
import { useWorkbench } from '../../context/WorkbenchContext';
import { BarGroupOverride, BarLengthStandardId, CuttingSettings, RailJointType } from '../../types/workbench';
import { resolveBarSettingsForGroup } from '../../utils/cuttingGroups';
import { LinearCuttingGroupResult } from '../../utils/cuttingOptimizer1D';
import { printLinearCuttingPlan } from '../../utils/printPlans';

const JOINT_LABELS: Record<RailJointType, string> = {
  meia_madeira: 'Meia-Madeira (Cava)',
  mortise_tenon: 'Mortise e Tenon',
  dovetail: 'Dovetail (Rabo de Andorinha)',
  espiga: 'Espiga',
  macho_femea: 'Macho e Fêmea'
};

const JOINT_KEYS = new Set([
  'stretcher_long',
  'leg_left_top_rail',
  'leg_right_top_rail',
  'leg_left',
  'leg_right'
]);

type BarFace = 'front' | 'back' | 'top' | 'bottom';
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
  const { model } = useWorkbench();
  const jointType: RailJointType = model.config.railJointType ?? 'meia_madeira';
  const jointLen = Math.min(45, Math.max(24, model.dims.railT));
  const [faceView, setFaceView] = React.useState<'all' | BarFace>('all');
  const [showBarMachining, setShowBarMachining] = React.useState(true);
  const [barFilters, setBarFilters] = React.useState({
    holes: true,
    joints: true,
    rounding: true
  });
  const [hoveredBarFeature, setHoveredBarFeature] = React.useState<{
    barIndex: number;
    faceId: BarFace;
    segStartMm: number;
    segLenMm: number;
    x1: number;
    x2: number;
    cy: number;
  } | null>(null);
  const isTTrackGroup = group.groupKey.startsWith('ttrack::');
  const groupBar = useMemo(
    () => resolveBarSettingsForGroup(settings, group.groupKey),
    [settings, group.groupKey]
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
          onClick={() => printLinearCuttingPlan(projectName, allGroups)}
        >
          <Printer size={13} /> {isTTrackGroup ? 'Imprimir T-Track / PDF' : 'Imprimir Barrotes / PDF'}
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
        <div className="kpi-card">
          <span className="kpi-label">Encaixe dos Sarrafos</span>
          <span className="kpi-value" style={{ fontSize: 13, color: 'var(--primary)' }}>
            {JOINT_LABELS[jointType]}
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
                  Barra #{bar.barIndex} ({bar.barLengthMm} mm)
                </strong>
                <div style={{ display: 'flex', gap: 8, fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                  <span style={{ color: 'var(--success)' }}>Uso: {bar.usedMm} mm ({bar.efficiencyPct.toFixed(1)}%)</span>
                  <span style={{ color: 'var(--text-muted)' }}>Retalho: {bar.wasteMm} mm</span>
                </div>
              </div>

              {facesToShow.map((face) => {
                let cursor = 0;
                const isSideFace = face.id === 'front' || face.id === 'back';
                const isOuterFace = face.id === 'front';
                const isInnerFace = face.id === 'back';
                const isTopOrBot = face.id === 'top' || face.id === 'bottom';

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
                        const hoverProps = (x1: number, x2: number, cy = 24) => ({
                          style: { cursor: 'help' as const },
                          onPointerMove: (e: React.PointerEvent) => {
                            e.stopPropagation();
                            setHoveredBarFeature({
                              barIndex: bar.barIndex,
                              faceId: face.id,
                              segStartMm: x,
                              segLenMm: seg.lengthMm,
                              x1,
                              x2,
                              cy
                            });
                          },
                          onPointerLeave: () => setHoveredBarFeature(null)
                        });
                        return (
                          <g
                            key={seg.id}
                            transform={`translate(${x}, 5)`}
                            style={{ cursor: 'pointer' }}
                            onClick={() => onSelectPartKey(isSel ? null : seg.pieceKey)}
                          >
                            <title>{`${seg.label} (${face.label}) — ${seg.lengthMm} mm (${group.sectionLabel} • ${seg.module})`}</title>
                            <rect
                              width={seg.lengthMm}
                              height={48}
                              rx={4}
                              fill={fill}
                              stroke={isSel ? '#ffffff' : 'rgba(15,23,42,0.5)'}
                              strokeWidth={isSel ? 5 : 2}
                            />

                            {/* Barrote de Parede: arredondamento + 6 furos Ø 12 mm nas faces Frente/Trás */}
                            {showBarMachining &&
                              seg.pieceKey === 'wall_ledger' &&
                              seg.lengthMm >= 80 &&
                              isSideFace && (
                                <g>
                                  {barFilters.rounding && (
                                    <>
                                      <path
                                        d={`M 0,48 L 0,34 A 14,14 0 0,0 14,48 Z`}
                                        fill="rgba(249, 115, 22, 0.38)"
                                        stroke="#f97316"
                                        strokeWidth={2}
                                        {...hoverProps(0, 14, 41)}
                                      >
                                        <title>Arredondamento Inferior Esquerdo — Raio R 25 mm</title>
                                      </path>
                                      <path
                                        d={`M ${seg.lengthMm},48 L ${seg.lengthMm - 14},48 A 14,14 0 0,0 ${seg.lengthMm},34 Z`}
                                        fill="rgba(249, 115, 22, 0.38)"
                                        stroke="#f97316"
                                        strokeWidth={2}
                                        {...hoverProps(seg.lengthMm - 14, seg.lengthMm, 41)}
                                      >
                                        <title>Arredondamento Inferior Direito — Raio R 25 mm</title>
                                      </path>
                                    </>
                                  )}
                                  {barFilters.holes &&
                                    [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42].map((frac, fi) => {
                                      const hx = seg.lengthMm * (0.5 + frac);
                                      return (
                                        <circle
                                          key={fi}
                                          cx={hx}
                                          cy={24}
                                          r={6}
                                          fill="#0f172a"
                                          stroke="#f43f5e"
                                          strokeWidth={2}
                                          {...hoverProps(hx, hx, 24)}
                                        >
                                          <title>{`Furo Chumbador Parede Ø 12 mm (Esq=${Math.round(hx)} mm • Dir=${Math.round(seg.lengthMm - hx)} mm)`}</title>
                                        </circle>
                                      );
                                    })}
                                </g>
                              )}

                            {/* Travessa Longitudinal: furos Ø 8 mm borboleta nas faces Topo/Base */}
                            {showBarMachining &&
                              barFilters.holes &&
                              seg.pieceKey === 'stretcher_long' &&
                              model.config.includeLowerShelf &&
                              isTopOrBot && (
                                <g>
                                  {[-1, 1].map((sx, bi) => {
                                    const wingX = seg.lengthMm / 2 + sx * (model.dims.lowerShelfLength * 0.28);
                                    return (
                                      <circle
                                        key={bi}
                                        cx={wingX}
                                        cy={24}
                                        r={4.5}
                                        fill="#0f172a"
                                        stroke="#f43f5e"
                                        strokeWidth={2}
                                        {...hoverProps(wingX, wingX, 24)}
                                      >
                                        <title>{`Furo Parafuso + Borboleta Ø 8 mm (Esq=${Math.round(wingX)} mm • Dir=${Math.round(seg.lengthMm - wingX)} mm)`}</title>
                                      </circle>
                                    );
                                  })}
                                </g>
                              )}

                            {/* Pernas: Frente (externa) = furos escareados Ø 13 mm; Trás (interna) = furos passantes + encaixes */}
                            {showBarMachining &&
                              barFilters.holes &&
                              (seg.pieceKey === 'leg_left' || seg.pieceKey === 'leg_right') &&
                              isSideFace && (
                                <g>
                                  {(() => {
                                    const legH = Math.max(100, model.dims.woodLegLength);
                                    const distFromBot = Math.max(
                                      60,
                                      model.config.stretcherHeightFromFloorMm -
                                        (model.config.flipCasters ? 0 : model.dims.casterHeightMm)
                                    );
                                    const fx = Math.max(30, Math.min(seg.lengthMm - 30, seg.lengthMm * (1 - distFromBot / legH)));
                                    return [-8, 8].map((dy, fi) => (
                                      <circle
                                        key={fi}
                                        cx={fx}
                                        cy={24 + dy}
                                        r={isOuterFace ? 6 : 3.5}
                                        fill="#0f172a"
                                        stroke="#f43f5e"
                                        strokeWidth={1.8}
                                        {...hoverProps(fx, fx, 24 + dy)}
                                      >
                                        <title>
                                          {isOuterFace
                                            ? `Furo Escareado Externo Ø 13 mm (Topo=${Math.round(fx)} mm • Base=${Math.round(seg.lengthMm - fx)} mm)`
                                            : `Furo Passante Interno Ø 5,6 mm (Topo=${Math.round(fx)} mm • Base=${Math.round(seg.lengthMm - fx)} mm)`}
                                        </title>
                                      </circle>
                                    ));
                                  })()}
                                </g>
                              )}

                            {/* Pernas na face Base: 4 furos de fixação do rodízio */}
                            {showBarMachining &&
                              barFilters.holes &&
                              (seg.pieceKey === 'leg_left' || seg.pieceKey === 'leg_right') &&
                              face.id === 'bottom' &&
                              !model.config.flipCasters && (
                                <g>
                                  {[12, 36].map((cy, ri) =>
                                    [seg.lengthMm - 34, seg.lengthMm - 14].map((cx, ci) => (
                                      <circle
                                        key={`${ri}-${ci}`}
                                        cx={cx}
                                        cy={cy}
                                        r={3}
                                        fill="#0f172a"
                                        stroke="#f43f5e"
                                        strokeWidth={1.5}
                                        {...hoverProps(cx, cx, cy)}
                                      >
                                        <title>Furo Fixação Rodízio (Base da Perna)</title>
                                      </circle>
                                    ))
                                  )}
                                </g>
                              )}

                            {/* Barrote dos Rodízios Retráteis: 8 furos das rodas no Topo + furos das dobradiças externas */}
                            {showBarMachining &&
                              barFilters.holes &&
                              seg.pieceKey === 'caster_flip_bar' &&
                              face.id === 'top' && (
                                <g>
                                  {[55, 85, seg.lengthMm - 85, seg.lengthMm - 55].map((cx, ci) =>
                                    [14, 34].map((cy, ri) => (
                                      <circle
                                        key={`${ci}-${ri}`}
                                        cx={cx}
                                        cy={cy}
                                        r={3}
                                        fill="#0f172a"
                                        stroke="#f43f5e"
                                        strokeWidth={1.5}
                                        {...hoverProps(cx, cx, cy)}
                                      >
                                        <title>{`Furo Fixação Rodízio Ø 6 mm (X=${Math.round(cx)} mm)`}</title>
                                      </circle>
                                    ))
                                  )}
                                </g>
                              )}
                            {showBarMachining &&
                              barFilters.holes &&
                              seg.pieceKey === 'caster_flip_bar' &&
                              isSideFace && (
                                <g>
                                  {[28, 48, seg.lengthMm - 48, seg.lengthMm - 28].map((cx, ci) => (
                                    <circle
                                      key={ci}
                                      cx={cx}
                                      cy={24}
                                      r={2.5}
                                      fill="#0f172a"
                                      stroke="#38bdf8"
                                      strokeWidth={1.5}
                                      {...hoverProps(cx, cx, 24)}
                                    >
                                      <title>{`Furo Dobradiça Externa 4" (X=${Math.round(cx)} mm)`}</title>
                                    </circle>
                                  ))}
                                </g>
                              )}

                            {/* Calço do Trinco Ferrolho (110 mm): furos de fixação do ferrolho na face Frente */}
                            {showBarMachining &&
                              barFilters.holes &&
                              seg.pieceKey === 'wall_latch_block' &&
                              face.id === 'front' && (
                                <g>
                                  {[seg.lengthMm * 0.25, seg.lengthMm * 0.75].map((cx, ci) =>
                                    [14, 34].map((cy, ri) => (
                                      <circle
                                        key={`${ci}-${ri}`}
                                        cx={cx}
                                        cy={cy}
                                        r={2.5}
                                        fill="#0f172a"
                                        stroke="#f43f5e"
                                        strokeWidth={1.5}
                                        {...hoverProps(cx, cx, cy)}
                                      >
                                        <title>Furo Fixação Trinco Ferrolho 4"</title>
                                      </circle>
                                    ))
                                  )}
                                </g>
                              )}

                            {/* Sarrafo Inferior da Base: 2 furos Ø 8 mm da porca borboleta nas faces Topo/Base */}
                            {showBarMachining &&
                              barFilters.holes &&
                              (seg.pieceKey === 'leg_left_top_rail' || seg.pieceKey === 'leg_right_top_rail') &&
                              model.config.includeLowerShelf &&
                              model.config.includeBottomShelf &&
                              isTopOrBot && (
                                <g>
                                  {[0.28, 0.72].map((frac, bi) => {
                                    const bx = seg.lengthMm * frac;
                                    return (
                                      <circle
                                        key={bi}
                                        cx={bx}
                                        cy={24}
                                        r={4.5}
                                        fill="#0f172a"
                                        stroke="#f43f5e"
                                        strokeWidth={2}
                                        {...hoverProps(bx, bx, 24)}
                                      >
                                        <title>{`Furo Parafuso + Borboleta Ø 8 mm (X=${Math.round(bx)} mm)`}</title>
                                      </circle>
                                    );
                                  })}
                                </g>
                              )}

                            {/* Sarrafos da Prateleira: cavas meia-madeira (Frente/Trás = meia altura; Topo = largura total) */}
                            {showBarMachining &&
                              barFilters.joints &&
                              (seg.pieceKey === 'leg_left_rail' || seg.pieceKey === 'leg_right_rail') &&
                              (isSideFace || face.id === 'top') && (
                                <g>
                                  {(model.config.stretcherCount === 2 ? [0.28, 0.72] : [0.5]).map((frac, ci) => {
                                    const nw = Math.min(model.dims.strT, seg.lengthMm * 0.12);
                                    const nx = seg.lengthMm * frac - nw / 2;
                                    return (
                                      <rect
                                        key={ci}
                                        x={nx}
                                        y={0}
                                        width={nw}
                                        height={face.id === 'top' ? 48 : 24}
                                        fill="rgba(15, 23, 42, 0.72)"
                                        stroke="#fbbf24"
                                        strokeWidth={2}
                                        {...hoverProps(nx, nx + nw, 24)}
                                      >
                                        <title>{`Cava Meia-Madeira p/ Travessa (${model.dims.strT}×${Math.round(model.dims.railH / 2)} mm)`}</title>
                                      </rect>
                                    );
                                  })}
                                </g>
                              )}

                            {/* Desenho técnico do encaixe na peça do barrote */}
                            {showBarMachining && barFilters.joints && JOINT_KEYS.has(seg.pieceKey) && seg.lengthMm >= jointLen * 3 && (() => {
                              const jStroke = '#fbbf24';
                              const jFill = 'rgba(15, 23, 42, 0.72)';
                              const isRailWithEndJoint =
                                seg.pieceKey === 'leg_left_top_rail' ||
                                seg.pieceKey === 'leg_right_top_rail';
                              const isStretcher = seg.pieceKey === 'stretcher_long';
                              const jw = Math.min(jointLen, seg.lengthMm * 0.12);

                              if (seg.pieceKey === 'leg_left' || seg.pieceKey === 'leg_right') {
                                if (!isInnerFace) return null;
                                const mx = seg.lengthMm - jw / 2;
                                return (
                                  <rect
                                    x={mx - jw / 2}
                                    y={14}
                                    width={jw}
                                    height={20}
                                    fill={jFill}
                                    stroke={jStroke}
                                    strokeWidth={2}
                                    {...hoverProps(mx - jw / 2, mx + jw / 2, 24)}
                                  >
                                    <title>{`Encaixe ${JOINT_LABELS[jointType]} p/ Sarrafo da Base`}</title>
                                  </rect>
                                );
                              }

                              const drawEndJoint = (atRight: boolean) => {
                                const x0 = atRight ? seg.lengthMm - jw : 0;
                                if (jointType === 'meia_madeira') {
                                  return (
                                    <rect
                                      x={x0}
                                      y={isTopOrBot ? 0 : atRight ? 24 : 0}
                                      width={jw}
                                      height={isTopOrBot ? 48 : 24}
                                      fill={jFill}
                                      stroke={jStroke}
                                      strokeWidth={2}
                                      strokeDasharray="4,3"
                                    />
                                  );
                                }
                                if (jointType === 'mortise_tenon') {
                                  return (
                                    <g>
                                      <rect x={x0} y={0} width={jw} height={14} fill={jFill} stroke={jStroke} strokeWidth={1.5} />
                                      <rect x={x0} y={34} width={jw} height={14} fill={jFill} stroke={jStroke} strokeWidth={1.5} />
                                    </g>
                                  );
                                }
                                if (jointType === 'dovetail') {
                                  const pts = atRight
                                    ? `${x0},12 ${seg.lengthMm},6 ${seg.lengthMm},42 ${x0},36`
                                    : `${jw},12 0,6 0,42 ${jw},36`;
                                  return (
                                    <polygon
                                      points={pts}
                                      fill="rgba(251, 191, 36, 0.25)"
                                      stroke={jStroke}
                                      strokeWidth={2}
                                    />
                                  );
                                }
                                if (jointType === 'espiga') {
                                  const cx = atRight ? seg.lengthMm - jw / 2 : jw / 2;
                                  return (
                                    <g>
                                      <rect x={x0} y={16} width={jw} height={16} fill="rgba(251, 191, 36, 0.28)" stroke={jStroke} strokeWidth={2} />
                                      {isSideFace && (
                                        <circle cx={cx} cy={24} r={4.5} fill="#0f172a" stroke={jStroke} strokeWidth={1.8} />
                                      )}
                                    </g>
                                  );
                                }
                                return atRight ? (
                                  <rect x={x0} y={15} width={jw} height={18} fill={jFill} stroke={jStroke} strokeWidth={2} />
                                ) : (
                                  <rect x={x0} y={15} width={jw} height={18} fill="rgba(251, 191, 36, 0.35)" stroke={jStroke} strokeWidth={2} />
                                );
                              };

                              const hingeAbsXMm = model.dims.frameL / 2 - model.dims.apronT - model.dims.legW;
                              const notchCenterXMm = Math.max(80, hingeAbsXMm + model.dims.legW / 2);
                              const nw = Math.min(model.dims.railT, seg.lengthMm * 0.12);
                              return (
                                <g>
                                  {isRailWithEndJoint && drawEndJoint(false)}
                                  {isRailWithEndJoint && drawEndJoint(true)}
                                  {isStretcher &&
                                    (isSideFace || face.id === 'bottom') &&
                                    [-1, 1].map((sx, ci) => {
                                      const cx = seg.lengthMm / 2 + sx * notchCenterXMm;
                                      return (
                                        <rect
                                          key={ci}
                                          x={cx - nw / 2}
                                          y={face.id === 'bottom' ? 0 : 24}
                                          width={nw}
                                          height={face.id === 'bottom' ? 48 : 24}
                                          fill={jFill}
                                          stroke={jStroke}
                                          strokeWidth={2}
                                          {...hoverProps(cx - nw / 2, cx + nw / 2, 24)}
                                        >
                                          <title>{`Cava Meia-Madeira (${model.dims.railT}×${Math.round(model.dims.strH / 2)} mm • Esq=${Math.round(cx)} mm • Dir=${Math.round(seg.lengthMm - cx)} mm)`}</title>
                                        </rect>
                                      );
                                    })}
                                </g>
                              );
                            })()}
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
                                  {renderBadge(hb.x1 / 2, hb.cy - 13, `${dL} mm`)}
                                </>
                              )}
                              {hb.x2 < hb.segLenMm && (
                                <>
                                  <line x1={hb.x2} y1={hb.cy} x2={hb.segLenMm} y2={hb.cy} stroke={lc} strokeWidth={2.5} strokeDasharray="6,4" />
                                  <line x1={hb.x2} y1={hb.cy - 8} x2={hb.x2} y2={hb.cy + 8} stroke={lc} strokeWidth={2.5} />
                                  <line x1={hb.segLenMm} y1={hb.cy - 10} x2={hb.segLenMm} y2={hb.cy + 10} stroke={lc} strokeWidth={2.5} />
                                  {renderBadge((hb.x2 + hb.segLenMm) / 2, hb.cy - 13, `${dR} mm`)}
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
