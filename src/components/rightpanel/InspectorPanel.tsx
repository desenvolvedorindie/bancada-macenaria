import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  ListChecks,
  Scale,
  Scissors,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import { SidebarResizer } from '../layout/SidebarResizer';
import { useWorkbench } from '../../context/WorkbenchContext';
import { WorkbenchGroupKey } from '../../types/workbench';
import { computeBenchMachiningSummary } from '../../utils/pieceMachining2D';

export const InspectorPanel: React.FC<{ visible: boolean }> = ({ visible }) => {
  const {
    model,
    selectedPartKey,
    setSelectedPartKey,
    setViewMode,
    explodedView,
    setExplodedView,
    showWallAndFloor,
    setShowWallAndFloor,
    showHuman,
    setShowHuman,
    showDimensions,
    setShowDimensions,
    stressMap,
    setStressMap,
    groupVisibility,
    toggleGroupVisibility,
    resetGroupVisibility
  } = useWorkbench();

  const machiningSummary = useMemo(() => computeBenchMachiningSummary(model), [model]);

  const [panelWidth, setPanelWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem('bancada_right_panel_width'));
    return Number.isFinite(saved) && saved >= 240 && saved <= 680 ? saved : 315;
  });

  useEffect(() => {
    localStorage.setItem('bancada_right_panel_width', String(panelWidth));
  }, [panelWidth]);

  if (!visible) return null;

  return (
    <aside className="ide-right-panel" style={{ width: panelWidth }}>
      <SidebarResizer
        side="right"
        width={panelWidth}
        setWidth={setPanelWidth}
        minWidth={250}
        maxWidth={680}
      />
      <div className="panel-header">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ShieldCheck size={14} /> Engenharia & Inspeção
        </span>
      </div>

      <div className="panel-scroll">
        {/* Validação Geométrica */}
        <div className="card">
          <div className="card-title">Validação de Dobra & Folgas</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {model.validations.map((v) => {
              const Icon =
                v.severity === 'error'
                  ? XCircle
                  : v.severity === 'warning'
                    ? AlertTriangle
                    : CheckCircle2;
              const cls =
                v.severity === 'error'
                  ? 'badge-err'
                  : v.severity === 'warning'
                    ? 'badge-warn'
                    : 'badge-ok';

              return (
                <div
                  key={v.code}
                  style={{
                    padding: '7px 8px',
                    borderRadius: 6,
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className={`badge ${cls}`}>
                      <Icon size={12} /> {v.title}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                    {v.detail}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Peso e Carga */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Scale size={13} /> Peso Estimado & Carga
            </span>
            <button
              className="btn"
              style={{ padding: '2px 7px', fontSize: 11 }}
              onClick={() => setViewMode('weights')}
            >
              Detalhar
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 12 }}>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Tampo:</span>{' '}
              <strong>{model.weight.topKg} kg</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Madeira:</span>{' '}
              <strong>{model.weight.lumberKg} kg</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Ferragens:</span>{' '}
              <strong>{model.weight.hardwareKg} kg</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Na parede:</span>{' '}
              <strong style={{ color: 'var(--accent)' }}>{model.weight.wallMountedKg} kg</strong>
            </div>
          </div>
          <div
            style={{
              borderTop: '1px solid var(--border-color)',
              paddingTop: 6,
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12
            }}
          >
            <span>Peso Total da Bancada:</span>
            <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>
              {model.weight.totalBenchKg} kg
            </strong>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Capacidade dos 4 rodízios: <strong>{model.weight.castersTotalCapacityKg} kg</strong> (carga útil livre:{' '}
            <strong>{Math.max(0, Math.round(model.weight.castersTotalCapacityKg - model.weight.totalBenchKg))} kg</strong>)
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Suporte na parede (6× chumbador S12): <strong>450 kg</strong> (folga:{' '}
            <strong>{Math.max(0, Math.round(450 - model.weight.wallMountedKg))} kg</strong>)
          </div>
        </div>

        {/* Controles de Visualização 3D */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Eye size={13} /> Exibição 3D
            </span>
          </div>

          <label className="toggle-row">
            <span>Vista Explodida (encaixes)</span>
            <input
              type="checkbox"
              checked={explodedView}
              onChange={(e) => setExplodedView(e.target.checked)}
            />
          </label>
          <label className="toggle-row">
            <span>Parede & Piso da Oficina</span>
            <input
              type="checkbox"
              checked={showWallAndFloor}
              onChange={(e) => setShowWallAndFloor(e.target.checked)}
            />
          </label>
          <label className="toggle-row">
            <span>Silhueta Humana (1,75 m)</span>
            <input
              type="checkbox"
              checked={showHuman}
              onChange={(e) => setShowHuman(e.target.checked)}
            />
          </label>
          <label className="toggle-row">
            <span>Cotas 3D na Cena</span>
            <input
              type="checkbox"
              checked={showDimensions}
              onChange={(e) => setShowDimensions(e.target.checked)}
            />
          </label>
          <label className="toggle-row">
            <span>Mapa de Deformidade / Esforço 3D</span>
            <input
              type="checkbox"
              checked={stressMap}
              onChange={(e) => setStressMap(e.target.checked)}
            />
          </label>
        </div>

        {/* Ocultar/Exibir Grupos da Bancada para Inspeção Interna */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Eye size={13} /> Partes da Bancada
            </span>
            {Object.values(groupVisibility).some((v) => !v) && (
              <button
                className="btn"
                style={{ padding: '2px 7px', fontSize: 11 }}
                onClick={resetGroupVisibility}
              >
                Mostrar Tudo
              </button>
            )}
          </div>
          {(
            [
              { key: 'top', label: 'Tampo Principal', show: true },
              { key: 'apron', label: 'Quadro Estrutural', show: true },
              { key: 'leftLeg', label: 'Pernas Esquerda', show: true },
              { key: 'rightLeg', label: 'Pernas Direita', show: true },
              { key: 'stretchers', label: 'Travessas Longitudinais', show: true },
              { key: 'lowerShelf', label: 'Prateleira Inferior', show: model.config.includeLowerShelf },
              { key: 'wallMount', label: 'Fixação na Parede', show: true },
              { key: 'tableSaw', label: 'Serra de Bancada', show: model.config.includeTableSaw },
              { key: 'router', label: 'Tupia Invertida', show: model.config.includeRouterTable },
              { key: 'miterSaw', label: 'Serra de Esquadria', show: model.config.includeMiterSaw }
            ] as Array<{ key: WorkbenchGroupKey; label: string; show: boolean }>
          )
            .filter((item) => item.show)
            .map((item) => (
              <label key={item.key} className="toggle-row">
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={groupVisibility[item.key]}
                  onChange={() => toggleGroupVisibility(item.key)}
                />
              </label>
            ))}
        </div>

        {/* Resumo de Furos & Usinagens */}
        <div className="card">
          <div className="card-title">
            <span>Furos & Usinagens</span>
            <span className="badge badge-info">{machiningSummary.totalCircularHoles} furos</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '3px 8px', fontSize: 11.5 }}>
            {machiningSummary.dogHoles > 0 && (
              <>
                <span style={{ color: 'var(--text-muted)' }}>Dog Holes (Ø {model.config.dogHoleDiameterMm ?? 20} mm)</span>
                <strong className="mono">{machiningSummary.dogHoles}</strong>
              </>
            )}
            <span style={{ color: 'var(--text-muted)' }}>Chumbadores Parede (Ø 12 mm)</span>
            <strong className="mono">{machiningSummary.wallAnchorHoles}</strong>
            <span style={{ color: 'var(--text-muted)' }}>Ferrolhos Longarina (Ø 15 mm)</span>
            <strong className="mono">{machiningSummary.latchBoltHoles}</strong>
            <span style={{ color: 'var(--text-muted)' }}>Rasgos Pocket Hole (36×9 mm)</span>
            <strong className="mono">{machiningSummary.pocketHoles}</strong>
            {machiningSummary.cutoutsAndTracks > 0 && (
              <>
                <span style={{ color: 'var(--text-muted)' }}>Recortes & Canais T-Track</span>
                <strong className="mono">{machiningSummary.cutoutsAndTracks}</strong>
              </>
            )}
          </div>
        </div>

        {/* Mini Lista de Peças */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <ListChecks size={13} /> Peças ({model.parts.reduce((a, p) => a + p.qty, 0)})
            </span>
            <button
              className="btn"
              style={{ padding: '2px 7px', fontSize: 11 }}
              onClick={() => setViewMode('cutting')}
            >
              <Scissors size={11} /> Plano de Corte
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {model.parts.map((part) => {
              const active = selectedPartKey === part.key;
              return (
                <button
                  key={part.key}
                  className={`btn ${active ? 'active' : ''}`}
                  style={{
                    justifyContent: 'space-between',
                    textAlign: 'left',
                    padding: '5px 8px',
                    fontSize: 11.5
                  }}
                  onClick={() => setSelectedPartKey(active ? null : part.key)}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {part.qty}× {part.label}
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, opacity: 0.85 }}>
                    {part.lengthMm}mm
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
