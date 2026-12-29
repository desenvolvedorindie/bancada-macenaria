import { BenchPart, BenchValidationIssue, HardwareItemSpec, WorkbenchConfig } from '../../types/workbench';
import { buildStainFinishItems } from '../cuttingGroups';
import { buildEdgeUhmwAndPowerHardware } from './finishingHardware';
import { computeMultiboardLayout, getWallCenterGapHMm } from './dimensions';
import { DerivedEngineContext, round1, SheetLimitOptions } from './dimensions';

export function buildHardwareList(
  config: WorkbenchConfig,
  ctx: DerivedEngineContext,
  paintAreaM2 = 10
): HardwareItemSpec[] {
  const { caster } = ctx;
  const routerKitId = config.routerKitId ?? 'plate_205x164';
  const isFnicelC8 = routerKitId === 'fnicel_c8_240x200';
  const isLift240 = routerKitId === 'lift_240x200_60';

  return [
    {
      id: 'hw_casters',
      name:
        config.casterSize === '2in'
          ? 'Rodízio Giratório 50 mm (2") Colson com Freio (PU Laranja)'
          : `Rodízio Giratório ${caster.wheelDiameterMm} mm (${config.casterSize.replace('in', '"')}) com Trava`,
      category: 'Rodízios & Movimento',
      spec:
        config.casterSize === '2in'
          ? `Roda Ø ${caster.wheelDiameterMm} mm (cubo ${caster.wheelWidthMm} mm), alt. total ${caster.totalHeightMm} mm, placa 70×50 mm (furos 50~56 × 35 mm)`
          : `Roda PU ${caster.wheelDiameterMm} mm, alt. total ${caster.totalHeightMm} mm, cap. ${caster.loadCapacityKgEach} kg cada`,
      qty: 4,
      unit: 'un',
      unitWeightKg: caster.weightKgEach,
      defaultUnitPriceBRL: caster.defaultPriceEachBRL
    },
    {
      id: 'hw_hinges',
      name: 'Dobradiça Reforçada de Aço 5 cm (50 mm)',
      category: 'Dobradiças & Trincos',
      spec: config.flipCasters
        ? '4 sob o tampo (pernas) + 4 externas nos barrotes dos rodízios retráteis'
        : '1 dobradiça no canto interno de cada perna (fixada sob o tampo e na face interna da perna)',
      qty: config.flipCasters ? 8 : 4,
      unit: 'un',
      unitWeightKg: 0.22,
      defaultUnitPriceBRL: 24
    },
    {
      id: 'hw_latches',
      name: 'Trinco Ferrolho 4" Aço Zincado (para Parede)',
      category: 'Dobradiças & Trincos',
      spec: '100 × 34 mm — instalado nos 2 calços superiores, travando para baixo na longarina do quadro',
      qty: 2,
      unit: 'un',
      unitWeightKg: 0.18,
      defaultUnitPriceBRL: 22
    },
    ...(config.includeLowerShelf
      ? [
          {
            id: 'hw_shelf_latches',
            name: 'Trava Rápida Sem Folga p/ Prateleira (GH-4001 c/ Fuso + Pino-Guia)',
            category: 'Dobradiças & Trincos' as const,
            spec: config.includeBottomShelf
              ? 'Aço zincado c/ fuso regulável + contraporca e pino-guia cônico — 4 travas p/ prateleira superior + 4 p/ prateleira da base'
              : 'Aço zincado c/ fuso regulável + contraporca e pino-guia cônico (alça 56×28 mm) — 4 travas sem folga p/ prender a prateleira ao fechar',
            qty: config.includeBottomShelf ? 8 : 4,
            unit: 'un',
            unitWeightKg: 0.075,
            defaultUnitPriceBRL: 16
          },
          {
            id: 'hw_shelf_handles',
            name: 'Puxador Classic 10 cm Cromado (União Mundial)',
            category: 'Dobradiças & Trincos' as const,
            spec: 'Zamac cromado 100 mm c/ parafusos — fixado na parte inferior da(s) prateleira(s) para saque',
            qty: config.includeBottomShelf ? 4 : 2,
            unit: 'un',
            unitWeightKg: 0.12,
            defaultUnitPriceBRL: 66
          },
          {
            id: 'hw_shelf_wingnuts',
            name: 'Parafuso M8 × 80 mm + Porca Borboleta + Arruela (Prateleiras)',
            category: 'Parafusos & Fixação' as const,
            spec: config.includeBottomShelf
              ? 'Fixação removível das 2 prateleiras nos barrotes/sarrafos (4 na superior + 4 na base, furos Ø 8 mm)'
              : 'Fixação removível da prateleira inferior nos barrotes (furos Ø 8 mm)',
            qty: config.includeBottomShelf ? 8 : 4,
            unit: 'conj',
            unitWeightKg: 0.045,
            defaultUnitPriceBRL: 5.5
          },
          ...(config.includeTableSaw
            ? [
                {
                  id: 'hw_saw_bolts',
                  name: 'Parafuso M8 × 70 mm + Porca Borboleta + Arruela (Serra GTS 254)',
                  category: 'Parafusos & Fixação' as const,
                  spec: 'Fixação removível dos 4 pés da Bosch GTS 254 na prateleira (cabeça hexagonal em baixo + borboleta em cima)',
                  qty: 4,
                  unit: 'conj',
                  unitWeightKg: 0.045,
                  defaultUnitPriceBRL: 5.5
                }
              ]
            : [])
        ]
      : []),
    ...(config.includeDogHoles
      ? [
          {
            id: 'hw_bench_dogs',
            name: `Jogo de Bench Dogs Ø ${config.dogHoleDiameterMm ?? 20} mm (4 un)`,
            category: 'Acessórios' as any,
            spec: `Pinos batentes em alumínio/aço para furos Dog Holes Ø ${config.dogHoleDiameterMm ?? 20} mm`,
            qty: 1,
            unit: 'jg',
            unitWeightKg: 0.45,
            defaultUnitPriceBRL: 95
          }
        ]
      : []),
    ...(config.includeTTrack || config.includeFrontApronTTrack
      ? [
          {
            id: 'hw_ttrack',
            name: 'Trilhos T-Track Alumínio Anodizado (19 × 9,5 mm)',
            category: 'Acessórios' as any,
            spec: `${
              config.includeTTrack
                ? config.tTrackLayout === 'zoned'
                  ? 'Layout por Zona (tampo)'
                  : (config.tTrackLayout ?? 'double_long') === 'l_shape'
                    ? 'Tampo em quina 90°'
                    : '2 trilhos longitudinais (tampo)'
                : 'Quadro estrutural'
            }${config.includeFrontApronTTrack ? ' + Avental/Laterais' : ''} • Cor: ${
              (config.tTrackColor ?? 'white') === 'blue'
                ? 'Azul Anodizado'
                : (config.tTrackColor ?? 'white') === 'red'
                  ? 'Vermelho Anodizado'
                  : 'Branco / Prata'
            }`,
            qty: 2,
            unit: 'm',
            unitWeightKg: 0.9,
            defaultUnitPriceBRL: 65
          },
          ...(config.includeTTrack && (config.tTrackLayout ?? 'double_long') !== 'double_long'
            ? [
                {
                  id: 'hw_ttrack_corner',
                  name: 'Interseção T-Track 100 mm (Junção 90°)',
                  category: 'Acessórios' as any,
                  spec: `Perfil 19 × 9,5 mm com cruzamento central e furos escareados p/ junção sem folga • Cor: ${
                    (config.tTrackColor ?? 'white') === 'blue'
                      ? 'Azul'
                      : (config.tTrackColor ?? 'white') === 'red'
                        ? 'Vermelho'
                        : 'Branco/Prata'
                  }`,
                  qty:
                    (config.tTrackLayout ?? 'double_long') === 'zoned'
                      ? (config.includeRouterTable ? 4 : 0) + 2
                      : 4,
                  unit: 'un',
                  unitWeightKg: 0.04,
                  defaultUnitPriceBRL: 13.9
                }
              ]
            : [])
        ]
      : []),
    ...((config.wallBackMode ?? 'full') === 'strips' && (config.wallCenterOrganizer === 'multiboard' || config.wallCenterOrganizer === 'pegboard')
      ? (() => {
          const mb = computeMultiboardLayout(ctx.dims.backPanelLengthMm, getWallCenterGapHMm(config, ctx.dims));
          return [{
            id: 'hw_multiboard', name: `Placas Multiboard 3D - Filamento Vermelho (até ${mb.maxW} × ${mb.maxH} mm)`, category: 'Acessórios' as any,
            spec: `Grade modular ${mb.colCells.length}×${mb.rowCells.length} (${mb.totalTiles} placas Filamento Vermelho PETG/PLA 6,4 mm • malha 25 mm • máx. 30×30 cm)`,
            qty: mb.totalTiles, unit: 'un', unitWeightKg: 0.14, defaultUnitPriceBRL: 16
          }];
        })()
      : []),
    ...(config.includeVise ? [{
      id: 'hw_vise', name: 'Morsa de Bancada de Trabalho Madeira 250 mm', category: 'Acessórios' as any,
      spec: 'Mordente frontal 250 mm • Mordente traseiro 350 mm (c/ abas de fixação) • Fuso 1/2" + 2 guias • Friso p/ tubos',
      qty: 1, unit: 'un', unitWeightKg: 6.5, defaultUnitPriceBRL: 420
    }] : []),
    ...(config.includeTableSaw ? [{
      id: 'hw_table_saw', name: 'Serra Circular de Bancada Bosch GTS 254 (sem pés)', category: 'Equipamentos' as any,
      spec: '1800W • Disco 254 mm • Mesa 555 × 555 mm • Alt. sem suporte 340 mm • Removida ao dobrar na parede',
      qty: 1, unit: 'un', unitWeightKg: 19.6, defaultUnitPriceBRL: 2290
    }] : []),
    ...(config.includeRouterTable
      ? [
          {
            id: 'hw_router_rt0700',
            name: isLift240
              ? 'Placa Tupia 240 × 200 mm + Elevador 101 mm + Guia 60 mm'
              : isFnicelC8
                ? 'Placa Tupia CNC FNICEL C8 240 × 200 mm (Conjunto A) + Tupia'
                : 'Tupia Makita RT0700CX3 + Placa Elevatória 205 × 164 mm',
            category: 'Equipamentos' as any,
            spec: isLift240
              ? 'Placa alumínio vermelha 240 × 200 × 5 mm + guia alumínio 60 mm + goniômetro + elevador 101 mm Ø 65 mm + manivela (3,4 kg)'
              : isFnicelC8
                ? 'Placa alumínio CNC 240 × 200 × 5 mm (85×85 / 70×60 mm) + encosto alumínio 60 mm + goniômetro + 2 tampas pretas + base transparente Ø 65 mm (3,2 kg)'
                : '710W • Corpo Ø 65 mm • Placa alumínio 205 × 164 × 5 mm + elevador 101 mm (2,8 kg)',
            qty: 1,
            unit: 'conj',
            unitWeightKg: isLift240 ? 3.4 : isFnicelC8 ? 3.2 : 2.8,
            defaultUnitPriceBRL: isLift240 ? 1250 : isFnicelC8 ? 1150 : 980
          }
        ]
      : []),
    ...(config.includeMiterSaw
      ? [
          {
            id: 'hw_miter_saw',
            name: 'Serra de Esquadria Telescópica Bosch 254 mm (1.800 W)',
            category: 'Equipamentos' as any,
            spec: '1.800 W • Disco 254 mm (furo 30 mm) • Corte 0°: 90 × 310 mm • Meia-esq. 47°/52° • Bisel 45°/45° • 574 × 779 × 645 mm • 17,9 kg',
            qty: 1,
            unit: 'un',
            unitWeightKg: 17.9,
            defaultUnitPriceBRL: 2390
          },
          {
            id: 'hw_miter_bolts',
            name: 'Parafuso M8 × 60 mm + Porca Borboleta + Arruela (Serra Esquadria)',
            category: 'Parafusos & Fixação' as const,
            spec: 'Fixação das 4 sapatas da Serra de Esquadria na base do apoio (furos Ø 8 mm passantes)',
            qty: 4,
            unit: 'conj',
            unitWeightKg: 0.04,
            defaultUnitPriceBRL: 5.5
          }
        ]
      : []),
    {
      id: 'hw_screws_struct',
      name: 'Parafuso Estrutural Madeira 5,0 × 80 mm (Flangeado)',
      category: 'Parafusos & Fixação',
      spec: 'Montagem do quadro estrutural, pernas e travessas laterais',
      qty: 48,
      unit: 'un',
      unitWeightKg: 0.012,
      defaultUnitPriceBRL: 0.85
    },
    {
      id: 'hw_screws_top',
      name: 'Parafuso Chipboard 4,5 × 45 mm',
      category: 'Parafusos & Fixação',
      spec: 'Fixação oculta do tampo no quadro via rasgos Pocket Hole, batentes de encaixe e dobradiças',
      qty: config.doubleTop ? 90 : 60,
      unit: 'un',
      unitWeightKg: 0.006,
      defaultUnitPriceBRL: 0.35
    },
    {
      id: 'hw_caster_bolts',
      name: 'Parafuso Sextavado Soberbo 1/4" × 40 mm c/ Arruela',
      category: 'Parafusos & Fixação',
      spec: 'Fixação das chapas dos 4 rodízios na base das pernas (4 por rodízio)',
      qty: 16,
      unit: 'un',
      unitWeightKg: 0.018,
      defaultUnitPriceBRL: 1.4
    },
    {
      id: 'hw_wall_anchors',
      name: 'Parafuso Sextavado 10 × 100 mm + Bucha Nylon S12 (ou Parabolt)',
      category: 'Parafusos & Fixação',
      spec: (config.wallBackMode ?? 'full') === 'strips'
        ? '6 no barrote inferior + 4 na faixa superior + 2 escareados nos calços dos trincos'
        : '6 no barrote inferior + 4 topo + 3 meio do painel + 2 escareados nos calços dos trincos',
      qty: (config.wallBackMode ?? 'full') === 'strips' ? 12 : 15,
      unit: 'conj',
      unitWeightKg: 0.065,
      defaultUnitPriceBRL: 4.5
    },
    {
      id: 'hw_glue',
      name: 'Cola PVA Branca Extra para Madeira (500 g)',
      category: 'Acabamento & Cola',
      spec: config.doubleTop
        ? 'Colagem do tampo duplo e junções estruturais'
        : 'Junções estruturais do quadro e pernas',
      qty: config.doubleTop ? 2 : 1,
      unit: 'frasco',
      unitWeightKg: 0.5,
      defaultUnitPriceBRL: 28
    },
    ...buildEdgeUhmwAndPowerHardware(
      config.tableLengthMm,
      config.tableDepthMm,
      Boolean(config.includeLowerShelf),
      ctx.dims.lowerShelfLength,
      ctx.dims.lowerShelfDepth,
      Boolean(config.includeTableSaw),
      ctx.dims.effectiveTopT,
      ctx.dims.apronH
    ),
    ...buildStainFinishItems(paintAreaM2)
  ];
}

