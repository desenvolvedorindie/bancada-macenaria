import * as THREE from 'three';
import type { SafetyChainAnim, SceneBuildContext } from './sceneBuildTypes';

const _dummy = new THREE.Object3D();
const _up = new THREE.Vector3(1, 0, 0);
const _qAlign = new THREE.Quaternion();
const _qRoll = new THREE.Quaternion();
const _xAxis = new THREE.Vector3(1, 0, 0);
const _interpPts: THREE.Vector3[] = Array.from({ length: 7 }, () => new THREE.Vector3());

/**
 * Atualiza a pose das correntes de segurança entre pendurada na parede (`hookedProgress = 0`)
 * e engatada na bancada fechada (`hookedProgress = 1`), com arco frontal para não colidir com a estrutura.
 */
export function updateWallSafetyChains(chains: SafetyChainAnim[], hookedProgress: number): void {
  const u = Math.max(0, Math.min(1, hookedProgress));
  const swingOutZ = Math.pow(Math.sin(u * Math.PI), 0.75) * 0.28;

  for (const chain of chains) {
    if (Math.abs(chain.lastU - u) < 1e-4) continue;
    chain.lastU = u;

    for (let i = 0; i < chain.hookedPts.length; i++) {
      _interpPts[i].lerpVectors(chain.hangingPts[i], chain.hookedPts[i], u);
      if (i >= 1 && i <= 5) {
        _interpPts[i].z += swingOutZ;
      }
    }

    const curve = new THREE.CatmullRomCurve3(_interpPts);
    for (let i = 0; i < chain.count; i++) {
      const t = (i + 0.5) / chain.count;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      _qAlign.setFromUnitVectors(_up, tan);
      _qRoll.setFromAxisAngle(_xAxis, (i % 2) * (Math.PI / 2));
      _dummy.position.copy(pt);
      _dummy.quaternion.copy(_qAlign).multiply(_qRoll);
      _dummy.updateMatrix();
      chain.inst.setMatrixAt(i, _dummy.matrix);
    }
    chain.inst.instanceMatrix.needsUpdate = true;

    const endPt = _interpPts[_interpPts.length - 1];
    chain.sHookGroup.position.set(endPt.x, endPt.y - 0.015, endPt.z - 0.004);
    chain.sHookGroup.rotation.x = (1 - u) * 0.22;
  }
}

/**
 * Constrói 2 correntes de segurança galvanizadas com elos ovais alternados (90°) e gancho S,
 * ligando os 2 parafusos centrais superiores aos 2 ganchos do sarrafo batente frontal pela lateral,
 * sem colidir com a bancada fechada, tampas ou morsa.
 */
