import * as THREE from 'three';

/**
 * Cria uma representação 3D reconhecível para cada tipo de ferragem na vista "Peças 3D".
 */
export function buildHardwarePreviewMesh(
  hwId: string,
  name: string,
  accentHex: string
): { group: THREE.Group; hitMesh: THREE.Mesh; heightM: number } {
  const group = new THREE.Group();
  const id = `${hwId} ${name}`.toLowerCase();

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.25 });
  const aluMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.28 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.3, roughness: 0.6 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.25, roughness: 0.4 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.3, roughness: 0.4 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, metalness: 0.35, roughness: 0.4 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.2, roughness: 0.45 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.35, roughness: 0.45 });

  // Caixa invisível de colisão para facilitar hover/clique no raycaster
  const hitGeo = new THREE.BoxGeometry(0.16, 0.1, 0.16);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = 0.05;
  group.add(hitMesh);

  let heightM = 0.07;

  if (id.includes('rodizio') || id.includes('caster')) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.008, 0.09), steelMat);
    plate.position.y = 0.08;
    const wheelMat = id.includes('laranja') ? orangeMat : accentMat;
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.028, 16), wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.y = 0.036;
    group.add(plate, wheel);
    heightM = 0.09;
  } else if (id.includes('dobradica') || id.includes('hinge')) {
    const leaf1 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.006, 0.07), steelMat);
    leaf1.position.set(-0.03, 0.005, 0);
    const leaf2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.006, 0.07), steelMat);
    leaf2.position.set(0.03, 0.005, 0);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.074, 10), darkMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.y = 0.008;
    group.add(leaf1, leaf2, pin);
    heightM = 0.025;
  } else if (id.includes('shelf_latches') || id.includes('trava rápida') || id.includes('gh-4001')) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, 0.065), steelMat);
    base.position.y = 0.006;
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.075), redMat);
    lever.rotation.x = -0.35;
    lever.position.set(0, 0.028, 0.015);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0035, 8, 14, Math.PI), steelMat);
    hook.rotation.y = Math.PI / 2;
    hook.position.set(0, 0.018, -0.035);
    group.add(base, lever, hook);
    heightM = 0.05;
  } else if (id.includes('shelf_handles') || id.includes('puxador')) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 12), steelMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 0.032;
    for (const sx of [-0.048, 0.048]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0065, 0.028, 10), steelMat);
      post.position.set(sx, 0.016, 0);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.004, 12), darkMat);
      foot.position.set(sx, 0.002, 0);
      group.add(post, foot);
    }
    group.add(bar);
    heightM = 0.045;
  } else if (id.includes('trinco') || id.includes('ferrolho') || id.includes('latch')) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.12), steelMat);
    base.position.y = 0.006;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.11, 10), darkMat);
    rod.rotation.x = Math.PI / 2;
    rod.position.y = 0.018;
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.028, 8), accentMat);
    knob.rotation.z = Math.PI / 2;
    knob.position.set(0.015, 0.018, 0.02);
    group.add(base, rod, knob);
    heightM = 0.035;
  } else if (id.includes('chain_hooks') || id.includes('gancho')) {
    for (const sx of [-0.028, 0.028]) {
      const topArc = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 8, 14, Math.PI * 1.4), steelMat);
      topArc.rotation.x = Math.PI / 2;
      topArc.position.set(sx, 0.008, -0.016);
      const botArc = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 8, 14, Math.PI * 1.4), steelMat);
      botArc.rotation.x = Math.PI / 2;
      botArc.rotation.z = Math.PI;
      botArc.position.set(sx, 0.008, 0.016);
      group.add(topArc, botArc);
    }
    heightM = 0.025;
  } else if (id.includes('corrente') || id.includes('chain')) {
    for (let i = 0; i < 3; i++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 8, 14), steelMat);
      link.rotation.x = Math.PI / 2;
      if (i % 2 === 1) link.rotation.y = Math.PI / 2;
      link.position.set(0, 0.022, (i - 1) * 0.032);
      group.add(link);
    }
    heightM = 0.045;
  } else if (id.includes('fita') || id.includes('borda') || id.includes('uhmw')) {
    const rollMat = id.includes('uhmw') ? aluMat : accentMat;
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.028, 20), rollMat);
    roll.position.y = 0.014;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 16), darkMat);
    core.position.y = 0.015;
    group.add(roll, core);
    heightM = 0.035;
  } else if (id.includes('cola') || id.includes('stain') || id.includes('tinta') || id.includes('verniz')) {
    const canMat = id.includes('cola') ? aluMat : orangeMat;
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.095, 18), canMat);
    can.position.y = 0.048;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.049, 0.012, 18), id.includes('cola') ? redMat : steelMat);
    lid.position.y = 0.098;
    group.add(can, lid);
    heightM = 0.11;
  } else if (id.includes('parafuso') || id.includes('chumbador') || id.includes('bolt') || id.includes('prisioneiro')) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.09, 10), steelMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.y = 0.016;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 6), darkMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.016, -0.045);
    group.add(shaft, head);
    if (id.includes('borboleta')) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.012, 0.008), steelMat);
      wing.position.set(0, 0.016, 0.035);
      group.add(wing);
    }
    heightM = 0.035;
  } else if (id.includes('bench_dogs') || id.includes('bench dogs')) {
    const offsets = [
      [-0.032, -0.032],
      [0.032, -0.032],
      [-0.032, 0.032],
      [0.032, 0.032]
    ];
    for (const [ox, oz] of offsets) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 14), aluMat);
      pin.position.set(ox, 0.025, oz);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.01, 14), redMat);
      collar.position.set(ox, 0.052, oz);
      group.add(pin, collar);
    }
    heightM = 0.065;
  } else if (id.includes('ttrack_corner') || id.includes('interseção') || id.includes('junção 90')) {
    const barZ = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.014, 0.13), aluMat);
    barZ.position.y = 0.008;
    const barX = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.014, 0.028), aluMat);
    barX.position.y = 0.008;
    const slotZ = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.004, 0.132), darkMat);
    slotZ.position.y = 0.014;
    const slotX = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.004, 0.011), darkMat);
    slotX.position.y = 0.014;
    group.add(barZ, barX, slotZ, slotX);
    heightM = 0.025;
  } else if (id.includes('ttrack') || id.includes('t-track')) {
    const railMat = id.includes('azul') ? blueMat : id.includes('vermelho') ? redMat : aluMat;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.016, 0.16), railMat);
    base.position.y = 0.009;
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.005, 0.162), darkMat);
    slot.position.y = 0.015;
    group.add(base, slot);
    heightM = 0.025;
  } else if (id.includes('multiboard')) {
    const tile = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.008, 0.14), redMat);
    tile.position.y = 0.005;
    group.add(tile);
    for (let ix = -1.5; ix <= 1.5; ix += 1) {
      for (let iz = -1.5; iz <= 1.5; iz += 1) {
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.009, 8), darkMat);
        hole.position.set(ix * 0.032, 0.0055, iz * 0.032);
        group.add(hole);
      }
    }
    heightM = 0.02;
  } else if (id.includes('vise') || id.includes('morsa')) {
    const rearJaw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.024), darkMat);
    rearJaw.position.set(0, 0.024, -0.045);
    const frontJaw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.022), darkMat);
    frontJaw.position.set(0, 0.024, 0.035);
    for (const sx of [-0.038, 0.038]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.11, 10), steelMat);
      rod.rotation.x = Math.PI / 2;
      rod.position.set(sx, 0.022, -0.005);
      group.add(rod);
    }
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.13, 10), steelMat);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(0, 0.022, 0.005);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 8), steelMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.022, 0.068);
    group.add(rearJaw, frontJaw, screw, handle);
    heightM = 0.055;
  } else if (id.includes('table_saw') || id.includes('serra circular')) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.062, 0.125), blueMat);
    body.position.y = 0.032;
    const table = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.008, 0.145), aluMat);
    table.position.y = 0.067;
    const fence = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.145), darkMat);
    fence.position.set(0.038, 0.078, 0);
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.003, 24), steelMat);
    blade.rotation.z = Math.PI / 2;
    blade.position.set(-0.01, 0.072, 0);
    group.add(body, table, fence, blade);
    heightM = 0.11;
  } else if (id.includes('router') || id.includes('tupia') || id.includes('fnicel')) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.008, 0.11), aluMat);
    plate.position.y = 0.048;
    const insertRing = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.009, 18), blackMat);
    insertRing.position.y = 0.0485;
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.046, 16), tealMat);
    motor.position.y = 0.023;
    const fence = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.02, 0.014), darkMat);
    fence.position.set(0, 0.062, -0.035);
    group.add(plate, insertRing, motor, fence);
    heightM = 0.08;
  } else if (id.includes('miter_saw') || id.includes('esquadria')) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.016, 20), darkMat);
    base.position.y = 0.009;
    const fence = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.024, 0.01), aluMat);
    fence.position.set(0, 0.028, -0.03);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.026, 0.11), blueMat);
    arm.rotation.x = -0.35;
    arm.position.set(0.01, 0.068, -0.005);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 20), blackMat);
    guard.rotation.z = Math.PI / 2;
    guard.position.set(0, 0.065, 0.015);
    group.add(base, fence, arm, guard);
    heightM = 0.105;
  } else if (id.includes('emergency_button') || id.includes('botão de emergência')) {
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.38 });
    const rear = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.026, 0.068), blackMat);
    rear.position.y = 0.013;
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.02, 0.068), yellowMat);
    front.position.y = 0.036;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.004, 0.044), blackMat);
    plate.position.y = 0.048;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.014, 14), blackMat);
    stem.position.y = 0.056;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.017, 0.014, 20), redMat);
    cap.position.y = 0.068;
    group.add(rear, front, plate, stem, cap);
    heightM = 0.08;
  } else if (id.includes('power_strip') || id.includes('régua elétrica')) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.022, 0.155), blackMat);
    bar.position.y = 0.012;
    for (let i = -1; i <= 1; i++) {
      const outlet = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.004, 12), darkMat);
      outlet.position.set(0, 0.024, i * 0.034 - 0.015);
      group.add(outlet);
    }
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.006, 0.02), redMat);
    rocker.position.set(0, 0.025, 0.055);
    group.add(bar, rocker);
    heightM = 0.04;
  } else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.032, 0.09), accentMat);
    box.position.y = 0.018;
    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.09, 0.032, 0.09)),
      new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45 })
    );
    edge.position.y = 0.018;
    group.add(box, edge);
    heightM = 0.045;
  }

  return { group, hitMesh, heightM };
}
