import * as THREE from 'three';
import { SceneBuildContext } from './sceneBuildTypes';

export function addChromeShelfHandle(
  ctx: SceneBuildContext,
  targetGroup: THREE.Group,
  hx: number,
  handleZ: number,
  thicknessM: number
): void {
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.16
  });
  const handleGroup = new THREE.Group();
  handleGroup.position.set(hx, -thicknessM / 2, handleZ);
  const supinationTilt = -Math.sign(hx || 1) * ((15 * Math.PI) / 180);
  handleGroup.rotation.y = Math.PI / 2 + supinationTilt;

  for (const hz of [-0.038, 0.038]) {
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 16), chromeMat);
    flange.position.set(0, -0.002, hz);
    handleGroup.add(flange);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.024, 12), chromeMat);
    post.position.set(0, -0.014, hz);
    handleGroup.add(post);
  }

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.009, 0.098), chromeMat);
  grip.position.set(0, -0.029, 0);
  handleGroup.add(grip);

  ctx.tagHardware(handleGroup, 'hw_shelf_handles');
  targetGroup.add(handleGroup);
}

export function addShelfClasp(
  ctx: SceneBuildContext,
  targetGroup: THREE.Group,
  targetDepthM: number,
  targetThickM: number,
  lx: number,
  zSign: number,
  catchPlaneHalfZ: number
): void {
  const zincMat = new THREE.MeshStandardMaterial({
    color: 0xd4dbe4,
    metalness: 0.82,
    roughness: 0.25
  });
  const redGripMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.08,
    roughness: 0.42
  });

  const bodyZ = zSign * (targetDepthM / 2 - 0.022);
  const latchY = -targetThickM / 2 - 0.0015;
  const hookReach = Math.max(0.036, catchPlaneHalfZ - (targetDepthM / 2 - 0.022) - 0.002);
  const rodLen = Math.max(0.016, hookReach - 0.018);

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.003, 0.032), zincMat);
  base.position.set(lx, latchY, bodyZ);
  ctx.tagHardware(base, 'hw_shelf_latches');
  targetGroup.add(base);

  for (const ex of [-0.01, 0.01]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.011, 0.014), zincMat);
    ear.position.set(lx + ex, latchY - 0.006, bodyZ);
    ctx.tagHardware(ear, 'hw_shelf_latches');
    targetGroup.add(ear);
  }

  const barPivot = new THREE.Group();
  barPivot.position.set(lx, latchY - 0.008, bodyZ);
  barPivot.userData.zSign = zSign;
  barPivot.userData.shelfLayer = targetGroup === ctx.bottomShelfGroup ? 'bottom' : 'upper';

  const pivotPin = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.026, 12), zincMat);
  pivotPin.rotation.z = Math.PI / 2;
  barPivot.add(pivotPin);

  for (const ax of [-0.011, 0.011]) {
    const sideArm = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.005, 0.032), zincMat);
    sideArm.position.set(ax, 0, -zSign * 0.016);
    barPivot.add(sideArm);

    const gripSide = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.007, 0.026), redGripMat);
    gripSide.position.set(ax, 0, -zSign * 0.043);
    barPivot.add(gripSide);
  }

  const gripEnd = new THREE.Mesh(new THREE.BoxGeometry(0.027, 0.007, 0.007), redGripMat);
  gripEnd.position.set(0, 0, -zSign * 0.056);
  barPivot.add(gripEnd);

  const hookPivot = new THREE.Group();
  hookPivot.position.set(0, 0, 0);
  barPivot.add(hookPivot);
  barPivot.userData.hookPivot = hookPivot;

  const screwRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, rodLen, 10), zincMat);
  screwRod.rotation.x = Math.PI / 2;
  screwRod.position.set(0, 0, zSign * (rodLen / 2));
  hookPivot.add(screwRod);

  const lockNut = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.005, 6), zincMat);
  lockNut.rotation.x = Math.PI / 2;
  lockNut.position.set(0, 0, zSign * Math.max(0.008, rodLen * 0.6));
  hookPivot.add(lockNut);

  const guidePin = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.012, 10), zincMat);
  guidePin.position.set(lx + 0.022, latchY + 0.004, zSign * (targetDepthM / 2 - 0.008));
  ctx.tagHardware(guidePin, 'hw_shelf_latches');
  targetGroup.add(guidePin);

  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.024, 8), zincMat);
    leg.rotation.x = Math.PI / 2;
    leg.rotation.z = -sx * zSign * 0.45;
    leg.position.set(sx * 0.006, 0, zSign * (hookReach - 0.01));
    hookPivot.add(leg);
  }
  const hookFront = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.022, 8), zincMat);
  hookFront.rotation.z = Math.PI / 2;
  hookFront.position.set(0, 0, zSign * hookReach);
  hookPivot.add(hookFront);

  ctx.tagHardware(barPivot, 'hw_shelf_latches');
  targetGroup.add(barPivot);
  ctx.shelfLatchBars.push(barPivot);
}
