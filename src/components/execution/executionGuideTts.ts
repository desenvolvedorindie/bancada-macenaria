import type { ExecutionPhaseDef } from './ExecutionKanbanBoard';

export interface LiveSlide {
  id: string;
  badge: string;
  title: string;
  detail: string;
  tools: string[];
  safetyTip?: string;
  estimatedHours?: number;
  narration: string;
}

export function formatTextForSpeech(raw: string): string {
  return raw
    .replace(/(\d+)\s*×\s*(\d+)\s*×\s*(\d+)\s*mm/gi, '$1 por $2 por $3 milímetros')
    .replace(/(\d+)\s*×\s*(\d+)\s*mm/gi, '$1 por $2 milímetros')
    .replace(/(\d+)\s*mm/gi, '$1 milímetros')
    .replace(/Ø/g, 'diâmetro ')
    .replace(/×/g, ' por ')
    .replace(/•/g, ', ')
    .replace(/→/g, ', para ')
    .replace(/&/g, ' e ');
}

export function buildLiveSlides(phase: ExecutionPhaseDef): LiveSlide[] {
  const intro: LiveSlide = {
    id: `${phase.id}-intro`,
    badge: `F${phase.order} • VISÃO GERAL`,
    title: phase.title,
    detail: phase.subtitle,
    tools: Array.from(new Set(phase.steps.flatMap((s) => s.tools))).slice(0, 4),
    narration: formatTextForSpeech(`Etapa ${phase.order}: ${phase.title}. ${phase.subtitle}.`)
  };

  const stepSlides: LiveSlide[] = phase.steps.map((s, idx) => ({
    id: s.id,
    badge: `PASSO ${idx + 1} DE ${phase.steps.length}`,
    title: s.title,
    detail: s.detail,
    tools: s.tools,
    safetyTip: s.safetyTip,
    estimatedHours: s.estimatedHours,
    narration: formatTextForSpeech(`Passo ${idx + 1}: ${s.title}. ${s.detail}`)
  }));

  return [intro, ...stepSlides];
}

export function pickPtBrVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const ptVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('pt'));
  return (
    ptVoices.find((v) => /antonio|francisca|daniel|maria|brazil|brasil/i.test(v.name)) ??
    ptVoices[0] ??
    null
  );
}

export async function fetchNeuralTtsBlobUrl(text: string): Promise<string | null> {
  try {
    const resp = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}
