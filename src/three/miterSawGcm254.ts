import * as THREE from 'three';
import { createMiterSawMaterials } from './miterSaw/miterSawMaterials';
import { buildMiterSawHead } from './miterSaw/miterSawHead';
import { attachMiterBevelAndRails } from './miterSaw/miterSawBevelRails';

/**
 * Modelo 3D detalhado da Serra de Esquadria Telescópica Bosch 254 mm (1.800 W • 17,9 kg).
 * Dimensões globais aproximadas: 574 × 779 × 645 mm (base ~531 × 772 × 580 mm em repouso).
 * - Origem (0, 0, 0): centro da mesa giratória ao nível inferior da base (y = 0 apoiado no tampo).
 * - Frente da máquina voltada para +Z (braço de meia-esquadria e manopla frontal em +Z).
 * - Parâmetro `miterAngleDeg`: ângulo da meia-esquadria (-47° Esq. até +52° Dir.).
 * - Parâmetro `bevelAngleDeg`: inclinação do bisel (-45° Esq. até +45° Dir.).
 */
export function buildBoschMiterSaw254(miterAngleDeg = 0, bevelAngleDeg = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'BoschMiterSaw254';

  const clampedMiter = Math.max(-47, Math.min(52, miterAngleDeg));
  const miterRad = THREE.MathUtils.degToRad(-clampedMiter);
  const clampedBevel = Math.max(-45, Math.min(45, bevelAngleDeg));
  const bevelRad = THREE.MathUtils.degToRad(clampedBevel);

  const mats = createMiterSawMaterials();
  const {
    boschBlueMat,
    boschDarkBlueMat,
    aluCastMat,
    aluMachinedMat,
    chromeRodMat,
    blackPlasticMat,
    darkGreyMat,
    redAccentMat,
    warningYellowMat
  } = mats;

  const tableH = 0.095; // altura da mesa de apoio da peça (95 mm acima do tampo)

  // ============================================================================
  // 1. BASE ESTACIONÁRIA AZUL BOSCH + EXTENSÕES LATERAIS (16, 17) + SAPATAS (9)
  // ============================================================================
  const baseGroup = new THREE.Group();
  root.add(baseGroup);

  // Asas estruturais esquerda e direita da base fundida
  for (const sx of [-1, 1]) {
    // Corpo principal lateral da base
    const sideBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.118, tableH - 0.008, 0.24),
      boschBlueMat
    );
    sideBase.position.set(sx * 0.175, (tableH - 0.008) / 2, -0.025);
    baseGroup.add(sideBase);

    // Superfície superior usinada de alumínio em cada asa
    const sideTopPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.114, 0.008, 0.236),
      aluMachinedMat
    );
    sideTopPlate.position.set(sx * 0.175, tableH - 0.004, -0.025);
    baseGroup.add(sideTopPlate);

    // Bloco de extensão lateral deslizável (item 17 — azul com faixa de alumínio)
    const extBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.082, tableH - 0.01, 0.155),
      boschBlueMat
    );
    extBlock.position.set(sx * 0.258, (tableH - 0.01) / 2 + 0.005, 0.012);
    baseGroup.add(extBlock);

    // Faixa metálica de alumínio envolvendo a junção da extensão lateral
    const extBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, tableH - 0.006, 0.159),
      aluCastMat
    );
    extBand.position.set(sx * 0.222, (tableH - 0.006) / 2 + 0.003, 0.012);
    baseGroup.add(extBand);

    // Sapatas/flanges de fixação com furos (item 9) — frente e trás
    for (const sz of [-0.145, 0.095]) {
      const foot = new THREE.Mesh(
        new THREE.BoxGeometry(0.064, 0.016, 0.056),
        boschDarkBlueMat
      );
      foot.position.set(sx * 0.19, 0.008, sz);
      baseGroup.add(foot);

      const hole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.018, 12),
        blackPlasticMat
      );
      hole.position.set(sx * 0.19, 0.008, sz + (sz > 0 ? 0.008 : -0.008));
      baseGroup.add(hole);
    }

    // Pés emborrachados pretos sob a base
    for (const sz of [-0.12, 0.08]) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.006, 12),
        blackPlasticMat
      );
      pad.position.set(sx * 0.24, 0.003, sz);
      baseGroup.add(pad);
    }
  }

  // Ponte estrutural ligando as duas asas por baixo e atrás da mesa giratória
  const baseCenterBridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.29, 0.036, 0.22),
    boschDarkBlueMat
  );
  baseCenterBridge.position.set(0, 0.022, -0.04);
  baseGroup.add(baseCenterBridge);

  // Arco frontal da escala graduada de meia-esquadria (item 15: 47° Esq / 52° Dir)
  const scaleArcRadius = 0.178;
  const scaleArcBase = new THREE.Mesh(
    new THREE.CylinderGeometry(
      scaleArcRadius,
      scaleArcRadius + 0.008,
      0.022,
      36,
      1,
      false,
      -Math.PI * 0.36,
      Math.PI * 0.72
    ),
    boschBlueMat
  );
  scaleArcBase.position.set(0, 0.048, 0);
  baseGroup.add(scaleArcBase);

  // Faixa prateada graduada sobre o arco de meia-esquadria
  const scaleArcRing = new THREE.Mesh(
    new THREE.RingGeometry(0.146, scaleArcRadius - 0.004, 36, 1, -Math.PI * 0.86, Math.PI * 0.72),
    aluMachinedMat
  );
  scaleArcRing.rotation.x = -Math.PI / 2;
  scaleArcRing.position.set(0, 0.0595, 0);
  baseGroup.add(scaleArcRing);

  // Detents (entalhes de parada de ângulo) na borda inferior do arco
  for (const deg of [-45, -31.6, -22.5, -15, 0, 15, 22.5, 31.6, 45]) {
    const a = THREE.MathUtils.degToRad(deg);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, 0.012), blackPlasticMat);
    tick.position.set(Math.sin(a) * (scaleArcRadius - 0.006), 0.044, Math.cos(a) * (scaleArcRadius - 0.006));
    tick.rotation.y = a;
    baseGroup.add(tick);
  }

  // ============================================================================
  // 2. BATENTE TRASEIRO / FENCE DE ALUMÍNIO (18, 19) + GRAMPO VERTICAL (20)
  // ============================================================================
  const fenceZ = -0.072;
  const fenceH = 0.088;

  for (const sx of [-1, 1]) {
    const fenceW = 0.185;
    const fenceCenterX = sx * (0.042 + fenceW / 2);

    // Corpo principal do batente em alumínio escovado
    const fenceBody = new THREE.Mesh(
      new THREE.BoxGeometry(fenceW, fenceH, 0.022),
      aluCastMat
    );
    fenceBody.position.set(fenceCenterX, tableH + fenceH / 2, fenceZ);
    baseGroup.add(fenceBody);

    // Topo/reforço azul Bosch no batente deslizante superior (item 19)
    const fenceCap = new THREE.Mesh(
      new THREE.BoxGeometry(fenceW - 0.012, 0.014, 0.026),
      boschBlueMat
    );
    fenceCap.position.set(fenceCenterX, tableH + fenceH + 0.005, fenceZ - 0.002);
    baseGroup.add(fenceCap);

    // Faixa escura da régua graduada na face frontal do batente
    const rulerStrip = new THREE.Mesh(
      new THREE.BoxGeometry(fenceW - 0.014, 0.012, 0.002),
      darkGreyMat
    );
    rulerStrip.position.set(fenceCenterX, tableH + 0.012, fenceZ + 0.0115);
    baseGroup.add(rulerStrip);

    // Etiqueta azul/amarela perto da abertura central do disco
    const safetySticker = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.028, 0.002),
      boschBlueMat
    );
    safetySticker.position.set(sx * 0.072, tableH + 0.056, fenceZ + 0.0115);
    baseGroup.add(safetySticker);

    const stickerWarn = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.014, 0.0025),
      warningYellowMat
    );
    stickerWarn.position.set(sx * 0.06, tableH + 0.056, fenceZ + 0.012);
    baseGroup.add(stickerWarn);

    // Manípulo vermelho de trava traseiro do batente deslizante
    const fenceKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.016, 12),
      redAccentMat
    );
    fenceKnob.rotation.x = Math.PI / 2;
    fenceKnob.position.set(sx * 0.21, tableH + 0.046, fenceZ - 0.018);
    baseGroup.add(fenceKnob);
  }

  // Torre preta com trava superior vermelha na ponta direita do batente (foto 3)
  const rightStopPost = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, fenceH + 0.028, 0.034),
    blackPlasticMat
  );
  rightStopPost.position.set(0.225, tableH + (fenceH + 0.028) / 2, fenceZ - 0.002);
  baseGroup.add(rightStopPost);

  const rightStopKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.018, 12),
    redAccentMat
  );
  rightStopKnob.position.set(0.225, tableH + fenceH + 0.036, fenceZ - 0.002);
  baseGroup.add(rightStopKnob);

  // Grampo Vertical / Sargento de Fixação (item 20 — lado esquerdo)
  const clampX = -0.175;
  const clampPostZ = fenceZ - 0.028;
  const clampPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.007, 0.007, 0.155, 14),
    chromeRodMat
  );
  clampPost.position.set(clampX, tableH + 0.075, clampPostZ);
  baseGroup.add(clampPost);

  const clampArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.02, 0.095),
    aluCastMat
  );
  clampArm.position.set(clampX, tableH + 0.118, clampPostZ + 0.042);
  baseGroup.add(clampArm);

  const clampScrew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.005, 0.125, 12),
    chromeRodMat
  );
  clampScrew.position.set(clampX, tableH + 0.078, clampPostZ + 0.076);
  baseGroup.add(clampScrew);

  const clampKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.019, 0.017, 0.024, 16),
    redAccentMat
  );
  clampKnob.position.set(clampX, tableH + 0.146, clampPostZ + 0.076);
  baseGroup.add(clampKnob);

  const clampFoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.008, 18),
    blackPlasticMat
  );
  clampFoot.position.set(clampX, tableH + 0.014, clampPostZ + 0.076);
  baseGroup.add(clampFoot);

  const clampFootCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.004, 16),
    aluMachinedMat
  );
  clampFootCap.position.set(clampX, tableH + 0.019, clampPostZ + 0.076);
  baseGroup.add(clampFootCap);

  // ============================================================================
  // 3. CONJUNTO GIRATÓRIO DE MEIA-ESQUADRIA (MESA + BRAÇO + TORRE + CABEÇOTE)
  // ============================================================================
  const miterGroup = new THREE.Group();
  miterGroup.rotation.y = miterRad;
  root.add(miterGroup);

  // Mesa giratória circular de alumínio (Ø 286 mm, topo em y = tableH)
  const rotTableR = 0.143;
  const rotTable = new THREE.Mesh(
    new THREE.CylinderGeometry(rotTableR, rotTableR + 0.004, 0.032, 36),
    boschBlueMat
  );
  rotTable.position.set(0, tableH - 0.018, 0);
  miterGroup.add(rotTable);

  const rotTableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(rotTableR - 0.003, rotTableR - 0.003, 0.005, 36),
    aluMachinedMat
  );
  rotTableTop.position.set(0, tableH - 0.0025, 0);
  miterGroup.add(rotTableTop);

  // Anéis concêntricos azuis Bosch sobre a mesa giratória (visual característico da foto 3)
  for (const [rIn, rOut] of [
    [0.052, 0.068],
    [0.088, 0.104],
    [0.122, 0.136]
  ]) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(rIn, rOut, 32),
      boschBlueMat
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, tableH + 0.0005, 0);
    miterGroup.add(ring);
  }

  // Braço frontal de meia-esquadria (itens 10, 11, 12, 13, 14)
  const frontArmLen = 0.245;
  const frontArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.078, 0.038, frontArmLen),
    boschBlueMat
  );
  frontArm.position.set(0, tableH - 0.019, 0.115 + frontArmLen / 2 - 0.02);
  miterGroup.add(frontArm);

  // Abas laterais usinadas no braço frontal
  for (const sx of [-1, 1]) {
    const armFlange = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, 0.012, frontArmLen - 0.02),
      aluCastMat
    );
    armFlange.position.set(sx * 0.04, tableH - 0.006, 0.115 + frontArmLen / 2 - 0.02);
    miterGroup.add(armFlange);
  }

  // Placa de inserção vermelha central (item 10) + rasgo preto do disco
  const kerfLen = 0.43;
  const kerfPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.004, kerfLen),
    redAccentMat
  );
  kerfPlate.position.set(0, tableH - 0.0005, 0.105);
  miterGroup.add(kerfPlate);

  const kerfSlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, 0.005, kerfLen - 0.025),
    blackPlasticMat
  );
  kerfSlot.position.set(0, tableH, 0.105);
  miterGroup.add(kerfSlot);

  // Ponteiro vermelho de leitura da escala (item 14)
  const miterPointer = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, 0.022, 0.016),
    redAccentMat
  );
  miterPointer.position.set(-0.044, tableH - 0.024, 0.162);
  miterGroup.add(miterPointer);

  // Alavanca vermelha de liberação rápida (item 13 — lateral esquerda do braço)
  const detentLever = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.014, 0.036),
    redAccentMat
  );
  detentLever.position.set(-0.058, tableH - 0.024, 0.268);
  detentLever.rotation.y = 0.18;
  miterGroup.add(detentLever);

  // Trava superior vermelha na ponta do braço (item 11)
  const frontLockTab = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.014, 0.028),
    redAccentMat
  );
  frontLockTab.position.set(0, tableH - 0.002, 0.315);
  miterGroup.add(frontLockTab);

  // Manopla frontal azul ergonômica de travamento (item 12)
  const knobShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.03, 14),
    blackPlasticMat
  );
  knobShaft.rotation.x = Math.PI / 2;
  knobShaft.position.set(0, tableH - 0.02, 0.345);
  miterGroup.add(knobShaft);

  const frontKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.021, 0.068, 18),
    boschBlueMat
  );
  frontKnob.rotation.x = Math.PI / 2;
  frontKnob.position.set(0, tableH - 0.02, 0.382);
  miterGroup.add(frontKnob);

  // Pé ajustável preto sob a ponta do braço frontal (recolhido acima do rebaixo de 50 mm para giro livre em ±52°)
  const frontArmFoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.016, 0.006, 14),
    blackPlasticMat
  );
  frontArmFoot.position.set(0, 0.054, 0.305);
  miterGroup.add(frontArmFoot);

  // ============================================================================
  // 4. TORRE DE BISEL (21) E TRILHOS TELESCÓPICOS CROMADOS DUPLOS (1, 2)
  // ============================================================================
  // Pescoço traseiro da mesa giratória até a articulação do bisel
  const rearNeck = new THREE.Mesh(
    new THREE.BoxGeometry(0.115, 0.048, 0.13),
    boschDarkBlueMat
  );
  rearNeck.position.set(0, tableH - 0.022, -0.155);
  miterGroup.add(rearNeck);

  const { bevelGroup, railRelY } = attachMiterBevelAndRails(miterGroup, mats, tableH, bevelRad);
  const headGroup = buildMiterSawHead(mats, railRelY);
  bevelGroup.add(headGroup);

  return root;
}
