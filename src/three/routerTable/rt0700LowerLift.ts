import * as THREE from 'three';

export interface Rt0700LowerMaterials {
  redAnodizedMat: THREE.MeshStandardMaterial;
  redLiftMat: THREE.MeshStandardMaterial;
  aluBrushedMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  darkSteelMat: THREE.MeshStandardMaterial;
  blackMat: THREE.MeshStandardMaterial;
  makitaTealMat: THREE.MeshStandardMaterial;
}

/**
 * Monta o conjunto inferior do elevador (3 anéis octogonais + 4 hastes + fuso)
 * e a Tupia Makita RT0700CX3 invertida sob a placa.
 */
export function buildRt0700LowerLift(
  root: THREE.Group,
  mats: Rt0700LowerMaterials,
  plateT: number,
  bitZ: number
): void {
  const {
    redAnodizedMat,
    redLiftMat,
    aluBrushedMat,
    chromeMat,
    darkSteelMat,
    blackMat,
    makitaTealMat
  } = mats;

  const liftH = 0.101;
  const liftHalfW = 0.056;
  const liftHalfD = 0.05;
  const liftChamfer = 0.018;
  const innerHoleR = 0.033;

  const makeLiftPlateGeo = (thickness: number) => {
    const s = new THREE.Shape();
    s.moveTo(-liftHalfW + liftChamfer, -liftHalfD);
    s.lineTo(liftHalfW - liftChamfer, -liftHalfD);
    s.lineTo(liftHalfW, -liftHalfD + liftChamfer);
    s.lineTo(liftHalfW, liftHalfD - liftChamfer);
    s.lineTo(liftHalfW - liftChamfer, liftHalfD);
    s.lineTo(-liftHalfW + liftChamfer, liftHalfD);
    s.lineTo(-liftHalfW, liftHalfD - liftChamfer);
    s.lineTo(-liftHalfW, -liftHalfD + liftChamfer);
    s.closePath();

    const hole = new THREE.Path();
    hole.absarc(0, 0, innerHoleR, 0, Math.PI * 2, true);
    s.holes.push(hole);

    const g = new THREE.ExtrudeGeometry(s, {
      depth: thickness,
      bevelEnabled: false,
      curveSegments: 24
    });
    g.rotateX(Math.PI / 2);
    return g;
  };

  const liftPlateT = 0.0095;
  const liftPlateGeo = makeLiftPlateGeo(liftPlateT);
  for (const ry of [-plateT - 0.01, -plateT - 0.048, -plateT - liftH + liftPlateT]) {
    const ring = new THREE.Mesh(liftPlateGeo, redLiftMat);
    ring.position.set(0, ry, bitZ);
    root.add(ring);
  }

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rx = sx * 0.035;
      const rz = bitZ + sz * 0.031;
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, liftH, 14),
        chromeMat
      );
      rod.position.set(rx, -plateT - liftH / 2, rz);
      root.add(rod);

      const bushing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0072, 0.0072, 0.016, 14),
        aluBrushedMat
      );
      bushing.position.set(rx, -plateT - 0.053, rz);
      root.add(bushing);
    }
  }

  const leadScrew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, liftH + 0.008, 12),
    darkSteelMat
  );
  leadScrew.position.set(0, -plateT - liftH / 2, bitZ + 0.044);
  root.add(leadScrew);

  for (const sx of [-0.016, 0.016]) {
    const clampBolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.003, 0.003, 0.018, 10),
      darkSteelMat
    );
    clampBolt.rotation.x = Math.PI / 2;
    clampBolt.position.set(sx, -plateT - 0.053, bitZ - liftHalfD - 0.004);
    root.add(clampBolt);
  }

  const routerBodyH = 0.095;
  const routerBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0322, 0.0322, routerBodyH, 28),
    aluBrushedMat
  );
  routerBody.position.set(0, -plateT - 0.055, bitZ);
  root.add(routerBody);

  const colletNut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0085, 0.0085, 0.012, 6),
    darkSteelMat
  );
  colletNut.position.set(0, -plateT - 0.005, bitZ);
  root.add(colletNut);

  const motorCapH = 0.078;
  const motorCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0335, 0.0375, motorCapH, 24),
    makitaTealMat
  );
  motorCap.position.set(0, -plateT - 0.055 - routerBodyH / 2 - motorCapH / 2 + 0.004, bitZ);
  root.add(motorCap);

  const speedDial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.008, 12),
    redAnodizedMat
  );
  speedDial.position.set(0.014, -plateT - 0.055 - routerBodyH / 2 - motorCapH + 0.002, bitZ);
  root.add(speedDial);

  const cordBoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.008, 0.038, 10),
    blackMat
  );
  cordBoot.rotation.z = Math.PI / 2;
  cordBoot.position.set(-0.048, -plateT - 0.145, bitZ);
  root.add(cordBoot);
}
