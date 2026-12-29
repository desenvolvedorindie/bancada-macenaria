import * as THREE from 'three';
import { createWoodTexture } from '../textures';
import type { SceneBuildContext } from './sceneBuildTypes';
import type { TopLayoutData } from './topLayoutComputed';

export function buildViseSection(ctx: SceneBuildContext, layout: TopLayoutData) {
  const { config, dims } = ctx.model;
  if (!config.includeVise) return;

  const L = config.tableLengthMm / 1000;
  const frameL = dims.frameL / 1000;
  const frameD = dims.frameD / 1000;
  const apronT = dims.apronT / 1000;
  const apronH = dims.apronH / 1000;
  const effTopTM = dims.effectiveTopT / 1000;
  const frameOffsetZ = layout.isBackOnlyOverhang ? layout.ovM / 2 : 0;

  const viseMechY = -Math.min(apronH - 0.025, Math.max(0.032, apronH * 0.42));
  const visePos = config.visePosition ?? 'front_left';
  const viseFrontU =
    visePos === 'front_right'
      ? L / 2 - layout.sideOvM - apronT - 0.19
      : -L / 2 + layout.sideOvM + apronT + 0.19;

  const viseGroup = new THREE.Group();
  const viseWoodMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture('#8b5a2b', '#5c3a1a', true),
    roughness: 0.58,
    metalness: 0.04
  });

  const jawTopY = effTopTM - 0.002;
  const jawBotY = viseMechY - 0.034;
  const jawWoodH = Math.max(0.072, jawTopY - jawBotY);
  const jawCenterY = (jawTopY + jawBotY) / 2;
  const rearThick = 0.038;

  const rearCenter = new THREE.Mesh(new THREE.BoxGeometry(0.25, jawWoodH, rearThick), viseWoodMat);
  rearCenter.position.set(0, jawCenterY, rearThick / 2);
  viseGroup.add(rearCenter);

  const earH = 0.044;
  for (const ex of [-0.15, 0.15]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.05, earH, rearThick * 0.85), viseWoodMat);
    ear.position.set(ex, viseMechY, (rearThick * 0.85) / 2);
    viseGroup.add(ear);

    const earBolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, rearThick + apronT + 0.015, 10),
      ctx.hingeSteelMat
    );
    earBolt.rotation.x = Math.PI / 2;
    earBolt.position.set(ex, viseMechY, (rearThick - apronT) / 2);
    viseGroup.add(earBolt);
  }

  const openGap = 0.04;
  const frontThick = 0.042;
  const frontCenterZ = rearThick + openGap + frontThick / 2;
  const movingWoodJaw = new THREE.Mesh(new THREE.BoxGeometry(0.25, jawWoodH, frontThick), viseWoodMat);
  movingWoodJaw.position.set(0, jawCenterY, frontCenterZ);
  ctx.tagPart(
    movingWoodJaw,
    'hw_vise',
    'Morsa de Bancada Madeira 250 mm',
    'Acessórios do Tampo',
    'Mordente frontal 250 mm • Traseiro 350 mm • Fuso 1/2"',
    'Madeira Maciça + Aço'
  );
  viseGroup.add(movingWoodJaw);

  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.064, 0.016), viseWoodMat);
  frontTrim.position.set(0, viseMechY, rearThick + openGap + frontThick + 0.008);
  viseGroup.add(frontTrim);

  const hubBlock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.052, 0.055), viseWoodMat);
  hubBlock.position.set(0, viseMechY, rearThick + openGap + frontThick + 0.042);
  viseGroup.add(hubBlock);

  const rodLen = 0.24;
  const rodCenterZ = rearThick + openGap + frontThick / 2 - rodLen / 2 + 0.01;
  for (const gx of [-0.085, 0, 0.085]) {
    const rRad = gx === 0 ? 0.0075 : 0.007;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(rRad, rRad, rodLen, 12), ctx.hingeSteelMat);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(gx, viseMechY, rodCenterZ);
    viseGroup.add(rod);
  }

  const tommyBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.21, 12), ctx.hingeSteelMat);
  tommyBar.rotation.z = Math.PI / 3;
  tommyBar.position.set(0, viseMechY, rearThick + openGap + frontThick + 0.054);
  viseGroup.add(tommyBar);
  for (const endS of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.026, 12), viseWoodMat);
    cap.rotation.z = Math.PI / 3;
    cap.position.set(
      -endS * Math.sin(Math.PI / 3) * 0.105,
      viseMechY + endS * Math.cos(Math.PI / 3) * 0.105,
      rearThick + openGap + frontThick + 0.054
    );
    viseGroup.add(cap);
  }

  if (visePos === 'side_right') {
    viseGroup.rotation.y = Math.PI / 2;
    viseGroup.position.set(frameL / 2, 0, frameOffsetZ);
  } else {
    viseGroup.position.set(viseFrontU, 0, frameOffsetZ + frameD / 2);
  }
  viseGroup.name = 'hw_vise_group';
  ctx.topGroup.add(viseGroup);
}
