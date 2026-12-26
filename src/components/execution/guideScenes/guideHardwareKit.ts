import * as THREE from 'three';
import { GuideSceneContext } from './guideSceneTypes';

function buildDetailedCaster(
  steelMat: THREE.MeshStandardMaterial,
  chromeMat: THREE.MeshStandardMaterial,
  wheelMat: THREE.MeshStandardMaterial,
  scale = 1.5
): THREE.Group {
  const cg = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.008, 0.095), steelMat);
  plate.position.set(0, 0.068, 0);
  cg.add(plate);

  for (const bx of [-0.034, 0.034]) {
    for (const bz of [-0.034, 0.034]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.012, 6), chromeMat);
      bolt.position.set(bx, 0.072, bz);
      cg.add(bolt);
    }
  }

  for (const sx of [-0.026, 0.026]) {
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.064, 0.044), steelMat);
    fork.position.set(sx, 0.034, 0);
    cg.add(fork);
  }

  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.036, 24), wheelMat);
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, 0.006, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.04, 16), chromeMat);
  hub.rotation.z = Math.PI / 2;
  hub.position.set(0, 0.006, 0);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.064, 12), steelMat);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(0, 0.006, 0);
  cg.add(wheel, hub, axle);

  cg.scale.setScalar(scale);
  return cg;
}

function buildDetailedHinge(steelMat: THREE.MeshStandardMaterial, chromeMat: THREE.MeshStandardMaterial): THREE.Group {
  const hg = new THREE.Group();
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.095, 14), chromeMat);
  pin.rotation.x = Math.PI / 2;
  hg.add(pin);

  for (const side of [-1, 1]) {
    const leafGroup = new THREE.Group();
    leafGroup.rotation.z = side * 0.35;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.005, 0.088), steelMat);
    leaf.position.set(side * 0.034, 0, 0);
    leafGroup.add(leaf);
    for (const sz of [-0.028, 0, 0.028]) {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 10), chromeMat);
      hole.position.set(side * 0.045, 0.001, sz);
      leafGroup.add(hole);
    }
    hg.add(leafGroup);
  }
  return hg;
}

function buildBarrelLatch(steelMat: THREE.MeshStandardMaterial, chromeMat: THREE.MeshStandardMaterial): THREE.Group {
  const lg = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.006, 0.042), steelMat);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.075, 12), steelMat);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0.01, 0.011, 0);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.13, 12), chromeMat);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0.02, 0.011, 0);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.026, 10), chromeMat);
  knob.position.set(-0.02, 0.022, 0);
  lg.add(plate, barrel, rod, knob);
  return lg;
}

function buildToggleClasp(steelMat: THREE.MeshStandardMaterial, redMat: THREE.MeshStandardMaterial): THREE.Group {
  const cg = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.008, 0.032), steelMat);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.016), redMat);
  lever.position.set(-0.018, 0.016, 0);
  lever.rotation.z = -0.35;
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.005, 0.024), steelMat);
  hook.position.set(0.03, 0.01, 0);
  cg.add(base, lever, hook);
  return cg;
}

function buildChromeHandle(chromeMat: THREE.MeshStandardMaterial): THREE.Group {
  const hg = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 12), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.024, 0);
  for (const sx of [-0.048, 0.048]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.024, 10), chromeMat);
    post.position.set(sx, 0.012, 0);
    hg.add(post);
  }
  hg.add(bar);
  return hg;
}

function buildAnchorBolt(steelMat: THREE.MeshStandardMaterial, chromeMat: THREE.MeshStandardMaterial): THREE.Group {
  const bg = new THREE.Group();
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 12), steelMat);
  sleeve.rotation.x = Math.PI / 2;
  const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.095, 10), chromeMat);
  stud.rotation.x = Math.PI / 2;
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.009, 6), chromeMat);
  nut.rotation.x = Math.PI / 2;
  nut.position.set(0, 0, 0.035);
  bg.add(sleeve, stud, nut);
  return bg;
}

export function buildDetailedHardwareKit(ctx: GuideSceneContext): THREE.Group {
  const { model, darkWoodMat, steelMat, chromeMat, wheelMat } = ctx;
  const { config: cfg } = model;
  const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4, metalness: 0.1 });
  const g = new THREE.Group();

  // Base expositora de madeira
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.06, 0.045, 42), darkWoodMat);
  base.position.set(0, -0.18, 0);
  g.add(base);

  // 4 Rodízios detalhados nos cantos
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + 0.45;
    const r = 0.68;
    const caster = buildDetailedCaster(steelMat, chromeMat, wheelMat, 1.45);
    caster.position.set(Math.cos(ang) * r, -0.095, Math.sin(ang) * r);
    caster.rotation.y = -ang;
    g.add(caster);
  }

  // 4 ou 8 Dobradiças detalhadas no centro
  const hingeCount = cfg.flipCasters ? 8 : 4;
  const cols = 4;
  for (let i = 0; i < hingeCount; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const hinge = buildDetailedHinge(steelMat, chromeMat);
    hinge.position.set((col - 1.5) * 0.19, -0.148, -0.12 + row * 0.15);
    g.add(hinge);
  }

  // 2 Trincos ferrolho na frente
  for (const x of [-0.16, 0.16]) {
    const latch = buildBarrelLatch(steelMat, chromeMat);
    latch.position.set(x, -0.15, 0.24);
    g.add(latch);
  }

  // 6 Chumbadores Parabolt alinhados atrás
  for (let i = 0; i < 6; i++) {
    const anchor = buildAnchorBolt(steelMat, chromeMat);
    anchor.position.set((i - 2.5) * 0.09, -0.145, -0.34);
    g.add(anchor);
  }

  // 4 Fechos rápidos GH-4001 (se tiver prateleira)
  if (cfg.includeLowerShelf) {
    for (let i = 0; i < 4; i++) {
      const clasp = buildToggleClasp(steelMat, redMat);
      clasp.position.set((i - 1.5) * 0.14, -0.15, 0.42);
      g.add(clasp);
    }
    if (cfg.includeBottomShelf) {
      for (const x of [-0.22, 0.22]) {
        const handle = buildChromeHandle(chromeMat);
        handle.position.set(x, -0.155, -0.52);
        g.add(handle);
      }
    }
  }

  // Barra T-Track anodizada (se habilitada)
  if (cfg.includeTTrack) {
    const tColor =
      cfg.tTrackColor === 'blue' ? '#2563eb' : cfg.tTrackColor === 'red' ? '#dc2626' : '#e2e8f0';
    const tMat = new THREE.MeshStandardMaterial({ color: tColor, metalness: 0.6, roughness: 0.3 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.014, 0.028), tMat);
    bar.position.set(0, -0.15, -0.64);
    g.add(bar);
  }

  g.scale.setScalar(1.18);
  return g;
}
