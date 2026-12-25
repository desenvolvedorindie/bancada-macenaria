import React, { useEffect, useState } from 'react';
import { Anchor, Hammer, Layers, Package, Ruler, Settings2, Sparkles, Wrench } from 'lucide-react';
import { SidebarResizer } from '../layout/SidebarResizer';
import {
  CASTER_CATALOG,
  LEG_SECTIONS,
  SHEET_MATERIAL_CATALOG,
  STRETCHER_SECTIONS,
  WOOD_SPECIES_CATALOG,
  WORKBENCH_PRESETS
} from '../../data/catalogs';
import { useWorkbench } from '../../context/WorkbenchContext';
import {
  MITER_CUT_DEPTH_MM,
  MITER_EDGE_INSET_MM,
  computeOptimalMiterSawPosition,
  computeOptimalRouterPosition,
  computeOptimalTableSawPosition
} from '../../utils/routerOptimizer';
import {
  CasterSizeId,
  RailJointType,
  SheetMaterial,
  WoodSpecies
} from '../../types/workbench';

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}

const SliderField: React.FC<SliderFieldProps> = ({
  label,
  value,
  min,
  max,
  step = 10,
  unit = 'mm',
  onChange
}) => (
  <div className="field-row">
    <div className="field-label">
      <span>{label}</span>
      <span className="field-value">
        {value} {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  </div>
);

export const ConfigSidebar: React.FC<{ visible: boolean }> = ({ visible }) => {
  const { currentProject, updateConfig, applyPreset, model, cutting } =
    useWorkbench();
  const cfg = currentProject.config;
  const [routerOptNote, setRouterOptNote] = useState<string | null>(null);
  const [sawOptNote, setSawOptNote] = useState<string | null>(null);
  const [miterOptNote, setMiterOptNote] = useState<string | null>(null);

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
        {/* Presets Rápidos */}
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

        {/* Dimensões Gerais */}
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
          <SliderField
            label="Beiral do Tampo"
            value={Math.max(0, cfg.overhangMm)}
            min={0}
            max={80}
            step={5}
            onChange={(v) => updateConfig({ overhangMm: v })}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: -2 }}>
            {(
              [
                ['all_sides', '4 Lados (Perímetro)'],
                ['back_only', 'Só na Traseira']
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                className={`btn ${(cfg.overhangMode ?? 'all_sides') === mode ? 'active' : ''}`}
                style={{ fontSize: 11, padding: '5px 6px' }}
                onClick={() => updateConfig({ overhangMode: mode })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Tampo & Caixa Estrutural */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Layers size={13} /> Tampo & Caixa (Chapas)
            </span>
            <span className={`badge ${cutting.totalSheets > 1 ? 'badge-warn' : 'badge-ok'}`}>
              {cutting.totalSheets} folha{cutting.totalSheets > 1 ? 's' : ''}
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
              <label className="field-label">Diâmetro dos Dog Holes (malha 100×100 mm)</label>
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
              <label className="toggle-row" style={{ marginTop: 6 }}>
                <span>Dog Holes no Quadro Frontal e Lateral</span>
                <input
                  type="checkbox"
                  checked={Boolean(cfg.includeFrontApronDogHoles)}
                  onChange={(e) => updateConfig({ includeFrontApronDogHoles: e.target.checked })}
                />
              </label>
              <SliderField
                label="Margem da Borda (Dog Holes)"
                value={cfg.dogHoleMarginMm ?? 55}
                min={0}
                max={150}
                step={5}
                onChange={(v) => updateConfig({ dogHoleMarginMm: v })}
              />
              {(() => {
                const rDog = (cfg.dogHoleDiameterMm ?? 20) / 2;
                const dogMargin = cfg.dogHoleMarginMm ?? 55;
                const spacing = 100;
                const usableHalfX = Math.max(0, model.dims.frameL / 2 - model.dims.apronT - rDog - dogMargin);
                const usableHalfZ = Math.max(0, model.dims.frameD / 2 - model.dims.apronT - rDog - dogMargin);
                const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
                const countZ = Math.max(1, Math.floor((2 * usableHalfZ) / spacing) + 1);
                const frameOffsetZ = cfg.overhangMode === 'back_only' ? cfg.overhangMm / 2 : 0;
                const startZ = -((countZ - 1) * spacing) / 2 + frameOffsetZ;
                const lastZ = startZ + (countZ - 1) * spacing;
                const distLatEdge = Math.round(cfg.tableLengthMm / 2 - ((countX - 1) * spacing) / 2 - rDog);
                const distBackEdge = Math.round(cfg.tableDepthMm / 2 + startZ - rDog);
                const distFrontEdge = Math.round(cfg.tableDepthMm / 2 - lastZ - rDog);
                return (
                  <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                    Distância efetiva (borda do furo → tampo): Lat.{' '}
                    <strong>{distLatEdge} mm</strong> • Frente{' '}
                    <strong>{distFrontEdge} mm</strong> • Trás{' '}
                    <strong>{distBackEdge} mm</strong> ({countX}×{countZ})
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
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
              {[6, 10, 15, 18, 25].map((th) => (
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

        {/* Estrutura de Madeira, Travessas & Rodízios */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Hammer size={13} /> Estrutura de Madeira & Rodízios
            </span>
          </div>

          <div className="field-row">
            <label className="field-label">Espécie da Madeira</label>
            <select
              className="select"
              value={cfg.woodSpecies}
              onChange={(e) => updateConfig({ woodSpecies: e.target.value as WoodSpecies })}
            >
              {Object.keys(WOOD_SPECIES_CATALOG).map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <label className="field-label">Bitola das Pernas</label>
            <select
              className="select"
              value={cfg.legSectionId}
              onChange={(e) => updateConfig({ legSectionId: e.target.value })}
            >
              {LEG_SECTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <label className="field-label">Bitola das Travessas</label>
            <select
              className="select"
              value={cfg.stretcherSectionId}
              onChange={(e) => updateConfig({ stretcherSectionId: e.target.value })}
            >
              {STRETCHER_SECTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <label className="field-label">Quantidade de Travessas Longitudinais</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {(
                [
                  [1, '1 (Central)'],
                  [2, '2 (Paralelas)']
                ] as const
              ).map(([cnt, label]) => (
                <button
                  key={cnt}
                  className={`btn ${(cfg.stretcherCount ?? 1) === cnt ? 'active' : ''}`}
                  onClick={() => updateConfig({ stretcherCount: cnt })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="field-row">
            <label className="field-label">Posição do Travamento Interno das Pernas</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {(
                [
                  ['top', 'Em Cima'],
                  ['bottom', 'Em Baixo']
                ] as const
              ).map(([pos, label]) => (
                <button
                  key={pos}
                  className={`btn ${(cfg.topRailPosition ?? 'top') === pos ? 'active' : ''}`}
                  onClick={() => updateConfig({ topRailPosition: pos })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="field-row">
            <label className="field-label">Rodízios com Trava (4 un)</label>
            <select
              className="select"
              value={cfg.casterSize}
              onChange={(e) => updateConfig({ casterSize: e.target.value as CasterSizeId })}
            >
              {Object.values(CASTER_CATALOG).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Perna de madeira cortada em{' '}
              <strong style={{ color: 'var(--primary)' }}>
                {Math.round(model.dims.woodLegLength)} mm
              </strong>{' '}
              {cfg.flipCasters
                ? '(apoia direto no chão • descontado apenas 4 mm da dobradiça).'
                : `(descontado rodízio de ${model.dims.casterHeightMm} mm + 4 mm de folga da dobradiça).`}
            </span>
          </div>

          <label className="toggle-row">
            <span>Rodízios Retráteis (Pés Dobráveis)</span>
            <input
              type="checkbox"
              checked={Boolean(cfg.flipCasters)}
              onChange={(e) => updateConfig({ flipCasters: e.target.checked })}
            />
          </label>
        </div>

        {/* Fixação na Parede */}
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
                    ['pegboard', 'Pegboard Perfurado'],
                    ['french_cleat', 'Placas French Cleat'],
                    ['solid', 'Placa Lisa']
                  ] as const
                ).map(([org, label]) => (
                  <button
                    key={org}
                    className={`btn ${(cfg.wallCenterOrganizer ?? 'none') === org ? 'active' : ''}`}
                    onClick={() => updateConfig({ wallCenterOrganizer: org })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="field-row">
            <label className="field-label">Espessura do Painel de Parede + Batente (mm)</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
              {[6, 10, 15, 18, 25].map((th) => (
                <button
                  key={th}
                  className={`btn ${(cfg.wallBackThicknessMm ?? 10) === th ? 'active' : ''}`}
                  onClick={() => updateConfig({ wallBackThicknessMm: th })}
                >
                  {th}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const minWallLatchMm = Math.ceil((model.dims.railH / 2 + 25) / 5) * 5;
            const maxSpanMm = Math.min(model.dims.backPanelLengthMm, cfg.tableLengthMm);
            const maxWallLatchMm = Math.max(
              minWallLatchMm,
              Math.floor((maxSpanMm / 2 - model.dims.railH / 2 - 15) / 5) * 5
            );
            const defaultWallLatchMm = Math.round((cfg.tableLengthMm * 0.36) / 5) * 5;
            const currentWallLatchMm = Math.max(
              minWallLatchMm,
              Math.min(maxWallLatchMm, cfg.wallLatchOffsetMm ?? defaultWallLatchMm)
            );
            return (
              <SliderField
                label="Posição dos Trincos na Parede (Centro → Bordas)"
                value={currentWallLatchMm}
                min={minWallLatchMm}
                max={maxWallLatchMm}
                step={5}
                onChange={(v) => updateConfig({ wallLatchOffsetMm: v })}
              />
            );
          })()}
        </div>

        {/* Prateleira Inferior */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Package size={13} /> Prateleira Inferior
            </span>
          </div>

          <label className="toggle-row">
            <span>Prateleira Inferior Encaixável</span>
            <input
              type="checkbox"
              checked={cfg.includeLowerShelf}
              onChange={(e) => updateConfig({ includeLowerShelf: e.target.checked })}
            />
          </label>

          {(() => {
            const maxStretcherH = Math.max(
              420,
              Math.floor(
                (cfg.workingHeightMm -
                  model.dims.effectiveTopT -
                  model.dims.apronH -
                  model.dims.strH / 2 -
                  (cfg.includeLowerShelf ? cfg.shelfThicknessMm : 0) -
                  10) /
                  5
              ) * 5
            );
            const shelfTopFromFloor = Math.round(
              cfg.stretcherHeightFromFloorMm +
                model.dims.strH / 2 +
                (cfg.includeLowerShelf ? cfg.shelfThicknessMm : 0)
            );
            const gapToTableTop = Math.round(cfg.workingHeightMm - shelfTopFromFloor);
            return (
              <>
                <div className="field-row">
                  <label className="field-label">Tipo de Encaixe dos Sarrafos / Travessas</label>
                  <select
                    className="select"
                    value={cfg.railJointType ?? 'meia_madeira'}
                    onChange={(e) =>
                      updateConfig({ railJointType: e.target.value as RailJointType })
                    }
                  >
                    <option value="meia_madeira">Meia-Madeira (Cava)</option>
                    <option value="mortise_tenon">Encaixes Mortise e Tenon</option>
                    <option value="dovetail">Encaixe de Dovetail</option>
                    <option value="espiga">Encaixes de Espiga</option>
                    <option value="macho_femea">Encaixe Macho e Fêmea</option>
                  </select>
                </div>

                <SliderField
                  label="Altura das Travessas / Prateleira (do piso)"
                  value={Math.min(cfg.stretcherHeightFromFloorMm, maxStretcherH)}
                  min={180}
                  max={maxStretcherH}
                  step={5}
                  onChange={(v) =>
                    updateConfig({ stretcherHeightFromFloorMm: v, alignShelfToTableSaw: false })
                  }
                />
                {cfg.includeLowerShelf && (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: -4 }}>
                    Topo da prateleira a{' '}
                    <strong style={{ color: 'var(--primary)' }}>{shelfTopFromFloor} mm</strong> do
                    piso • vão até o topo do tampo:{' '}
                    <strong style={{ color: 'var(--primary)' }}>{gapToTableTop} mm</strong>
                  </div>
                )}
                {cfg.includeLowerShelf && cfg.includeTableSaw && (
                  <label className="toggle-row" style={{ marginTop: 4 }}>
                    <span>Apoiar Serra Bosch GTS 254 (340 mm do tampo)</span>
                    <input
                      type="checkbox"
                      checked={Boolean(cfg.alignShelfToTableSaw)}
                      onChange={(e) => updateConfig({ alignShelfToTableSaw: e.target.checked })}
                    />
                  </label>
                )}
              </>
            );
          })()}

          {cfg.includeLowerShelf && (
            <>
              <div className="field-row">
                <label className="field-label">Espessura da Prateleira Inferior (mm)</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                  {[10, 15, 18, 25].map((th) => (
                    <button
                      key={th}
                      className={`btn ${cfg.shelfThicknessMm === th ? 'active' : ''}`}
                      onClick={() => updateConfig({ shelfThicknessMm: th })}
                    >
                      {th}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-row">
                <label className="field-label">Encaixe da Prateleira</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                  {(
                    [
                      ['transversal', 'Transversal'],
                      ['longitudinal', 'Longitudinal'],
                      ['full', 'Completa']
                    ] as const
                  ).map(([dir, label]) => (
                    <button
                      key={dir}
                      className={`btn ${(cfg.lowerShelfCleatDirection ?? 'transversal') === dir ? 'active' : ''}`}
                      onClick={() => updateConfig({ lowerShelfCleatDirection: dir })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const minLatchXMm = Math.ceil((model.dims.legW / 2 + 40) / 5) * 5;
                const hingeAbsXMm = model.dims.frameL / 2 - model.dims.apronT - model.dims.legW;
                const maxLatchXMm = Math.max(
                  minLatchXMm,
                  Math.floor((hingeAbsXMm - 60) / 5) * 5
                );
                const defaultLatchMm = Math.round((cfg.tableLengthMm * 0.28) / 5) * 5;
                const currentLatchMm = Math.max(
                  minLatchXMm,
                  Math.min(maxLatchXMm, cfg.lowerShelfLatchOffsetMm ?? defaultLatchMm)
                );
                return (
                  <SliderField
                    label="Posição das Travas Rápidas Sem Folga (Centro → Pernas)"
                    value={currentLatchMm}
                    min={minLatchXMm}
                    max={maxLatchXMm}
                    step={5}
                    onChange={(v) => updateConfig({ lowerShelfLatchOffsetMm: v })}
                  />
                );
              })()}

              <label className="toggle-row" style={{ marginTop: 6 }}>
                <span>2ª Prateleira na Base (Completa)</span>
                <input
                  type="checkbox"
                  checked={Boolean(cfg.includeBottomShelf)}
                  onChange={(e) => updateConfig({ includeBottomShelf: e.target.checked })}
                />
              </label>

              {cfg.includeBottomShelf && (
                <>
                  {(() => {
                    const bShelfT = cfg.bottomShelfThicknessMm ?? cfg.shelfThicknessMm;
                    const baseCasterOffset = cfg.flipCasters ? 0 : model.dims.casterHeightMm;
                    const minBottomH = Math.ceil((baseCasterOffset + model.dims.railH + 5) / 5) * 5;
                    const maxBottomH = Math.max(
                      minBottomH,
                      Math.floor(
                        (cfg.stretcherHeightFromFloorMm - model.dims.strH / 2 - bShelfT - 20) / 5
                      ) * 5
                    );
                    const currentBottomH = Math.min(
                      maxBottomH,
                      Math.max(minBottomH, cfg.bottomShelfHeightFromFloorMm ?? minBottomH)
                    );
                    const bottomTopFromFloor = Math.round(currentBottomH + bShelfT);
                    const gapToUpperShelf = Math.round(
                      cfg.stretcherHeightFromFloorMm - model.dims.strH / 2 - bottomTopFromFloor
                    );
                    return (
                      <>
                        <SliderField
                          label="Altura da 2ª Prateleira (do piso)"
                          value={currentBottomH}
                          min={minBottomH}
                          max={maxBottomH}
                          step={5}
                          onChange={(v) => updateConfig({ bottomShelfHeightFromFloorMm: v })}
                        />
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: -4 }}>
                          Topo da 2ª prateleira a{' '}
                          <strong style={{ color: 'var(--primary)' }}>
                            {bottomTopFromFloor} mm
                          </strong>{' '}
                          do piso • vão livre até a prateleira de cima:{' '}
                          <strong style={{ color: 'var(--primary)' }}>{gapToUpperShelf} mm</strong>
                        </div>
                      </>
                    );
                  })()}
                  <div className="field-row">
                    <label className="field-label">Espessura da 2ª Prateleira (mm)</label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                      {[10, 15, 18, 25].map((th) => (
                        <button
                          key={th}
                          className={`btn ${(cfg.bottomShelfThicknessMm ?? cfg.shelfThicknessMm) === th ? 'active' : ''}`}
                          onClick={() => updateConfig({ bottomShelfThicknessMm: th })}
                        >
                          {th}
                        </button>
                      ))}
                    </div>
                    <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                      Encaixa entre os pés • Prateleira superior ganha 2 recortes para passagem dos
                      puxadores ao fechar
                    </span>
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* Equipamentos Embutidos */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Wrench size={13} /> Equipamentos Embutidos
            </span>
          </div>

          <label className="toggle-row">
            <span>Embutir Serra Bosch GTS 254 (sem pés)</span>
            <input
              type="checkbox"
              checked={Boolean(cfg.includeTableSaw)}
              onChange={(e) => updateConfig({ includeTableSaw: e.target.checked })}
            />
          </label>

          {cfg.includeTableSaw && (
            <div className="field-row">
              {(() => {
                const hingeAbsXTopMm = model.dims.frameL / 2 - model.dims.apronT - model.dims.legW;
                const maxInnerHalfXMm = Math.max(690 / 2, hingeAbsXTopMm);
                const maxSawTravelMm = Math.max(0, Math.floor((maxInnerHalfXMm * 2 - 690) / 5) * 5);
                const currentPosMm =
                  cfg.tableSawOffsetMm !== undefined
                    ? Math.min(cfg.tableSawOffsetMm, maxSawTravelMm)
                    : maxSawTravelMm;
                return (
                  <SliderField
                    label="Posição da Serra (Esq. → Dir.)"
                    value={currentPosMm}
                    min={0}
                    max={maxSawTravelMm}
                    step={5}
                    onChange={(v) => updateConfig({ tableSawOffsetMm: v })}
                  />
                );
              })()}
              <SliderField
                label="Extensão Lateral GTS 254"
                value={cfg.tableSawExtensionMm ?? 0}
                min={0}
                max={265}
                step={5}
                onChange={(v) => updateConfig({ tableSawExtensionMm: v })}
              />
              <button
                type="button"
                className="btn btn-primary"
                style={{ marginTop: 4, width: '100%', justifyContent: 'center', fontSize: 11.5 }}
                onClick={() => {
                  const res = computeOptimalTableSawPosition(cfg, model.dims);
                  if (cfg.includeRouterTable) {
                    const nextCfg = { ...cfg, tableSawOffsetMm: res.offsetMm };
                    const routerRes = computeOptimalRouterPosition(nextCfg, model.dims);
                    updateConfig({
                      tableSawOffsetMm: res.offsetMm,
                      routerOffsetXMm: routerRes.offsetXMm,
                      routerOffsetZMm: routerRes.offsetZMm
                    });
                    setRouterOptNote(
                      `${routerRes.reason} (X=${routerRes.offsetXMm} mm, Z=${routerRes.offsetZMm} mm)`
                    );
                  } else {
                    updateConfig({ tableSawOffsetMm: res.offsetMm });
                  }
                  setSawOptNote(`${res.reason} (X=${res.offsetMm} mm)`);
                }}
              >
                <Sparkles size={13} /> Otimizar Posição (Dog Holes / T-Track)
              </button>
              {sawOptNote && (
                <span style={{ fontSize: 10.5, color: 'var(--success)' }}>{sawOptNote}</span>
              )}
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Recorte 690 × 690 mm (69 × 69 cm) rente à borda frontal da mesa (19,6 kg)
              </span>
            </div>
          )}

          <label className="toggle-row">
            <span>Embutir Tupia Makita RT0700CX3 (Rebaixo)</span>
            <input
              type="checkbox"
              checked={Boolean(cfg.includeRouterTable)}
              onChange={(e) => updateConfig({ includeRouterTable: e.target.checked })}
            />
          </label>

          {cfg.includeRouterTable && (
            <div className="field-row">
              <label className="field-label">Kit / Base da Tupia Invertida</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 4 }}>
                {(
                  [
                    ['plate_205x164', 'Placa 205×164 mm'],
                    ['fnicel_c8_240x200', 'FNICEL C8 240×200']
                  ] as const
                ).map(([kitId, label]) => (
                  <button
                    key={kitId}
                    className={`btn ${(cfg.routerKitId ?? 'plate_205x164') === kitId ? 'active' : ''}`}
                    style={{ fontSize: 11, padding: '5px 6px' }}
                    onClick={() => updateConfig({ routerKitId: kitId })}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {(() => {
                const isFnicelC8 = (cfg.routerKitId ?? 'plate_205x164') === 'fnicel_c8_240x200';
                const rRotDeg = cfg.routerRotationDeg ?? 0;
                const rIsRot90 = rRotDeg === 90 || rRotDeg === 270;
                const baseW = isFnicelC8 ? 240 : 205;
                const baseD = isFnicelC8 ? 200 : 164;
                const rPlateW = rIsRot90 ? baseD : baseW;
                const rPlateD = rIsRot90 ? baseW : baseD;
                const hingeAbsXTopMm = model.dims.frameL / 2 - model.dims.apronT - model.dims.legW;
                const maxInnerHalfXMm = Math.max(690 / 2, hingeAbsXTopMm - 55);
                const maxRouterXMm = Math.max(0, Math.floor((maxInnerHalfXMm * 2 - rPlateW) / 5) * 5);
                const defaultRouterXMm = Math.round(maxRouterXMm * 0.15 / 5) * 5;
                const currentRouterXMm =
                  cfg.routerOffsetXMm !== undefined
                    ? Math.min(cfg.routerOffsetXMm, maxRouterXMm)
                    : defaultRouterXMm;

                const maxRouterZMm = Math.max(
                  0,
                  Math.floor((model.dims.innerFrameD - rPlateD - 20) / 5) * 5
                );
                const defaultRouterZMm = Math.round((maxRouterZMm * 0.5) / 5) * 5;
                const currentRouterZMm =
                  cfg.routerOffsetZMm !== undefined
                    ? Math.min(cfg.routerOffsetZMm, maxRouterZMm)
                    : defaultRouterZMm;

                return (
                  <>
                    <SliderField
                      label="Posição X da Tupia (Esq. → Dir.)"
                      value={currentRouterXMm}
                      min={0}
                      max={maxRouterXMm}
                      step={1}
                      onChange={(v) => updateConfig({ routerOffsetXMm: v })}
                    />
                    <SliderField
                      label="Posição Z da Tupia (Trás → Frente)"
                      value={currentRouterZMm}
                      min={0}
                      max={maxRouterZMm}
                      step={1}
                      onChange={(v) => updateConfig({ routerOffsetZMm: v })}
                    />
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ marginTop: 4, width: '100%', justifyContent: 'center', fontSize: 11.5 }}
                      onClick={() => {
                        const res = computeOptimalRouterPosition(cfg, model.dims);
                        updateConfig({
                          routerOffsetXMm: res.offsetXMm,
                          routerOffsetZMm: res.offsetZMm
                        });
                        setRouterOptNote(`${res.reason} (X=${res.offsetXMm} mm, Z=${res.offsetZMm} mm)`);
                      }}
                    >
                      <Sparkles size={13} /> Otimizar Posição (T-Track / Dog Holes)
                    </button>
                    {routerOptNote && (
                      <span style={{ fontSize: 10.5, color: 'var(--success)' }}>{routerOptNote}</span>
                    )}
                    <label className="field-label" style={{ marginTop: 4 }}>
                      Orientação da Tupia na Bancada
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                      {([0, 90, 180, 270] as const).map((deg) => (
                        <button
                          key={deg}
                          className={`btn ${(cfg.routerRotationDeg ?? 0) === deg ? 'active' : ''}`}
                          onClick={() => updateConfig({ routerRotationDeg: deg })}
                        >
                          {deg}°
                        </button>
                      ))}
                    </div>
                  </>
                );
              })()}
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                {(cfg.routerKitId ?? 'plate_205x164') === 'fnicel_c8_240x200'
                  ? 'FNICEL C8 (Conjunto A): Rebaixo 240 × 200 × 5 mm • Furo 170 × 140 mm • Encosto alumínio 60 mm + goniômetro + base transparente Ø 65 mm (3,2 kg)'
                  : 'Rebaixo 205 × 164 × 5 mm • Furo 136 × 136 mm • Makita RT0700CX3 (2,8 kg)'}
              </span>
            </div>
          )}

          <label className="toggle-row" style={{ marginTop: 6 }}>
            <span>Inserir Serra de Esquadria Bosch 254 mm</span>
            <input
              type="checkbox"
              checked={Boolean(cfg.includeMiterSaw)}
              onChange={(e) => updateConfig({ includeMiterSaw: e.target.checked })}
            />
          </label>

          {cfg.includeMiterSaw && (
            <div className="field-row">
              {(() => {
                const rotDeg = cfg.miterSawRotationDeg ?? 0;
                const isRot90 = rotDeg === 90 || rotDeg === 270;
                const cutWMm = isRot90 ? 640 : 620;
                const cutDMm = isRot90 ? 620 : 640;
                const isBackOnlyOv = cfg.overhangMode === 'back_only';
                const sideOv = isBackOnlyOv ? 0 : cfg.overhangMm;
                const frontOv = isBackOnlyOv ? 0 : cfg.overhangMm;
                const frameOffsetZ = isBackOnlyOv ? cfg.overhangMm / 2 : 0;
                const apronT = model.dims.apronT;
                const frontInnerZ = cfg.tableDepthMm / 2 - frontOv - apronT;
                const backInnerZ = -cfg.tableDepthMm / 2 + cfg.overhangMm + apronT;
                const leftInnerX = -cfg.tableLengthMm / 2 + sideOv + apronT;
                const rightInnerX = cfg.tableLengthMm / 2 - sideOv - apronT;

                const maxXMm = Math.max(0, Math.round(cfg.tableLengthMm + 520 - cutWMm));
                const maxZMm = Math.max(0, Math.round(cfg.tableDepthMm + 520 - cutDMm));
                const hingeAbsXTopMm = model.dims.frameL / 2 - apronT - model.dims.legW;
                const miterInnerHalfXMm = Math.max(cutWMm / 2, hingeAbsXTopMm - 55);
                const miterInnerHalfZMm = Math.max(
                  cutDMm / 2,
                  model.dims.frameD / 2 - apronT - model.dims.legD - 15
                );
                const edgeSlideXMin = Math.max(
                  0,
                  Math.round(cfg.tableLengthMm / 2 + 260 - miterInnerHalfXMm)
                );
                const edgeSlideXMax = Math.max(
                  edgeSlideXMin,
                  Math.round(cfg.tableLengthMm / 2 + 260 + miterInnerHalfXMm - cutWMm)
                );
                const edgeSlideZMin = Math.max(
                  0,
                  Math.round(cfg.tableDepthMm / 2 + 260 + frameOffsetZ - miterInnerHalfZMm)
                );
                const edgeSlideZMax = Math.max(
                  edgeSlideZMin,
                  Math.round(cfg.tableDepthMm / 2 + 260 + frameOffsetZ + miterInnerHalfZMm - cutDMm)
                );

                // Posição na borda: recua o recorte 15 mm para dentro da face interna da longarina (sem cortar o quadro estrutural)
                const calcEdgeOffset = (side: 'front' | 'left' | 'right' | 'back') => {
                  if (side === 'front') {
                    return Math.max(
                      0,
                      Math.min(
                        maxZMm,
                        Math.round(
                          frontInnerZ - MITER_EDGE_INSET_MM - MITER_CUT_DEPTH_MM / 2 + cfg.tableDepthMm / 2 + 260
                        )
                      )
                    );
                  }
                  if (side === 'back') {
                    return Math.max(
                      0,
                      Math.min(
                        maxZMm,
                        Math.round(
                          backInnerZ + MITER_EDGE_INSET_MM - MITER_CUT_DEPTH_MM / 2 + cfg.tableDepthMm / 2 + 260
                        )
                      )
                    );
                  }
                  if (side === 'left') {
                    return Math.max(
                      0,
                      Math.min(
                        maxXMm,
                        Math.round(
                          leftInnerX + MITER_EDGE_INSET_MM - MITER_CUT_DEPTH_MM / 2 + cfg.tableLengthMm / 2 + 260
                        )
                      )
                    );
                  }
                  return Math.max(
                    0,
                    Math.min(
                      maxXMm,
                      Math.round(
                        rightInnerX - MITER_EDGE_INSET_MM - MITER_CUT_DEPTH_MM / 2 + cfg.tableLengthMm / 2 + 260
                      )
                    )
                  );
                };

                const edgeFrontZ = calcEdgeOffset('front');
                const edgeBackZ = calcEdgeOffset('back');
                const edgeLeftX = calcEdgeOffset('left');
                const edgeRightX = calcEdgeOffset('right');

                const activeSide: 'front' | 'left' | 'right' | 'back' =
                  rotDeg === 270 ? 'left' : rotDeg === 90 ? 'right' : rotDeg === 180 ? 'back' : 'front';
                const curXMm = Math.max(
                  edgeSlideXMin,
                  Math.min(
                    edgeSlideXMax,
                    cfg.miterSawOffsetXMm !== undefined
                      ? cfg.miterSawOffsetXMm
                      : Math.round(((edgeSlideXMin + edgeSlideXMax) * 0.5) / 5) * 5
                  )
                );
                const curZMm = Math.max(
                  edgeSlideZMin,
                  Math.min(
                    edgeSlideZMax,
                    cfg.miterSawOffsetZMm !== undefined
                      ? cfg.miterSawOffsetZMm
                      : Math.round(((edgeSlideZMin + edgeSlideZMax) * 0.5) / 5) * 5
                  )
                );
                const shelfTopBelowTopMm = Math.round(
                  cfg.workingHeightMm - cfg.stretcherHeightFromFloorMm - model.dims.strH / 2 - cfg.shelfThicknessMm
                );
                const standHMm = Math.max(40, shelfTopBelowTopMm - 100);

                const selectSide = (side: 'front' | 'left' | 'right' | 'back') => {
                  const nextRot = side === 'left' ? 270 : side === 'right' ? 90 : side === 'back' ? 180 : 0;
                  const nextIsRot90 = nextRot === 90 || nextRot === 270;
                  const nextCutW = nextIsRot90 ? 640 : 620;
                  const nextCutD = nextIsRot90 ? 620 : 640;
                  const nextInnerHalfX = Math.max(nextCutW / 2, hingeAbsXTopMm - 55);
                  const nextInnerHalfZ = Math.max(
                    nextCutD / 2,
                    model.dims.frameD / 2 - apronT - model.dims.legD - 15
                  );
                  const nextSlideXMin = Math.max(0, Math.round(cfg.tableLengthMm / 2 + 260 - nextInnerHalfX));
                  const nextSlideXMax = Math.max(
                    nextSlideXMin,
                    Math.round(cfg.tableLengthMm / 2 + 260 + nextInnerHalfX - nextCutW)
                  );
                  const nextSlideZMin = Math.max(
                    0,
                    Math.round(cfg.tableDepthMm / 2 + 260 + frameOffsetZ - nextInnerHalfZ)
                  );
                  const nextSlideZMax = Math.max(
                    nextSlideZMin,
                    Math.round(cfg.tableDepthMm / 2 + 260 + frameOffsetZ + nextInnerHalfZ - nextCutD)
                  );
                  if (side === 'front') {
                    updateConfig({
                      miterSawRotationDeg: nextRot,
                      miterSawOffsetZMm: edgeFrontZ,
                      miterSawOffsetXMm: Math.max(nextSlideXMin, Math.min(nextSlideXMax, curXMm))
                    });
                  } else if (side === 'back') {
                    updateConfig({
                      miterSawRotationDeg: nextRot,
                      miterSawOffsetZMm: edgeBackZ,
                      miterSawOffsetXMm: Math.max(nextSlideXMin, Math.min(nextSlideXMax, curXMm))
                    });
                  } else if (side === 'left') {
                    updateConfig({
                      miterSawRotationDeg: nextRot,
                      miterSawOffsetXMm: edgeLeftX,
                      miterSawOffsetZMm: Math.max(nextSlideZMin, Math.min(nextSlideZMax, curZMm))
                    });
                  } else {
                    updateConfig({
                      miterSawRotationDeg: nextRot,
                      miterSawOffsetXMm: edgeRightX,
                      miterSawOffsetZMm: Math.max(nextSlideZMin, Math.min(nextSlideZMax, curZMm))
                    });
                  }
                };

                return (
                  <>
                    <label className="field-label">Lado / Borda da Bancada</label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                      {(
                        [
                          ['front', 'Frente'],
                          ['left', 'Esquerda'],
                          ['right', 'Direita'],
                          ['back', 'Trás']
                        ] as const
                      ).map(([side, label]) => (
                        <button
                          key={side}
                          type="button"
                          className={`btn ${activeSide === side ? 'active' : ''}`}
                          style={{ fontSize: 11, padding: '5px 4px' }}
                          onClick={() => selectSide(side)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    {activeSide === 'front' || activeSide === 'back' ? (
                      <SliderField
                        label="Deslizar na Borda (Esq. → Dir.)"
                        value={curXMm}
                        min={edgeSlideXMin}
                        max={edgeSlideXMax}
                        step={5}
                        onChange={(v) =>
                          updateConfig({
                            miterSawOffsetXMm: v,
                            miterSawOffsetZMm: activeSide === 'front' ? edgeFrontZ : edgeBackZ
                          })
                        }
                      />
                    ) : (
                      <SliderField
                        label="Deslizar na Borda (Trás → Frente)"
                        value={curZMm}
                        min={edgeSlideZMin}
                        max={edgeSlideZMax}
                        step={5}
                        onChange={(v) =>
                          updateConfig({
                            miterSawOffsetZMm: v,
                            miterSawOffsetXMm: activeSide === 'right' ? edgeRightX : edgeLeftX
                          })
                        }
                      />
                    )}
                    <SliderField
                      label="Ângulo Meia-Esquadria (-47° / +52°)"
                      value={cfg.miterSawAngleDeg ?? 0}
                      min={-47}
                      max={52}
                      step={1}
                      unit="°"
                      onChange={(v) => updateConfig({ miterSawAngleDeg: v })}
                    />
                    <SliderField
                      label="Inclinação Bisel (-45° / +45°)"
                      value={cfg.miterSawBevelDeg ?? 0}
                      min={-45}
                      max={45}
                      step={1}
                      unit="°"
                      onChange={(v) => updateConfig({ miterSawBevelDeg: v })}
                    />
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ marginTop: 4, width: '100%', justifyContent: 'center', fontSize: 11.5 }}
                      onClick={() => {
                        const res = computeOptimalMiterSawPosition(cfg, model.dims);
                        updateConfig({
                          miterSawOffsetXMm: res.offsetXMm,
                          miterSawOffsetZMm: res.offsetZMm
                        });
                        setMiterOptNote(`${res.reason} (X=${res.offsetXMm} mm, Z=${res.offsetZMm} mm)`);
                      }}
                    >
                      <Sparkles size={13} /> Otimizar Posição (Batente / Dog Holes)
                    </button>
                    {miterOptNote && (
                      <span style={{ fontSize: 10.5, color: 'var(--success)' }}>{miterOptNote}</span>
                    )}
                    <span style={{ fontSize: 10.5, color: 'var(--accent)' }}>
                      Recorte no tampo: {cutWMm} × {cutDMm} mm •{' '}
                      {cfg.includeLowerShelf
                        ? `Apoio de ${standHMm} mm sobre a prateleira inferior (mesa rente ao tampo)`
                        : 'Ative a prateleira inferior para apoiar a caixa elevatória'}
                    </span>
                  </>
                );
              })()}
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                1.800 W • Disco 254 mm • Corte 0°: 90 × 310 mm • 574 × 779 × 645 mm (17,9 kg)
              </span>
            </div>
          )}

          <label className="toggle-row" style={{ marginTop: 6 }}>
            <span>Morsa de Bancada Removível (Engate Rápido)</span>
            <input
              type="checkbox"
              checked={Boolean(cfg.includeVise)}
              onChange={(e) => updateConfig({ includeVise: e.target.checked })}
            />
          </label>

          {cfg.includeVise && (
            <div className="field-row">
              <label className="field-label">Posição Sugerida da Morsa</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                {(
                  [
                    ['front_left', 'Frontal Esq.'],
                    ['front_right', 'Frontal Dir.'],
                    ['side_right', 'Lateral Dir.']
                  ] as const
                ).map(([pos, label]) => (
                  <button
                    key={pos}
                    className={`btn ${(cfg.visePosition ?? 'front_left') === pos ? 'active' : ''}`}
                    onClick={() => updateConfig({ visePosition: pos })}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Fixada em placa de engate rápido sob o tampo (removida ao dobrar na parede)
              </span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
