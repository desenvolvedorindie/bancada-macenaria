import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BenchGeometryModel, CameraPreset } from '../../types/workbench';
import { getPieceMachining2D } from '../../utils/pieceMachining2D';
import { createStressHeatmapMaterial } from '../stressHeatmap';
import { createConcreteFloorTexture } from '../textures';

export function clearThreeGroup(group: THREE.Group) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
  }
}

export function buildGarageEnvironment(
  envGroup: THREE.Group,
  isLightTheme: boolean
): { floorMesh: THREE.Mesh; wallMesh: THREE.Mesh } {
  clearThreeGroup(envGroup);

  const floorTex = createConcreteFloorTexture(isLightTheme);
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85, metalness: 0.05 })
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, 0, 3.5);
  floorMesh.receiveShadow = true;
  envGroup.add(floorMesh);

  const wallMesh = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 2.9, 0.14),
    new THREE.MeshStandardMaterial({
      color: isLightTheme ? 0xe5e0d5 : 0x263142,
      roughness: 0.92,
      metalness: 0.02
    })
  );
  wallMesh.position.set(0, 1.45, -0.07);
  wallMesh.receiveShadow = true;
  envGroup.add(wallMesh);

  const baseboard = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.11, 0.018),
    new THREE.MeshStandardMaterial({
      color: isLightTheme ? 0xf8fafc : 0x475569,
      roughness: 0.6
    })
  );
  baseboard.position.set(0, 0.055, 0.009);
  baseboard.receiveShadow = true;
  envGroup.add(baseboard);

  return { floorMesh, wallMesh };
}

export function getCameraPresetPose(
  preset: CameraPreset,
  isFolded: boolean
): { endPos: THREE.Vector3; center: THREE.Vector3 } {
  const center = new THREE.Vector3(0, 0.72, isFolded ? 0.25 : 0.72);
  let endPos = new THREE.Vector3(2.35, 1.85, 2.75);

  switch (preset) {
    case 'front':
      endPos = new THREE.Vector3(0, 0.95, 3.3);
      break;
    case 'side':
      endPos = new THREE.Vector3(3.2, 1.0, 0.85);
      break;
    case 'top':
      endPos = new THREE.Vector3(0, 3.6, 0.85);
      break;
    case 'bottom':
      endPos = new THREE.Vector3(1.6, 0.28, 2.3);
      center.set(0, 0.52, 0.65);
      break;
    case 'wall':
      endPos = new THREE.Vector3(1.2, 1.25, 2.65);
      center.set(0, 1.05, 0.15);
      break;
    case 'perspective':
    default:
      endPos = new THREE.Vector3(2.35, 1.85, 2.75);
      break;
  }

  return { endPos, center };
}

