import * as THREE from 'three';
import type { SceneBuildContext } from './sceneBuildTypes';

export interface PocketCutSpec {
  u: number;
  v: number;
  orientation: 'vertical' | 'horizontal';
  horizDir?: number;
}

export interface ApronPanelBuildOpts {
  u0: number;
  u1: number;
  sh: number;
  axis: 'z' | 'x';
  panelCenterPos: number;
  inwardSign: number;
  partKey: string;
  label: string;
  dimLabel: string;
  pocketCuts: PocketCutSpec[];
  throughHoles?: Array<{ u: number; v: number; r: number }>;
  notches?: Array<{ minX: number; maxX: number; depth: number }>;
  dadoTrackY?: number;
  frontEndDadoY?: number;
}

export function buildApronPanelWithCuts(ctx: SceneBuildContext, opts: ApronPanelBuildOpts) {
  const { config, dims } = ctx.model;
  const apronT = dims.apronT / 1000;
  const apronH = dims.apronH / 1000;
  const pocketDepth = Math.min(0.01, apronT * 0.55);
  const outerLayerT = Math.max(0.003, apronT - pocketDepth);
  const pocketSlotLen = 0.036;
  const pocketSlotW = 0.009;
  const pocketScrewMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.85
  });

  const addStadiumHole = (shape: THREE.Shape, cx: number, cy: number, orientation: 'vertical' | 'horizontal') => {
    const r = pocketSlotW / 2;
    const halfStraight = pocketSlotLen / 2 - r;
    const path = new THREE.Path();
    if (orientation === 'vertical') {
      const topY = cy + pocketSlotLen / 2;
      const botCenterY = cy - halfStraight;
      path.moveTo(cx - r, topY);
      path.lineTo(cx + r, topY);
      path.lineTo(cx + r, botCenterY);
      path.absarc(cx, botCenterY, r, 0, Math.PI, true);
      path.lineTo(cx - r, topY);
    } else {
      const leftX = cx - halfStraight;
      const rightX = cx + halfStraight;
      path.moveTo(leftX, cy + r);
      path.lineTo(rightX, cy + r);
      path.absarc(rightX, cy, r, Math.PI / 2, -Math.PI / 2, true);
      path.lineTo(leftX, cy - r);
      path.absarc(leftX, cy, r, -Math.PI / 2, Math.PI / 2, true);
    }
    shape.holes.push(path);
  };

  const {
    u0,
    u1,
    sh,
    axis,
    panelCenterPos,
    inwardSign,
    partKey,
    label,
    dimLabel,
    pocketCuts,
    throughHoles = [],
    notches = [],
    dadoTrackY,
    frontEndDadoY
  } = opts;
  const sw = u1 - u0;
  if (sw <= 0.004) return;

  const yBot = -apronH;
  const yTop = yBot + sh;

  const topSegs: Array<{ x0: number; x1: number; y: number }> = [];
  let cxNotch = u0;
  for (const n of notches) {
    const nx0 = Math.max(u0, Math.min(u1, n.minX));
    const nx1 = Math.max(u0, Math.min(u1, n.maxX));
    if (nx0 > cxNotch + 0.001) topSegs.push({ x0: cxNotch, x1: nx0, y: yTop });
    if (nx1 > nx0 + 0.001) {
      topSegs.push({ x0: nx0, x1: nx1, y: Math.max(yBot + 0.02, yTop - n.depth) });
      cxNotch = nx1;
    }
  }
  if (cxNotch < u1 - 0.001) topSegs.push({ x0: cxNotch, x1: u1, y: yTop });
  if (topSegs.length === 0) topSegs.push({ x0: u0, x1: u1, y: yTop });

  const localTopAt = (u: number) => {
    for (const seg of topSegs) {
      if (u >= seg.x0 - 0.001 && u <= seg.x1 + 0.001) return seg.y;
    }
    return yTop;
  };

  const makeBaseShape = () => {
    const s = new THREE.Shape();
    s.moveTo(u0, yBot);
    s.lineTo(u1, yBot);
    for (let i = topSegs.length - 1; i >= 0; i--) {
      const seg = topSegs[i];
      s.lineTo(seg.x1, seg.y);
      s.lineTo(seg.x0, seg.y);
    }
    if (frontEndDadoY !== undefined) {
      const fdTop = frontEndDadoY + 0.0095;
      const fdBot = frontEndDadoY - 0.0095;
      const fdIn = u0 + 0.0095;
      const u0Top = localTopAt(u0);
      if (fdTop < u0Top - 0.001 && fdBot > yBot + 0.001) {
        s.lineTo(u0, fdTop);
        s.lineTo(fdIn, fdTop);
        s.lineTo(fdIn, fdBot);
        s.lineTo(u0, fdBot);
      }
    }
    s.closePath();
    for (const h of throughHoles) {
      const minTop = Math.min(localTopAt(h.u - h.r), localTopAt(h.u), localTopAt(h.u + h.r));
      if (h.u - h.r > u0 + 0.004 && h.u + h.r < u1 - 0.004 && h.v + h.r < minTop - 0.003) {
        const hp = new THREE.Path();
        hp.absarc(h.u, h.v, h.r, 0, Math.PI * 2, true);
        s.holes.push(hp);
      }
    }
    return s;
  };

  const outerStart = inwardSign < 0 ? panelCenterPos + apronT / 2 - outerLayerT : panelCenterPos - apronT / 2;
  const innerStart = inwardSign < 0 ? panelCenterPos - apronT / 2 : panelCenterPos + apronT / 2 - pocketDepth;

  const expX = axis === 'x' ? -inwardSign * 0.14 : 0;
  const expZ = axis === 'z' ? -inwardSign * 0.14 : 0;
  const placeLayerMesh = (geo: THREE.ExtrudeGeometry, offsetAlongNormal: number) => {
    const m = new THREE.Mesh(geo, ctx.makeWoodMat(ctx.topTex));
    if (axis === 'z') {
      m.position.set(0, 0, offsetAlongNormal);
    } else {
      m.rotation.y = Math.PI / 2;
      m.position.set(offsetAlongNormal, 0, 0);
    }
    ctx.tagPart(m, partKey, label, 'Quadro Estrutural', dimLabel, config.topMaterial);
    ctx.registerExplode(m, expX, 0, expZ);
    ctx.apronGroup.add(m);
  };

  const dadoDepth = dadoTrackY !== undefined ? Math.min(0.0095, Math.max(0.002, outerLayerT - 0.004)) : 0;
  if (dadoTrackY !== undefined && dadoDepth > 0.001) {
    const dadoBackT = outerLayerT - dadoDepth;
    const dadoBot = dadoTrackY - 0.0095;
    const dadoTop = dadoTrackY + 0.0095;
    const backOffset = inwardSign < 0 ? outerStart : outerStart + dadoDepth;
    const frontOffset = inwardSign < 0 ? outerStart + dadoBackT : outerStart;

    placeLayerMesh(new THREE.ExtrudeGeometry(makeBaseShape(), { depth: dadoBackT, bevelEnabled: false, curveSegments: 14 }), backOffset);

    if (dadoBot > yBot + 0.002) {
      const botSegs: Array<{ x0: number; x1: number; y: number }> = [];
      for (const seg of topSegs) {
        const clippedY = Math.min(dadoBot, seg.y);
        if (clippedY > yBot + 0.002) botSegs.push({ x0: seg.x0, x1: seg.x1, y: clippedY });
      }
      if (botSegs.length > 0) {
        const botShape = new THREE.Shape();
        botShape.moveTo(botSegs[0].x0, yBot);
        botShape.lineTo(botSegs[botSegs.length - 1].x1, yBot);
        for (let i = botSegs.length - 1; i >= 0; i--) {
          botShape.lineTo(botSegs[i].x1, botSegs[i].y);
          botShape.lineTo(botSegs[i].x0, botSegs[i].y);
        }
        botShape.closePath();
        for (const h of throughHoles) {
          const localBotTop = Math.min(dadoBot, localTopAt(h.u - h.r), localTopAt(h.u), localTopAt(h.u + h.r));
          if (h.u - h.r > u0 + 0.004 && h.u + h.r < u1 - 0.004 && h.v + h.r < localBotTop - 0.002) {
            const hp = new THREE.Path();
            hp.absarc(h.u, h.v, h.r, 0, Math.PI * 2, true);
            botShape.holes.push(hp);
          }
        }
        placeLayerMesh(new THREE.ExtrudeGeometry(botShape, { depth: dadoDepth, bevelEnabled: false, curveSegments: 14 }), frontOffset);
      }
    }

    for (const seg of topSegs) {
      if (seg.y > dadoTop + 0.002 && seg.x1 - seg.x0 > 0.004) {
        const upShape = new THREE.Shape();
        upShape.moveTo(seg.x0, dadoTop);
        upShape.lineTo(seg.x1, dadoTop);
        upShape.lineTo(seg.x1, seg.y);
        upShape.lineTo(seg.x0, seg.y);
        upShape.closePath();
        for (const h of throughHoles) {
          if (
            h.u - h.r > seg.x0 + 0.004 &&
            h.u + h.r < seg.x1 - 0.004 &&
            h.v - h.r > dadoTop + 0.002 &&
            h.v + h.r < seg.y - 0.002
          ) {
            const hp = new THREE.Path();
            hp.absarc(h.u, h.v, h.r, 0, Math.PI * 2, true);
            upShape.holes.push(hp);
          }
        }
        placeLayerMesh(new THREE.ExtrudeGeometry(upShape, { depth: dadoDepth, bevelEnabled: false, curveSegments: 14 }), frontOffset);
      }
    }
  } else {
    placeLayerMesh(new THREE.ExtrudeGeometry(makeBaseShape(), { depth: outerLayerT, bevelEnabled: false, curveSegments: 14 }), outerStart);
  }

  const innerShape = makeBaseShape();
  for (const cut of pocketCuts) {
    const halfU = cut.orientation === 'horizontal' ? pocketSlotLen / 2 : pocketSlotW / 2;
    const halfV = cut.orientation === 'vertical' ? pocketSlotLen / 2 : pocketSlotW / 2;
    const localTopCut = Math.min(localTopAt(cut.u - halfU), localTopAt(cut.u + halfU));
    if (
      cut.u - halfU > u0 + 0.0004 &&
      cut.u + halfU < u1 - 0.0004 &&
      cut.v - halfV > yBot + 0.0004 &&
      cut.v + halfV < localTopCut - 0.0004
    ) {
      addStadiumHole(innerShape, cut.u, cut.v, cut.orientation);
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.006, 8), pocketScrewMat);
      const screwOffsetOut = inwardSign * (apronT / 2 - pocketDepth + 0.0015);
      if (axis === 'z') {
        screw.rotation.x = Math.PI / 2;
        const sy = cut.orientation === 'vertical' ? cut.v - (pocketSlotLen / 2 - pocketSlotW / 2) : cut.v;
        const sx =
          cut.orientation === 'horizontal'
            ? cut.u - (cut.horizDir ?? 1) * (pocketSlotLen / 2 - pocketSlotW / 2)
            : cut.u;
        screw.position.set(sx, sy, panelCenterPos + screwOffsetOut);
      } else {
        screw.rotation.z = Math.PI / 2;
        const sy = cut.v - (pocketSlotLen / 2 - pocketSlotW / 2);
        screw.position.set(panelCenterPos + screwOffsetOut, sy, -cut.u);
      }
      if (cut.orientation === 'vertical') {
        ctx.topPocketScrews.push({
          mesh: screw,
          basePos: screw.position.clone(),
          retractOffset: new THREE.Vector3(
            axis === 'x' ? inwardSign * 0.014 : 0,
            -0.042,
            axis === 'z' ? inwardSign * 0.014 : 0
          )
        });
      }
      ctx.apronGroup.add(screw);
    }
  }

  const innerMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(innerShape, { depth: pocketDepth, bevelEnabled: false, curveSegments: 14 }),
    ctx.makeWoodMat(ctx.topTex)
  );
  if (axis === 'z') {
    innerMesh.position.set(0, 0, innerStart);
  } else {
    innerMesh.rotation.y = Math.PI / 2;
    innerMesh.position.set(innerStart, 0, 0);
  }
  ctx.tagPart(innerMesh, partKey, label, 'Quadro Estrutural', dimLabel, config.topMaterial);
  ctx.registerExplode(innerMesh, expX, 0, expZ);
  ctx.apronGroup.add(innerMesh);
}

