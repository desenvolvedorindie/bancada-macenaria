import React from 'react';
import { AbsoluteFill, Audio, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import manifest from './audioManifest.json';
import { Etapa0ThreeScene } from './Etapa0ThreeScene';

export const Etapa0Video: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const segments = manifest.segments;
  const activeSeg =
    segments.find((s) => frame >= s.startFrame && frame < s.startFrame + s.durationFrames) ??
    segments[segments.length - 1];
  const localFrame = Math.max(0, frame - activeSeg.startFrame);

  const cardEnter = spring({ frame: localFrame, fps, config: { damping: 18, stiffness: 130 } });
  const totalProgress = Math.min(1, frame / Math.max(1, manifest.totalFrames));

  return (
    <AbsoluteFill style={{ backgroundColor: '#0b111a', fontFamily: 'Inter, system-ui, sans-serif' }}>
      {/* Fundo 3D Three.js */}
      <ThreeCanvas width={width} height={height} camera={{ position: [0, 0.55, 3.6], fov: 40 }}>
        <Etapa0ThreeScene activeSegmentId={activeSeg.id} segmentLocalFrame={localFrame} />
      </ThreeCanvas>

      {/* Trilhas de Áudio TTS por segmento */}
      {segments.map((seg) => (
        <Sequence key={seg.id} from={seg.startFrame} durationInFrames={seg.durationFrames}>
          <Audio src={staticFile(seg.audioFile)} />
        </Sequence>
      ))}

      {/* Cabeçalho fixo do App */}
      <div
        style={{
          position: 'absolute',
          top: 36,
          left: 48,
          right: 48,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            background: 'rgba(15, 23, 42, 0.84)',
            border: '1px solid rgba(56, 189, 248, 0.35)',
            borderRadius: 12,
            padding: '10px 18px',
            backdropFilter: 'blur(10px)'
          }}
        >
          <span style={{ fontSize: 22 }}>📦</span>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: '#38bdf8' }}>
              BANCADA STUDIO 3D • PLANO DE EXECUÇÃO
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#f8fafc' }}>
              Etapa 0: Conferência &amp; Compras
            </div>
          </div>
        </div>

        <div
          style={{
            background: 'rgba(15, 23, 42, 0.84)',
            border: '1px solid rgba(148, 163, 184, 0.25)',
            borderRadius: 10,
            padding: '8px 14px',
            color: '#cbd5e1',
            fontSize: 14,
            fontWeight: 600
          }}
        >
          {Math.round(totalProgress * 100)}% concluído
        </div>
      </div>

      {/* Card principal animado da etapa/passo atual (lado esquerdo) */}
      <div
        style={{
          position: 'absolute',
          left: 48,
          bottom: 72,
          width: 560,
          background: 'rgba(15, 23, 42, 0.90)',
          border: '1px solid rgba(56, 189, 248, 0.45)',
          borderRadius: 16,
          padding: '24px 28px',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.55)',
          transform: `translateY(${interpolate(cardEnter, [0, 1], [28, 0])}px)`,
          opacity: interpolate(cardEnter, [0, 1], [0, 1])
        }}
      >
        <div
          style={{
            display: 'inline-block',
            fontSize: 12,
            fontWeight: 800,
            letterSpacing: '0.08em',
            color: '#0f172a',
            background: '#38bdf8',
            borderRadius: 6,
            padding: '4px 10px',
            marginBottom: 12
          }}
        >
          {activeSeg.phaseLabel}
        </div>

        <div style={{ fontSize: 28, fontWeight: 800, color: '#f8fafc', lineHeight: 1.2, marginBottom: 10 }}>
          {activeSeg.title}
        </div>

        <div style={{ fontSize: 17, color: '#cbd5e1', lineHeight: 1.45, marginBottom: 16 }}>
          {activeSeg.detail}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {activeSeg.tools.map((tool) => (
            <span
              key={tool}
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: '#7dd3fc',
                background: 'rgba(56, 189, 248, 0.14)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                borderRadius: 999,
                padding: '5px 12px'
              }}
            >
              🔧 {tool}
            </span>
          ))}
        </div>
      </div>

      {/* Barra de progresso inferior */}
      <div
        style={{
          position: 'absolute',
          left: 48,
          right: 48,
          bottom: 32,
          height: 6,
          background: 'rgba(148, 163, 184, 0.2)',
          borderRadius: 999,
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            width: `${totalProgress * 100}%`,
            height: '100%',
            background: 'linear-gradient(90deg, #0284c7, #38bdf8)'
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
