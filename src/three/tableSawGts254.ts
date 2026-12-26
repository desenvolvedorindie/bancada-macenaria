import * as THREE from 'three';

/**
 * Modelo 3D detalhado da Serra Circular de Bancada Bosch Professional GTS 254 (sem suporte/pés).
 * Origem (0, 0, 0) no centro da face SUPERIOR da mesa de alumínio (y = 0 = nível rente ao tampo da bancada).
 * - Mesa principal: 555 × 555 mm
 * - Altura do corpo sem pés: 340 mm (y = 0 até y = -0.340)
 * - Frente da serra voltada para +Z (volante, escala de ângulo e chave liga/desliga)
 */
export function buildBoschGts254(extensionMm = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'BoschGTS254';
  const extM = Math.max(0, Math.min(0.265, extensionMm / 1000));

  const boschBlueMat = new THREE.MeshStandardMaterial({
    color: 0x0b4c8c,
    roughness: 0.45,
    metalness: 0.15
  });
  const boschDarkBlueMat = new THREE.MeshStandardMaterial({
    color: 0x083462,
    roughness: 0.55,
    metalness: 0.18
  });
  const aluTopMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.3,
    metalness: 0.72
  });
  const aluRailMat = new THREE.MeshStandardMaterial({
    color: 0xe5e7eb,
    roughness: 0.25,
    metalness: 0.8
  });
  const blackPlasticMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.55,
    metalness: 0.12
  });
  const redAccentMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.4,
    metalness: 0.08
  });
  const bladeSteelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.88
  });
  const guardClearMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.15,
    metalness: 0.05,
    transparent: true,
    opacity: 0.45
  });

  const tableW = 0.555;
  const tableD = 0.628; // profundidade da mesa (628 mm) + trilho/trava frontal (+47 mm) + guia traseira (-15 mm) = 690 mm total
  const tableT = 0.035; // 35 mm de altura da estrutura superior da mesa
  const bodyH = 0.34;

  // 1. MESA PRINCIPAL DE ALUMÍNIO (555 × 555 mm, topo em y = 0) com 2 canais cavados (19 × 9,5 mm)
  const slotDepth = 0.0095;
  const slotHalfW = 0.0095;
  const baseSlabH = tableT - slotDepth;
  const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(tableW, baseSlabH, tableD), aluTopMat);
  baseSlab.position.set(0, -slotDepth - baseSlabH / 2, 0);
  root.add(baseSlab);

  const slotXs = [-0.125, 0.165];
  const bands: Array<[number, number]> = [
    [-tableW / 2, slotXs[0] - slotHalfW],
    [slotXs[0] + slotHalfW, slotXs[1] - slotHalfW],
    [slotXs[1] + slotHalfW, tableW / 2]
  ];
  for (const [bx0, bx1] of bands) {
    const bw = bx1 - bx0;
    const bandMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, slotDepth, tableD), aluTopMat);
    bandMesh.position.set((bx0 + bx1) / 2, -slotDepth / 2, 0);
    root.add(bandMesh);
  }

  // Placa de inserção vermelha ao redor do disco (throat plate)
  const throatPlate = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.004, 0.31), redAccentMat);
  throatPlate.position.set(0.01, -0.001, -0.01);
  root.add(throatPlate);

  // Fundo escuro dos 2 rasgos cavados (22 cm e 51 cm da borda frontal)
  for (const mx of slotXs) {
    const miterFloor = new THREE.Mesh(new THREE.BoxGeometry(slotHalfW * 2, 0.0012, tableD), blackPlasticMat);
    miterFloor.position.set(mx, -slotDepth + 0.0006, 0);
    root.add(miterFloor);
  }

  // 2. CARCAÇA AZUL BOSCH (y = -tableT até y = -bodyH)
  const housingH = bodyH - tableT - 0.024;
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(0.455, housingH, 0.445),
    boschBlueMat
  );
  housing.position.set(0, -tableT - housingH / 2, -0.01);
  root.add(housing);

  // Base alargada com 4 sapatas de fixação sem pés (furos 31/32 do manual)
  const baseFlange = new THREE.Mesh(
    new THREE.BoxGeometry(0.515, 0.024, 0.495),
    boschDarkBlueMat
  );
  baseFlange.position.set(0, -bodyH + 0.012, -0.01);
  root.add(baseFlange);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const footCorner = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.06, 0.075),
        boschBlueMat
      );
      footCorner.position.set(sx * 0.225, -bodyH + 0.042, sz * 0.215 - 0.01);
      root.add(footCorner);
    }
  }

  // 3. PAINEL FRONTAL (+Z): Escala de ângulo, Volante (18), Chave Vermelha (25) e Travas
  const frontZ = 0.214;

  // Escala curva branca 0–45°
  const bevelScale = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.055, 0.006),
    aluRailMat
  );
  bevelScale.position.set(0.01, -0.145, frontZ);
  root.add(bevelScale);

  // Rasgo curvo preto de inclinação
  const bevelSlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.018, 0.008),
    blackPlasticMat
  );
  bevelSlot.position.set(0.015, -0.185, frontZ + 0.002);
  bevelSlot.rotation.z = 0.14;
  root.add(bevelSlot);

  // Volante de elevação / inclinação (18)
  const wheelRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.046, 0.0085, 10, 22),
    blackPlasticMat
  );
  wheelRing.position.set(0.0, -0.195, frontZ + 0.032);
  root.add(wheelRing);

  const wheelHub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.034, 14),
    blackPlasticMat
  );
  wheelHub.rotation.x = Math.PI / 2;
  wheelHub.position.set(0.0, -0.195, frontZ + 0.018);
  root.add(wheelHub);

  const wheelCrank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.009, 0.045, 10),
    blackPlasticMat
  );
  wheelCrank.rotation.x = Math.PI / 2;
  wheelCrank.position.set(0.036, -0.22, frontZ + 0.056);
  root.add(wheelCrank);

  // Alavanca vermelha de trava do ângulo (16)
  const bevelLock = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.014, 0.014),
    redAccentMat
  );
  bevelLock.position.set(0.045, -0.205, frontZ + 0.016);
  bevelLock.rotation.z = -0.35;
  root.add(bevelLock);

  // Chave Liga/Desliga de segurança vermelha (25) à esquerda
  const switchBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, 0.088, 0.032),
    blackPlasticMat
  );
  switchBox.position.set(-0.155, -0.215, frontZ + 0.014);
  root.add(switchBox);

  const switchPaddle = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.072, 0.018),
    redAccentMat
  );
  switchPaddle.position.set(-0.155, -0.22, frontZ + 0.03);
  root.add(switchPaddle);

  // Alavanca vermelha da extensão à direita
  const extLock = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.018, 0.016),
    redAccentMat
  );
  extLock.position.set(0.24, -0.175, 0.08);
  extLock.rotation.z = -0.4;
  root.add(extLock);

  // 4. DISCO DE SERRA 254 mm (Ø 0.254 m), CUNHA SEPARADORA (27) E COIFA PROTETORA (28)
  const blade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.127, 0.127, 0.003, 32),
    bladeSteelMat
  );
  blade.rotation.z = Math.PI / 2;
  blade.position.set(0.01, -0.045, -0.01);
  root.add(blade);

  // Cunha separadora atrás do disco
  const rivingKnife = new THREE.Mesh(
    new THREE.BoxGeometry(0.003, 0.085, 0.035),
    bladeSteelMat
  );
  rivingKnife.position.set(0.01, 0.042, -0.13);
  rivingKnife.rotation.x = 0.25;
  root.add(rivingKnife);

  // Coifa protetora translúcida sobre o disco
  const bladeGuard = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.082, 0.24),
    guardClearMat
  );
  bladeGuard.position.set(0.01, 0.048, -0.01);
  root.add(bladeGuard);

  // 5. TRILHO FRONTAL COM RÉGUA (1), EXTENSÃO TELESCÓPICA (+265 mm) E GUIA PARALELA (9 / 43)
  // Tubos telescópicos de aço cromado (frontal e traseiro) visíveis ao expandir
  if (extM > 0.001) {
    for (const tz of [-tableD / 2 + 0.042, tableD / 2 - 0.042]) {
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0075, 0.0075, extM + 0.04, 14),
        bladeSteelMat
      );
      tube.rotation.z = Math.PI / 2;
      tube.position.set(tableW / 2 + extM / 2 - 0.01, -0.011, tz);
      root.add(tube);
    }
  }

  // Aba lateral da mesa extensível de alumínio (largura total 555 + 135 = 690 mm rente em 0 mm e desliza até +265 mm)
  const extWingW = 0.133;
  const extWing = new THREE.Mesh(
    new THREE.BoxGeometry(extWingW, 0.032, tableD),
    aluTopMat
  );
  extWing.position.set(tableW / 2 + extM + extWingW / 2, -0.016, 0);
  root.add(extWing);

  // Friso lateral preto na borda externa da extensão (sem coplanaridade com extWing)
  const extEdgeTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.006, 0.035, tableD + 0.006),
    blackPlasticMat
  );
  extEdgeTrim.position.set(tableW / 2 + extM + 0.132, -0.0175, 0);
  root.add(extEdgeTrim);

  // Trilho frontal com régua graduada (690 mm + extensão telescópica)
  const frontRailLen = 0.69 + extM;
  const frontRail = new THREE.Mesh(
    new THREE.BoxGeometry(frontRailLen, 0.03, 0.032),
    aluRailMat
  );
  frontRail.position.set(0.0675 + extM / 2, -0.016, tableD / 2 + 0.016);
  root.add(frontRail);

  // Faixa de escala preta no trilho frontal
  const frontScaleStrip = new THREE.Mesh(
    new THREE.BoxGeometry(frontRailLen - 0.02, 0.003, 0.016),
    blackPlasticMat
  );
  frontScaleStrip.position.set(0.0675 + extM / 2, -0.0005, tableD / 2 + 0.016);
  root.add(frontScaleStrip);

  // Guia paralela (rip fence) desliza junto com a extensão
  const fenceX = 0.255 + extM;
  const ripFence = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, 0.052, tableD + 0.04),
    aluRailMat
  );
  ripFence.position.set(fenceX, 0.026, 0.005);
  root.add(ripFence);

  const fenceClamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, 0.085, 0.038),
    blackPlasticMat
  );
  fenceClamp.position.set(fenceX, 0.005, tableD / 2 + 0.028);
  root.add(fenceClamp);

  // 6. GONIÔMETRO (50/51/60) NO RASGO ESQUERDO
  const miterBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.006, 0.24),
    aluRailMat
  );
  miterBar.position.set(-0.145, 0.003, 0.14);
  root.add(miterBar);

  const miterHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.014, 16, 1, false, 0, Math.PI),
    blackPlasticMat
  );
  miterHead.rotation.y = Math.PI / 2;
  miterHead.position.set(-0.145, 0.012, 0.12);
  root.add(miterHead);

  const miterHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.013, 0.068, 12),
    blackPlasticMat
  );
  miterHandle.position.set(-0.145, 0.045, 0.145);
  root.add(miterHandle);

  // 7. SAÍDA DE PÓ TRASEIRA (34)
  const dustPort = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.065, 14),
    blackPlasticMat
  );
  dustPort.rotation.x = Math.PI / 2;
  dustPort.position.set(-0.08, -0.255, -0.26);
  root.add(dustPort);

  return root;
}
