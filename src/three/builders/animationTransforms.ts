import * as THREE from 'three';
import { BenchGeometryModel, WorkbenchGroupVisibility } from '../../types/workbench';
import { computeBenchTiltPose } from '../../utils/tiltKinematics';
import { computeOverhangsMm } from '../../utils/engine/dimensions';
import { clamp01, FlipCasterPivotItem, LegMovingHingeLeaf, lerp, SafetyChainAnim, smoothstep, TopPocketScrewAnim } from './sceneBuildTypes';
import { updateWallSafetyChains } from './safetyChainHelper';

export interface AnimationApplyParams {
  model: BenchGeometryModel;
  animationProgress: number;
  exploded: boolean;
  groupVisibility: WorkbenchGroupVisibility;
  benchRoot: THREE.Group;
  topGroup: THREE.Group;
  apronGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  centralStretcherMesh: THREE.Group;
  lowerShelfGroup: THREE.Group;
  bottomShelfGroup: THREE.Group;
  wallMountGroup: THREE.Group;
  tableSawGroup: THREE.Group;
  routerGroup: THREE.Group;
  miterSawGroup: THREE.Group;
  latchLevers: THREE.Object3D[];
  shelfLatchBars: THREE.Object3D[];
  flipCasterPivots: FlipCasterPivotItem[];
  legMovingHingeLeaves: LegMovingHingeLeaf[];
  topPocketScrews: TopPocketScrewAnim[];
  safetyChains?: SafetyChainAnim[];
  explodedItems: Array<{ obj: THREE.Object3D; basePos: THREE.Vector3; offset: THREE.Vector3 }>;
}

/**
 * Aplica cinemática completa (dobradura, travessas, tombamento, prateleiras, máquinas e vista explodida)
 * e retorna `currentFlipLiftY` atualizado.
 */
