import React from 'react';
import { Anchor, Hammer, Package } from 'lucide-react';
import {
  CASTER_CATALOG,
  LEG_SECTIONS,
  STRETCHER_SECTIONS,
  WOOD_SPECIES_CATALOG
} from '../../../data/catalogs';
import {
  BenchGeometryModel,
  CasterSizeId,
  RailJointType,
  WorkbenchConfig,
  WoodSpecies
} from '../../../types/workbench';
import { SliderField } from './SliderField';

interface StructureWallShelfSectionProps {
  cfg: WorkbenchConfig;
  model: BenchGeometryModel;
  updateConfig: (patch: Partial<WorkbenchConfig>) => void;
}

export const StructureWallShelfSection: React.FC<StructureWallShelfSectionProps> = ({
  cfg,
  model,
  updateConfig
}) => (
  <>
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
  </>
);
