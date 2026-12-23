import * as THREE from 'three';

/**
 * Silhueta humana estilizada (1,76 m) com braço levantado (~2,15 m de alcance)
 * para referência ergonômica de altura da bancada e dos trincos na parede.
 */
export function buildHumanSilhouette(): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.7,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42
  });

  // Cabeça (topo em 1,65 + 0,11 = 1,76 m)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), mat);
  head.position.set(0, 1.65, 0);
  group.add(head);

  // Tronco
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.43, 8, 16), mat);
  torso.position.set(0, 1.23, 0);
  group.add(torso);

  // Pernas
  const legGeo = new THREE.CapsuleGeometry(0.065, 0.73, 6, 12);
  const leftLeg = new THREE.Mesh(legGeo, mat);
  leftLeg.position.set(-0.085, 0.445, 0);
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, mat);
  rightLeg.position.set(0.085, 0.445, 0);
  group.add(rightLeg);

  // Braço esquerdo levantado (~2,15 m de alcance a partir do ombro em 1,45 m)
  const raisedArmGeo = new THREE.CapsuleGeometry(0.048, 0.62, 6, 10);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.195, 1.45, 0);
  leftArmPivot.rotation.set(-0.16, 0, 0.08);
  const leftArm = new THREE.Mesh(raisedArmGeo, mat);
  leftArm.position.set(0, 0.34, 0);
  leftArmPivot.add(leftArm);
  group.add(leftArmPivot);

  // Braço direito relaxado
  const armGeo = new THREE.CapsuleGeometry(0.048, 0.5, 6, 10);
  const rightArm = new THREE.Mesh(armGeo, mat);
  rightArm.position.set(0.21, 1.15, 0.02);
  rightArm.rotation.z = -0.08;
  group.add(rightArm);

  return group;
}
