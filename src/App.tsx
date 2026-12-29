import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Header } from './components/layout/Header';
import { StatusBar } from './components/layout/StatusBar';
import { WorkspaceSwitcher } from './components/layout/WorkspaceSwitcher';
import { InspectorPanel } from './components/rightpanel/InspectorPanel';
import { ConfigSidebar } from './components/sidebar/ConfigSidebar';
import { CanvasViewport } from './components/viewport/CanvasViewport';
import { Parts3DNavSidebar } from './components/parts3d/Parts3DNavSidebar';
import { useWorkbench } from './context/WorkbenchContext';

const CuttingWorkspace = lazy(() =>
  import('./components/cutting/CuttingWorkspace').then((m) => ({ default: m.CuttingWorkspace }))
);
const ExecutionWorkspace = lazy(() =>
  import('./components/execution/ExecutionWorkspace').then((m) => ({ default: m.ExecutionWorkspace }))
);
const ExecutionGuideWorkspace = lazy(() =>
  import('./components/execution/ExecutionGuideWorkspace').then((m) => ({ default: m.ExecutionGuideWorkspace }))
);
const MaterialsWorkspace = lazy(() =>
  import('./components/materials/MaterialsWorkspace').then((m) => ({ default: m.MaterialsWorkspace }))
);
const ToolsWorkspace = lazy(() =>
  import('./components/tools/ToolsWorkspace').then((m) => ({ default: m.ToolsWorkspace }))
);
const WeightsWorkspace = lazy(() =>
  import('./components/weights/WeightsWorkspace').then((m) => ({ default: m.WeightsWorkspace }))
);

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
            display: viewMode === '3d' || viewMode === 'parts3d' ? 'flex' : 'none',
            flex: 1,
            width: '100%',
            height: '100%',
            minWidth: 0,
            minHeight: 0,
            overflow: 'hidden'
          }}
        >
          {viewMode === 'parts3d' ? <Parts3DNavSidebar /> : <ConfigSidebar visible={leftVisible} />}
          <CanvasViewport />
          <InspectorPanel visible={rightVisible} />
        </div>

        <Suspense
          fallback={
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              Carregando módulo...
            </div>
          }
        >
          {viewMode === 'cutting' && <CuttingWorkspace />}
          {viewMode === 'materials' && <MaterialsWorkspace />}
          {viewMode === 'weights' && <WeightsWorkspace />}
          {viewMode === 'execution' && <ExecutionWorkspace />}
          {viewMode === 'tools' && <ToolsWorkspace />}
          {viewMode === 'guide' && <ExecutionGuideWorkspace />}
        </Suspense>
      </div>

      <StatusBar />
    </div>
  );
};