/** Régua elétrica 20A com botão de emergência na longarina frontal ao lado da Serra de Bancada. */
export function addApronPowerStrip(
  ctx: SceneBuildContext,
  sawCenterX: number,
  frameL: number,
  frameD: number,
  apronT: number,
  apronH: number
): void {
  const stripW = 0.24;
  const stripH = 0.044;
  const stripD = 0.032;
  const canPlaceLeft = sawCenterX - 0.345 - stripW - 0.04 > -frameL / 2 + apronT;
  const stripX = canPlaceLeft ? sawCenterX - 0.345 - stripW / 2 - 0.04 : sawCenterX + 0.345 + stripW / 2 + 0.04;
  const stripY = -Math.min(apronH * 0.52, apronH - 0.03);
  const stripZ = frameD / 2 + stripD / 2;

  const stripBody = new THREE.Mesh(
    new THREE.BoxGeometry(stripW, stripH, stripD),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.4 })
  );
  stripBody.position.set(stripX, stripY, stripZ);
  ctx.tagHardware(stripBody, 'hw_power_strip');
  ctx.apronGroup.add(stripBody);

  const emgCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.008, 12),
    new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 })
  );
  emgCollar.rotation.x = Math.PI / 2;
  emgCollar.position.set(stripX - stripW * 0.32, stripY, stripZ + stripD / 2 + 0.004);
  ctx.tagHardware(emgCollar, 'hw_power_strip');
  ctx.apronGroup.add(emgCollar);

  const emgBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.012, 12),
    new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.35 })
  );
  emgBtn.rotation.x = Math.PI / 2;
  emgBtn.position.set(stripX - stripW * 0.32, stripY, stripZ + stripD / 2 + 0.01);
  ctx.tagHardware(emgBtn, 'hw_power_strip');
  ctx.apronGroup.add(emgBtn);
}