export function buildWallSafetyChains(
  ctx: SceneBuildContext,
  opts: {
    backL: number;
    wallY: number;
    topPanelBoltY: number;
    wallMountBaseT: number;
    wallLedgerT: number;
    wallLedgerH: number;
    lipT: number;
  }
): void {
  const { config, dims } = ctx.model;
  const { wallMountGroup, tagHardware } = ctx;
  const { backL, wallY, topPanelBoltY, wallMountBaseT, wallLedgerT, wallLedgerH, lipT } = opts;

  const galvMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.28,
    metalness: 0.85
  });

  const lipFrontZ = wallMountBaseT + wallLedgerT + lipT;
  const effTopTM = dims.effectiveTopT / 1000;
  const apronHM = dims.apronH / 1000;
  const legW = dims.legW / 1000;
  const shelfT = config.shelfThicknessMm / 1000;
  const bShelfT = (config.bottomShelfThicknessMm ?? config.shelfThicknessMm) / 1000;
  const flipExtraY = config.flipCasters ? legW + 0.004 : 0;
  const bottomOffset = config.includeBottomShelf ? bShelfT + 0.004 : 0;
  const minClearOuterY = config.includeBottomShelf
    ? 0.004 + legW + flipExtraY + bottomOffset + shelfT + 0.004
    : (config.lowerShelfCleatDirection ?? 'transversal') === 'transversal'
      ? shelfT + dims.strH / 1000 + 0.004
      : 0.004 + legW + flipExtraY + shelfT + 0.004;
  const stowedOuterY = Math.max(apronHM, minClearOuterY);
  const tableUndersideZ = wallMountBaseT + effTopTM + 0.008;
  const shelfOuterZ = tableUndersideZ + stowedOuterY + 0.015;
  const stretcherOuterZ = tableUndersideZ + apronHM + dims.strH / 1000 + 0.015;
  const tightFrontZ = Math.max(shelfOuterZ, stretcherOuterZ);
  const topBarY = wallY + config.tableDepthMm / 1000 + dims.strT / 1000 + 0.02;

  // Geometria base de um elo oval soldado de corrente
  const linkGeo = new THREE.TorusGeometry(0.011, 0.0028, 7, 14);
  linkGeo.scale(1.55, 0.82, 1);

  for (const sx of [-1, 1]) {
    const topBoltX = sx * 0.15 * backL;
    const hookX = sx * 0.08 * backL;

    // 1. Olhal superior no parafuso central
    const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 8, 14), galvMat);
    eyeRing.position.set(topBoltX, topPanelBoltY, wallMountBaseT + 0.012);
    tagHardware(eyeRing, 'hw_safety_chains');
    wallMountGroup.add(eyeRing);

    // 2. Gancho central parafusado na face inferior do Sarrafo Batente Frontal (curva voltada para a parede para segurar a tração frontal)
    const hookBottomY = wallY - wallLedgerH;
    const hookZ = wallMountBaseT + wallLedgerT + lipT / 2;
    const hookGroup = new THREE.Group();
    hookGroup.name = 'hw_safety_chains_hook';
    hookGroup.position.set(hookX, hookBottomY, hookZ);
    hookGroup.rotation.y = Math.PI;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.020, 8), galvMat);
    stem.position.y = -0.010;
    const jHook = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0034, 8, 16, Math.PI * 1.15), galvMat);
    jHook.rotation.y = Math.PI / 2;
    jHook.rotation.z = Math.PI * 0.92;
    jHook.position.set(0, -0.020, 0.011);
    hookGroup.add(stem, jHook);
    tagHardware(hookGroup, 'hw_safety_chains');
    wallMountGroup.add(hookGroup);

    // 3. Gancho S engatado diretamente na curva do gancho sob o barrote
    const sHookGroup = new THREE.Group();
    sHookGroup.name = 'hw_safety_chains_shook';
    sHookGroup.position.set(hookX, hookBottomY - 0.027, hookZ - 0.011);
    const sBot = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0028, 8, 14, Math.PI * 1.3), galvMat);
    sBot.rotation.y = Math.PI / 2;
    sBot.rotation.z = Math.PI * 0.85;
    sBot.position.set(0, -0.004, 0);
    const sTop = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0028, 8, 14, Math.PI * 1.3), galvMat);
    sTop.rotation.y = Math.PI / 2;
    sTop.rotation.z = -Math.PI * 0.15;
    sTop.position.set(0, 0.012, 0.004);
    sHookGroup.add(sBot, sTop);
    tagHardware(sHookGroup, 'hw_safety_chains');
    wallMountGroup.add(sHookGroup);

    // 4. Curva justa contornando por fora o barrote superior, a prateleira recolhida e descendo limpa até o gancho S sob o barrote
    const topAnchorY = topPanelBoltY - 0.008;
    const hookedPts = [
      new THREE.Vector3(topBoltX, topAnchorY, wallMountBaseT + 0.016),
      new THREE.Vector3(sx * 0.14 * backL, topBarY + 0.02, stretcherOuterZ * 0.88),
      new THREE.Vector3(sx * 0.13 * backL, topBarY - 0.04, tightFrontZ),
      new THREE.Vector3(sx * 0.115 * backL, (topBarY + wallY) * 0.52, shelfOuterZ),
      new THREE.Vector3(sx * 0.095 * backL, wallY + 0.02, shelfOuterZ),
      new THREE.Vector3(sx * 0.085 * backL, hookBottomY + 0.005, Math.max(shelfOuterZ, lipFrontZ + 0.025)),
      new THREE.Vector3(hookX, hookBottomY - 0.012, hookZ - 0.007)
    ];
    const curve = new THREE.CatmullRomCurve3(hookedPts);

    const len = curve.getLength();
    const lipTopY = wallY + Math.max(0, (config.wallLipWidthMm ?? 100) - dims.wallLedgerH) / 1000;
    const hangLipZ = Math.max(wallMountBaseT + 0.028, lipFrontZ + 0.018);
    const clearTopY = Math.max(lipTopY + 0.03, topAnchorY - 0.62 * len);
    const midY = Math.min(clearTopY - 0.04, wallY - dims.wallLedgerH / 2000);
    const hangingPts = [
      new THREE.Vector3(topBoltX, topAnchorY, wallMountBaseT + 0.016),
      new THREE.Vector3(topBoltX, topAnchorY - 0.16 * len, wallMountBaseT + 0.02),
      new THREE.Vector3(topBoltX, topAnchorY - 0.34 * len, wallMountBaseT + 0.024),
      new THREE.Vector3(topBoltX, Math.max(clearTopY + 0.08, topAnchorY - 0.50 * len), wallMountBaseT + 0.028),
      new THREE.Vector3(topBoltX, clearTopY, hangLipZ),
      new THREE.Vector3(topBoltX, midY, hangLipZ),
      new THREE.Vector3(topBoltX, Math.min(midY - 0.06, topAnchorY - len), hangLipZ)
    ];

    const linkStep = 0.022;
    const count = Math.max(12, Math.floor(len / linkStep));
    const inst = new THREE.InstancedMesh(linkGeo, galvMat, count);
    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(1, 0, 0);
    const qAlign = new THREE.Quaternion();
    const qRoll = new THREE.Quaternion();
    const xAxis = new THREE.Vector3(1, 0, 0);

    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const pt = curve.getPointAt(u);
      const tan = curve.getTangentAt(u).normalize();
      qAlign.setFromUnitVectors(up, tan);
      qRoll.setFromAxisAngle(xAxis, (i % 2) * (Math.PI / 2));
      dummy.position.copy(pt);
      dummy.quaternion.copy(qAlign).multiply(qRoll);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    tagHardware(inst, 'hw_safety_chains');
    wallMountGroup.add(inst);

    ctx.safetyChains?.push({
      inst,
      sHookGroup,
      hookedPts,
      hangingPts,
      count,
      lastU: 1
    });
  }
}
