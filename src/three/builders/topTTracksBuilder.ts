import * as THREE from 'three';
import type { SceneBuildContext } from './sceneBuildTypes';
import type { TopLayoutData } from './topLayoutComputed';

export function buildTopTTracksSection(ctx: SceneBuildContext, layout: TopLayoutData) {
  const { config, dims } = ctx.model;
  if (!config.includeTTrack) return;

  const {
    D, ovM, apronT, countZ, startZ,
    hasMiterCutout, miterIsRot90, miterOpenLeft, miterOpenRight, mCutCenterX,
    tTrackLayout, isZoned, isLShape, cornerLen, cornerGap,
    tTrackBackZ, tTrackMidZ, tTrackFrontZ, hasFrontLine,
    transLeftX, transRightX, tTrackLeftBound, tTrackRightBound,
    zonedTransTracks, filterTrackX, filterTrackZ
  } = layout;

  const effTopTM = dims.effectiveTopT / 1000;
  const tColorHex =
    config.tTrackColor === 'blue' ? 0x2563eb : config.tTrackColor === 'red' ? 0xdc2626 : 0xe2e8f0;
  const aluMat = new THREE.MeshStandardMaterial({
    color: tColorHex,
    metalness: config.tTrackColor && config.tTrackColor !== 'white' ? 0.55 : 0.78,
    roughness: config.tTrackColor && config.tTrackColor !== 'white' ? 0.32 : 0.25
  });
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.3, roughness: 0.75 });
  const colorLabel =
    config.tTrackColor === 'blue'
      ? 'Alumínio Anodizado Azul'
      : config.tTrackColor === 'red'
        ? 'Alumínio Anodizado Vermelho'
        : 'Alumínio Anodizado Branco/Prata';

  const addTTrackBar = (
    lenM: number,
    cx: number,
    cz: number,
    alongZ: boolean,
    customLabel = 'Trilho T-Track Alumínio Anodizado',
    customModule = 'Acessórios do Tampo'
  ) => {
    const h = 0.0095;
    const parts = lenM > 1.001 ? Math.ceil(lenM / 1.0) : 1;
    let rem = lenM;
    let cursor = -lenM / 2;
    for (let p = 1; p <= parts; p++) {
      const segLen = parts === 1 ? lenM : Math.min(1.0, rem);
      rem -= segLen;
      const visualSegLen = parts > 1 ? Math.max(0.02, segLen - 0.001) : segLen;
      const segCenterOffset = cursor + segLen / 2;
      cursor += segLen;

      const px = alongZ ? cx : cx + segCenterOffset;
      const pz = alongZ ? cz + segCenterOffset : cz;
      const w = alongZ ? 0.019 : visualSegLen;
      const d = alongZ ? visualSegLen : 0.019;
      const partLabel = parts > 1 ? `${customLabel} (Barra ${p}/${parts})` : customLabel;
      const dimLabel = `${Math.round(segLen * 1000)} × 19 × 9,5 mm`;

      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), aluMat.clone());
      rail.position.set(px, effTopTM - h / 2 + 0.0005, pz);
      ctx.tagPart(rail, 'hw_ttrack', partLabel, customModule, dimLabel, colorLabel);
      ctx.registerExplode(rail, 0, 0.07, 0);
      ctx.topGroup.add(rail);

      const slotW = alongZ ? 0.0085 : visualSegLen;
      const slotD = alongZ ? visualSegLen : 0.0085;
      const slot = new THREE.Mesh(new THREE.BoxGeometry(slotW, 0.002, slotD), slotMat.clone());
      slot.position.set(px, effTopTM - 0.0002, pz);
      ctx.tagPart(slot, 'hw_ttrack', partLabel, customModule, dimLabel, colorLabel);
      ctx.registerExplode(slot, 0, 0.07, 0);
      ctx.topGroup.add(slot);
    }
  };

  const addCornerPiece = (cx: number, cz: number, dirX: number, dirZ: number, otherDirX: number, otherDirZ: number) => {
    const h = 0.0095;
    const halfW = 0.0095;
    const slotHalf = 0.00425;
    const len = cornerLen;

    const buildMiterShape = (hw: number) => {
      const s = new THREE.Shape();
      if (dirX !== 0) {
        const oy = -otherDirZ;
        s.moveTo(-dirX * hw, -oy * hw);
        s.lineTo(dirX * hw, oy * hw);
        s.lineTo(dirX * len, oy * hw);
        s.lineTo(dirX * len, -oy * hw);
        s.closePath();
      } else {
        const sz = -dirZ;
        s.moveTo(-otherDirX * hw, -sz * hw);
        s.lineTo(otherDirX * hw, sz * hw);
        s.lineTo(otherDirX * hw, sz * len);
        s.lineTo(-otherDirX * hw, sz * len);
        s.closePath();
      }
      return s;
    };

    const geo = new THREE.ExtrudeGeometry(buildMiterShape(halfW), { depth: h, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const cornerMesh = new THREE.Mesh(geo, aluMat.clone());
    cornerMesh.position.set(cx, effTopTM - h + 0.0005, cz);
    ctx.tagPart(
      cornerMesh,
      'hw_ttrack_corner',
      'Conector de Quina T-Track 100 mm (45°)',
      'Acessórios do Tampo',
      '100 × 19 × 9,5 mm (Meia-Esquadria 45°)',
      colorLabel
    );
    ctx.registerExplode(cornerMesh, 0, 0.075, 0);
    ctx.topGroup.add(cornerMesh);

    const slotGeo = new THREE.ExtrudeGeometry(buildMiterShape(slotHalf), { depth: 0.002, bevelEnabled: false });
    slotGeo.rotateX(-Math.PI / 2);
    const slotMesh = new THREE.Mesh(slotGeo, slotMat.clone());
    slotMesh.position.set(cx, effTopTM - 0.0011, cz);
    ctx.tagPart(
      slotMesh,
      'hw_ttrack_corner',
      'Conector de Quina T-Track 100 mm (45°)',
      'Acessórios do Tampo',
      '100 × 19 × 9,5 mm (Meia-Esquadria 45°)',
      colorLabel
    );
    ctx.registerExplode(slotMesh, 0, 0.075, 0);
    ctx.topGroup.add(slotMesh);
  };

  const showBackTrack = !isZoned || !hasMiterCutout || !miterIsRot90;
  const backSegs = showBackTrack ? filterTrackX(tTrackBackZ, [[tTrackLeftBound, tTrackRightBound]]) : [];
  for (const [x0, x1] of backSegs) {
    addTTrackBar(
      x1 - x0,
      (x0 + x1) / 2,
      tTrackBackZ,
      false,
      isZoned && hasMiterCutout ? 'Trilho T-Track (Batente Esquadria)' : 'Trilho T-Track Alumínio Anodizado',
      isZoned && hasMiterCutout ? 'Zona Serra de Esquadria' : 'Acessórios do Tampo'
    );
  }

  const frontSegs = hasFrontLine ? filterTrackX(tTrackFrontZ, [[tTrackLeftBound, tTrackRightBound]]) : [];
  for (const [x0, x1] of frontSegs) {
    addTTrackBar(
      x1 - x0,
      (x0 + x1) / 2,
      tTrackFrontZ,
      false,
      isZoned ? 'Trilho T-Track (Fixação Frontal)' : 'Trilho T-Track Alumínio Anodizado',
      'Acessórios do Tampo'
    );
  }

  if (tTrackLayout === 'double_long') {
    const midSegs = filterTrackX(tTrackMidZ, [[tTrackLeftBound, tTrackRightBound]]);
    for (const [x0, x1] of midSegs) {
      addTTrackBar(x1 - x0, (x0 + x1) / 2, tTrackMidZ, false);
    }
  } else if (isZoned) {
    for (const tr of zonedTransTracks) {
      const transSegs = filterTrackZ(tr.x, [[tr.z0, tr.z1]]);
      for (const [z0, z1] of transSegs) {
        addTTrackBar(z1 - z0, tr.x, (z0 + z1) / 2, true, tr.label, tr.module);
      }
    }
  } else {
    const endFrontZ = hasFrontLine
      ? tTrackFrontZ + 0.0095
      : countZ >= 2
        ? -startZ - 0.02
        : D / 2 - ovM - apronT - 0.06;
    for (const sideX of [transLeftX, transRightX]) {
      const miterBlocksSide =
        hasMiterCutout &&
        ((sideX < 0 && miterOpenLeft) || (sideX > 0 && miterOpenRight) || Math.abs(mCutCenterX - sideX) < 0.55);
      if (miterBlocksSide) continue;
      const isRight = sideX > 0;
      const backTouchesCorner = backSegs.some(([a, b]) =>
        isRight ? Math.abs(b - tTrackRightBound) < 0.005 : Math.abs(a - tTrackLeftBound) < 0.005
      );
      const frontTouchesCorner =
        hasFrontLine &&
        frontSegs.some(([a, b]) =>
          isRight ? Math.abs(b - tTrackRightBound) < 0.005 : Math.abs(a - tTrackLeftBound) < 0.005
        );
      const sideZ0 = isLShape && backTouchesCorner ? tTrackBackZ + cornerLen + cornerGap : tTrackBackZ - 0.0095;
      const sideZ1 = isLShape && frontTouchesCorner ? tTrackFrontZ - cornerLen - cornerGap : endFrontZ;
      const transSegs = filterTrackZ(sideX, [[sideZ0, sideZ1]]);
      for (const [z0, z1] of transSegs) {
        addTTrackBar(z1 - z0, sideX, (z0 + z1) / 2, true);
      }
      if (isLShape) {
        const horizDirX = isRight ? -1 : 1;
        const transTouchesBack = transSegs.some(([a]) => Math.abs(a - sideZ0) < 0.005);
        if (backTouchesCorner && transTouchesBack) {
          addCornerPiece(sideX, tTrackBackZ, horizDirX, 0, horizDirX, 1);
          addCornerPiece(sideX, tTrackBackZ, 0, 1, horizDirX, 1);
        }
        const transTouchesFront = transSegs.some(([, b]) => Math.abs(b - sideZ1) < 0.005);
        if (frontTouchesCorner && transTouchesFront) {
          addCornerPiece(sideX, tTrackFrontZ, horizDirX, 0, horizDirX, -1);
          addCornerPiece(sideX, tTrackFrontZ, 0, -1, horizDirX, -1);
        }
      }
    }
  }
}
