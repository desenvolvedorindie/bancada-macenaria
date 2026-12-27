import { DerivedDimensions, HardwareItemSpec, WorkbenchConfig } from '../../types/workbench';
import type { ProjectCuttingSummary } from '../../utils/cuttingGroups';
import { computeMiterCutoutBoundsMm } from '../../utils/routerOptimizer';
import type { ExecutionPhaseDef, ExecutionStepDef } from './ExecutionKanbanBoard';
import { buildEarlyExecutionPhases } from './executionEarlyPhases';
import { buildLateExecutionPhases } from './executionLatePhases';

export function buildExecutionPhases(
  cfg: WorkbenchConfig,
  dims: DerivedDimensions,
  customSteps: Array<ExecutionStepDef & { phaseId: string }>,
  cutting?: ProjectCuttingSummary,
  hardware: HardwareItemSpec[] = []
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
    ...buildEarlyExecutionPhases({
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
    }),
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
          title: 'Usinar rasgos Pocket Hole nas peças do quadro',
          detail: 'Fazer os rasgos Pocket Hole na face interna das longarinas (cantos + topo), cabeceiras (topo) e travessa divisória central.',
          estimatedHours: 0.75,
          tools: ['Gabarito Pocket Hole', 'Broca Escalonada Ø 9,5 mm', 'Parafusadeira']
        },
        {
          id: 'f4-2',
          title: 'Colar (PVA) e travar a caixa a 90° com braçadeiras angulares',
          detail: `Passar cola PVA nas junções dos 4 cantos e na travessa central, alinhar no esquadro (${Math.round(dims.frameL)} × ${Math.round(dims.frameD)} mm) com as braçadeiras de ângulo 90° e travar pelos Pocket Holes.`,
          estimatedHours: 1,
          tools: ['Braçadeira de Ângulo 90° (4 un)', 'Cola PVA', 'Esquadro', 'Parafusadeira']
        },
        {
          id: 'f4-3',
          title: `Passar cola PVA no topo e parafusar o tampo (beiral ${cfg.overhangMm} mm)`,
          detail: 'Aplicar cordão de cola PVA sobre as bordas superiores do quadro e travessa central, centralizar o tampo no beiral e parafusar de dentro para cima pelos Pocket Holes.',
          estimatedHours: 1,
          tools: ['Cola PVA', 'Parafusadeira (ponta longa PH2/SQ2)', 'Sargentos']
        },
        ...(cfg.includeTTrack || cfg.includeFrontApronTTrack
          ? [{ id: 'f4-4', title: 'Instalar e parafusar os Trilhos T-Track (tampo + avental)', detail: 'Cortar/ajustar as barras de alumínio 19 × 9,5 mm nos canais fresados (tampo, longarina frontal e cabeceira lateral) e fixar com parafusos escareados.', estimatedHours: 0.75, tools: ['Parafusadeira', 'Serra p/ alumínio', 'Parafusos escareados'] }]
          : []),
        ...(cfg.includeTableSaw || cfg.includeRouterTable || cfg.includeMiterSaw
          ? [{ id: 'f4-5', title: 'Testar a seco encaixe dos equipamentos embutidos', detail: 'Validar assentamento da serra de bancada, placa da tupia e caixa da serra de esquadria.', estimatedHours: 0.5, tools: ['Nível / Régua'] }]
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
          title: 'Colar e montar os 2 quadros das pernas (meia-madeira)',
          detail: `Encaixar as 4 pernas nas cavas meia-madeira dos 2 sarrafos inferiores (${Math.round(dims.legFrameDepth)} mm, folga de 4 mm/lado), aplicar cola PVA, travar a 90° e parafusar.`,
          estimatedHours: 1,
          tools: ['Braçadeira de Ângulo 90°', 'Cola PVA', 'Esquadro', 'Parafusadeira']
        },
        {
          id: 'f5-2',
          title: cfg.flipCasters ? 'Parafusar os 4 rodízios nos barrotes retráteis' : 'Parafusar os 4 rodízios na base das pernas',
          detail: cfg.flipCasters ? 'Alinhar os 4 rodízios ao comprido nos 2 barrotes retráteis, recuados da borda, e fixar com parafusos.' : 'Parafusar os 4 rodízios diretamente na base das 4 pernas.',
          estimatedHours: 0.75,
          tools: ['Chave boca/catraca', 'Parafusadeira']
        },
        ...(cfg.flipCasters ? [{
          id: 'f5-3',
          title: 'Instalar as 4 dobradiças externas dos rodízios retráteis',
          detail: 'Fixar as dobradiças externas na face de fora das pernas e barrotes com 4 mm de folga e testar giro de 180°.',
          estimatedHours: 1,
          tools: ['Espaçador 4 mm', 'Parafusadeira'],
          safetyTip: 'Conferir que nem a roda nem o barrote ultrapassem a largura das pernas ao recolher.'
        }] : []),
        {
          id: 'f5-4',
          title: 'Posicionar pernas com espaçador 4 mm e marcar dobradiças internas',
          detail: 'Apoiar os conjuntos sob o quadro com espaçadores de 4 mm entre topo da perna e tampo (aba de 42 mm livre do recorte da serra) e marcar os furos.',
          estimatedHours: 0.5,
          tools: ['Espaçador 4 mm', 'Grampos / Sargentos de Barra']
        },
        {
          id: 'f5-5',
          title: 'Parafusar as 4 dobradiças internas sob o tampo/quadro',
          detail: 'Fazer pré-furo com broca fina e parafusar as 4 dobradiças internas ligando as pernas ao tampo e longarinas.',
          estimatedHours: 0.75,
          tools: ['Broca fina (pré-furo)', 'Parafusadeira']
        },
        {
          id: 'f5-6',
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
              detail: cfg.alignShelfToTableSaw && cfg.includeTableSaw
                ? 'Alinhar apoio superior a 340 mm abaixo do tampo para sustentar a Bosch GTS 254 e fazer os 4 furos Ø 8 mm da base da serra + furos dos barrotes para fixação com parafuso e porca borboleta.'
                : 'Fixar puxadores e fazer os furos Ø 8 mm na prateleira e nos barrotes para fixação com parafuso e porca borboleta.',
              estimatedHours: 1,
              tools: ['Parafusadeira', 'Furadeira / Broca 8 mm', 'Trena']
            },
            { id: 'f6-2', title: 'Instalar travas rápidas sem folga (fuso + pino-guia)', detail: 'Alinhar próximos às quinas na abertura das pernas, regular o fuso com contraporca e instalar os pinos-guia para travar sem jogo.', estimatedHours: 1, tools: ['Parafusadeira', 'Broca guia', 'Chave fixa'] }
          ]
        : [{ id: 'f6-skip', title: 'Prateleira inferior desabilitada', detail: 'Nenhuma prateleira ou fecho necessário nesta configuração.', estimatedHours: 0.5, tools: [] }]
    },
    ...buildLateExecutionPhases(cfg, dims, Boolean(cfg.includeMiterSaw && miterBounds?.hasMiter))
  ];

  for (const custom of customSteps) {
    const target = basePhases.find((p) => p.id === custom.phaseId) ?? basePhases[0];
    target.steps.push({ ...custom, isCustom: true });
  }

  return basePhases;
}
