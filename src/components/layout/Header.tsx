import React, { useRef } from 'react';
import {
  Copy,
  Download,
  Hammer,
  Moon,
  PanelLeft,
  PanelRight,
  Pencil,
  Plus,
  Sun,
  Trash2,
  Upload
} from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';

interface HeaderProps {
  leftVisible: boolean;
  rightVisible: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  leftVisible,
  rightVisible,
  onToggleLeft,
  onToggleRight
}) => {
  const {
    projects,
    currentProject,
    selectProject,
    addProject,
    duplicateCurrentProject,
    renameCurrentProject,
    deleteCurrentProject,
    exportCurrentProject,
    importProjectFromFile,
    theme,
    toggleTheme,
    viewMode
  } = useWorkbench();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleRename = () => {
    const next = window.prompt('Novo nome do projeto:', currentProject.name);
    if (next && next.trim()) renameCurrentProject(next);
  };

  const handleDelete = () => {
    if (projects.length <= 1) return;
    if (window.confirm(`Excluir o projeto "${currentProject.name}"?`)) {
      deleteCurrentProject();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importProjectFromFile(file);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao importar JSON.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <header className="ide-header">
      <div className="ide-header-group">
        <div className="ide-brand">
          <div className="ide-brand-icon">
            <Hammer size={16} />
          </div>
          <span>Bancada Studio 3D</span>
        </div>

        <span style={{ color: 'var(--border-strong)', margin: '0 4px' }}>|</span>

        <select
          className="select"
          style={{ width: '210px', fontWeight: 600 }}
          value={currentProject.id}
          onChange={(e) => selectProject(e.target.value)}
          title="Selecionar projeto salvo"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <button className="btn btn-icon" onClick={() => addProject()} title="Novo projeto">
          <Plus size={14} />
        </button>
        <button className="btn btn-icon" onClick={handleRename} title="Renomear projeto">
          <Pencil size={14} />
        </button>
        <button className="btn btn-icon" onClick={duplicateCurrentProject} title="Duplicar projeto">
          <Copy size={14} />
        </button>
        <button
          className="btn btn-icon"
          onClick={handleDelete}
          disabled={projects.length <= 1}
          style={{ opacity: projects.length <= 1 ? 0.4 : 1 }}
          title="Excluir projeto"
        >
          <Trash2 size={14} />
        </button>
      </div>

      <div className="ide-header-group">
        <button className="btn" onClick={exportCurrentProject} title="Exportar projeto (.json)">
          <Download size={14} />
          Exportar JSON
        </button>
        <button
          className="btn"
          onClick={() => fileInputRef.current?.click()}
          title="Importar projeto (.json)"
        >
          <Upload size={14} />
          Importar
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />

        {viewMode === '3d' && (
          <>
            <span style={{ color: 'var(--border-strong)', margin: '0 2px' }}>|</span>
            <button
              className={`btn btn-icon ${leftVisible ? 'active' : ''}`}
              onClick={onToggleLeft}
              title="Alternar painel de medidas (Alt+1)"
            >
              <PanelLeft size={15} />
            </button>
            <button
              className={`btn btn-icon ${rightVisible ? 'active' : ''}`}
              onClick={onToggleRight}
              title="Alternar inspetor (Alt+2)"
            >
              <PanelRight size={15} />
            </button>
          </>
        )}

        <button
          className="btn btn-icon"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>
    </header>
  );
};
