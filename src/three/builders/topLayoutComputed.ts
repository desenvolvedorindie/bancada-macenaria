import type { BenchGeometryModel } from '../../types/workbench';
import { computeCenterRibXsMm, computeMiterCutoutBoundsMm } from '../../utils/routerOptimizer';
import { computeDogHoleGridMm, computeOverhangsMm, getDogHoleSpacingMm } from '../../utils/engine/dimensions';

export interface TopLayoutData {
  L: number;
  D: number;
  apronT: number;
  innerFrameD: number;
  ovM: number;
  frontOvM: number;
  sideOvM: number;
  isBackOnlyOverhang: boolean;

  hasSawCutout: boolean;
  sawCenterX: number;
  sawCenterZ: number;
  cutCenterX: number;
  cutMinX: number;
  cutMaxX: number;
  cutMinZ: number;
  cutMaxZ: number;

  hasRouterCutout: boolean;
  isFnicelC8: boolean;
  routerRotDeg: number;
  routerCenterX: number;
  routerCenterZ: number;
  routerPlateW: number;
  routerPlateD: number;
  routerThroughW: number;
  routerThroughD: number;
  routerRecessDepth: number;
  rMinX: number;
  rMaxX: number;
  rMinZ: number;
  rMaxZ: number;
  rHoleMinX: number;
  rHoleMaxX: number;
  rHoleMinZ: number;
  rHoleMaxZ: number;

  hasMiterCutout: boolean;
  miterRotDeg: number;
  miterRotRad: number;
  miterIsRot90: boolean;
  miterCutW: number;
  miterCutD: number;
  mCutCenterX: number;
  mCutCenterZ: number;
  mCutMinX: number;
  mCutMaxX: number;
  mCutMinZ: number;
  mCutMaxZ: number;
  miterOpenBack: boolean;
  miterOpenFront: boolean;
  miterOpenLeft: boolean;
  miterOpenRight: boolean;
  miterAnyEdgeOpen: boolean;
  miterCenterX: number;
  miterCenterZ: number;

  countX: number;
  countZ: number;
  startX: number;
  startZ: number;
  lastZ: number;

  tTrackLayout: string;
  isZoned: boolean;
  isLShape: boolean;
  cornerLen: number;
  cornerGap: number;
  tTrackBackZ: number;
  tTrackMidZ: number;
  tTrackFrontZ: number;
  hasFrontLine: boolean;
  transLeftX: number;
  transRightX: number;
  tTrackLeftBound: number;
  tTrackRightBound: number;

  zonedTransTracks: Array<{ x: number; z0: number; z1: number; label: string; module: string }>;
  filterTrackX: (zPos: number, baseIntervals: Array<[number, number]>) => Array<[number, number]>;
  filterTrackZ: (xPos: number, baseIntervals: Array<[number, number]>) => Array<[number, number]>;
  dogHolePoints: Array<{ x: number; z: number; r: number }>;
  miterCoverDogHolePoints: Array<{ x: number; z: number; r: number }>;
  sawCoverDogHolePoints: Array<{ x: number; z: number; r: number }>;
}

