import * as THREE from 'three';
import { BenchGeometryModel } from '../types/workbench';
import { computeCenterRibXsMm, computeMiterCutoutBoundsMm } from '../utils/routerOptimizer';

/**
 * Perfis estruturais de esforço/deformidade por peça:
 * 0 = Tampo (flexão de vão + concentração em recortes/borda frontal)
 * 1 = Longarina/Travessa/Prateleira biapoiada (momento fletor máximo no meio do vão)
 * 2 = Fixação na Parede (cisalhamento concentrado nos chumbadores e trincos)
 * 3 = Longarina lateral / divisória (esforço nas juntas dobradiça/perna)
 * 4 = Perna / Barrote articulado (compressão + momento nas juntas topo/base)
 * 5 = Sarrafo c/ cava (concentração de tensão nas cavas e encaixes das pontas)
 * 6 = Ferragens de apoio concentrado (dobradiças, trincos, rodízios, morsa)
 * 7 = Equipamentos / demais itens
 */
export function resolveStressProfile(partKey: string): number {
  if (partKey === 'top_panel' || partKey === 'top_panel_2') return 0;
  if (
    partKey === 'apron_front' ||
    partKey === 'stretcher_long' ||
    partKey === 'lower_shelf' ||
    partKey === 'lower_shelf_2' ||
    partKey === 'bottom_shelf' ||
    partKey.startsWith('lower_shelf_cleat')
  ) {
    return 1;
  }
  if (
    partKey === 'apron_back' ||
    partKey === 'wall_ledger' ||
    partKey === 'wall_ledger_lip' ||
    partKey === 'wall_ledger_back_bottom'
  ) {
    return 2;
  }
  if (partKey === 'wall_ledger_back_top') return 8;
  if (partKey === 'wall_latch_block') return 9;
  if (partKey === 'wall_ledger_back') return 10;
  if (partKey === 'apron_left' || partKey === 'apron_right' || partKey === 'apron_center') {
    return 3;
  }
  if (partKey === 'leg_left' || partKey === 'leg_right' || partKey === 'caster_flip_bar') {
    return 4;
  }
  if (
    partKey === 'leg_left_rail' ||
    partKey === 'leg_right_rail' ||
    partKey === 'leg_left_top_rail' ||
    partKey === 'leg_right_top_rail'
  ) {
    return 5;
  }
  if (
    partKey === 'hw_hinges' ||
    partKey === 'hw_latches' ||
    partKey === 'hw_casters' ||
    partKey === 'hw_wall_anchors' ||
    partKey === 'hw_vise'
  ) {
    return 6;
  }
  return 7;
}

export function getStressSummaryForPart(partKey: string): string {
  const profile = resolveStressProfile(partKey);
  switch (profile) {
    case 0:
      return 'Esforço máx.: centro dos vãos, borda frontal e cantos dos recortes';
    case 1:
      return 'Esforço máx.: momento fletor no centro do vão e pontos de apoio';
    case 2:
      return 'Esforço máx.: cisalhamento nos 6 chumbadores inferiores da parede';
    case 8:
      return 'Esforço máx.: 4 parafusos superiores na parede e apoio dos 2 trincos';
    case 9:
      return 'Esforço máx.: pino do trinco ferrolho e fixação na faixa superior';
    case 10:
      return 'Esforço máx.: chumbadores inferiores, médios, superiores e trincos';
    case 3:
      return 'Esforço máx.: transmissão de carga nas juntas de dobradiça e pernas';
    case 4:
      return 'Esforço máx.: compressão axial e flexão nas juntas topo/base';
    case 5:
      return 'Esforço máx.: concentração de tensão nas cavas meia-madeira e pontas';
    case 6:
      return 'Esforço máx.: carga concentrada pontual de apoio/articulação';
    default:
      return 'Carga distribuída sobre a estrutura';
  }
}

