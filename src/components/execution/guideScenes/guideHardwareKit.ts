import * as THREE from 'three';
import { CASTER_CATALOG } from '../../../data/catalogs';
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

  // 4 Rodízios detalhados nos cantos (proporcional ao diâmetro selecionado)
  const casterDiaMm = CASTER_CATALOG[cfg.casterSize]?.wheelDiameterMm ?? 50;
  const casterScale = 1.45 * (casterDiaMm / 75);
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + 0.45;
    const r = 0.68;
    const caster = buildDetailedCaster(steelMat, chromeMat, wheelMat, casterScale);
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

  // 4 ou 8 Fechos rápidos GH-4001 (se tiver prateleira)
  if (cfg.includeLowerShelf) {
    const claspCount = cfg.includeBottomShelf ? 8 : 4;
    for (let i = 0; i < claspCount; i++) {
      const clasp = buildToggleClasp(steelMat, redMat);
      clasp.position.set(((i % 4) - 1.5) * 0.14, -0.15, 0.42 + Math.floor(i / 4) * 0.12);
      g.add(clasp);
    }
    const handleCount = cfg.includeBottomShelf ? 4 : 2;
    for (let i = 0; i < handleCount; i++) {
      const handle = buildChromeHandle(chromeMat);
      handle.position.set((i - (handleCount - 1) / 2) * 0.18, -0.155, -0.52);
      g.add(handle);
    }
  }

  // Placas Multiboard 3D (se habilitadas)
  if ((cfg.wallBackMode ?? 'full') === 'strips' && (cfg.wallCenterOrganizer === 'multiboard' || cfg.wallCenterOrganizer === 'pegboard')) {
    const mbMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.45, metalness: 0.08 });
    const mbTile = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.24), mbMat);
    mbTile.position.set(-0.42, -0.152, 0.56);
    g.add(mbTile);
  }

  // Barra(s) T-Track anodizadas + junções 100 mm (se habilitadas)
  if (cfg.includeTTrack || cfg.includeFrontApronTTrack) {
    const tColor =
      cfg.tTrackColor === 'blue' ? '#2563eb' : cfg.tTrackColor === 'red' ? '#dc2626' : '#e2e8f0';
    const tMat = new THREE.MeshStandardMaterial({ color: tColor, metalness: 0.6, roughness: 0.3 });
    const trackCount = cfg.includeTTrack ? (cfg.tTrackLayout === 'zoned' ? 4 : 3) : 1;
    for (let i = 0; i < trackCount; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.012, 0.022), tMat);
      bar.position.set(0, -0.15, -0.62 - i * 0.038);
      g.add(bar);
    }
    if (cfg.includeTTrack && (cfg.tTrackLayout === 'zoned' || cfg.tTrackLayout === 'l_shape')) {
      for (let i = 0; i < 2; i++) {
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.08), tMat);
        cross.position.set(-0.46 + i * 0.12, -0.15, -0.64);
        g.add(cross);
      }
    }
  }

  // Bench Dogs (se habilitados)
  if (cfg.includeDogHoles) {
    for (let i = 0; i < 4; i++) {
      const dog = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.055, 16), chromeMat);
      dog.position.set(0.42 + i * 0.045, -0.135, 0.35);
      g.add(dog);
    }
  }

  // Morsa de Bancada (se habilitada)
  if (cfg.includeVise) {
    const viseMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.6 });
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.065), viseMat);
    jaw.position.set(0.48, -0.135, 0.08);
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 12), chromeMat);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(0.48, -0.135, 0.15);
    g.add(jaw, screw);
  }

  g.scale.setScalar(1.18);
  return g;
}
