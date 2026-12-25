import {
  ALL_LUMBER_SECTIONS,
  CASTER_CATALOG,
  SHEET_MATERIAL_CATALOG,
  WOOD_SPECIES_CATALOG
} from '../data/catalogs';
import {
  BenchGeometryModel,
  BenchPart,
  BenchValidationIssue,
  DerivedDimensions,
  HardwareItemSpec,
  PartModule,
  WorkbenchConfig
} from '../types/workbench';

function getLumberSec(id: string) {
  return ALL_LUMBER_SECTIONS[id] ?? ALL_LUMBER_SECTIONS['45x90'];
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

export interface SheetLimitOptions {
  sheetWidthMm: number;
  sheetHeightMm: number;
  marginMm: number;
  kerfMm: number;
}

export function computeWorkbenchModel(
  config: WorkbenchConfig,
  sheetLimit: SheetLimitOptions = {
    sheetWidthMm: 2440,
    sheetHeightMm: 1220,
    marginMm: 10,
    kerfMm: 3
  }
): BenchGeometryModel {
  const apronSec = getLumberSec(config.apronSectionId);
  const legSec = getLumberSec(config.legSectionId);
  const strSec = getLumberSec(config.stretcherSectionId);
  const caster = CASTER_CATALOG[config.casterSize] ?? CASTER_CATALOG['3in'];
  const woodMeta = WOOD_SPECIES_CATALOG[config.woodSpecies] ?? WOOD_SPECIES_CATALOG['Pinus Aparelhado'];
  const sheetMeta = SHEET_MATERIAL_CATALOG[config.topMaterial] ?? SHEET_MATERIAL_CATALOG['Compensado Naval'];

  const secondTopT = config.doubleTop ? (config.secondTopThicknessMm ?? config.topThicknessMm) : 0;
  const effectiveTopT = config.topThicknessMm + secondTopT;
  const apronT = config.apronThicknessMm ?? config.topThicknessMm;
  const apronH = config.apronHeightMm ?? apronSec.heightMm;
  const legW = legSec.widthMm;
  const legD = legSec.heightMm;
  const railT = strSec.widthMm;
  const railH = strSec.heightMm;
  const strT = strSec.widthMm;
  const strH = strSec.heightMm;
  const wallLedgerT = Math.max(railT, effectiveTopT + 5);
  const wallLedgerH = railH;

  const frameL = Math.max(600, config.tableLengthMm - 2 * config.overhangMm);
  const frameD = Math.max(400, config.tableDepthMm - 2 * config.overhangMm);
  const innerFrameL = frameL - 2 * apronT;
  const innerFrameD = frameD - 2 * apronT;
  const bayClearL = (innerFrameL - strT) / 2;

  // Pernas com dobradiça interna sob o tampo (se rodízios retráteis ativos, a perna apoia direto no chão descontando apenas 4 mm)
  const hingeClearanceMm = 4;
  const legTotalWithCaster = config.workingHeightMm - effectiveTopT;
  const woodLegLength = config.flipCasters
    ? Math.max(100, legTotalWithCaster - hingeClearanceMm)
    : Math.max(100, legTotalWithCaster - caster.totalHeightMm - hingeClearanceMm);
  const legFrameDepth = Math.max(200, innerFrameD - 8); // 4 mm de folga de cada lado
  const legCrossRailLength = Math.max(100, legFrameDepth - 2 * legD);
  const railJoint = config.railJointType ?? 'meia_madeira';
  const railJointPerEndMm =
    railJoint === 'mortise_tenon' || railJoint === 'dovetail' || railJoint === 'espiga' ? 24 : 20;
  const legCrossRailCutLength = legCrossRailLength + 2 * railJointPerEndMm;
  const stretcherLength = Math.round(frameL - 2 * apronT - legW + railT + 40);

  // Ao dobrar sobre a dobradiça interna (deslocada legW para dentro):
  // Com rodízios retráteis dobrados (0°), ocupa apenas woodLegLength + legW (ganhando altura livre do móvel na baia)
  const foldedLegSpan = config.flipCasters
    ? woodLegLength + legW
    : legTotalWithCaster - hingeClearanceMm + legW;
  const legClearanceMm = round1(bayClearL - foldedLegSpan);
  const casterDepthMm = Math.max(
    caster.wheelDiameterMm,
    config.casterSize === '2in' ? 50 : caster.plateSizeMm
  );
  const foldedCavityNeedMm = config.flipCasters
    ? hingeClearanceMm + legW + 4 + legW / 2 + Math.max(legW, casterDepthMm) / 2
    : hingeClearanceMm + Math.max(legW, caster.plateSizeMm);
  const cavityDepthClearanceMm = round1(apronH - foldedCavityNeedMm);
  // Sarrafo batente frontal sobressai exatamente a medida do beiral (overhangMm) acima do barrote.
  // Se rodízios retráteis estiverem ativos, a bancada rola até a parede sobre os rodízios (+casterH + legD - 2 mm).
  const lipAboveLedgerMm = config.overhangMm;
  const flipWallExtraMm = config.flipCasters ? caster.totalHeightMm + legD - 2 : 0;
  const wallLedgerHeightMm = Math.max(
    400,
    config.workingHeightMm + flipWallExtraMm - effectiveTopT - lipAboveLedgerMm
  );
  const stowedStretchersExtraMm = Math.max(0, strT - config.overhangMm);
  const wallTopHeightMm = wallLedgerHeightMm + config.tableDepthMm + stowedStretchersExtraMm;

  const shelfDir = config.lowerShelfCleatDirection ?? 'transversal';
  // Transversal (entra pela frente): passa entre os pés no eixo X (innerFrameL - 2*legW) e ocupa toda a profundidade (legFrameDepth)
  // Longitudinal (entra de lado): ocupa todo o comprimento (innerFrameL) e passa entre os pés no eixo Z (legCrossRailLength)
  // Completa: ocupa tudo nos 2 eixos com 4 recortes nos cantos
  const lowerShelfLength =
    shelfDir === 'transversal'
      ? Math.max(300, Math.round(innerFrameL - 2 * legW - 4))
      : Math.max(300, Math.round(innerFrameL - 4));
  const lowerShelfDepth =
    shelfDir === 'longitudinal'
      ? Math.max(200, Math.round(legCrossRailLength - 2))
      : Math.max(200, Math.round(legFrameDepth - 4));
  const maxTopLengthMm = Math.max(sheetLimit.sheetWidthMm, sheetLimit.sheetHeightMm);
  const maxTopDepthMm = Math.min(sheetLimit.sheetWidthMm, sheetLimit.sheetHeightMm);

  const backPanelThicknessMm = config.wallBackThicknessMm ?? 10;
  const backPanelLengthMm = config.tableLengthMm;
  const backPanelHeightMm = Math.min(wallLedgerH + config.tableDepthMm + 112, maxTopDepthMm);
  const wallLedgerLength = config.tableLengthMm;

  const dims: DerivedDimensions = {
    effectiveTopT,
    frameL,
    frameD,
    apronT,
    apronH,
    innerFrameL,
    innerFrameD,
    bayClearL,
    legW,
    legD,
    railT,
    railH,
    strT,
    strH,
    casterHeightMm: caster.totalHeightMm,
    casterWheelDiaMm: caster.wheelDiameterMm,
    casterPlateMm: caster.plateSizeMm,
    legTotalWithCaster,
    woodLegLength,
    legFrameDepth,
    legCrossRailLength,
    stretcherLength,
    legClearanceMm,
    cavityDepthClearanceMm,
    wallLedgerHeightMm,
    wallTopHeightMm,
    lowerShelfLength,
    lowerShelfDepth,
    wallLedgerLength,
    wallLedgerT,
    wallLedgerH,
    backPanelLengthMm,
    backPanelHeightMm,
    backPanelThicknessMm,
    maxTopLengthMm,
    maxTopDepthMm
  };

  // --- Construção da Lista de Peças ---
  const parts: BenchPart[] = [];

  const addSheetPart = (
    key: string,
    label: string,
    module: PartModule,
    lengthMm: number,
    widthMm: number,
    thicknessMm: number,
    qty: number,
    notes?: string,
    cutoutAreaM2Each = 0,
    materialOverride?: string
  ) => {
    const areaM2Each = (lengthMm * widthMm) / 1_000_000;
    const netAreaM2Each = Math.max(0.001, areaM2Each - cutoutAreaM2Each);
    const volM3Each = (netAreaM2Each * thicknessMm) / 1000;
    const weightKgEach = volM3Each * sheetMeta.densityKgM3;
    parts.push({
      id: key,
      key,
      label,
      module,
      kind: 'sheet',
      material: materialOverride ?? config.topMaterial,
      lengthMm: Math.round(lengthMm),
      widthMm: Math.round(widthMm),
      thicknessMm,
      qty,
      areaM2Each: round3(areaM2Each),
      totalAreaM2: round3(areaM2Each * qty),
      linearMEach: 0,
      totalLinearM: 0,
      weightKgEach: round1(weightKgEach),
      totalWeightKg: round1(weightKgEach * qty),
      notes
    });
  };

  const addLumberPart = (
    key: string,
    label: string,
    module: PartModule,
    lengthMm: number,
    widthMm: number,
    thicknessMm: number,
    qty: number,
    notes?: string
  ) => {
    const secW = Math.min(widthMm, thicknessMm);
    const secH = Math.max(widthMm, thicknessMm);
    const linearMEach = lengthMm / 1000;
    const volM3Each = (lengthMm * secW * secH) / 1_000_000_000;
    const weightKgEach = volM3Each * woodMeta.densityKgM3;
    parts.push({
      id: key,
      key,
      label,
      module,
      kind: 'lumber',
      material: config.woodSpecies,
      sectionLabel: `${secW}×${secH} mm`,
      lengthMm: Math.round(lengthMm),
      widthMm: secH,
      thicknessMm: secW,
      qty,
      areaM2Each: 0,
      totalAreaM2: 0,
      linearMEach: round3(linearMEach),
      totalLinearM: round3(linearMEach * qty),
      weightKgEach: round1(weightKgEach),
      totalWeightKg: round1(weightKgEach * qty),
      notes
    });
  };

  // 1. Tampo
  const sawCutoutNote = config.includeTableSaw
    ? ' • Recorte em U de 690 × 690 mm para embutir Bosch GTS 254 rente à mesa'
    : '';
  const routerCutoutNote = config.includeRouterTable
    ? ' • Rebaixo de 205 × 164 × 5 mm + furo 136 × 136 mm para Tupia Makita RT0700CX3 c/ elevador'
    : '';
  const miterCutoutNote = config.includeMiterSaw
    ? ' • Recorte passante de 620 × 660 mm para rebaixar Serra de Esquadria Bosch 254 mm rente ao tampo'
    : '';
  const dogHolesNote = config.includeDogHoles
    ? ` • Grade de furos Dog Holes Ø ${config.dogHoleDiameterMm ?? 20} mm (malha 100 × 100 mm)`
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
  // Área descontada no tampo (quinas arredondadas R25, serra GTS 254, tupia RT0700CX3 e furos Dog Holes)
  const hingeAbsXTopMm = frameL / 2 - apronT - legW;
  const maxInnerHalfXMm = Math.max(690 / 2, hingeAbsXTopMm - 55);
  const totalSpanXMm = maxInnerHalfXMm * 2;
  const hasSawCutout =
    Boolean(config.includeTableSaw) &&
    totalSpanXMm >= 690 &&
    innerFrameD >= 690 - (config.overhangMm + apronT);
  const maxSawTravelMm = Math.max(0, totalSpanXMm - 690);
  const sawTravelMm =
    config.tableSawOffsetMm !== undefined
      ? Math.max(0, Math.min(maxSawTravelMm, config.tableSawOffsetMm))
      : maxSawTravelMm;
  const cutCenterXMm = -maxInnerHalfXMm + 690 / 2 + sawTravelMm;
  const cutMinXMm = cutCenterXMm - 690 / 2;
  const cutMaxXMm = cutCenterXMm + 690 / 2;
  const cutMinZMm = config.tableDepthMm / 2 - 690;

  const hasRouterCutout =
    Boolean(config.includeRouterTable) &&
    totalSpanXMm >= 205 &&
    innerFrameD >= 164 + 20;
  const maxRouterXMm = Math.max(0, totalSpanXMm - 205);
  const routerTravelXMm =
    config.routerOffsetXMm !== undefined
      ? Math.max(0, Math.min(maxRouterXMm, config.routerOffsetXMm))
      : maxRouterXMm * 0.15;
  const routerCenterXMm = -maxInnerHalfXMm + 205 / 2 + routerTravelXMm;
  const maxRouterZMm = Math.max(0, innerFrameD - 164 - 20);
  const routerTravelZMm =
    config.routerOffsetZMm !== undefined
      ? Math.max(0, Math.min(maxRouterZMm, config.routerOffsetZMm))
      : maxRouterZMm * 0.5;
  const routerCenterZMm = -(innerFrameD / 2 - 10) + 164 / 2 + routerTravelZMm;
  const rMinXMm = routerCenterXMm - 205 / 2;
  const rMaxXMm = routerCenterXMm + 205 / 2;
  const rMinZMm = routerCenterZMm - 164 / 2;
  const rMaxZMm = routerCenterZMm + 164 / 2;

  let dogHoleCount = 0;
  const dogHoleRMm = (config.dogHoleDiameterMm ?? 20) / 2;
  if (config.includeDogHoles) {
    const spacingMm = 100;
    const usableHalfXMm = Math.max(0, frameL / 2 - apronT - dogHoleRMm - 15);
    const usableHalfZMm = Math.max(0, frameD / 2 - apronT - dogHoleRMm - 15);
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

  const roundedCornersCutM2 = 0.025 * 0.025 * (4 - Math.PI);
  const sawCutM2 = hasSawCutout ? 0.69 * 0.69 : 0;
  const miterCutM2 = config.includeMiterSaw ? 0.62 * 0.66 : 0;
  const routerThroughM2 = hasRouterCutout ? 0.136 * 0.136 : 0;
  const routerRimM2 = hasRouterCutout ? 0.205 * 0.164 - 0.136 * 0.136 : 0;
  const dogHolesM2 = dogHoleCount * Math.PI * Math.pow(dogHoleRMm / 1000, 2);
  const baseTopCutoutM2 = roundedCornersCutM2 + sawCutM2 + miterCutM2 + routerThroughM2 + dogHolesM2;
  const topLayerRecessM2 =
    hasRouterCutout && config.topThicknessMm > 0
      ? routerRimM2 * Math.min(1, 5 / config.topThicknessMm)
      : 0;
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
      `Chapa superior de ${config.topThicknessMm} mm colada sobre ${secondTopT} mm (espessura final ${effectiveTopT} mm)` +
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
      `Chapa inferior de ${secondTopT} mm colada sob o tampo de ${config.topThicknessMm} mm (espessura final ${effectiveTopT} mm)` +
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
        : `Beiral de ${config.overhangMm} mm em todo o perímetro`) +
      sawCutoutNote +
      routerCutoutNote +
      miterCutoutNote +
      dogHolesNote +
      tTrackNote,
      baseTopCutoutM2 + avgRecessM2
    );
  }

  // 2. Quadro Estrutural sob o Tampo (em chapa / compensado naval)
  const sawApronNotchMm = config.includeTableSaw ? Math.max(0, 35 - effectiveTopT) : 0;
  const sawApronNote =
    sawApronNotchMm > 0
      ? ` • Cava de ${sawApronNotchMm} mm (larg. 690 mm) na longarina frontal p/ borda de 35 mm da GTS 254`
      : '';
  addSheetPart(
    'apron_long',
    'Longarina do Quadro (Frontal e Traseira)',
    'Quadro Estrutural',
    innerFrameL,
    apronH,
    apronT,
    2,
    `Faixa de ${config.topMaterial} (${apronT} mm); encaixada por dentro das cabeceiras laterais • c/ rasgos Pocket Hole p/ parafusar no tampo e nos cantos com cola PVA${sawApronNote}`
  );
  addSheetPart(
    'apron_side',
    'Cabeceira Lateral do Quadro (Esq. e Dir.)',
    'Quadro Estrutural',
    frameD,
    apronH,
    apronT,
    2,
    `Faixa de ${config.topMaterial} (${apronT} mm); fecha os cantos por fora das longarinas, c/ rasgos Pocket Hole p/ fixação oculta no tampo e serve de batente lateral externo para as pernas`
  );
  addLumberPart(
    'apron_center',
    'Travessa Divisória Central do Quadro',
    'Quadro Estrutural',
    innerFrameD,
    strH,
    strT,
    1,
    `Barrote ${strT}×${strH} mm (mesma bitola das travessas); divide o vão interno em 2 baias e evita empenamento`
  );

  // 3. Pernas Esquerda e Direita
  addLumberPart(
    'leg_left',
    'Perna Estrutural (Quadro Esquerdo)',
    'Pernas Esquerda',
    woodLegLength,
    legD,
    legW,
    2,
    `Comprimento já descontando ${caster.totalHeightMm} mm do rodízio ${config.casterSize} e ${hingeClearanceMm} mm de folga da dobradiça`
  );
  const stretcherCount = config.stretcherCount ?? 1;
  const railJointNote = `vão ${Math.round(legCrossRailLength)} mm + 2×${railJointPerEndMm} mm de encaixe nas pontas`;
  const railNotchDesc =
    stretcherCount === 2
      ? `2 cavas meia-madeira (${strT} × ${Math.round(railH / 2)} mm)`
      : `Cava central meia-madeira (${strT} × ${Math.round(railH / 2)} mm)`;
  addLumberPart(
    'leg_left_rail',
    'Sarrafo Inferior c/ Cava (Quadro Esquerdo)',
    'Pernas Esquerda',
    legCrossRailLength,
    railH,
    railT,
    1,
    `Fixado por parafusos embutidos por fora das 2 pernas a ${config.stretcherHeightFromFloorMm} mm do piso (sem encaixe fixo, p/ reajuste de serra) • ${railNotchDesc}`
  );
  const railPosLabel = 'Inferior';
  const railPosNote = 'na base (próximo aos rodízios / apoio da 2ª prateleira)';
  addLumberPart(
    'leg_left_top_rail',
    `Sarrafo ${railPosLabel} Interno (Quadro Esquerdo)`,
    'Pernas Esquerda',
    legCrossRailCutLength,
    railH,
    railT,
    1,
    `Mesmo sarrafo das travessas (${railT}×${railH} mm, ${railJointNote}), encaixado entre as 2 pernas ${railPosNote}`
  );

  addLumberPart(
    'leg_right',
    'Perna Estrutural (Quadro Direito)',
    'Pernas Direita',
    woodLegLength,
    legD,
    legW,
    2,
    `Comprimento já descontando ${caster.totalHeightMm} mm do rodízio ${config.casterSize} e ${hingeClearanceMm} mm de folga da dobradiça`
  );
  addLumberPart(
    'leg_right_rail',
    'Sarrafo Inferior c/ Cava (Quadro Direito)',
    'Pernas Direita',
    legCrossRailLength,
    railH,
    railT,
    1,
    `Fixado por parafusos embutidos por fora das 2 pernas a ${config.stretcherHeightFromFloorMm} mm do piso (sem encaixe fixo, p/ reajuste de serra) • ${railNotchDesc}`
  );
  addLumberPart(
    'leg_right_top_rail',
    `Sarrafo ${railPosLabel} Interno (Quadro Direito)`,
    'Pernas Direita',
    legCrossRailCutLength,
    railH,
    railT,
    1,
    `Mesmo sarrafo das travessas (${railT}×${railH} mm, ${railJointNote}), encaixado entre as 2 pernas ${railPosNote}`
  );

  if (config.flipCasters) {
    addLumberPart(
      'caster_flip_bar',
      'Barrote Articulado dos Rodízios Retráteis',
      'Pernas Esquerda',
      legFrameDepth,
      legD,
      legW,
      2,
      `1 barrote por lado na mesma bitola das pernas (${legW}×${legD} mm), alinhado até o final dos pés (${legFrameDepth} mm)`
    );
  }

  // 4. Travessa(s) Longitudinal(is) de Travamento (1 central ou 2 paralelas)
  const railJointLabelMap: Record<string, string> = {
    meia_madeira: 'cavas meia-madeira',
    mortise_tenon: 'encaixes Mortise e Tenon',
    dovetail: 'encaixes Dovetail',
    espiga: 'encaixes de Espiga',
    macho_femea: 'encaixes Macho e Fêmea'
  };
  const jointLabel = railJointLabelMap[config.railJointType ?? 'meia_madeira'] ?? 'cavas meia-madeira';
  addLumberPart(
    'stretcher_long',
    stretcherCount === 2
      ? 'Travessa Longitudinal Paralela'
      : 'Travessa Longitudinal Central',
    'Travessas de Travamento',
    stretcherLength,
    strH,
    strT,
    stretcherCount,
    stretcherCount === 2
      ? `2 barras paralelas com 2 ${jointLabel} (${railT} × ${Math.round(strH / 2)} mm) encaixadas nas travessas laterais; guardadas sobre o quadro estrutural`
      : `Barra única centralizada com 2 ${jointLabel} (${railT} × ${Math.round(strH / 2)} mm) encaixadas nas travessas laterais; guardada em cima do quadro estrutural`
  );

  // 5. Fixação na Parede
  const wallBackMode = config.wallBackMode ?? 'full';
  if (wallBackMode === 'strips') {
    const bottomStripH = wallLedgerH + 120;
    const topStripH = 220;
    addSheetPart(
      'wall_ledger_back_bottom',
      'Faixa Protetora de Parede (Inferior)',
      'Fixação na Parede',
      backPanelLengthMm,
      bottomStripH,
      backPanelThicknessMm,
      1,
      `Faixa de ${config.topMaterial} (${backPanelThicknessMm} mm) atrás do barrote inferior e da base do tampo fechado`
    );
    addSheetPart(
      'wall_ledger_back_top',
      'Faixa Protetora de Parede (Superior)',
      'Fixação na Parede',
      backPanelLengthMm,
      topStripH,
      backPanelThicknessMm,
      1,
      `Faixa de ${config.topMaterial} (${backPanelThicknessMm} mm) atrás da borda superior do tampo e dos trincos`
    );

    const orgMode = config.wallCenterOrganizer ?? 'none';
    const gapHMm = Math.round(backPanelHeightMm - bottomStripH - topStripH - 20);
    if (orgMode !== 'none' && gapHMm > 150) {
      if (orgMode === 'pegboard') {
        const pegTMm = Math.min(backPanelThicknessMm, 6);
        addSheetPart(
          'wall_pegboard',
          'Pegboard Perfurado de Parede',
          'Fixação na Parede',
          backPanelLengthMm,
          gapHMm,
          pegTMm,
          1,
          `Placa perfurada (furos Ø 6 mm / passo 32 mm) fixada na parede entre a faixa inferior e superior`,
          0,
          'Pegboard Perfurado'
        );
      } else if (orgMode === 'french_cleat') {
        const cleatH = 75;
        const cleatCount = Math.max(2, Math.floor((gapHMm - 40) / 160) + 1);
        addSheetPart(
          'wall_french_cleat',
          'Régua French Cleat (Mão Amiga 45°)',
          'Fixação na Parede',
          backPanelLengthMm,
          cleatH,
          backPanelThicknessMm,
          cleatCount,
          `${cleatCount} réguas horizontais chanfradas a 45° no topo para pendurar suportes e ferramentas na parede`
        );
      } else if (orgMode === 'solid') {
        addSheetPart(
          'wall_center_panel',
          'Placa Organizadora Central (Parede)',
          'Fixação na Parede',
          backPanelLengthMm,
          gapHMm,
          backPanelThicknessMm,
          1,
          `Placa lisa de ${config.topMaterial} (${backPanelThicknessMm} mm) fixada entre as faixas inferior e superior`
        );
      }
    }
  } else {
    addSheetPart(
      'wall_ledger_back',
      'Painel Protetor de Parede (Traseiro)',
      'Fixação na Parede',
      backPanelLengthMm,
      backPanelHeightMm,
      backPanelThicknessMm,
      1,
      `Chapa de ${config.topMaterial} (${backPanelThicknessMm} mm) limitada a 1 folha, encostada na parede para proteger contra o tampo fechado`
    );
  }
  addLumberPart(
    'wall_ledger',
    'Barrote de Apoio Inferior de Parede',
    'Fixação na Parede',
    wallLedgerLength,
    wallLedgerH,
    wallLedgerT,
    1,
    `Topo do barrote em ${wallLedgerHeightMm} mm do piso (descontados ${lipAboveLedgerMm} mm do batente frontal para alinhar o topo da fixação à base do tampo)`
  );
  addSheetPart(
    'wall_ledger_lip',
    'Sarrafo Batente Frontal (Parede)',
    'Fixação na Parede',
    wallLedgerLength,
    wallLedgerH + lipAboveLedgerMm,
    backPanelThicknessMm,
    2,
    `2 chapas de ${config.topMaterial} (${backPanelThicknessMm} mm cada = ${backPanelThicknessMm * 2} mm total) coladas/parafusadas na frente do barrote e sobressaindo ${lipAboveLedgerMm} mm acima`
  );
  addLumberPart(
    'wall_latch_block',
    'Calço de Madeira dos Trincos Superiores',
    'Fixação na Parede',
    110,
    railH,
    railT,
    2,
    `Retalho do mesmo sarrafo do barrote de parede (${railT}×${railH} mm, ${config.woodSpecies}), fixado na parede logo acima de ${wallLedgerHeightMm + config.tableDepthMm} mm para montar o trinco ferrolho 4"`
  );

  // 6. Prateleira Inferior Opcional
  if (config.includeLowerShelf) {
    const cleatDir = config.lowerShelfCleatDirection ?? 'transversal';
    const handleCutNote = config.includeBottomShelf
      ? ' • c/ 2 recortes retos (125×70 mm) p/ passagem dos puxadores inclinados da 2ª prateleira'
      : '';
    const wingnutNote = ' • c/ 4 furos Ø 8 mm p/ fixação com parafuso e borboleta nos barrotes';
    if (cleatDir === 'full') {
      const notchX = Math.round(legW / 2 + railT / 2 + 2);
      const notchZ = Math.round(legD + 2);
      addSheetPart(
        'lower_shelf',
        'Prateleira Inferior Completa (c/ Recorte nos Pés)',
        'Prateleira Inferior',
        lowerShelfLength,
        lowerShelfDepth,
        config.shelfThicknessMm,
        1,
        `Chapa inteira com 4 recortes nos cantos (${notchX} × ${notchZ} mm) para encaixar rente aos 4 pés${handleCutNote}${wingnutNote}`
      );
    } else {
      addSheetPart(
        'lower_shelf',
        'Prateleira Inferior Encaixável',
        'Prateleira Inferior',
        lowerShelfLength,
        lowerShelfDepth,
        config.shelfThicknessMm,
        1,
        `Apoiado sobre os sarrafos inferiores e travessa central • Encaixe ${cleatDir}${handleCutNote}${wingnutNote}`
      );
    }
  }

  // 6b. 2ª Prateleira na Base (Completa com recorte nos 4 pés)
  if (config.includeBottomShelf) {
    const bShelfLen = Math.max(300, Math.round(innerFrameL - 4));
    const bShelfDep = Math.max(200, Math.round(legFrameDepth - 4));
    const bShelfT = config.bottomShelfThicknessMm ?? config.shelfThicknessMm;
    const notchX = Math.round(legW + 4);
    const notchZ = Math.round(legD + 4);
    addSheetPart(
      'bottom_shelf',
      'Prateleira da Base Completa (c/ Recorte nos Pés)',
      'Prateleira Inferior',
      bShelfLen,
      bShelfDep,
      bShelfT,
      1,
      `Apoiada nos sarrafos inferiores da base com 4 recortes (${notchX} × ${notchZ} mm) para os pés • c/ 4 furos Ø 8 mm p/ parafuso e borboleta`
    );
  }

  // 6b. Apoio / Caixa Elevatória da Serra de Esquadria sobre a Prateleira Inferior (nivela mesa -95 mm rente ao tampo)
  if (config.includeMiterSaw && config.includeLowerShelf) {
    const pedT = config.shelfThicknessMm;
    const pedW = 600;
    const pedD = 560;
    const shelfTopBelowTopMm =
      config.workingHeightMm - config.stretcherHeightFromFloorMm - strH / 2 - config.shelfThicknessMm;
    const pedestalH = Math.max(pedT + 30, Math.round(shelfTopBelowTopMm - 95));
    const sideH = Math.max(20, pedestalH - pedT);
    const backW = pedW - 2 * pedT;
    const frontRailH = Math.min(55, Math.round(sideH * 0.4));

    addSheetPart(
      'miter_stand_top',
      'Base Superior do Apoio (Serra de Esquadria)',
      'Prateleira Inferior',
      pedW,
      pedD,
      pedT,
      1,
      `Tampo do pedestal apoiado sobre a prateleira inferior (altura total ${pedestalH} mm) para deixar a mesa da serra (-95 mm) rente ao tampo`
    );
    addSheetPart(
      'miter_stand_side',
      'Lateral do Apoio (Serra de Esquadria)',
      'Prateleira Inferior',
      pedD,
      sideH,
      pedT,
      2,
      `2 paredes laterais removíveis apoiadas sobre a prateleira inferior • c/ rasgos Pocket Hole internos p/ fixar na base superior`
    );
    addSheetPart(
      'miter_stand_back',
      'Painel Traseiro do Apoio (Serra de Esquadria)',
      'Prateleira Inferior',
      backW,
      sideH,
      pedT,
      1,
      `Travamento traseiro contra balanço lateral da caixa de apoio • c/ rasgos Pocket Hole p/ laterais e base superior`
    );
    addSheetPart(
      'miter_stand_front',
      'Reforço Frontal do Apoio (Serra de Esquadria)',
      'Prateleira Inferior',
      backW,
      frontRailH,
      pedT,
      1,
      `Travessa superior frontal sob a base de apoio mantendo o nicho frontal aberto • c/ rasgos Pocket Hole p/ laterais e base superior`
    );
  }

  // --- Ferragens e Insumos ---
  const hardware: HardwareItemSpec[] = [
    {
      id: 'hw_casters',
      name:
        config.casterSize === '2in'
          ? 'Rodízio Giratório 2" Colson com Freio (PU Laranja)'
          : `Rodízio Giratório ${config.casterSize.replace('in', '"')} com Trava`,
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
      name: 'Dobradiça Pesada de Aço 4" (montagem interna)',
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
    ...(config.includeTTrack
      ? [
        {
          id: 'hw_ttrack',
          name: 'Trilhos T-Track Alumínio Anodizado (19 × 9,5 mm)',
          category: 'Acessórios' as any,
          spec: `${
            config.tTrackLayout === 'zoned'
              ? 'Layout por Zona: trilho traseiro alinhado ao batente da esquadria + 2 transversais na tupia + frontal/direito na área livre'
              : (config.tTrackLayout ?? 'double_long') === 'l_shape'
                ? 'Trilhos com junção em quina 90° (longitudinal + transversal) fresados rente ao tampo'
                : '2 trilhos longitudinais paralelos fresados rente ao tampo'
          } • Cor: ${(config.tTrackColor ?? 'white') === 'blue'
              ? 'Azul Anodizado'
              : (config.tTrackColor ?? 'white') === 'red'
                ? 'Vermelho Anodizado'
                : 'Branco / Prata'
            }`,
          qty: 2,
          unit: 'br',
          unitWeightKg: 0.9,
          defaultUnitPriceBRL: 110
        },
        ...((config.tTrackLayout ?? 'double_long') === 'l_shape'
          ? [
            {
              id: 'hw_ttrack_corner',
              name: 'Conectores de Quina T-Track 100 mm (Corte Duplo 45°)',
              category: 'Acessórios' as any,
              spec: `Perfil 19 × 9,5 mm com ponta em V 45° para encaixe em quina encostado nos trilhos • Cor: ${(config.tTrackColor ?? 'white') === 'blue'
                ? 'Azul'
                : (config.tTrackColor ?? 'white') === 'red'
                  ? 'Vermelho'
                  : 'Branco/Prata'
                }`,
              qty: 4,
              unit: 'un',
              unitWeightKg: 0.05,
              defaultUnitPriceBRL: 35
            }
          ]
          : [])
      ]
      : []),
    ...(config.includeVise
      ? [
        {
          id: 'hw_vise',
          name: 'Morsa de Bancada Removível / Engate Rápido',
          category: 'Acessórios' as any,
          spec: 'Mordentes 300 mm c/ guias cromadas, manípulo e placa de engate rápido sob o tampo',
          qty: 1,
          unit: 'un',
          unitWeightKg: 6.5,
          defaultUnitPriceBRL: 420
        }
      ]
      : []),
    ...(config.includeTableSaw
      ? [
        {
          id: 'hw_table_saw',
          name: 'Serra Circular de Bancada Bosch GTS 254 (sem pés)',
          category: 'Equipamentos' as any,
          spec: '1800W • Disco 254 mm • Mesa 555 × 555 mm • Alt. sem suporte 340 mm • Removida ao dobrar na parede',
          qty: 1,
          unit: 'un',
          unitWeightKg: 19.6,
          defaultUnitPriceBRL: 2290
        }
      ]
      : []),
    ...(config.includeRouterTable
      ? [
        {
          id: 'hw_router_rt0700',
          name: 'Tupia Makita RT0700CX3 + Placa Elevatória 205 × 164 mm',
          category: 'Equipamentos' as any,
          spec: '710W • Corpo Ø 65 mm • Placa alumínio 205 × 164 × 5 mm + elevador 101 mm (2,8 kg)',
          qty: 1,
          unit: 'conj',
          unitWeightKg: 2.8,
          defaultUnitPriceBRL: 980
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
      spec: 'Fixação pesada do barrote de apoio e calços dos trincos na parede de alvenaria',
      qty: 8,
      unit: 'conj',
      unitWeightKg: 0.065,
      defaultUnitPriceBRL: 4.5
    },
    {
      id: 'hw_glue',
      name: 'Cola PVA Branca Extra para Madeira (500 g)',
      category: 'Acabamento & Cola',
      spec: config.doubleTop ? 'Colagem do tampo duplo e junções estruturais' : 'Junções estruturais do quadro e pernas',
      qty: config.doubleTop ? 2 : 1,
      unit: 'frasco',
      unitWeightKg: 0.5,
      defaultUnitPriceBRL: 28
    },
    {
      id: 'hw_finish',
      name: 'Seladora / Verniz PU Fosco para Madeira (900 ml)',
      category: 'Acabamento & Cola',
      spec: 'Proteção do tampo e estrutura contra umidade, óleo e desgaste',
      qty: 1,
      unit: 'lata',
      unitWeightKg: 0.9,
      defaultUnitPriceBRL: 68
    }
  ];

  // --- Pesos ---
  const topKg = parts
    .filter((p) => p.module === 'Tampo')
    .reduce((acc, p) => acc + p.totalWeightKg, 0);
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
        h.id === 'hw_vise'
    )
    .reduce((acc, h) => acc + h.qty * h.unitWeightKg, 0);

  const tableSawKg = config.includeTableSaw ? 19.6 : 0;
  const routerKg = config.includeRouterTable ? 2.8 : 0;
  const miterSawKg = config.includeMiterSaw ? 17.9 : 0;
  const wallMountedKg = round1(topKg + lumberKg + hardwareKg);
  const totalBenchKg = round1(wallMountedKg + shelfKg + tableSawKg + routerKg + miterSawKg);

  // --- Validações Geométricas ---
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

  // Validação de limite de 1 folha de Compensado Naval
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
        detail: `Usa 1 folha de ${config.topThicknessMm} mm + 1 folha de ${secondTopT} mm (espessura final ${effectiveTopT} mm).`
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

  const hasErrors = validations.some((v) => v.severity === 'error');
  const hasWarnings = validations.some((v) => v.severity === 'warning');

  return {
    config,
    dims,
    parts,
    hardware,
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
    hasErrors,
    hasWarnings
  };
}
