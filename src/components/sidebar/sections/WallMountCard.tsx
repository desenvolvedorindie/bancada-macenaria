import React from 'react';
import { Anchor } from 'lucide-react';
import { BenchGeometryModel, WorkbenchConfig } from '../../../types/workbench';
import { computeMultiboardLayout, getWallCenterGapHMm } from '../../../utils/engine/dimensions';

interface WallMountCardProps {
  cfg: WorkbenchConfig;
  model: BenchGeometryModel;
  updateConfig: (patch: Partial<WorkbenchConfig>) => void;
}

export const WallMountCard: React.FC<WallMountCardProps> = ({ cfg, model, updateConfig }) => {
  const stripH = cfg.wallStripHeightMm ?? 260;
  const extraHalf = Math.round((stripH - 200) / 2);

  return (
    <div className="card">
      <div className="card-title">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <Anchor size={13} /> Fixação na Parede
        </span>
      </div>

      <div className="field-row">
        <label className="field-label">Painel de Parede (Fundo)</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {(
            [
              ['full', 'Completo'],
              ['strips', 'Faixas (Topo + Base)']
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              className={`btn ${(cfg.wallBackMode ?? 'full') === mode ? 'active' : ''}`}
              onClick={() => updateConfig({ wallBackMode: mode })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {(cfg.wallBackMode ?? 'full') === 'strips' && (
        <div className="field-row">
          <label className="field-label">Entre Faixas (Organizador na Parede)</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {(
              [
                ['none', 'Nenhum'],
                ['multiboard', 'Multiboard 3D'],
                ['french_cleat', 'Placas French Cleat'],
                ['solid', 'Placa Lisa']
              ] as const
            ).map(([org, label]) => {
              const curOrg =
                cfg.wallCenterOrganizer === 'pegboard'
                  ? 'multiboard'
                  : (cfg.wallCenterOrganizer ?? 'none');
              return (
                <button
                  key={org}
                  className={`btn ${curOrg === org ? 'active' : ''}`}
                  onClick={() => updateConfig({ wallCenterOrganizer: org })}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {(() => {
            const gapHMm = getWallCenterGapHMm(cfg, model.dims);
            const curOrg = cfg.wallCenterOrganizer === 'pegboard' ? 'multiboard' : (cfg.wallCenterOrganizer ?? 'none');
            const mb = curOrg === 'multiboard' ? computeMultiboardLayout(model.dims.backPanelLengthMm, gapHMm) : null;
            return (
              <div className="field-hint" style={{ marginTop: 4 }}>
                Espaço total entre faixas: <strong>{model.dims.backPanelLengthMm} × {gapHMm} mm</strong>
                {mb && mb.totalTiles > 0 && ` (${mb.colCells.length}×${mb.rowCells.length} placas Multiboard até ${mb.maxW}×${mb.maxH} mm)`}
              </div>
            );
          })()}
        </div>
      )}

      <div className="field-row">
        <label className="field-label">Material das Faixas e Batente de Parede</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {(
            [
              ['lumber', 'Tábua 2 cm (Maciça)'],
              ['plywood', 'Chapa (Compensado)']
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              className={`btn ${(cfg.wallStripMaterialMode ?? 'lumber') === mode ? 'active' : ''}`}
              style={{ fontSize: 11, padding: '5px 6px' }}
              onClick={() =>
                updateConfig(
                  mode === 'plywood'
                    ? { wallStripMaterialMode: mode, wallBackThicknessMm: cfg.topThicknessMm }
                    : { wallStripMaterialMode: mode }
                )
              }
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {(cfg.wallBackMode ?? 'full') === 'strips' && (cfg.wallStripMaterialMode ?? 'lumber') === 'plywood' && (
        <div className="field-row">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label className="field-label" style={{ marginBottom: 0 }}>
              Altura das Faixas de Parede
            </label>
            <span className="value-badge">{stripH} mm</span>
          </div>
          <input
            type="range"
            min={200}
            max={450}
            step={10}
            value={stripH}
            onChange={(e) => updateConfig({ wallStripHeightMm: Number(e.target.value) })}
          />
          <div className="field-hint">
            Margem acima do calço: +{extraHalf} mm • abaixo atrás do tampo: +{extraHalf + 20} mm
          </div>
        </div>
      )}

      {((cfg.wallStripMaterialMode ?? 'lumber') === 'plywood' || (cfg.wallBackMode ?? 'full') === 'full') && (
        <div className="field-row">
          <label className="field-label">Espessura da Chapa de Parede (mm)</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4 }}>
            {[6, 10, 15, 18, 25, 30].map((th) => (
              <button
                key={th}
                className={`btn ${(cfg.wallBackThicknessMm ?? cfg.topThicknessMm) === th ? 'active' : ''}`}
                onClick={() => updateConfig({ wallBackThicknessMm: th })}
              >
                {th}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: -2 }}>
        Trincos na parede alinhados automaticamente ao Sarrafo Inferior Interno das pernas dobradas ({Math.round(model.dims.frameL / 2 - model.dims.apronT - model.dims.legW)} mm).
      </div>
    </div>
  );
};
