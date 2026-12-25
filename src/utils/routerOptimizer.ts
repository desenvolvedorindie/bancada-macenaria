import { DerivedDimensions, WorkbenchConfig } from '../types/workbench';

export interface OptimalRouterResult {
  offsetXMm: number;
  offsetZMm: number;
  reason: string;
}

export interface OptimalTableSawResult {
  offsetMm: number;
  reason: string;
}

/**
 * Calcula a posição ideal (X, Z) da Tupia Makita RT0700CX3 no tampo,
 * evitando colisões com T-Tracks, Serra de Bancada, Serra de Esquadria e barrote central,
 * e maximizando o aproveitamento dos trilhos T-Track como guia lateral/traseira.
 */
export function computeOptimalRouterPosition(
  config: WorkbenchConfig,
  dims: DerivedDimensions
): OptimalRouterResult {
  const L = config.tableLengthMm;
  const D = config.tableDepthMm;
  const ov = config.overhangMm;
  const apronT = dims.apronT;
  const frameL = dims.frameL;
  const frameD = dims.frameD;
  const innerFrameD = dims.innerFrameD;
  const strT = dims.strT;

  const routerPlateW = 205;
  const routerPlateD = 164;

  const hingeAbsXTop = frameL / 2 - apronT - dims.legW;
  const maxInnerHalfX = Math.max(routerPlateW / 2, hingeAbsXTop - 20);
  const maxRouterX = Math.max(0, Math.floor((maxInnerHalfX * 2 - routerPlateW) / 5) * 5);
  const maxRouterZ = Math.max(0, Math.floor((innerFrameD - routerPlateD - 20) / 5) * 5);

  // Obstáculo: Serra de Bancada GTS 254
  const sawMaxInnerHalfX = Math.max(690 / 2, hingeAbsXTop - 55);
  const hasSaw =
    Boolean(config.includeTableSaw) &&
    sawMaxInnerHalfX * 2 >= 690 &&
    innerFrameD >= 690 - (ov + apronT);
  const maxSawTravel = Math.max(0, sawMaxInnerHalfX * 2 - 690);
  const sawTravel =
    config.tableSawOffsetMm !== undefined
      ? Math.max(0, Math.min(maxSawTravel, config.tableSawOffsetMm))
      : maxSawTravel;
  const sawCX = -sawMaxInnerHalfX + 690 / 2 + sawTravel;
  const sawMinX = sawCX - 690 / 2;
  const sawMaxX = sawCX + 690 / 2;
  const sawMinZ = D / 2 - 690;

  // Obstáculo: Serra de Esquadria Bosch 254 mm
  const miterRotDeg = config.miterSawRotationDeg ?? 0;
  const miterIsRot90 = miterRotDeg === 90 || miterRotDeg === 270;
  const miterCutW = miterIsRot90 ? 660 : 620;
  const miterCutD = miterIsRot90 ? 620 : 660;
  const hasMiter = Boolean(config.includeMiterSaw) && L >= miterCutW && D >= miterCutD;
  const miterStartX = -L / 2 - 260;
  const maxMiterX = Math.max(0, L / 2 + 260 - miterCutW - miterStartX);
  const miterTravelX =
    config.miterSawOffsetXMm !== undefined
      ? Math.max(0, Math.min(maxMiterX, config.miterSawOffsetXMm))
      : maxMiterX * 0.62;
  const mCutCX = miterStartX + miterCutW / 2 + miterTravelX;
  const miterStartZ = -D / 2 - 260;
  const maxMiterZ = Math.max(0, D / 2 + 260 - miterCutD - miterStartZ);
  const miterTravelZ =
    config.miterSawOffsetZMm !== undefined
      ? Math.max(0, Math.min(maxMiterZ, config.miterSawOffsetZMm))
      : maxMiterZ * 0.45;
  const mCutCZ = miterStartZ + miterCutD / 2 + miterTravelZ;
  const mCutMinX = mCutCX - miterCutW / 2;
  const mCutMaxX = mCutCX + miterCutW / 2;
  const mCutMinZ = mCutCZ - miterCutD / 2;
  const mCutMaxZ = mCutCZ + miterCutD / 2;

  // Posições dos trilhos T-Track (quando não estão em modo 'zoned', são fixas na mesa)
  const spacing = 100;
  const rDog = (config.dogHoleDiameterMm ?? 20) / 2;
  const usableHalfX = Math.max(0, frameL / 2 - apronT - rDog - 15);
  const usableHalfZ = Math.max(0, frameD / 2 - apronT - rDog - 15);
  const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
  const countZ = Math.max(1, Math.floor((2 * usableHalfZ) / spacing) + 1);
  const startX = -((countX - 1) * spacing) / 2;
  const startZ = -((countZ - 1) * spacing) / 2;

  const tTrackLayout = config.tTrackLayout ?? 'double_long';
  const hasTTrack = Boolean(config.includeTTrack);
  const tTrackBackZ = countZ >= 2 ? startZ + spacing * 0.5 : -D / 2 + ov + apronT + 65;
  const tTrackFrontZ = countZ >= 2 ? -startZ - spacing * 0.5 : D / 2 - ov - apronT - 65;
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

  for (let ox = 0; ox <= maxRouterX; ox += 1) {
    const cx = -maxInnerHalfX + routerPlateW / 2 + ox;
    const minX = cx - routerPlateW / 2;
    const maxX = cx + routerPlateW / 2;

    for (let oz = 0; oz <= maxRouterZ; oz += 5) {
      const cz = -(innerFrameD / 2 - 10) + routerPlateD / 2 + oz;
      const minZ = cz - routerPlateD / 2;
      const maxZ = cz + routerPlateD / 2;

      let score = 0;

      // 1. Não colidir com o barrote central sob o tampo (motor + elevador precisam de vão livre)
      if (Math.abs(cx) < strT / 2 + routerPlateW / 2 + 25) {
        score -= 100000;
      }

      // 2. Não colidir com Serra de Bancada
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

      // 3. Não colidir com Serra de Esquadria
      if (hasMiter) {
        const dx = Math.max(0, Math.max(mCutMinX - maxX, minX - mCutMaxX));
        const dz = Math.max(0, Math.max(mCutMinZ - maxZ, minZ - mCutMaxZ));
        const distMiter = Math.hypot(dx, dz);
        if (distMiter < 55) {
          score -= 100000;
        } else {
          score += Math.min(200, distMiter * 0.4);
        }
      }

      // 4. Considerar T-Tracks longitudinais/transversais (não cruzar em cima; no modo Por Zona também preserva o frontal e traseiro)
      if (hasTTrack) {
        for (const tz of fixedHorizTracksZ) {
          const distZ = tz < minZ ? minZ - tz : tz > maxZ ? tz - maxZ : 0;
          if (distZ < 35) {
            score -= 50000;
          } else if (tTrackLayout !== 'zoned' && distZ >= 35 && distZ <= 160) {
            score += 320 - Math.abs(distZ - 75);
          }
        }
        for (const tx of fixedVertTracksX) {
          const distX = tx < minX ? minX - tx : tx > maxX ? tx - maxX : 0;
          if (distX < 35) {
            score -= 50000;
          } else if (distX >= 35 && distX <= 160) {
            score += 360 - Math.abs(distX - 75);
          }
        }
        if (tTrackLayout === 'zoned') {
          const leftRoom = minX - (-L / 2 + ov + apronT);
          const rightRoom = L / 2 - ov - apronT - maxX;
          if (leftRoom < 85 || rightRoom < 85) {
            score -= 5000;
          } else {
            score += 250;
          }
        }
      }

      // 5. Considerar a malha de Dog Holes (100 × 100 mm): centralizar simetricamente entre furos com folga >= 28 mm
      // e contabilizar também os furos bloqueados pelos 2 trilhos T-Track que acompanham a tupia no modo Por Zona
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
        const rz0 = tTrackBackZ + 45;
        const rz1 = tTrackFrontZ - 45;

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
          const distLeftTrack = minX - zonedTracksX[0];
          const distRightTrack = zonedTracksX[1] - maxX;
          const trackDiff = Math.abs(distLeftTrack - distRightTrack);
          score -= trackDiff * 150;
          if (trackDiff <= 1.5) {
            score += 500;
          }
        }
      }

      // 6. Ergonomia: preferir área frontal/média acessível (+Z moderado) e não colada nas bordas
      const frontPref = 1 - Math.abs(cz - D * 0.12) / (D * 0.6);
      score += frontPref * 120;

      // Evitar sobrepor a morsa se estiver na frente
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

/**
 * Calcula a posição X ideal da Serra de Bancada Bosch GTS 254,
 * alinhando o recorte (690 × 690 mm) entre as colunas de Dog Holes,
 * evitando colisões com Tupia / Esquadria e preservando os T-Tracks.
 */
export function computeOptimalTableSawPosition(
  config: WorkbenchConfig,
  dims: DerivedDimensions
): OptimalTableSawResult {
  const L = config.tableLengthMm;
  const D = config.tableDepthMm;
  const ov = config.overhangMm;
  const apronT = dims.apronT;
  const frameL = dims.frameL;
  const frameD = dims.frameD;
  const innerFrameD = dims.innerFrameD;

  const hingeAbsXTop = frameL / 2 - apronT - dims.legW;
  const sawMaxInnerHalfX = Math.max(690 / 2, hingeAbsXTop - 55);
  const maxSawTravel = Math.max(0, Math.floor((sawMaxInnerHalfX * 2 - 690) / 5) * 5);

  // Obstáculo: Tupia
  const routerPlateW = 205;
  const routerPlateD = 164;
  const hasRouter =
    Boolean(config.includeRouterTable) &&
    sawMaxInnerHalfX * 2 >= routerPlateW &&
    innerFrameD >= routerPlateD + 20;
  const maxRouterX = Math.max(0, sawMaxInnerHalfX * 2 - routerPlateW);
  const routerTravelX =
    config.routerOffsetXMm !== undefined
      ? Math.max(0, Math.min(maxRouterX, config.routerOffsetXMm))
      : maxRouterX * 0.15;
  const routerCX = -sawMaxInnerHalfX + routerPlateW / 2 + routerTravelX;
  const maxRouterZ = Math.max(0, innerFrameD - routerPlateD - 20);
  const routerTravelZ =
    config.routerOffsetZMm !== undefined
      ? Math.max(0, Math.min(maxRouterZ, config.routerOffsetZMm))
      : maxRouterZ * 0.5;
  const routerCZ = -(innerFrameD / 2 - 10) + routerPlateD / 2 + routerTravelZ;
  const rMinX = routerCX - routerPlateW / 2;
  const rMaxX = routerCX + routerPlateW / 2;
  const rMinZ = routerCZ - routerPlateD / 2;
  const rMaxZ = routerCZ + routerPlateD / 2;

  // Obstáculo: Serra de Esquadria
  const miterRotDeg = config.miterSawRotationDeg ?? 0;
  const miterIsRot90 = miterRotDeg === 90 || miterRotDeg === 270;
  const miterCutW = miterIsRot90 ? 660 : 620;
  const miterCutD = miterIsRot90 ? 620 : 660;
  const hasMiter = Boolean(config.includeMiterSaw) && L >= miterCutW && D >= miterCutD;
  const miterStartX = -L / 2 - 260;
  const maxMiterX = Math.max(0, L / 2 + 260 - miterCutW - miterStartX);
  const miterTravelX =
    config.miterSawOffsetXMm !== undefined
      ? Math.max(0, Math.min(maxMiterX, config.miterSawOffsetXMm))
      : maxMiterX * 0.62;
  const mCutCX = miterStartX + miterCutW / 2 + miterTravelX;
  const miterStartZ = -D / 2 - 260;
  const maxMiterZ = Math.max(0, D / 2 + 260 - miterCutD - miterStartZ);
  const miterTravelZ =
    config.miterSawOffsetZMm !== undefined
      ? Math.max(0, Math.min(maxMiterZ, config.miterSawOffsetZMm))
      : maxMiterZ * 0.45;
  const mCutCZ = miterStartZ + miterCutD / 2 + miterTravelZ;
  const mCutMinX = mCutCX - miterCutW / 2;
  const mCutMaxX = mCutCX + miterCutW / 2;
  const mCutMinZ = mCutCZ - miterCutD / 2;
  const mCutMaxZ = mCutCZ + miterCutD / 2;

  // Malha de Dog Holes
  const spacing = 100;
  const rDog = (config.dogHoleDiameterMm ?? 20) / 2;
  const usableHalfX = Math.max(0, frameL / 2 - apronT - rDog - 15);
  const usableHalfZ = Math.max(0, frameD / 2 - apronT - rDog - 15);
  const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
  const countZ = Math.max(1, Math.floor((2 * usableHalfZ) / spacing) + 1);
  const startX = -((countX - 1) * spacing) / 2;
  const startZ = -((countZ - 1) * spacing) / 2;

  const sawMinZ = D / 2 - 690;
  const transRightX = countX >= 2 ? -startX - spacing * 0.5 : L / 2 - ov - apronT - 65;
  const transLeftX = -transRightX;

  let bestScore = -Infinity;
  let bestOffset = maxSawTravel;
  let bestReason = 'Alinhada na bancada';

  for (let ox = 0; ox <= maxSawTravel; ox += 5) {
    const cx = -sawMaxInnerHalfX + 690 / 2 + ox;
    const minX = cx - 690 / 2;
    const maxX = cx + 690 / 2;
    let score = 0;

    // 1. Não colidir com Tupia
    if (hasRouter && rMaxZ >= sawMinZ - 50) {
      const dx = Math.max(0, Math.max(rMinX - maxX, minX - rMaxX));
      if (dx < 55) score -= 100000;
      else score += Math.min(200, dx * 0.4);
    }

    // 2. Não colidir com Serra de Esquadria
    if (hasMiter && mCutMaxZ >= sawMinZ - 50) {
      const dx = Math.max(0, Math.max(mCutMinX - maxX, minX - mCutMaxX));
      if (dx < 55) score -= 100000;
      else score += Math.min(200, dx * 0.4);
    }

    // 3. Alinhamento com Dog Holes (centralizar corte entre colunas de furos, evitando desperdício)
    if (config.includeDogHoles) {
      let lostHoles = 0;
      let minColClearance = Infinity;
      for (let ix = 0; ix < countX; ix++) {
        const hx = startX + ix * spacing;
        if (hx >= minX - rDog - 15 && hx <= maxX + rDog + 15) {
          for (let iz = 0; iz < countZ; iz++) {
            const hz = startZ + iz * spacing;
            if (hz >= sawMinZ - rDog - 15) lostHoles++;
          }
        } else {
          const d = Math.min(Math.abs(hx - minX), Math.abs(hx - maxX)) - rDog;
          if (d < minColClearance) minColClearance = d;
        }
      }
      score -= lostHoles * 18;
      if (minColClearance < 22) score -= 220;
      else if (minColClearance >= 28 && minColClearance <= 65) score += 140;
    }

    // 4. Preservar T-Track transversal da extremidade oposta (não cortar trilho lateral sem necessidade)
    if (config.includeTTrack && (config.tTrackLayout ?? 'double_long') === 'l_shape') {
      if (minX <= transLeftX + 35 && maxX >= transRightX - 35) {
        score -= 150;
      } else if (minX > transLeftX + 40 || maxX < transRightX - 40) {
        score += 120;
      }
    }

    // 5. Leve preferência pelas extremidades (deixar área contínua maior no meio/outro lado)
    const edgeDist = Math.min(ox, maxSawTravel - ox);
    score += Math.max(0, 100 - edgeDist * 0.15);

    if (score > bestScore) {
      bestScore = score;
      bestOffset = ox;
      bestReason = config.includeDogHoles
        ? 'Alinhada entre colunas de Dog Holes e T-Tracks'
        : 'Posicionada na área livre com preservação dos T-Tracks';
    }
  }

  return { offsetMm: bestOffset, reason: bestReason };
}
