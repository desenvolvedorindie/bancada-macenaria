import { WorkbenchConfig } from '../../types/workbench';
import { DerivedEngineContext, getDogHoleSpacingMm, PartHelpers } from './dimensions';

export function appendTopAndApronParts(
  config: WorkbenchConfig,
  ctx: DerivedEngineContext,
  { addSheetPart, addLumberPart }: PartHelpers
): void {
  const { dims, secondTopT, isBackOnlyOverhang } = ctx;
  const {
    effectiveTopT,
    frameL,
    frameD,
    apronT,
    apronH,
    innerFrameL,
    innerFrameD,
    legW,
    strT,
    strH
  } = dims;

  const sawCutoutNote = config.includeTableSaw
    ? ' • Recorte em U de 690 × 690 mm para embutir Bosch GTS 254 rente à mesa'
    : '';
  const isFnicelC8 = (config.routerKitId ?? 'plate_205x164') === 'fnicel_c8_240x200';
  const routerCutoutNote = config.includeRouterTable
    ? isFnicelC8
      ? ' • Rebaixo de 240 × 200 × 5 mm + furo 170 × 140 mm para Placa CNC FNICEL C8 (encosto alumínio + goniômetro)'
      : ' • Rebaixo de 205 × 164 × 5 mm + furo 136 × 136 mm para Tupia Makita RT0700CX3 c/ elevador'
    : '';
  const miterCutoutNote = config.includeMiterSaw
    ? ' • Recorte passante de 620 × 640 mm para rebaixar Serra de Esquadria Bosch 254 mm rente ao tampo'
    : '';
  const dogHolesNote = config.includeDogHoles
    ? ` • Grade de furos Dog Holes Ø ${config.dogHoleDiameterMm ?? 20} mm (malha ${getDogHoleSpacingMm(config)} × ${getDogHoleSpacingMm(config)} mm)`
    : '';
  const tTrackNote = config.includeTTrack
    ? ` • Canais fresados 19 × 9,5 mm para Trilhos T-Track (${
        config.tTrackLayout === 'zoned'
          ? 'Por Zona: Esquadria + Tupia + Área Livre'
          : config.tTrackLayout === 'l_shape'
            ? 'Longitudinal + Transversais c/ Quina'
            : '2 Longitudinais'
      })`
    : '';

  const hingeAbsXTopMm = frameL / 2 - apronT - legW;
  const sawMaxInnerHalfXMm = Math.max(690 / 2, hingeAbsXTopMm);
  const sawTotalSpanXMm = sawMaxInnerHalfXMm * 2;
  const maxInnerHalfXMm = Math.max(690 / 2, hingeAbsXTopMm - 55);
  const totalSpanXMm = maxInnerHalfXMm * 2;
  const hasSawCutout =
    Boolean(config.includeTableSaw) &&
    sawTotalSpanXMm >= 690 &&
    innerFrameD >= 690 - ((isBackOnlyOverhang ? 0 : config.overhangMm) + apronT);
  const maxSawTravelMm = Math.max(0, sawTotalSpanXMm - 690);
  const sawTravelMm =
    config.tableSawOffsetMm !== undefined
      ? Math.max(0, Math.min(maxSawTravelMm, config.tableSawOffsetMm))
      : maxSawTravelMm;
  const cutCenterXMm = -sawMaxInnerHalfXMm + 690 / 2 + sawTravelMm;
  const cutMinXMm = cutCenterXMm - 690 / 2;
  const cutMaxXMm = cutCenterXMm + 690 / 2;
  const cutMinZMm = config.tableDepthMm / 2 - 690;

  const routerRotDeg = config.routerRotationDeg ?? 0;
  const routerIsRot90 = routerRotDeg === 90 || routerRotDeg === 270;
  const baseRouterWMm = isFnicelC8 ? 240 : 205;
  const baseRouterDMm = isFnicelC8 ? 200 : 164;
  const routerPlateWMm = routerIsRot90 ? baseRouterDMm : baseRouterWMm;
  const routerPlateDMm = routerIsRot90 ? baseRouterWMm : baseRouterDMm;
  const hasRouterCutout =
    Boolean(config.includeRouterTable) &&
    totalSpanXMm >= routerPlateWMm &&
    innerFrameD >= routerPlateDMm + 20;
  const maxRouterXMm = Math.max(0, totalSpanXMm - routerPlateWMm);
  const routerTravelXMm =
    config.routerOffsetXMm !== undefined
      ? Math.max(0, Math.min(maxRouterXMm, config.routerOffsetXMm))
      : maxRouterXMm * 0.15;
  const routerCenterXMm = -maxInnerHalfXMm + routerPlateWMm / 2 + routerTravelXMm;
  const maxRouterZMm = Math.max(0, innerFrameD - routerPlateDMm - 20);
  const routerTravelZMm =
    config.routerOffsetZMm !== undefined
      ? Math.max(0, Math.min(maxRouterZMm, config.routerOffsetZMm))
      : maxRouterZMm * 0.5;
  const routerCenterZMm = -(innerFrameD / 2 - 10) + routerPlateDMm / 2 + routerTravelZMm;
  const rMinXMm = routerCenterXMm - routerPlateWMm / 2;
  const rMaxXMm = routerCenterXMm + routerPlateWMm / 2;
  const rMinZMm = routerCenterZMm - routerPlateDMm / 2;
  const rMaxZMm = routerCenterZMm + routerPlateDMm / 2;

  let dogHoleCount = 0;
  const dogHoleRMm = (config.dogHoleDiameterMm ?? 20) / 2;
  if (config.includeDogHoles) {
    const spacingMm = 100;
    const dogMarginMm = config.dogHoleMarginMm ?? 55;
    const usableHalfXMm = Math.max(0, frameL / 2 - apronT - dogHoleRMm - dogMarginMm);
    const usableHalfZMm = Math.max(0, frameD / 2 - apronT - dogHoleRMm - dogMarginMm);
    const countX = Math.max(2, Math.floor((usableHalfXMm - spacingMm / 2) / spacingMm) * 2 + 2);
    const countZ = Math.max(1, Math.floor((2 * usableHalfZMm) / spacingMm) + 1);
    const startX = -((countX - 1) * spacingMm) / 2;
    const startZ = -((countZ - 1) * spacingMm) / 2;
    for (let ix = 0; ix < countX; ix++) {
      const hx = startX + ix * spacingMm;
      for (let iz = 0; iz < countZ; iz++) {
        const hz = startZ + iz * spacingMm;
        if (
          hasSawCutout &&
          hx >= cutMinXMm - dogHoleRMm - 15 &&
          hx <= cutMaxXMm + dogHoleRMm + 15 &&
          hz >= cutMinZMm - dogHoleRMm - 15
        ) {
          continue;
        }
        if (
          hasRouterCutout &&
          hx >= rMinXMm - dogHoleRMm - 15 &&
          hx <= rMaxXMm + dogHoleRMm + 15 &&
          hz >= rMinZMm - dogHoleRMm - 15 &&
          hz <= rMaxZMm + dogHoleRMm + 15
        ) {
          continue;
        }
        dogHoleCount++;
      }
    }
  }

  const cornerRM =
    config.overhangMm <= 0
      ? 0
      : isBackOnlyOverhang
        ? Math.min(0.025, config.overhangMm / 1000)
        : 0.025;
  const roundedCornerCount = config.overhangMm <= 0 ? 0 : isBackOnlyOverhang ? 2 : 4;
  const roundedCornersCutM2 = cornerRM * cornerRM * (1 - Math.PI / 4) * roundedCornerCount;
  const sawCutM2 = hasSawCutout ? 0.69 * 0.69 : 0;
  const miterCutM2 = config.includeMiterSaw ? 0.62 * 0.66 : 0;
  const routerThroughM2 = hasRouterCutout ? (isFnicelC8 ? 0.17 * 0.14 : 0.136 * 0.136) : 0;
  const routerRimM2 = hasRouterCutout
    ? isFnicelC8
      ? 0.24 * 0.2 - 0.17 * 0.14
      : 0.205 * 0.164 - 0.136 * 0.136
    : 0;
  const dogHolesM2 = dogHoleCount * Math.PI * Math.pow(dogHoleRMm / 1000, 2);
  const baseTopCutoutM2 = roundedCornersCutM2 + sawCutM2 + miterCutM2 + routerThroughM2 + dogHolesM2;
  const tTrackLayout = config.tTrackLayout ?? 'double_long';
  const longTrackLenM = Math.max(0.4, (frameL - 2 * apronT - 120) / 1000);
  const transTrackLenM = Math.max(0.4, (frameD - 2 * apronT - 120) / 1000);
  const estimatedTTrackLenM = config.includeTTrack
    ? tTrackLayout === 'l_shape'
      ? 2 * longTrackLenM + 2 * transTrackLenM
      : tTrackLayout === 'zoned'
        ? (hasSawCutout || config.includeMiterSaw ? 1.5 : 2) * longTrackLenM +
          (hasRouterCutout ? 2 * transTrackLenM * 0.75 : 0) +
          (config.includeMiterSaw ? transTrackLenM * 0.6 : 0)
        : 2 * longTrackLenM - (hasSawCutout || config.includeMiterSaw ? 0.65 : 0)
    : 0;
  const tTrackGrooveM2 =
    config.includeTTrack && config.topThicknessMm > 0
      ? estimatedTTrackLenM * 0.019 * Math.min(1, 9.5 / config.topThicknessMm)
      : 0;
  const topLayerRecessM2 =
    (hasRouterCutout && config.topThicknessMm > 0
      ? routerRimM2 * Math.min(1, 5 / config.topThicknessMm)
      : 0) + tTrackGrooveM2;
  const avgRecessM2 = config.doubleTop ? topLayerRecessM2 / 2 : topLayerRecessM2;

  if (config.doubleTop && secondTopT !== config.topThicknessMm) {
    addSheetPart(
      'top_panel',
      'Tampo Principal (Camada Superior)',
      'Tampo',
      config.tableLengthMm,
      config.tableDepthMm,
      config.topThicknessMm,
      1,
      `Chapa superior de ${config.topThicknessMm} mm colada sobre ${secondTopT} mm (espessura final ${effectiveTopT} mm) • Quebra-quina R2–R3 mm nas bordas (preserva apoio plano traseiro no barrote)` +
        sawCutoutNote +
        routerCutoutNote +
        miterCutoutNote +
        dogHolesNote +
        tTrackNote,
      baseTopCutoutM2 + topLayerRecessM2
    );
    addSheetPart(
      'top_panel_2',
      'Tampo Principal (Camada Inferior Colada)',
      'Tampo',
      config.tableLengthMm,
      config.tableDepthMm,
      secondTopT,
      1,
      `Chapa inferior de ${secondTopT} mm colada sob o tampo de ${config.topThicknessMm} mm (espessura final ${effectiveTopT} mm) • Quebra-quina R2–R3 mm na aresta inferior traseira` +
        sawCutoutNote +
        (config.includeRouterTable ? ' • Furo passante 136 × 136 mm para Tupia' : '') +
        miterCutoutNote +
        dogHolesNote,
      baseTopCutoutM2
    );
  } else {
    addSheetPart(
      'top_panel',
      config.doubleTop ? 'Tampo Principal (Duplo Colado)' : 'Tampo Principal',
      'Tampo',
      config.tableLengthMm,
      config.tableDepthMm,
      config.topThicknessMm,
      config.doubleTop ? 2 : 1,
      (config.doubleTop
        ? `2 chapas de ${config.topThicknessMm} mm coladas/parafusadas (espessura final ${effectiveTopT} mm)`
        : isBackOnlyOverhang
          ? `Beiral de ${config.overhangMm} mm apenas na traseira (rente na frente e laterais)`
          : `Beiral de ${config.overhangMm} mm em todo o perímetro`) +
        ' • Quebra-quina R2–R3 mm nas bordas (preserva apoio plano traseiro no barrote)' +
        sawCutoutNote +
        routerCutoutNote +
        miterCutoutNote +
        dogHolesNote +
        tTrackNote,
      baseTopCutoutM2 + avgRecessM2
    );
  }

  const sawApronNotchMm = config.includeTableSaw ? Math.max(0, 35 - effectiveTopT) : 0;
  const sawApronNote =
    sawApronNotchMm > 0
      ? ` • Cava de ${sawApronNotchMm} mm (larg. 690 mm) na longarina frontal p/ borda de 35 mm da GTS 254`
      : '';
  const apronFrontTTrackNote = config.includeFrontApronTTrack
    ? ' • Trilho T-Track frontal (19 × 9,5 mm)'
    : '';
  const apronFrontDogNote = config.includeFrontApronDogHoles
    ? ` • Dog Holes frontais Ø ${config.dogHoleDiameterMm ?? 20} mm`
    : '';
  const apronCutoutM2 =
    ((config.includeFrontApronTTrack ? (frameL / 1000) * 0.019 * Math.min(1, 9.5 / apronT) : 0) +
      (config.includeFrontApronDogHoles
        ? Math.max(4, Math.floor((frameL - 160) / 100)) * Math.PI * Math.pow(dogHoleRMm / 1000, 2)
        : 0)) /
    2;
  addSheetPart(
    'apron_long',
    'Longarina do Quadro (Frontal)',
    'Quadro Estrutural',
    frameL,
    apronH,
    apronT,
    1,
    `Faixa de ${config.topMaterial} (${apronT} mm); fecha a frente por fora das cabeceiras laterais • c/ rasgos Pocket Hole p/ parafusar no tampo e nos cantos com cola PVA${sawApronNote}${apronFrontTTrackNote}${apronFrontDogNote}`,
    apronCutoutM2 * 2
  );
  addSheetPart(
    'apron_back',
    'Longarina do Quadro (Traseira)',
    'Quadro Estrutural',
    innerFrameL,
    apronH,
    apronT,
    1,
    `Faixa de ${config.topMaterial} (${apronT} mm); encaixada por dentro das cabeceiras laterais • c/ rasgos Pocket Hole p/ parafusar no tampo e nos cantos com cola PVA`
  );
  addSheetPart(
    'apron_side',
    'Cabeceira Lateral do Quadro (Esq. e Dir.)',
    'Quadro Estrutural',
    frameD - apronT,
    apronH,
    apronT,
    2,
    `Faixa de ${config.topMaterial} (${apronT} mm); fecha a traseira por fora da longarina traseira e encosta atrás da longarina frontal, c/ rasgos Pocket Hole e batente lateral para as pernas`
  );
  addLumberPart(
    'apron_center',
    'Travessa Divisória do Quadro',
    'Quadro Estrutural',
    innerFrameD,
    strH,
    strT,
    1,
    `1 barrote ${strT}×${strH} mm central (mesma bitola das travessas); divide o vão interno em 2 baias simétricas`,
    4 * Math.PI * 4.75 * 4.75 * 20
  );
}