export function computeWeightAndValidations(
  config: WorkbenchConfig,
  ctx: DerivedEngineContext,
  parts: BenchPart[],
  hardware: HardwareItemSpec[],
  sheetLimit: SheetLimitOptions
) {
  const { dims, secondTopT, foldedLegSpan, foldedCavityNeedMm, caster } = ctx;
  const {
    apronH,
    bayClearL,
    woodLegLength,
    legClearanceMm,
    cavityDepthClearanceMm,
    wallLedgerHeightMm,
    wallTopHeightMm,
    maxTopLengthMm,
    maxTopDepthMm
  } = dims;

  const isFnicelC8 = (config.routerKitId ?? 'plate_205x164') !== 'plate_205x164';
  const topKg = parts.filter((p) => p.module === 'Tampo').reduce((acc, p) => acc + p.totalWeightKg, 0);
  const shelfKg = parts
    .filter((p) => p.module === 'Prateleira Inferior')
    .reduce((acc, p) => acc + p.totalWeightKg, 0);
  const lumberKg = parts
    .filter(
      (p) =>
        p.module !== 'Tampo' &&
        p.module !== 'Prateleira Inferior' &&
        p.module !== 'Fixação na Parede'
    )
    .reduce((acc, p) => acc + p.totalWeightKg, 0);
  const hardwareKg = hardware
    .filter(
      (h) =>
        h.id === 'hw_casters' ||
        h.id === 'hw_hinges' ||
        h.id === 'hw_screws_struct' ||
        h.id === 'hw_screws_top' ||
        h.id === 'hw_caster_bolts' ||
        h.id === 'hw_ttrack' ||
        h.id === 'hw_ttrack_corner' ||
        h.id === 'hw_vise'
    )
    .reduce((acc, h) => acc + h.qty * h.unitWeightKg, 0);

  const tableSawKg = config.includeTableSaw ? 19.6 : 0;
  const routerKg = config.includeRouterTable ? (isFnicelC8 ? 3.2 : 2.8) : 0;
  const miterSawKg = config.includeMiterSaw ? 17.9 : 0;
  const wallMountedKg = round1(topKg + lumberKg + hardwareKg);
  const totalBenchKg = round1(wallMountedKg + shelfKg + tableSawKg + routerKg + miterSawKg);

  const validations: BenchValidationIssue[] = [];

  if (legClearanceMm < 0) {
    validations.push({
      severity: 'error',
      code: 'LEG_FOLD_COLLISION',
      title: 'Colisão das pernas ao dobrar!',
      detail: `Com dobradiça interna, cada conjunto ocupa ${Math.round(foldedLegSpan)} mm ao dobrar, mas cada baia tem ${Math.round(bayClearL)} mm (falta ${Math.abs(Math.round(legClearanceMm))} mm). Aumente o comprimento da bancada ou reduza a altura de trabalho.`
    });
  } else if (legClearanceMm < 20) {
    validations.push({
      severity: 'warning',
      code: 'LEG_FOLD_TIGHT',
      title: 'Folga justa nas baias ao dobrar',
      detail: `Folga de apenas ${legClearanceMm} mm entre o rodízio e a travessa central. Recomenda-se ≥ 20 mm para facilitar o fechamento.`
    });
  } else {
    validations.push({
      severity: 'ok',
      code: 'LEG_FOLD_OK',
      title: 'Dobra das pernas validada',
      detail: `Folga livre de ${legClearanceMm} mm por lado dentro do quadro (${Math.round(foldedLegSpan)} mm na baia de ${Math.round(bayClearL)} mm).`
    });
  }

  if (woodLegLength < 300) {
    validations.push({
      severity: 'error',
      code: 'LEG_TOO_SHORT',
      title: 'Perna de madeira curta demais',
      detail: `Comprimento de madeira calculado em ${Math.round(woodLegLength)} mm. Aumente a altura da bancada ou use rodízio menor.`
    });
  }

  if (cavityDepthClearanceMm < 0) {
    validations.push({
      severity: 'warning',
      code: 'CAVITY_DEPTH',
      title: 'Pernas ou rodízios sobressaem do quadro ao dobrar',
      detail: `O conjunto dobrado (${round1(foldedCavityNeedMm)} mm) é mais profundo que a altura do quadro (${apronH} mm) em ${Math.abs(cavityDepthClearanceMm)} mm. Use quadro mais alto ou ative a Altura Automática.`
    });
  } else {
    validations.push({
      severity: 'ok',
      code: 'CAVITY_DEPTH_OK',
      title: 'Pernas e rodízios 100% embutidos no quadro',
      detail: `Conjunto dobrado (${round1(foldedCavityNeedMm)} mm) cabe dentro da cavidade de ${apronH} mm com ${cavityDepthClearanceMm} mm de sobra.`
    });
  }

  if (wallTopHeightMm > 2200) {
    validations.push({
      severity: 'warning',
      code: 'WALL_HEIGHT_HIGH',
      title: 'Trincos na parede muito altos',
      detail: `Os trincos superiores ficarão a ${(wallTopHeightMm / 1000).toFixed(2)} m do piso. Considere reduzir a profundidade do tampo ou a altura de trabalho.`
    });
  } else {
    validations.push({
      severity: 'ok',
      code: 'WALL_HEIGHT_OK',
      title: 'Alcance ergonômico na parede',
      detail: `Trincos superiores a ${(wallTopHeightMm / 1000).toFixed(2)} m do piso (barrote alinhado à bancada em ${(wallLedgerHeightMm / 1000).toFixed(2)} m).`
    });
  }

  const fitsSingleNormal =
    config.tableLengthMm <= maxTopLengthMm && config.tableDepthMm <= maxTopDepthMm;
  const fitsSingleRotated =
    config.tableLengthMm <= maxTopDepthMm && config.tableDepthMm <= maxTopLengthMm;

  if (!fitsSingleNormal && !fitsSingleRotated) {
    validations.push({
      severity: 'error',
      code: 'TOP_EXCEEDS_SHEET',
      title: 'Tampo excede 1 folha de compensado!',
      detail: `O tampo (${config.tableLengthMm} × ${config.tableDepthMm} mm) ultrapassa a área útil de 1 folha (${maxTopLengthMm} × ${maxTopDepthMm} mm, chapa ${sheetLimit.sheetWidthMm} × ${sheetLimit.sheetHeightMm} mm).`
    });
  } else if (config.doubleTop) {
    if (secondTopT !== config.topThicknessMm) {
      validations.push({
        severity: 'ok',
        code: 'TOP_SINGLE_SHEET_OK',
        title: `Tampo duplo (${config.topThicknessMm} + ${secondTopT} mm)`,
        detail: `Usa 1 folha de ${config.topThicknessMm} mm + 1 folha de ${secondTopT} mm (espessura final ${dims.effectiveTopT} mm).`
      });
    } else {
      const k = sheetLimit.kerfMm;
      const fitsDoubleInOneSheet =
        (2 * config.tableLengthMm + k <= maxTopLengthMm && config.tableDepthMm <= maxTopDepthMm) ||
        (config.tableLengthMm <= maxTopLengthMm && 2 * config.tableDepthMm + k <= maxTopDepthMm) ||
        (2 * config.tableDepthMm + k <= maxTopLengthMm && config.tableLengthMm <= maxTopDepthMm) ||
        (config.tableDepthMm <= maxTopLengthMm && 2 * config.tableLengthMm + k <= maxTopDepthMm);
      if (!fitsDoubleInOneSheet) {
        const maxDoubleDepth = Math.floor((maxTopDepthMm - k) / 2);
        validations.push({
          severity: 'warning',
          code: 'TOP_DOUBLE_EXCEEDS_ONE_SHEET',
          title: 'Tampo duplo exige 2 folhas',
          detail: `2 tampos de ${config.tableLengthMm} × ${config.tableDepthMm} mm não cabem em 1 única folha (${sheetLimit.sheetWidthMm} × ${sheetLimit.sheetHeightMm} mm). Para usar apenas 1 folha, reduza a profundidade para ≤ ${maxDoubleDepth} mm ou use chapa única de 25 mm.`
        });
      } else {
        validations.push({
          severity: 'ok',
          code: 'TOP_SINGLE_SHEET_OK',
          title: 'Tampo duplo cabe em 1 folha',
          detail: `As 2 camadas do tampo cabem em 1 única folha de ${sheetLimit.sheetWidthMm} × ${sheetLimit.sheetHeightMm} mm.`
        });
      }
    }
  } else {
    validations.push({
      severity: 'ok',
      code: 'TOP_SINGLE_SHEET_OK',
      title: 'Tampo dentro de 1 folha',
      detail: `Tampo (${config.tableLengthMm} × ${config.tableDepthMm} mm) cabe em 1 folha de ${sheetLimit.sheetWidthMm} × ${sheetLimit.sheetHeightMm} mm (útil ${maxTopLengthMm} × ${maxTopDepthMm} mm).`
    });
  }

  if (config.stretcherHeightFromFloorMm > caster.totalHeightMm + woodLegLength - 140) {
    validations.push({
      severity: 'warning',
      code: 'STRETCHER_HIGH',
      title: 'Travessas muito próximas ao tampo',
      detail: 'Abaixe a altura das travessas para manter boa rigidez triangular nas pernas.'
    });
  }

  return {
    validations,
    weight: {
      topKg: round1(topKg),
      lumberKg: round1(lumberKg),
      shelfKg: round1(shelfKg),
      hardwareKg: round1(hardwareKg),
      totalBenchKg,
      wallMountedKg,
      castersTotalCapacityKg: caster.loadCapacityKgEach * 4
    },
    hasErrors: validations.some((v) => v.severity === 'error'),
    hasWarnings: validations.some((v) => v.severity === 'warning')
  };
}