export function createStressHeatmapMaterial(
  mesh: THREE.Mesh,
  partKey: string,
  model: BenchGeometryModel
): THREE.MeshStandardMaterial {
  if (!mesh.geometry.boundingBox) {
    mesh.geometry.computeBoundingBox();
  }
  const bb = mesh.geometry.boundingBox;
  const bMin = bb ? bb.min.clone() : new THREE.Vector3(-0.5, -0.5, -0.5);
  const bMax = bb ? bb.max.clone() : new THREE.Vector3(0.5, 0.5, 0.5);
  const profile = resolveStressProfile(partKey);

  // Fator global de solicitação estrutural (proporcional ao peso/vão)
  const loadFactor = THREE.MathUtils.clamp(model.weight.totalBenchKg / 140, 0.65, 1.15);
  const wallAnchorUtil = THREE.MathUtils.clamp(model.weight.wallMountedKg / 450, 0.18, 0.95);
  const stretcherCount = model.config.stretcherCount ?? 1;

  // Posição normalizada (0..0.5) dos 2 trincos superiores em relação ao painel traseiro
  const minWallLatchMm = Math.ceil((model.dims.railH / 2 + 25) / 5) * 5;
  const maxWallLatchSpanMm = Math.min(model.dims.backPanelLengthMm, model.config.tableLengthMm);
  const maxWallLatchMm = Math.max(
    minWallLatchMm,
    Math.floor((maxWallLatchSpanMm / 2 - model.dims.railH / 2 - 15) / 5) * 5
  );
  const rawWallLatchMm =
    model.config.wallLatchOffsetMm ?? Math.round(model.config.tableLengthMm * 0.36);
  const wallLatchOffsetMm = Math.max(minWallLatchMm, Math.min(maxWallLatchMm, rawWallLatchMm));
  const latchOffU = THREE.MathUtils.clamp(
    wallLatchOffsetMm / Math.max(1, model.dims.backPanelLengthMm),
    0.05,
    0.46
  );

  // Dados globais do tampo em coordenadas da bancada (X, Z em metros) para evitar distorção por sub-malha/espessura
  const { config, dims } = model;
  const L = config.tableLengthMm / 1000;
  const D = config.tableDepthMm / 1000;
  const ovM = config.overhangMm / 1000;
  const isBackOnlyOv = config.overhangMode === 'back_only';
  const frameOffsetZ = isBackOnlyOv ? ovM / 2 : 0;
  const frontOvM = isBackOnlyOv ? 0 : ovM;
  const frameL = dims.frameL / 1000;
  const frameD = dims.frameD / 1000;
  const apronT = dims.apronT / 1000;
  const legW = dims.legW / 1000;
  const innerFrameD = dims.innerFrameD / 1000;

  const topBoundsXZ = new THREE.Vector4(-L / 2, -D / 2, L / 2, D / 2);
  const frameBoundsXZ = new THREE.Vector4(
    -frameL / 2 + apronT / 2,
    frameOffsetZ - frameD / 2 + apronT / 2,
    frameL / 2 - apronT / 2,
    frameOffsetZ + frameD / 2 - apronT / 2
  );
  const [ribX0Mm, ribX1Mm] = computeCenterRibXsMm(config, dims);
  const ribXs = new THREE.Vector2(
    Math.min(ribX0Mm, ribX1Mm) / 1000,
    Math.max(ribX0Mm, ribX1Mm) / 1000
  );

  const miterB = computeMiterCutoutBoundsMm(config, dims);
  const miterCutVec = miterB.hasMiter
    ? new THREE.Vector4(
        miterB.mCutMinX / 1000,
        miterB.mCutMinZ / 1000,
        miterB.mCutMaxX / 1000,
        miterB.mCutMaxZ / 1000
      )
    : new THREE.Vector4(999, 999, -999, -999);

  const sawCutAlongX = 0.69;
  const sawCutAlongZ = 0.69;
  const hingeAbsXTop = frameL / 2 - apronT - legW;
  const sawMaxInnerHalfX = Math.max(sawCutAlongX / 2, hingeAbsXTop);
  const sawTotalSpanX = sawMaxInnerHalfX * 2;
  const hasSawCut =
    Boolean(config.includeTableSaw) &&
    sawTotalSpanX >= sawCutAlongX &&
    innerFrameD >= sawCutAlongZ - (frontOvM + apronT);
  const maxSawTravelM = Math.max(0, sawTotalSpanX - sawCutAlongX);
  const sawTravelM =
    config.tableSawOffsetMm !== undefined
      ? Math.max(0, Math.min(maxSawTravelM, config.tableSawOffsetMm / 1000))
      : maxSawTravelM;
  const cutCenterX = -sawMaxInnerHalfX + sawCutAlongX / 2 + sawTravelM;
  const sawCutVec = hasSawCut
    ? new THREE.Vector4(
        cutCenterX - sawCutAlongX / 2,
        D / 2 - sawCutAlongZ,
        cutCenterX + sawCutAlongX / 2,
        D / 2
      )
    : new THREE.Vector4(999, 999, -999, -999);

  const isFnicelC8 = (config.routerKitId ?? 'plate_205x164') === 'fnicel_c8_240x200';
  const routerRotDeg = config.routerRotationDeg ?? 0;
  const routerIsRot90 = routerRotDeg === 90 || routerRotDeg === 270;
  const baseRouterW = isFnicelC8 ? 0.24 : 0.205;
  const baseRouterD = isFnicelC8 ? 0.2 : 0.164;
  const routerPlateW = routerIsRot90 ? baseRouterD : baseRouterW;
  const routerPlateD = routerIsRot90 ? baseRouterW : baseRouterD;
  const maxInnerHalfX = Math.max(sawCutAlongX / 2, hingeAbsXTop - 0.055);
  const totalSpanX = maxInnerHalfX * 2;
  const hasRouterCut =
    Boolean(config.includeRouterTable) &&
    totalSpanX >= routerPlateW &&
    innerFrameD >= routerPlateD + 0.02;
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
  const routerCutVec = hasRouterCut
    ? new THREE.Vector4(
        routerCenterX - routerPlateW / 2,
        routerCenterZ - routerPlateD / 2,
        routerCenterX + routerPlateW / 2,
        routerCenterZ + routerPlateD / 2
      )
    : new THREE.Vector4(999, 999, -999, -999);

  const hasCuts = new THREE.Vector3(miterB.hasMiter ? 1 : 0, hasSawCut ? 1 : 0, hasRouterCut ? 1 : 0);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.52,
    metalness: 0.08
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBMin = { value: bMin };
    shader.uniforms.uBMax = { value: bMax };
    shader.uniforms.uProfile = { value: profile };
    shader.uniforms.uLoadFactor = { value: loadFactor };
    shader.uniforms.uWallAnchorUtil = { value: wallAnchorUtil };
    shader.uniforms.uStretcherCount = { value: stretcherCount };
    shader.uniforms.uLatchOffU = { value: latchOffU };
    shader.uniforms.uTopBoundsXZ = { value: topBoundsXZ };
    shader.uniforms.uFrameBoundsXZ = { value: frameBoundsXZ };
    shader.uniforms.uRibXs = { value: ribXs };
    shader.uniforms.uMiterCut = { value: miterCutVec };
    shader.uniforms.uSawCut = { value: sawCutVec };
    shader.uniforms.uRouterCut = { value: routerCutVec };
    shader.uniforms.uHasCuts = { value: hasCuts };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vStressLocalPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vStressLocalPos = position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vStressLocalPos;
        uniform vec3 uBMin;
        uniform vec3 uBMax;
        uniform int uProfile;
        uniform float uLoadFactor;
        uniform float uWallAnchorUtil;
        uniform float uStretcherCount;
        uniform float uLatchOffU;
        uniform vec4 uTopBoundsXZ;
        uniform vec4 uFrameBoundsXZ;
        uniform vec2 uRibXs;
        uniform vec4 uMiterCut;
        uniform vec4 uSawCut;
        uniform vec4 uRouterCut;
        uniform vec3 uHasCuts;

        float spot2D(vec2 p, vec2 c, vec2 r) {
          vec2 d = (p - c) / r;
          return exp(-dot(d, d));
        }

        float spanBend(float x, float a, float b) {
          float len = max(0.05, b - a);
          float t = clamp((x - a) / len, 0.0, 1.0);
          float stiffness = clamp(len / 0.72, 0.35, 1.15);
          return sin(t * 3.1415926) * stiffness;
        }

        float cutoutCornerStress(vec2 p, vec4 r, vec4 topB) {
          float dLeft = abs(p.x - r.x);
          float dRight = abs(p.x - r.z);
          float dBack = abs(p.y - r.y);
          float dFront = abs(p.y - r.w);
          float inZ = (p.y >= r.y - 0.08 && p.y <= r.w + 0.08) ? 1.0 : 0.0;
          float inX = (p.x >= r.x - 0.08 && p.x <= r.z + 0.08) ? 1.0 : 0.0;
          float eLeft = (r.x > topB.x + 0.02) ? exp(-pow(dLeft / 0.09, 2.0)) * inZ : 0.0;
          float eRight = (r.z < topB.z - 0.02) ? exp(-pow(dRight / 0.09, 2.0)) * inZ : 0.0;
          float eBack = (r.y > topB.y + 0.02) ? exp(-pow(dBack / 0.09, 2.0)) * inX : 0.0;
          float eFront = (r.w < topB.w - 0.02) ? exp(-pow(dFront / 0.09, 2.0)) * inX : 0.0;
          float edgePeak = max(max(eLeft, eRight), max(eBack, eFront)) * 0.45;

          float c00 = (r.x > topB.x + 0.02 && r.y > topB.y + 0.02) ? exp(-dot(p - vec2(r.x, r.y), p - vec2(r.x, r.y)) / 0.012) : 0.0;
          float c10 = (r.z < topB.z - 0.02 && r.y > topB.y + 0.02) ? exp(-dot(p - vec2(r.z, r.y), p - vec2(r.z, r.y)) / 0.012) : 0.0;
          float c01 = (r.x > topB.x + 0.02 && r.w < topB.w - 0.02) ? exp(-dot(p - vec2(r.x, r.w), p - vec2(r.x, r.w)) / 0.012) : 0.0;
          float c11 = (r.z < topB.z - 0.02 && r.w < topB.w - 0.02) ? exp(-dot(p - vec2(r.z, r.w), p - vec2(r.z, r.w)) / 0.012) : 0.0;
          float cornerPeak = max(max(c00, c10), max(c01, c11));
          return max(edgePeak, cornerPeak);
        }

        vec3 feaRainbow(float t) {
          t = clamp(t, 0.0, 1.0);
          vec3 c0 = vec3(0.145, 0.388, 0.922); // Azul (#2563eb)
          vec3 c1 = vec3(0.024, 0.714, 0.831); // Ciano (#06b6d4)
          vec3 c2 = vec3(0.133, 0.773, 0.369); // Verde (#22c55e)
          vec3 c3 = vec3(0.961, 0.620, 0.043); // Amarelo/Laranja (#f59e0b)
          vec3 c4 = vec3(0.937, 0.267, 0.267); // Vermelho (#ef4444)
          if (t < 0.25) return mix(c0, c1, t / 0.25);
          if (t < 0.50) return mix(c1, c2, (t - 0.25) / 0.25);
          if (t < 0.75) return mix(c2, c3, (t - 0.50) / 0.25);
          return mix(c3, c4, (t - 0.75) / 0.25);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 span = max(uBMax - uBMin, vec3(0.0001));
        vec3 u = clamp((vStressLocalPos - uBMin) / span, 0.0, 1.0);
        float maxAxisU = span.x >= span.y && span.x >= span.z
          ? u.x
          : (span.y >= span.z ? u.y : u.z);
        float stress = 0.35;

        if (uProfile == 0) {
          // Tampo em coordenadas globais (X, Z): apoios no quadro externo + 2 barrotes centrais + concentração em recortes/quinas
          vec2 p = vStressLocalPos.xz;
          float x0 = uFrameBoundsXZ.x;
          float x1 = uRibXs.x;
          float x2 = uRibXs.y;
          float x3 = uFrameBoundsXZ.z;

          float flexX = 0.0;
          if (p.x < x0) {
            flexX = clamp((x0 - p.x) / max(0.04, x0 - uTopBoundsXZ.x), 0.0, 1.0) * 0.55;
          } else if (p.x > x3) {
            flexX = clamp((p.x - x3) / max(0.04, uTopBoundsXZ.z - x3), 0.0, 1.0) * 0.55;
          } else if (p.x < x1) {
            flexX = spanBend(p.x, x0, x1);
          } else if (p.x < x2) {
            flexX = spanBend(p.x, x1, x2);
          } else {
            flexX = spanBend(p.x, x2, x3);
          }

          float z0 = uFrameBoundsXZ.y;
          float z1 = uFrameBoundsXZ.w;
          float flexZ = 0.0;
          if (p.y < z0) {
            flexZ = clamp((z0 - p.y) / max(0.04, z0 - uTopBoundsXZ.y), 0.0, 1.0) * 0.55;
          } else if (p.y > z1) {
            flexZ = clamp((p.y - z1) / max(0.04, uTopBoundsXZ.w - z1), 0.0, 1.0) * 0.55;
          } else {
            float tz = clamp((p.y - z0) / max(0.05, z1 - z0), 0.0, 1.0);
            flexZ = sin(tz * 3.1415926);
          }

          float cutStress = 0.0;
          if (uHasCuts.x > 0.5) cutStress = max(cutStress, cutoutCornerStress(p, uMiterCut, uTopBoundsXZ));
          if (uHasCuts.y > 0.5) cutStress = max(cutStress, cutoutCornerStress(p, uSawCut, uTopBoundsXZ));
          if (uHasCuts.z > 0.5) cutStress = max(cutStress, cutoutCornerStress(p, uRouterCut, uTopBoundsXZ) * 0.75);

          float plateFlex = 0.55 * (flexX * flexZ) + 0.45 * max(flexX, flexZ) * 0.65;
          stress = 0.14 + 0.54 * plateFlex + 0.48 * cutStress;
        } else if (uProfile == 1) {
          // Longarina / travessa / prateleira biapoiada: flexão no meio do vão + apoio nas pontas
          float midBend = sin(maxAxisU * 3.1415926);
          float endJoint = pow(abs(maxAxisU * 2.0 - 1.0), 4.0);
          stress = 0.20 + 0.65 * midBend + 0.22 * endJoint;
        } else if (uProfile == 2) {
          // Fixação inferior na parede: 6 chumbadores (capacidade total 450 kg = 6 × 75 kg)
          float bx = maxAxisU;
          float b1 = exp(-pow((bx - 0.08) * 28.0, 2.0));
          float b2 = exp(-pow((bx - 0.25) * 28.0, 2.0));
          float b3 = exp(-pow((bx - 0.42) * 28.0, 2.0));
          float b4 = exp(-pow((bx - 0.58) * 28.0, 2.0));
          float b5 = exp(-pow((bx - 0.75) * 28.0, 2.0));
          float b6 = exp(-pow((bx - 0.92) * 28.0, 2.0));
          float anchorPulse = max(max(max(b1, b2), max(b3, b4)), max(b5, b6));
          float peak = 0.28 + 0.58 * uWallAnchorUtil;
          stress = (0.16 + peak * anchorPulse) / max(0.65, uLoadFactor);
        } else if (uProfile == 8) {
          // Faixa protetora superior: 4 parafusos na alvenaria (0.06, 0.35, 0.65, 0.94) + 2 trincos
          vec2 p = u.xy;
          vec2 boltR = vec2(0.032, 0.24);
          vec2 latchR = vec2(0.045, 0.32);
          float bolts = max(
            max(spot2D(p, vec2(0.06, 0.80), boltR), spot2D(p, vec2(0.35, 0.80), boltR)),
            max(spot2D(p, vec2(0.65, 0.80), boltR), spot2D(p, vec2(0.94, 0.80), boltR))
          );
          float latches = max(
            spot2D(p, vec2(0.5 - uLatchOffU, 0.75), latchR),
            spot2D(p, vec2(0.5 + uLatchOffU, 0.75), latchR)
          );
          stress = 0.16 + 0.58 * bolts + 0.74 * latches;
        } else if (uProfile == 9) {
          // Calço de madeira do trinco: concentração no pino inferior/central e fixação na parede
          float pinLoad = spot2D(u.xy, vec2(0.5, 0.28), vec2(0.32, 0.30));
          float mountLoad = spot2D(u.xy, vec2(0.5, 0.68), vec2(0.36, 0.26));
          stress = 0.26 + 0.68 * max(pinLoad, mountLoad * 0.72);
        } else if (uProfile == 10) {
          // Painel traseiro completo: 6 chumbadores inf., 3 médios, 4 sup. e 2 trincos
          vec2 p = u.xy;
          vec2 boltR = vec2(0.030, 0.045);
          vec2 latchR = vec2(0.042, 0.065);
          float bot = max(
            max(spot2D(p, vec2(0.08, 0.04), boltR), spot2D(p, vec2(0.25, 0.04), boltR)),
            max(
              max(spot2D(p, vec2(0.42, 0.04), boltR), spot2D(p, vec2(0.58, 0.04), boltR)),
              max(spot2D(p, vec2(0.75, 0.04), boltR), spot2D(p, vec2(0.92, 0.04), boltR))
            )
          );
          float mid = max(
            spot2D(p, vec2(0.06, 0.42), boltR),
            max(spot2D(p, vec2(0.50, 0.42), boltR), spot2D(p, vec2(0.94, 0.42), boltR))
          );
          float topB = max(
            max(spot2D(p, vec2(0.06, 0.96), boltR), spot2D(p, vec2(0.35, 0.96), boltR)),
            max(spot2D(p, vec2(0.65, 0.96), boltR), spot2D(p, vec2(0.94, 0.96), boltR))
          );
          float latches = max(
            spot2D(p, vec2(0.5 - uLatchOffU, 0.92), latchR),
            spot2D(p, vec2(0.5 + uLatchOffU, 0.92), latchR)
          );
          stress = 0.14 + 0.65 * max(max(bot, mid * 0.75), topB * 0.85) + 0.74 * latches;
        } else if (uProfile == 3) {
          // Longarina lateral / divisória: concentração nas juntas extremas
          float endLoad = pow(abs(maxAxisU * 2.0 - 1.0), 2.2);
          stress = 0.30 + 0.58 * endLoad;
        } else if (uProfile == 4) {
          // Perna estrutural / barrote articulado: topo (dobradiça) e base (rodízio)
          float endLoad = pow(abs(maxAxisU * 2.0 - 1.0), 2.0);
          stress = 0.28 + 0.56 * endLoad;
        } else if (uProfile == 5) {
          // Sarrafo c/ cava: picos nas cavas meia-madeira e nas pontas
          float notchPulse = uStretcherCount > 1.5
            ? max(exp(-pow((maxAxisU - 0.28) * 9.0, 2.0)), exp(-pow((maxAxisU - 0.72) * 9.0, 2.0)))
            : exp(-pow((maxAxisU - 0.50) * 9.0, 2.0));
          float endPulse = pow(abs(maxAxisU * 2.0 - 1.0), 4.0);
          stress = 0.22 + 0.68 * max(notchPulse, endPulse * 0.85);
        } else if (uProfile == 6) {
          // Ferragens de apoio concentrado
          stress = 0.78 + 0.16 * sin(maxAxisU * 3.1415926);
        } else {
          stress = 0.24 + 0.14 * sin(maxAxisU * 3.1415926);
        }

        diffuseColor.rgb = feaRainbow(stress * uLoadFactor);`
      );
  };

  mat.customProgramCacheKey = () => `stress-heatmap-v3-${profile}`;
  return mat;
}
