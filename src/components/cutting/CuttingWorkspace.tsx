import React, { useEffect, useMemo, useState } from 'react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { BenchPart } from '../../types/workbench';
import { LinearCutting1DPanel } from './LinearCutting1DPanel';
import { PartsListPanel } from './PartsListPanel';
import { SheetCutting2DPanel } from './SheetCutting2DPanel';

export const CuttingWorkspace: React.FC = () => {
  const {
    currentProject,
    model,
    cutting,
    updateCuttingSettings,
    selectedPartKey,
    setSelectedPartKey
  } = useWorkbench();

  const groupTabs = useMemo(() => {
    const sheets = cutting.sheetPlans.map((p) => ({
      key: p.groupKey,
      kind: 'sheet' as const,
      label: `Chapa ${p.material} ${p.thicknessMm} mm (${p.totalSheets})`
    }));
    const bars = cutting.linearPlans.map((lp) => ({
      key: lp.groupKey,
      kind: 'lumber' as const,
      label: lp.groupKey.startsWith('ttrack::')
        ? `Trilho T-Track ${lp.sectionLabel} (${lp.totalBars})`
        : lp.thicknessMm <= 25 && lp.widthMm >= 70
          ? `Tábua ${lp.sectionLabel} (${lp.totalBars})`
          : `Barrote ${lp.sectionLabel} (${lp.totalBars})`
    }));
    return [...sheets, ...bars].sort((a, b) =>
      a.label.localeCompare(b.label, 'pt-BR', { numeric: true })
    );
  }, [cutting]);

  const [activeGroupKey, setActiveGroupKey] = useState<string>(groupTabs[0]?.key ?? '');

  useEffect(() => {
    if (!groupTabs.some((t) => t.key === activeGroupKey) && groupTabs.length > 0) {
      setActiveGroupKey(groupTabs[0].key);
    }
  }, [groupTabs, activeGroupKey]);

  const handleSelectPart = (part: BenchPart) => {
    setSelectedPartKey(part.key);
    if (part.kind === 'sheet') {
      const key = `sheet::${part.material}::${part.thicknessMm}`;
      if (groupTabs.some((t) => t.key === key)) setActiveGroupKey(key);
    } else {
      const isPineBoard200 =
        part.key === 'wall_ledger_back_bottom' || part.key === 'wall_ledger_back_top';
      const isPineBoard100 =
        part.key === 'wall_ledger_lip' && Math.max(part.thicknessMm, part.widthMm) <= 100;
      const secW = Math.min(part.thicknessMm, part.widthMm);
      const secH = isPineBoard200 ? 200 : isPineBoard100 ? 100 : Math.max(part.thicknessMm, part.widthMm);
      const key = `lumber::${part.material}::${secW}x${secH}`;
      if (groupTabs.some((t) => t.key === key)) setActiveGroupKey(key);
    }
  };

  const activeSheetPlan = cutting.sheetPlans.find((p) => p.groupKey === activeGroupKey);
  const activeLinearPlan = cutting.linearPlans.find((p) => p.groupKey === activeGroupKey);

  return (
    <div className="planar-workspace">
      <PartsListPanel
        parts={model.parts}
        selectedPartKey={selectedPartKey}
        onSelectPart={handleSelectPart}
      />

      <main
        style={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          padding: 14,
          overflow: 'hidden'
        }}
      >
        {/* Abas de Grupos de Material (Chapas 2D e Barrotes 1D) */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {groupTabs.map((tab) => (
            <button
              key={tab.key}
              className={`btn ${activeGroupKey === tab.key ? 'active' : ''}`}
              onClick={() => setActiveGroupKey(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeSheetPlan && (
          <SheetCutting2DPanel
            projectName={currentProject.name}
            plan={activeSheetPlan}
            allPlans={cutting.sheetPlans}
            settings={currentProject.cuttingSettings}
            onUpdateSettings={updateCuttingSettings}
            selectedPartKey={selectedPartKey}
            onSelectPartKey={setSelectedPartKey}
          />
        )}

        {activeLinearPlan && (
          <LinearCutting1DPanel
            projectName={currentProject.name}
            group={activeLinearPlan}
            allGroups={cutting.linearPlans}
            settings={currentProject.cuttingSettings}
            onUpdateSettings={updateCuttingSettings}
            selectedPartKey={selectedPartKey}
            onSelectPartKey={setSelectedPartKey}
          />
        )}
      </main>
    </div>
  );
};
