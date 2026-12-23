import * as THREE from 'three';

/**
 * Modelo 3D da Placa Elevatória (205 × 164 × 5 mm) com Tupia Makita RT0700CX3 invertida.
 * Origem (0, 0, 0) no centro da face SUPERIOR da placa vermelha (y = 0 = nível rente ao tampo).
 */
export function buildRouterTableRt0700(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'RouterTableRT0700CX3';

  const redAnodizedMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.32,
    metalness: 0.58
  });
  const redLiftMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.35,
    metalness: 0.52
  });
  const aluMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.28,
    metalness: 0.82
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.9
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.55,
    metalness: 0.15
  });
  const makitaTealMat = new THREE.MeshStandardMaterial({
    color: 0x007b8a,
    roughness: 0.42,
    metalness: 0.12
  });
  const bitYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.3,
    metalness: 0.45
  });

  const plateW = 0.205; // 205 mm
  const plateD = 0.164; // 164 mm
  const plateT = 0.005; // 5 mm (rebaixo rente ao tampo)

  // 1. PLACA VERMELHA ANODIZADA (205 × 164 × 5 mm)
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(plateW, plateT, plateD),
    redAnodizedMat
  );
  plate.position.set(0, -plateT / 2, 0);
  root.add(plate);

  // 4 parafusos escareados nos cantos da placa
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const screw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0032, 0.0032, 0.001, 10),
        chromeMat
      );
      screw.position.set(sx * (plateW / 2 - 0.014), 0.0002, sz * (plateD / 2 - 0.014));
      root.add(screw);
    }
  }

  // Anel inserto central preto (Ø 48 mm)
  const insertRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.0015, 24),
    blackMat
  );
  insertRing.position.set(0, 0.0004, 0);
  root.add(insertRing);

  // Rasgo T-slot de alumínio para goniômetro (à direita da fresa)
  const tSlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.0015, plateD - 0.006),
    aluMat
  );
  tSlot.position.set(0.056, 0.0004, 0);
  root.add(tSlot);

  // Goniômetro semicircular no rasgo
  const miterHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.004, 18, 1, false, 0, Math.PI),
    aluMat
  );
  miterHead.rotation.y = Math.PI / 2;
  miterHead.position.set(0.056, 0.003, 0.018);
  root.add(miterHead);

  const miterFence = new THREE.Mesh(
    new THREE.BoxGeometry(0.004, 0.016, 0.085),
    aluMat
  );
  miterFence.position.set(0.044, 0.009, 0.018);
  root.add(miterFence);

  // Guia paralela traseira de alumínio (20 mm de altura) + 2 manípulos
  const fence = new THREE.Mesh(
    new THREE.BoxGeometry(plateW, 0.02, 0.016),
    aluMat
  );
  fence.position.set(0, 0.01, -plateD / 2 + 0.012);
  root.add(fence);

  for (const fx of [-plateW * 0.36, plateW * 0.36]) {
    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.012, 10),
      chromeMat
    );
    knob.position.set(fx, 0.024, -plateD / 2 + 0.012);
    root.add(knob);
  }

  // Fresa amarela com rolamento no centro
  const bitShank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.022, 12),
    chromeMat
  );
  bitShank.position.set(0, 0.011, 0);
  root.add(bitShank);

  const bitBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.014, 14),
    bitYellowMat
  );
  bitBody.position.set(0, 0.017, 0);
  root.add(bitBody);

  // 2. ELEVADOR (ROUTER LIFT): 3 anéis vermelhos (115 mm, altura 101 mm) + 4 hastes cromadas + fuso
  const liftH = 0.101;
  const ringR = 0.056; // ~112-115 mm externo
  const innerHoleR = 0.033;

  for (const ry of [-plateT - 0.012, -plateT - 0.048, -plateT - liftH + 0.008]) {
    const ringGeo = new THREE.CylinderGeometry(ringR, ringR, 0.012, 24);
    const ring = new THREE.Mesh(ringGeo, redLiftMat);
    ring.position.set(0, ry, 0);
    root.add(ring);

    // Miolo escuro simulando abertura interna de 65 mm
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(innerHoleR, innerHoleR, 0.013, 20),
      blackMat
    );
    core.position.set(0, ry, 0);
    root.add(core);
  }

  // 4 colunas cromadas do elevador
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0045, 0.0045, liftH, 10),
        chromeMat
      );
      rod.position.set(sx * 0.042, -plateT - liftH / 2, sz * 0.042);
      root.add(rod);
    }
  }

  // Fuso de elevação preto
  const leadScrew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, liftH + 0.01, 10),
    blackMat
  );
  leadScrew.position.set(-0.046, -plateT - liftH / 2, 0);
  root.add(leadScrew);

  // 3. TUPIA MAKITA RT0700CX3 INVERTIDA (Ø 65 mm, corpo alumínio + cabeça azul Makita)
  // Corpo cilíndrico de alumínio escovado (Ø 65 mm, altura ~95 mm)
  const routerBodyH = 0.095;
  const routerBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0325, 0.0325, routerBodyH, 24),
    aluMat
  );
  routerBody.position.set(0, -plateT - 0.055, 0);
  root.add(routerBody);

  // Cabeça do motor azul-petróleo Makita (parte inferior quando invertida)
  const motorCapH = 0.078;
  const motorCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.038, motorCapH, 20),
    makitaTealMat
  );
  motorCap.position.set(0, -plateT - 0.055 - routerBodyH / 2 - motorCapH / 2 + 0.004, 0);
  root.add(motorCap);

  // Dial de velocidade vermelho na ponta do motor
  const speedDial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.008, 12),
    redAnodizedMat
  );
  speedDial.position.set(0.014, -plateT - 0.055 - routerBodyH / 2 - motorCapH + 0.002, 0);
  root.add(speedDial);

  // Cabo de força saindo da cabeça do motor
  const cordBoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.008, 0.038, 10),
    blackMat
  );
  cordBoot.rotation.z = Math.PI / 2;
  cordBoot.position.set(-0.048, -plateT - 0.145, 0);
  root.add(cordBoot);

  return root;
}
