import { DerivedDimensions, WorkbenchConfig } from '../../types/workbench';
import type { ExecutionPhaseDef } from './ExecutionKanbanBoard';

export function buildLateExecutionPhases(
  cfg: WorkbenchConfig,
  dims: DerivedDimensions,
  hasMiterCutout: boolean
): ExecutionPhaseDef[] {
  const wallOrderOffset = hasMiterCutout ? 1 : 0;

  return [
    ...(hasMiterCutout
      ? [
          {
            id: 'fase-miter',
            order: 7,
            title: 'Caixa de Apoio (Serra de Esquadria)',
            subtitle: 'Cortar, montar e fixar a caixa elevatória e a Bosch GCM 254',
            icon: '🪜',
            accentColor: '#3b82f6',
            steps: [
              {
                id: 'fm-1',
                title: 'Cortar peças e usinar Pocket Holes da caixa de apoio',
                detail: `Cortar base superior, 2 laterais, painel traseiro, reforço frontal e base frontal rebaixada em chapa de ${cfg.shelfThicknessMm} mm com rasgos Pocket Hole.`,
                estimatedHours: 1,
                tools: ['Serra circular', 'Gabarito Pocket Hole', 'Grampo 90°']
              },
              {
                id: 'fm-2',
                title: 'Montar caixa de apoio no esquadro',
                detail: 'Unir laterais, painel traseiro, reforço frontal e base rebaixada sob a base superior pelos rasgos Pocket Hole com cola PVA.',
                estimatedHours: 1,
                tools: ['Parafusadeira', 'Esquadro', 'Cola PVA']
              },
              {
                id: 'fm-3',
                title: 'Fixar caixa na prateleira e no quadro com porcas borboleta',
                detail: 'Fazer os furos Ø 8 mm na base frontal rebaixada e na longarina/cabeceira do quadro para prender a caixa com parafusos e porcas borboleta.',
                estimatedHours: 0.75,
                tools: ['Furadeira', 'Broca 8 mm', 'Porcas borboleta']
              },
              {
                id: 'fm-4',
                title: 'Posicionar e prender a Serra de Esquadria Bosch 254 mm',
                detail: 'Assentar a serra no nível -100 mm, alinhar os 4 furos das sapatas na base superior e fixar com parafusos sextavados e porcas borboleta.',
                estimatedHours: 0.5,
                tools: ['Chave 13 mm', '4 Parafusos + Borboletas']
              }
            ]
          }
        ]
      : []),
    {
      id: 'fase-7',
      order: 7 + wallOrderOffset,
      title: 'Instalação na Parede',
      subtitle: 'Barrote inferior, calços e trincos superiores e painel Multiboard 3D',
      icon: '🧱',
      accentColor: '#14b8a6',
      steps: [
        {
          id: 'f7-1',
          title: `Fixar barrote inferior (${Math.round(dims.wallLedgerHeightMm)} mm) e batente frontal`,
          detail: `Ancorar o barrote de apoio com 6 chumbadores na altura ${Math.round(dims.wallLedgerHeightMm)} mm e fixar o sarrafo batente frontal arredondado subindo ${cfg.overhangMm} mm.`,
          estimatedHours: 1,
          tools: ['Martelete', 'Nível a laser/bolha', '6 Chumbadores Parabolt'],
          safetyTip: 'Ancorar firmemente na alvenaria/estrutura; o barrote sustenta o peso da bancada dobrada.'
        },
        {
          id: 'f7-top-blocks',
          title: `Fixar os 2 calços superiores em ${Math.round(dims.wallTopHeightMm)} mm`,
          detail: `Posicionar os 2 calços de madeira na parte superior (${Math.round(dims.wallTopHeightMm)} mm) alinhados às travas da longarina.`,
          estimatedHours: 0.5,
          tools: ['Parafusadeira', 'Trena', 'Esquadro']
        },
        {
          id: 'f7-2',
          title: 'Instalar os 2 trincos ferrolho e furar a longarina',
          detail:
            'Fixar os 2 trincos ferrolho nos calços apontando para baixo, apoiar a bancada fechada e furar (Ø 15 mm) a longarina frontal para travamento.',
          estimatedHours: 0.5,
          tools: ['Furadeira', 'Broca 15 mm', 'Parafusadeira']
        },
        {
          id: 'f7-pegboard',
          title: 'Fixar placas Multiboard 3D na parede',
          detail: `Alinhar no prumo e fixar as placas modulares Multiboard 3D (200 × 200 mm) entre as faixas inferior e superior na parede (${Math.round(dims.backPanelLengthMm)} mm).`,
          estimatedHours: 1,
          tools: ['Nível a laser/bolha', 'Martelete', 'Buchas/Parafusos']
        }
      ]
    },
    {
      id: 'fase-8',
      order: 8 + wallOrderOffset,
      title: 'Checklist Final de Operação',
      subtitle: 'Validar ciclo completo de abertura e fechamento',
      icon: '🚀',
      accentColor: '#22c55e',
      steps: [
        {
          id: 'f8-1',
          title: 'Destravar os 2 trincos ferrolho e tombar da parede',
          detail: 'Subir os 2 trincos ferrolho superiores, desencaixar a longarina frontal e tombar a bancada suavemente sobre o barrote inferior de apoio.',
          estimatedHours: 0.25,
          tools: ['Teste operacional']
        },
        {
          id: 'f8-2',
          title: 'Abrir pernas, travar prateleiras e posicionar para uso',
          detail: `${cfg.flipCasters ? 'Baixar os rodízios retráteis, rolar para a área de trabalho, ' : ''}abrir os 2 conjuntos de pernas a 90°, travar travessas${cfg.includeLowerShelf ? ' e prateleiras sem folga' : ''}${cfg.flipCasters ? ', recolher os rodízios' : ''} e posicionar os equipamentos.`,
          estimatedHours: 0.25,
          tools: ['Teste operacional']
        },
        {
          id: 'f8-3',
          title: 'Testar ciclo completo de fechamento (do uso para a parede)',
          detail: `Retirar os equipamentos, ${cfg.includeLowerShelf ? 'guardar e travar as prateleiras, ' : ''}soltar as travessas, ${cfg.flipCasters ? 'baixar os rodízios, ' : ''}dobrar as pernas para dentro das baias e erguer a bancada no barrote da parede.`,
          estimatedHours: 0.25,
          tools: ['Teste operacional']
        },
        {
          id: 'f8-4',
          title: 'Travar os 2 trincos ferrolho e engatar as 2 correntes de segurança',
          detail: 'Com a bancada na vertical junto à parede, baixar os 2 trincos ferrolho nos furos Ø 15 mm da longarina frontal e engatar as 2 correntes galvanizadas dos parafusos centrais superiores aos ganchos do batente frontal.',
          estimatedHours: 0.25,
          tools: ['Teste operacional', '2 Correntes c/ Gancho S']
        }
      ]
    }
  ];
}
