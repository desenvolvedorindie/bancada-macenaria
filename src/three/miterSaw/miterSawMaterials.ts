import * as THREE from 'three';

export interface MiterSawMaterials {
  boschBlueMat: THREE.MeshStandardMaterial;
  boschDarkBlueMat: THREE.MeshStandardMaterial;
  aluCastMat: THREE.MeshStandardMaterial;
  aluMachinedMat: THREE.MeshStandardMaterial;
  chromeRodMat: THREE.MeshStandardMaterial;
  blackPlasticMat: THREE.MeshStandardMaterial;
  darkGreyMat: THREE.MeshStandardMaterial;
  redAccentMat: THREE.MeshStandardMaterial;
  warningYellowMat: THREE.MeshStandardMaterial;
  bladeSteelMat: THREE.MeshStandardMaterial;
  clearGuardMat: THREE.MeshStandardMaterial;
}

export function createMiterSawMaterials(): MiterSawMaterials {
  return {
    boschBlueMat: new THREE.MeshStandardMaterial({
      color: 0x0b5294,
      roughness: 0.42,
      metalness: 0.16
    }),
    boschDarkBlueMat: new THREE.MeshStandardMaterial({
      color: 0x073766,
      roughness: 0.5,
      metalness: 0.2
    }),
    aluCastMat: new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.3,
      metalness: 0.72
    }),
    aluMachinedMat: new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.24,
      metalness: 0.82
    }),
    chromeRodMat: new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.14,
      metalness: 0.94
    }),
    blackPlasticMat: new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.58,
      metalness: 0.12
    }),
    darkGreyMat: new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.5,
      metalness: 0.25
    }),
    redAccentMat: new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.36,
      metalness: 0.1
    }),
    warningYellowMat: new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.42,
      metalness: 0.05
    }),
    bladeSteelMat: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.2,
      metalness: 0.9
    }),
    clearGuardMat: new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.12,
      metalness: 0.08,
      transparent: true,
      opacity: 0.42
    })
  };
}
