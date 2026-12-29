import * as THREE from 'three';
import { BenchGeometryModel } from '../types/workbench';
import { computeBenchTiltPose } from '../utils/tiltKinematics';
import { computeTopLayoutData } from './builders/topLayoutComputed';
import { getWallStripLayoutMm } from '../utils/engine/dimensions';

function createLabelSprite(text: string, bgColor = '#0f172a', textColor = '#38bdf8'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const font = 'bold 22px "JetBrains Mono", monospace';
  const measureCtx = canvas.getContext('2d')!;
  measureCtx.font = font;
  const textW = measureCtx.measureText(text).width;
  const canvasW = Math.max(288, Math.ceil(textW + 48));

  canvas.width = canvasW;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.strokeStyle = textColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(6, 8, canvasW - 12, 48, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvasW / 2, 33);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.4 * (canvasW / 288), 0.09, 1);
  sprite.renderOrder = 10;
  return sprite;
}

function addDimLine(
  parent: THREE.Group,
  start: THREE.Vector3,
  end: THREE.Vector3,
  label: string,
  colorHex: number,
  labelTextColor: string
) {
  const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
  const mat = new THREE.LineBasicMaterial({ color: colorHex, depthTest: false, transparent: true, opacity: 0.9 });
  const line = new THREE.Line(geo, mat);
  line.renderOrder = 9;
  parent.add(line);

  // Marcadores nas pontas
  const tickSize = 0.03;
  const dir = new THREE.Vector3().subVectors(end, start).normalize();
  const perp = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);

  for (const pt of [start, end]) {
    const tGeo = new THREE.BufferGeometry().setFromPoints([
      pt.clone().addScaledVector(perp, -tickSize),
      pt.clone().addScaledVector(perp, tickSize)
    ]);
    parent.add(new THREE.Line(tGeo, mat));
  }

  const mid = start.clone().add(end).multiplyScalar(0.5);
  const sprite = createLabelSprite(label, 'rgba(15, 23, 42, 0.88)', labelTextColor);
  sprite.position.copy(mid);
  parent.add(sprite);
}

