import * as THREE from 'three';
import { MiterSawMaterials } from './miterSawMaterials';

export function attachMiterBevelAndRails(
  miterGroup: THREE.Group,
  mats: MiterSawMaterials,
  tableH: number,
  bevelRad: number
): { bevelGroup: THREE.Group; railRelY: number } {
  const { boschBlueMat, blackPlasticMat, redAccentMat, aluCastMat, aluMachinedMat, chromeRodMat } = mats;

  const bevelCenterY = tableH + 0.046;
  const bevelCenterZ = -0.215;

  const bevelDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.085, 22), boschBlueMat);
  bevelDrum.rotation.x = Math.PI / 2;
  bevelDrum.position.set(0, bevelCenterY, bevelCenterZ);
  miterGroup.add(bevelDrum);

  const bevelScaleFace = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.006, 20), aluMachinedMat);
  bevelScaleFace.rotation.x = Math.PI / 2;
  bevelScaleFace.position.set(0, bevelCenterY, -0.171);
  miterGroup.add(bevelScaleFace);

  const bevelGroup = new THREE.Group();
  bevelGroup.position.set(0, bevelCenterY, bevelCenterZ);
  bevelGroup.rotation.z = -bevelRad;
  miterGroup.add(bevelGroup);

  const bevelPointer = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.01), redAccentMat);
  bevelPointer.position.set(0, 0.036, 0.045);
  bevelGroup.add(bevelPointer);

  const bevelLockHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.08, 14), blackPlasticMat);
  bevelLockHandle.rotation.x = Math.PI / 2;
  bevelLockHandle.position.set(0, 0, -0.08);
  bevelGroup.add(bevelLockHandle);

  const slideTower = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.165, 0.082), boschBlueMat);
  slideTower.position.set(0, 0.079, -0.03);
  slideTower.rotation.x = -0.32;
  bevelGroup.add(slideTower);

  const slideHousing = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.068, 0.095), boschBlueMat);
  slideHousing.position.set(0, 0.149, -0.05);
  bevelGroup.add(slideHousing);

  const slideLockKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.022, 14), redAccentMat);
  slideLockKnob.rotation.z = Math.PI / 2;
  slideLockKnob.position.set(-0.078, 0.149, -0.05);
  bevelGroup.add(slideLockKnob);

  const railTilt = 0.09;
  const railLen = 0.34;
  const railRelZ = 0.005;
  const railRelY = 0.146;

  for (const rx of [-0.048, 0.048]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, railLen, 16), chromeRodMat);
    rod.rotation.x = Math.PI / 2 - railTilt;
    rod.position.set(rx, railRelY, railRelZ);
    bevelGroup.add(rod);
  }

  const rearRailCap = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.036, 0.024), blackPlasticMat);
  rearRailCap.position.set(0, railRelY + Math.sin(railTilt) * (railLen / 2), railRelZ - railLen / 2);
  bevelGroup.add(rearRailCap);

  const pivotCarriage = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.056, 0.076), aluCastMat);
  pivotCarriage.position.set(0, railRelY - Math.sin(railTilt) * (railLen / 2) - 0.008, railRelZ + railLen / 2 - 0.015);
  bevelGroup.add(pivotCarriage);

  const headPivotPin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.145, 16), aluMachinedMat);
  headPivotPin.rotation.z = Math.PI / 2;
  headPivotPin.position.set(0, railRelY - 0.01, 0.157);
  bevelGroup.add(headPivotPin);

  return { bevelGroup, railRelY };
}
