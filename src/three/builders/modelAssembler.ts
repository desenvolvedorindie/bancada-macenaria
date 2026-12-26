import type { SceneBuildContext } from './sceneBuildTypes';
import { computeOverhangsMm, computeWallLatchOffsetMm } from '../../utils/engine/dimensions';
import { computeTopLayoutData } from './topLayoutComputed';
import { buildTopPanelSection } from './topPanelBuilder';
import { buildTopTTracksSection } from './topTTracksBuilder';
import { buildTopEquipmentSection } from './topEquipmentBuilder';
import { buildMiterSawAndStandSection } from './miterStandBuilder';
import { buildViseSection } from './viseBuilder';
import { buildApronSection } from './apronBuilder';
import { buildLegsSection } from './legsBuilder';
import { buildStretchersSection } from './stretchersBuilder';
import { buildShelvesSection } from './shelfBuilder';
import { buildWallMountSection } from './wallMountBuilder';

export function assembleWorkbenchModel(ctx: SceneBuildContext) {
  const { config, dims } = ctx.model;

  const D = config.tableDepthMm / 1000;
  const frameL = dims.frameL / 1000;
  const frameD = dims.frameD / 1000;
  const apronT = dims.apronT / 1000;
  const legW = dims.legW / 1000;
  const legD = dims.legD / 1000;
  const woodLegL = dims.woodLegLength / 1000;
  const legFrameD = dims.legFrameDepth / 1000;
  const legCrossL = dims.legCrossRailLength / 1000;
  const railT = dims.railT / 1000;
  const railH = dims.railH / 1000;
  const strT = dims.strT / 1000;
  const strH = dims.strH / 1000;
  const strL = dims.stretcherLength / 1000;
  const casterH = dims.casterHeightMm / 1000;
  const casterDia = dims.casterWheelDiaMm / 1000;
  const casterPlate = dims.casterPlateMm / 1000;
  const wallY = dims.wallLedgerHeightMm / 1000;
  const wallLedgerL = dims.wallLedgerLength / 1000;
  const wallLedgerT = dims.wallLedgerT / 1000;
  const wallLedgerH = dims.wallLedgerH / 1000;

  const ovData = computeOverhangsMm(config, dims.wallLedgerH);
  const ovM = ovData.backOv / 1000;
  const frameOffsetZ = ovData.frameOffsetZMm / 1000;
  const hingeAbsX = frameL / 2 - apronT - legW;

  const wallLatchOffsetM = computeWallLatchOffsetMm(config, dims) / 1000;

  // 1. Tampo, T-Tracks, Equipamentos, Serra de Esquadria e Morsa
  const layout = computeTopLayoutData(ctx.model);
  buildTopPanelSection(ctx, layout);
  buildTopTTracksSection(ctx, layout);
  buildTopEquipmentSection(ctx, layout);
  buildMiterSawAndStandSection(ctx, layout);
  buildViseSection(ctx, layout);

  // 2. Quadro Estrutural
  buildApronSection(ctx, layout);

  // 3. Quadros de Pernas
  buildLegsSection(ctx, {
    frameL,
    frameOffsetZ,
    apronT,
    legW,
    legD,
    legFrameD,
    legCrossL,
    woodLegL,
    railT,
    railH,
    strT,
    casterDia,
    casterH,
    casterPlate
  });

  // 4. Travessas
  buildStretchersSection(ctx, {
    hingeAbsX,
    legW,
    legCrossL,
    railT,
    strL,
    strT,
    strH
  });

  // 5. Prateleiras Inferiores
  buildShelvesSection(ctx, {
    frameL,
    frameD,
    frameOffsetZ,
    apronT,
    legW,
    legFrameD,
    legCrossL,
    railH,
    strT,
    strH,
    hasSawCutout: layout.hasSawCutout,
    sawCenterX: layout.sawCenterX,
    sawCenterZ: layout.sawCenterZ,
    hasMiterCutout: layout.hasMiterCutout,
    miterRotDeg: layout.miterRotDeg,
    miterRotRad: layout.miterRotRad,
    miterIsRot90: layout.miterIsRot90,
    miterOpenBack: layout.miterOpenBack,
    miterOpenFront: layout.miterOpenFront,
    miterOpenLeft: layout.miterOpenLeft,
    miterOpenRight: layout.miterOpenRight,
    miterCenterX: layout.miterCenterX,
    miterCenterZ: layout.miterCenterZ
  });

  // 6. Fixação na Parede
  buildWallMountSection(ctx, {
    D,
    ovM,
    railT,
    railH,
    wallY,
    wallLedgerL,
    wallLedgerT,
    wallLedgerH,
    wallLatchOffsetM
  });
}
