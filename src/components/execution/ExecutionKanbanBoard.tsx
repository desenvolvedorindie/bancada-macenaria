import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  GripVertical,
  Plus,
  StickyNote,
  Trash2
} from 'lucide-react';

export type ExecutionStepStatus = 'todo' | 'in_progress' | 'done';

export interface ExecutionStepDef {
  id: string;
  title: string;
  detail: string;
  estimatedHours: number;
  tools: string[];
  safetyTip?: string;
  isCustom?: boolean;
}

export interface ExecutionPhaseDef {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  icon: string;
  accentColor: string;
  steps: ExecutionStepDef[];
}

interface KanbanCardItem {
  step: ExecutionStepDef;
  phase: ExecutionPhaseDef;
  status: ExecutionStepStatus;
}

interface ExecutionKanbanBoardProps {
  phases: ExecutionPhaseDef[];
  selectedPhaseId: string;
  searchQuery: string;
  statuses: Record<string, ExecutionStepStatus>;
  notes: Record<string, string>;
  onSetStatus: (stepId: string, status: ExecutionStepStatus) => void;
  onSetNote: (stepId: string, note: string) => void;
  onAddCustomStep: (phaseId: string, title: string, detail: string, hours: number) => void;
  onDeleteCustomStep: (stepId: string) => void;
}

const COLUMNS: Array<{
  status: ExecutionStepStatus;
  title: string;
  icon: string;
  accent: string;
  bgTint: string;
}> = [
  {
    status: 'todo',
    title: 'A Fazer',
    icon: '📋',
    accent: '#94a3b8',
    bgTint: 'rgba(148, 163, 184, 0.08)'
  },
  {
    status: 'in_progress',
    title: 'Em Andamento',
    icon: '🔨',
    accent: '#f59e0b',
    bgTint: 'rgba(245, 158, 11, 0.08)'
  },
  {
    status: 'done',
    title: 'Concluídas',
    icon: '✅',
    accent: '#10b981',
    bgTint: 'rgba(16, 185, 129, 0.08)'
  }
];

