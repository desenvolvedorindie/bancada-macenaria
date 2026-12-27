import * as THREE from 'three';
import type { SceneBuildContext } from './sceneBuildTypes';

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
    lipT: number;
  }
): void {
  const { config, dims } = ctx.model;
  const { wallMountGroup, tagHardware } = ctx;
  const { backL, wallY, topPanelBoltY, wallMountBaseT, wallLedgerT, lipT } = opts;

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

    // 2. Gancho central parafusado na face frontal do Sarrafo Batente Frontal (abertura para cima)
    const hookGroup = new THREE.Group();
    hookGroup.position.set(hookX, wallY + 0.018, lipFrontZ);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.022, 8), galvMat);
    stem.rotation.x = Math.PI / 2;
    stem.position.z = 0.011;
    const jHook = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0034, 8, 16, Math.PI * 1.15), galvMat);
    jHook.rotation.y = Math.PI / 2;
    jHook.rotation.z = Math.PI * 0.92;
    jHook.position.set(0, 0.011, 0.022);
    hookGroup.add(stem, jHook);
    tagHardware(hookGroup, 'hw_safety_chains');
    wallMountGroup.add(hookGroup);

    // 3. Gancho S engatado diretamente na curva do gancho da parede
    const sHookGroup = new THREE.Group();
    sHookGroup.position.set(hookX, wallY + 0.027, lipFrontZ + 0.025);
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

    // 4. Curva justa contornando por fora o barrote superior, a prateleira recolhida e descendo limpa até o gancho S
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(topBoltX, topPanelBoltY - 0.008, wallMountBaseT + 0.016),
      new THREE.Vector3(sx * 0.14 * backL, topBarY + 0.02, stretcherOuterZ * 0.88),
      new THREE.Vector3(sx * 0.13 * backL, topBarY - 0.04, tightFrontZ),
      new THREE.Vector3(sx * 0.115 * backL, (topBarY + wallY) * 0.52, shelfOuterZ),
      new THREE.Vector3(sx * 0.095 * backL, wallY + 0.048, shelfOuterZ),
      new THREE.Vector3(sx * 0.085 * backL, wallY + 0.036, (shelfOuterZ + lipFrontZ + 0.029) * 0.5),
      new THREE.Vector3(hookX, wallY + 0.042, lipFrontZ + 0.029)
    ]);

    const len = curve.getLength();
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
  }
}
