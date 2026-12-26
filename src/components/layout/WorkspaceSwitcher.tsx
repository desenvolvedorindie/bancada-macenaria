import React from 'react';
import { Box, ClipboardList, PlayCircle, Scale, Scissors, ShoppingCart, Wrench } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { ViewMode } from '../../types/workbench';

const TABS: Array<{ id: ViewMode; label: string; icon: React.ReactNode }> = [
  { id: '3d', label: '1. Projeto 3D', icon: <Box size={14} /> },
  { id: 'cutting', label: '2. Peças & Plano de Corte', icon: <Scissors size={14} /> },
  { id: 'materials', label: '3. Materiais & Compras', icon: <ShoppingCart size={14} /> },
  { id: 'weights', label: '4. Pesos & Cargas', icon: <Scale size={14} /> },
  { id: 'execution', label: '5. Plano de Execução', icon: <ClipboardList size={14} /> },
  { id: 'tools', label: '6. Ferramentas', icon: <Wrench size={14} /> },
  { id: 'guide', label: '7. Guia 3D', icon: <PlayCircle size={14} /> }
];

export const WorkspaceSwitcher: React.FC = () => {
  const { viewMode, setViewMode } = useWorkbench();

  return (
    <nav className="ide-switcher" aria-label="Áreas de trabalho">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          className={`ws-tab ${viewMode === tab.id ? 'active' : ''}`}
          onClick={() => setViewMode(tab.id)}
        >
          {tab.icon}
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
};