export function buildDimensionsGroup(
  model: BenchGeometryModel,
  isFolded: boolean,
  liftOffsetM = 0
): THREE.Group {
  const group = new THREE.Group();
  const L = model.config.tableLengthMm / 1000;
  const D = model.config.tableDepthMm / 1000;
  const H = model.config.workingHeightMm / 1000;
  const wallY = model.dims.wallLedgerHeightMm / 1000;
  const { wallTopOffsetMm } = (model.config.wallBackMode ?? 'full') === 'strips'
    ? getWallStripLayoutMm(model.config)
    : { wallTopOffsetMm: 180 };
  const wallOverallTopMm = Math.max(
    model.dims.wallTopHeightMm,
    model.dims.wallLedgerHeightMm + model.config.tableDepthMm + wallTopOffsetMm
  );
  const wallTopY = wallOverallTopMm / 1000;

  if (isFolded) {
    // Cota de comprimento na parede
    addDimLine(
      group,
      new THREE.Vector3(-L / 2, wallTopY + 0.14, 0.08),
      new THREE.Vector3(+L / 2, wallTopY + 0.14, 0.08),
      `C = ${model.config.tableLengthMm} mm`,
      0x38bdf8,
      '#38bdf8'
    );
    // Cota de altura total na parede (do piso até o topo final do conjunto)
    addDimLine(
      group,
      new THREE.Vector3(L / 2 + 0.22, 0, 0.08),
      new THREE.Vector3(L / 2 + 0.22, wallTopY, 0.08),
      `Topo = ${Math.round(wallOverallTopMm)} mm`,
      0xf59e0b,
      '#fbbf24'
    );
    // Cota do barrote inferior
    addDimLine(
      group,
      new THREE.Vector3(-L / 2 - 0.2, 0, 0.08),
      new THREE.Vector3(-L / 2 - 0.2, wallY, 0.08),
      `Apoio = ${model.dims.wallLedgerHeightMm} mm`,
      0x10b981,
      '#34d399'
    );
  } else {
    const openPose = computeBenchTiltPose({
      D,
      H,
      effTopT: model.dims.effectiveTopT / 1000,
      apronT: model.dims.wallLedgerT / 1000,
      apronH: model.dims.wallLedgerH / 1000,
      lipT: (model.config.wallStripMaterialMode ?? 'lumber') === 'plywood' ? model.dims.backPanelThicknessMm / 1000 : 0.02,
      backT: (model.config.wallBackMode ?? 'full') === 'strips' && (model.config.wallStripMaterialMode ?? 'lumber') !== 'plywood' ? 0.02 : model.dims.backPanelThicknessMm / 1000,
      ov: Math.max(0, (model.config.wallLipWidthMm ?? 100) - model.dims.wallLedgerH) / 1000,
      legFrameD: model.dims.legFrameDepth / 1000,
      legD: model.dims.legD / 1000,
      wallY,
      tiltProg: 1,
      rollProg: 1
    });
    const zBack = openPose.benchZ - D / 2;
    const zFront = openPose.benchZ + D / 2;
    const topH = H + liftOffsetM;
    const topHMm = Math.round(topH * 1000);
    // Comprimento L
    addDimLine(
      group,
      new THREE.Vector3(-L / 2, topH + 0.12, zFront),
      new THREE.Vector3(+L / 2, topH + 0.12, zFront),
      `C = ${model.config.tableLengthMm} mm`,
      0x38bdf8,
      '#38bdf8'
    );
    // Profundidade D
    addDimLine(
      group,
      new THREE.Vector3(L / 2 + 0.16, topH + 0.04, zBack),
      new THREE.Vector3(L / 2 + 0.16, topH + 0.04, zFront),
      `P = ${model.config.tableDepthMm} mm`,
      0x10b981,
      '#34d399'
    );
    // Altura H (sempre da base 0 até a face superior do tampo, incluindo elevação dos rodízios retráteis quando baixados)
    addDimLine(
      group,
      new THREE.Vector3(L / 2 + 0.22, 0, zFront),
      new THREE.Vector3(L / 2 + 0.22, topH, zFront),
      `A = ${topHMm} mm`,
      0xf59e0b,
      '#fbbf24'
    );

    // Cotas da Prateleira Inferior (quando ativa)
    if (model.config.includeLowerShelf) {
      const shelfL = model.dims.lowerShelfLength / 1000;
      const shelfD = model.dims.lowerShelfDepth / 1000;
      const liftMm = Math.round(liftOffsetM * 1000);
      const shelfTopMm = Math.round(
        model.config.stretcherHeightFromFloorMm +
          model.dims.strH / 2 +
          model.config.shelfThicknessMm +
          liftMm
      );
      const shelfTopY = shelfTopMm / 1000;
      const zCenter = (zBack + zFront) / 2;

      // Comprimento da prateleira
      addDimLine(
        group,
        new THREE.Vector3(-shelfL / 2, shelfTopY + 0.03, zCenter + shelfD / 2 + 0.08),
        new THREE.Vector3(+shelfL / 2, shelfTopY + 0.03, zCenter + shelfD / 2 + 0.08),
        `Prateleira C = ${model.dims.lowerShelfLength} mm`,
        0xa78bfa,
        '#c4b5fd'
      );

      // Profundidade da prateleira
      addDimLine(
        group,
        new THREE.Vector3(-L / 2 - 0.14, shelfTopY + 0.02, zCenter - shelfD / 2),
        new THREE.Vector3(-L / 2 - 0.14, shelfTopY + 0.02, zCenter + shelfD / 2),
        `Prateleira P = ${model.dims.lowerShelfDepth} mm`,
        0x2dd4bf,
        '#5eead4'
      );

      // Altura do topo da prateleira superior ao piso (ao lado da régua A = altura total)
      addDimLine(
        group,
        new THREE.Vector3(L / 2 + 0.38, 0, zFront),
        new THREE.Vector3(L / 2 + 0.38, shelfTopY, zFront),
        `Prateleira 1 = ${shelfTopMm} mm`,
        0xf472b6,
        '#f9a8d4'
      );

      // Altura do topo da 2ª prateleira (base) ao piso, quando ativa
      if (model.config.includeBottomShelf) {
        const bShelfT = model.config.bottomShelfThicknessMm ?? model.config.shelfThicknessMm;
        const baseCasterOffset = model.config.flipCasters ? 0 : model.dims.casterHeightMm;
        const minBottomH = Math.ceil((baseCasterOffset + model.dims.railH + 5) / 5) * 5;
        const maxBottomH = Math.max(
          minBottomH,
          Math.floor(
            (model.config.stretcherHeightFromFloorMm - model.dims.strH / 2 - bShelfT - 20) / 5
          ) * 5
        );
        const effectiveBottomH = Math.min(
          maxBottomH,
          Math.max(minBottomH, model.config.bottomShelfHeightFromFloorMm ?? minBottomH)
        );
        const bottomShelfTopMm = Math.round(effectiveBottomH + bShelfT + liftMm);
        const bottomShelfTopY = bottomShelfTopMm / 1000;
        addDimLine(
          group,
          new THREE.Vector3(L / 2 + 0.54, 0, zFront),
          new THREE.Vector3(L / 2 + 0.54, bottomShelfTopY, zFront),
          `Prateleira 2 = ${bottomShelfTopMm} mm`,
          0xfb923c,
          '#fdba74'
        );
      }
    }

    // Cota de distância entre os 2 T-Tracks da Tupia (quando por zona)
    if (model.config.includeTTrack) {
      const topLayout = computeTopLayoutData(model);
      if (topLayout.isZoned && topLayout.hasRouterCutout) {
        const leftTrack = topLayout.zonedTransTracks.find((t) => t.label.includes('Esq. Tupia'));
        const rightTrack = topLayout.zonedTransTracks.find((t) => t.label.includes('Dir. Tupia'));
        if (leftTrack && rightTrack && rightTrack.x > leftTrack.x + 0.02) {
          const distMm = Math.round((rightTrack.x - leftTrack.x) * 1000);
          const dimZ = openPose.benchZ + Math.max(-D / 2 + 0.14, Math.min(D / 2 - 0.14, topLayout.routerCenterZ - 0.16));
          addDimLine(
            group,
            new THREE.Vector3(leftTrack.x, topH + 0.04, dimZ),
            new THREE.Vector3(rightTrack.x, topH + 0.04, dimZ),
            `T-Tracks = ${distMm} mm`,
            0xf43f5e,
            '#fb7185'
          );
        }
      }
    }
  }

  return group;
}
