import React, { useEffect, useState } from 'react';
import { Settings2 } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { SidebarResizer } from '../layout/SidebarResizer';
import { DimensionsAndTopSection } from './sections/DimensionsAndTopSection';
import { EquipmentSection } from './sections/EquipmentSection';
import { StructureWallShelfSection } from './sections/StructureWallShelfSection';

export const ConfigSidebar: React.FC<{ visible: boolean }> = ({ visible }) => {
  const { currentProject, updateConfig, applyPreset, model, cutting } = useWorkbench();
  const cfg = currentProject.config;

  const [panelWidth, setPanelWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem('bancada_left_panel_width'));
    return Number.isFinite(saved) && saved >= 240 && saved <= 680 ? saved : 305;
  });

  useEffect(() => {
    localStorage.setItem('bancada_left_panel_width', String(panelWidth));
  }, [panelWidth]);

  if (!visible) return null;

  return (
    <aside className="ide-sidebar" style={{ width: panelWidth }}>
      <SidebarResizer
        side="left"
        width={panelWidth}
        setWidth={setPanelWidth}
        minWidth={250}
        maxWidth={680}
      />
      <div className="panel-header">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Settings2 size={14} /> Parâmetros da Bancada
        </span>
      </div>

      <div className="panel-scroll">
        <DimensionsAndTopSection
          cfg={cfg}
          model={model}
          totalSheets={cutting.totalSheets}
          updateConfig={updateConfig}
          applyPreset={applyPreset}
        />
        <StructureWallShelfSection
          cfg={cfg}
          model={model}
          updateConfig={updateConfig}
        />
        <EquipmentSection cfg={cfg} model={model} updateConfig={updateConfig} />
      </div>
    </aside>
  );
};
