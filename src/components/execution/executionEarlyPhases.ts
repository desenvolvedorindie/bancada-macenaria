import { CASTER_CATALOG } from '../../data/catalogs';
import { DerivedDimensions, HardwareItemSpec, WorkbenchConfig } from '../../types/workbench';
import { getDogHoleSpacingMm } from '../../utils/engine/dimensions';
import type { ProjectCuttingSummary } from '../../utils/cuttingGroups';
import type { MiterCutoutBoundsMm } from '../../utils/routerOptimizer';
import type { ExecutionPhaseDef } from './ExecutionKanbanBoard';

export interface EarlyPhasesContext {
  cfg: WorkbenchConfig;
  dims: DerivedDimensions;
  cutting?: ProjectCuttingSummary;
  hardware: HardwareItemSpec[];
  secondTopT: number;
  sawApronNotchMm: number;
  miterBounds: MiterCutoutBoundsMm | null;
  leftSideFree: boolean;
  rightSideFree: boolean;
  sideLabel: string;
  strCount: number;
}

export function buildEarlyExecutionPhases(ctx: EarlyPhasesContext): ExecutionPhaseDef[] {
  const {
    cfg,
    dims,
    cutting,
    hardware,
    secondTopT,
    sawApronNotchMm,
    miterBounds,
    leftSideFree,
    rightSideFree,
    sideLabel,
    strCount
  } = ctx;

  return [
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
          detail: cutting && cutting.sheetPlans.length > 0
            ? cutting.sheetPlans
                .map((sp) => {
                  const sw = sp.sheets[0]?.sheetWidthMm ?? 2440;
                  const sh = sp.sheets[0]?.sheetHeightMm ?? 1220;
                  return `${sp.totalSheets}× Chapa ${sp.material} ${sp.thicknessMm} mm (${sw}×${sh} mm)`;
                })
                .join('\n')
            : cfg.doubleTop
              ? `Tampo duplo (${cfg.topThicknessMm} + ${secondTopT} = ${dims.effectiveTopT} mm), quadro (${dims.apronT} mm), painel (${dims.backPanelThicknessMm} mm)${cfg.includeLowerShelf ? ` e prateleira(s) (${cfg.shelfThicknessMm} mm)` : ''}.`
              : `Tampo simples (${cfg.topThicknessMm} mm), quadro (${dims.apronT} mm), painel (${dims.backPanelThicknessMm} mm)${cfg.includeLowerShelf ? ` e prateleira(s) (${cfg.shelfThicknessMm} mm)` : ''}.`,
          estimatedHours: 0.5,
          tools: ['Lista de Corte']
        },
        {
          id: 'f0-lumber',
          title: 'Separar madeiras maciças e barrotes',
          detail: cutting && cutting.linearPlans.some((lp) => !lp.groupKey.startsWith('ttrack::'))
            ? cutting.linearPlans
                .filter((lp) => !lp.groupKey.startsWith('ttrack::'))
                .map((lp) => `${lp.totalBars}× ${lp.sectionLabel.startsWith('20×') ? 'Tábua' : 'Barrote'} ${lp.sectionLabel} (${(lp.barLengthMm / 1000).toFixed(1).replace('.0', '')} m)`)
                .join('\n')
            : `4 pernas (${dims.legW} × ${dims.legD} mm), 2 sarrafos, ${strCount} travessa(s), 1 travessa divisória${cfg.flipCasters ? ', 2 barrotes retráteis' : ''} e barrote da parede (${dims.wallLedgerT} × ${dims.wallLedgerH} mm).`,
          estimatedHours: 0.5,
          tools: ['Lista de Corte', 'Trena']
        },
        {
          id: 'f0-3',
          title: 'Separar ferragens e insumos',
          detail: (() => {
            const tTrackPlan = cutting?.linearPlans.find((lp) => lp.groupKey.startsWith('ttrack::'));
            const tTrackSummary = tTrackPlan
              ? `${tTrackPlan.totalBars}× barra T-Track ${tTrackPlan.barLengthMm} mm (19×9,5 mm)${cfg.includeTTrack && (cfg.tTrackLayout === 'zoned' || cfg.tTrackLayout === 'l_shape') ? ' + junções 100 mm' : ''}`
              : cfg.includeTTrack || cfg.includeFrontApronTTrack
                ? 'trilhos T-Track + junções 100 mm'
                : '';
            const mbItem = hardware.find((h) => h.id === 'hw_multiboard');
            return [
              `4× rodízios ${CASTER_CATALOG[cfg.casterSize]?.wheelDiameterMm ?? 50} mm (${cfg.casterSize.replace('in', '"')})`,
              `${cfg.flipCasters ? '8× dobradiças 50 mm (4 pernas + 4 retráteis)' : '4× dobradiças 50 mm'}`,
              `2× trincos ferrolho 4"`,
              `${(cfg.wallBackMode ?? 'full') === 'strips' ? 12 : 15}× chumbadores/buchas de parede`,
              tTrackSummary,
              cfg.includeDogHoles ? `4× bench dogs Ø ${cfg.dogHoleDiameterMm ?? 20} mm` : '',
              cfg.includeLowerShelf ? `${cfg.includeBottomShelf ? 8 : 4}× fechos GH-4001, ${cfg.includeBottomShelf ? 4 : 2}× puxadores 10 cm e porcas borboleta M8` : '',
              mbItem ? `${mbItem.qty}× placas Multiboard 3D (Filamento Vermelho)` : '',
              cfg.includeVise ? '1× morsa de bancada 250 mm' : '',
              'parafusos, cola PVA e seladora'
            ]
              .filter(Boolean)
              .join('\n');
          })(),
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
          ? [{
              id: 'f1-dogholes',
              title: `Furar grade de Dog Holes Ø ${cfg.dogHoleDiameterMm ?? 20} mm no tampo`,
              detail: getDogHoleSpacingMm(cfg) === 96
                ? `Malha 96 × 96 mm com guia Goingmake: iniciar no canto FRONTAL DIREITO (${cfg.dogHoleEdgeGuideMm ?? 96} mm das bordas) e distribuir para trás e para a esquerda.`
                : 'Furação passante em malha 100 × 100 mm com gabarito guia (desviando do quadro, serra e tupia).',
              estimatedHours: 1.5,
              tools: getDogHoleSpacingMm(cfg) === 96 ? ['Guia de Furação Goingmake 20 mm', `Broca Forstner / Fresa ${cfg.dogHoleDiameterMm ?? 20} mm`] : [`Broca Forstner / Fresa ${cfg.dogHoleDiameterMm ?? 20} mm`, 'Gabarito de furação']
            }]
          : []),
        ...(cfg.includeTTrack
          ? [
              {
                id: 'f1-ttrack',
                title: 'Fresar canais para Trilhos T-Track no tampo (19 × 9,5 mm)',
                detail:
                  'Fresar rasgo de 19 mm de largura por 9,5 mm de profundidade com tupia e régua guia (os trilhos serão instalados na Fase 4, após o acabamento).',
                estimatedHours: 0.75,
                tools: ['Tupia', 'Fresa reta 19 mm']
              }
            ]
          : []),
        ...(cfg.includeFrontApronTTrack
          ? [
              {
                id: 'f1-apron-front-ttrack',
                title: 'Fresar canal T-Track na Longarina Frontal',
                detail: `Fresar canal de 19 × 9,5 mm na Longarina Frontal (${Math.round(dims.innerFrameL)} × ${dims.apronH} mm) para instalação na Fase 4.`,
                estimatedHours: 0.5,
                tools: ['Tupia', 'Fresa reta 19 mm']
              },
              ...(leftSideFree || rightSideFree
                ? [
                    {
                      id: 'f1-apron-side-ttrack',
                      title: `Fresar canal T-Track ${sideLabel}`,
                      detail: `Fresar canal de 19 × 9,5 mm ${sideLabel} (${Math.round(dims.frameD)} × ${dims.apronH} mm) para instalação na Fase 4.`,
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
                detail: `Furar linha Ø ${cfg.dogHoleDiameterMm ?? 20} mm (passo ${getDogHoleSpacingMm(cfg)} mm • 64 mm do topo • ref. ${cfg.dogHoleEdgeGuideMm ?? 96} mm da dir.) na Longarina Frontal (${Math.round(dims.innerFrameL)} × ${dims.apronH} mm).`,
                estimatedHours: 0.5,
                tools: ['Furadeira', `Broca ${cfg.dogHoleDiameterMm ?? 20} mm`, getDogHoleSpacingMm(cfg) === 96 ? 'Guia Goingmake' : 'Gabarito']
              },
              ...(leftSideFree || rightSideFree
                ? [
                    {
                      id: 'f1-apron-side-dogs',
                      title: `Furar Dog Holes ${sideLabel}`,
                      detail: `Furar linha Ø ${cfg.dogHoleDiameterMm ?? 20} mm (passo ${getDogHoleSpacingMm(cfg)} mm • 64 mm do topo • ref. ${cfg.dogHoleEdgeGuideMm ?? 96} mm da dir.) ${sideLabel} (${Math.round(dims.frameD)} × ${dims.apronH} mm).`,
                      estimatedHours: 0.5,
                      tools: ['Furadeira', `Broca ${cfg.dogHoleDiameterMm ?? 20} mm`, getDogHoleSpacingMm(cfg) === 96 ? 'Guia Goingmake' : 'Gabarito']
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
          title: 'Cortar e furar barrote de apoio da parede',
          detail: `Barrote (${Math.round(dims.wallLedgerLength)} × ${dims.wallLedgerH} × ${dims.wallLedgerT} mm) com 6 furos Ø 12 mm para chumbadores Parabolt.`,
          estimatedHours: 0.5,
          tools: ['Serra meia-esquadria', 'Furadeira', 'Broca 12 mm']
        },
        {
          id: 'f2-latch-blocks',
          title: 'Cortar e furar 2 calços dos trincos ferrolho',
          detail: `2 calços (160 × ${dims.railH} × ${dims.railT} mm) com 1 furo superior Ø 10 mm escareado (Ø 24 × 12 mm) para fixação na parede e 4 furos Ø 4 mm para o trinco ferrolho 4".`,
          estimatedHours: 0.5,
          tools: ['Serra meia-esquadria', 'Broca 10 mm', 'Forstner 24 mm', 'Broca 4 mm']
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
          tools: ['Tupia laminadora', 'Fresa roundover R3 mm (tampo/interno)', 'Fresa roundover R12,7 mm / ½" (topo externo do batente)']
        },
        {
          id: 'f3-1-pinus',
          title: 'Lixar barrotes e madeira maciça (80/100 → 150/180)',
          detail: 'Nos barrotes de pinus: começar com lixa 80 ou 100 para tirar farpas, marcas de serra e quebrar quinas vivas, e finalizar com lixa 150 ou 180.',
          estimatedHours: 1,
          tools: ['Lixadeira roto-orbital', 'Lixa 80 / 100', 'Lixa 150 / 180']
        },
        {
          id: 'f3-1-plywood',
          title: 'Lixar tampo e chapas de compensado naval (direto 150/180)',
          detail: 'No tampo e chapas de compensado naval: como a capa externa é fina, ir direto na lixa 150 ou 180 (sem forçar demais) apenas para limpar e abrir os poros.',
          estimatedHours: 0.75,
          tools: ['Lixadeira roto-orbital', 'Lixa 150 / 180 (leve)']
        },
        {
          id: 'f3-edge-banding',
          title: 'Aplicar fita de borda nas faces aparentes (tampo e prateleiras)',
          detail:
            'Colar fita de borda PVC nas bordas frontal e laterais do tampo (deixando a borda traseira livre para UHMW/seladora) e nas bordas das prateleiras; refilar e quebrar quina leve.',
          estimatedHours: 1,
          tools: ['Fita de borda', 'Cola de contato / Soprador', 'Refilador / Estilete']
        },
        {
          id: 'f3-2',
          title: 'Aplicar seladora / verniz e fita UHMW atrás dos tampos e no batente',
          detail:
            'Selar bem os topos e o verso do painel de parede contra umidade; colar fita deslizante UHMW atrás/na borda traseira dos tampos e na crista arredondada do batente da parede para reduzir atrito ao dobrar.',
          estimatedHours: 2,
          tools: ['Pincel / Rolo', 'Seladora / Verniz', 'Fita UHMW (ou cera em pasta)']
        }
      ]
    }
  ];
}