export function tagPartMesh(
  mesh: THREE.Mesh,
  model: BenchGeometryModel | null,
  selectableMeshes: THREE.Mesh[],
  originalEmissive: Map<THREE.Mesh, THREE.Color>,
  key: string,
  label: string,
  module: string,
  dimensions: string,
  material: string
) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const part = model?.parts.find((p) => p.key === key);
  const hw = part ? undefined : model?.hardware.find((h) => h.id === key);
  const weightLabel = part
    ? part.qty > 1
      ? `${part.weightKgEach.toFixed(1)} kg/un (${part.totalWeightKg.toFixed(1)} kg total)`
      : `${part.weightKgEach.toFixed(1)} kg`
    : hw
      ? hw.qty > 1
        ? `${hw.unitWeightKg.toFixed(2)} kg/un (${(hw.unitWeightKg * hw.qty).toFixed(2)} kg total)`
        : `${hw.unitWeightKg.toFixed(2)} kg`
      : undefined;

  let machiningNote: string | undefined;
  if (part && model) {
    const notes: string[] = [];
    if (part.kind === 'sheet') {
      const shapes = getPieceMachining2D(key, 0, part.lengthMm, part.widthMm, model.config, model.dims);
      const rounds = shapes.filter((s) => s.kind === 'cornerArc').length;
      const dogs = shapes.filter((s) => s.label === 'Dog Hole').length;
      const pockets = shapes.filter((s) => s.category === 'pocketHoles').length;
      const wallH = shapes.filter((s) => s.label?.startsWith('Furo Chumbador')).length;
      const latchH = shapes.filter((s) => s.label?.startsWith('Furo Ferrolho')).length;
      const wingH = shapes.filter((s) => s.label?.startsWith('Furo Parafuso + Borboleta')).length;
      const handleH = shapes.filter((s) => s.label?.startsWith('Furo Puxador')).length;
      if (rounds > 0) notes.push(`Arredondamento R25 mm (${rounds} cantos)`);
      if (key === 'wall_ledger_lip') {
        const backTMm = model.dims.backPanelThicknessMm;
        const ovMm = model.config.overhangMm;
        const rOutMm = Math.round(Math.min(14, backTMm - 2, Math.max(4, ovMm * 0.65)));
        const rInMm = Math.round(Math.min(4, backTMm * 0.35, Math.max(2, ovMm * 0.25)));
        notes.push(`Topo assimétrico: R${rOutMm} mm frente (giro) / R${rInMm} mm interno (trava)`);
      }
      if (key === 'top_panel' || key === 'top_panel_2') {
        notes.push('Bordas quebra-quina R2–R3 mm (preserva apoio plano traseiro)');
      }
      if (dogs > 0) notes.push(`${dogs} Dog Holes Ø${model.config.dogHoleDiameterMm ?? 20} mm`);
      if (pockets > 0) notes.push(`${pockets} Pocket Holes`);
      if (wallH > 0) notes.push(`${wallH} furos Ø12 mm (parede)`);
      if (latchH > 0) notes.push(`${latchH} furos Ø15 mm (ferrolho)`);
      if (wingH > 0) notes.push(`${wingH} furos Ø8 mm (borboleta)`);
      if (handleH > 0) notes.push(`${handleH} furos Ø5 mm (puxador)`);
    } else {
      if (key === 'wall_ledger') {
        notes.push('Arredondamento R25 mm (2 cantos inf.)', '6 furos Ø12 mm');
      } else if (key === 'stretcher_long' && model.config.includeLowerShelf) {
        notes.push('2 furos Ø8 mm (borboleta)', '2 cavas meia-madeira');
      } else if (key === 'leg_left' || key === 'leg_right') {
        notes.push('2 furos escareados Ø13/5,6 mm');
        if (!model.config.flipCasters) notes.push('4 furos rodízio na base');
      } else if (key === 'leg_left_top_rail' || key === 'leg_right_top_rail') {
        if (model.config.includeLowerShelf && model.config.includeBottomShelf) {
          notes.push('2 furos Ø8 mm (borboleta)');
        }
        notes.push(model.config.stretcherCount === 2 ? '2 cavas meia-madeira' : '1 cava meia-madeira');
      } else if (key === 'caster_flip_bar') {
        notes.push('8 furos Ø6 mm (rodízios)', 'furos dobradiças externas');
      } else if (key === 'wall_latch_block') {
        notes.push('4 furos Ø4 mm (trinco ferrolho 4")', '2 furos parede');
      }
    }
    if (notes.length > 0) machiningNote = notes.join(' • ');
  } else if (key === 'hw_wall_anchors' && model) {
    const ledgerBolts = 6;
    const capEachKg = 75;
    const totalCapKg = ledgerBolts * capEachKg;
    const wallLoadKg = model.weight.wallMountedKg;
    const loadPerBolt = (wallLoadKg / ledgerBolts).toFixed(1);
    const freeMarginKg = Math.max(0, Math.round(totalCapKg - wallLoadKg));
    machiningNote = `Suporta até ${capEachKg} kg/un (${totalCapKg} kg nos ${ledgerBolts} do barrote) • Carga atual: ${loadPerBolt} kg/un (${wallLoadKg.toFixed(1)} kg total • folga ${freeMarginKg} kg)`;
  }

  mesh.userData = {
    ...mesh.userData,
    partKey: key,
    label,
    module,
    dimensions,
    material,
    weightLabel,
    machiningNote
  };
  selectableMeshes.push(mesh);
  const mat = mesh.material as THREE.MeshStandardMaterial;
  if (mat && mat.emissive) {
    originalEmissive.set(mesh, mat.emissive.clone());
  }
}

export function applyStressMapToMeshes(
  selectableMeshes: THREE.Mesh[],
  stressMap: boolean,
  model: BenchGeometryModel | null
) {
  for (const mesh of selectableMeshes) {
    if (!mesh.userData.origMaterial) {
      mesh.userData.origMaterial = mesh.material;
    }
    if (stressMap) {
      if (!mesh.userData.stressMaterial && model) {
        const pk = (mesh.userData.partKey as string) || '';
        mesh.userData.stressMaterial = createStressHeatmapMaterial(mesh, pk, model);
      }
      if (mesh.userData.stressMaterial) {
        mesh.material = mesh.userData.stressMaterial;
      }
    } else if (mesh.userData.origMaterial) {
      mesh.material = mesh.userData.origMaterial;
    }
  }
}

