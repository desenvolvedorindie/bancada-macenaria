import * as THREE from 'three';
import { BenchGeometryModel } from '../../types/workbench';

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export interface TopPocketScrewAnim {
  mesh: THREE.Object3D;
  basePos: THREE.Vector3;
  retractOffset: THREE.Vector3;
}

export interface FlipCasterPivotItem {
  pivot: THREE.Group;
  inwardDir: number;
}

export interface LegMovingHingeLeaf {
  mesh: THREE.Object3D;
  pivot: THREE.Group;
  basePos: THREE.Vector3;
  xSign: number;
}

export interface SafetyChainAnim {
  inst: THREE.InstancedMesh;
  sHookGroup: THREE.Group;
  hookedPts: THREE.Vector3[];
  hangingPts: THREE.Vector3[];
  count: number;
  lastU: number;
}

export interface SceneBuildContext {
  model: BenchGeometryModel;
  topGroup: THREE.Group;
  apronGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  centralStretcherMesh: THREE.Group;
  lowerShelfGroup: THREE.Group;
  bottomShelfGroup: THREE.Group;
  wallMountGroup: THREE.Group;
  tableSawGroup: THREE.Group;
  routerGroup: THREE.Group;
  miterSawGroup: THREE.Group;
  humanGroup: THREE.Group;
  woodTexH: THREE.CanvasTexture;
  woodTexV: THREE.CanvasTexture;
  topTex: THREE.CanvasTexture;
  hingeSteelMat: THREE.MeshStandardMaterial;
  metalDarkMat: THREE.MeshStandardMaterial;
  makeWoodMat: (tex: THREE.CanvasTexture) => THREE.MeshStandardMaterial;
  makeTopMat: () => THREE.MeshStandardMaterial;
  tagPart: (
    mesh: THREE.Mesh,
    key: string,
    label: string,
    module: string,
    dimensions: string,
    material: string
  ) => void;
  tagHardware: (obj: THREE.Object3D, hwId: string) => void;
  registerExplode: (obj: THREE.Object3D, ox: number, oy: number, oz: number) => void;
  latchLevers: THREE.Object3D[];
  shelfLatchBars: THREE.Object3D[];
  flipCasterPivots: FlipCasterPivotItem[];
  legMovingHingeLeaves: LegMovingHingeLeaf[];
  topPocketScrews: TopPocketScrewAnim[];
  safetyChains?: SafetyChainAnim[];
  selectableMeshes: THREE.Mesh[];
}

export function createRoundedTopBoxGeometry(
  w: number,
  h: number,
  d: number,
  radii: { tl?: number; tr?: number; bl?: number; br?: number },
  holes?: Array<{ x: number; z: number; r: number }>
): THREE.BufferGeometry {
  const rTL = Math.min(radii.tl ?? 0, w * 0.45, d * 0.45);
  const rTR = Math.min(radii.tr ?? 0, w * 0.45, d * 0.45);
  const rBL = Math.min(radii.bl ?? 0, w * 0.45, d * 0.45);
  const rBR = Math.min(radii.br ?? 0, w * 0.45, d * 0.45);
  const hasHoles = Boolean(holes && holes.length > 0);
  if (!hasHoles && rTL <= 0.0005 && rTR <= 0.0005 && rBL <= 0.0005 && rBR <= 0.0005) {
    return new THREE.BoxGeometry(w, h, d);
  }

  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + rTL, -d / 2);
  shape.lineTo(w / 2 - rTR, -d / 2);
  if (rTR > 0) shape.absarc(w / 2 - rTR, -d / 2 + rTR, rTR, -Math.PI / 2, 0, false);
  shape.lineTo(w / 2, d / 2 - rBR);
  if (rBR > 0) shape.absarc(w / 2 - rBR, d / 2 - rBR, rBR, 0, Math.PI / 2, false);
  shape.lineTo(-w / 2 + rBL, d / 2);
  if (rBL > 0) shape.absarc(-w / 2 + rBL, d / 2 - rBL, rBL, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w / 2, -d / 2 + rTL);
  if (rTL > 0) shape.absarc(-w / 2 + rTL, -d / 2 + rTL, rTL, Math.PI, Math.PI * 1.5, false);

  if (holes && holes.length > 0) {
    for (const hole of holes) {
      const hp = new THREE.Path();
      hp.absarc(hole.x, hole.z, hole.r, 0, Math.PI * 2, true);
      shape.holes.push(hp);
    }
  }

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: false,
    curveSegments: 10
  });
  geom.rotateX(Math.PI / 2);
  geom.center();
  return geom;
}

export function buildCasterAssembly(
  wheelDiaM: number,
  totalHeightM: number,
  plateSizeM: number,
  isColson2in = false
): THREE.Group {
  const caster = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: isColson2in ? 0x1e293b : 0xcbd5e1,
    metalness: isColson2in ? 0.45 : 0.78,
    roughness: isColson2in ? 0.45 : 0.28
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: isColson2in ? 0xf97316 : 0xdc2626,
    roughness: 0.42,
    metalness: 0.1
  });
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.6,
    roughness: 0.35
  });

  const plateH = 0.005;
  const plateW = plateSizeM;
  const plateD = isColson2in ? 0.05 : plateSizeM;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(plateW, plateH, plateD), steelMat);
  plate.position.set(0, -plateH / 2, 0);
  plate.castShadow = true;
  caster.add(plate);

  const wheelR = wheelDiaM / 2;
  const wheelCenterY = -(totalHeightM - wheelR);
  const forkH = Math.max(0.02, Math.abs(wheelCenterY) - plateH);
  const fork = new THREE.Mesh(
    new THREE.BoxGeometry(wheelDiaM * 0.55, forkH, wheelDiaM * 0.65),
    steelMat
  );
  fork.position.set(0, -plateH - forkH / 2, 0);
  fork.castShadow = true;
  caster.add(fork);

  const wheelW = isColson2in ? 0.028 : Math.max(0.026, wheelDiaM * 0.4);
  const wheel = new THREE.Mesh(
    new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 24),
    wheelMat
  );
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, wheelCenterY, 0);
  wheel.castShadow = true;
  caster.add(wheel);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(wheelR * 0.45, wheelR * 0.45, wheelW + 0.004, 16),
    hubMat
  );
  hub.rotation.z = Math.PI / 2;
  hub.position.set(0, wheelCenterY, 0);
  caster.add(hub);

  const brake = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.008, 0.042), steelMat);
  brake.position.set(0, wheelCenterY + wheelR * 0.3, wheelR * 0.92);
  brake.rotation.x = 0.35;
  caster.add(brake);

  return caster;
}
