import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Kanban,
  List,
  Printer,
  RotateCcw,
  Search
} from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import {
  ExecutionKanbanBoard,
  ExecutionPhaseDef,
  ExecutionStepDef,
  ExecutionStepStatus
} from './ExecutionKanbanBoard';

interface SavedExecutionState {
  statuses: Record<string, ExecutionStepStatus>;
  notes: Record<string, string>;
  customSteps: Array<ExecutionStepDef & { phaseId: string }>;
}

const STORAGE_PREFIX = 'bancada_exec_kanban_';

function loadSavedState(key: string): SavedExecutionState {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedExecutionState>;
      return {
        statuses: parsed.statuses ?? {},
        notes: parsed.notes ?? {},
        customSteps: parsed.customSteps ?? []
      };
    }
  } catch {
    // ignore
  }
  return { statuses: {}, notes: {}, customSteps: [] };
}

export const ExecutionWorkspace: React.FC = () => {
  const { currentProject, model } = useWorkbench();
  const { config: cfg, dims } = model;

  const storageKey = `${STORAGE_PREFIX}${currentProject.id}`;
  const [savedState, setSavedState] = useState<SavedExecutionState>(() => loadSavedState(storageKey));
  const [layoutMode, setLayoutMode] = useState<'kanban' | 'list'>('kanban');
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    setSavedState(loadSavedState(storageKey));
  }, [storageKey]);

  const updateState = (updater: (prev: SavedExecutionState) => SavedExecutionState) => {
    setSavedState((prev) => {
      const next = updater(prev);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const phases = useMemo<ExecutionPhaseDef[]>(() => {
    const secondTopT = cfg.doubleTop ? (cfg.secondTopThicknessMm ?? cfg.topThicknessMm) : 0;
    const sawApronNotchMm = cfg.includeTableSaw ? Math.max(0, 35 - dims.effectiveTopT) : 0;
    const strCount = cfg.stretcherCount ?? 1;

    const basePhases: ExecutionPhaseDef[] = [
      {
        id: 'fase-0',
        order: 0,
        title: 'Conferência & Compras',
        subtitle: 'Validar medidas, chapas, madeira maciça e ferragens antes dos cortes',
        icon: '📦',
        accentColor: '#38bdf8',
        steps: [
          {
            id: 'f0-1',
            title: 'Conferir dimensões finais e lista de corte',
            detail: `Tampo ${cfg.tableLengthMm} × ${cfg.tableDepthMm} mm • Altura ${cfg.workingHeightMm} mm • Quadro ${Math.round(dims.frameL)} × ${Math.round(dims.frameD)} × ${dims.apronH} mm.`,
            estimatedHours: 0.5,
            tools: ['Trena', 'Plano de Corte']
          },
          {
            id: 'f0-2',
            title: 'Separar chapas de compensado/madeira',
            detail: cfg.doubleTop
              ? `Tampo duplo (${cfg.topThicknessMm} + ${secondTopT} = ${dims.effectiveTopT} mm), quadro (${dims.apronT} mm), painel (${dims.backPanelThicknessMm} mm)${cfg.includeLowerShelf ? ` e prateleira(s) (${cfg.shelfThicknessMm} mm)` : ''}.`
              : `Tampo simples (${cfg.topThicknessMm} mm), quadro (${dims.apronT} mm), painel (${dims.backPanelThicknessMm} mm)${cfg.includeLowerShelf ? ` e prateleira(s) (${cfg.shelfThicknessMm} mm)` : ''}.`,
            estimatedHours: 0.5,
            tools: ['Lista de Corte']
          },
          {
            id: 'f0-3',
            title: 'Separar ferragens e insumos',
            detail: `4 rodízios ${cfg.casterSize} • ${cfg.flipCasters ? '8 dobradiças (4 pernas + 4 retráteis)' : '4 dobradiças'} • trincos ferrolho • ${cfg.includeLowerShelf ? 'fechos GH-4001 e puxadores • ' : ''}parafusos, buchas, cola e seladora.`,
            estimatedHours: 0.5,
            tools: ['Lista de Compras']
          }
        ]
      },
      {
        id: 'fase-1',
        order: 1,
        title: 'Cortes & Usinagem de Chapas',
        subtitle: 'Cortar chapas e fazer colagem, cavas e recortes de máquinas',
        icon: '🪚',
        accentColor: '#f59e0b',
        steps: [
          {
            id: 'f1-1',
            title: 'Cortar peças de chapa pelo Plano de Corte',
            detail: `Tampo, longarinas (${Math.round(dims.frameL)} × ${dims.apronH} mm), cabeçeiras (${Math.round(dims.innerFrameD)} × ${dims.apronH} mm), painel traseiro${cfg.includeLowerShelf ? ' e prateleira(s)' : ''}.`,
            estimatedHours: 2,
            tools: ['Serra circular', 'Trilho guia', 'Esquadro']
          },
          ...(cfg.doubleTop
            ? [
                {
                  id: 'f1-double',
                  title: `Colar e prensar Tampo Duplo (${cfg.topThicknessMm} + ${secondTopT} = ${dims.effectiveTopT} mm)`,
                  detail:
                    'Aplicar cola PVA D3/PU em toda a face de contato, prensar com sargentos e parafusar por baixo fora das áreas de recorte.',
                  estimatedHours: 1.5,
                  tools: ['Cola PVA D3/PU', 'Sargentos', 'Parafusadeira'],
                  safetyTip: 'Aguardar cura completa da cola antes de abrir recortes no tampo.'
                }
              ]
            : []),
          ...(cfg.includeTableSaw
            ? [
                {
                  id: 'f1-saw-top',
                  title: 'Abrir recorte em U no tampo (Bosch GTS 254)',
                  detail:
                    'Recorte 690 × 690 mm (69 × 69 cm) na borda frontal rente à mesa, respeitando recuo mínimo de 55 mm da dobradiça do pé (42 mm da aba + 13 mm de folga).',
                  estimatedHours: 1,
                  tools: ['Serra circular', 'Serra tico-tico', 'Esquadro'],
                  safetyTip: 'Conferir esquadro e recuo de 55 mm para não invadir a aba da dobradiça.'
                },
                ...(sawApronNotchMm > 0
                  ? [
                      {
                        id: 'f1-saw-apron',
                        title: `Abrir cava de ${sawApronNotchMm} mm na longarina frontal`,
                        detail: `Largura de 690 mm alinhada ao tampo para acomodar a borda de 35 mm da GTS 254 (tampo ${dims.effectiveTopT} mm).`,
                        estimatedHours: 0.5,
                        tools: ['Tupia / Serra', 'Formão']
                      }
                    ]
                  : [])
              ]
            : []),
          ...(cfg.includeRouterTable
            ? [
                {
                  id: 'f1-router',
                  title: 'Fresar rebaixo e furo da Tupia RT0700CX3',
                  detail:
                    'Na face superior do tampo, fresar rebaixo de 205 × 164 × 5 mm e abrir furo passante central de 136 × 136 mm.',
                  estimatedHours: 1,
                  tools: ['Tupia', 'Fresa reta', 'Gabarito']
                }
              ]
            : []),
          ...(cfg.includeDogHoles
            ? [
                {
                  id: 'f1-dogholes',
                  title: `Furar grade de Dog Holes Ø ${cfg.dogHoleDiameterMm ?? 20} mm no tampo`,
                  detail: `Furação passante em malha 100 × 100 mm com gabarito guia (desviando do quadro, serra e tupia).`,
                  estimatedHours: 1.5,
                  tools: [`Broca Forstner / Fresa ${cfg.dogHoleDiameterMm ?? 20} mm`, 'Gabarito de furação']
                }
              ]
            : []),
          ...(cfg.includeTTrack
            ? [
                {
                  id: 'f1-ttrack',
                  title: 'Fresar canais e instalar Trilhos T-Track (19 × 9,5 mm)',
                  detail:
                    'Fresar rasgo de 19 mm de largura por 9,5 mm de profundidade com tupia e régua guia; fixar trilhos rentes à face superior do tampo.',
                  estimatedHours: 1,
                  tools: ['Tupia', 'Fresa reta 19 mm', 'Parafusos escareados']
                }
              ]
            : []),
          ...(cfg.includeLowerShelf
            ? [
                {
                  id: 'f1-shelf',
                  title: 'Usinar recortes da(s) prateleira(s)',
                  detail: cfg.includeBottomShelf
                    ? 'Abrir recortes de passagem dos pés e abrir entalhes dos puxadores na prateleira superior para empilhamento fechado rente.'
                    : `Abrir recortes conforme direção (${cfg.lowerShelfCleatDirection ?? 'transversal'}).`,
                  estimatedHours: 1,
                  tools: ['Serra tico-tico', 'Grosa / Lixa']
                }
              ]
            : [])
        ]
      },
      {
        id: 'fase-2',
        order: 2,
        title: 'Usinagem da Madeira Maciça',
        subtitle: 'Cortar barrotes no esquadro e abrir cavas de travamento',
        icon: '🪵',
        accentColor: '#eab308',
        steps: [
          {
            id: 'f2-1',
            title: 'Cortar pernas, sarrafos inferiores e travessas',
            detail: `4 pernas (${Math.round(dims.woodLegLength)} mm) • 2 sarrafos (${Math.round(dims.legCrossRailLength)} mm) • ${strCount} travessa(s) (${Math.round(dims.stretcherLength)} mm) • travessa central.`,
            estimatedHours: 1.5,
            tools: ['Serra meia-esquadria', 'Trena']
          },
          ...(cfg.flipCasters
            ? [
                {
                  id: 'f2-flip',
                  title: 'Cortar 2 barrotes dos rodízios retráteis',
                  detail: `Comprimento ${Math.round(dims.legFrameDepth)} mm na mesma bitola das pernas (${dims.legW} × ${dims.legD} mm).`,
                  estimatedHours: 0.5,
                  tools: ['Serra meia-esquadria']
                }
              ]
            : []),
          {
            id: 'f2-2',
            title: 'Abrir cavas nos sarrafos e encaixes nas travessas',
            detail: `${strCount === 2 ? '2 cavas simétricas' : '1 cava central'} nos sarrafos inferiores + encaixes meia-madeira nas pontas das travessas.`,
            estimatedHours: 1.5,
            tools: ['Serra circular', 'Formão', 'Macete']
          }
        ]
      },
      {
        id: 'fase-3',
        order: 3,
        title: 'Lixamento & Acabamento',
        subtitle: 'Selar topos e faces antes da montagem e ferragens',
        icon: '✨',
        accentColor: '#a855f7',
        steps: [
          {
            id: 'f3-0',
            title: 'Usinar arredondamento assimétrico no batente (R14/R4 mm) e quebra-quina no tampo (R2–R3 mm)',
            detail:
              'No topo do Sarrafo Batente Frontal da parede, fazer perfil assimétrico: R12–R14 mm na aresta frontal externa (rampa suave para bascular a mesa) e apenas R3–R4 mm na aresta interna do canal (mantém retenção). No tampo, fazer somente quebra-quina discreto (R2–R3 mm) nas bordas — preservando apoio plano traseiro sobre o barrote — e chanfro leve (1–1,5 mm) na boca dos Dog Holes.',
            estimatedHours: 1,
            tools: [
              'Tupia laminadora',
              'Fresa roundover R3 mm (tampo/interno)',
              'Fresa roundover R12,7 mm / ½" (topo externo do batente)'
            ]
          },
          {
            id: 'f3-1',
            title: 'Lixar todas as peças (120 → 180 → 220)',
            detail: 'Quebrar suavemente quinas vivas de compensado e madeira maciça.',
            estimatedHours: 1.5,
            tools: ['Lixadeira roto-orbital', 'Lixas 120/180/220']
          },
          {
            id: 'f3-2',
            title: 'Aplicar seladora / verniz e cera na área de giro',
            detail:
              'Selar bem os topos do compensado (especialmente a borda traseira do tampo) e o verso do painel de parede contra umidade; passar cera em pasta ou fita UHMW na crista arredondada do batente para reduzir atrito ao dobrar.',
            estimatedHours: 2,
            tools: ['Pincel / Rolo', 'Seladora / Verniz', 'Cera em pasta (ou fita UHMW)']
          }
        ]
      },
      {
        id: 'fase-4',
        order: 4,
        title: 'Quadro Estrutural & Tampo',
        subtitle: 'Montar caixa rígida sob o tampo e validar encaixes',
        icon: '📐',
        accentColor: '#06b6d4',
        steps: [
          {
            id: 'f4-1',
            title: 'Usinar rasgos Pocket Hole e montar caixa do quadro + travessa central',
            detail: `Fazer os rasgos Pocket Hole na face interna das longarinas (cantos + topo) e cabeceiras (topo), unir no esquadro (${Math.round(dims.frameL)} × ${Math.round(dims.frameD)} mm) e fixar travessa central.`,
            estimatedHours: 1.5,
            tools: ['Gabarito Pocket Hole', 'Sargentos', 'Esquadro', 'Parafusadeira']
          },
          {
            id: 'f4-2',
            title: `Prender caixa sob o tampo pelos rasgos Pocket Hole (beiral ${cfg.overhangMm} mm)`,
            detail: 'Centralizar o quadro respeitando o beiral em todo o perímetro e parafusar de dentro para cima pelos rasgos Pocket Hole com cola PVA.',
            estimatedHours: 1,
            tools: ['Parafusadeira (ponta longa PH2/SQ2)', 'Cola PVA']
          },
          ...(cfg.includeTableSaw || cfg.includeRouterTable
            ? [
                {
                  id: 'f4-3',
                  title: 'Testar a seco encaixe da serra e/ou tupia',
                  detail: 'Validar assentamento da Bosch GTS 254 na cava e da placa da tupia no rebaixo de 5 mm.',
                  estimatedHours: 0.5,
                  tools: ['Nível / Régua']
                }
              ]
            : [])
        ]
      },
      {
        id: 'fase-5',
        order: 5,
        title: 'Pernas, Dobradiças & Rodízios',
        subtitle: 'Garantir folgas de 4 mm e dobra limpa dentro das baias',
        icon: '⚙️',
        accentColor: '#ec4899',
        steps: [
          {
            id: 'f5-1',
            title: 'Montar conjuntos esquerdo e direito das pernas',
            detail: `Unir pernas ao sarrafo inferior mantendo profundidade ${Math.round(dims.legFrameDepth)} mm (4 mm de folga de cada lado).`,
            estimatedHours: 1.5,
            tools: ['Esquadro', 'Parafusadeira', 'Cola']
          },
          {
            id: 'f5-2',
            title: cfg.flipCasters
              ? 'Instalar barrotes retráteis e 4 dobradiças externas'
              : 'Fixar 4 rodízios na base das pernas',
            detail: cfg.flipCasters
              ? 'Dobradiças externas na face de fora da perna/barrote com 4 mm de folga; rodízios alinhados ao comprido e recuados.'
              : 'Parafusar os 4 rodízios diretamente na base das 4 pernas.',
            estimatedHours: 1.5,
            tools: ['Chave boca/catraca', 'Parafusadeira'],
            safetyTip: cfg.flipCasters
              ? 'Conferir que nem a roda nem o barrote ultrapassem a largura das pernas ao recolher.'
              : undefined
          },
          {
            id: 'f5-3',
            title: 'Fixar pernas sob o tampo com 4 dobradiças internas',
            detail: 'Deixar 4 mm de folga entre topo da perna e tampo; aba fixa de 42 mm livre do recorte da serra.',
            estimatedHours: 1,
            tools: ['Espaçador 4 mm', 'Parafusadeira']
          },
          {
            id: 'f5-4',
            title: 'Testar dobra de 90° nas baias',
            detail: 'Confirmar zero colisão com a travessa central e embutimento total dentro da altura do quadro.',
            estimatedHours: 0.5,
            tools: ['Teste manual']
          }
        ]
      },
      {
        id: 'fase-6',
        order: 6,
        title: 'Prateleiras & Travas Rápidas Sem Folga',
        subtitle: 'Apoio em uso e travamento zero-folga quando fechada',
        icon: '🔒',
        accentColor: '#8b5cf6',
        steps: cfg.includeLowerShelf
          ? [
              {
                id: 'f6-1',
                title: 'Instalar puxadores e furar prateleira/barrotes p/ parafuso e borboleta',
                detail:
                  cfg.alignShelfToTableSaw && cfg.includeTableSaw
                    ? 'Alinhar apoio superior a 340 mm abaixo do tampo para sustentar a Bosch GTS 254 e fazer os 4 furos Ø 8 mm da base da serra + furos dos barrotes para fixação com parafuso e porca borboleta.'
                    : 'Fixar puxadores e fazer os furos Ø 8 mm na prateleira e nos barrotes para fixação com parafuso e porca borboleta.',
                estimatedHours: 1,
                tools: ['Parafusadeira', 'Furadeira / Broca 8 mm', 'Trena']
              },
              {
                id: 'f6-2',
                title: 'Instalar travas rápidas sem folga (fuso + pino-guia)',
                detail: 'Alinhar próximos às quinas na abertura das pernas, regular o fuso com contraporca e instalar os pinos-guia para travar sem jogo.',
                estimatedHours: 1,
                tools: ['Parafusadeira', 'Broca guia', 'Chave fixa']
              }
            ]
          : [
              {
                id: 'f6-skip',
                title: 'Prateleira inferior desabilitada',
                detail: 'Nenhuma prateleira ou fecho necessário nesta configuração.',
                estimatedHours: 0.5,
                tools: []
              }
            ]
      },
      {
        id: 'fase-7',
        order: 7,
        title: 'Instalação na Parede',
        subtitle: 'Painel traseiro, barrote de apoio e trincos ferrolho',
        icon: '🧱',
        accentColor: '#14b8a6',
        steps: [
          {
            id: 'f7-1',
            title: `Fixar painel traseiro e barrote em ${Math.round(dims.wallLedgerHeightMm)} mm`,
            detail: `Painel ${Math.round(dims.backPanelLengthMm)} × ${Math.round(dims.backPanelHeightMm)} mm + barrote com batente frontal subindo ${cfg.overhangMm} mm.`,
            estimatedHours: 2,
            tools: ['Martelete', 'Nível a laser/bolha', 'Buchas/Parabolts'],
            safetyTip: 'Ancorar firmemente na alvenaria/estrutura; o barrote sustenta o tombamento da bancada.'
          },
          {
            id: 'f7-2',
            title: `Instalar 2 trincos ferrolho nos calços (${Math.round(dims.wallTopHeightMm)} mm) e furar a longarina`,
            detail: 'Apoiar a bancada fechada no barrote, alinhar os 2 ferrolhos apontando para baixo e furar (Ø 12 mm) a longarina frontal do quadro.',
            estimatedHours: 0.5,
            tools: ['Furadeira', 'Broca 12 mm', 'Parafusadeira']
          }
        ]
      },
      {
        id: 'fase-8',
        order: 8,
        title: 'Checklist Final de Operação',
        subtitle: 'Validar ciclo completo de abertura e fechamento',
        icon: '🚀',
        accentColor: '#22c55e',
        steps: [
          {
            id: 'f8-1',
            title: 'Testar ciclo completo de Abertura (Parede → Uso)',
            detail: `Trincos → tombar → ${cfg.flipCasters ? 'baixar rodízios → ' : ''}rolar → abrir pernas → travessas → ${cfg.includeLowerShelf ? 'prateleiras → ' : ''}${cfg.flipCasters ? 'recolher rodízios → ' : ''}equipamentos.`,
            estimatedHours: 0.5,
            tools: ['Teste operacional']
          },
          {
            id: 'f8-2',
            title: 'Testar ciclo completo de Fechamento (Uso → Parede)',
            detail: `Retirar equipamentos → ${cfg.includeLowerShelf ? 'guardar/travar prateleiras → ' : ''}travessas → ${cfg.flipCasters ? 'baixar rodízios → ' : ''}dobrar pernas → erguer no barrote e travar trincos.`,
            estimatedHours: 0.5,
            tools: ['Teste operacional']
          }
        ]
      }
    ];

    for (const custom of savedState.customSteps) {
      const target = basePhases.find((p) => p.id === custom.phaseId) ?? basePhases[0];
      target.steps.push({ ...custom, isCustom: true });
    }

    return basePhases;
  }, [cfg, dims, savedState.customSteps]);

  const allSteps = useMemo(() => phases.flatMap((p) => p.steps), [phases]);
  const totalSteps = allSteps.length;
  const doneSteps = allSteps.filter((s) => savedState.statuses[s.id] === 'done').length;
  const inProgressSteps = allSteps.filter((s) => savedState.statuses[s.id] === 'in_progress').length;
  const totalHours = allSteps.reduce((acc, s) => acc + s.estimatedHours, 0);
  const pct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;

  const handleSetStatus = (stepId: string, status: ExecutionStepStatus) => {
    updateState((prev) => ({
      ...prev,
      statuses: { ...prev.statuses, [stepId]: status }
    }));
  };

  const handleSetNote = (stepId: string, note: string) => {
    updateState((prev) => ({
      ...prev,
      notes: { ...prev.notes, [stepId]: note }
    }));
  };

  const handleAddCustomStep = (phaseId: string, title: string, detail: string, hours: number) => {
    const id = `custom-${Date.now()}`;
    updateState((prev) => ({
      ...prev,
      customSteps: [
        ...prev.customSteps,
        { id, phaseId, title, detail: detail || 'Etapa personalizada do projeto.', estimatedHours: hours, tools: [] }
      ]
    }));
  };

  const handleDeleteCustomStep = (stepId: string) => {
    updateState((prev) => {
      const nextStatuses = { ...prev.statuses };
      delete nextStatuses[stepId];
      return {
        ...prev,
        statuses: nextStatuses,
        customSteps: prev.customSteps.filter((s) => s.id !== stepId)
      };
    });
  };

  const resetProgress = () => {
    updateState((prev) => ({ ...prev, statuses: {} }));
  };

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=960,height=800');
    if (!win) return;
    const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Plano de Execução — ${currentProject.name}</title>
<style>
  body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; margin: 28px; line-height: 1.45; }
  h1 { margin: 0 0 4px; font-size: 20px; }
  .meta { color: #475569; font-size: 12px; margin-bottom: 18px; }
  .phase { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; margin-bottom: 12px; page-break-inside: avoid; }
  .phase h2 { margin: 0 0 2px; font-size: 14px; color: #0369a1; }
  .phase p.sub { margin: 0 0 8px; font-size: 11px; color: #64748b; }
  .step { display: flex; gap: 8px; align-items: flex-start; padding: 4px 0; border-top: 1px dashed #e2e8f0; font-size: 12px; }
  .box { width: 13px; height: 13px; border: 1.5px solid #64748b; border-radius: 3px; flex-shrink: 0; margin-top: 2px; text-align: center; line-height: 11px; font-size: 10px; }
  .done { background: #10b981; border-color: #10b981; color: #fff; }
</style>
</head>
<body>
  <h1>Plano de Execução — ${currentProject.name}</h1>
  <div class="meta">Tampo: ${cfg.tableLengthMm} × ${cfg.tableDepthMm} × ${dims.effectiveTopT} mm • Altura: ${cfg.workingHeightMm} mm • Quadro: ${Math.round(dims.frameL)} × ${Math.round(dims.frameD)} × ${dims.apronH} mm • Progresso: ${doneSteps}/${totalSteps} (${pct}%)</div>
  ${phases
    .map(
      (p) => `<div class="phase">
        <h2>F${p.order} · ${p.title}</h2>
        <p class="sub">${p.subtitle}</p>
        ${p.steps
          .map((s) => {
            const st = savedState.statuses[s.id] || 'todo';
            return `<div class="step">
              <div class="box ${st === 'done' ? 'done' : ''}">${st === 'done' ? '✓' : st === 'in_progress' ? '•' : ''}</div>
              <div><strong>${s.title}</strong> (${s.estimatedHours}h)<br/><span>${s.detail}</span></div>
            </div>`;
          })
          .join('')}
      </div>`
    )
    .join('')}
</body>
</html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        width: '100%',
        height: '100%',
        minWidth: 0,
        minHeight: 0,
        padding: '14px 18px',
        gap: 12,
        overflow: layoutMode === 'kanban' ? 'hidden' : 'auto'
      }}
    >
      {/* Cabeçalho */}
      <div
        style={{
          flexShrink: 0,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap'
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ClipboardList size={18} color="#38bdf8" />
            <span>Plano de Execução (Kanban) — {currentProject.name}</span>
          </h2>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            {doneSteps}/{totalSteps} concluídas ({pct}%) • {inProgressSteps} em andamento • ~{totalHours.toFixed(1).replace(/\.0$/, '')}h estimadas
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-color)' }}>
            <button
              className={`btn ${layoutMode === 'kanban' ? 'active' : ''}`}
              style={{ border: 'none', borderRadius: 0 }}
              onClick={() => setLayoutMode('kanban')}
            >
              <Kanban size={14} />
              <span>Kanban</span>
            </button>
            <button
              className={`btn ${layoutMode === 'list' ? 'active' : ''}`}
              style={{ border: 'none', borderRadius: 0 }}
              onClick={() => setLayoutMode('list')}
            >
              <List size={14} />
              <span>Lista</span>
            </button>
          </div>

          <button className="btn" onClick={resetProgress} title="Mover todas as etapas para A Fazer">
            <RotateCcw size={14} />
            <span>Resetar</span>
          </button>
          <button className="btn active" onClick={handlePrint}>
            <Printer size={14} />
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {/* Barra de filtros + progresso */}
      <div
        style={{
          flexShrink: 0,
          padding: '8px 12px',
          borderRadius: 10,
          background: 'var(--bg-surface-alt)',
          border: '1px solid var(--border-color)',
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap'
        }}
      >
        <div style={{ position: 'relative', minWidth: 220, flex: '1 1 240px' }}>
          <Search
            size={13}
            style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            placeholder="Buscar etapa, ferramenta ou nota..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '6px 10px 6px 28px',
              borderRadius: 6,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-input)',
              color: 'var(--text-main)',
              fontSize: 12,
              outline: 'none'
            }}
          />
        </div>

        <select
          value={selectedPhaseId}
          onChange={(e) => setSelectedPhaseId(e.target.value)}
          style={{
            padding: '6px 10px',
            borderRadius: 6,
            border: '1px solid var(--border-color)',
            background: 'var(--bg-input)',
            color: 'var(--text-main)',
            fontSize: 12,
            minWidth: 210
          }}
        >
          <option value="all">Todas as Fases (F0 – F8)</option>
          {phases.map((p) => (
            <option key={p.id} value={p.id}>
              {p.icon} F{p.order} · {p.title}
            </option>
          ))}
        </select>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 160, flex: '0 1 220px' }}>
          <div style={{ flex: 1, height: 8, borderRadius: 999, background: 'rgba(148,163,184,0.18)', overflow: 'hidden' }}>
            <div
              style={{
                width: `${pct}%`,
                height: '100%',
                background: pct === 100 ? '#10b981' : '#38bdf8',
                transition: 'width 0.2s ease'
              }}
            />
          </div>
          <span style={{ fontSize: 12, fontWeight: 700, minWidth: 36, textAlign: 'right' }}>{pct}%</span>
        </div>
      </div>

      {/* Conteúdo Kanban ou Lista */}
      {layoutMode === 'kanban' ? (
        <ExecutionKanbanBoard
          phases={phases}
          selectedPhaseId={selectedPhaseId}
          searchQuery={searchQuery}
          statuses={savedState.statuses}
          notes={savedState.notes}
          onSetStatus={handleSetStatus}
          onSetNote={handleSetNote}
          onAddCustomStep={handleAddCustomStep}
          onDeleteCustomStep={handleDeleteCustomStep}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 16 }}>
          {phases
            .filter((p) => selectedPhaseId === 'all' || p.id === selectedPhaseId)
            .map((phase) => {
              const q = searchQuery.trim().toLowerCase();
              const visibleSteps = phase.steps.filter((s) => {
                if (!q) return true;
                return [phase.title, s.title, s.detail, s.tools.join(' '), savedState.notes[s.id] || '']
                  .join(' ')
                  .toLowerCase()
                  .includes(q);
              });
              if (visibleSteps.length === 0) return null;
              const phaseDone = visibleSteps.filter((s) => savedState.statuses[s.id] === 'done').length;
              const allDone = phaseDone === visibleSteps.length;
              return (
                <div key={phase.id} className="card" style={{ padding: 14, borderLeft: `4px solid ${phase.accentColor}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 14, color: phase.accentColor }}>
                        {phase.icon} F{phase.order} · {phase.title}
                      </h3>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{phase.subtitle}</div>
                    </div>
                    <span className={`badge ${allDone ? 'badge-ok' : 'badge-info'}`}>
                      {allDone && <CheckCircle2 size={12} style={{ marginRight: 4 }} />}
                      {phaseDone}/{visibleSteps.length}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {visibleSteps.map((step) => {
                      const st = savedState.statuses[step.id] || 'todo';
                      return (
                        <div
                          key={step.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: '8px 10px',
                            borderRadius: 8,
                            background: 'var(--bg-primary)',
                            border: '1px solid var(--border-color)'
                          }}
                        >
                          <div style={{ flex: 1 }}>
                            <div
                              style={{
                                fontSize: 12.5,
                                fontWeight: 600,
                                textDecoration: st === 'done' ? 'line-through' : 'none',
                                color: st === 'done' ? 'var(--text-muted)' : 'var(--text-main)'
                              }}
                            >
                              {step.title}
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{step.detail}</div>
                          </div>
                          <select
                            className="field-select"
                            value={st}
                            onChange={(e) => handleSetStatus(step.id, e.target.value as ExecutionStepStatus)}
                            style={{ width: 'auto', minWidth: 130 }}
                          >
                            <option value="todo">📋 A Fazer</option>
                            <option value="in_progress">🔨 Em Andamento</option>
                            <option value="done">✅ Concluída</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
};
