import React from 'react';
import { Layers, Ruler, Sparkles } from 'lucide-react';
import { SHEET_MATERIAL_CATALOG, WORKBENCH_PRESETS } from '../../../data/catalogs';
import { BenchGeometryModel, SheetMaterial, WorkbenchConfig } from '../../../types/workbench';
import { computeDogHoleGridMm, getDogHoleSpacingMm } from '../../../utils/engine/dimensions';
import {
  TTRACK_COMMERCIAL_LENGTHS_MM,
  collectRawTTrackLengthsMm,
  optimizeMixedTTrackBarCuts,
  summarizeBarCounts
} from '../../../utils/optimizer/tTrackBarOptimizer';
import { SliderField } from './SliderField';

interface DimensionsAndTopSectionProps {
  cfg: WorkbenchConfig;
  model: BenchGeometryModel;
  totalSheets: number;
  updateConfig: (patch: Partial<WorkbenchConfig>) => void;
  applyPreset: (presetId: string) => void;
}

export const DimensionsAndTopSection: React.FC<DimensionsAndTopSectionProps> = ({
  cfg,
  model,
  totalSheets,
  updateConfig,
  applyPreset
}) => (
  <>
    <div className="card">
      <div className="card-title">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <Sparkles size={13} /> Presets Rápidos
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 6 }}>
        {WORKBENCH_PRESETS.map((pr) => (
          <button
            key={pr.id}
            className="btn"
            style={{ justifyContent: 'space-between', padding: '7px 10px', gap: 8, overflow: 'hidden' }}
            onClick={() => {
              if (
                window.confirm(
                  `Substituir as configurações atuais pelo preset "${pr.name}" (${pr.subtitle})?`
                )
              ) {
                applyPreset(pr.id);
              }
            }}
          >
            <span style={{ fontWeight: 700, flexShrink: 0 }}>{pr.name}</span>
            <span
              style={{
                fontSize: 11,
                color: 'var(--text-muted)',
                fontWeight: 500,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {pr.subtitle}
            </span>
          </button>
        ))}
      </div>
    </div>

    <div className="card">
      <div className="card-title">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <Ruler size={13} /> Dimensões Gerais (mm)
        </span>
      </div>

      <SliderField
        label="Comprimento do Tampo"
        value={cfg.tableLengthMm}
        min={1200}
        max={model.dims.maxTopLengthMm}
        step={10}
        onChange={(v) => updateConfig({ tableLengthMm: v })}
      />
      <SliderField
        label="Profundidade do Tampo"
        value={cfg.tableDepthMm}
        min={600}
        max={model.dims.maxTopDepthMm}
        step={10}
        onChange={(v) => updateConfig({ tableDepthMm: v })}
      />
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: -4 }}>
        Limite de 1 folha (útil):{' '}
        <strong style={{ color: 'var(--primary)' }}>
          {model.dims.maxTopLengthMm} × {model.dims.maxTopDepthMm} mm
        </strong>
      </div>
      <SliderField
        label="Altura de Trabalho"
        value={cfg.workingHeightMm}
        min={750}
        max={1050}
        step={5}
        onChange={(v) => updateConfig({ workingHeightMm: v })}
      />
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: -4 }}>
        Total base → topo:{' '}
        <strong style={{ color: 'var(--primary)' }}>
          {cfg.flipCasters
            ? `${Math.round(model.dims.woodLegLength)} (pé) + 4 (folga) + ${model.dims.effectiveTopT} (tampo)`
            : `${model.dims.casterHeightMm} (rodízio) + ${Math.round(model.dims.woodLegLength)} (pé) + 4 (folga) + ${model.dims.effectiveTopT} (tampo)`}
        </strong>{' '}
        = {cfg.workingHeightMm} mm • Barrote parede:{' '}
        <strong style={{ color: 'var(--primary)' }}>{model.dims.wallLedgerHeightMm} mm</strong>
      </div>
      <div className="field-row" style={{ marginTop: 4 }}>
        <label className="field-label">
          Batente Frontal (Parede) • Beiral de fixação: {Math.max(0, (cfg.wallLipWidthMm ?? 100) - model.dims.wallLedgerH)} mm
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
          {([70, 100, 150] as const).map((w) => (
            <button
              key={w}
              className={`btn ${(cfg.wallLipWidthMm ?? 100) === w ? 'active' : ''}`}
              style={{ fontSize: 11, padding: '5px 6px' }}
              onClick={() => {
                const backOv = Math.max(0, w - model.dims.wallLedgerH);
                updateConfig({
                  wallLipWidthMm: w,
                  ...(cfg.overhangMode === 'back_only' ? { overhangMm: backOv } : {})
                });
              }}
            >
              2×{w / 10} cm ({w} mm)
            </button>
          ))}
        </div>
      </div>

      <div className="field-row" style={{ marginTop: 2 }}>
        <label className="field-label">Beiral dos Demais Lados</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {(
            [
              ['back_only', 'Só na Traseira (Fixação)'],
              ['all_sides', '4 Lados (Perímetro)']
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              className={`btn ${(cfg.overhangMode ?? 'all_sides') === mode ? 'active' : ''}`}
              style={{ fontSize: 11, padding: '5px 6px' }}
              onClick={() => {
                if (mode === 'back_only') {
                  const backOv = Math.max(0, (cfg.wallLipWidthMm ?? 100) - model.dims.wallLedgerH);
                  updateConfig({ overhangMode: mode, overhangMm: backOv });
                } else {
                  updateConfig({ overhangMode: mode });
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {(cfg.overhangMode ?? 'all_sides') === 'all_sides' && (
        <SliderField
          label="Beiral dos Demais Lados (Frente / Laterais)"
          value={Math.max(0, cfg.overhangMm)}
          min={0}
          max={150}
          step={5}
          onChange={(v) => updateConfig({ overhangMm: v })}
        />
      )}
    </div>

    <div className="card">
      <div className="card-title">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <Layers size={13} /> Tampo & Caixa (Chapas)
        </span>
        <span className={`badge ${totalSheets > 1 ? 'badge-warn' : 'badge-ok'}`}>
          {totalSheets} folha{totalSheets > 1 ? 's' : ''}
        </span>
      </div>

      <div className="field-row">
        <label className="field-label">Material da Chapa</label>
        <select
          className="select"
          value={cfg.topMaterial}
          onChange={(e) => updateConfig({ topMaterial: e.target.value as SheetMaterial })}
        >
          {Object.keys(SHEET_MATERIAL_CATALOG).map((mat) => (
            <option key={mat} value={mat}>
              {mat}
            </option>
          ))}
        </select>
      </div>

      <div className="field-row">
        <label className="field-label">Espessura do Tampo Principal</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
          {[15, 18, 25, 30].map((th) => (
            <button
              key={th}
              className={`btn ${cfg.topThicknessMm === th ? 'active' : ''}`}
              onClick={() => updateConfig({ topThicknessMm: th })}
            >
              {th} mm
            </button>
          ))}
        </div>
      </div>

      <label className="toggle-row">
        <span>
          Tampo Duplo (
          {cfg.doubleTop
            ? `${cfg.topThicknessMm} + ${cfg.secondTopThicknessMm ?? cfg.topThicknessMm} = ${model.dims.effectiveTopT} mm`
            : `${cfg.topThicknessMm * 2} mm`}
          )
        </span>
        <input
          type="checkbox"
          checked={cfg.doubleTop}
          onChange={(e) => updateConfig({ doubleTop: e.target.checked })}
        />
      </label>

      {cfg.doubleTop && (
        <div className="field-row">
          <label className="field-label">Espessura da 2ª Chapa Colada (mm)</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4 }}>
            {[6, 10, 15, 18, 25, 30].map((th) => (
              <button
                key={th}
                className={`btn ${(cfg.secondTopThicknessMm ?? cfg.topThicknessMm) === th ? 'active' : ''}`}
                onClick={() => updateConfig({ secondTopThicknessMm: th })}
              >
                {th}
              </button>
            ))}
          </div>
        </div>
      )}

      <label className="toggle-row">
        <span>Furos Dog Holes no Tampo (Ø {cfg.dogHoleDiameterMm ?? 20} mm)</span>
        <input
          type="checkbox"
          checked={Boolean(cfg.includeDogHoles)}
          onChange={(e) => updateConfig({ includeDogHoles: e.target.checked })}
        />
      </label>

      {cfg.includeDogHoles && (
        <div className="field-row">
          <label className="field-label">
            Diâmetro dos Dog Holes (malha {getDogHoleSpacingMm(cfg)}×{getDogHoleSpacingMm(cfg)} mm)
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {([19, 20] as const).map((dia) => (
              <button
                key={dia}
                className={`btn ${(cfg.dogHoleDiameterMm ?? 20) === dia ? 'active' : ''}`}
                onClick={() => updateConfig({ dogHoleDiameterMm: dia })}
              >
                Ø {dia} mm
              </button>
            ))}
          </div>
          <label className="field-label" style={{ marginTop: 8 }}>
            Espaçamento da Malha (Gabarito)
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 6 }}>
            <button
              className={`btn ${getDogHoleSpacingMm(cfg) === 96 ? 'active' : ''}`}
              style={{ fontSize: 11, padding: '5px 6px' }}
              onClick={() => updateConfig({ dogHoleSpacingMm: 96 })}
            >
              96 × 96 mm (MFT / Goingmake)
            </button>
          </div>
          <label className="toggle-row" style={{ marginTop: 6 }}>
            <span>Dog Holes no Quadro Frontal e Lateral</span>
            <input
              type="checkbox"
              checked={Boolean(cfg.includeFrontApronDogHoles)}
              onChange={(e) => updateConfig({ includeFrontApronDogHoles: e.target.checked })}
            />
          </label>
          {getDogHoleSpacingMm(cfg) === 96 ? (
            <div style={{ marginTop: 8 }}>
              <label className="field-label">Distância da Borda ao 1º Furo (Ref. Frente/Dir. • Goingmake)</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                {([64, 96, 128, 160, 192, 224, 256] as const).map((ed) => (
                  <button
                    key={ed}
                    className={`btn ${(cfg.dogHoleEdgeGuideMm ?? 96) === ed ? 'active' : ''}`}
                    style={{ fontSize: 11, padding: '4px 4px' }}
                    onClick={() => updateConfig({ dogHoleEdgeGuideMm: ed })}
                  >
                    {ed} mm
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <SliderField
              label="Margem da Borda (Dog Holes)"
              value={cfg.dogHoleMarginMm ?? 55}
              min={0}
              max={150}
              step={5}
              onChange={(v) => updateConfig({ dogHoleMarginMm: v })}
            />
          )}
          {(() => {
            const frameOffsetZ = cfg.overhangMode === 'back_only' ? cfg.overhangMm / 2 : 0;
            const dogGrid = computeDogHoleGridMm(cfg, model.dims, frameOffsetZ);
            return (
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
                Centro do 1º furo → borda: Esq. <strong>{dogGrid.distLeftCenterMm} mm</strong> • Dir.{' '}
                <strong>{dogGrid.distRightCenterMm} mm</strong> • Frente{' '}
                <strong>{dogGrid.distFrontCenterMm} mm</strong> • Trás{' '}
                <strong>{dogGrid.distBackCenterMm} mm</strong> ({dogGrid.countX}×{dogGrid.countZ})
              </span>
            );
          })()}
        </div>
      )}

      <label className="toggle-row">
        <span>Trilhos T-Track Fresados Rente ao Tampo</span>
        <input
          type="checkbox"
          checked={Boolean(cfg.includeTTrack)}
          onChange={(e) => updateConfig({ includeTTrack: e.target.checked })}
        />
      </label>

      {cfg.includeTTrack && (
        <div className="field-row">
          <label className="field-label">Disposição dos T-Tracks (19 × 9,5 mm)</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
            {(
              [
                ['double_long', '2 Longitud.'],
                ['l_shape', 'Long.+Transv.'],
                ['zoned', 'Por Zona']
              ] as const
            ).map(([layout, label]) => (
              <button
                key={layout}
                className={`btn ${(cfg.tTrackLayout ?? 'double_long') === layout ? 'active' : ''}`}
                style={{ fontSize: 11, padding: '5px 4px' }}
                onClick={() => updateConfig({ tTrackLayout: layout })}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="field-label" style={{ marginTop: 6 }}>
            Barra Comercial T-Track (múltiplos)
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
            {TTRACK_COMMERCIAL_LENGTHS_MM.map((len) => (
              <button
                key={len}
                className={`btn ${!cfg.tTrackUseMixedBars && (cfg.tTrackBarLengthMm ?? 1000) === len ? 'active' : ''}`}
                style={{ fontSize: 11, padding: '4px 4px' }}
                onClick={() => updateConfig({ tTrackBarLengthMm: len, tTrackUseMixedBars: false })}
              >
                {len} mm
              </button>
            ))}
          </div>
          {(() => {
            const available =
              cfg.tTrackAvailableBarLengthsMm && cfg.tTrackAvailableBarLengthsMm.length > 0
                ? cfg.tTrackAvailableBarLengthsMm
                : [...TTRACK_COMMERCIAL_LENGTHS_MM];
            const rawTracks = collectRawTTrackLengthsMm(model);
            if (rawTracks.length === 0) return null;
            const optPlan = optimizeMixedTTrackBarCuts(rawTracks, available);
            const breakdown = summarizeBarCounts(optPlan.bars)
              .map((c) => `${c.qty}× ${c.lengthMm} mm`)
              .join(' + ');
            const isMixed = Boolean(cfg.tTrackUseMixedBars);
            return (
              <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <button
                  className={`btn ${isMixed ? 'active' : 'btn-primary'}`}
                  style={{ width: '100%', justifyContent: 'center', gap: 6, fontSize: 11.5 }}
                  onClick={() => updateConfig({ tTrackUseMixedBars: !isMixed, tTrackBarLengthMm: optPlan.barLengthMm })}
                >
                  <Sparkles size={13} />
                  {isMixed
                    ? `Otimização Mista Ativa (${optPlan.efficiencyPct.toFixed(1)}%)`
                    : `Otimizar Barras T-Track (${optPlan.efficiencyPct.toFixed(1)}%)`}
                </button>
                <div className="field-hint" style={{ fontSize: 10.5 }}>
                  Compra sugerida: <strong>{breakdown}</strong> ({optPlan.totalStockM.toFixed(2)} m •{' '}
                  {optPlan.efficiencyPct.toFixed(1)}% aprov.)
                </div>
              </div>
            );
          })()}
          <label className="field-label" style={{ marginTop: 6 }}>
            Cor do Alumínio (T-Track)
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {(
              [
                ['white', 'Branco', '#e2e8f0'],
                ['blue', 'Azul', '#2563eb'],
                ['red', 'Vermelho', '#dc2626']
              ] as const
            ).map(([colorKey, label, swatch]) => (
              <button
                key={colorKey}
                className={`btn ${(cfg.tTrackColor ?? 'white') === colorKey ? 'active' : ''}`}
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                onClick={() => updateConfig({ tTrackColor: colorKey })}
              >
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    background: swatch,
                    border: '1px solid rgba(255,255,255,0.45)',
                    flexShrink: 0
                  }}
                />
                {label}
              </button>
            ))}
          </div>
          <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
            Junção em quina 90° + faixa frontal livre longe da serra e tupia
          </span>
          <label className="toggle-row" style={{ marginTop: 6 }}>
            <span>Trilho T-Track no Quadro Frontal e Lateral</span>
            <input
              type="checkbox"
              checked={Boolean(cfg.includeFrontApronTTrack)}
              onChange={(e) => updateConfig({ includeFrontApronTTrack: e.target.checked })}
            />
          </label>
        </div>
      )}

      <SliderField
        label="Altura da Caixa sob o Tampo (Quadro)"
        value={model.dims.apronH}
        min={60}
        max={Math.max(200, model.dims.apronH)}
        step={5}
        onChange={(v) => updateConfig({ apronHeightMm: v, autoApronHeight: false })}
      />
      <label className="toggle-row" style={{ marginTop: -2 }}>
        <span>Altura Automática (Acomodar Tudo)</span>
        <input
          type="checkbox"
          checked={Boolean(cfg.autoApronHeight)}
          onChange={(e) => updateConfig({ autoApronHeight: e.target.checked })}
        />
      </label>

      <div className="field-row">
        <label className="field-label">Espessura da Caixa sob o Tampo (mm)</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4 }}>
          {[6, 10, 15, 18, 25, 30].map((th) => (
            <button
              key={th}
              className={`btn ${(cfg.apronThicknessMm ?? cfg.topThicknessMm) === th ? 'active' : ''}`}
              onClick={() => updateConfig({ apronThicknessMm: th })}
            >
              {th}
            </button>
          ))}
        </div>
      </div>
    </div>
  </>
);
