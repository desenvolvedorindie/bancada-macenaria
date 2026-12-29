import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { getUrlParam, setUrlParams } from '../../utils/urlState';
import { ExecutionGuideTreeNav } from './ExecutionGuideTreeNav';
import { ExecutionLiveThreeStage } from './ExecutionLiveThreeStage';
import { buildLiveSlides, fetchNeuralTtsBlobUrl, pickPtBrVoice } from './executionGuideTts';
import { buildExecutionPhases } from './executionPhasesBuilder';

export const ExecutionGuideWorkspace: React.FC = () => {
  const { model, cutting } = useWorkbench();
  const { config: cfg, dims } = model;

  const phases = useMemo(() => buildExecutionPhases(cfg, dims, [], cutting, model.hardware), [cfg, dims, cutting, model.hardware]);
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>(() => {
    const p = getUrlParam('gPhase');
    return p && phases.some((ph) => ph.id === p) ? p : (phases[0]?.id ?? 'fase-0');
  });
  const activePhase = useMemo(
    () => phases.find((p) => p.id === selectedPhaseId) ?? phases[0],
    [phases, selectedPhaseId]
  );

  const slides = useMemo(() => (activePhase ? buildLiveSlides(activePhase) : []), [activePhase]);
  const [slideIdx, setSlideIdx] = useState(() => {
    const raw = Number(getUrlParam('gSlide'));
    return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const audioCacheRef = useRef<Map<string, Promise<string | null>>>(new Map());
  const pendingSlideIdxRef = useRef<number>(Math.max(0, Math.floor(Number(getUrlParam('gSlide')) || 0)));
  const autoPlayNextPhaseRef = useRef<boolean>(false);

  useEffect(() => {
    setUrlParams({ gPhase: selectedPhaseId, gSlide: String(slideIdx) });
  }, [selectedPhaseId, slideIdx]);

  useEffect(() => {
    const cache = audioCacheRef.current;
    return () => {
      cache.forEach((p) => {
        p.then((url) => {
          if (url) URL.revokeObjectURL(url);
        });
      });
      cache.clear();
    };
  }, []);

  const getCachedTtsUrl = (narration: string): Promise<string | null> => {
    const existing = audioCacheRef.current.get(narration);
    if (existing) return existing;
    const p = fetchNeuralTtsBlobUrl(narration).then((url) => {
      if (!url) audioCacheRef.current.delete(narration);
      return url;
    });
    audioCacheRef.current.set(narration, p);
    return p;
  };

  // Preload do áudio neural de todos os conteúdos (slides) da fase ativa (e 1º slide da próxima fase)
  useEffect(() => {
    if (!activePhase || slides.length === 0) return;
    let cancelled = false;

    const orderedSlides = [
      ...slides.slice(slideIdx),
      ...slides.slice(0, slideIdx)
    ];
    const nextPhase = phases[Math.max(0, phases.findIndex((p) => p.id === activePhase.id)) + 1];
    const nextFirstNarration = nextPhase ? buildLiveSlides(nextPhase)[0]?.narration : undefined;
    const queue = [
      ...orderedSlides.map((s) => s.narration),
      ...(nextFirstNarration ? [nextFirstNarration] : [])
    ];

    const runPreload = async () => {
      const concurrency = 2;
      let cursor = 0;
      const worker = async () => {
        while (!cancelled && cursor < queue.length) {
          const text = queue[cursor++];
          if (!text) continue;
          await getCachedTtsUrl(text);
        }
      };
      await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, () => worker()));
    };

    void runPreload();
    return () => {
      cancelled = true;
    };
  }, [activePhase, slides, slideIdx, phases]);

  useEffect(() => {
    if (!activePhase || slides.length === 0) return;
    const targetIdx = Math.min(slides.length - 1, Math.max(0, pendingSlideIdxRef.current));
    pendingSlideIdxRef.current = 0;
    setSlideIdx(targetIdx);
    setIsLoadingAudio(false);
    if (autoPlayNextPhaseRef.current) {
      autoPlayNextPhaseRef.current = false;
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
    }
  }, [activePhase, slides]);

  useEffect(() => {
    let disposed = false;

    const clearTimer = () => {
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };

    const stopAudio = () => {
      if (audioRef.current) {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };

    clearTimer();
    stopAudio();

    if (!activePhase || !isPlaying || slides.length === 0) {
      setIsLoadingAudio(false);
      return;
    }
    const current = slides[slideIdx];
    if (!current) return;

    const advance = () => {
      if (disposed) return;
      if (!goNextRef.current()) {
        setIsPlaying(false);
      }
    };

    setIsLoadingAudio(true);
    void getCachedTtsUrl(current.narration).then((blobUrl) => {
      if (disposed) return;
      setIsLoadingAudio(false);

      if (blobUrl) {
        const audio = new Audio(blobUrl);
        audio.muted = isMuted;
        audio.playbackRate = speechRate;
        audioRef.current = audio;

        audio.onended = () => {
          if (disposed) return;
          fallbackTimerRef.current = window.setTimeout(advance, 600);
        };
        audio.onerror = () => {
          if (disposed) return;
          fallbackTimerRef.current = window.setTimeout(advance, 5000);
        };

        audio.play().catch(() => {});
        return;
      }

      if (isMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        fallbackTimerRef.current = window.setTimeout(advance, 5500);
        return;
      }
      const utt = new SpeechSynthesisUtterance(current.narration);
      utt.lang = 'pt-BR';
      utt.rate = speechRate;
      const voice = pickPtBrVoice();
      if (voice) utt.voice = voice;
      utt.onend = () => {
        if (!disposed) fallbackTimerRef.current = window.setTimeout(advance, 650);
      };
      utt.onerror = () => {
        if (!disposed) fallbackTimerRef.current = window.setTimeout(advance, 5000);
      };
      window.speechSynthesis.speak(utt);
    });

    return () => {
      disposed = true;
      clearTimer();
      stopAudio();
    };
  }, [activePhase, slides, slideIdx, isPlaying]);

  const activePhaseIdx = useMemo(
    () => Math.max(0, phases.findIndex((p) => p.id === activePhase?.id)),
    [phases, activePhase?.id]
  );

  const goNext = useMemo(
    () => () => {
      if (slideIdx + 1 < slides.length) {
        setSlideIdx((i) => i + 1);
        return true;
      }
      if (activePhaseIdx + 1 < phases.length) {
        pendingSlideIdxRef.current = 0;
        autoPlayNextPhaseRef.current = true;
        setSelectedPhaseId(phases[activePhaseIdx + 1].id);
        return true;
      }
      return false;
    },
    [slideIdx, slides.length, activePhaseIdx, phases]
  );

  const goPrev = useMemo(
    () => () => {
      if (slideIdx > 0) {
        setSlideIdx((i) => i - 1);
        return;
      }
      if (activePhaseIdx > 0) {
        const prevPhase = phases[activePhaseIdx - 1];
        const prevSlides = buildLiveSlides(prevPhase);
        pendingSlideIdxRef.current = Math.max(0, prevSlides.length - 1);
        setSelectedPhaseId(prevPhase.id);
      }
    },
    [slideIdx, activePhaseIdx, phases]
  );

  const goNextRef = useRef(goNext);
  goNextRef.current = goNext;
  const goPrevRef = useRef(goPrev);
  goPrevRef.current = goPrev;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        goNextRef.current();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        goPrevRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = isMuted;
    audio.playbackRate = speechRate;
    if (isPlaying) {
      if (audio.paused) audio.play().catch(() => {});
    } else if (!audio.paused) {
      audio.pause();
    }
  }, [isPlaying, isMuted, speechRate]);

  if (!activePhase || slides.length === 0) return null;
  const activeSlide = slides[slideIdx] ?? slides[0];
  const progressPct = Math.round(((slideIdx + 1) / slides.length) * 100);

  return (
    <div style={{ display: 'flex', flex: 1, width: '100%', height: '100%', minWidth: 0, minHeight: 0 }}>
      {/* Área principal em tela cheia: Cena 3D + Card HUD + Controles */}
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, minHeight: 0, background: '#0b111a' }}>
        <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
          <ExecutionLiveThreeStage model={model} cutting={cutting} activeStepId={activeSlide.id} isPlaying={isPlaying} />

          {/* Badge superior esquerdo com medidas ativas */}
          <div
            style={{
              position: 'absolute',
              top: 16,
              left: 20,
              background: 'rgba(15, 23, 42, 0.85)',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              borderRadius: 10,
              padding: '8px 14px',
              backdropFilter: 'blur(8px)'
            }}
          >
            <div style={{ fontSize: 10, fontWeight: 700, color: '#38bdf8', letterSpacing: '0.07em' }}>
              GUIA 3D EM TEMPO REAL • {cfg.tableLengthMm} × {cfg.tableDepthMm} × {cfg.workingHeightMm} mm
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#f8fafc' }}>
              {activePhase.icon} F{activePhase.order} · {activePhase.title}
            </div>
          </div>

          {/* Card HUD do passo atual (clique para gerar/ouvir o áudio deste passo) */}
          <div
            onClick={() => setIsPlaying((p) => !p)}
            title="Clique para gerar e reproduzir/pausar o áudio deste passo"
            style={{
              position: 'absolute',
              left: 20,
              bottom: 20,
              width: 'min(480px, 90%)',
              background: 'rgba(15, 23, 42, 0.9)',
              border: '1px solid rgba(56, 189, 248, 0.45)',
              borderRadius: 14,
              padding: '18px 20px',
              backdropFilter: 'blur(8px)',
              boxShadow: '0 14px 36px rgba(0, 0, 0, 0.5)',
              cursor: 'pointer'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
              <div
                style={{
                  display: 'inline-block',
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  color: '#0f172a',
                  background: '#38bdf8',
                  borderRadius: 5,
                  padding: '3px 8px'
                }}
              >
                {activeSlide.badge}
              </div>
              <span style={{ fontSize: 11, fontWeight: 600, color: isLoadingAudio ? '#fbbf24' : '#7dd3fc' }}>
                {isLoadingAudio ? '⏳ Gerando áudio...' : isPlaying ? '🔊 Reproduzindo (clique p/ pausar)' : '🔊 Clique p/ ouvir este passo'}
              </span>
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#f8fafc', lineHeight: 1.25, marginBottom: 8 }}>
              {activeSlide.title}
            </div>
            <div style={{ fontSize: 13.5, color: '#cbd5e1', lineHeight: 1.45, marginBottom: 12 }}>
              {activeSlide.detail.includes('\n') ? (
                <ul style={{ margin: 0, paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {activeSlide.detail.split('\n').map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              ) : (
                activeSlide.detail
              )}
            </div>
            {activeSlide.safetyTip && (
              <div
                style={{
                  fontSize: 12,
                  color: '#fde68a',
                  background: 'rgba(245, 158, 11, 0.14)',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                  borderRadius: 8,
                  padding: '6px 10px',
                  marginBottom: 10
                }}
              >
                ⚠️ {activeSlide.safetyTip}
              </div>
            )}
            {activeSlide.tools.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {activeSlide.tools.map((tool) => (
                  <span
                    key={tool}
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: '#7dd3fc',
                      background: 'rgba(56, 189, 248, 0.14)',
                      border: '1px solid rgba(56, 189, 248, 0.35)',
                      borderRadius: 999,
                      padding: '3px 10px'
                    }}
                  >
                    🔧 {tool}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Controles inferiores */}
        <div
          style={{
            padding: '10px 18px',
            background: 'rgba(15, 23, 42, 0.96)',
            borderTop: '1px solid rgba(148, 163, 184, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button className="btn" onClick={() => { setSlideIdx(0); setIsPlaying(true); }} title="Reiniciar">
              <RotateCcw size={14} />
            </button>
            <button
              className="btn"
              onClick={goPrev}
              disabled={slideIdx === 0 && activePhaseIdx === 0}
              title="Passo anterior (Seta Esquerda)"
            >
              <SkipBack size={14} />
            </button>
            <button className="btn active" onClick={() => setIsPlaying((p) => !p)} title="Play/Pause (Espaço)">
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              <span>{isPlaying ? 'Pausar' : 'Reproduzir'}</span>
            </button>
            <button
              className="btn"
              onClick={() => goNext()}
              disabled={slideIdx === slides.length - 1 && activePhaseIdx === phases.length - 1}
              title="Próximo passo (Seta Direita)"
            >
              <SkipForward size={14} />
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, justifyContent: 'center' }}>
            {slides.map((s, idx) => (
              <button
                key={s.id}
                onClick={() => { setSlideIdx(idx); setIsPlaying(true); }}
                style={{
                  height: 8,
                  width: idx === slideIdx ? 28 : 14,
                  borderRadius: 999,
                  border: 'none',
                  cursor: 'pointer',
                  background: idx <= slideIdx ? '#38bdf8' : 'rgba(148, 163, 184, 0.3)',
                  transition: 'all 0.2s'
                }}
                title={s.title}
              />
            ))}
            <span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 6 }}>{progressPct}%</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              className="btn"
              onClick={() => setSpeechRate((r) => (r >= 1.3 ? 1.0 : Number((r + 0.15).toFixed(2))))}
              title="Velocidade"
            >
              {speechRate.toFixed(1)}x
            </button>
            <button className="btn" onClick={() => setIsMuted((m) => !m)} title={isMuted ? 'Ativar áudio' : 'Silenciar'}>
              {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          </div>
        </div>
      </div>

      <ExecutionGuideTreeNav
        phases={phases}
        activePhaseId={activePhase.id}
        activeSlideIdx={slideIdx}
        onSelectStep={(phaseId, targetIdx) => {
          if (phaseId === activePhase.id) {
            setSlideIdx(targetIdx);
            setIsPlaying(true);
          } else {
            pendingSlideIdxRef.current = targetIdx;
            autoPlayNextPhaseRef.current = true;
            setSelectedPhaseId(phaseId);
          }
        }}
      />
    </div>
  );
};
