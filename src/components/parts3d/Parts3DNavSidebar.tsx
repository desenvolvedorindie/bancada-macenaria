import React, { useMemo } from 'react';
import { Layers, Scissors, ShoppingCart } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { Parts3DGroupFilter, Parts3DGroupMode } from '../../types/workbench';

interface NavCategoryItem {
  id: Parts3DGroupFilter;
  icon: string;
  label: string;
  badge: string;
  count: number;
}

/**
 * Barra lateral da vista "Peças 3D" para filtrar e agrupar as peças da bancada em 3D.
 */
export const Parts3DNavSidebar: React.FC = () => {
  const {
    model,
    cutting,
    parts3dFilter,
    setParts3dFilter,
    parts3dGroupMode,
    setParts3dGroupMode,
    setViewMode
  } = useWorkbench();

  const counts = useMemo(() => {
    let sheets = 0;
    let lumber = 0;
    for (const p of model.parts) {
      if (p.kind === 'sheet') sheets += p.qty;
      else lumber += p.qty;
    }
    const tTrackPlan = cutting.linearPlans.find((lp) => lp.groupKey === 'ttrack::19x9.5');
    const ttrack = tTrackPlan
      ? tTrackPlan.bars.reduce((s, b) => s + b.segments.length, 0)
      : 0;
    const hardware = model.hardware.length;
    return {
      all: sheets + lumber + ttrack + hardware,
      sheets,
      lumber,
      ttrack,
      hardware
    };
  }, [model.parts, model.hardware, cutting.linearPlans]);

  const items: NavCategoryItem[] = [
    { id: 'all', icon: '🧩', label: 'Todas as Peças', badge: 'Geral 3D', count: counts.all },
    { id: 'sheets', icon: '🪵', label: 'Chapas', badge: 'Compensado/MDF', count: counts.sheets },
    { id: 'lumber', icon: '📏', label: 'Barrotes', badge: 'Madeira Maciça', count: counts.lumber },
    { id: 'ttrack', icon: '🔩', label: 'Trilhos T-Track', badge: '19×9,5 mm', count: counts.ttrack },
    { id: 'hardware', icon: '⚙️', label: 'Ferragens', badge: 'Itens', count: counts.hardware }
  ];

  return (
    <aside
      style={{
        width: 260,
        flexShrink: 0,
        borderRight: '1px solid var(--border-color)',
        background: 'var(--bg-surface)',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0
      }}
    >
      <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800, color: 'var(--text-main)' }}>
          <Layers size={14} color="#38bdf8" />
          <span>Peças 3D da Bancada</span>
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
          Clique em qualquer peça no 3D para inspecionar medidas e detalhes.
        </div>
      </div>

      <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          Agrupamento
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
          {(
            [
              ['module', 'Por Módulo'],
              ['material', 'Por Material']
            ] as Array<[Parts3DGroupMode, string]>
          ).map(([mode, label]) => (
            <button
              key={mode}
              className={`btn btn-sm ${parts3dGroupMode === mode ? 'active' : ''}`}
              onClick={() => setParts3dGroupMode(mode)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 10px', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', padding: '0 4px 4px' }}>
          Categorias
        </div>
        {items.map((it) => {
          const active = parts3dFilter === it.id;
          return (
            <button
              key={it.id}
              onClick={() => setParts3dFilter(it.id)}
              className={`btn ${active ? 'active' : ''}`}
              style={{
                width: '100%',
                justifyContent: 'space-between',
                padding: '7px 10px',
                fontSize: 12,
                fontWeight: active ? 700 : 600
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <span>{it.icon}</span>
                <span>{it.label}</span>
              </span>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: '1px 7px',
                  borderRadius: 999,
                  background: active ? 'rgba(255,255,255,0.2)' : 'var(--bg-input)',
                  color: active ? '#fff' : 'var(--text-muted)'
                }}
              >
                {it.count}
              </span>
            </button>
          );
        })}
      </div>

      <div style={{ padding: 12, borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <button className="btn btn-sm" style={{ justifyContent: 'center', gap: 6 }} onClick={() => setViewMode('cutting')}>
          <Scissors size={13} /> Abrir Plano de Corte
        </button>
        <button className="btn btn-sm" style={{ justifyContent: 'center', gap: 6 }} onClick={() => setViewMode('materials')}>
          <ShoppingCart size={13} /> Lista de Materiais
        </button>
      </div>
    </aside>
  );
};