export function computeTopLayoutData(model: BenchGeometryModel): TopLayoutData {
  const { config, dims } = model;
  const L = config.tableLengthMm / 1000;
  const D = config.tableDepthMm / 1000;
  const frameL = dims.frameL / 1000;
  const frameD = dims.frameD / 1000;
  const apronT = dims.apronT / 1000;
  const innerFrameD = dims.innerFrameD / 1000;
  const legW = dims.legW / 1000;

  const sawCutAlongX = 0.69;
  const sawCutAlongZ = 0.69;
  const hingeAbsXTop = frameL / 2 - apronT - legW;
  const sawMaxInnerHalfX = Math.max(sawCutAlongX / 2, hingeAbsXTop);
  const sawTotalSpanX = sawMaxInnerHalfX * 2;
  const maxInnerHalfX = Math.max(sawCutAlongX / 2, hingeAbsXTop - 0.055);
  const totalSpanX = maxInnerHalfX * 2;

  const ovData = computeOverhangsMm(config, dims.wallLedgerH);
  const isBackOnlyOverhang = ovData.isBackOnly;
  const ovM = ovData.backOv / 1000;
  const frameOffsetZ = ovData.frameOffsetZMm / 1000;
  const frontOvM = ovData.frontOv / 1000;
  const sideOvM = ovData.sideOv / 1000;

  const hasSawCutout =
    Boolean(config.includeTableSaw) &&
    sawTotalSpanX >= sawCutAlongX &&
    innerFrameD >= sawCutAlongZ - (frontOvM + apronT);

  const maxSawTravelM = Math.max(0, sawTotalSpanX - sawCutAlongX);
  const sawTravelM =
    config.tableSawOffsetMm !== undefined
      ? Math.max(0, Math.min(maxSawTravelM, config.tableSawOffsetMm / 1000))
      : maxSawTravelM;
  const cutCenterX = -sawMaxInnerHalfX + sawCutAlongX / 2 + sawTravelM;
  const sawCenterX = cutCenterX + 0.016;
  const sawCenterZ = D / 2 - 0.4125;
  const cutMinX = cutCenterX - sawCutAlongX / 2;
  const cutMaxX = cutCenterX + sawCutAlongX / 2;
  const cutMinZ = D / 2 - sawCutAlongZ;
  const cutMaxZ = D / 2;

  const isFnicelC8 = (config.routerKitId ?? 'plate_205x164') !== 'plate_205x164';
  const routerRotDeg = config.routerRotationDeg ?? 0;
  const routerIsRot90 = routerRotDeg === 90 || routerRotDeg === 270;
  const baseRouterW = isFnicelC8 ? 0.24 : 0.205;
  const baseRouterD = isFnicelC8 ? 0.2 : 0.164;
  const routerPlateW = routerIsRot90 ? baseRouterD : baseRouterW;
  const routerPlateD = routerIsRot90 ? baseRouterW : baseRouterD;
  const baseThroughW = isFnicelC8 ? 0.17 : 0.136;
  const baseThroughD = isFnicelC8 ? 0.14 : 0.136;
  const routerThroughW = routerIsRot90 ? baseThroughD : baseThroughW;
  const routerThroughD = routerIsRot90 ? baseThroughW : baseThroughD;
  const routerRecessDepth = 0.005;

  const maxRouterX = Math.max(0, maxInnerHalfX * 2 - routerPlateW);
  const routerTravelX =
    config.routerOffsetXMm !== undefined
      ? Math.max(0, Math.min(maxRouterX, config.routerOffsetXMm / 1000))
      : maxRouterX * 0.15;
  const routerCenterX = -maxInnerHalfX + routerPlateW / 2 + routerTravelX;

  const maxRouterZ = Math.max(0, innerFrameD - routerPlateD - 0.02);
  const routerTravelZ =
    config.routerOffsetZMm !== undefined
      ? Math.max(0, Math.min(maxRouterZ, config.routerOffsetZMm / 1000))
      : maxRouterZ * 0.5;
  const routerCenterZ = -(innerFrameD / 2 - 0.01) + routerPlateD / 2 + routerTravelZ + frameOffsetZ;

  const rMinX = routerCenterX - routerPlateW / 2;
  const rMaxX = routerCenterX + routerPlateW / 2;
  const rMinZ = routerCenterZ - routerPlateD / 2;
  const rMaxZ = routerCenterZ + routerPlateD / 2;
  const rHoleMinX = routerCenterX - routerThroughW / 2;
  const rHoleMaxX = routerCenterX + routerThroughW / 2;
  const rHoleMinZ = routerCenterZ - routerThroughD / 2;
  const rHoleMaxZ = routerCenterZ + routerThroughD / 2;
  const hasRouterCutout =
    Boolean(config.includeRouterTable) &&
    totalSpanX >= routerPlateW &&
    innerFrameD >= routerPlateD + 0.02;

  const miterBounds = computeMiterCutoutBoundsMm(config, dims);
  const miterRotDeg = miterBounds.rotDeg;
  const miterRotRad = miterBounds.rotRad;
  const miterIsRot90 = miterBounds.isRot90;
  const miterCutW = miterBounds.cutW / 1000;
  const miterCutD = miterBounds.cutD / 1000;
  const hasMiterCutout = miterBounds.hasMiter;
  const mCutCenterX = miterBounds.mCutCX / 1000;
  const mCutCenterZ = miterBounds.mCutCZ / 1000;
  const mCutMinX = miterBounds.mCutMinX / 1000;
  const mCutMaxX = miterBounds.mCutMaxX / 1000;
  const mCutMinZ = miterBounds.mCutMinZ / 1000;
  const mCutMaxZ = miterBounds.mCutMaxZ / 1000;
  const miterOpenBack = miterBounds.openBack;
  const miterOpenFront = miterBounds.openFront;
  const miterOpenLeft = miterBounds.openLeft;
  const miterOpenRight = miterBounds.openRight;
  const miterAnyEdgeOpen = miterOpenBack || miterOpenFront || miterOpenLeft || miterOpenRight;
  const miterCenterX = miterBounds.miterCenterX / 1000;
  const miterCenterZ = miterBounds.miterCenterZ / 1000;

  const dogGrid = computeDogHoleGridMm(config, dims, ovData.frameOffsetZMm);
  const dogHoleR = dogGrid.rDog / 1000;
  const spacing = dogGrid.spacing / 1000;
  const countX = dogGrid.countX;
  const countZ = dogGrid.countZ;
  const startX = dogGrid.startXMm / 1000;
  const startZ = dogGrid.startZMm / 1000;
  const lastZ = dogGrid.lastZMm / 1000;

  const tTrackLayout = config.tTrackLayout ?? 'double_long';
  const isZoned = tTrackLayout === 'zoned';
  const defaultBackZ = countZ >= 2 ? startZ + spacing * 0.5 : -D / 2 + ovM + apronT + 0.065;
  const tTrackBackZ = defaultBackZ;
  const miterVerticalFenceX =
    isZoned && hasMiterCutout && miterIsRot90
      ? miterRotDeg === 270
        ? -(-startX - spacing * 0.5)
        : -startX - spacing * 0.5
      : null;

  let tTrackMidZ = countZ >= 2 ? lastZ - spacing * 0.5 : D / 2 - frontOvM - apronT - 0.065;
  if (hasSawCutout) {
    tTrackMidZ = D / 2 - 0.51;
  }

  const transRightX = countX >= 2 ? -startX - spacing * 0.5 : L / 2 - sideOvM - apronT - 0.065;
  const transLeftX = -transRightX;
  const cornerLen = 0.1;
  const cornerGap = 0;
  const isLShape = tTrackLayout === 'l_shape' && countX >= 2;
  const tTrackLeftBound = isLShape ? transLeftX + 0.0095 : -L / 2;
  const tTrackRightBound = isLShape ? transRightX - 0.0095 : L / 2;
  const tTrackFrontZ = countZ >= 2 ? lastZ - spacing * 0.5 : D / 2 - frontOvM - apronT - 0.065;
  const hasFrontLine =
    Boolean(config.includeTTrack) &&
    !(tTrackLayout === 'double_long' && Math.abs(tTrackFrontZ - tTrackMidZ) < 0.04);

  const tTrackTransZ0 = isLShape ? tTrackBackZ + cornerLen + cornerGap : tTrackBackZ + 0.045;
  const tTrackTransZ1 = Math.max(
    tTrackTransZ0 + 0.2,
    hasFrontLine
      ? tTrackFrontZ - cornerLen - cornerGap
      : countZ >= 2
        ? lastZ - 0.02
        : D / 2 - frontOvM - apronT - 0.06
  );

  const zonedTransTracks: Array<{ x: number; z0: number; z1: number; label: string; module: string }> = [];
  if (isZoned) {
    if (hasRouterCutout) {
      const snapLeftMid = (limitX: number) => {
        if (!config.includeDogHoles || countX < 2) return limitX;
        const k = Math.floor((limitX - startX) / spacing - 0.5);
        return startX + (k + 0.5) * spacing;
      };
      const snapRightMid = (limitX: number) => {
        if (!config.includeDogHoles || countX < 2) return limitX;
        const k = Math.ceil((limitX - startX) / spacing - 0.5);
        return startX + (k + 0.5) * spacing;
      };
      const fenceOffsetM = isFnicelC8 ? 0.062 : 0.068;
      const routerIsRot90 = routerRotDeg === 90 || routerRotDeg === 270;
      const rLeft = routerIsRot90 && routerRotDeg === 90
        ? routerCenterX - fenceOffsetM
        : Math.max(-L / 2 + ovM + apronT + 0.05, snapLeftMid(rMinX - 0.045));
      const rRight = routerIsRot90 && routerRotDeg === 270
        ? routerCenterX + fenceOffsetM
        : hasSawCutout && cutMinX > rMaxX + 0.05 && cutMinX - rMaxX <= 0.28
          ? (rMaxX + cutMinX) / 2
          : Math.min(L / 2 - ovM - apronT - 0.05, snapRightMid(rMaxX + 0.045));
      const showBack = !hasMiterCutout || !miterIsRot90;
      const zBreaks: number[] = [];
      if (showBack) zBreaks.push(tTrackBackZ);
      if (hasFrontLine) zBreaks.push(tTrackFrontZ);
      zBreaks.sort((a, b) => a - b);
      const routerSegments: Array<[number, number]> = [];
      let curZ = -D / 2;
      for (const zb of zBreaks) {
        if (zb - 0.05 - curZ >= 0.04) routerSegments.push([curZ, zb - 0.05]);
        curZ = zb + 0.05;
      }
      if (D / 2 - curZ >= 0.04) routerSegments.push([curZ, D / 2]);
      for (const [rz0, rz1] of routerSegments) {
        if (rz1 - rz0 >= 0.04) {
          zonedTransTracks.push(
            { x: rLeft, z0: rz0, z1: rz1, label: 'Trilho T-Track (Guia Esq. Tupia)', module: 'Zona Tupia Invertida' },
            { x: rRight, z0: rz0, z1: rz1, label: 'Trilho T-Track (Guia Dir. Tupia)', module: 'Zona Tupia Invertida' }
          );
        }
      }
    }
    if (miterVerticalFenceX !== null && !zonedTransTracks.some((t) => Math.abs(t.x - miterVerticalFenceX) < 0.08)) {
      const mZ0 = Math.max(-D / 2 + ovM + apronT + 0.05, mCutMinZ - 0.55);
      const mZ1 = Math.min(D / 2 - ovM - apronT - 0.05, mCutMaxZ + 0.55);
      if (hasFrontLine && mZ0 < tTrackFrontZ - 0.05 && mZ1 > tTrackFrontZ + 0.05) {
        zonedTransTracks.push(
          { x: miterVerticalFenceX, z0: mZ0, z1: tTrackFrontZ - 0.05, label: 'Trilho T-Track (Batente Esquadria)', module: 'Zona Serra de Esquadria' },
          { x: miterVerticalFenceX, z0: tTrackFrontZ + 0.05, z1: mZ1, label: 'Trilho T-Track (Batente Esquadria)', module: 'Zona Serra de Esquadria' }
        );
      } else {
        zonedTransTracks.push({
          x: miterVerticalFenceX,
          z0: mZ0,
          z1: mZ1,
          label: 'Trilho T-Track (Batente Esquadria)',
          module: 'Zona Serra de Esquadria'
        });
      }
    }
    const freeSideX = hasSawCutout && cutCenterX > 0 ? transLeftX : transRightX;
    const routerCoversFreeSide = hasRouterCutout && Math.abs(routerCenterX - freeSideX) < 0.65;
    const miterCoversFreeSide = hasMiterCutout && Math.abs(mCutCenterX - freeSideX) < 0.65;
    if (
      !routerCoversFreeSide &&
      !miterCoversFreeSide &&
      !zonedTransTracks.some((t) => Math.abs(t.x - freeSideX) < 0.08)
    ) {
      const showBack = !hasMiterCutout || !miterIsRot90;
      const freeZ0 = showBack ? tTrackBackZ + 0.05 : defaultBackZ;
      const freeZ1 = hasFrontLine ? tTrackFrontZ - 0.05 : (countZ >= 2 ? -startZ - 0.02 : D / 2 - ovM - apronT - 0.06);
      zonedTransTracks.push({
        x: freeSideX,
        z0: freeZ0,
        z1: freeZ1,
        label: 'Trilho T-Track (Área Livre / Montagem)',
        module: 'Acessórios do Tampo'
      });
    }
  }

  const subtractRange = (list: Array<[number, number]>, obsMin: number, obsMax: number): Array<[number, number]> => {
    const next: Array<[number, number]> = [];
    for (const [a, b] of list) {
      if (obsMax <= a || obsMin >= b) {
        next.push([a, b]);
      } else {
        if (obsMin - a >= 0.01) next.push([a, obsMin]);
        if (b - obsMax >= 0.01) next.push([obsMax, b]);
      }
    }
    return next;
  };

  const filterTrackX = (zPos: number, baseIntervals: Array<[number, number]>) => {
    let res = baseIntervals;
    if (hasSawCutout && zPos >= cutMinZ - 0.035 && zPos <= cutMaxZ + 0.035) {
      res = subtractRange(res, cutMinX, cutMaxX);
    }
    if (hasRouterCutout && zPos >= rMinZ - 0.035 && zPos <= rMaxZ + 0.035) {
      res = subtractRange(res, rMinX, rMaxX);
    }
    if (hasMiterCutout && zPos >= mCutMinZ - 0.035 && zPos <= mCutMaxZ + 0.035) {
      res = subtractRange(res, mCutMinX, mCutMaxX);
    }
    return res.filter(([a, b]) => b - a >= 0.04);
  };

  const filterTrackZ = (xPos: number, baseIntervals: Array<[number, number]>) => {
    let res = baseIntervals;
    if (hasSawCutout && xPos >= cutMinX - 0.035 && xPos <= cutMaxX + 0.035) {
      res = subtractRange(res, cutMinZ, cutMaxZ);
    }
    if (hasRouterCutout && xPos >= rMinX - 0.035 && xPos <= rMaxX + 0.035) {
      res = subtractRange(res, rMinZ, rMaxZ);
    }
    if (hasMiterCutout && xPos >= mCutMinX - 0.035 && xPos <= mCutMaxX + 0.035) {
      res = subtractRange(res, mCutMinZ, mCutMaxZ);
    }
    return res.filter(([a, b]) => b - a >= 0.04);
  };

  const totalBackStart = isLShape ? transLeftX - 0.015 : tTrackLeftBound;
  const totalBackEnd = isLShape ? transRightX + 0.015 : tTrackRightBound;
  const hasBackLine = !isZoned || !hasMiterCutout || !miterIsRot90;
  const activeBackSegs = config.includeTTrack && hasBackLine ? filterTrackX(tTrackBackZ, [[totalBackStart, totalBackEnd]]) : [];
  const activeFrontSegs = config.includeTTrack && hasFrontLine ? filterTrackX(tTrackFrontZ, [[totalBackStart, totalBackEnd]]) : [];
  const activeMidSegs =
    config.includeTTrack && tTrackLayout === 'double_long' ? filterTrackX(tTrackMidZ, [[tTrackLeftBound, tTrackRightBound]]) : [];

  const activeZonedTransSegs: Array<{ x: number; z0: number; z1: number }> = [];
  if (config.includeTTrack && isZoned) {
    for (const tr of zonedTransTracks) {
      for (const [sz0, sz1] of filterTrackZ(tr.x, [[tr.z0, tr.z1]])) {
        activeZonedTransSegs.push({ x: tr.x, z0: sz0, z1: sz1 });
      }
    }
  }
  const activeLShapeTransSegs: Array<{ x: number; z0: number; z1: number }> = [];
  if (config.includeTTrack && isLShape) {
    for (const sideX of [transLeftX, transRightX]) {
      const miterBlocksSide =
        hasMiterCutout &&
        ((sideX < 0 && miterOpenLeft) || (sideX > 0 && miterOpenRight) || Math.abs(mCutCenterX - sideX) < 0.55);
      if (miterBlocksSide) continue;
      for (const [sz0, sz1] of filterTrackZ(sideX, [[tTrackBackZ - 0.0095, hasFrontLine ? tTrackFrontZ + 0.0095 : tTrackTransZ1]])) {
        activeLShapeTransSegs.push({ x: sideX, z0: sz0, z1: sz1 });
      }
    }
  }

  const ribXsM = computeCenterRibXsMm(config, dims).map((xMm) => xMm / 1000);
  const strT = dims.strT / 1000;
  const dogHolePoints: Array<{ x: number; z: number; r: number }> = [];
  const miterCoverDogHolePoints: Array<{ x: number; z: number; r: number }> = [];
  const sawCoverDogHolePoints: Array<{ x: number; z: number; r: number }> = [];
  const hitsCoverTTrack = (hx: number, hz: number): boolean => {
    if (!config.includeTTrack) return false;
    const ttMargin = dogHoleR + 0.01;
    if (hasBackLine && Math.abs(hz - tTrackBackZ) < ttMargin && hx >= totalBackStart - ttMargin && hx <= totalBackEnd + ttMargin) return true;
    if (hasFrontLine && Math.abs(hz - tTrackFrontZ) < ttMargin && hx >= totalBackStart - ttMargin && hx <= totalBackEnd + ttMargin) return true;
    if (tTrackLayout === 'double_long' && Math.abs(hz - tTrackMidZ) < ttMargin && hx >= tTrackLeftBound - ttMargin && hx <= tTrackRightBound + ttMargin) return true;
    if (isZoned && zonedTransTracks.some((t) => Math.abs(hx - t.x) < ttMargin && hz >= t.z0 - ttMargin && hz <= t.z1 + ttMargin)) return true;
    if (isLShape && [transLeftX, transRightX].some((sx) => Math.abs(hx - sx) < ttMargin && hz >= tTrackBackZ - ttMargin && hz <= (hasFrontLine ? tTrackFrontZ : tTrackTransZ1) + ttMargin)) return true;
    return false;
  };

  if (config.includeDogHoles) {
    for (let ix = 0; ix < countX; ix++) {
      const hx = startX + ix * spacing;
      if (ribXsM.some((rx) => Math.abs(hx - rx) < strT / 2 + dogHoleR + 0.002)) {
        continue;
      }
      for (let iz = 0; iz < countZ; iz++) {
        const hz = startZ + iz * spacing;
        if (hasSawCutout && hx >= cutMinX - dogHoleR - 0.015 && hx <= cutMaxX + dogHoleR + 0.015 && hz >= cutMinZ - dogHoleR - 0.015) {
          if (
            hx >= cutMinX + dogHoleR + 0.015 &&
            hx <= cutMaxX - dogHoleR - 0.015 &&
            hz >= cutMinZ + dogHoleR + 0.015 &&
            hz <= cutMaxZ - dogHoleR - 0.015 &&
            !hitsCoverTTrack(hx, hz)
          ) {
            sawCoverDogHolePoints.push({ x: hx, z: hz, r: dogHoleR });
          }
          continue;
        }
        if (
          hasRouterCutout &&
          hx >= rMinX - dogHoleR - 0.015 &&
          hx <= rMaxX + dogHoleR + 0.015 &&
          hz >= rMinZ - dogHoleR - 0.015 &&
          hz <= rMaxZ + dogHoleR + 0.015
        )
          continue;
        if (
          hasMiterCutout &&
          hx > mCutMinX - dogHoleR &&
          hx < mCutMaxX + dogHoleR &&
          hz > mCutMinZ - dogHoleR &&
          hz < mCutMaxZ + dogHoleR
        ) {
          if (
            hx >= mCutMinX + dogHoleR + 0.004 &&
            hx <= mCutMaxX - dogHoleR - 0.004 &&
            hz >= mCutMinZ + dogHoleR + 0.004 &&
            hz <= mCutMaxZ - dogHoleR - 0.004 &&
            !hitsCoverTTrack(hx, hz)
          ) {
            miterCoverDogHolePoints.push({ x: hx, z: hz, r: dogHoleR });
          }
          continue;
        }
        if (config.includeTTrack) {
          const ttMargin = dogHoleR + 0.010;
          if (Math.abs(hz - tTrackBackZ) < ttMargin && activeBackSegs.some(([x0, x1]) => hx >= x0 - ttMargin && hx <= x1 + ttMargin)) continue;
          if (Math.abs(hz - tTrackMidZ) < ttMargin && activeMidSegs.some(([x0, x1]) => hx >= x0 - ttMargin && hx <= x1 + ttMargin)) continue;
          if (activeLShapeTransSegs.some((t) => Math.abs(hx - t.x) < ttMargin && hz >= t.z0 - ttMargin && hz <= t.z1 + ttMargin)) continue;
          if (activeZonedTransSegs.some((t) => Math.abs(hx - t.x) < ttMargin && hz >= t.z0 - ttMargin && hz <= t.z1 + ttMargin)) continue;
          if (Math.abs(hz - tTrackFrontZ) < ttMargin && activeFrontSegs.some(([x0, x1]) => hx >= x0 - ttMargin && hx <= x1 + ttMargin)) continue;
        }
        dogHolePoints.push({ x: hx, z: hz, r: dogHoleR });
      }
    }
  }

  return {
    L, D, apronT, innerFrameD, ovM, frontOvM, sideOvM, isBackOnlyOverhang,
    hasSawCutout, sawCenterX, sawCenterZ, cutCenterX, cutMinX, cutMaxX, cutMinZ, cutMaxZ,
    hasRouterCutout, isFnicelC8, routerRotDeg, routerCenterX, routerCenterZ,
    routerPlateW, routerPlateD, routerThroughW, routerThroughD, routerRecessDepth,
    rMinX, rMaxX, rMinZ, rMaxZ, rHoleMinX, rHoleMaxX, rHoleMinZ, rHoleMaxZ,
    hasMiterCutout, miterRotDeg, miterRotRad, miterIsRot90, miterCutW, miterCutD,
    mCutCenterX, mCutCenterZ, mCutMinX, mCutMaxX, mCutMinZ, mCutMaxZ,
    miterOpenBack, miterOpenFront, miterOpenLeft, miterOpenRight, miterAnyEdgeOpen,
    miterCenterX, miterCenterZ,
    countX, countZ, startX, startZ, lastZ,
    tTrackLayout, isZoned, isLShape, cornerLen, cornerGap,
    tTrackBackZ, tTrackMidZ, tTrackFrontZ, hasFrontLine, transLeftX, transRightX,
    tTrackLeftBound, tTrackRightBound, zonedTransTracks, filterTrackX, filterTrackZ, dogHolePoints, miterCoverDogHolePoints, sawCoverDogHolePoints
  };
}
