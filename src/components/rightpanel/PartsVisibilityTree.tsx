import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Eye, EyeOff } from 'lucide-react';
import { WorkbenchConfig, WorkbenchGroupKey, WorkbenchGroupVisibility } from '../../types/workbench';

interface PartsVisibilityTreeProps {
  config: WorkbenchConfig;
  groupVisibility: WorkbenchGroupVisibility;
  selectedPartKey: string | null;
  onSelectPartKey: (key: string | null) => void;
  onToggleGroupVisibility: (key: WorkbenchGroupKey) => void;
  onSetGroupVisibilityPatch: (patch: Partial<WorkbenchGroupVisibility>) => void;
  onResetGroupVisibility: () => void;
}

interface TreeItemSpec {
  key: WorkbenchGroupKey;
  label: string;
  selectKey: string;
  show: boolean;
}

export const PartsVisibilityTree: React.FC<PartsVisibilityTreeProps> = ({
  config,
  groupVisibility,
  selectedPartKey,
  onSelectPartKey,
  onToggleGroupVisibility,
  onSetGroupVisibilityPatch,
  onResetGroupVisibility
}) => {
  const [isTreeOpen, setIsTreeOpen] = useState(true);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    bench: true,
    wall: true
  });

  const hasMultiboard =
    (config.wallBackMode ?? 'full') === 'strips' &&
    (config.wallCenterOrganizer === 'multiboard' || config.wallCenterOrganizer === 'pegboard');

  const sections: Array<{ id: string; title: string; items: TreeItemSpec[] }> = [
    {
      id: 'bench',
      title: 'Bancada',
      items: [
        { key: 'top', label: 'Tampo Principal', selectKey: 'top_panel', show: true },
        { key: 'apron', label: 'Quadro Estrutural', selectKey: 'apron_long', show: true },
        { key: 'leftLeg', label: 'Pernas Esquerda', selectKey: 'leg_left', show: true },
        { key: 'rightLeg', label: 'Pernas Direita', selectKey: 'leg_right', show: true },
        { key: 'stretchers', label: 'Travessas Longitudinais', selectKey: 'stretcher_long', show: true },
        { key: 'lowerShelf', label: 'Prateleira Inferior', selectKey: 'lower_shelf', show: Boolean(config.includeLowerShelf) },
        { key: 'tableSaw', label: 'Serra de Bancada', selectKey: 'hw_table_saw', show: Boolean(config.includeTableSaw) },
        { key: 'router', label: 'Tupia Invertida', selectKey: 'hw_router_rt0700', show: Boolean(config.includeRouterTable) },
        { key: 'miterSaw', label: 'Serra de Esquadria', selectKey: 'hw_miter_saw', show: Boolean(config.includeMiterSaw) },
        {
          key: 'tTrack',
          label: 'Trilhos T-Track',
          selectKey: 'hw_ttrack_back',
          show: Boolean(config.includeTTrack || config.includeFrontApronTTrack)
        },
        { key: 'vise', label: 'Morsa de Bancada', selectKey: 'hw_vise', show: Boolean(config.includeVise) }
      ]
    },
    {
      id: 'wall',
      title: 'Fixação na Parede',
      items: [
        { key: 'wallMount', label: 'Fixação Parede (Baixo)', selectKey: 'wall_ledger', show: true },
        { key: 'wallTop', label: 'Fixação Parede (Cima)', selectKey: 'wall_ledger_back_top', show: true },
        { key: 'multiboard', label: 'Placas Multiboard', selectKey: 'hw_multiboard', show: hasMultiboard },
        { key: 'chains', label: 'Correntes de Segurança', selectKey: 'hw_safety_chains', show: true }
      ]
    }
  ];

  const allVisibleItems = sections.flatMap((s) => s.items.filter((i) => i.show));
  const hiddenCount = allVisibleItems.filter((i) => !(groupVisibility[i.key] ?? true)).length;

  const setSectionAll = (items: TreeItemSpec[], visible: boolean) => {
    const patch: Partial<WorkbenchGroupVisibility> = {};
    for (const it of items) patch[it.key] = visible;
    onSetGroupVisibilityPatch(patch);
  };

  return (
    <div
      style={{
        background: 'rgba(15, 23, 42, 0.72)',
        border: '1px solid rgba(56, 189, 248, 0.25)',
        borderRadius: 10,
        overflow: 'hidden'
      }}
    >
      <div
        onClick={() => setIsTreeOpen((v) => !v)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 10px',
          minHeight: 34,
          cursor: 'pointer',
          background: 'rgba(15, 23, 42, 0.9)',
          borderBottom: isTreeOpen ? '1px solid rgba(148, 163, 184, 0.16)' : 'none',
          userSelect: 'none'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          {isTreeOpen ? <ChevronDown size={14} color="#38bdf8" /> : <ChevronRight size={14} color="#38bdf8" />}
          <span style={{ fontSize: 11, fontWeight: 800, color: '#e2e8f0', letterSpacing: '0.3px', whiteSpace: 'nowrap' }}>
            Partes da Bancada
          </span>
          {hiddenCount > 0 && (
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 800,
                color: '#fbbf24',
                background: 'rgba(245, 158, 11, 0.18)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                borderRadius: 999,
                padding: '1px 6px',
                whiteSpace: 'nowrap'
              }}
            >
              {hiddenCount} oculto{hiddenCount > 1 ? 's' : ''}
            </span>
          )}
        </div>
        <button
          type="button"
          className="btn"
          onClick={(e) => {
            e.stopPropagation();
            onResetGroupVisibility();
          }}
          style={{
            fontSize: 9.5,
            padding: '2px 7px',
            color: '#38bdf8',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            visibility: hiddenCount > 0 ? 'visible' : 'hidden',
            pointerEvents: hiddenCount > 0 ? 'auto' : 'none'
          }}
          tabIndex={hiddenCount > 0 ? 0 : -1}
          title="Exibir todas as partes ocultas"
        >
          Mostrar Tudo
        </button>
      </div>

      {isTreeOpen && (
        <div style={{ padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {sections.map((sec) => {
            const items = sec.items.filter((i) => i.show);
            const hiddenInSec = items.filter((i) => !(groupVisibility[i.key] ?? true)).length;
            const isSecHidden = hiddenInSec === items.length;
            const isExpanded = Boolean(expandedSections[sec.id]);

            return (
              <div
                key={sec.id}
                style={{
                  borderRadius: 7,
                  border: '1px solid rgba(148, 163, 184, 0.18)',
                  background: 'rgba(2, 6, 23, 0.38)'
                }}
              >
                {/* Nível 1: Bancada / Fixação na Parede */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 7px' }}>
                  <button
                    type="button"
                    onClick={() => setExpandedSections((p) => ({ ...p, [sec.id]: !p[sec.id] }))}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      color: '#94a3b8'
                    }}
                    title={isExpanded ? 'Recolher itens' : 'Expandir itens'}
                  >
                    {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedSections((p) => ({ ...p, [sec.id]: !p[sec.id] }))}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      textAlign: 'left',
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      fontSize: 11,
                      fontWeight: 700,
                      color: isSecHidden ? '#64748b' : '#f8fafc',
                      textDecoration: isSecHidden ? 'line-through' : 'none',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {sec.title}
                  </button>

                  <span style={{ fontSize: 9.5, color: '#64748b', whiteSpace: 'nowrap' }}>
                    {hiddenInSec > 0 ? `${items.length - hiddenInSec}/${items.length}` : items.length}
                  </span>

                  <button
                    type="button"
                    onClick={() => setSectionAll(items, isSecHidden)}
                    style={{
                      background: isSecHidden ? 'rgba(239, 68, 68, 0.16)' : 'rgba(16, 185, 129, 0.15)',
                      border: isSecHidden ? '1px solid rgba(239, 68, 68, 0.35)' : '1px solid rgba(16, 185, 129, 0.35)',
                      borderRadius: 5,
                      padding: '2px 5px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      color: isSecHidden ? '#f87171' : '#34d399'
                    }}
                    title={isSecHidden ? `Exibir ${sec.title}` : `Ocultar ${sec.title}`}
                  >
                    {isSecHidden ? <EyeOff size={12} /> : <Eye size={12} />}
                  </button>
                </div>

                {/* Nível 2: Itens Individuais */}
                {isExpanded && (
                  <div
                    style={{
                      borderTop: '1px solid rgba(148, 163, 184, 0.12)',
                      padding: '4px 6px 6px 18px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4, marginBottom: 2 }}>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setSectionAll(items, true)}
                        style={{ fontSize: 9.5, padding: '1px 6px' }}
                      >
                        Exibir todos
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setSectionAll(items, false)}
                        style={{ fontSize: 9.5, padding: '1px 6px' }}
                      >
                        Ocultar todos
                      </button>
                    </div>

                    {items.map((item) => {
                      const isVisible = groupVisibility[item.key] ?? true;
                      const isSelected = selectedPartKey === item.selectKey;
                      return (
                        <div
                          key={item.key}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 6,
                            padding: '3px 6px',
                            borderRadius: 4,
                            border: isSelected ? '1px solid rgba(56, 189, 248, 0.45)' : '1px solid transparent',
                            background: isSelected
                              ? 'rgba(56, 189, 248, 0.14)'
                              : !isVisible
                                ? 'rgba(239, 68, 68, 0.06)'
                                : 'rgba(15, 23, 42, 0.55)'
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectPartKey(isSelected ? null : item.selectKey)}
                            style={{
                              flex: 1,
                              minWidth: 0,
                              textAlign: 'left',
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              cursor: 'pointer',
                              fontSize: 10.5,
                              fontWeight: isSelected ? 700 : 500,
                              color: !isVisible ? '#64748b' : isSelected ? '#38bdf8' : '#cbd5e1',
                              textDecoration: !isVisible ? 'line-through' : 'none',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}
                            title={`Selecionar ${item.label} no 3D`}
                          >
                            {item.label}
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleGroupVisibility(item.key)}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: '1px 2px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              flexShrink: 0
                            }}
                            title={isVisible ? `Ocultar ${item.label}` : `Exibir ${item.label}`}
                          >
                            {isVisible ? <Eye size={12} color="#34d399" /> : <EyeOff size={12} color="#f87171" />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