export const ExecutionKanbanBoard: React.FC<ExecutionKanbanBoardProps> = ({
  phases,
  selectedPhaseId,
  searchQuery,
  statuses,
  notes,
  onSetStatus,
  onSetNote,
  onAddCustomStep,
  onDeleteCustomStep
}) => {
  const [draggingStepId, setDraggingStepId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ExecutionStepStatus | null>(null);
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newHours, setNewHours] = useState('2');
  const [newPhaseId, setNewPhaseId] = useState(
    selectedPhaseId !== 'all' ? selectedPhaseId : phases[0]?.id || 'fase-0'
  );

  const q = searchQuery.trim().toLowerCase();

  const cardsByCol: Record<ExecutionStepStatus, KanbanCardItem[]> = {
    todo: [],
    in_progress: [],
    done: []
  };

  for (const phase of phases) {
    if (selectedPhaseId !== 'all' && phase.id !== selectedPhaseId) continue;
    for (const step of phase.steps) {
      if (q) {
        const hay = [
          phase.title,
          step.title,
          step.detail,
          step.safetyTip || '',
          step.tools.join(' '),
          notes[step.id] || ''
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) continue;
      }
      const status = statuses[step.id] || 'todo';
      cardsByCol[status].push({ step, phase, status });
    }
  }

  const handleDropOnColumn = (targetStatus: ExecutionStepStatus, e: React.DragEvent) => {
    e.preventDefault();
    const stepId = e.dataTransfer.getData('text/plain') || draggingStepId;
    if (stepId) onSetStatus(stepId, targetStatus);
    setDraggingStepId(null);
    setDragOverCol(null);
  };

  const handleSubmitNew = () => {
    const title = newTitle.trim();
    if (!title) return;
    const targetPhase = selectedPhaseId !== 'all' ? selectedPhaseId : newPhaseId;
    onAddCustomStep(targetPhase, title, newDesc.trim(), Math.max(0.5, Number(newHours) || 2));
    setNewTitle('');
    setNewDesc('');
    setNewHours('2');
    setShowAddForm(false);
  };

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(290px, 1fr))',
        gap: 14,
        overflowX: 'auto',
        overflowY: 'hidden',
        paddingBottom: 4
      }}
    >
      {COLUMNS.map((col) => {
        const items = cardsByCol[col.status];
        const colHours = items.reduce((acc, it) => acc + it.step.estimatedHours, 0);
        const isOver = dragOverCol === col.status;

        return (
          <div
            key={col.status}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverCol !== col.status) setDragOverCol(col.status);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setDragOverCol(null);
              }
            }}
            onDrop={(e) => handleDropOnColumn(col.status, e)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              borderRadius: 12,
              border: `1.5px solid ${isOver ? col.accent : 'var(--border-color)'}`,
              background: isOver ? col.bgTint : 'var(--bg-surface)',
              transition: 'border-color 0.15s ease, background 0.15s ease',
              overflow: 'hidden'
            }}
          >
            {/* Cabeçalho da Coluna */}
            <div
              style={{
                flexShrink: 0,
                padding: '11px 14px',
                borderBottom: '1px solid var(--border-color)',
                borderTop: `3px solid ${col.accent}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 15 }}>{col.icon}</span>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-main)' }}>
                  {col.title}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '1px 8px',
                    borderRadius: 999,
                    background: 'rgba(148, 163, 184, 0.16)',
                    color: col.accent
                  }}
                >
                  {items.length}
                </span>
              </div>
              <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
                ~{colHours.toFixed(1).replace(/\.0$/, '')}h
              </span>
            </div>

            {/* Cards */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 9
              }}
            >
              {items.length === 0 ? (
                <div
                  style={{
                    flexShrink: 0,
                    padding: '24px 12px',
                    textAlign: 'center',
                    borderRadius: 8,
                    border: '1px dashed var(--border-color)',
                    color: 'var(--text-muted)',
                    fontSize: 12
                  }}
                >
                  Arraste etapas para cá ou use as setas dos cards.
                </div>
              ) : (
                items.map(({ step, phase, status }) => {
                  const noteVal = notes[step.id] || '';
                  const noteOpen = Boolean(openNotes[step.id] || noteVal.trim().length > 0);
                  const isDragging = draggingStepId === step.id;

                  return (
                    <article
                      key={step.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggingStepId(step.id);
                        e.dataTransfer.setData('text/plain', step.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggingStepId(null);
                        setDragOverCol(null);
                      }}
                      style={{
                        flexShrink: 0,
                        padding: '10px 11px',
                        borderRadius: 9,
                        border: '1px solid var(--border-color)',
                        borderLeft: `4px solid ${phase.accentColor}`,
                        background: 'var(--bg-primary)',
                        opacity: isDragging ? 0.45 : status === 'done' ? 0.85 : 1,
                        cursor: 'grab',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 7,
                        boxShadow: '0 2px 6px rgba(0,0,0,0.12)'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 6
                        }}
                      >
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 5,
                            background: `${phase.accentColor}22`,
                            color: phase.accentColor,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            maxWidth: '75%'
                          }}
                          title={`Fase ${phase.order}: ${phase.title}`}
                        >
                          {phase.icon} F{phase.order} · {phase.title}
                        </span>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                          <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--text-muted)' }}>
                            ~{step.estimatedHours}h
                          </span>
                          <GripVertical size={13} color="var(--text-muted)" />
                        </div>
                      </div>

                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: 'var(--text-main)',
                          lineHeight: 1.3,
                          textDecoration: status === 'done' ? 'line-through' : 'none'
                        }}
                      >
                        {step.title}
                      </div>

                      <p
                        style={{
                          fontSize: 11.5,
                          color: 'var(--text-muted)',
                          margin: 0,
                          lineHeight: 1.4
                        }}
                      >
                        {step.detail}
                      </p>

                      {step.tools.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {step.tools.map((tool) => (
                            <span
                              key={tool}
                              style={{
                                fontSize: 10.5,
                                padding: '1px 6px',
                                borderRadius: 4,
                                border: '1px solid var(--border-color)',
                                background: 'var(--bg-surface)',
                                color: 'var(--text-secondary)'
                              }}
                            >
                              {tool}
                            </span>
                          ))}
                        </div>
                      )}

                      {step.safetyTip && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 6,
                            padding: '5px 8px',
                            borderRadius: 6,
                            background: 'rgba(245, 158, 11, 0.1)',
                            border: '1px solid rgba(245, 158, 11, 0.25)',
                            fontSize: 11,
                            color: '#fbbf24',
                            lineHeight: 1.35
                          }}
                        >
                          <AlertTriangle size={12} style={{ flexShrink: 0, marginTop: 2 }} />
                          <span>{step.safetyTip}</span>
                        </div>
                      )}

                      {noteOpen && (
                        <textarea
                          value={noteVal}
                          onChange={(e) => onSetNote(step.id, e.target.value)}
                          placeholder="Anotação pessoal / ajustes desta etapa..."
                          rows={2}
                          style={{
                            width: '100%',
                            resize: 'vertical',
                            padding: '6px 8px',
                            borderRadius: 6,
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-input)',
                            color: 'var(--text-main)',
                            fontSize: 11.5,
                            fontFamily: 'inherit'
                          }}
                        />
                      )}

                      {/* Rodapé do Card: mover e ações */}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 6,
                          paddingTop: 4,
                          borderTop: '1px dashed var(--border-color)'
                        }}
                      >
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            className="btn"
                            style={{ padding: '2px 7px', fontSize: 11 }}
                            onClick={() =>
                              setOpenNotes((prev) => ({ ...prev, [step.id]: !noteOpen }))
                            }
                            title="Anotação da etapa"
                          >
                            <StickyNote size={12} />
                            <span>Nota</span>
                          </button>
                          {step.isCustom && (
                            <button
                              className="btn"
                              style={{ padding: '2px 7px', fontSize: 11, color: '#f87171' }}
                              onClick={() => onDeleteCustomStep(step.id)}
                              title="Remover etapa personalizada"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>

                        <div style={{ display: 'flex', gap: 4 }}>
                          {status !== 'todo' && (
                            <button
                              className="btn"
                              style={{ padding: '2px 7px', fontSize: 11 }}
                              onClick={() =>
                                onSetStatus(step.id, status === 'done' ? 'in_progress' : 'todo')
                              }
                              title={status === 'done' ? 'Mover para Em Andamento' : 'Mover para A Fazer'}
                            >
                              <ArrowLeft size={12} />
                            </button>
                          )}
                          {status !== 'done' && (
                            <button
                              className="btn active"
                              style={{ padding: '2px 7px', fontSize: 11 }}
                              onClick={() =>
                                onSetStatus(step.id, status === 'todo' ? 'in_progress' : 'done')
                              }
                              title={status === 'todo' ? 'Mover para Em Andamento' : 'Concluir etapa'}
                            >
                              <ArrowRight size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}

              {/* Formulário de Nova Etapa na coluna A Fazer */}
              {col.status === 'todo' && (
                <div style={{ flexShrink: 0, marginTop: 2 }}>
                  {!showAddForm ? (
                    <button
                      className="btn"
                      style={{
                        width: '100%',
                        justifyContent: 'center',
                        borderStyle: 'dashed',
                        padding: '8px 10px'
                      }}
                      onClick={() => setShowAddForm(true)}
                    >
                      <Plus size={14} />
                      <span>Adicionar Etapa Personalizada</span>
                    </button>
                  ) : (
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 9,
                        border: '1px solid var(--border-strong)',
                        background: 'var(--bg-elevated)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 7
                      }}
                    >
                      <select
                        value={selectedPhaseId !== 'all' ? selectedPhaseId : newPhaseId}
                        onChange={(e) => setNewPhaseId(e.target.value)}
                        disabled={selectedPhaseId !== 'all'}
                        className="field-select"
                      >
                        {phases.map((p) => (
                          <option key={p.id} value={p.id}>
                            F{p.order} · {p.title}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Título da etapa..."
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        className="field-input"
                      />
                      <textarea
                        rows={2}
                        placeholder="Descrição / detalhes (opcional)..."
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '6px 8px',
                          borderRadius: 6,
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-input)',
                          color: 'var(--text-main)',
                          fontSize: 12,
                          fontFamily: 'inherit'
                        }}
                      />
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={newHours}
                          onChange={(e) => setNewHours(e.target.value)}
                          className="field-input"
                          style={{ width: 70 }}
                          title="Horas estimadas"
                        />
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>h</span>
                        <div style={{ flex: 1 }} />
                        <button className="btn" onClick={() => setShowAddForm(false)}>
                          Cancelar
                        </button>
                        <button className="btn active" onClick={handleSubmitNew}>
                          Adicionar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
