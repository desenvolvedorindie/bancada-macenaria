import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { HoveredPartInfo, WorkbenchSceneManager } from '../../three/WorkbenchSceneManager';
import { RulerAxisLock, RulerLiveState } from '../../types/ruler';
import { CameraPreset } from '../../types/workbench';
import { WorkbenchRulerHUD } from './WorkbenchRulerHUD';

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'perspective', label: 'Perspectiva' },
  { id: 'front', label: 'Frontal' },
  { id: 'side', label: 'Lateral' },
  { id: 'top', label: 'Superior' },
  { id: 'bottom', label: 'Por Baixo' },
  { id: 'wall', label: 'Parede' }
];

function buildAnimStages(cfg: {
  includeLowerShelf: boolean;
  includeBottomShelf?: boolean;
  includeTableSaw?: boolean;
  includeRouterTable?: boolean;
  includeMiterSaw?: boolean;
  flipCasters?: boolean;
}): Array<{ label: string; value: number }> {
  const hasShelf = cfg.includeLowerShelf;
  const hasBottom = hasShelf && Boolean(cfg.includeBottomShelf);
  const hasEquip = Boolean(cfg.includeTableSaw || cfg.includeRouterTable || cfg.includeMiterSaw);
  const hasFlip = Boolean(cfg.flipCasters);
  const scaleEnd = hasFlip ? 0.95 : 1.0;

  const raw: Array<{ name: string; value: number }> = [{ name: 'Guardada', value: 0 }];

  if (hasShelf) {
    raw.push({ name: 'Tirar Prateleira 1', value: hasBottom ? 0.105 : 0.14 });
    if (hasBottom) {
      raw.push({ name: 'Tirar Prateleira 2', value: 0.21 });
    }
  }

  raw.push({ name: 'Pernas 90°', value: hasShelf ? 0.36 : 0.3 });
  raw.push({ name: 'Travessas', value: 0.55 });
  raw.push({ name: 'Descida', value: 0.78 });
  raw.push({ name: 'Parafusar', value: 0.84 });

  if (hasShelf || hasEquip || hasFlip) {
    raw.push({ name: 'No Lugar', value: 0.845 });
  }

  if (hasShelf) {
    if (hasBottom) {
      raw.push({ name: 'Pôr Prateleira 2', value: hasFlip ? 0.88 : 0.9 });
    }
    if (hasEquip || hasFlip) {
      raw.push({
        name: 'Pôr Prateleira 1',
        value: hasFlip ? (hasBottom ? 0.915 : 0.9) : hasBottom ? 0.95 : 0.92
      });
    }
  }

  if (hasEquip && hasFlip) {
    raw.push({ name: 'Equip.', value: scaleEnd });
  }

  raw.push({ name: hasFlip ? 'Pés no Chão' : 'Em Uso', value: 1.0 });

  return raw.map((st, idx) => ({
    label: `${idx + 1}. ${st.name}`,
    value: st.value
  }));
}

