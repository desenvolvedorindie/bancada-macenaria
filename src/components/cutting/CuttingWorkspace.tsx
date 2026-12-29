import React, { useEffect, useMemo, useState } from 'react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { getUrlParam, setUrlParams } from '../../utils/urlState';
import { BenchPart } from '../../types/workbench';
import { computeExposedPaintAreaM2, getPartCuttingGroupKey } from '../../utils/cuttingGroups';
import { LinearCutting1DPanel } from './LinearCutting1DPanel';
import { PartsListPanel } from './PartsListPanel';
import { SheetCutting2DPanel } from './SheetCutting2DPanel';
import { CuttingUnit, formatCutDim, formatSectionLabel } from './cuttingUnit';

export const CuttingWorkspace: React.FC = () => {
  const {
    currentProject,
    model,
    cutting,
    updateCuttingSettings,
    selectedPartKey,
    setSelectedPartKey
  } = useWorkbench();

  const paintArea = useMemo(
    () => computeExposedPaintAreaM2(model.parts, Boolean(currentProject.config.doubleTop)),
    [model.parts, currentProject.config.doubleTop]
  );

  const [activeGroupKey, setActiveGroupKey] = useState<string>(() => getUrlParam('cutGroup') ?? '');
  const [unit, setUnit] = useState<CuttingUnit>(() => (getUrlParam('cutUnit') === 'cm' ? 'cm' : 'mm'));

  const groupTabs = useMemo(() => {
    const sheets = cutting.sheetPlans.map((p) => {
      const m2 = paintArea.byGroup[p.groupKey];
      return {
        key: p.groupKey,
        kind: 'sheet' as const,
        label: `Chapa ${p.material} ${formatCutDim(p.thicknessMm, unit)} (${p.totalSheets})${m2 ? ` • ${m2.toFixed(2)} m²` : ''}`
      };
    });
    const bars = cutting.linearPlans.map((lp) => {
      const m2 = !lp.groupKey.startsWith('ttrack::') ? paintArea.byGroup[lp.groupKey] : undefined;
      const sec = formatSectionLabel(lp.sectionLabel, unit);
      return {
        key: lp.groupKey,
        kind: 'lumber' as const,
        label: lp.groupKey.startsWith('ttrack::')
          ? `Trilho T-Track ${sec} (${lp.totalBars})`
          : lp.thicknessMm <= 25 && lp.widthMm >= 70
            ? `Tábua ${sec} (${lp.totalBars})${m2 ? ` • ${m2.toFixed(2)} m²` : ''}`
            : `Barrote ${sec} (${lp.totalBars})${m2 ? ` • ${m2.toFixed(2)} m²` : ''}`
      };
    });
    return [...sheets, ...bars].sort((a, b) =>
      a.label.localeCompare(b.label, 'pt-BR', { numeric: true })
    );
  }, [cutting, paintArea, unit]);

  useEffect(() => {
    setUrlParams({ cutUnit: unit });
  }, [unit]);

  useEffect(() => {
    if (!groupTabs.some((t) => t.key === activeGroupKey) && groupTabs.length > 0) {
      setActiveGroupKey(groupTabs[0].key);
    } else if (activeGroupKey) {
      setUrlParams({ cutGroup: activeGroupKey });
    }
  }, [groupTabs, activeGroupKey]);

  const handleSelectPart = (part: BenchPart) => {
    setSelectedPartKey(part.key);
    const key = getPartCuttingGroupKey(part);
    if (groupTabs.some((t) => t.key === key)) setActiveGroupKey(key);
  };

  const activeSheetPlan = cutting.sheetPlans.find((p) => p.groupKey === activeGroupKey);
  const activeLinearPlan = cutting.linearPlans.find((p) => p.groupKey === activeGroupKey);
  const activeGroupM2 = paintArea.byGroup[activeGroupKey];

  return (
    <div className="planar-workspace">
      <PartsListPanel
        parts={model.parts}
        selectedPartKey={selectedPartKey}
        onSelectPart={handleSelectPart}
        unit={unit}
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
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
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
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'inline-flex', gap: 2, padding: 2, borderRadius: 6, background: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
              {(['mm', 'cm'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  className={`btn ${unit === u ? 'active' : ''}`}
                  style={{ padding: '3px 9px', fontSize: 11.5 }}
                  onClick={() => setUnit(u)}
                >
                  {u}
                </button>
              ))}
            </div>
            <div
              title="Área total exposta para pintura/seladora (desconta faces coladas, encostadas na parede e o topo do quadro sob o tampo)"
              style={{
                fontSize: 12,
                padding: '5px 10px',
                borderRadius: 6,
                background: 'rgba(56, 189, 248, 0.12)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                color: '#bae6fd',
                whiteSpace: 'nowrap'
              }}
            >
              Pintura:{' '}
              {activeGroupM2 !== undefined && (
                <>
                  <strong>{activeGroupM2.toFixed(2)} m²</strong> (grupo) •{' '}
                </>
              )}
              <strong>{paintArea.totalM2.toFixed(2)} m²</strong> total{' '}
              <span style={{ opacity: 0.8, fontSize: 11 }}>
                (Chapas {paintArea.sheetM2.toFixed(2)} m² • Maciça {paintArea.lumberM2.toFixed(2)} m²)
              </span>
            </div>
          </div>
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
            paintGroupM2={activeGroupM2}
            paintTotalM2={paintArea.totalM2}
            unit={unit}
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
            paintGroupM2={activeGroupM2}
            paintTotalM2={paintArea.totalM2}
            unit={unit}
          />
        )}
      </main>
    </div>
  );
};
