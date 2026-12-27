import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { BenchGeometryModel, WorkbenchConfig } from '../../../types/workbench';
import {
  MITER_CUT_DEPTH_MM,
  MITER_EDGE_INSET_MM,
  computeMiterCutoutBoundsMm,
  computeOptimalMiterSawPosition
} from '../../../utils/routerOptimizer';
import { computeDogHoleGridMm } from '../../../utils/engine/dimensions';
import { SliderField } from './SliderField';

interface MiterSawSectionBlockProps {
  cfg: WorkbenchConfig;
  model: BenchGeometryModel;
  updateConfig: (patch: Partial<WorkbenchConfig>) => void;
}

export const MiterSawSectionBlock: React.FC<MiterSawSectionBlockProps> = ({
  cfg,
  model,
  updateConfig
}) => {
  const [miterOptNote, setMiterOptNote] = useState<string | null>(null);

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
  const edgeSlideXMin = Math.max(0, Math.round(cfg.tableLengthMm / 2 + 260 - miterInnerHalfXMm));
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

  const calcEdgeOffset = (side: 'front' | 'left' | 'right' | 'back') => {
    if (side === 'front') {
      return Math.max(
        0,
        Math.min(
          maxZMm,
          Math.round(frontInnerZ - MITER_EDGE_INSET_MM - MITER_CUT_DEPTH_MM / 2 + cfg.tableDepthMm / 2 + 260)
        )
      );
    }
    if (side === 'back') {
      return Math.max(
        0,
        Math.min(
          maxZMm,
          Math.round(backInnerZ + MITER_EDGE_INSET_MM - MITER_CUT_DEPTH_MM / 2 + cfg.tableDepthMm / 2 + 260)
        )
      );
    }
    if (side === 'left') {
      return Math.max(
        0,
        Math.min(
          maxXMm,
          Math.round(leftInnerX + MITER_EDGE_INSET_MM - MITER_CUT_DEPTH_MM / 2 + cfg.tableLengthMm / 2 + 260)
        )
      );
    }
    return Math.max(
      0,
      Math.min(
        maxXMm,
        Math.round(rightInnerX - MITER_EDGE_INSET_MM - MITER_CUT_DEPTH_MM / 2 + cfg.tableLengthMm / 2 + 260)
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
    <div className="field-row">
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
        className="btn"
        style={{ marginTop: 4, width: '100%', justifyContent: 'center', fontSize: 11.5 }}
        onClick={() => {
          const dogGrid = computeDogHoleGridMm(cfg, model.dims, frameOffsetZ);
          const spacing = dogGrid.spacing;
          const mb = computeMiterCutoutBoundsMm(cfg, model.dims);
          if (activeSide === 'front' || activeSide === 'back') {
            const curCX = (mb.mCutMinX + mb.mCutMaxX) / 2;
            const kx = Math.max(0, Math.min(dogGrid.countX - 2, Math.round((curCX - dogGrid.startXMm) / spacing - 0.5)));
            const snapCX = dogGrid.startXMm + (kx + 0.5) * spacing;
            const nextX = Math.max(edgeSlideXMin, Math.min(edgeSlideXMax, Math.round(curXMm + (snapCX - curCX))));
            updateConfig({ miterSawOffsetXMm: nextX, miterSawOffsetZMm: activeSide === 'front' ? edgeFrontZ : edgeBackZ });
            setMiterOptNote(`Centralizada entre os furos (X=${nextX} mm)`);
          } else {
            const curCZ = (mb.mCutMinZ + mb.mCutMaxZ) / 2;
            const startZ = -((dogGrid.countZ - 1) * spacing) / 2 + frameOffsetZ;
            const kz = Math.max(0, Math.min(dogGrid.countZ - 2, Math.round((curCZ - startZ) / spacing - 0.5)));
            const snapCZ = startZ + (kz + 0.5) * spacing;
            const nextZ = Math.max(edgeSlideZMin, Math.min(edgeSlideZMax, Math.round(curZMm + (snapCZ - curCZ))));
            updateConfig({ miterSawOffsetZMm: nextZ, miterSawOffsetXMm: activeSide === 'right' ? edgeRightX : edgeLeftX });
            setMiterOptNote(`Centralizada entre os furos (Z=${nextZ} mm)`);
          }
        }}
      >
        Centralizar entre Furos (Local Atual)
      </button>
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
      <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
        1.800 W • Disco 254 mm • Corte 0°: 90 × 310 mm • 574 × 779 × 645 mm (17,9 kg)
      </span>
      <label className="toggle-row" style={{ marginTop: 4 }}>
        <span>Fechar Nicho c/ Tampa (Cortar Madeira)</span>
        <input
          type="checkbox"
          checked={Boolean(cfg.closeMiterCutout)}
          onChange={(e) => updateConfig({ closeMiterCutout: e.target.checked })}
        />
      </label>
    </div>
  );
};
