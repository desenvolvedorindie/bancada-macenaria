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

  let tTrackSegSeq = 0;

  const addTTrackBar = (
    lenM: number,
    cx: number,
    cz: number,
    alongZ: boolean,
    customLabel = 'Trilho T-Track Alumínio Anodizado',
    customModule = 'Acessórios do Tampo',
    customKey = 'hw_ttrack'
  ) => {
    const h = 0.0095;
    const maxBarM = Math.max(0.2, (config.tTrackBarLengthMm ?? 1000) / 1000);
    const parts = lenM > maxBarM + 0.001 ? Math.ceil(lenM / maxBarM) : 1;
    let rem = lenM;
    let cursor = -lenM / 2;
    for (let p = 1; p <= parts; p++) {
      const segLen = parts === 1 ? lenM : Math.min(maxBarM, rem);
      rem -= segLen;
      const visualSegLen = segLen;
      const segCenterOffset = cursor + segLen / 2;
      cursor += segLen;

      const px = alongZ ? cx : cx + segCenterOffset;
      const pz = alongZ ? cz + segCenterOffset : cz;
      const w = alongZ ? 0.019 : visualSegLen;
      const d = alongZ ? visualSegLen : 0.019;
      const partLabel = parts > 1 ? `${customLabel} (Barra ${p}/${parts})` : customLabel;
      const dimLabel = `${Math.round(segLen * 1000)} × 19 × 9,5 mm`;

      const segId = `ttrack_top_${++tTrackSegSeq}`;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), aluMat.clone());
      rail.position.set(px, effTopTM - h / 2 + 0.0005, pz);
      rail.userData.tTrackSegId = segId;
      ctx.tagPart(rail, customKey, partLabel, customModule, dimLabel, colorLabel);
      ctx.registerExplode(rail, 0, 0.07, 0);
      ctx.topGroup.add(rail);

      const slotW = alongZ ? 0.0085 : visualSegLen;
      const slotD = alongZ ? visualSegLen : 0.0085;
      const slot = new THREE.Mesh(new THREE.BoxGeometry(slotW, 0.002, slotD), slotMat.clone());
      slot.position.set(px, effTopTM - 0.0002, pz);
      slot.userData.tTrackSegId = segId;
      ctx.tagPart(slot, customKey, partLabel, customModule, dimLabel, colorLabel);
      ctx.registerExplode(slot, 0, 0.07, 0);
      ctx.topGroup.add(slot);
    }
  };

  const addIntersectionPiece = (ix: number, iz: number) => {
    const h = 0.0095;
    const baseH = 0.003;
    const lipH = h - baseH;
    const wingLen = (cornerLen - 0.019) / 2; // 0.0405 m
    const lipW = 0.00525;
    const lipOffsetX = 0.0095 - lipW / 2;
    const wingOffsetZ = 0.0095 + wingLen / 2;
    const baseY = effTopTM - h + baseH / 2 + 0.0005;
    const lipY = effTopTM - lipH / 2 + 0.0005;
    const holeGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 0.0012, 12);

    const interSegId = `ttrack_inter_${++tTrackSegSeq}`;
    const tagInter = (m: THREE.Mesh) => {
      m.userData.tTrackSegId = interSegId;
      ctx.tagPart(
        m,
        'hw_ttrack_corner',
        'Interseção T-Track 100 mm',
        'Acessórios do Tampo',
        '100 × 19 × 9,5 mm (Junção 90°)',
        colorLabel
      );
      ctx.registerExplode(m, 0, 0.075, 0);
      ctx.topGroup.add(m);
    };

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.019, baseH, cornerLen), aluMat.clone());
    base.position.set(ix, baseY, iz);
    tagInter(base);

    const centerSlot = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.001, 0.019), slotMat.clone());
    centerSlot.position.set(ix, effTopTM - h + baseH + 0.0003, iz);
    tagInter(centerSlot);

    for (const sz of [-1, 1]) {
      const wz = iz + sz * wingOffsetZ;
      for (const sx of [-1, 1]) {
        const lip = new THREE.Mesh(new THREE.BoxGeometry(lipW, lipH, wingLen), aluMat.clone());
        lip.position.set(ix + sx * lipOffsetX, lipY, wz);
        tagInter(lip);
      }
      const wingSlot = new THREE.Mesh(new THREE.BoxGeometry(0.0085, 0.002, wingLen), slotMat.clone());
      wingSlot.position.set(ix, effTopTM - 0.0002, wz);
      tagInter(wingSlot);

      const screwHole = new THREE.Mesh(holeGeo, slotMat.clone());
      screwHole.position.set(ix, effTopTM - h + baseH + 0.0008, iz + sz * 0.03);
      tagInter(screwHole);
    }
  };

  const splitByIntersections = (segs: Array<[number, number]>, zLine: number, pts: Array<{ x: number; z: number }>) => {
    let out = segs;
    for (const pt of pts) {
      if (Math.abs(pt.z - zLine) > 0.005) continue;
      const next: Array<[number, number]> = [];
      for (const [a, b] of out) {
        const c0 = pt.x - 0.0095;
        const c1 = pt.x + 0.0095;
        if (c1 <= a + 0.001 || c0 >= b - 0.001) {
          next.push([a, b]);
        } else {
          if (c0 - a >= 0.01) next.push([a, c0]);
          if (b - c1 >= 0.01) next.push([c1, b]);
        }
      }
      out = next;
    }
    return out;
  };

  const showBackTrack = !isZoned || !hasMiterCutout || !miterIsRot90;
  const rawBackSegs = showBackTrack ? filterTrackX(tTrackBackZ, [[tTrackLeftBound, tTrackRightBound]]) : [];
  const rawFrontSegs = hasFrontLine ? filterTrackX(tTrackFrontZ, [[tTrackLeftBound, tTrackRightBound]]) : [];
  const showMidTrack = tTrackLayout === 'double_long';
  const rawMidSegs = showMidTrack ? filterTrackX(tTrackMidZ, [[tTrackLeftBound, tTrackRightBound]]) : [];
  const intersections: Array<{ x: number; z: number }> = [];
  const pushIntersection = (x: number, z: number) => {
    if (!intersections.some((p) => Math.abs(p.x - x) < 0.005 && Math.abs(p.z - z) < 0.005)) {
      intersections.push({ x, z });
    }
  };

  if (tTrackLayout === 'double_long') {
    for (const [x0, x1] of rawMidSegs) {
      addTTrackBar(x1 - x0, (x0 + x1) / 2, tTrackMidZ, false, 'Trilho T-Track Central', 'Acessórios do Tampo', 'hw_ttrack_mid');
    }
  } else if (isZoned) {
    for (const tr of zonedTransTracks) {
      const transSegs = filterTrackZ(tr.x, [[tr.z0, tr.z1]]);
      const trKey = tr.label.includes('Esq. Tupia')
        ? 'hw_ttrack_router_left'
        : tr.label.includes('Dir. Tupia')
          ? 'hw_ttrack_router_right'
          : tr.label.includes('Esquadria')
            ? 'hw_ttrack_miter_fence'
            : 'hw_ttrack_free';
      for (const [z0, z1] of transSegs) {
        addTTrackBar(z1 - z0, tr.x, (z0 + z1) / 2, true, tr.label, tr.module, trKey);
        if (
          showBackTrack &&
          (Math.abs(z0 - (tTrackBackZ + 0.05)) < 0.005 || Math.abs(z1 - (tTrackBackZ - 0.05)) < 0.005) &&
          rawBackSegs.some(([a, b]) => a <= tr.x + 0.01 && b >= tr.x - 0.01)
        ) {
          pushIntersection(tr.x, tTrackBackZ);
        }
        if (
          showMidTrack &&
          (Math.abs(z0 - (tTrackMidZ + 0.05)) < 0.005 || Math.abs(z1 - (tTrackMidZ - 0.05)) < 0.005) &&
          rawMidSegs.some(([a, b]) => a <= tr.x + 0.01 && b >= tr.x - 0.01)
        ) {
          pushIntersection(tr.x, tTrackMidZ);
        }
        if (
          hasFrontLine &&
          (Math.abs(z0 - (tTrackFrontZ + 0.05)) < 0.005 || Math.abs(z1 - (tTrackFrontZ - 0.05)) < 0.005) &&
          rawFrontSegs.some(([a, b]) => a <= tr.x + 0.01 && b >= tr.x - 0.01)
        ) {
          pushIntersection(tr.x, tTrackFrontZ);
        }
      }
    }
    if (showMidTrack) {
      for (const [x0, x1] of splitByIntersections(rawMidSegs, tTrackMidZ, intersections)) {
        addTTrackBar(x1 - x0, (x0 + x1) / 2, tTrackMidZ, false, 'Trilho T-Track (Serra 51 cm)', 'Acessórios do Tampo', 'hw_ttrack_mid');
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
      const backTouchesCorner = rawBackSegs.some(([a, b]) =>
        isRight ? Math.abs(b - tTrackRightBound) < 0.005 : Math.abs(a - tTrackLeftBound) < 0.005
      );
      const frontTouchesCorner =
        hasFrontLine &&
        rawFrontSegs.some(([a, b]) =>
          isRight ? Math.abs(b - tTrackRightBound) < 0.005 : Math.abs(a - tTrackLeftBound) < 0.005
        );
      const sideZ0 = isLShape && backTouchesCorner ? tTrackBackZ + 0.05 : tTrackBackZ - 0.0095;
      const sideZ1 = isLShape && frontTouchesCorner ? tTrackFrontZ - 0.05 : endFrontZ;
      const transSegs = filterTrackZ(sideX, [[sideZ0, sideZ1]]);
      for (const [z0, z1] of transSegs) {
        addTTrackBar(
          z1 - z0,
          sideX,
          (z0 + z1) / 2,
          true,
          isRight ? 'Trilho T-Track Transversal (Dir.)' : 'Trilho T-Track Transversal (Esq.)',
          'Acessórios do Tampo',
          isRight ? 'hw_ttrack_side_right' : 'hw_ttrack_side_left'
        );
      }
      if (isLShape) {
        const transTouchesBack = transSegs.some(([a]) => Math.abs(a - sideZ0) < 0.005);
        if (backTouchesCorner && transTouchesBack) pushIntersection(sideX, tTrackBackZ);
        const transTouchesFront = transSegs.some(([, b]) => Math.abs(b - sideZ1) < 0.005);
        if (frontTouchesCorner && transTouchesFront) pushIntersection(sideX, tTrackFrontZ);
      }
    }
  }

  for (const pt of intersections) {
    addIntersectionPiece(pt.x, pt.z);
  }

  for (const [x0, x1] of splitByIntersections(rawBackSegs, tTrackBackZ, intersections)) {
    addTTrackBar(
      x1 - x0,
      (x0 + x1) / 2,
      tTrackBackZ,
      false,
      isZoned && hasMiterCutout ? 'Trilho T-Track (Batente Esquadria)' : 'Trilho T-Track Traseiro',
      isZoned && hasMiterCutout ? 'Zona Serra de Esquadria' : 'Acessórios do Tampo',
      'hw_ttrack_back'
    );
  }

  for (const [x0, x1] of splitByIntersections(rawFrontSegs, tTrackFrontZ, intersections)) {
    addTTrackBar(
      x1 - x0,
      (x0 + x1) / 2,
      tTrackFrontZ,
      false,
      isZoned ? 'Trilho T-Track (Fixação Frontal)' : 'Trilho T-Track Frontal',
      'Acessórios do Tampo',
      'hw_ttrack_front'
    );
  }

  // Trilhos T-Track sobre as tampas removíveis quando fechadas
  const addCoverTracks = (
    cx0: number,
    cx1: number,
    cz0: number,
    cz1: number,
    coverName: string
  ) => {
    const hLines: number[] = [];
    if (showBackTrack) hLines.push(tTrackBackZ);
    if (hasFrontLine) hLines.push(tTrackFrontZ);
    if (showMidTrack) hLines.push(tTrackMidZ);
    for (const gz of hLines) {
      if (gz > cz0 + 0.015 && gz < cz1 - 0.015 && cx1 - cx0 >= 0.04) {
        addTTrackBar(cx1 - cx0, (cx0 + cx1) / 2, gz, false, `Trilho T-Track (${coverName})`, 'Acessórios do Tampo', 'hw_ttrack_cover');
      }
    }
  };
  if (layout.hasSawCutout && config.closeTableSawCutout) {
    addCoverTracks(layout.cutMinX + 0.004, layout.cutMaxX - 0.004, layout.cutMinZ + 0.004, layout.cutMaxZ, 'Tampa Serra');
  }
  if (hasMiterCutout && config.closeMiterCutout) {
    const g = 0.004;
    addCoverTracks(
      layout.mCutMinX + (miterOpenLeft ? 0 : g),
      layout.mCutMaxX - (miterOpenRight ? 0 : g),
      layout.mCutMinZ + (layout.miterOpenBack ? 0 : g),
      layout.mCutMaxZ - (layout.miterOpenFront ? 0 : g),
      'Tampa Esquadria'
    );
  }
}
