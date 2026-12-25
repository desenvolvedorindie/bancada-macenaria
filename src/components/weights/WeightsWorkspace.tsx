import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Printer, Scale, Search, ShieldAlert } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { printWeightReport } from '../../utils/printPlans';
import { computeWeightAnalysis, WeightPlacement } from '../../utils/weightAnalysis';

type PlacementFilter = 'all' | WeightPlacement;

const PLACEMENT_FILTERS: Array<{ id: PlacementFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'wall_folded', label: 'Sobe p/ Parede' },
  { id: 'bench_removable', label: 'Removível' },
  { id: 'wall_fixed', label: 'Fixo na Parede' }
];

export const WeightsWorkspace: React.FC = () => {
  const { currentProject, model } = useWorkbench();
  const [simulatedWorkLoadKg, setSimulatedWorkLoadKg] = useState<number>(80);
  const [placementFilter, setPlacementFilter] = useState<PlacementFilter>('all');
  const [search, setSearch] = useState('');

  const report = useMemo(
    () => computeWeightAnalysis(model, simulatedWorkLoadKg),
    [model, simulatedWorkLoadKg]
  );

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return report.entries.filter((e) => {
      if (placementFilter !== 'all' && e.placement !== placementFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.module.toLowerCase().includes(q) ||
        e.material.toLowerCase().includes(q) ||
        e.spec.toLowerCase().includes(q)
      );
    });
  }, [report.entries, placementFilter, search]);

  const ergonomicsBadge =
    report.liftErgonomics === 'light'
      ? { cls: 'badge-ok', label: 'Leve (1 pessoa)' }
      : report.liftErgonomics === 'moderate'
        ? { cls: 'badge-warn', label: 'Moderado (1 pessoa)' }
        : { cls: 'badge-err', label: 'Pesado (recom. 2 pessoas)' };

  const casterBarColor =
    report.casterStatus === 'overload'
      ? 'var(--danger)'
      : report.casterStatus === 'warning'
        ? 'var(--accent)'
        : 'var(--success)';

  const placementBadge = (p: WeightPlacement) => {
    if (p === 'wall_folded') return <span className="badge badge-info">Sobe p/ Parede</span>;
    if (p === 'bench_removable') return <span className="badge badge-warn">Removível</span>;
    return <span className="badge">Fixo na Parede</span>;
  };

  return (
    <div
      className="planar-workspace"
      style={{ flexDirection: 'column', padding: 16, gap: 12, overflow: 'auto' }}
    >
      {/* KPIs Principais */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Peso Total da Bancada</span>
          <span className="kpi-value" style={{ color: 'var(--primary)' }}>
            {report.totalBenchKg.toFixed(1)} kg
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {report.removableKg > 0
              ? `Inclui ${report.removableKg.toFixed(1)} kg da prateleira removível`
              : 'Estrutura + tampo + rodízios e ferragens'}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Peso Pendurado na Parede</span>
          <span className="kpi-value" style={{ color: 'var(--accent)' }}>
            {report.wallMountedKg.toFixed(1)} kg
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            ~{report.shearPerBoltKg.toFixed(1)} kg/un ({report.wallLedgerBolts} no barrote • suportam até{' '}
            <strong
              style={{
                color:
                  report.wallBoltStatus === 'overload'
                    ? 'var(--danger)'
                    : report.wallBoltStatus === 'warning'
                      ? 'var(--accent)'
                      : 'var(--success)'
              }}
            >
              {report.wallLedgerTotalCapacityKg} kg
            </strong>
            )
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Esforço p/ Bascular</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="kpi-value">~{report.liftEffortWithStretchersKgf.toFixed(1)} kgf</span>
            <span className={`badge ${ergonomicsBadge.cls}`}>{ergonomicsBadge.label}</span>
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Sem travessa(s): ~{report.liftEffortWithoutStretchersKgf.toFixed(1)} kgf na borda frontal
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Capacidade 4 Rodízios</span>
          <span
            className="kpi-value"
            style={{ color: report.casterStatus === 'overload' ? 'var(--danger)' : 'var(--success)' }}
          >
            {report.castersTotalCapacityKg} kg
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Carga útil livre: {Math.max(0, Math.round(report.castersTotalCapacityKg - report.totalBenchKg))} kg
          </span>
        </div>
      </div>

      {/* Meio: Distribuição por Módulo + Simulador de Carga & Segurança */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 12
        }}
      >
        {/* Distribuição por Módulo */}
        <div className="card" style={{ background: 'var(--bg-elevated)', padding: 14 }}>
          <div className="card-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Scale size={13} /> Distribuição de Peso por Módulo
            </span>
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>
              {report.totalBenchKg.toFixed(1)} kg
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 9, marginTop: 4 }}>
            {report.byModule.map((m) => (
              <div key={m.module} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ fontWeight: 600 }}>
                    {m.module}{' '}
                    <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                      ({m.itemCount} un)
                    </span>
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                    {m.weightKg.toFixed(1)} kg{' '}
                    <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                      ({m.sharePct.toFixed(1)}%)
                    </span>
                  </span>
                </div>
                <div
                  style={{
                    height: 8,
                    borderRadius: 999,
                    background: 'var(--bg-input)',
                    overflow: 'hidden',
                    border: '1px solid var(--border-color)'
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, m.sharePct)}%`,
                      height: '100%',
                      background: m.color,
                      borderRadius: 999
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Simulador de Carga Útil & Segurança */}
        <div className="card" style={{ background: 'var(--bg-elevated)', padding: 14, gap: 12 }}>
          <div className="card-title">
            <span>Simulador de Carga Útil & Segurança</span>
            {report.casterStatus === 'overload' ? (
              <span className="badge badge-err">
                <ShieldAlert size={12} /> Sobrecarga nos Rodízios
              </span>
            ) : report.casterStatus === 'warning' ? (
              <span className="badge badge-warn">
                <AlertTriangle size={12} /> Próximo do Limite
              </span>
            ) : (
              <span className="badge badge-ok">
                <CheckCircle2 size={12} /> Dentro da Folga Segura
              </span>
            )}
          </div>

          <div className="field-row">
            <div className="field-label">
              <span>Carga simulada sobre a bancada (peças, morsa, ferramentas)</span>
              <span className="field-value">{simulatedWorkLoadKg} kg</span>
            </div>
            <input
              type="range"
              min={0}
              max={500}
              step={10}
              value={simulatedWorkLoadKg}
              onChange={(e) => setSimulatedWorkLoadKg(Number(e.target.value))}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <span>
                Carga total nos 4 rodízios: <strong>{report.totalLoadedKg.toFixed(1)} kg</strong> (
                {report.loadPerCasterKg.toFixed(1)} kg / rodízio)
              </span>
              <strong style={{ fontFamily: 'var(--font-mono)', color: casterBarColor }}>
                {report.casterUtilizationPct.toFixed(0)}%
              </strong>
            </div>
            <div
              style={{
                height: 10,
                borderRadius: 999,
                background: 'var(--bg-input)',
                overflow: 'hidden',
                border: '1px solid var(--border-color)'
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, report.casterUtilizationPct)}%`,
                  height: '100%',
                  background: casterBarColor,
                  transition: 'width 0.15s ease'
                }}
              />
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              {report.remainingPayloadKg >= 0
                ? `Folga estrutural restante nos rodízios: +${report.remainingPayloadKg.toFixed(1)} kg.`
                : `Excede a capacidade dos rodízios em ${Math.abs(report.remainingPayloadKg).toFixed(1)} kg! Troque para rodízios 4" ou 5" na aba 3D.`}
            </div>
          </div>

          <div
            style={{
              padding: '9px 10px',
              borderRadius: 8,
              background: 'var(--bg-input)',
              border: '1px solid var(--border-color)',
              fontSize: 11.5,
              color: 'var(--text-secondary)',
              lineHeight: 1.5
            }}
          >
            <strong>Fixação na Parede:</strong> barrote + batente + trincos pesam{' '}
            <strong>{report.wallFixedKg.toFixed(1)} kg</strong> (fixos na alvenaria). Quando
            dobrada, a bancada transfere <strong>{report.wallMountedKg.toFixed(1)} kg</strong> ao
            barrote ({report.shearPerBoltKg.toFixed(1)} kg por chumbador). Os{' '}
            <strong>{report.wallLedgerBolts} parafusos 10 × 100 mm + bucha S12</strong> suportam
            até{' '}
            <strong>
              {report.wallLedgerTotalCapacityKg} kg
            </strong>{' '}
            ({report.wallBoltCapacityEachKg} kg/un em alvenaria • uso de{' '}
            <strong>{report.wallBoltUtilizationPct.toFixed(0)}%</strong> • folga de{' '}
            <strong>{Math.max(0, Math.round(report.wallLedgerTotalCapacityKg - report.wallMountedKg))} kg</strong>
            ).
          </div>
        </div>
      </div>

      {/* Tabela Detalhada Peça por Peça */}
      <div
        className="card"
        style={{
          background: 'var(--bg-elevated)',
          padding: 12,
          flex: 1,
          minHeight: 260,
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            <div style={{ position: 'relative', width: 220 }}>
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
                placeholder="Buscar peça ou módulo..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {PLACEMENT_FILTERS.map((f) => (
              <button
                key={f.id}
                className={`btn ${placementFilter === f.id ? 'active' : ''}`}
                style={{ padding: '4px 8px', fontSize: 11.5 }}
                onClick={() => setPlacementFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            className="btn btn-primary"
            onClick={() => printWeightReport(currentProject.name, report)}
          >
            <Printer size={13} /> Imprimir Relatório / PDF
          </button>
        </div>

        <div style={{ flex: 1, overflow: 'auto', marginTop: 6 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Peça / Componente</th>
                <th>Módulo</th>
                <th>Material (Densidade)</th>
                <th>Dimensões / Espec.</th>
                <th style={{ width: 70 }}>Qtd</th>
                <th style={{ width: 95 }}>Peso Unit.</th>
                <th style={{ width: 95 }}>Peso Total</th>
                <th style={{ width: 70 }}>%</th>
                <th style={{ width: 125 }}>Destino</th>
              </tr>
            </thead>
            <tbody>
              {filteredEntries.map((e) => (
                <tr key={e.id}>
                  <td style={{ fontWeight: 700 }}>{e.name}</td>
                  <td>{e.module}</td>
                  <td style={{ color: 'var(--text-muted)' }}>
                    {e.material}{' '}
                    <span style={{ fontSize: 11 }}>({e.densityLabel})</span>
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>{e.spec}</td>
                  <td style={{ fontFamily: 'var(--font-mono)' }}>
                    {e.qty} {e.unit}
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)' }}>{e.unitWeightKg.toFixed(2)} kg</td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--primary)' }}>
                    {e.totalWeightKg.toFixed(2)} kg
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)' }}>
                    {e.placement === 'wall_fixed' ? '—' : `${e.sharePct.toFixed(1)}%`}
                  </td>
                  <td>{placementBadge(e.placement)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
