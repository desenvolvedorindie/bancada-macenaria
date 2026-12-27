import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, Search, Wrench } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { getUrlParam, setUrlParams } from '../../utils/urlState';
import { buildToolsCatalog, TOOL_CATEGORIES, ToolCategory } from './toolsCatalog';

const STORAGE_KEY = 'bancada_studio_owned_tools_v1';

export const ToolsWorkspace: React.FC = () => {
  const { currentProject, model } = useWorkbench();
  const cfg = currentProject.config;
  const { dims } = model;

  const [categoryFilter, setCategoryFilter] = useState<'Todas' | ToolCategory>(() => {
    const c = getUrlParam('toolCat');
    return c && TOOL_CATEGORIES.includes(c as 'Todas' | ToolCategory)
      ? (c as 'Todas' | ToolCategory)
      : 'Todas';
  });

  useEffect(() => {
    setUrlParams({ toolCat: categoryFilter });
  }, [categoryFilter]);
  const [search, setSearch] = useState('');
  const [ownedIds, setOwnedIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ownedIds));
    } catch {
      // ignora erro de cota
    }
  }, [ownedIds]);

  const tools = useMemo(() => buildToolsCatalog(cfg, dims), [cfg, dims]);

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tools.filter((t) => {
      if (categoryFilter !== 'Todas' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.spec.toLowerCase().includes(q) ||
        t.usedIn.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [tools, categoryFilter, search]);

  const ownedCount = tools.filter((t) => ownedIds[t.id]).length;
  const missingCount = tools.length - ownedCount;

  const toggleOwned = (id: string) => {
    setOwnedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div
      className="planar-workspace"
      style={{ flexDirection: 'column', padding: 16, gap: 12, overflow: 'auto' }}
    >
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Ferramentas do Projeto</span>
          <span className="kpi-value" style={{ color: 'var(--primary)' }}>
            {tools.length} itens
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Lista completa para corte, furação e montagem
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Já Tenho</span>
          <span className="kpi-value" style={{ color: 'var(--success)' }}>
            {ownedCount}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {tools.length > 0 ? `${Math.round((ownedCount / tools.length) * 100)}% do checklist` : '0%'}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Faltam / Providenciar</span>
          <span
            className="kpi-value"
            style={{ color: missingCount > 0 ? 'var(--accent)' : 'var(--success)' }}
          >
            {missingCount}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {missingCount > 0 ? 'Itens pendentes para compra/empréstimo' : 'Tudo pronto para montar'}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Opcionais Ativos</span>
          <span className="kpi-value" style={{ fontSize: 13, lineHeight: 1.35 }}>
            {[
              cfg.includeDogHoles ? `Dog Holes Ø${cfg.dogHoleDiameterMm ?? 20}` : null,
              cfg.includeTTrack ? 'T-Track' : null,
              cfg.includeTableSaw ? 'GTS 254' : null,
              cfg.includeRouterTable ? 'RT0700' : null,
              cfg.includeMiterSaw ? 'Esquadria 254' : null
            ]
              .filter(Boolean)
              .join(' • ') || 'Estrutura Base'}
          </span>
        </div>
      </div>

      <div className="card" style={{ padding: 14 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <Wrench size={16} color="var(--accent)" />
            <span>Lista de Ferramentas para Montagem Completa</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {TOOL_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  className={`btn btn-sm ${categoryFilter === cat ? 'btn-primary' : ''}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: 'var(--bg-0)',
                border: '1px solid var(--border)',
                borderRadius: 6,
                padding: '4px 8px'
              }}
            >
              <Search size={13} color="var(--text-muted)" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar ferramenta..."
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--text)',
                  fontSize: '0.78rem',
                  width: 150
                }}
              />
            </div>
          </div>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 70 }}>Tenho</th>
              <th>Ferramenta</th>
              <th>Categoria</th>
              <th>Especificação</th>
              <th>Onde é Usada</th>
            </tr>
          </thead>
          <tbody>
            {filteredTools.map((tool) => {
              const owned = Boolean(ownedIds[tool.id]);
              return (
                <tr
                  key={tool.id}
                  onClick={() => toggleOwned(tool.id)}
                  style={{
                    cursor: 'pointer',
                    opacity: owned ? 0.65 : 1
                  }}
                >
                  <td>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleOwned(tool.id);
                      }}
                      title={owned ? 'Marcar como pendente' : 'Marcar como já tenho'}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        borderColor: owned ? 'var(--success)' : undefined,
                        color: owned ? 'var(--success)' : undefined
                      }}
                    >
                      {owned ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                    </button>
                  </td>
                  <td style={{ fontWeight: 600, textDecoration: owned ? 'line-through' : 'none' }}>
                    {tool.name}
                  </td>
                  <td>
                    <span className="badge">{tool.category}</span>
                  </td>
                  <td className="mono" style={{ fontSize: '0.76rem' }}>
                    {tool.spec}
                  </td>
                  <td style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>{tool.usedIn}</td>
                </tr>
              );
            })}
            {filteredTools.length === 0 && (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>
                  Nenhuma ferramenta encontrada para este filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
