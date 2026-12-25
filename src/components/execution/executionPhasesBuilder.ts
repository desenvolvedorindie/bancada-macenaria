import { DerivedDimensions, WorkbenchConfig } from '../../types/workbench';
import type { ExecutionPhaseDef, ExecutionStepDef } from './ExecutionKanbanBoard';

export function buildExecutionPhases(
  cfg: WorkbenchConfig,
  dims: DerivedDimensions,
  customSteps: Array<ExecutionStepDef & { phaseId: string }>
): ExecutionPhaseDef[] {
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
              detail:
                'Alinhar próximos às quinas na abertura das pernas, regular o fuso com contraporca e instalar os pinos-guia para travar sem jogo.',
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
          detail:
            'Apoiar a bancada fechada no barrote, alinhar os 2 ferrolhos apontando para baixo e furar (Ø 12 mm) a longarina frontal do quadro.',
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

  for (const custom of customSteps) {
    const target = basePhases.find((p) => p.id === custom.phaseId) ?? basePhases[0];
    target.steps.push({ ...custom, isCustom: true });
  }

  return basePhases;
}
