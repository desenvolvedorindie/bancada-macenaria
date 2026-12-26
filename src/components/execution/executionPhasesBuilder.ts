import { DerivedDimensions, WorkbenchConfig } from '../../types/workbench';
import { computeMiterCutoutBoundsMm } from '../../utils/routerOptimizer';
import type { ExecutionPhaseDef, ExecutionStepDef } from './ExecutionKanbanBoard';
import { buildLateExecutionPhases } from './executionLatePhases';

export function buildExecutionPhases(
  cfg: WorkbenchConfig,
  dims: DerivedDimensions,
  customSteps: Array<ExecutionStepDef & { phaseId: string }>
): ExecutionPhaseDef[] {
  const secondTopT = cfg.doubleTop ? (cfg.secondTopThicknessMm ?? cfg.topThicknessMm) : 0;
  const sawApronNotchMm = cfg.includeTableSaw ? Math.max(0, 35 - dims.effectiveTopT) : 0;
  const miterBounds = cfg.includeMiterSaw ? computeMiterCutoutBoundsMm(cfg, dims) : null;
  const miterNotchDepthMm = miterBounds?.hasMiter ? Math.max(0, 50 - dims.effectiveTopT) : 0;
  const leftSideFree = !(miterNotchDepthMm > 1 && miterBounds!.mCutMinX <= -dims.frameL / 2 + dims.apronT + 10);
  const rightSideFree =
    !(cfg.includeVise && (cfg.visePosition ?? 'front_left') === 'side_right') &&
    !(miterNotchDepthMm > 1 && miterBounds!.mCutMaxX >= dims.frameL / 2 - dims.apronT - 10);
  const sideLabel =
    leftSideFree && rightSideFree
      ? 'nas 2 Cabeceiras Laterais'
      : leftSideFree
        ? 'na Cabeceira Lateral Esquerda'
        : 'na Cabeceira Lateral Direita';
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
          id: 'f0-lumber',
          title: 'Separar madeiras maciças e barrotes',
          detail: `4 pernas (${dims.legW} × ${dims.legD} mm), 2 sarrafos, ${strCount} travessa(s), 1 travessa divisória${cfg.flipCasters ? ', 2 barrotes retráteis' : ''} e barrote da parede (${dims.wallLedgerT} × ${dims.wallLedgerH} mm).`,
          estimatedHours: 0.5,
          tools: ['Lista de Corte', 'Trena']
        },
        {
          id: 'f0-3',
          title: 'Separar ferragens e insumos',
          detail: `4 rodízios ${cfg.casterSize} • ${cfg.flipCasters ? '8 dobradiças (4 pernas + 4 retráteis)' : '4 dobradiças'} • 2 trincos ferrolho • 6 chumbadores Parabolt • ${cfg.includeTTrack || cfg.includeFrontApronTTrack ? 'trilhos T-Track • ' : ''}${cfg.includeLowerShelf ? 'fechos GH-4001, puxadores e porcas borboleta • ' : ''}${cfg.includeVise ? 'morsa de bancada • ' : ''}parafusos, cola e seladora.`,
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
        ...(cfg.includeMiterSaw && miterBounds
          ? [
              {
                id: 'f1-miter-top',
                title: 'Abrir recorte da Serra de Esquadria Bosch 254 mm',
                detail: `Abrir recorte de ${Math.round(miterBounds.cutW)} × ${Math.round(miterBounds.cutD)} mm no tampo para rebaixo de 100 mm da serra.`,
                estimatedHours: 1,
                tools: ['Serra circular', 'Serra tico-tico', 'Esquadro']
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
                title: 'Fresar canais e instalar Trilhos T-Track no tampo (19 × 9,5 mm)',
                detail:
                  'Fresar rasgo de 19 mm de largura por 9,5 mm de profundidade com tupia e régua guia; fixar trilhos rentes à face superior do tampo.',
                estimatedHours: 1,
                tools: ['Tupia', 'Fresa reta 19 mm', 'Parafusos escareados']
              }
            ]
          : []),
        ...(cfg.includeFrontApronTTrack
          ? [
              {
                id: 'f1-apron-front-ttrack',
                title: 'Fresar T-Track na Longarina Frontal',
                detail: `Fresar canal de 19 × 9,5 mm e instalar trilho T-Track na Longarina Frontal (${Math.round(dims.innerFrameL)} × ${dims.apronH} mm).`,
                estimatedHours: 0.5,
                tools: ['Tupia', 'Fresa reta 19 mm']
              },
              ...(leftSideFree || rightSideFree
                ? [
                    {
                      id: 'f1-apron-side-ttrack',
                      title: `Fresar T-Track ${sideLabel}`,
                      detail: `Fresar canal de 19 × 9,5 mm e instalar trilho T-Track ${sideLabel} (${Math.round(dims.frameD)} × ${dims.apronH} mm).`,
                      estimatedHours: 0.5,
                      tools: ['Tupia', 'Fresa reta 19 mm']
                    }
                  ]
                : [])
            ]
          : []),
        ...(cfg.includeFrontApronDogHoles
          ? [
              {
                id: 'f1-apron-front-dogs',
                title: 'Furar Dog Holes na Longarina Frontal',
                detail: `Furar linha de Dog Holes Ø ${cfg.dogHoleDiameterMm ?? 20} mm na Longarina Frontal (${Math.round(dims.innerFrameL)} × ${dims.apronH} mm).`,
                estimatedHours: 0.5,
                tools: ['Furadeira', `Broca ${cfg.dogHoleDiameterMm ?? 20} mm`, 'Gabarito']
              },
              ...(leftSideFree || rightSideFree
                ? [
                    {
                      id: 'f1-apron-side-dogs',
                      title: `Furar Dog Holes ${sideLabel}`,
                      detail: `Furar linha de Dog Holes Ø ${cfg.dogHoleDiameterMm ?? 20} mm ${sideLabel} (${Math.round(dims.frameD)} × ${dims.apronH} mm).`,
                      estimatedHours: 0.5,
                      tools: ['Furadeira', `Broca ${cfg.dogHoleDiameterMm ?? 20} mm`, 'Gabarito']
                    }
                  ]
                : [])
            ]
          : []),
        ...(cfg.includeLowerShelf
          ? [
              {
                id: 'f1-shelf',
                title: 'Usinar recortes da Prateleira Inferior',
                detail: cfg.includeBottomShelf
                  ? `Prateleira superior (${Math.round(dims.lowerShelfLength)} × ${Math.round(dims.lowerShelfDepth)} mm): abrir recortes dos pés e entalhes dos puxadores.`
                  : `Abrir recortes nos cantos (${Math.round(dims.lowerShelfLength)} × ${Math.round(dims.lowerShelfDepth)} mm) conforme direção (${cfg.lowerShelfCleatDirection ?? 'transversal'}).`,
                estimatedHours: 0.75,
                tools: ['Serra tico-tico', 'Grosa / Lixa']
              },
              ...(cfg.includeBottomShelf
                ? [
                    {
                      id: 'f1-bottom-shelf',
                      title: 'Usinar recortes da 2ª Prateleira da Base',
                      detail: `Prateleira da base (${Math.round(dims.innerFrameL - 4)} × ${Math.round(dims.innerFrameD - 4)} mm): abrir recortes de passagem dos 4 pés.`,
                      estimatedHours: 0.75,
                      tools: ['Serra tico-tico', 'Grosa / Lixa']
                    }
                  ]
                : [])
            ]
          : [])
      ]
    },
    {
      id: 'fase-2',
      order: 2,
      title: 'Usinagem da Madeira Maciça',
      subtitle: 'Cortar, furar e abrir cavas em cada peça de madeira maciça',
      icon: '🪵',
      accentColor: '#eab308',
      steps: [
        {
          id: 'f2-legs',
          title: 'Cortar e furar as 4 pernas',
          detail: `4 pernas (${Math.round(dims.woodLegLength)} × ${dims.legW} × ${dims.legD} mm) com 2 furos escareados cada${!cfg.flipCasters ? ' e furação dos rodízios na base' : ''}.`,
          estimatedHours: 1,
          tools: ['Serra meia-esquadria', 'Furadeira', 'Escareador']
        },
        {
          id: 'f2-rails',
          title: 'Cortar e abrir cavas nos 2 sarrafos inferiores',
          detail: `2 sarrafos (${Math.round(dims.legCrossRailLength)} × ${dims.railH} × ${dims.railT} mm) com ${strCount === 2 ? '2 cavas simétricas' : '1 cava central'} meia-madeira e encaixe nas pontas.`,
          estimatedHours: 1,
          tools: ['Serra circular', 'Formão', 'Macete']
        },
        {
          id: 'f2-stretchers',
          title: `Cortar e encaixar ${strCount} travessa(s) longitudinal(is)`,
          detail: `${strCount} travessa(s) (${Math.round(dims.stretcherLength)} × ${dims.strH} × ${dims.strT} mm) com cavas meia-madeira nas extremidades${cfg.includeLowerShelf ? ' e 2 furos Ø 8 mm para borboleta' : ''}.`,
          estimatedHours: 1,
          tools: ['Serra circular', 'Formão', 'Broca 8 mm']
        },
        {
          id: 'f2-center-ribs',
          title: 'Cortar a travessa divisória central do tampo',
          detail: `2 barrotes (${Math.round(dims.innerFrameD)} × ${dims.strH} × ${dims.strT} mm) que dividem as baias sob o tampo.`,
          estimatedHours: 0.5,
          tools: ['Serra meia-esquadria', 'Esquadro']
        },
        ...(cfg.flipCasters
          ? [
              {
                id: 'f2-flip',
                title: 'Cortar e furar 2 barrotes dos rodízios retráteis',
                detail: `2 barrotes (${Math.round(dims.legFrameDepth)} × ${dims.legW} × ${dims.legD} mm) com 8 furos Ø 6 mm dos rodízios e furação das dobradiças externas.`,
                estimatedHours: 0.5,
                tools: ['Serra meia-esquadria', 'Furadeira']
              }
            ]
          : []),
        {
          id: 'f2-wall-ledger',
          title: 'Cortar e furar barrote da parede e calços dos trincos',
          detail: `Barrote (${Math.round(dims.wallLedgerLength)} × ${dims.wallLedgerH} × ${dims.wallLedgerT} mm) com 6 furos Ø 12 mm + 2 calços dos trincos ferrolho.`,
          estimatedHours: 0.75,
          tools: ['Serra meia-esquadria', 'Furadeira', 'Broca 12 mm']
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
          detail: `Fazer os rasgos Pocket Hole na face interna das longarinas (cantos + topo) e cabeceiras (topo), unir no esquadro (${Math.round(dims.frameL)} × ${Math.round(dims.frameD)} mm) e fixar a travessa divisória central.`,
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
        ...(cfg.includeTableSaw || cfg.includeRouterTable || cfg.includeMiterSaw
          ? [
              {
                id: 'f4-3',
                title: 'Testar a seco encaixe dos equipamentos embutidos',
                detail: 'Validar assentamento da serra de bancada, placa da tupia e caixa da serra de esquadria.',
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
    ...buildLateExecutionPhases(cfg, dims, Boolean(cfg.includeMiterSaw && miterBounds?.hasMiter))
  ];

  for (const custom of customSteps) {
    const target = basePhases.find((p) => p.id === custom.phaseId) ?? basePhases[0];
    target.steps.push({ ...custom, isCustom: true });
  }

  return basePhases;
}