export function applyAnimationAndTransformsImpl(p: AnimationApplyParams): number {
  const {
    model,
    animationProgress,
    exploded,
    groupVisibility,
    benchRoot,
    topGroup,
    apronGroup,
    leftLegPivot,
    rightLegPivot,
    centralStretcherMesh,
    lowerShelfGroup,
    bottomShelfGroup,
    wallMountGroup,
    tableSawGroup,
    routerGroup,
    miterSawGroup,
    latchLevers,
    shelfLatchBars,
    flipCasterPivots,
    legMovingHingeLeaves,
    topPocketScrews,
    safetyChains,
    explodedItems
  } = p;

  const { config, dims } = model;
  const t = clamp01(animationProgress);

  const D = config.tableDepthMm / 1000;
  const H = config.workingHeightMm / 1000;
  const effTopT = dims.effectiveTopT / 1000;
  const apronT = dims.apronT / 1000;
  const apronH = dims.apronH / 1000;
  const legFrameD = dims.legFrameDepth / 1000;
  const legD = dims.legD / 1000;
  const strT = dims.strT / 1000;
  const strH = dims.strH / 1000;
  const wallY = dims.wallLedgerHeightMm / 1000;

  const legOpenStart = config.includeLowerShelf
    ? config.includeBottomShelf
      ? 0.21
      : 0.14
    : 0.08;
  const legOpenSpan = config.includeLowerShelf ? (config.includeBottomShelf ? 0.15 : 0.22) : 0.24;
  const legOpen = smoothstep((t - legOpenStart) / legOpenSpan);
  const foldAngle = (1 - legOpen) * (Math.PI / 2);
  leftLegPivot.rotation.z = foldAngle;
  rightLegPivot.rotation.z = -foldAngle;

  const strProg = smoothstep((t - 0.3) / 0.25);
  const frameD = dims.frameD / 1000;
  const ovData = computeOverhangsMm(config, dims.wallLedgerH);
  const frameOffsetZ = ovData.frameOffsetZMm / 1000;
  const deployedStrY = -(H - effTopT) + config.stretcherHeightFromFloorMm / 1000;

  const stowedY = -Math.max(apronH / 2, strH / 2 + 0.015);
  const stowedZ = frameOffsetZ + frameD / 2 + strT / 2 + 0.002;
  const hoverAboveNotchY = deployedStrY + strH * 0.85;

  if (strProg <= 0.72) {
    const u = smoothstep(strProg / 0.72);
    const arcOutY = -Math.sin(u * Math.PI) * 0.16;
    centralStretcherMesh.position.set(
      0,
      lerp(stowedY, hoverAboveNotchY, u) + arcOutY,
      lerp(stowedZ, frameOffsetZ, u)
    );
    for (const bar of centralStretcherMesh.children) {
      const targetZ = typeof bar.userData.targetZ === 'number' ? bar.userData.targetZ : 0;
      const stowedExtraZ =
        typeof bar.userData.stowedExtraZ === 'number' ? bar.userData.stowedExtraZ : 0;
      bar.position.z = lerp(stowedExtraZ, targetZ, u);
    }
  } else {
    const u = smoothstep((strProg - 0.72) / 0.28);
    centralStretcherMesh.position.set(0, lerp(hoverAboveNotchY, deployedStrY, u), frameOffsetZ);
    for (const bar of centralStretcherMesh.children) {
      const targetZ = typeof bar.userData.targetZ === 'number' ? bar.userData.targetZ : 0;
      bar.position.z = targetZ;
    }
  }

  const latchCloseStart = Math.max(0, legOpenStart - 0.06);
  const latchOpen = smoothstep((t - latchCloseStart) / 0.06);
  for (const lever of latchLevers) {
    const baseY = typeof lever.userData.baseY === 'number' ? lever.userData.baseY : lever.position.y;
    const liftDist =
      typeof lever.userData.liftDistance === 'number' ? lever.userData.liftDistance : 0.055;
    lever.position.y = baseY + latchOpen * liftDist;
  }

  if (safetyChains && safetyChains.length > 0) {
    updateWallSafetyChains(safetyChains, 1 - latchOpen);
  }

  const tiltProg = smoothstep((t - 0.55) / 0.23);
  const rollProg = smoothstep((t - 0.78) / 0.06);
  const flipDeployU = config.flipCasters
    ? smoothstep((t - 0.55) / 0.17) * (1 - smoothstep((t - 0.95) / 0.05))
    : 0;
  const flipLiftMax = config.flipCasters ? dims.casterHeightMm / 1000 + dims.legD / 1000 - 0.002 : 0;

  const pose = computeBenchTiltPose({
    D,
    H: H + flipLiftMax * (1 - smoothstep((t - 0.95) / 0.05)),
    effTopT,
    apronT: dims.wallLedgerT / 1000,
    apronH: dims.wallLedgerH / 1000,
    lipT: (config.wallStripMaterialMode ?? 'lumber') === 'plywood' ? dims.backPanelThicknessMm / 1000 : 0.02,
    backT: (config.wallBackMode ?? 'full') === 'strips' && (config.wallStripMaterialMode ?? 'lumber') !== 'plywood' ? 0.02 : dims.backPanelThicknessMm / 1000,
    ov: ovData.backOv / 1000,
    legFrameD,
    legD,
    wallY,
    tiltProg,
    rollProg
  });

  benchRoot.rotation.x = pose.theta;
  for (const fc of flipCasterPivots) {
    fc.pivot.rotation.z = fc.inwardDir * Math.PI * flipDeployU;
  }
  const currentFlipLiftY = flipLiftMax * flipDeployU;
  const flipDropY = config.flipCasters ? flipLiftMax * (1 - flipDeployU) * rollProg : 0;
  benchRoot.position.set(0, pose.benchY - flipDropY, pose.benchZ);

  for (const sc of topPocketScrews) {
    sc.mesh.position.copy(sc.basePos);
    sc.mesh.rotation.y = 0;
  }

  if (config.includeLowerShelf) {
    const hasBottomShelf = Boolean(config.includeBottomShelf);
    const upperPulseEnd = hasBottomShelf ? 0.035 : 0.045;
    const upperLatchPulse =
      t <= upperPulseEnd ? Math.sin(smoothstep(t / upperPulseEnd) * Math.PI) : 0;
    const bottomLatchPulse =
      hasBottomShelf && t >= 0.1 && t <= 0.135
        ? Math.sin(smoothstep((t - 0.1) / 0.035) * Math.PI)
        : 0;

    for (const bar of shelfLatchBars) {
      const zSign = typeof bar.userData.zSign === 'number' ? bar.userData.zSign : 1;
      const pulse = bar.userData.shelfLayer === 'bottom' ? bottomLatchPulse : upperLatchPulse;
      const handleAngle = -zSign * pulse * (Math.PI * 0.32);
      bar.rotation.x = handleAngle;
      const hookPivot = bar.userData.hookPivot as THREE.Object3D | undefined;
      if (hookPivot) {
        hookPivot.rotation.x = -handleAngle + zSign * pulse * 0.25;
      }
    }

    const shelfT = config.shelfThicknessMm / 1000;
    const shelfDir = config.lowerShelfCleatDirection ?? 'transversal';
    const legW = dims.legW / 1000;
    const flipExtraY = config.flipCasters ? legW + 0.004 : 0;
    const bShelfT = (config.bottomShelfThicknessMm ?? config.shelfThicknessMm) / 1000;
    const stowGap = 0.004;
    const bottomOffset = hasBottomShelf ? bShelfT + stowGap : 0;

    const minClearOuterY = hasBottomShelf
      ? 0.004 + legW + flipExtraY + bottomOffset + shelfT + stowGap
      : shelfDir === 'transversal'
        ? shelfT + strH + stowGap
        : 0.004 + legW + flipExtraY + shelfT + stowGap;
    const stowedOuterY = Math.max(apronH, minClearOuterY);
    const stowedShelfY = -(stowedOuterY - shelfT / 2);
    const clearLegsY = stowedShelfY - 0.32;
    const frameL = dims.frameL / 1000;
    const targetShelfY = deployedStrY + strH / 2 + shelfT / 2;

    const hasEquip = Boolean(config.includeTableSaw || config.includeRouterTable || config.includeMiterSaw);
    const hasFlip = Boolean(config.flipCasters);
    const bottomEnterStart = 0.84;
    const bottomEnterEnd = hasFlip ? 0.88 : 0.9;
    const shelfStart = hasBottomShelf ? bottomEnterEnd : 0.84;
    const shelfEnd = hasEquip ? (hasFlip ? 0.915 : 0.95) : hasFlip ? 0.95 : 1.0;
    const shelfSpan = Math.max(0.02, shelfEnd - shelfStart);
    const topRemoveStart = hasBottomShelf ? 0.035 : 0.045;
    const topRemoveEnd = hasBottomShelf ? 0.105 : 0.14;

    for (const ch of lowerShelfGroup.children) {
      if (ch.userData?.stowedCover) {
        ch.visible = t <= topRemoveEnd;
      } else if (ch.userData?.deployedOnly) {
        ch.visible = t >= shelfStart;
      }
    }

    if (t <= topRemoveEnd) {
      lowerShelfGroup.visible = groupVisibility.lowerShelf;
      const u = smoothstep((t - topRemoveStart) / (topRemoveEnd - topRemoveStart));
      lowerShelfGroup.rotation.set(0, 0, 0);
      lowerShelfGroup.position.set(
        0,
        lerp(stowedShelfY, clearLegsY, u),
        frameOffsetZ + Math.sin(u * Math.PI * 0.5) * 0.24
      );
    } else if (t < shelfStart) {
      lowerShelfGroup.visible = false;
    } else {
      lowerShelfGroup.visible = groupVisibility.lowerShelf;
      lowerShelfGroup.rotation.set(Math.PI, 0, 0);
      const u = smoothstep((t - shelfStart) / shelfSpan);
      const slideU = smoothstep(u / 0.72);
      const dropU = smoothstep((u - 0.62) / 0.38);
      const dir = config.lowerShelfCleatDirection ?? 'transversal';

      if (dir === 'longitudinal') {
        lowerShelfGroup.position.set(
          (1 - slideU) * (frameL * 0.45),
          lerp(targetShelfY + 0.05, targetShelfY, dropU),
          frameOffsetZ
        );
      } else if (dir === 'full') {
        const availV = Math.max(0.02, -apronH - 0.015 - (targetShelfY + 0.015));
        const halfShelfL = Math.max(0.2, dims.lowerShelfLength / 2000);
        const maxTiltSin = Math.min(0.42, availV / 2 / halfShelfL);
        const tiltZ = (1 - smoothstep((u - 0.55) / 0.3)) * Math.asin(maxTiltSin);
        const entryCenterY = targetShelfY + 0.015 + availV / 2;
        const settleY = lerp(entryCenterY, targetShelfY, smoothstep((u - 0.58) / 0.42));
        lowerShelfGroup.rotation.set(Math.PI, 0, tiltZ);
        lowerShelfGroup.position.set(0, settleY, frameOffsetZ + (1 - slideU) * (frameD * 0.65));
      } else {
        lowerShelfGroup.position.set(
          0,
          lerp(targetShelfY + 0.05, targetShelfY, dropU),
          frameOffsetZ + (1 - slideU) * (frameD * 0.65)
        );
      }
    }

    if (hasBottomShelf) {
      const woodLegL = dims.woodLegLength / 1000;
      const baseCasterOffsetMm = config.flipCasters ? 0 : dims.casterHeightMm;
      const bShelfTMm = config.bottomShelfThicknessMm ?? config.shelfThicknessMm;
      const minBottomHMm = Math.ceil((baseCasterOffsetMm + dims.railH + 5) / 5) * 5;
      const maxBottomHMm = Math.max(
        minBottomHMm,
        Math.floor(
          (config.stretcherHeightFromFloorMm - dims.strH / 2 - bShelfTMm - 20) / 5
        ) * 5
      );
      const effectiveBottomHMm = Math.min(
        maxBottomHMm,
        Math.max(minBottomHMm, config.bottomShelfHeightFromFloorMm ?? minBottomHMm)
      );
      const offsetAboveLegBottomM = (effectiveBottomHMm - baseCasterOffsetMm) / 1000;
      const stowedBottomOuterY = stowedOuterY - shelfT - stowGap;
      const stowedBottomShelfY = -(stowedBottomOuterY - bShelfT / 2);
      const clearBottomY = stowedBottomShelfY - 0.34;
      const targetBottomShelfY = -0.004 - woodLegL + offsetAboveLegBottomM + bShelfT / 2;

      if (t <= 0.21) {
        bottomShelfGroup.visible = groupVisibility.lowerShelf;
        const u = smoothstep((t - 0.135) / 0.075);
        bottomShelfGroup.rotation.set(0, 0, 0);
        bottomShelfGroup.position.set(
          0,
          lerp(stowedBottomShelfY, clearBottomY, u),
          frameOffsetZ + Math.sin(u * Math.PI * 0.5) * 0.24
        );
      } else if (t < bottomEnterStart) {
        bottomShelfGroup.visible = false;
      } else {
        bottomShelfGroup.visible = groupVisibility.lowerShelf;
        const bottomSpan = Math.max(0.02, bottomEnterEnd - bottomEnterStart);
        const u = smoothstep((t - bottomEnterStart) / bottomSpan);
        const slideU = smoothstep(u / 0.72);
        const availV = Math.max(0.02, deployedStrY - strH / 2 - 0.015 - (targetBottomShelfY + 0.015));
        const halfB = Math.max(0.2, dims.innerFrameL / 2000);
        const maxTiltSin = Math.min(0.42, availV / 2 / halfB);
        const tiltZ = (1 - smoothstep((u - 0.55) / 0.3)) * Math.asin(maxTiltSin);
        const entryCenterY = targetBottomShelfY + 0.015 + availV / 2;
        const settleY = lerp(entryCenterY, targetBottomShelfY, smoothstep((u - 0.58) / 0.42));
        bottomShelfGroup.rotation.set(Math.PI, 0, tiltZ);
        bottomShelfGroup.position.set(0, settleY, frameOffsetZ + (1 - slideU) * (frameD * 0.65));
      }
    }
  }

  const equipEnter = (vis: boolean, liftM: number, targetGroup: THREE.Group) => {
    const hasFlip = Boolean(config.flipCasters);
    const start = config.includeLowerShelf
      ? hasFlip
        ? config.includeBottomShelf
          ? 0.915
          : 0.9
        : config.includeBottomShelf
          ? 0.95
          : 0.92
      : 0.84;
    const end = hasFlip ? 0.95 : 1.0;
    const span = Math.max(0.02, end - start);
    if (t < start) {
      targetGroup.visible = false;
    } else {
      targetGroup.visible = vis;
      const u = smoothstep((t - start) / span);
      targetGroup.position.set(0, (1 - u) * liftM, 0);
    }
  };

  if (config.includeTableSaw) equipEnter(groupVisibility.tableSaw, 0.22, tableSawGroup);
  if (config.includeRouterTable) equipEnter(groupVisibility.router, 0.16, routerGroup);
  if (config.includeMiterSaw) equipEnter(groupVisibility.miterSaw, 0.24, miterSawGroup);

  topGroup.visible = groupVisibility.top;
  apronGroup.visible = groupVisibility.apron;
  const showTTracks = groupVisibility.tTrack ?? true;
  const showVise = groupVisibility.vise ?? true;
  for (const grp of [topGroup, apronGroup]) {
    grp.traverse((obj) => {
      if (obj.name === 'hw_vise_group') {
        obj.visible = showVise;
        return;
      }
      const pk = obj.userData?.partKey;
      if (typeof pk === 'string' && pk.startsWith('hw_ttrack')) {
        obj.visible = showTTracks;
      }
    });
  }
  leftLegPivot.visible = groupVisibility.leftLeg;
  rightLegPivot.visible = groupVisibility.rightLeg;
  centralStretcherMesh.visible = groupVisibility.stretchers;
  const showWallBottom = groupVisibility.wallMount;
  const showWallTop = groupVisibility.wallTop ?? true;
  const showMultiboard = groupVisibility.multiboard ?? true;
  const showChains = groupVisibility.chains ?? true;
  wallMountGroup.visible = showWallBottom || showWallTop || showMultiboard || showChains;
  for (const child of wallMountGroup.children) {
    const pk = child.userData?.partKey;
    if (pk === 'hw_multiboard' || child.name === 'hw_multiboard_holes') {
      child.visible = showMultiboard;
    } else if (
      pk === 'hw_safety_chains' ||
      pk === 'hw_safety_chain_hooks' ||
      child.name === 'hw_safety_chains_shook' ||
      child.name === 'hw_safety_chains_hook'
    ) {
      child.visible = showChains;
    } else if (
      child.userData?.wallSection === 'top' ||
      pk === 'wall_ledger_back_top' ||
      pk === 'wall_latch_block' ||
      pk === 'hw_latches'
    ) {
      child.visible = showWallTop;
    } else {
      child.visible = showWallBottom;
    }
  }

  const exp = exploded ? 1 : 0;
  for (const item of explodedItems) {
    item.obj.position.copy(item.basePos).addScaledVector(item.offset, exp);
  }
  const hingeAbsX = (dims.frameL / 2 - dims.apronT - dims.legW) / 1000;
  topGroup.position.y = exp * 0.28;
  leftLegPivot.position.x = -hingeAbsX - exp * 0.22;
  rightLegPivot.position.x = +hingeAbsX + exp * 0.22;
  for (const leaf of legMovingHingeLeaves) {
    const dxWorld = -leaf.xSign * exp * 0.22;
    const rotZ = leaf.pivot.rotation.z;
    const cosZ = Math.cos(rotZ);
    const sinZ = Math.sin(rotZ);
    leaf.mesh.position.set(
      leaf.basePos.x + dxWorld * cosZ,
      leaf.basePos.y - dxWorld * sinZ,
      leaf.basePos.z
    );
  }
  for (const lever of latchLevers) {
    const baseZ = typeof lever.userData.baseZ === 'number' ? lever.userData.baseZ : lever.position.z;
    lever.position.z = baseZ + exp * 0.14;
    if (exp > 0) lever.position.y += 0.08;
  }
  if (exp > 0) {
    centralStretcherMesh.position.y += 0.14;
    lowerShelfGroup.position.y += 0.1;
    lowerShelfGroup.position.z += 0.16;
    bottomShelfGroup.position.y -= 0.08;
    bottomShelfGroup.position.z += 0.22;
    if (config.includeTableSaw) tableSawGroup.position.y += 0.34;
    if (config.includeRouterTable) routerGroup.position.y += 0.3;
    if (config.includeMiterSaw) miterSawGroup.position.y += 0.34;
  }

  return currentFlipLiftY;
}
