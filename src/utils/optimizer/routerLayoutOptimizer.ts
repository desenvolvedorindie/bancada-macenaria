import { DerivedDimensions, WorkbenchConfig } from '../../types/workbench';
import { computeMiterCutoutBoundsMm } from './miterBounds';

export interface OptimalRouterResult {
  offsetXMm: number;
  offsetZMm: number;
  reason: string;
}

/**
 * Calcula a posição ideal (X, Z) da Tupia no tampo,
 * evitando colisões com T-Tracks, Serra de Bancada, Serra de Esquadria e barrotes centrais,
 * e maximizando o aproveitamento dos trilhos T-Track como guia lateral/traseira.
 */
export function computeOptimalRouterPosition(
  config: WorkbenchConfig,
  dims: DerivedDimensions
): OptimalRouterResult {
  const L = config.tableLengthMm;
  const D = config.tableDepthMm;
  const isBackOnlyOv = config.overhangMode === 'back_only';
  const ov = config.overhangMm;
  const sideOv = isBackOnlyOv ? 0 : ov;
  const frontOv = isBackOnlyOv ? 0 : ov;
  const frameOffsetZ = isBackOnlyOv ? ov / 2 : 0;
  const apronT = dims.apronT;
  const frameL = dims.frameL;
  const frameD = dims.frameD;
  const innerFrameD = dims.innerFrameD;

  const isFnicelC8 = (config.routerKitId ?? 'plate_205x164') === 'fnicel_c8_240x200';
  const routerRotDeg = config.routerRotationDeg ?? 0;
  const routerIsRot90 = routerRotDeg === 90 || routerRotDeg === 270;
  const baseRouterW = isFnicelC8 ? 240 : 205;
  const baseRouterD = isFnicelC8 ? 200 : 164;
  const routerPlateW = routerIsRot90 ? baseRouterD : baseRouterW;
  const routerPlateD = routerIsRot90 ? baseRouterW : baseRouterD;

  const hingeAbsXTop = frameL / 2 - apronT - dims.legW;
  const maxInnerHalfX = Math.max(690 / 2, hingeAbsXTop - 55);
  const maxRouterX = Math.max(0, Math.floor((maxInnerHalfX * 2 - routerPlateW) / 5) * 5);
  const maxRouterZ = Math.max(0, Math.floor((innerFrameD - routerPlateD - 20) / 5) * 5);

  const sawMaxInnerHalfX = Math.max(690 / 2, hingeAbsXTop);
  const hasSaw =
    Boolean(config.includeTableSaw) &&
    sawMaxInnerHalfX * 2 >= 690 &&
    innerFrameD >= 690 - (frontOv + apronT);
  const maxSawTravel = Math.max(0, sawMaxInnerHalfX * 2 - 690);
  const sawTravel =
    config.tableSawOffsetMm !== undefined
      ? Math.max(0, Math.min(maxSawTravel, config.tableSawOffsetMm))
      : maxSawTravel;
  const sawCX = -sawMaxInnerHalfX + 690 / 2 + sawTravel;
  const sawMinX = sawCX - 690 / 2;
  const sawMaxX = sawCX + 690 / 2;
  const sawMinZ = D / 2 - 690;

  const miterB1 = computeMiterCutoutBoundsMm(config, dims);
  const hasMiter = miterB1.hasMiter;
  const mCutMinX = miterB1.mCutMinX;
  const mCutMaxX = miterB1.mCutMaxX;
  const mCutMinZ = miterB1.mCutMinZ;
  const mCutMaxZ = miterB1.mCutMaxZ;

  const spacing = 100;
  const rDog = (config.dogHoleDiameterMm ?? 20) / 2;
  const dogMargin = config.dogHoleMarginMm ?? 55;
  const usableHalfX = Math.max(0, frameL / 2 - apronT - rDog - dogMargin);
  const usableHalfZ = Math.max(0, frameD / 2 - apronT - rDog - dogMargin);
  const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
  const countZ = Math.max(1, Math.floor((2 * usableHalfZ) / spacing) + 1);
  const startX = -((countX - 1) * spacing) / 2;
  const startZ = -((countZ - 1) * spacing) / 2 + frameOffsetZ;
  const lastZ = startZ + (countZ - 1) * spacing;

  const tTrackLayout = config.tTrackLayout ?? 'double_long';
  const hasTTrack = Boolean(config.includeTTrack);
  const tTrackBackZ = countZ >= 2 ? startZ + spacing * 0.5 : -D / 2 + ov + apronT + 65;
  const tTrackFrontZ = countZ >= 2 ? lastZ - spacing * 0.5 : D / 2 - frontOv - apronT - 65;
  let tTrackMidZ = tTrackFrontZ;
  if (hasSaw && countZ >= 2) {
    let bestMidZ = tTrackBackZ + spacing;
    for (let iz = 0; iz < countZ - 1; iz++) {
      const candMidZ = startZ + (iz + 0.5) * spacing;
      if (candMidZ < sawMinZ - 25) bestMidZ = candMidZ;
    }
    tTrackMidZ = bestMidZ;
  }
  const transRightX = countX >= 2 ? -startX - spacing * 0.5 : L / 2 - ov - apronT - 65;
  const transLeftX = -transRightX;

  const fixedHorizTracksZ: number[] = [];
  const fixedVertTracksX: number[] = [];
  if (hasTTrack) {
    if (tTrackLayout === 'zoned') {
      fixedHorizTracksZ.push(tTrackBackZ, tTrackFrontZ);
    } else {
      fixedHorizTracksZ.push(tTrackBackZ);
      if (tTrackLayout === 'double_long') {
        fixedHorizTracksZ.push(tTrackMidZ);
        if (Math.abs(tTrackFrontZ - tTrackMidZ) >= 40) fixedHorizTracksZ.push(tTrackFrontZ);
      } else {
        fixedHorizTracksZ.push(tTrackFrontZ);
        fixedVertTracksX.push(transLeftX, transRightX);
      }
    }
  }

  let bestScore = -Infinity;
  let bestX = Math.round((maxRouterX * 0.15) / 5) * 5;
  let bestZ = Math.round((maxRouterZ * 0.5) / 5) * 5;
  let bestReason = 'Posição livre no tampo';

  const plateLocalHorizRailsZ = isFnicelC8
    ? routerRotDeg === 0
      ? [62]
      : routerRotDeg === 180
        ? [-62]
        : []
    : routerRotDeg === 0
      ? [-56]
      : routerRotDeg === 180
        ? [56]
        : [];
  const plateLocalVertRailsX = isFnicelC8
    ? routerRotDeg === 90
      ? [62]
      : routerRotDeg === 270
        ? [-62]
        : []
    : routerRotDeg === 90
      ? [-56]
      : routerRotDeg === 270
        ? [56]
        : [];

  const oxSet = new Set<number>();
  for (let ox = 0; ox <= maxRouterX; ox += 5) {
    oxSet.add(ox);
  }
  if (config.includeDogHoles && countX >= 2) {
    for (let k = 0; k <= (countX - 1) * 2; k++) {
      const targetCx = startX + k * 0.5 * spacing;
      const baseOx = Math.round(targetCx + maxInnerHalfX - routerPlateW / 2);
      for (let d = -2; d <= 2; d++) {
        const cand = baseOx + d;
        if (cand >= 0 && cand <= maxRouterX) oxSet.add(cand);
      }
    }
  }
  if (hasTTrack) {
    for (const tx of fixedVertTracksX) {
      for (const lx of plateLocalVertRailsX) {
        const cand = Math.round(tx - lx + maxInnerHalfX - routerPlateW / 2);
        if (cand >= 0 && cand <= maxRouterX) oxSet.add(cand);
      }
    }
  }
  const oxCandidates = Array.from(oxSet).sort((a, b) => a - b);

  const ozSet = new Set<number>();
  for (let oz = 0; oz <= maxRouterZ; oz += 5) {
    ozSet.add(oz);
  }
  if (hasTTrack) {
    for (const tz of fixedHorizTracksZ) {
      for (const lz of plateLocalHorizRailsZ) {
        const cand = Math.round(tz - lz - frameOffsetZ + (innerFrameD / 2 - 10) - routerPlateD / 2);
        if (cand >= 0 && cand <= maxRouterZ) ozSet.add(cand);
      }
    }
  }
  const ozCandidates = Array.from(ozSet).sort((a, b) => a - b);

  for (const ox of oxCandidates) {
    const cx = -maxInnerHalfX + routerPlateW / 2 + ox;
    const minX = cx - routerPlateW / 2;
    const maxX = cx + routerPlateW / 2;

    for (const oz of ozCandidates) {
      const cz = -(innerFrameD / 2 - 10) + routerPlateD / 2 + oz + frameOffsetZ;
      const minZ = cz - routerPlateD / 2;
      const maxZ = cz + routerPlateD / 2;

      let score = 0;

      if (hasSaw) {
        const dx = Math.max(0, Math.max(sawMinX - maxX, minX - sawMaxX));
        const dz = Math.max(0, Math.max(sawMinZ - maxZ, minZ - D / 2));
        const distSaw = Math.hypot(dx, dz);
        if (distSaw < 55) {
          score -= 100000;
        } else {
          score += Math.min(250, distSaw * 0.5);
        }
      }

      if (hasMiter) {
        const dx = Math.max(0, Math.max(mCutMinX - maxX, minX - mCutMaxX));
        const dz = Math.max(0, Math.max(mCutMinZ - maxZ, minZ - mCutMaxZ));
        const distMiter = Math.hypot(dx, dz);
        const minMiterGap = tTrackLayout === 'zoned' ? 145 : 95;
        if (distMiter < minMiterGap) {
          score -= 100000;
        } else {
          score += Math.min(200, distMiter * 0.4);
        }
      }

      if (hasTTrack) {
        for (const tz of fixedHorizTracksZ) {
          const distZ = tz < minZ ? minZ - tz : tz > maxZ ? tz - maxZ : 0;
          if (plateLocalHorizRailsZ.length > 0) {
            const bestRailDiff = Math.min(...plateLocalHorizRailsZ.map((lz) => Math.abs(cz + lz - tz)));
            if (bestRailDiff <= 12) {
              score += 3600 - bestRailDiff * 260;
            } else if (distZ < 25) {
              score -= 2500;
            }
          } else if (distZ < 35) {
            score -= 50000;
          } else if (tTrackLayout !== 'zoned' && distZ >= 35 && distZ <= 160) {
            score += 320 - Math.abs(distZ - 75);
          }
        }
        for (const tx of fixedVertTracksX) {
          const distX = tx < minX ? minX - tx : tx > maxX ? tx - maxX : 0;
          if (plateLocalVertRailsX.length > 0) {
            const bestRailDiff = Math.min(...plateLocalVertRailsX.map((lx) => Math.abs(cx + lx - tx)));
            if (bestRailDiff <= 12) {
              score += 3600 - bestRailDiff * 260;
            } else if (distX < 25) {
              score -= 2500;
            }
          } else if (distX < 35) {
            score -= 50000;
          } else if (distX >= 35 && distX <= 160) {
            score += 360 - Math.abs(distX - 75);
          }
        }
        if (tTrackLayout === 'zoned') {
          const leftRoom = minX - (-L / 2 + sideOv + apronT);
          const rightRoom = L / 2 - sideOv - apronT - maxX;
          if (leftRoom < 85 || rightRoom < 85) {
            score -= 5000;
          } else {
            score += 250;
          }
        }
      }

      if (config.includeDogHoles) {
        let lostHoles = 0;
        let minEdgeDistToHole = Infinity;
        let dLeft = Infinity;
        let dRight = Infinity;
        let dTop = Infinity;
        let dBot = Infinity;
        const snapLeftMid = (limitX: number) => {
          if (countX < 2) return limitX;
          const k = Math.floor((limitX - startX) / spacing - 0.5);
          return startX + (k + 0.5) * spacing;
        };
        const snapRightMid = (limitX: number) => {
          if (countX < 2) return limitX;
          const k = Math.ceil((limitX - startX) / spacing - 0.5);
          return startX + (k + 0.5) * spacing;
        };
        const zonedTracksX =
          hasTTrack && tTrackLayout === 'zoned'
            ? [
                Math.max(-L / 2 + ov + apronT + 50, snapLeftMid(minX - 45)),
                hasSaw && sawMinX > maxX + 50 && sawMinX - maxX <= 280
                  ? (maxX + sawMinX) / 2
                  : Math.min(L / 2 - ov - apronT - 50, snapRightMid(maxX + 45))
              ]
            : [];
        const rz0 = minZ >= tTrackFrontZ - 20 ? tTrackFrontZ + 15 : tTrackBackZ + 15;
        const rz1 = minZ >= tTrackFrontZ - 20 ? D / 2 : tTrackFrontZ - 15;

        for (let ix = 0; ix < countX; ix++) {
          const hx = startX + ix * spacing;
          for (let iz = 0; iz < countZ; iz++) {
            const hz = startZ + iz * spacing;
            const hitByPlate =
              hx >= minX - rDog - 15 &&
              hx <= maxX + rDog + 15 &&
              hz >= minZ - rDog - 15 &&
              hz <= maxZ + rDog + 15;
            const hitByZonedTrack =
              zonedTracksX.some((tx) => Math.abs(hx - tx) < 45) &&
              hz >= rz0 - 45 &&
              hz <= rz1 + 45;

            if (hitByPlate || hitByZonedTrack) {
              lostHoles++;
            } else {
              const dx = Math.max(0, Math.max(minX - hx, hx - maxX));
              const dz = Math.max(0, Math.max(minZ - hz, hz - maxZ));
              const d = Math.hypot(dx, dz) - rDog;
              if (d < minEdgeDistToHole) minEdgeDistToHole = d;
              if (hz >= minZ && hz <= maxZ) {
                if (hx < minX) dLeft = Math.min(dLeft, minX - hx - rDog);
                if (hx > maxX) dRight = Math.min(dRight, hx - maxX - rDog);
              }
              if (hx >= minX && hx <= maxX) {
                if (hz < minZ) dTop = Math.min(dTop, minZ - hz - rDog);
                if (hz > maxZ) dBot = Math.min(dBot, hz - maxZ - rDog);
              }
            }
          }
        }
        score -= lostHoles * 80;
        if (minEdgeDistToHole < 28) {
          score -= 2000;
        } else {
          score += 120;
        }
        if (Number.isFinite(dLeft) && Number.isFinite(dRight)) {
          score -= Math.abs(dLeft - dRight) * 20;
        }
        if (Number.isFinite(dTop) && Number.isFinite(dBot)) {
          score -= Math.abs(dTop - dBot) * 20;
        }
        if (zonedTracksX.length === 2) {
          const rawLeft = snapLeftMid(minX - 45);
          const rawRight = snapRightMid(maxX + 45);
          if (
            rawLeft < -L / 2 + ov + apronT + 50 ||
            rawRight > L / 2 - ov - apronT - 50
          ) {
            score -= 3000;
          }
          const distLeftTrack = minX - zonedTracksX[0];
          const distRightTrack = zonedTracksX[1] - maxX;
          const trackDiff = Math.abs(distLeftTrack - distRightTrack);
          score -= trackDiff * 150;
          if (trackDiff <= 1.5) {
            score += 500;
          }
        }
      }

      const frontPref = 1 - Math.abs(cz - D * 0.12) / (D * 0.6);
      score += frontPref * 120;
      const cornerPref = Math.abs(cx) / (L / 2);
      score += cornerPref * 750;

      if (config.includeVise) {
        const vPos = config.visePosition ?? 'front_left';
        const viseX =
          vPos === 'side_right'
            ? L / 2 - 120
            : vPos === 'front_right'
              ? L / 2 - ov - apronT - 190
              : -L / 2 + ov + apronT + 190;
        const viseZ = vPos === 'side_right' ? 0 : D / 2 - 80;
        if (Math.abs(cx - viseX) < 180 && Math.abs(cz - viseZ) < 160) {
          score -= 400;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestX = Math.round(ox);
        bestZ = Math.round(oz);
        bestReason =
          hasTTrack && tTrackLayout !== 'zoned'
            ? config.includeDogHoles
              ? 'Alinhada junto ao T-Track e centralizada entre Dog Holes'
              : 'Alinhada junto ao T-Track sem colisões'
            : hasTTrack
              ? config.includeDogHoles
                ? 'Centralizada entre Dog Holes c/ folga p/ T-Tracks'
                : 'Centralizada com folga p/ os 2 T-Tracks da tupia'
              : config.includeDogHoles
                ? 'Alinhada entre Dog Holes sem colisões'
                : 'Posição livre de colisões no tampo';
      }
    }
  }

  return {
    offsetXMm: bestX,
    offsetZMm: bestZ,
    reason: bestReason
  };
}
