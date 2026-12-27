import React from 'react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { computeExposedPaintAreaM2 } from '../../utils/cuttingGroups';

const formatBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

export const StatusBar: React.FC = () => {
  const { model, cutting, purchases } = useWorkbench();
  const totalCost = purchases.reduce((acc, it) => acc + it.qty * it.unitPriceBRL, 0);
  const paintArea = computeExposedPaintAreaM2(model.parts, Boolean(model.config.doubleTop));

  return (
    <footer className="ide-statusbar">
      <div className="status-group">
        <span>
          BANCADA: {model.config.tableLengthMm} × {model.config.tableDepthMm} ×{' '}
          {model.config.workingHeightMm} mm
        </span>
        {model.hasErrors ? (
          <span style={{ color: 'var(--danger)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <XCircle size={13} /> Colisão detectada
          </span>
        ) : model.hasWarnings ? (
          <span style={{ color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <AlertTriangle size={13} /> Atenção na geometria
          </span>
        ) : (
          <span style={{ color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <CheckCircle2 size={13} /> Dobra validada (folga {model.dims.legClearanceMm} mm)
          </span>
        )}
      </div>

      <div className="status-group">
        <span>Chapas: {cutting.totalSheets}</span>
        <span>Barrotes: {cutting.totalBars}</span>
        <span title={`Área exposta para pintura — Chapas ${paintArea.sheetM2.toFixed(2)} m² • Maciça ${paintArea.lumberM2.toFixed(2)} m²`}>
          Pintura: {paintArea.totalM2.toFixed(2)} m²
        </span>
        <span>Peso est.: {model.weight.totalBenchKg} kg</span>
        <span style={{ color: 'var(--primary)', fontWeight: 700 }}>
          Orçamento: {formatBRL(totalCost)}
        </span>
      </div>
    </footer>
  );
};
