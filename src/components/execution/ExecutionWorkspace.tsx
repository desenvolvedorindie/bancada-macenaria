import React, { useEffect, useMemo, useState } from 'react';
import { getUrlParam, setUrlParams } from '../../utils/urlState';
import {
  CheckCircle2,
  ClipboardList,
  Kanban,
  List,
  PlayCircle,
  Printer,
  RotateCcw,
  Search
} from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import {
  ExecutionKanbanBoard,
  ExecutionStepDef,
  ExecutionStepStatus
} from './ExecutionKanbanBoard';
import { buildExecutionPhases } from './executionPhasesBuilder';

interface SavedExecutionState {
  statuses: Record<string, ExecutionStepStatus>;
  notes: Record<string, string>;
  customSteps: Array<ExecutionStepDef & { phaseId: string }>;
}

const STORAGE_PREFIX = 'bancada_exec_kanban_';

function loadSavedState(key: string): SavedExecutionState {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedExecutionState>;
      return {
        statuses: parsed.statuses ?? {},
        notes: parsed.notes ?? {},
        customSteps: parsed.customSteps ?? []
      };
    }
  } catch {
    // ignore
  }
  return { statuses: {}, notes: {}, customSteps: [] };
}

export const ExecutionWorkspace: React.FC = () => {
  const { currentProject, model, cutting, setViewMode } = useWorkbench();
  const { config: cfg, dims } = model;

  const storageKey = `${STORAGE_PREFIX}${currentProject.id}`;
  const [savedState, setSavedState] = useState<SavedExecutionState>(() => loadSavedState(storageKey));
  const [layoutMode, setLayoutMode] = useState<'kanban' | 'list'>(() =>
    getUrlParam('eLayout') === 'list' ? 'list' : 'kanban'
  );
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>(() => getUrlParam('ePhase') || 'all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    setUrlParams({ ePhase: selectedPhaseId, eLayout: layoutMode });
  }, [selectedPhaseId, layoutMode]);

  useEffect(() => {
    setSavedState(loadSavedState(storageKey));
  }, [storageKey]);

  const updateState = (updater: (prev: SavedExecutionState) => SavedExecutionState) => {
    setSavedState((prev) => {
      const next = updater(prev);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const phases = useMemo(
    () => buildExecutionPhases(cfg, dims, savedState.customSteps, cutting, model.hardware),
    [cfg, dims, savedState.customSteps, cutting, model.hardware]
  );

  const allSteps = useMemo(() => phases.flatMap((p) => p.steps), [phases]);
  const totalSteps = allSteps.length;
  const doneSteps = allSteps.filter((s) => savedState.statuses[s.id] === 'done').length;
  const inProgressSteps = allSteps.filter((s) => savedState.statuses[s.id] === 'in_progress').length;
  const totalHours = allSteps.reduce((acc, s) => acc + s.estimatedHours, 0);
  const pct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;

  const handleSetStatus = (stepId: string, status: ExecutionStepStatus) => {
    updateState((prev) => ({
      ...prev,
      statuses: { ...prev.statuses, [stepId]: status }
    }));
  };

  const handleSetNote = (stepId: string, note: string) => {
    updateState((prev) => ({
      ...prev,
      notes: { ...prev.notes, [stepId]: note }
    }));
  };

  const handleAddCustomStep = (phaseId: string, title: string, detail: string, hours: number) => {
    const id = `custom-${Date.now()}`;
    updateState((prev) => ({
      ...prev,
      customSteps: [
        ...prev.customSteps,
        { id, phaseId, title, detail: detail || 'Etapa personalizada do projeto.', estimatedHours: hours, tools: [] }
      ]
    }));
  };

  const handleDeleteCustomStep = (stepId: string) => {
    updateState((prev) => {
      const nextStatuses = { ...prev.statuses };
      delete nextStatuses[stepId];
      return {
        ...prev,
        statuses: nextStatuses,
        customSteps: prev.customSteps.filter((s) => s.id !== stepId)
      };
    });
  };

  const resetProgress = () => {
    updateState((prev) => ({ ...prev, statuses: {} }));
  };

  const activeVideoPhase = useMemo(() => {
    if (selectedPhaseId !== 'all') {
      return phases.find((p) => p.id === selectedPhaseId) ?? null;
    }
    return phases[0] ?? null;
  }, [phases, selectedPhaseId]);

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=960,height=800');
    if (!win) return;
    const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Plano de Execução — ${currentProject.name}</title>
<style>
  body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; margin: 28px; line-height: 1.45; }
  h1 { margin: 0 0 4px; font-size: 20px; }
  .meta { color: #475569; font-size: 12px; margin-bottom: 18px; }
  .phase { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; margin-bottom: 12px; page-break-inside: avoid; }
  .phase h2 { margin: 0 0 2px; font-size: 14px; color: #0369a1; }
  .phase p.sub { margin: 0 0 8px; font-size: 11px; color: #64748b; }
  .step { display: flex; gap: 8px; align-items: flex-start; padding: 4px 0; border-top: 1px dashed #e2e8f0; font-size: 12px; }
  .box { width: 13px; height: 13px; border: 1.5px solid #64748b; border-radius: 3px; flex-shrink: 0; margin-top: 2px; text-align: center; line-height: 11px; font-size: 10px; }
  .done { background: #10b981; border-color: #10b981; color: #fff; }
</style>
</head>
<body>
  <h1>Plano de Execução — ${currentProject.name}</h1>
  <div class="meta">Tampo: ${cfg.tableLengthMm} × ${cfg.tableDepthMm} × ${dims.effectiveTopT} mm • Altura: ${cfg.workingHeightMm} mm • Quadro: ${Math.round(dims.frameL)} × ${Math.round(dims.frameD)} × ${dims.apronH} mm • Progresso: ${doneSteps}/${totalSteps} (${pct}%)</div>
  ${phases
    .map(
      (p) => `<div class="phase">
        <h2>F${p.order} · ${p.title}</h2>
        <p class="sub">${p.subtitle}</p>
        ${p.steps
          .map((s) => {
            const st = savedState.statuses[s.id] || 'todo';
            return `<div class="step">
              <div class="box ${st === 'done' ? 'done' : ''}">${st === 'done' ? '✓' : st === 'in_progress' ? '•' : ''}</div>
              <div><strong>${s.title}</strong> (${s.estimatedHours}h)<br/><span>${s.detail}</span></div>
            </div>`;
          })
          .join('')}
      </div>`
    )
    .join('')}
</body>
</html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        width: '100%',
        height: '100%',
        minWidth: 0,
        minHeight: 0,
        padding: '14px 18px',
        gap: 12,
        overflow: layoutMode === 'kanban' ? 'hidden' : 'auto'
      }}
    >
      {/* Cabeçalho */}
      <div
        style={{
          flexShrink: 0,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap'
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ClipboardList size={18} color="#38bdf8" />
            <span>Plano de Execução (Kanban) — {currentProject.name}</span>
          </h2>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            {doneSteps}/{totalSteps} concluídas ({pct}%) • {inProgressSteps} em andamento • ~{totalHours.toFixed(1).replace(/\.0$/, '')}h estimadas
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-color)' }}>
            <button
              className={`btn ${layoutMode === 'kanban' ? 'active' : ''}`}
              style={{ border: 'none', borderRadius: 0 }}
              onClick={() => setLayoutMode('kanban')}
            >
              <Kanban size={14} />
              <span>Kanban</span>
            </button>
            <button
              className={`btn ${layoutMode === 'list' ? 'active' : ''}`}
              style={{ border: 'none', borderRadius: 0 }}
              onClick={() => setLayoutMode('list')}
            >
              <List size={14} />
              <span>Lista</span>
            </button>
          </div>

          <button
            className="btn"
            onClick={() => setViewMode('guide')}
            title="Abrir Guia 3D interativo em tela cheia"
            style={{ borderColor: 'rgba(56, 189, 248, 0.45)', color: '#38bdf8' }}
          >
            <PlayCircle size={14} />
            <span>Guia 3D</span>
          </button>
          <button className="btn" onClick={resetProgress} title="Mover todas as etapas para A Fazer">
            <RotateCcw size={14} />
            <span>Resetar</span>
          </button>
          <button className="btn active" onClick={handlePrint}>
            <Printer size={14} />
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {/* Barra de filtros + progresso */}
      <div
        style={{
          flexShrink: 0,
          padding: '8px 12px',
          borderRadius: 10,
          background: 'var(--bg-surface-alt)',
          border: '1px solid var(--border-color)',
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap'
        }}
      >
        <div style={{ position: 'relative', minWidth: 220, flex: '1 1 240px' }}>
          <Search
            size={13}
            style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            placeholder="Buscar etapa, ferramenta ou nota..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '6px 10px 6px 28px',
              borderRadius: 6,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-input)',
              color: 'var(--text-main)',
              fontSize: 12,
              outline: 'none'
            }}
          />
        </div>

        <select
          value={selectedPhaseId}
          onChange={(e) => setSelectedPhaseId(e.target.value)}
          style={{
            padding: '6px 10px',
            borderRadius: 6,
            border: '1px solid var(--border-color)',
            background: 'var(--bg-input)',
            color: 'var(--text-main)',
            fontSize: 12,
            minWidth: 210
          }}
        >
          <option value="all">Todas as Fases (F0 – F8)</option>
          {phases.map((p) => (
            <option key={p.id} value={p.id}>
              {p.icon} F{p.order} · {p.title}
            </option>
          ))}
        </select>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 160, flex: '0 1 220px' }}>
          <div style={{ flex: 1, height: 8, borderRadius: 999, background: 'rgba(148,163,184,0.18)', overflow: 'hidden' }}>
            <div
              style={{
                width: `${pct}%`,
                height: '100%',
                background: pct === 100 ? '#10b981' : '#38bdf8',
                transition: 'width 0.2s ease'
              }}
            />
          </div>
          <span style={{ fontSize: 12, fontWeight: 700, minWidth: 36, textAlign: 'right' }}>{pct}%</span>
        </div>
      </div>

      {/* Conteúdo Kanban ou Lista */}
      {layoutMode === 'kanban' ? (
        <ExecutionKanbanBoard
          phases={phases}
          selectedPhaseId={selectedPhaseId}
          searchQuery={searchQuery}
          statuses={savedState.statuses}
          notes={savedState.notes}
          onSetStatus={handleSetStatus}
          onSetNote={handleSetNote}
          onAddCustomStep={handleAddCustomStep}
          onDeleteCustomStep={handleDeleteCustomStep}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 16 }}>
          {phases
            .filter((p) => selectedPhaseId === 'all' || p.id === selectedPhaseId)
            .map((phase) => {
              const q = searchQuery.trim().toLowerCase();
              const visibleSteps = phase.steps.filter((s) => {
                if (!q) return true;
                return [phase.title, s.title, s.detail, s.tools.join(' '), savedState.notes[s.id] || '']
                  .join(' ')
                  .toLowerCase()
                  .includes(q);
              });
              if (visibleSteps.length === 0) return null;
              const phaseDone = visibleSteps.filter((s) => savedState.statuses[s.id] === 'done').length;
              const allDone = phaseDone === visibleSteps.length;
              return (
                <div key={phase.id} className="card" style={{ padding: 14, borderLeft: `4px solid ${phase.accentColor}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 14, color: phase.accentColor }}>
                        {phase.icon} F{phase.order} · {phase.title}
                      </h3>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{phase.subtitle}</div>
                    </div>
                    <span className={`badge ${allDone ? 'badge-ok' : 'badge-info'}`}>
                      {allDone && <CheckCircle2 size={12} style={{ marginRight: 4 }} />}
                      {phaseDone}/{visibleSteps.length}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {visibleSteps.map((step) => {
                      const st = savedState.statuses[step.id] || 'todo';
                      return (
                        <div
                          key={step.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: '8px 10px',
                            borderRadius: 8,
                            background: 'var(--bg-primary)',
                            border: '1px solid var(--border-color)'
                          }}
                        >
                          <div style={{ flex: 1 }}>
                            <div
                              style={{
                                fontSize: 12.5,
                                fontWeight: 600,
                                textDecoration: st === 'done' ? 'line-through' : 'none',
                                color: st === 'done' ? 'var(--text-muted)' : 'var(--text-main)'
                              }}
                            >
                              {step.title}
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{step.detail}</div>
                          </div>
                          <select
                            className="field-select"
                            value={st}
                            onChange={(e) => handleSetStatus(step.id, e.target.value as ExecutionStepStatus)}
                            style={{ width: 'auto', minWidth: 130 }}
                          >
                            <option value="todo">📋 A Fazer</option>
                            <option value="in_progress">🔨 Em Andamento</option>
                            <option value="done">✅ Concluída</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
};