export const CanvasViewport: React.FC = () => {
  const {
    model,
    cutting,
    viewMode,
    parts3dFilter,
    parts3dGroupMode,
    theme,
    selectedPartKey,
    setSelectedPartKey,
    animationProgress,
    setAnimationProgress,
    isPlaying,
    setIsPlaying,
    explodedView,
    xrayTop,
    showWallAndFloor,
    showHuman,
    showDimensions,
    stressMap,
    groupVisibility,
    cameraRequest,
    requestCamera
  } = useWorkbench();

  const hostRef = useRef<HTMLDivElement>(null);
  const managerRef = useRef<WorkbenchSceneManager | null>(null);
  const [hovered, setHovered] = useState<HoveredPartInfo | null>(null);
  const [rulerState, setRulerState] = useState<RulerLiveState>({
    isActive: false,
    lockedAxis: null,
    inferredAxis: null,
    hasStartPoint: false,
    startSnap: null,
    currentSnap: null,
    previewDistanceMm: null,
    previewDeltaXMm: null,
    previewDeltaYMm: null,
    previewDeltaZMm: null,
    measurements: []
  });

  useEffect(() => {
    if (!hostRef.current) return;
    const mgr = new WorkbenchSceneManager(hostRef.current, {
      onHoverPart: (info) => setHovered(info),
      onSelectPart: (key) => setSelectedPartKey(key),
      onRulerStateChange: (state) => setRulerState(state)
    });
    managerRef.current = mgr;
    return () => {
      mgr.dispose();
      managerRef.current = null;
    };
  }, [setSelectedPartKey]);

  // Atalhos de teclado da Régua 3D (T, X/Y/Z, Setas, ESC)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (viewMode !== '3d') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const mgr = managerRef.current;
      if (!mgr) return;

      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        mgr.ruler.setActive(!mgr.ruler.isActive);
        return;
      }

      if (!mgr.ruler.isActive) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (mgr.ruler.hasPendingStartPoint()) {
          mgr.ruler.cancelPendingPoint();
        } else {
          mgr.ruler.setActive(false);
        }
        return;
      }

      const toggleAxis = (axis: RulerAxisLock) => {
        mgr.ruler.setAxisLock(mgr.ruler.lockedAxis === axis ? null : axis);
      };

      if (e.key === 'x' || e.key === 'X' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        toggleAxis('x');
      } else if (e.key === 'y' || e.key === 'Y' || e.key === 'ArrowUp') {
        e.preventDefault();
        toggleAxis('y');
      } else if (e.key === 'z' || e.key === 'Z' || e.key === 'ArrowDown') {
        e.preventDefault();
        toggleAxis('z');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode]);

  useEffect(() => {
    managerRef.current?.updateModel(model);
  }, [model]);

  useEffect(() => {
    managerRef.current?.setAnimationProgress(animationProgress);
  }, [animationProgress]);

  useEffect(() => {
    managerRef.current?.setExploded(explodedView);
  }, [explodedView]);

  useEffect(() => {
    managerRef.current?.setXrayTop(xrayTop);
  }, [xrayTop]);

  useEffect(() => {
    managerRef.current?.setShowWallAndFloor(showWallAndFloor);
  }, [showWallAndFloor]);

  useEffect(() => {
    managerRef.current?.setShowHuman(showHuman);
  }, [showHuman]);

  useEffect(() => {
    managerRef.current?.setShowDimensions(showDimensions);
  }, [showDimensions]);

  useEffect(() => {
    managerRef.current?.setStressMap(stressMap);
  }, [stressMap]);

  useEffect(() => {
    managerRef.current?.setGroupVisibility(groupVisibility);
  }, [groupVisibility]);

  useEffect(() => {
    managerRef.current?.setTheme(theme === 'light');
  }, [theme]);

  useEffect(() => {
    managerRef.current?.setSelectedPart(selectedPartKey);
  }, [selectedPartKey]);

  useEffect(() => {
    if (cameraRequest) {
      managerRef.current?.setCameraPreset(cameraRequest.preset);
    }
  }, [cameraRequest]);

  // Recalcula tamanho ao retornar para a aba 3D ou Peças 3D
  useEffect(() => {
    if (viewMode === '3d' || viewMode === 'parts3d') {
      const id = requestAnimationFrame(() => managerRef.current?.resize());
      return () => cancelAnimationFrame(id);
    }
  }, [viewMode]);

  useEffect(() => {
    managerRef.current?.setParts3DState(
      viewMode === 'parts3d',
      parts3dFilter,
      parts3dGroupMode,
      cutting
    );
  }, [viewMode, parts3dFilter, parts3dGroupMode, cutting, model]);

  const handlePlayToggle = () => {
    if (!isPlaying && animationProgress >= 0.99) {
      setAnimationProgress(0);
    }
    setIsPlaying((p) => !p);
  };

  return (
    <div className="viewport-wrap">
      <div ref={hostRef} className="viewport-canvas-host" />

      {/* Barra superior de presets de câmera */}
      <div className="viewport-cam-bar">
        {CAMERA_PRESETS.map((c) => (
          <button
            key={c.id}
            className="btn"
            style={{ padding: '4px 9px', fontSize: 11.5 }}
            onClick={() => requestCamera(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {stressMap && (
        <div
          style={{
            position: 'absolute',
            top: 52,
            left: 14,
            zIndex: 12,
            background: 'rgba(15, 23, 42, 0.88)',
            border: '1px solid rgba(148, 163, 184, 0.28)',
            borderRadius: 8,
            padding: '7px 10px',
            color: '#e2e8f0',
            fontSize: 11,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            backdropFilter: 'blur(6px)',
            pointerEvents: 'none'
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 11 }}>
            Mapa de Deformidade / Esforço (FEA)
          </div>
          <div
            style={{
              width: 190,
              height: 8,
              borderRadius: 999,
              background:
                'linear-gradient(90deg, #2563eb 0%, #06b6d4 25%, #22c55e 50%, #f59e0b 75%, #ef4444 100%)'
            }}
          />
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 10,
              color: '#94a3b8'
            }}
          >
            <span>Baixo (Apoio)</span>
            <span>Médio</span>
            <span style={{ color: '#fca5a5', fontWeight: 600 }}>Máx. Esforço</span>
          </div>
        </div>
      )}

      {/* Régua 3D Interativa */}
      <WorkbenchRulerHUD
        rulerState={rulerState}
        onToggleRuler={() => {
          const mgr = managerRef.current;
          if (mgr) mgr.ruler.setActive(!mgr.ruler.isActive);
        }}
        onSetAxisLock={(axis) => managerRef.current?.ruler.setAxisLock(axis)}
        onClearMeasurements={() => managerRef.current?.ruler.clearMeasurements()}
        onRemoveMeasurement={(id) => managerRef.current?.ruler.removeMeasurement(id)}
      />

      {/* Barra inferior de sequência de dobra/desdobra */}
      <div className="viewport-anim-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="btn btn-primary" onClick={handlePlayToggle} style={{ minWidth: 92 }}>
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            {isPlaying ? 'Pausar' : 'Animar'}
          </button>

          <button
            className="btn btn-icon"
            onClick={() => {
              setIsPlaying(false);
              setAnimationProgress(0);
            }}
            title="Voltar para Guardada na Parede (0%)"
          >
            <RotateCcw size={14} />
          </button>

          <input
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={animationProgress}
            onChange={(e) => {
              setIsPlaying(false);
              setAnimationProgress(Number(e.target.value));
            }}
          />

          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontWeight: 700,
              fontSize: 12,
              minWidth: 42,
              textAlign: 'right',
              color: 'var(--primary)'
            }}
          >
            {Math.round(animationProgress * 100)}%
          </span>
        </div>

        {(() => {
          const stages = buildAnimStages(model.config);
          return (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))`,
                gap: 5
              }}
            >
              {stages.map((st) => {
                const isNear = Math.abs(animationProgress - st.value) < 0.025;
                return (
                  <button
                    key={st.label}
                    className={`btn ${isNear ? 'active' : ''}`}
                    style={{
                      fontSize: 10.5,
                      padding: '4px 4px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                    title={`${st.label} (${Math.round(st.value * 100)}%)`}
                    onClick={() => {
                      setIsPlaying(false);
                      setAnimationProgress(st.value);
                    }}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          );
        })()}
      </div>

      {/* Tooltip de peça no hover */}
      {hovered && (
        <div
          className="part-tooltip"
          style={{
            left: Math.min(window.innerWidth - 280, hovered.screenX + 16),
            top: Math.max(12, hovered.screenY - 12)
          }}
        >
          <div style={{ fontSize: 10.5, color: '#38bdf8', fontWeight: 700, textTransform: 'uppercase' }}>
            {hovered.module}
          </div>
          <div style={{ fontWeight: 700, marginTop: 2 }}>{hovered.label}</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: '#fbbf24', marginTop: 4 }}>
            {hovered.dimensions}
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{hovered.material}</div>
          {hovered.weightLabel && (
            <div style={{ fontSize: 11, color: '#34d399', fontWeight: 700, marginTop: 2 }}>
              Peso: {hovered.weightLabel}
            </div>
          )}
          {hovered.machiningNote && (
            <div style={{ fontSize: 10.5, color: '#fb923c', marginTop: 3, maxWidth: 260, lineHeight: 1.3 }}>
              {hovered.machiningNote}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
