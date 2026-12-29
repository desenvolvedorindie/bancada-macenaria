import React from 'react';
import { Box, ClipboardList, Layers, PlayCircle, Scale, Scissors, ShoppingCart, Wrench } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { ViewMode } from '../../types/workbench';

const TABS: Array<{ id: ViewMode; label: string; icon: React.ReactNode }> = [
  { id: '3d', label: '1. Projeto 3D', icon: <Box size={14} /> },
  { id: 'parts3d', label: '2. Peças 3D', icon: <Layers size={14} /> },
  { id: 'cutting', label: '3. Peças & Plano de Corte', icon: <Scissors size={14} /> },
  { id: 'materials', label: '4. Materiais & Compras', icon: <ShoppingCart size={14} /> },
  { id: 'weights', label: '5. Pesos & Cargas', icon: <Scale size={14} /> },
  { id: 'execution', label: '6. Plano de Execução', icon: <ClipboardList size={14} /> },
  { id: 'tools', label: '7. Ferramentas', icon: <Wrench size={14} /> },
  { id: 'guide', label: '8. Guia 3D', icon: <PlayCircle size={14} /> }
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
