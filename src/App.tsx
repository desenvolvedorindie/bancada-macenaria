import React, { useCallback, useEffect, useState } from 'react';
import { CuttingWorkspace } from './components/cutting/CuttingWorkspace';
import { ExecutionWorkspace } from './components/execution/ExecutionWorkspace';
import { ExecutionGuideWorkspace } from './components/execution/ExecutionGuideWorkspace';
import { Header } from './components/layout/Header';
import { StatusBar } from './components/layout/StatusBar';
import { WorkspaceSwitcher } from './components/layout/WorkspaceSwitcher';
import { MaterialsWorkspace } from './components/materials/MaterialsWorkspace';
import { ToolsWorkspace } from './components/tools/ToolsWorkspace';
import { InspectorPanel } from './components/rightpanel/InspectorPanel';
import { ConfigSidebar } from './components/sidebar/ConfigSidebar';
import { CanvasViewport } from './components/viewport/CanvasViewport';
import { WeightsWorkspace } from './components/weights/WeightsWorkspace';
import { useWorkbench } from './context/WorkbenchContext';

export const App: React.FC = () => {
  const { viewMode } = useWorkbench();
  const [leftVisible, setLeftVisible] = useState(true);
  const [rightVisible, setRightVisible] = useState(true);

  const toggleLeft = useCallback(() => setLeftVisible((v) => !v), []);
  const toggleRight = useCallback(() => setRightVisible((v) => !v), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        if (e.code === 'Digit1') {
          e.preventDefault();
          toggleLeft();
        } else if (e.code === 'Digit2') {
          e.preventDefault();
          toggleRight();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleLeft, toggleRight]);

  return (
    <div className="ide-shell">
      <Header
        leftVisible={leftVisible}
        rightVisible={rightVisible}
        onToggleLeft={toggleLeft}
        onToggleRight={toggleRight}
      />
      <WorkspaceSwitcher />

      <div className="ide-body">
        {/* Mantém o WebGL montado ao alternar abas para preservar câmera e contexto */}
        <div
          style={{
            display: viewMode === '3d' ? 'flex' : 'none',
            flex: 1,
            width: '100%',
            height: '100%',
            minWidth: 0,
            minHeight: 0,
            overflow: 'hidden'
          }}
        >
          <ConfigSidebar visible={leftVisible} />
          <CanvasViewport />
          <InspectorPanel visible={rightVisible} />
        </div>

        {viewMode === 'cutting' && <CuttingWorkspace />}
        {viewMode === 'materials' && <MaterialsWorkspace />}
        {viewMode === 'weights' && <WeightsWorkspace />}
        {viewMode === 'execution' && <ExecutionWorkspace />}
        {viewMode === 'tools' && <ToolsWorkspace />}
        {viewMode === 'guide' && <ExecutionGuideWorkspace />}
      </div>

      <StatusBar />
    </div>
  );
};
