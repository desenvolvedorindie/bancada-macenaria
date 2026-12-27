import { WorkbenchConfig } from '../../types/workbench';
import { computeMiterCutoutBoundsMm } from '../optimizer/miterBounds';
import { DerivedEngineContext, getWallCenterGapHMm, getWallStripLayoutMm, PartHelpers } from './dimensions';

export function appendLegsWallAndShelfParts(
  config: WorkbenchConfig,
  ctx: DerivedEngineContext,
  { addSheetPart, addLumberPart }: PartHelpers
): void {
  const { dims, caster, hingeClearanceMm, railJointPerEndMm, lipAboveLedgerMm, isBackOnlyOverhang } = ctx;
  const {
    frameL,
    frameD,
    apronT,
    innerFrameL,
    legW,
    legD,
    railT,
    railH,
    strT,
    strH,
    woodLegLength,
    legFrameDepth,
    legCrossRailLength,
    stretcherLength,
    wallLedgerHeightMm,
    lowerShelfLength,
    lowerShelfDepth,
    wallLedgerLength,
    wallLedgerT,
    wallLedgerH,
    backPanelLengthMm,
    backPanelHeightMm,
    backPanelThicknessMm
  } = dims;

  const jointType = config.railJointType ?? 'meia_madeira';
  const endJointCutoutMm3 = (jLen: number, t: number, h: number) => {
    if (jointType === 'meia_madeira') return jLen * t * (h / 2);
    if (jointType === 'dovetail') return jLen * t * h * 0.35;
    if (jointType === 'macho_femea') return jLen * t * h * 0.5;
    return jLen * t * h * 0.55;
  };
  const mortisePocketCutoutMm3 = (jLen: number, t: number, h: number) => {
    if (jointType === 'meia_madeira') return jLen * t * (h / 2);
    if (jointType === 'dovetail') return jLen * t * h * 0.35;
    if (jointType === 'macho_femea') return jLen * t * h * 0.5;
    return jLen * t * h * 0.45;
  };

  const legBoltHolesMm3 =
    2 * (Math.PI * 6.5 * 6.5 * 12 + Math.PI * 2.8 * 2.8 * Math.max(0, legW - 12));
  const legCasterHolesMm3 = !config.flipCasters ? 4 * Math.PI * 3 * 3 * 30 : 0;
  const legMortiseMm3 = mortisePocketCutoutMm3(
    Math.min(railJointPerEndMm, legW * 0.65),
    railT,
    railH
  );
  const legCutoutMm3 = legBoltHolesMm3 + legCasterHolesMm3 + legMortiseMm3;

  addLumberPart(
    'leg_left',
    'Perna Estrutural (Quadro Esquerdo)',
    'Pernas Esquerda',
    woodLegLength,
    legD,
    legW,
    2,
    `Comprimento já descontando ${caster.totalHeightMm} mm do rodízio ${config.casterSize} e ${hingeClearanceMm} mm de folga da dobradiça`,
    legCutoutMm3
  );
  const stretcherCount = config.stretcherCount ?? 1;
  const shelfRailCutoutMm3 =
    stretcherCount * strT * railT * (railH / 2) + 2 * Math.PI * 4 * 4 * railT;
  const baseRailCutoutMm3 =
    2 * endJointCutoutMm3(railJointPerEndMm, railT, railH) +
    (config.includeLowerShelf && config.includeBottomShelf ? 2 * Math.PI * 4 * 4 * railH : 0);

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
    `Fixado por parafusos embutidos por fora das 2 pernas a ${config.stretcherHeightFromFloorMm} mm do piso (sem encaixe fixo, p/ reajuste de serra) • ${railNotchDesc}`,
    shelfRailCutoutMm3
  );
  const railPosLabel = 'Inferior';
  const railPosNote = 'na base (próximo aos rodízios / apoio da 2ª prateleira)';
  addLumberPart(
    'leg_left_top_rail',
    `Sarrafo ${railPosLabel} Interno (Quadro Esquerdo)`,
    'Pernas Esquerda',
    legCrossRailLength,
    railH,
    railT,
    1,
    `Mesmo sarrafo das travessas (${railT}×${railH} mm, ${railJointNote}), encaixado entre as 2 pernas ${railPosNote}`,
    baseRailCutoutMm3
  );

  addLumberPart(
    'leg_right',
    'Perna Estrutural (Quadro Direito)',
    'Pernas Direita',
    woodLegLength,
    legD,
    legW,
    2,
    `Comprimento já descontando ${caster.totalHeightMm} mm do rodízio ${config.casterSize} e ${hingeClearanceMm} mm de folga da dobradiça`,
    legCutoutMm3
  );
  addLumberPart(
    'leg_right_rail',
    'Sarrafo Inferior c/ Cava (Quadro Direito)',
    'Pernas Direita',
    legCrossRailLength,
    railH,
    railT,
    1,
    `Fixado por parafusos embutidos por fora das 2 pernas a ${config.stretcherHeightFromFloorMm} mm do piso (sem encaixe fixo, p/ reajuste de serra) • ${railNotchDesc}`,
    shelfRailCutoutMm3
  );
  addLumberPart(
    'leg_right_top_rail',
    `Sarrafo ${railPosLabel} Interno (Quadro Direito)`,
    'Pernas Direita',
    legCrossRailLength,
    railH,
    railT,
    1,
    `Mesmo sarrafo das travessas (${railT}×${railH} mm, ${railJointNote}), encaixado entre as 2 pernas ${railPosNote}`,
    baseRailCutoutMm3
  );

  if (config.flipCasters) {
    const flipBarCutoutMm3 =
      8 * Math.PI * 3 * 3 * 35 + 4 * Math.PI * 2.5 * 2.5 * 30;
    addLumberPart(
      'caster_flip_bar',
      'Barrote Articulado dos Rodízios Retráteis',
      'Pernas Esquerda',
      legFrameDepth,
      legD,
      legW,
      2,
      `1 barrote por lado na mesma bitola das pernas (${legW}×${legD} mm), alinhado até o final dos pés (${legFrameDepth} mm)`,
      flipBarCutoutMm3
    );
  }

  const railJointLabelMap: Record<string, string> = {
    meia_madeira: 'cavas meia-madeira',
    mortise_tenon: 'encaixes Mortise e Tenon',
    dovetail: 'encaixes Dovetail',
    espiga: 'encaixes de Espiga',
    macho_femea: 'encaixes Macho e Fêmea'
  };
  const jointLabel = railJointLabelMap[config.railJointType ?? 'meia_madeira'] ?? 'cavas meia-madeira';
  const stretcherCutoutMm3 =
    2 * endJointCutoutMm3(railT, strT, strH) +
    (config.includeLowerShelf ? 2 * Math.PI * 4 * 4 * strH : 0);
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
      : `Barra única centralizada com 2 ${jointLabel} (${railT} × ${Math.round(strH / 2)} mm) encaixadas nas travessas laterais; guardada em cima do quadro estrutural`,
    stretcherCutoutMm3
  );

  const wallBackMode = config.wallBackMode ?? 'full';
  const isPlywoodWall = (config.wallStripMaterialMode ?? 'lumber') === 'plywood';
  if (wallBackMode === 'strips') {
    const { bottomStripH, topStripH } = getWallStripLayoutMm(config);
    const addStripPart = isPlywoodWall ? addSheetPart : addLumberPart;
    const stripThickMm = isPlywoodWall ? backPanelThicknessMm : 20;
    const stripMatDesc = isPlywoodWall
      ? `${config.topMaterial} (${backPanelThicknessMm} mm)`
      : `Tábua de ${config.woodSpecies} (2 × 20 cm × 3 m, esp. 20 mm)`;
    addStripPart(
      'wall_ledger_back_bottom',
      'Faixa Protetora de Parede (Inferior)',
      'Fixação na Parede',
      backPanelLengthMm,
      bottomStripH,
      stripThickMm,
      1,
      `${stripMatDesc} atrás do barrote inferior e da base do tampo fechado`
    );
    addStripPart(
      'wall_ledger_back_top',
      'Faixa Protetora de Parede (Superior)',
      'Fixação na Parede',
      backPanelLengthMm,
      topStripH,
      stripThickMm,
      1,
      `${stripMatDesc} atrás da borda superior do tampo e dos trincos`
    );

    const orgMode = config.wallCenterOrganizer ?? 'none';
    const gapHMm = getWallCenterGapHMm(config, dims);
    if (orgMode !== 'none' && gapHMm > 150) {
      if (orgMode === 'french_cleat') {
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
  const wallLedgerCutoutMm3 =
    2 * (25 * 25 * (1 - Math.PI / 4)) * wallLedgerT +
    6 * Math.PI * 6 * 6 * wallLedgerT;
  addLumberPart(
    'wall_ledger',
    'Barrote de Apoio Inferior de Parede',
    'Fixação na Parede',
    wallLedgerLength,
    wallLedgerH,
    wallLedgerT,
    1,
    `Topo do barrote em ${wallLedgerHeightMm} mm do piso (descontados ${lipAboveLedgerMm} mm do batente frontal para alinhar o topo da fixação à base do tampo)`,
    wallLedgerCutoutMm3
  );
  const lipThickMm = isPlywoodWall ? backPanelThicknessMm : 20;
  const lipROuterMm = Math.round(Math.min(12, lipThickMm * 0.6, Math.max(4, lipAboveLedgerMm * 0.65)));
  const lipRInnerMm = Math.round(Math.min(4, lipThickMm * 0.25, Math.max(2, lipAboveLedgerMm * 0.25)));
  const addLipPart = isPlywoodWall ? addSheetPart : addLumberPart;
  addLipPart(
    'wall_ledger_lip',
    'Sarrafo Batente Frontal (Parede)',
    'Fixação na Parede',
    wallLedgerLength,
    wallLedgerH + lipAboveLedgerMm,
    lipThickMm,
    1,
    `${
      isPlywoodWall
        ? `${config.topMaterial} (${lipThickMm} mm)`
        : `Tábua de ${config.woodSpecies} (2 × ${Math.round((wallLedgerH + lipAboveLedgerMm) / 10)} cm × 3 m, esp. 20 mm)`
    } com largura de ${wallLedgerH + lipAboveLedgerMm} mm para comportar a beirada de ${lipAboveLedgerMm} mm • Topo assimétrico: R${lipROuterMm} mm na frente (giro suave do tampo) e R${lipRInnerMm} mm interno (trava do canal)`
  );
  addLumberPart(
    'wall_latch_block',
    'Calço de Madeira dos Trincos Superiores',
    'Fixação na Parede',
    160,
    railH,
    railT,
    2,
    `Retalho do mesmo sarrafo do barrote de parede (${railT}×${railH} mm, ${config.woodSpecies}), alongado para 160 mm com furo escareado superior (Ø24/12 mm) acima do ferrolho para prender junto com a faixa protetora na parede`,
    4 * Math.PI * 2.5 * 2.5 * 25 + Math.PI * 6 * 6 * railT
  );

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

  if (config.includeMiterSaw && config.includeLowerShelf) {
    const pedT = config.shelfThicknessMm;
    const mbEng = computeMiterCutoutBoundsMm(config, dims);
    const miterRotRad = mbEng.rotRad;
    const miterIsRot90 = mbEng.isRot90;
    const miterOpenBack = mbEng.openBack;
    const miterOpenFront = mbEng.openFront;
    const miterOpenLeft = mbEng.openLeft;
    const miterOpenRight = mbEng.openRight;
    const miterCenterX = mbEng.miterCenterX;
    const miterCenterZ = mbEng.miterCenterZ;

    const frameOffsetZ = isBackOnlyOverhang ? config.overhangMm / 2 : 0;
    const rawHalfW = miterIsRot90 ? 170 : 250;
    const rawHalfD = miterIsRot90 ? 250 : 170;
    const pedCenterX = miterCenterX - Math.sin(miterRotRad) * 30;
    const pedCenterZ = miterCenterZ - Math.cos(miterRotRad) * 30;
    const minBoundX = -frameL / 2 + apronT;
    const maxBoundX = frameL / 2 - apronT;
    const minBoundZ = frameOffsetZ - (frameD / 2 - apronT);
    const maxBoundZ = frameOffsetZ + (frameD / 2 - apronT);
    const snapThresh = 45;
    let standX0 = Math.max(minBoundX, pedCenterX - rawHalfW);
    let standX1 = Math.min(maxBoundX, pedCenterX + rawHalfW);
    let standZ0 = Math.max(minBoundZ, pedCenterZ - rawHalfD);
    let standZ1 = Math.min(maxBoundZ, pedCenterZ + rawHalfD);
    if (miterOpenLeft || standX0 - minBoundX < snapThresh) standX0 = minBoundX;
    if (miterOpenRight || maxBoundX - standX1 < snapThresh) standX1 = maxBoundX;
    if (miterOpenBack || standZ0 - minBoundZ < snapThresh) standZ0 = minBoundZ;
    if (miterOpenFront || maxBoundZ - standZ1 < snapThresh) standZ1 = maxBoundZ;

    const spanX = Math.max(120, standX1 - standX0);
    const spanZ = Math.max(120, standZ1 - standZ0);
    const pedW = Math.round(miterIsRot90 ? spanZ : spanX);
    const pedD = Math.round(miterIsRot90 ? spanX : spanZ);
    const bottomCleatD = Math.round(Math.min(80, pedD * 0.25));

    const shelfTopBelowTopMm =
      config.workingHeightMm - config.stretcherHeightFromFloorMm - strH / 2 - config.shelfThicknessMm;
    const pedestalH = Math.max(pedT + 30, Math.round(shelfTopBelowTopMm - 100));
    const sideH = Math.max(20, pedestalH - pedT);
    const backW = Math.max(60, pedW - 2 * pedT);
    const frontRailH = Math.min(55, Math.round(sideH * 0.4));

    addSheetPart(
      'miter_stand_top',
      'Base Superior do Apoio (Serra de Esquadria)',
      'Prateleira Inferior',
      pedW,
      pedD,
      pedT,
      1,
      `Tampo do pedestal apoiado sobre a prateleira inferior (altura total ${pedestalH} mm) no nível rebaixado (-100 mm)`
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
      `Travessa superior frontal sob a base de apoio mantendo o nicho frontal aberto • c/ 3 rasgos Pocket Hole e 2 furos Ø 8 mm p/ prender na longarina com porca borboleta`
    );
    addSheetPart(
      'miter_stand_bottom_front',
      'Base Frontal Rebaixada do Apoio (Serra de Esquadria)',
      'Prateleira Inferior',
      backW,
      bottomCleatD,
      pedT,
      1,
      `Base inferior rebaixada na frente do apoio • c/ 2 rasgos Pocket Hole p/ laterais e 2 furos Ø 8 mm passantes p/ prender a caixa na prateleira com parafuso e porca borboleta`
    );

    const coverD = Math.max(120, Math.round(mbEng.mCutMaxZ - mbEng.mCutMinZ - 6));
    const coverBottomW = Math.round(spanX);
    const coverBottomD = Math.round(spanZ);
    const coverRiserH = Math.max(15, 100 - dims.effectiveTopT - pedT);
    const coverRiserL = Math.max(100, Math.min(coverBottomD - 4, coverD - 20));
    addSheetPart(
      'miter_cover_bottom',
      'Base Inferior do Fechamento (Serra de Esquadria)',
      'Prateleira Inferior',
      coverBottomW,
      coverBottomD,
      pedT,
      1,
      `Base apoiada e parafusável sobre o apoio da serra de esquadria (${pedW} × ${pedD} mm)`
    );
    addSheetPart(
      'miter_cover_riser',
      'Lateral da Base de Fechamento (Serra de Esquadria)',
      'Prateleira Inferior',
      coverRiserL,
      coverRiserH,
      pedT,
      2,
      `2 laterais entre a base inferior do fechamento e o recorte reaproveitado do tampo (${dims.effectiveTopT} mm)`
    );
  }

  if (config.includeTableSaw && config.includeLowerShelf && config.tableLengthMm >= 1100 && config.tableDepthMm >= 800) {
    const pedT = config.shelfThicknessMm;
    const shelfTopBelowTopMm =
      config.workingHeightMm - config.stretcherHeightFromFloorMm - strH / 2 - config.shelfThicknessMm;
    const sawRiserH = Math.max(20, Math.round(shelfTopBelowTopMm - dims.effectiveTopT - pedT));
    addSheetPart(
      'saw_cover_bottom',
      'Base Inferior do Fechamento (Serra de Bancada)',
      'Prateleira Inferior',
      540,
      520,
      pedT,
      1,
      'Base apoiada e parafusável sobre a prateleira inferior no nicho da Bosch GTS 254'
    );
    addSheetPart(
      'saw_cover_riser',
      'Lateral da Base de Fechamento (Serra de Bancada)',
      'Prateleira Inferior',
      500,
      sawRiserH,
      pedT,
      2,
      `2 laterais entre a base inferior do fechamento e o recorte reaproveitado do tampo (${dims.effectiveTopT} mm)`
    );
  }
}
