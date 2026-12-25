import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  GripVertical,
  StickyNote,
  Trash2
} from 'lucide-react';
import type {
  ExecutionPhaseDef,
  ExecutionStepDef,
  ExecutionStepStatus
} from './ExecutionKanbanBoard';

interface ExecutionKanbanCardProps {
  step: ExecutionStepDef;
  phase: ExecutionPhaseDef;
  status: ExecutionStepStatus;
  noteVal: string;
  noteOpen: boolean;
  isDragging: boolean;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onToggleNote: () => void;
  onSetNote: (note: string) => void;
  onSetStatus: (status: ExecutionStepStatus) => void;
  onDeleteCustomStep: () => void;
}

export const ExecutionKanbanCard: React.FC<ExecutionKanbanCardProps> = ({
  step,
  phase,
  status,
  noteVal,
  noteOpen,
  isDragging,
  onDragStart,
  onDragEnd,
  onToggleNote,
  onSetNote,
  onSetStatus,
  onDeleteCustomStep
}) => {
  return (
    <article
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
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
          onChange={(e) => onSetNote(e.target.value)}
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
            onClick={onToggleNote}
            title="Anotação da etapa"
          >
            <StickyNote size={12} />
            <span>Nota</span>
          </button>
          {step.isCustom && (
            <button
              className="btn"
              style={{ padding: '2px 7px', fontSize: 11, color: '#f87171' }}
              onClick={onDeleteCustomStep}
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
              onClick={() => onSetStatus(status === 'done' ? 'in_progress' : 'todo')}
              title={status === 'done' ? 'Mover para Em Andamento' : 'Mover para A Fazer'}
            >
              <ArrowLeft size={12} />
            </button>
          )}
          {status !== 'done' && (
            <button
              className="btn active"
              style={{ padding: '2px 7px', fontSize: 11 }}
              onClick={() => onSetStatus(status === 'todo' ? 'in_progress' : 'done')}
              title={status === 'todo' ? 'Mover para Em Andamento' : 'Concluir etapa'}
            >
              <ArrowRight size={12} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