export interface BenchSceneGroups {
  envGroup: THREE.Group;
  wallMountGroup: THREE.Group;
  benchRoot: THREE.Group;
  topGroup: THREE.Group;
  apronGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  centralStretcherMesh: THREE.Group;
  lowerShelfGroup: THREE.Group;
  bottomShelfGroup: THREE.Group;
  tableSawGroup: THREE.Group;
  routerGroup: THREE.Group;
  miterSawGroup: THREE.Group;
}

export function createBenchSceneGroups(scene: THREE.Scene): BenchSceneGroups {
  const envGroup = new THREE.Group();
  const wallMountGroup = new THREE.Group();
  const benchRoot = new THREE.Group();
  const topGroup = new THREE.Group();
  const apronGroup = new THREE.Group();
  const leftLegPivot = new THREE.Group();
  const rightLegPivot = new THREE.Group();
  const centralStretcherMesh = new THREE.Group();
  const lowerShelfGroup = new THREE.Group();
  const bottomShelfGroup = new THREE.Group();
  const tableSawGroup = new THREE.Group();
  const routerGroup = new THREE.Group();
  const miterSawGroup = new THREE.Group();

  scene.add(envGroup, wallMountGroup, benchRoot);
  benchRoot.add(
    topGroup,
    apronGroup,
    leftLegPivot,
    rightLegPivot,
    centralStretcherMesh,
    lowerShelfGroup,
    bottomShelfGroup,
    tableSawGroup,
    routerGroup,
    miterSawGroup
  );

  return {
    envGroup,
    wallMountGroup,
    benchRoot,
    topGroup,
    apronGroup,
    leftLegPivot,
    rightLegPivot,
    centralStretcherMesh,
    lowerShelfGroup,
    bottomShelfGroup,
    tableSawGroup,
    routerGroup,
    miterSawGroup
  };
}

export function initRendererAndControls(container: HTMLElement): {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
} {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0f141c');

  const w = Math.max(1, container.clientWidth);
  const h = Math.max(1, container.clientHeight);
  const camera = new THREE.PerspectiveCamera(42, w / h, 0.05, 40);
  camera.position.set(2.35, 1.85, 2.75);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.minDistance = 0.6;
  controls.maxDistance = 12;
  controls.target.set(0, 0.65, 0.65);

  return { scene, camera, renderer, controls };
}

export function setupSceneLights(scene: THREE.Scene): {
  ambientLight: THREE.AmbientLight;
  keyLight: THREE.DirectionalLight;
} {
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
  scene.add(ambientLight);
  scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.55));

  const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
  keyLight.position.set(3.2, 4.8, 3.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 15;
  keyLight.shadow.camera.left = -3.2;
  keyLight.shadow.camera.right = 3.2;
  keyLight.shadow.camera.top = 3.2;
  keyLight.shadow.camera.bottom = -2.0;
  keyLight.shadow.bias = -0.0004;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
  fillLight.position.set(-3.0, 2.2, 1.5);
  scene.add(fillLight);

  return { ambientLight, keyLight };
}

export function raycastSelectableMesh(
  e: PointerEvent,
  domElement: HTMLCanvasElement,
  camera: THREE.Camera,
  raycaster: THREE.Raycaster,
  pointer: THREE.Vector2,
  selectableMeshes: THREE.Mesh[]
): THREE.Mesh | null {
  const rect = domElement.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(selectableMeshes, false);
  const isVisible = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  };
  const visibleHit = hits.find((h) => isVisible(h.object));
  return visibleHit ? (visibleHit.object as THREE.Mesh) : null;
}

export function applyMeshHighlights(
  selectableMeshes: THREE.Mesh[],
  selectedPartKey: string | null,
  hoveredPartKey: string | null,
  originalEmissive: Map<THREE.Mesh, THREE.Color>,
  hoveredTTrackSegId: string | null = null
) {
  for (const mesh of selectableMeshes) {
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (!mat?.emissive) continue;
    const pk = mesh.userData.partKey as string;
    const segId = mesh.userData.tTrackSegId as string | undefined;
    const isHoveredTTrack = Boolean(hoveredTTrackSegId && segId === hoveredTTrackSegId);
    const isHoveredOther = Boolean(!hoveredTTrackSegId && hoveredPartKey && pk === hoveredPartKey);
    if (selectedPartKey && pk === selectedPartKey) {
      mat.emissive.setHex(0x0284c7);
      mat.emissiveIntensity = 0.55;
    } else if (isHoveredTTrack) {
      mat.emissive.setHex(0xfacc15);
      mat.emissiveIntensity = 1.15;
    } else if (isHoveredOther) {
      mat.emissive.setHex(0xf59e0b);
      mat.emissiveIntensity = 0.32;
    } else {
      const orig = originalEmissive.get(mesh);
      mat.emissive.copy(orig ?? new THREE.Color(0x000000));
      mat.emissiveIntensity = 0;
    }
  }
}
