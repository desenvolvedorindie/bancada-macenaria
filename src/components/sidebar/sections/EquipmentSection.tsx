import React, { useState } from 'react';
import { Sparkles, Wrench } from 'lucide-react';
import { BenchGeometryModel, WorkbenchConfig } from '../../../types/workbench';
import {
  computeOptimalRouterPosition,
  computeOptimalTableSawPosition
} from '../../../utils/routerOptimizer';
import { computeDogHoleGridMm } from '../../../utils/engine/dimensions';
import { computeTopLayoutData } from '../../../three/builders/topLayoutComputed';
import { MiterSawSectionBlock } from './MiterSawSectionBlock';
import { SliderField } from './SliderField';

interface EquipmentSectionProps {
  cfg: WorkbenchConfig;
  model: BenchGeometryModel;
  updateConfig: (patch: Partial<WorkbenchConfig>) => void;
}

export const EquipmentSection: React.FC<EquipmentSectionProps> = ({
  cfg,
  model,
  updateConfig
}) => {
  const [routerOptNote, setRouterOptNote] = useState<string | null>(null);
  const [sawOptNote, setSawOptNote] = useState<string | null>(null);

  return (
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
          <label className="toggle-row" style={{ marginTop: 4 }}>
            <span>Fechar Nicho c/ Tampa (Cortar Madeira)</span>
            <input
              type="checkbox"
              checked={Boolean(cfg.closeTableSawCutout)}
              onChange={(e) => updateConfig({ closeTableSawCutout: e.target.checked })}
            />
          </label>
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
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5, marginBottom: 4 }}>
            {(
              [
                ['plate_205x164', '205×164 mm'],
                ['fnicel_c8_240x200', 'FNICEL C8 240×200'],
                ['lift_240x200_60', '240×200 + Guia 60']
              ] as const
            ).map(([kitId, label]) => (
              <button
                key={kitId}
                className={`btn ${(cfg.routerKitId ?? 'plate_205x164') === kitId ? 'active' : ''}`}
                style={{ fontSize: 10.5, padding: '5px 4px' }}
                onClick={() => updateConfig({ routerKitId: kitId })}
              >
                {label}
              </button>
            ))}
          </div>
          {(() => {
            const isFnicelC8 = (cfg.routerKitId ?? 'plate_205x164') !== 'plate_205x164';
            const rRotDeg = cfg.routerRotationDeg ?? 0;
            const rIsRot90 = rRotDeg === 90 || rRotDeg === 270;
            const baseW = isFnicelC8 ? 240 : 205;
            const baseD = isFnicelC8 ? 200 : 164;
            const rPlateW = rIsRot90 ? baseD : baseW;
            const rPlateD = rIsRot90 ? baseW : baseD;
            const hingeAbsXTopMm = model.dims.frameL / 2 - model.dims.apronT - model.dims.legW;
            const maxInnerHalfXMm = Math.max(690 / 2, hingeAbsXTopMm - 55);
            const maxRouterXMm = Math.max(0, Math.floor((maxInnerHalfXMm * 2 - rPlateW) / 5) * 5);
            const defaultRouterXMm = Math.round((maxRouterXMm * 0.15) / 5) * 5;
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
                  className="btn"
                  style={{ marginTop: 4, width: '100%', justifyContent: 'center', fontSize: 11.5 }}
                  onClick={() => {
                    const frameOffsetZ = cfg.overhangMode === 'back_only' ? cfg.overhangMm / 2 : 0;
                    const dogGrid = computeDogHoleGridMm(cfg, model.dims, frameOffsetZ);
                    const spacing = dogGrid.spacing;
                    const countX = dogGrid.countX;
                    const countZ = dogGrid.countZ;
                    const startX = dogGrid.startXMm;
                    const startZ = -((countZ - 1) * spacing) / 2 + frameOffsetZ;

                    const curCX = -maxInnerHalfXMm + rPlateW / 2 + currentRouterXMm;
                    const curCZ = frameOffsetZ - model.dims.innerFrameD / 2 + rPlateD / 2 + 10 + currentRouterZMm;
                    const kx = Math.max(0, Math.min(countX - 2, Math.round((curCX - startX) / spacing - 0.5)));
                    const snapCX = startX + (kx + 0.5) * spacing;
                    let snapCZ =
                      countZ >= 2
                        ? startZ +
                          (Math.max(0, Math.min(countZ - 2, Math.round((curCZ - startZ) / spacing - 0.5))) + 0.5) *
                            spacing
                        : startZ;
                    if (!rIsRot90 && cfg.includeTTrack) {
                      const lastZ = startZ + (countZ - 1) * spacing;
                      const tBackZ = countZ >= 2 ? startZ + spacing * 0.5 : -cfg.tableDepthMm / 2 + cfg.overhangMm + model.dims.apronT + 65;
                      const tFrontZ = countZ >= 2 ? lastZ - spacing * 0.5 : cfg.tableDepthMm / 2 - (cfg.overhangMode === 'back_only' ? 0 : cfg.overhangMm) - model.dims.apronT - 65;
                      const slotOffsetMm = (rRotDeg === 0 ? 1 : -1) * (isFnicelC8 ? 62 : 56);
                      const curSlotZ = curCZ + slotOffsetMm;
                      const targetTrackZ = Math.abs(curSlotZ - tFrontZ) <= Math.abs(curSlotZ - tBackZ) ? tFrontZ : tBackZ;
                      snapCZ = targetTrackZ - slotOffsetMm;
                    }
                    const nextX = Math.max(
                      0,
                      Math.min(maxRouterXMm, Math.round(snapCX + maxInnerHalfXMm - rPlateW / 2))
                    );
                    const nextZ = Math.max(
                      0,
                      Math.min(
                        maxRouterZMm,
                        Math.round(snapCZ - (frameOffsetZ - model.dims.innerFrameD / 2 + rPlateD / 2 + 10))
                      )
                    );
                    updateConfig({ routerOffsetXMm: nextX, routerOffsetZMm: nextZ });
                    setRouterOptNote(`Centralizada entre os furos (X=${nextX} mm, Z=${nextZ} mm)`);
                  }}
                >
                  Centralizar entre Furos (Local Atual)
                </button>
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
            {(cfg.routerKitId ?? 'plate_205x164') === 'lift_240x200_60'
              ? 'Placa Vermelha 240 × 200 × 5 mm • Furo 170 × 140 mm • Guia 60 mm + goniômetro + elevador 101 mm Ø 65 mm (3,4 kg)'
              : (cfg.routerKitId ?? 'plate_205x164') === 'fnicel_c8_240x200'
                ? 'FNICEL C8 (Conjunto A): Rebaixo 240 × 200 × 5 mm • Furo 170 × 140 mm • Encosto alumínio 60 mm + goniômetro + base transparente Ø 65 mm (3,2 kg)'
                : 'Rebaixo 205 × 164 × 5 mm • Furo 136 × 136 mm • Makita RT0700CX3 (2,8 kg)'}
          </span>
          {cfg.includeTTrack && (cfg.tTrackLayout ?? 'double_long') === 'zoned' && (() => {
            const topLayout = computeTopLayoutData(model);
            const leftT = topLayout.zonedTransTracks.find((t) => t.label.includes('Esq. Tupia'));
            const rightT = topLayout.zonedTransTracks.find((t) => t.label.includes('Dir. Tupia'));
            if (!leftT || !rightT) return null;
            return (
              <span style={{ fontSize: 10.5, color: '#fb7185', display: 'block', marginTop: 2 }}>
                Distância entre os 2 T-Tracks da tupia: <strong>{Math.round((rightT.x - leftT.x) * 1000)} mm</strong> (centro a centro)
              </span>
            );
          })()}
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
        <MiterSawSectionBlock cfg={cfg} model={model} updateConfig={updateConfig} />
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
  );
};
