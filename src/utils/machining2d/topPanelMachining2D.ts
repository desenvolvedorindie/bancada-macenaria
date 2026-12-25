import { DerivedDimensions, WorkbenchConfig } from '../../types/workbench';
import { computeCenterRibXsMm, computeMiterCutoutBoundsMm } from '../optimizer/miterBounds';
import { appendTopTracksAndDogHoles2D } from './topPanelTracksAndHoles2D';
import { MachiningShape2D } from './types';

export function appendTopPanelMachining2D(
  shapes: MachiningShape2D[],
  origL: number,
  origW: number,
  config: WorkbenchConfig,
  dims: DerivedDimensions
): void {
  const ov = config.overhangMm;
  const L = origL;
  const D = origW;
  const isBackOnlyOvTop = config.overhangMode === 'back_only';
  const baseCornerR = Math.min(25, L * 0.45, D * 0.45);
  const cornerR = ov <= 0 ? 0 : isBackOnlyOvTop ? Math.min(baseCornerR, ov) : baseCornerR;
  const roundCorners: Array<'tl' | 'tr' | 'bl' | 'br'> =
    ov <= 0 ? [] : isBackOnlyOvTop ? ['tl', 'tr'] : ['tl', 'tr', 'bl', 'br'];

  for (const corner of roundCorners) {
    shapes.push({
      kind: 'cornerArc',
      category: 'rounding',
      corner,
      r: cornerR,
      origL: L,
      origW: D,
      color: '#f97316',
      label: 'Arredondamento de Quina (Tampo)',
      sizeLabel: `Raio R ${Math.round(cornerR)} mm (${roundCorners.length} cantos)`
    });
  }

  shapes.push({
    kind: 'rect',
    category: 'rounding',
    x: cornerR,
    y: 0,
    w: Math.max(20, L - 2 * cornerR),
    h: 3,
    color: '#f97316',
    fill: 'rgba(249, 115, 22, 0.22)',
    dashed: true,
    label: 'Quebra-Quina Traseiro (Apoio no Barrote)',
    sizeLabel: 'R2–R3 mm inf./sup. (preserva apoio plano sobre o barrote)'
  });

  const frameL = dims.frameL;
  const frameD = dims.frameD;
  const innerFrameD = dims.innerFrameD;
  const hingeAbsXTop = frameL / 2 - dims.apronT - dims.legW;

  const isBackOnlyOv = config.overhangMode === 'back_only';
  const sideOv = isBackOnlyOv ? 0 : ov;
  const frontOv = isBackOnlyOv ? 0 : ov;
  const frameOffsetZ = isBackOnlyOv ? ov / 2 : 0;

  shapes.push({
    kind: 'rect',
    category: 'box',
    x: sideOv,
    y: ov,
    w: frameL,
    h: frameD,
    color: '#10b981',
    fill: 'none',
    dashed: true,
    label: 'Caixa Estrutural (Contorno Externo)',
    sizeLabel: `${Math.round(frameL)} × ${Math.round(frameD)} mm (${isBackOnlyOv ? `beiral traseiro ${ov} mm` : `beiral ${ov} mm`})`
  });
  shapes.push({
    kind: 'rect',
    category: 'box',
    x: sideOv + dims.apronT,
    y: ov + dims.apronT,
    w: dims.innerFrameL,
    h: dims.innerFrameD,
    color: '#10b981',
    fill: 'none',
    dashed: true,
    label: 'Caixa Estrutural (Contorno Interno)',
    sizeLabel: `${Math.round(dims.innerFrameL)} × ${Math.round(dims.innerFrameD)} mm (parede ${dims.apronT} mm)`
  });

  const ribXsMm = computeCenterRibXsMm(config, dims);
  for (const rx of ribXsMm) {
    shapes.push({
      kind: 'rect',
      category: 'box',
      x: L / 2 + rx - dims.strT / 2,
      y: ov + dims.apronT,
      w: dims.strT,
      h: dims.innerFrameD,
      color: '#10b981',
      fill: 'rgba(16, 185, 129, 0.08)',
      dashed: true,
      label: 'Travessa Divisória do Quadro (Caixa)',
      sizeLabel: `${dims.strT} × ${Math.round(dims.innerFrameD)} mm`
    });
  }

  const sawCutAlongX = 690;
  const sawCutAlongZ = 690;
  const sawMaxInnerHalfX = Math.max(sawCutAlongX / 2, hingeAbsXTop);
  const sawTotalSpanX = sawMaxInnerHalfX * 2;
  const maxInnerHalfX = Math.max(sawCutAlongX / 2, hingeAbsXTop - 55);
  const totalSpanX = maxInnerHalfX * 2;
  const hasSaw =
    Boolean(config.includeTableSaw) &&
    sawTotalSpanX >= sawCutAlongX &&
    innerFrameD >= sawCutAlongZ - (frontOv + dims.apronT);

  const maxSawTravel = Math.max(0, sawTotalSpanX - sawCutAlongX);
  const sawTravel =
    config.tableSawOffsetMm !== undefined
      ? Math.max(0, Math.min(maxSawTravel, config.tableSawOffsetMm))
      : maxSawTravel;
  const cutCenterX = L / 2 - sawMaxInnerHalfX + sawCutAlongX / 2 + sawTravel;
  const cutX0 = cutCenterX - sawCutAlongX / 2;
  const cutX1 = cutCenterX + sawCutAlongX / 2;
  const cutY0 = D - sawCutAlongZ;

  if (hasSaw) {
    shapes.push({
      kind: 'rect',
      category: 'tableSaw',
      x: Math.max(0, cutX0),
      y: Math.max(0, cutY0),
      w: Math.min(L, cutX1) - Math.max(0, cutX0),
      h: D - Math.max(0, cutY0),
      color: '#f43f5e',
      fill: 'rgba(244, 63, 94, 0.22)',
      dashed: true,
      label: 'Recorte Bosch GTS 254',
      sizeLabel: `${Math.round(Math.min(L, cutX1) - Math.max(0, cutX0))} × ${Math.round(D - Math.max(0, cutY0))} mm (passante)`
    });
  }

  const isFnicelC8 = (config.routerKitId ?? 'plate_205x164') === 'fnicel_c8_240x200';
  const routerRotDeg = config.routerRotationDeg ?? 0;
  const routerIsRot90 = routerRotDeg === 90 || routerRotDeg === 270;
  const baseRouterW = isFnicelC8 ? 240 : 205;
  const baseRouterD = isFnicelC8 ? 200 : 164;
  const routerPlateW = routerIsRot90 ? baseRouterD : baseRouterW;
  const routerPlateD = routerIsRot90 ? baseRouterW : baseRouterD;
  const baseThroughW = isFnicelC8 ? 170 : 136;
  const baseThroughD = isFnicelC8 ? 140 : 136;
  const routerThroughW = routerIsRot90 ? baseThroughD : baseThroughW;
  const routerThroughD = routerIsRot90 ? baseThroughW : baseThroughD;
  const hasRouter =
    Boolean(config.includeRouterTable) &&
    totalSpanX >= routerPlateW &&
    innerFrameD >= routerPlateD + 20;
  const maxRouterX = Math.max(0, maxInnerHalfX * 2 - routerPlateW);
  const routerTravelX =
    config.routerOffsetXMm !== undefined
      ? Math.max(0, Math.min(maxRouterX, config.routerOffsetXMm))
      : maxRouterX * 0.15;
  const routerCX = L / 2 - maxInnerHalfX + routerPlateW / 2 + routerTravelX;

  const maxRouterZ = Math.max(0, innerFrameD - routerPlateD - 20);
  const routerTravelZ =
    config.routerOffsetZMm !== undefined
      ? Math.max(0, Math.min(maxRouterZ, config.routerOffsetZMm))
      : maxRouterZ * 0.5;
  const routerCY = D / 2 + frameOffsetZ - (innerFrameD / 2 - 10) + routerPlateD / 2 + routerTravelZ;

  if (hasRouter) {
    shapes.push({
      kind: 'rect',
      category: 'router',
      x: routerCX - routerPlateW / 2,
      y: routerCY - routerPlateD / 2,
      w: routerPlateW,
      h: routerPlateD,
      color: '#a855f7',
      fill: 'rgba(168, 85, 247, 0.2)',
      dashed: true,
      label: isFnicelC8 ? 'Rebaixo Placa FNICEL C8 240×200' : 'Rebaixo Tupia RT0700',
      sizeLabel: `${routerPlateW} × ${routerPlateD} mm (prof. 5 mm)`
    });
    shapes.push({
      kind: 'rect',
      category: 'router',
      x: routerCX - routerThroughW / 2,
      y: routerCY - routerThroughD / 2,
      w: routerThroughW,
      h: routerThroughD,
      color: '#c084fc',
      fill: 'rgba(192, 132, 252, 0.32)',
      label: isFnicelC8 ? 'Furo Passante Placa FNICEL C8' : 'Furo Passante Tupia RT0700',
      sizeLabel: `${routerThroughW} × ${routerThroughD} mm (passante)`
    });
  }

  const mbTop = computeMiterCutoutBoundsMm(config, dims);
  const miterRotDeg = mbTop.rotDeg;
  const miterIsRot90 = mbTop.isRot90;
  const hasMiter = mbTop.hasMiter;
  const mCutCX = L / 2 + mbTop.mCutCX;
  const mCutX0 = L / 2 + mbTop.mCutMinX;
  const mCutX1 = L / 2 + mbTop.mCutMaxX;
  const mCutY0 = D / 2 + mbTop.mCutMinZ;
  const mCutY1 = D / 2 + mbTop.mCutMaxZ;
  const mCutDrawW = Math.min(L, mCutX1) - Math.max(0, mCutX0);
  const mCutDrawH = Math.min(D, mCutY1) - Math.max(0, mCutY0);

  if (hasMiter && mCutDrawW > 0 && mCutDrawH > 0) {
    shapes.push({
      kind: 'rect',
      category: 'miterSaw',
      x: Math.max(0, mCutX0),
      y: Math.max(0, mCutY0),
      w: mCutDrawW,
      h: mCutDrawH,
      color: '#3b82f6',
      fill: 'rgba(59, 130, 246, 0.22)',
      dashed: true,
      label: 'Rebaixo Serra de Esquadria Bosch 254 mm',
      sizeLabel: `${Math.round(mCutDrawW)} × ${Math.round(mCutDrawH)} mm (passante p/ apoio -100 mm)`
    });
  }

  appendTopTracksAndDogHoles2D(shapes, config, dims, {
    L,
    D,
    ov,
    frontOv,
    sideOv,
    frameOffsetZ,
    hasSaw,
    cutCenterX,
    cutX0,
    cutX1,
    cutY0,
    hasRouter,
    routerCX,
    routerCY,
    routerPlateW,
    routerPlateD,
    hasMiter,
    miterIsRot90,
    miterRotDeg,
    mCutCX,
    mCutX0,
    mCutX1,
    mCutY0,
    mCutY1,
    ribXsMm
  });
}
