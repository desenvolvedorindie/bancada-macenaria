import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SHEET_MATERIAL_CATALOG, WOOD_SPECIES_CATALOG } from '../data/catalogs';
import { BenchGeometryModel, CameraPreset, WorkbenchGroupVisibility } from '../types/workbench';
import { computeBenchTiltPose } from '../utils/tiltKinematics';
import { buildDimensionsGroup } from './dimensions3D';
import { computeFrontApronDogHoleXsMm, getPieceMachining2D } from '../utils/pieceMachining2D';
import { computeCenterRibXsMm, computeMiterCutoutBoundsMm } from '../utils/routerOptimizer';
import { buildHumanSilhouette } from './humanSilhouette';
import { WorkbenchRuler } from './ruler/WorkbenchRuler';
import { buildFnicelC8RouterTable, buildRouterTableRt0700 } from './routerTableRt0700';
import { buildBoschGts254 } from './tableSawGts254';
import { buildBoschMiterSaw254 } from './miterSawGcm254';
import { createConcreteFloorTexture, createWoodTexture } from './textures';
import { createStressHeatmapMaterial, getStressSummaryForPart } from './stressHeatmap';
import { RulerLiveState } from '../types/ruler';

export interface HoveredPartInfo {
  key: string;
  label: string;
  module: string;
  dimensions: string;
  material: string;
  weightLabel?: string;
  machiningNote?: string;
  screenX: number;
  screenY: number;
}

interface SceneCallbacks {
  onHoverPart?: (info: HoveredPartInfo | null) => void;
  onSelectPart?: (key: string | null) => void;
  onRulerStateChange?: (state: RulerLiveState) => void;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export class WorkbenchSceneManager {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private rafId: number | null = null;
  private disposed = false;

  // Iluminação e ambiente
  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private envGroup: THREE.Group;
  private floorMesh: THREE.Mesh | null = null;
  private wallMesh: THREE.Mesh | null = null;
  private humanGroup: THREE.Group;
  private dimsGroup: THREE.Group | null = null;

  // Hierarquia da bancada
  private model: BenchGeometryModel | null = null;
  private wallMountGroup: THREE.Group;
  private latchLevers: THREE.Object3D[] = [];
  private shelfLatchBars: THREE.Object3D[] = [];
  private flipCasterPivots: Array<{ pivot: THREE.Group; inwardDir: number }> = [];
  private legMovingHingeLeaves: Array<{
    mesh: THREE.Mesh;
    basePos: THREE.Vector3;
    pivot: THREE.Group;
    xSign: number;
  }> = [];
  private topPocketScrews: Array<{
    mesh: THREE.Object3D;
    basePos: THREE.Vector3;
    retractOffset: THREE.Vector3;
  }> = [];
  private benchRoot: THREE.Group;
  private topGroup: THREE.Group;
  private apronGroup: THREE.Group;
  private leftLegPivot: THREE.Group;
  private rightLegPivot: THREE.Group;
  private centralStretcherMesh: THREE.Group;
  private lowerShelfGroup: THREE.Group;
  private bottomShelfGroup: THREE.Group;
  private tableSawGroup: THREE.Group;
  private routerGroup: THREE.Group;
  private miterSawGroup: THREE.Group;
  public ruler: WorkbenchRuler;

  // Materiais compartilhados
  private topMaterials: THREE.MeshStandardMaterial[] = [];
  private selectableMeshes: THREE.Mesh[] = [];
  private originalEmissive = new Map<THREE.Mesh, THREE.Color>();

  // Estado visual
  private animationProgress = 1.0; // Começa aberta em uso (100%)
  private currentFlipLiftY = 0;
  private lastDimLiftY = 0;
  private exploded = false;
  private explodedItems: Array<{
    obj: THREE.Object3D;
    basePos: THREE.Vector3;
    offset: THREE.Vector3;
  }> = [];
  private xrayTop = false;
  private showWallAndFloor = true;
  private showHuman = true;
  private showDimensions = true;
  private stressMap = false;
  private groupVisibility: WorkbenchGroupVisibility = {
    top: true,
    apron: true,
    leftLeg: true,
    rightLeg: true,
    stretchers: true,
    lowerShelf: true,
    wallMount: true,
    tableSaw: true,
    router: true,
    miterSaw: true
  };
  private isLightTheme = false;
  private selectedPartKey: string | null = null;
  private hoveredPartKey: string | null = null;

  // Raycaster
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  // Câmera suave
  private camAnim: {
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
    startTime: number;
    durationMs: number;
  } | null = null;

  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0f141c');

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.05, 40);
    this.camera.position.set(2.35, 1.85, 2.75);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02;
    this.controls.minDistance = 0.6;
    this.controls.maxDistance = 12;
    this.controls.target.set(0, 0.65, 0.65);

    // Iluminação
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.55);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    this.keyLight.position.set(3.2, 4.8, 3.8);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 15;
    this.keyLight.shadow.camera.left = -3.2;
    this.keyLight.shadow.camera.right = 3.2;
    this.keyLight.shadow.camera.top = 3.2;
    this.keyLight.shadow.camera.bottom = -2.0;
    this.keyLight.shadow.bias = -0.0004;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    this.fillLight.position.set(-3.0, 2.2, 1.5);
    this.scene.add(this.fillLight);

    // Grupos raiz
    this.envGroup = new THREE.Group();
    this.scene.add(this.envGroup);
    this.buildEnvironment();

    this.humanGroup = buildHumanSilhouette();
    this.humanGroup.position.set(1.55, 0, 0.85);
    this.scene.add(this.humanGroup);

    this.wallMountGroup = new THREE.Group();
    this.scene.add(this.wallMountGroup);

    this.benchRoot = new THREE.Group();
    this.scene.add(this.benchRoot);

    this.topGroup = new THREE.Group();
    this.apronGroup = new THREE.Group();
    this.leftLegPivot = new THREE.Group();
    this.rightLegPivot = new THREE.Group();
    this.centralStretcherMesh = new THREE.Group();
    this.lowerShelfGroup = new THREE.Group();
    this.bottomShelfGroup = new THREE.Group();
    this.tableSawGroup = new THREE.Group();
    this.routerGroup = new THREE.Group();
    this.miterSawGroup = new THREE.Group();

    this.benchRoot.add(
      this.topGroup,
      this.apronGroup,
      this.leftLegPivot,
      this.rightLegPivot,
      this.centralStretcherMesh,
      this.lowerShelfGroup,
      this.bottomShelfGroup,
      this.tableSawGroup,
      this.routerGroup,
      this.miterSawGroup
    );

    this.ruler = new WorkbenchRuler({
      renderer: this.renderer,
      camera: this.camera,
      getTargetObjects: () => [this.benchRoot, this.wallMountGroup, this.envGroup],
      onStateChange: (state) => this.callbacks.onRulerStateChange?.(state)
    });
    this.scene.add(this.ruler.group);

    // Eventos
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointerleave', this.handlePointerLeave);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);

    this.animate();
  }

  private buildEnvironment() {
    this.clearGroup(this.envGroup);

    // Piso da garagem
    const floorTex = createConcreteFloorTexture(this.isLightTheme);
    const floorGeo = new THREE.PlaneGeometry(14, 14);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.85,
      metalness: 0.05
    });
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.set(0, 0, 3.5);
    this.floorMesh.receiveShadow = true;
    this.envGroup.add(this.floorMesh);

    // Parede principal em z = 0
    const wallGeo = new THREE.BoxGeometry(7.2, 2.9, 0.14);
    const wallMat = new THREE.MeshStandardMaterial({
      color: this.isLightTheme ? 0xe5e0d5 : 0x263142,
      roughness: 0.92,
      metalness: 0.02
    });
    this.wallMesh = new THREE.Mesh(wallGeo, wallMat);
    this.wallMesh.position.set(0, 1.45, -0.07);
    this.wallMesh.receiveShadow = true;
    this.envGroup.add(this.wallMesh);

    // Rodapé branco/cinza
    const baseboardGeo = new THREE.BoxGeometry(7.2, 0.11, 0.018);
    const baseboardMat = new THREE.MeshStandardMaterial({
      color: this.isLightTheme ? 0xf8fafc : 0x475569,
      roughness: 0.6
    });
    const baseboard = new THREE.Mesh(baseboardGeo, baseboardMat);
    baseboard.position.set(0, 0.055, 0.009);
    baseboard.receiveShadow = true;
    this.envGroup.add(baseboard);
  }

  private clearGroup(group: THREE.Group) {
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

  private tagPart(
    mesh: THREE.Mesh,
    key: string,
    label: string,
    module: string,
    dimensions: string,
    material: string
  ) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const part = this.model?.parts.find((p) => p.key === key);
    const hw = part ? undefined : this.model?.hardware.find((h) => h.id === key);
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
    if (part && this.model) {
      const notes: string[] = [];
      if (part.kind === 'sheet') {
        const shapes = getPieceMachining2D(
          key,
          0,
          part.lengthMm,
          part.widthMm,
          this.model.config,
          this.model.dims
        );
        const rounds = shapes.filter((s) => s.kind === 'cornerArc').length;
        const dogs = shapes.filter((s) => s.label === 'Dog Hole').length;
        const pockets = shapes.filter((s) => s.category === 'pocketHoles').length;
        const wallH = shapes.filter((s) => s.label?.startsWith('Furo Chumbador')).length;
        const latchH = shapes.filter((s) => s.label?.startsWith('Furo Ferrolho')).length;
        const wingH = shapes.filter((s) => s.label?.startsWith('Furo Parafuso + Borboleta')).length;
        const handleH = shapes.filter((s) => s.label?.startsWith('Furo Puxador')).length;
        if (rounds > 0) notes.push(`Arredondamento R25 mm (${rounds} cantos)`);
        if (key === 'wall_ledger_lip') {
          const backTMm = this.model.dims.backPanelThicknessMm;
          const ovMm = this.model.config.overhangMm;
          const rOutMm = Math.round(Math.min(14, backTMm - 2, Math.max(4, ovMm * 0.65)));
          const rInMm = Math.round(Math.min(4, backTMm * 0.35, Math.max(2, ovMm * 0.25)));
          notes.push(`Topo assimétrico: R${rOutMm} mm frente (giro) / R${rInMm} mm interno (trava)`);
        }
        if (key === 'top_panel' || key === 'top_panel_2') {
          notes.push('Bordas quebra-quina R2–R3 mm (preserva apoio plano traseiro)');
        }
        if (dogs > 0) notes.push(`${dogs} Dog Holes Ø${this.model.config.dogHoleDiameterMm ?? 20} mm`);
        if (pockets > 0) notes.push(`${pockets} Pocket Holes`);
        if (wallH > 0) notes.push(`${wallH} furos Ø12 mm (parede)`);
        if (latchH > 0) notes.push(`${latchH} furos Ø15 mm (ferrolho)`);
        if (wingH > 0) notes.push(`${wingH} furos Ø8 mm (borboleta)`);
        if (handleH > 0) notes.push(`${handleH} furos Ø5 mm (puxador)`);
      } else {
        if (key === 'wall_ledger') {
          notes.push('Arredondamento R25 mm (2 cantos inf.)', '6 furos Ø12 mm');
        } else if (key === 'stretcher_long' && this.model.config.includeLowerShelf) {
          notes.push('2 furos Ø8 mm (borboleta)', '2 cavas meia-madeira');
        } else if (key === 'leg_left' || key === 'leg_right') {
          notes.push('2 furos escareados Ø13/5,6 mm');
          if (!this.model.config.flipCasters) notes.push('4 furos rodízio na base');
        } else if (key === 'leg_left_top_rail' || key === 'leg_right_top_rail') {
          if (this.model.config.includeLowerShelf && this.model.config.includeBottomShelf) {
            notes.push('2 furos Ø8 mm (borboleta)');
          }
          notes.push(
            this.model.config.stretcherCount === 2 ? '2 cavas meia-madeira' : '1 cava meia-madeira'
          );
        } else if (key === 'caster_flip_bar') {
          notes.push('8 furos Ø6 mm (rodízios)', 'furos dobradiças externas');
        } else if (key === 'wall_latch_block') {
          notes.push('4 furos Ø4 mm (trinco ferrolho 4")', '2 furos parede');
        }
      }
      if (notes.length > 0) machiningNote = notes.join(' • ');
    } else if (key === 'hw_wall_anchors' && this.model) {
      const ledgerBolts = 6;
      const capEachKg = 75;
      const totalCapKg = ledgerBolts * capEachKg;
      const wallLoadKg = this.model.weight.wallMountedKg;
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
    this.selectableMeshes.push(mesh);
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (mat && mat.emissive) {
      this.originalEmissive.set(mesh, mat.emissive.clone());
    }
  }

  private registerExplode(obj: THREE.Object3D, ox: number, oy: number, oz: number) {
    this.explodedItems.push({
      obj,
      basePos: obj.position.clone(),
      offset: new THREE.Vector3(ox, oy, oz)
    });
  }

  private tagHardware(obj: THREE.Object3D, hwId: string) {
    const hw = this.model?.hardware.find((h) => h.id === hwId);
    if (!hw) return;
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (child.material instanceof THREE.MeshStandardMaterial) {
          child.material = child.material.clone();
        }
        this.tagPart(
          child,
          hwId,
          hw.name,
          hw.category,
          hw.spec,
          `Ferragem • ${hw.qty} ${hw.unit}`
        );
      }
    });
  }

  private createRoundedTopBoxGeometry(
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

  private buildCasterAssembly(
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
      color: isColson2in ? 0xf97316 : 0xdc2626, // Laranja PU Colson ou vermelho PU
      roughness: 0.42,
      metalness: 0.1
    });
    const hubMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.6,
      roughness: 0.35
    });

    // Chapa superior de fixação (em y = 0 descendo)
    const plateH = 0.005;
    const plateW = plateSizeM;
    const plateD = isColson2in ? 0.05 : plateSizeM;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(plateW, plateH, plateD), steelMat);
    plate.position.set(0, -plateH / 2, 0);
    plate.castShadow = true;
    caster.add(plate);

    // Garfo giratório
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

    // Roda
    const wheelW = isColson2in ? 0.028 : Math.max(0.026, wheelDiaM * 0.4);
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 24),
      wheelMat
    );
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, wheelCenterY, 0);
    wheel.castShadow = true;
    caster.add(wheel);

    // Miolo/eixo
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelR * 0.45, wheelR * 0.45, wheelW + 0.004, 16),
      hubMat
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.set(0, wheelCenterY, 0);
    caster.add(hub);

    // Pedal de trava
    const brake = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.008, 0.042), steelMat);
    brake.position.set(0, wheelCenterY + wheelR * 0.3, wheelR * 0.92);
    brake.rotation.x = 0.35;
    caster.add(brake);

    return caster;
  }

  public updateModel(model: BenchGeometryModel) {
    this.model = model;
    this.selectableMeshes = [];
    this.originalEmissive.clear();
    this.topMaterials = [];
    this.latchLevers = [];
    this.shelfLatchBars = [];
    this.flipCasterPivots = [];
    this.legMovingHingeLeaves = [];
    this.topPocketScrews = [];
    this.explodedItems = [];

    this.clearGroup(this.wallMountGroup);
    this.clearGroup(this.topGroup);
    this.clearGroup(this.apronGroup);
    this.clearGroup(this.leftLegPivot);
    this.clearGroup(this.rightLegPivot);
    this.clearGroup(this.centralStretcherMesh);
    this.clearGroup(this.lowerShelfGroup);
    this.clearGroup(this.bottomShelfGroup);
    this.clearGroup(this.tableSawGroup);
    this.clearGroup(this.routerGroup);
    this.clearGroup(this.miterSawGroup);

    const { config, dims } = model;
    const woodSpec = WOOD_SPECIES_CATALOG[config.woodSpecies];
    const sheetSpec = SHEET_MATERIAL_CATALOG[config.topMaterial];

    const woodTexH = createWoodTexture(woodSpec.colorHex, woodSpec.grainHex, true);
    const woodTexV = createWoodTexture(woodSpec.colorHex, woodSpec.grainHex, false);
    const legTex = createWoodTexture(
      config.woodSpecies === 'Pinus Aparelhado' ? '#d4b282' : '#bc8b5c',
      woodSpec.grainHex,
      false
    );
    const topTex = createWoodTexture(sheetSpec.colorHex, sheetSpec.edgeHex, true);

    const makeWoodMat = (tex: THREE.CanvasTexture) =>
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.04 });

    const makeTopMat = () => {
      const m = new THREE.MeshStandardMaterial({
        map: topTex,
        roughness: 0.55,
        metalness: 0.05,
        transparent: this.xrayTop,
        opacity: this.xrayTop ? 0.32 : 1.0
      });
      this.topMaterials.push(m);
      return m;
    };

    const metalDarkMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.78,
      roughness: 0.32
    });
    const hingeSteelMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      metalness: 0.82,
      roughness: 0.25
    });

    // Dimensões em metros
    const L = config.tableLengthMm / 1000;
    const D = config.tableDepthMm / 1000;
    const topSingleT = config.topThicknessMm / 1000;
    const frameL = dims.frameL / 1000;
    const frameD = dims.frameD / 1000;
    const apronT = dims.apronT / 1000;
    const apronH = dims.apronH / 1000;
    const innerFrameL = dims.innerFrameL / 1000;
    const innerFrameD = dims.innerFrameD / 1000;
    const legW = dims.legW / 1000;
    const legD = dims.legD / 1000;
    const woodLegL = dims.woodLegLength / 1000;
    const legFrameD = dims.legFrameDepth / 1000;
    const legCrossL = dims.legCrossRailLength / 1000;
    const railT = dims.railT / 1000;
    const railH = dims.railH / 1000;
    const strT = dims.strT / 1000;
    const strH = dims.strH / 1000;
    const strL = dims.stretcherLength / 1000;
    const casterH = dims.casterHeightMm / 1000;
    const casterDia = dims.casterWheelDiaMm / 1000;
    const casterPlate = dims.casterPlateMm / 1000;
    const wallY = dims.wallLedgerHeightMm / 1000;
    const wallTopY = dims.wallTopHeightMm / 1000;
    const wallLedgerL = dims.wallLedgerLength / 1000;
    const wallLedgerT = dims.wallLedgerT / 1000;
    const wallLedgerH = dims.wallLedgerH / 1000;

    // 1. TAMPO (y = 0 até effectiveTopT) — com recorte em U opcional para embutir Bosch GTS 254 apontada no comprido
    const layers = config.doubleTop ? 2 : 1;
    const sawCutAlongX = 0.69; // largura do recorte no eixo X (690 mm = 69 cm)
    const sawCutAlongZ = 0.69; // profundidade do recorte a partir de D/2 (690 mm = 69 cm rente à borda frontal)
    const hingeAbsXTop = frameL / 2 - apronT - legW;
    // A serra de bancada desliza até o limite interno dos pés da mesa; a tupia mantém folga da dobradiça
    const sawMaxInnerHalfX = Math.max(sawCutAlongX / 2, hingeAbsXTop);
    const sawTotalSpanX = sawMaxInnerHalfX * 2;
    const maxInnerHalfX = Math.max(sawCutAlongX / 2, hingeAbsXTop - 0.055);
    const totalSpanX = maxInnerHalfX * 2;
    const isBackOnlyOverhang = config.overhangMode === 'back_only';
    const ovM = config.overhangMm / 1000;
    const frameOffsetZ = isBackOnlyOverhang ? ovM / 2 : 0;
    const frontOvM = isBackOnlyOverhang ? 0 : ovM;
    const sideOvM = isBackOnlyOverhang ? 0 : ovM;
    const hasSawCutout =
      Boolean(config.includeTableSaw) &&
      sawTotalSpanX >= sawCutAlongX &&
      innerFrameD >= sawCutAlongZ - (frontOvM + apronT);

    // Posição contínua da serra ao longo do tampo (0 = extrema esquerda até maxTravelM = extrema direita)
    const maxSawTravelM = Math.max(0, sawTotalSpanX - sawCutAlongX);
    const sawTravelM =
      config.tableSawOffsetMm !== undefined
        ? Math.max(0, Math.min(maxSawTravelM, config.tableSawOffsetMm / 1000))
        : maxSawTravelM;
    const cutCenterX = -sawMaxInnerHalfX + sawCutAlongX / 2 + sawTravelM;
    const sawCenterX = cutCenterX + 0.016;
    const sawCenterZ = D / 2 - 0.4125; // borda externa da extensão recolhida (+0.2775 + 0.135 = +0.4125) fica rente à borda frontal D/2
    const cutMinX = cutCenterX - sawCutAlongX / 2;
    const cutMaxX = cutCenterX + sawCutAlongX / 2;
    const cutMinZ = D / 2 - sawCutAlongZ;
    const cutMaxZ = D / 2;

    // Rebaixo opcional para Tupia Invertida (Placa CCIEAO 205 × 164 mm ou Placa FNICEL C8 240 × 200 mm)
    const isFnicelC8 = (config.routerKitId ?? 'plate_205x164') === 'fnicel_c8_240x200';
    const routerRotDeg = config.routerRotationDeg ?? 0;
    const routerIsRot90 = routerRotDeg === 90 || routerRotDeg === 270;
    const baseRouterW = isFnicelC8 ? 0.24 : 0.205;
    const baseRouterD = isFnicelC8 ? 0.2 : 0.164;
    const routerPlateW = routerIsRot90 ? baseRouterD : baseRouterW;
    const routerPlateD = routerIsRot90 ? baseRouterW : baseRouterD;
    const baseThroughW = isFnicelC8 ? 0.17 : 0.136;
    const baseThroughD = isFnicelC8 ? 0.14 : 0.136;
    const routerThroughW = routerIsRot90 ? baseThroughD : baseThroughW;
    const routerThroughD = routerIsRot90 ? baseThroughW : baseThroughD;
    const routerRecessDepth = 0.005;
    const maxRouterX = Math.max(0, maxInnerHalfX * 2 - routerPlateW);
    const routerTravelX =
      config.routerOffsetXMm !== undefined
        ? Math.max(0, Math.min(maxRouterX, config.routerOffsetXMm / 1000))
        : maxRouterX * 0.15;
    const routerCenterX = -maxInnerHalfX + routerPlateW / 2 + routerTravelX;

    const maxRouterZ = Math.max(0, innerFrameD - routerPlateD - 0.02);
    const routerTravelZ =
      config.routerOffsetZMm !== undefined
        ? Math.max(0, Math.min(maxRouterZ, config.routerOffsetZMm / 1000))
        : maxRouterZ * 0.5;
    const routerCenterZ = -(innerFrameD / 2 - 0.01) + routerPlateD / 2 + routerTravelZ + frameOffsetZ;

    const rMinX = routerCenterX - routerPlateW / 2;
    const rMaxX = routerCenterX + routerPlateW / 2;
    const rMinZ = routerCenterZ - routerPlateD / 2;
    const rMaxZ = routerCenterZ + routerPlateD / 2;
    const rHoleMinX = routerCenterX - routerThroughW / 2;
    const rHoleMaxX = routerCenterX + routerThroughW / 2;
    const rHoleMinZ = routerCenterZ - routerThroughD / 2;
    const rHoleMaxZ = routerCenterZ + routerThroughD / 2;
    const hasRouterCutout =
      Boolean(config.includeRouterTable) &&
      totalSpanX >= routerPlateW &&
      innerFrameD >= routerPlateD + 0.02;

    // Recorte de rebaixo no tampo para Serra de Esquadria Telescópica Bosch 254 mm (mesa 95 mm rente ao tampo)
    const miterBounds = computeMiterCutoutBoundsMm(config, dims);
    const miterRotDeg = miterBounds.rotDeg;
    const miterRotRad = miterBounds.rotRad;
    const miterIsRot90 = miterBounds.isRot90;
    const miterCutW = miterBounds.cutW / 1000;
    const miterCutD = miterBounds.cutD / 1000;
    const hasMiterCutout = miterBounds.hasMiter;
    const mCutCenterX = miterBounds.mCutCX / 1000;
    const mCutCenterZ = miterBounds.mCutCZ / 1000;
    const mCutMinX = miterBounds.mCutMinX / 1000;
    const mCutMaxX = miterBounds.mCutMaxX / 1000;
    const mCutMinZ = miterBounds.mCutMinZ / 1000;
    const mCutMaxZ = miterBounds.mCutMaxZ / 1000;
    const miterOpenBack = miterBounds.openBack;
    const miterOpenFront = miterBounds.openFront;
    const miterOpenLeft = miterBounds.openLeft;
    const miterOpenRight = miterBounds.openRight;
    const miterAnyEdgeOpen = miterOpenBack || miterOpenFront || miterOpenLeft || miterOpenRight;
    const miterCenterX = miterBounds.miterCenterX / 1000;
    const miterCenterZ = miterBounds.miterCenterZ / 1000;

    // Pontos dos furos passantes Dog Holes (malha uniforme 100 × 100 mm Ø 19/20 mm)
    const dogHoleR = ((config.dogHoleDiameterMm ?? 20) / 2) / 1000;
    const dogMarginM = (config.dogHoleMarginMm ?? 55) / 1000;
    const spacing = 0.1;
    const usableHalfX = Math.max(0, frameL / 2 - apronT - dogHoleR - dogMarginM);
    const usableHalfZ = Math.max(0, frameD / 2 - apronT - dogHoleR - dogMarginM);
    const countX = Math.max(2, Math.floor((usableHalfX - spacing / 2) / spacing) * 2 + 2);
    const countZ = Math.max(1, Math.floor((2 * usableHalfZ) / spacing) + 1);
    const startX = -((countX - 1) * spacing) / 2;
    const startZ = -((countZ - 1) * spacing) / 2 + frameOffsetZ;
    const lastZ = startZ + (countZ - 1) * spacing;

    // Trilhos T-Track (19 × 9,5 mm) posicionados exatamente no ponto médio entre as linhas/colunas de Dog Holes
    const tTrackLayout = config.tTrackLayout ?? 'double_long';
    const isZoned = tTrackLayout === 'zoned';
    const defaultBackZ = countZ >= 2 ? startZ + spacing * 0.5 : -D / 2 + ovM + apronT + 0.065;
    const miterFenceWorldX = miterCenterX - Math.sin(miterRotRad) * 0.072;
    const miterFenceWorldZ = miterCenterZ - Math.cos(miterRotRad) * 0.072;
    const snapToMidZ = (targetZ: number) => {
      if (countZ < 2) {
        return Math.max(-D / 2 + ovM + apronT + 0.05, Math.min(D / 2 - frontOvM - apronT - 0.05, targetZ));
      }
      const k = Math.max(0, Math.min(countZ - 2, Math.round((targetZ - startZ) / spacing - 0.5)));
      return startZ + (k + 0.5) * spacing;
    };
    const snapToMidX = (targetX: number) => {
      if (countX < 2) {
        return Math.max(-L / 2 + sideOvM + apronT + 0.05, Math.min(L / 2 - sideOvM - apronT - 0.05, targetX));
      }
      const k = Math.max(0, Math.min(countX - 2, Math.round((targetX - startX) / spacing - 0.5)));
      return startX + (k + 0.5) * spacing;
    };
    const tTrackBackZ = defaultBackZ;
    const miterVerticalFenceX =
      isZoned && hasMiterCutout && miterIsRot90
        ? miterRotDeg === 270
          ? -(-startX - spacing * 0.5)
          : -startX - spacing * 0.5
        : null;
    let tTrackMidZ = countZ >= 2 ? lastZ - spacing * 0.5 : D / 2 - frontOvM - apronT - 0.065;
    if (hasSawCutout && countZ >= 2) {
      let bestMidZ = tTrackBackZ + spacing;
      for (let iz = 0; iz < countZ - 1; iz++) {
        const candMidZ = startZ + (iz + 0.5) * spacing;
        if (candMidZ < cutMinZ - 0.025) {
          bestMidZ = candMidZ;
        }
      }
      tTrackMidZ = bestMidZ;
    }
    const transRightX = countX >= 2 ? -startX - spacing * 0.5 : L / 2 - sideOvM - apronT - 0.065;
    const transLeftX = -transRightX;
    const tTrackTransX = transRightX;
    const cornerLen = 0.1; // peça de junção de quina 100 mm (perfil corte duplo 45°)
    const cornerGap = 0.001; // 1 mm de folga visual entre o trilho longo e o conector separado
    const isLShape = tTrackLayout === 'l_shape' && countX >= 2;
    const tTrackLeftBound = isLShape ? transLeftX + cornerLen + cornerGap : -L / 2;
    const tTrackRightBound = isLShape ? transRightX - cornerLen - cornerGap : L / 2;
    const tTrackLenX = Math.max(0.3, tTrackRightBound - tTrackLeftBound);
    const tTrackCenterX = (tTrackLeftBound + tTrackRightBound) / 2;
    const tTrackFrontZ = countZ >= 2 ? lastZ - spacing * 0.5 : D / 2 - frontOvM - apronT - 0.065;
    const hasFrontLine =
      config.includeTTrack &&
      !(tTrackLayout === 'double_long' && Math.abs(tTrackFrontZ - tTrackMidZ) < 0.04);
    const tTrackTransZ0 = isLShape ? tTrackBackZ + cornerLen + cornerGap : tTrackBackZ + 0.045;
    const tTrackTransZ1 = Math.max(
      tTrackTransZ0 + 0.2,
      hasFrontLine
        ? tTrackFrontZ - cornerLen - cornerGap
        : countZ >= 2
          ? lastZ - 0.02
          : D / 2 - frontOvM - apronT - 0.06
    );
    const tTrackTransCenterZ = isLShape ? (tTrackTransZ0 + tTrackTransZ1) / 2 : 0;
    const tTrackTransLenZ = Math.max(0.2, tTrackTransZ1 - tTrackTransZ0);

    // Lista de trilhos transversais para o layout "Por Zona (Máquinas)" — cada trilho acompanha X e Z da sua ferramenta
    const zonedTransTracks: Array<{ x: number; z0: number; z1: number; label: string; module: string }> = [];
    if (isZoned) {
      if (hasRouterCutout) {
        const snapLeftMid = (limitX: number) => {
          if (!config.includeDogHoles || countX < 2) return limitX;
          const k = Math.floor((limitX - startX) / spacing - 0.5);
          return startX + (k + 0.5) * spacing;
        };
        const snapRightMid = (limitX: number) => {
          if (!config.includeDogHoles || countX < 2) return limitX;
          const k = Math.ceil((limitX - startX) / spacing - 0.5);
          return startX + (k + 0.5) * spacing;
        };
        const snapTopMid = (limitZ: number) => {
          if (!config.includeDogHoles || countZ < 2) return limitZ;
          const k = Math.floor((limitZ - startZ) / spacing - 0.5);
          return startZ + (k + 0.5) * spacing;
        };
        const snapBotMid = (limitZ: number) => {
          if (!config.includeDogHoles || countZ < 2) return limitZ;
          const k = Math.ceil((limitZ - startZ) / spacing - 0.5);
          return startZ + (k + 0.5) * spacing;
        };
        const rLeft = Math.max(-L / 2 + ovM + apronT + 0.05, snapLeftMid(rMinX - 0.045));
        const rRight =
          hasSawCutout && cutMinX > rMaxX + 0.05 && cutMinX - rMaxX <= 0.28
            ? (rMaxX + cutMinX) / 2
            : Math.min(L / 2 - ovM - apronT - 0.05, snapRightMid(rMaxX + 0.045));
        const showBack = !hasMiterCutout || !miterIsRot90;
        const baseZ0 = showBack ? tTrackBackZ + 0.015 : -D / 2;
        const baseZ1 = hasFrontLine ? tTrackFrontZ - 0.015 : D / 2;
        const routerInFrontZone = hasFrontLine && rMinZ >= tTrackFrontZ - 0.02;
        const routerCrossesFront = hasFrontLine && rMinZ < tTrackFrontZ - 0.02 && rMaxZ > tTrackFrontZ + 0.02;
        const routerInBackZone = showBack && rMaxZ <= tTrackBackZ + 0.02;
        const routerSegments: Array<[number, number]> = routerInFrontZone
          ? [[tTrackFrontZ + 0.015, D / 2]]
          : routerInBackZone
            ? [[-D / 2, tTrackBackZ - 0.015]]
            : routerCrossesFront
              ? [
                  [baseZ0, tTrackFrontZ - 0.015],
                  [tTrackFrontZ + 0.015, D / 2]
                ]
              : [[baseZ0, baseZ1]];
        for (const [rz0, rz1] of routerSegments) {
          if (rz1 - rz0 >= 0.12) {
            zonedTransTracks.push(
              { x: rLeft, z0: rz0, z1: rz1, label: 'Trilho T-Track (Guia Esq. Tupia)', module: 'Zona Tupia Invertida' },
              { x: rRight, z0: rz0, z1: rz1, label: 'Trilho T-Track (Guia Dir. Tupia)', module: 'Zona Tupia Invertida' }
            );
          }
        }
      }
      if (miterVerticalFenceX !== null && !zonedTransTracks.some((t) => Math.abs(t.x - miterVerticalFenceX) < 0.08)) {
        zonedTransTracks.push({
          x: miterVerticalFenceX,
          z0: Math.max(-D / 2 + ovM + apronT + 0.05, mCutMinZ - 0.55),
          z1: Math.min(D / 2 - ovM - apronT - 0.05, mCutMaxZ + 0.55),
          label: 'Trilho T-Track (Batente Esquadria)',
          module: 'Zona Serra de Esquadria'
        });
      }
      const freeSideX = hasSawCutout && cutCenterX > 0 ? transLeftX : transRightX;
      const routerCoversFreeSide = hasRouterCutout && Math.abs(routerCenterX - freeSideX) < 0.65;
      const miterCoversFreeSide = hasMiterCutout && Math.abs(mCutCenterX - freeSideX) < 0.65;
      if (
        !routerCoversFreeSide &&
        !miterCoversFreeSide &&
        !zonedTransTracks.some((t) => Math.abs(t.x - freeSideX) < 0.08)
      ) {
        const showBack = !hasMiterCutout || !miterIsRot90;
        zonedTransTracks.push({
          x: freeSideX,
          z0: showBack ? tTrackBackZ + 0.045 : defaultBackZ,
          z1: hasFrontLine ? tTrackFrontZ - 0.045 : (countZ >= 2 ? -startZ - 0.02 : D / 2 - ovM - apronT - 0.06),
          label: 'Trilho T-Track (Área Livre / Montagem)',
          module: 'Acessórios do Tampo'
        });
      }
    }

    const subtractRange = (
      list: Array<[number, number]>,
      obsMin: number,
      obsMax: number
    ): Array<[number, number]> => {
      const next: Array<[number, number]> = [];
      for (const [a, b] of list) {
        if (obsMax <= a || obsMin >= b) {
          next.push([a, b]);
        } else {
          if (obsMin - a >= 0.01) next.push([a, obsMin]);
          if (b - obsMax >= 0.01) next.push([obsMax, b]);
        }
      }
      return next;
    };

    const filterTrackX = (zPos: number, baseIntervals: Array<[number, number]>) => {
      let res = baseIntervals;
      if (hasSawCutout && zPos >= cutMinZ - 0.035 && zPos <= cutMaxZ + 0.035) {
        res = subtractRange(res, cutMinX, cutMaxX);
      }
      if (hasRouterCutout && zPos >= rMinZ - 0.035 && zPos <= rMaxZ + 0.035) {
        res = subtractRange(res, rMinX, rMaxX);
      }
      if (hasMiterCutout && zPos >= mCutMinZ - 0.035 && zPos <= mCutMaxZ + 0.035) {
        res = subtractRange(res, mCutMinX, mCutMaxX);
      }
      return res.filter(([a, b]) => b - a >= 0.12);
    };

    const filterTrackZ = (xPos: number, baseIntervals: Array<[number, number]>) => {
      let res = baseIntervals;
      if (hasSawCutout && xPos >= cutMinX - 0.035 && xPos <= cutMaxX + 0.035) {
        res = subtractRange(res, cutMinZ, cutMaxZ);
      }
      if (hasRouterCutout && xPos >= rMinX - 0.035 && xPos <= rMaxX + 0.035) {
        res = subtractRange(res, rMinZ, rMaxZ);
      }
      if (hasMiterCutout && xPos >= mCutMinX - 0.035 && xPos <= mCutMaxX + 0.035) {
        res = subtractRange(res, mCutMinZ, mCutMaxZ);
      }
      return res.filter(([a, b]) => b - a >= 0.12);
    };

    const totalBackStart = isLShape ? transLeftX - 0.015 : tTrackLeftBound;
    const totalBackEnd = isLShape ? transRightX + 0.015 : tTrackRightBound;
    const hasBackLine = !isZoned || !hasMiterCutout || !miterIsRot90;
    const activeBackSegs =
      config.includeTTrack && hasBackLine
        ? filterTrackX(tTrackBackZ, [[totalBackStart, totalBackEnd]])
        : [];
    const activeFrontSegs =
      config.includeTTrack && hasFrontLine
        ? filterTrackX(tTrackFrontZ, [[totalBackStart, totalBackEnd]])
        : [];
    const activeMidSegs =
      config.includeTTrack && tTrackLayout === 'double_long'
        ? filterTrackX(tTrackMidZ, [[tTrackLeftBound, tTrackRightBound]])
        : [];
    const activeZonedTransSegs: Array<{ x: number; z0: number; z1: number }> = [];
    if (config.includeTTrack && isZoned) {
      for (const tr of zonedTransTracks) {
        for (const [sz0, sz1] of filterTrackZ(tr.x, [[tr.z0, tr.z1]])) {
          activeZonedTransSegs.push({ x: tr.x, z0: sz0, z1: sz1 });
        }
      }
    }
    const activeLShapeTransSegs: Array<{ x: number; z0: number; z1: number }> = [];
    if (config.includeTTrack && isLShape) {
      for (const sideX of [transLeftX, transRightX]) {
        const miterBlocksSide =
          hasMiterCutout &&
          ((sideX < 0 && miterOpenLeft) ||
            (sideX > 0 && miterOpenRight) ||
            Math.abs(mCutCenterX - sideX) < 0.55);
        if (miterBlocksSide) continue;
        for (const [sz0, sz1] of filterTrackZ(sideX, [
          [tTrackBackZ - 0.0095, hasFrontLine ? tTrackFrontZ + 0.0095 : tTrackTransZ1]
        ])) {
          activeLShapeTransSegs.push({ x: sideX, z0: sz0, z1: sz1 });
        }
      }
    }

    const ribXsM = computeCenterRibXsMm(config, dims).map((xMm) => xMm / 1000);
    const dogHolePoints: Array<{ x: number; z: number; r: number }> = [];
    if (config.includeDogHoles) {
      for (let ix = 0; ix < countX; ix++) {
        const hx = startX + ix * spacing;
        if (ribXsM.some((rx) => Math.abs(hx - rx) < strT / 2 + dogHoleR + 0.002)) {
          continue; // evita furar sobre os 2 barrotes longitudinais sob o tampo
        }
        for (let iz = 0; iz < countZ; iz++) {
          const hz = startZ + iz * spacing;
          if (
            hasSawCutout &&
            hx >= cutMinX - dogHoleR - 0.015 &&
            hx <= cutMaxX + dogHoleR + 0.015 &&
            hz >= cutMinZ - dogHoleR - 0.015
          ) {
            continue;
          }
          if (
            hasRouterCutout &&
            hx >= rMinX - dogHoleR - 0.015 &&
            hx <= rMaxX + dogHoleR + 0.015 &&
            hz >= rMinZ - dogHoleR - 0.015 &&
            hz <= rMaxZ + dogHoleR + 0.015
          ) {
            continue;
          }
          if (
            hasMiterCutout &&
            hx >= mCutMinX - dogHoleR - 0.015 &&
            hx <= mCutMaxX + dogHoleR + 0.015 &&
            hz >= mCutMinZ - dogHoleR - 0.015 &&
            hz <= mCutMaxZ + dogHoleR + 0.015
          ) {
            continue;
          }
          if (config.includeTTrack) {
            const ttMargin = isZoned ? Math.max(dogHoleR + 0.035, 0.045) : dogHoleR + 0.02;
            if (
              Math.abs(hz - tTrackBackZ) < ttMargin &&
              activeBackSegs.some(([x0, x1]) => hx >= x0 - ttMargin && hx <= x1 + ttMargin)
            ) {
              continue;
            }
            if (
              Math.abs(hz - tTrackMidZ) < ttMargin &&
              activeMidSegs.some(([x0, x1]) => hx >= x0 - ttMargin && hx <= x1 + ttMargin)
            ) {
              continue;
            }
            if (
              activeLShapeTransSegs.some(
                (t) => Math.abs(hx - t.x) < ttMargin && hz >= t.z0 - ttMargin && hz <= t.z1 + ttMargin
              )
            ) {
              continue;
            }
            if (
              activeZonedTransSegs.some(
                (t) => Math.abs(hx - t.x) < ttMargin && hz >= t.z0 - ttMargin && hz <= t.z1 + ttMargin
              )
            ) {
              continue;
            }
            if (
              Math.abs(hz - tTrackFrontZ) < ttMargin &&
              activeFrontSegs.some(([x0, x1]) => hx >= x0 - ttMargin && hx <= x1 + ttMargin)
            ) {
              continue;
            }
          }
          dogHolePoints.push({ x: hx, z: hz, r: dogHoleR });
        }
      }
    }

    const secondTopMm = config.doubleTop ? (config.secondTopThicknessMm ?? config.topThicknessMm) : 0;
    const layerThicknessesMm = config.doubleTop ? [secondTopMm, config.topThicknessMm] : [config.topThicknessMm];
    const layerHeightsM = layerThicknessesMm.map((t) => t / 1000);
    let cumTopY = 0;

    const addRectHole = (shape: THREE.Shape, x0: number, x1: number, z0: number, z1: number) => {
      const hp = new THREE.Path();
      hp.moveTo(x0, z0);
      hp.lineTo(x0, z1);
      hp.lineTo(x1, z1);
      hp.lineTo(x1, z0);
      hp.closePath();
      shape.holes.push(hp);
    };

    for (let i = 0; i < layers; i++) {
      const layerH = layerHeightsM[i];
      const layerY = cumTopY + layerH / 2;
      const topKey =
        config.doubleTop && i === 0 && secondTopMm !== config.topThicknessMm
          ? 'top_panel_2'
          : 'top_panel';
      const topLabel = config.doubleTop
        ? i === 0
          ? 'Tampo Principal (Camada Inferior)'
          : 'Tampo Principal (Camada Superior)'
        : 'Tampo Principal';
      const topDim = config.doubleTop
        ? `${config.tableLengthMm} × ${config.tableDepthMm} × ${layerThicknessesMm[i]} mm (Total: ${config.topThicknessMm} + ${secondTopMm} = ${dims.effectiveTopT} mm)`
        : `${config.tableLengthMm} × ${config.tableDepthMm} × ${layerThicknessesMm[i]} mm`;

      const baseCornerR = Math.min(0.025, L * 0.45, D * 0.45);
      const backCornerR =
        ovM <= 0 ? 0 : isBackOnlyOverhang ? Math.min(baseCornerR, ovM) : baseCornerR;
      const frontCornerR = isBackOnlyOverhang || ovM <= 0 ? 0 : baseCornerR;
      const topShape = new THREE.Shape();
      topShape.moveTo(-L / 2 + backCornerR, -D / 2);
      if (miterOpenBack) {
        const bx0 = Math.max(-L / 2 + backCornerR, mCutMinX);
        const bx1 = Math.min(L / 2 - backCornerR, mCutMaxX);
        topShape.lineTo(bx0, -D / 2);
        topShape.lineTo(bx0, mCutMaxZ);
        topShape.lineTo(bx1, mCutMaxZ);
        topShape.lineTo(bx1, -D / 2);
      }
      topShape.lineTo(L / 2 - backCornerR, -D / 2);
      if (backCornerR > 0) {
        topShape.absarc(L / 2 - backCornerR, -D / 2 + backCornerR, backCornerR, -Math.PI / 2, 0, false);
      }
      if (miterOpenRight) {
        const rz0 = Math.max(-D / 2 + backCornerR, mCutMinZ);
        const rz1 = Math.min(D / 2 - frontCornerR, mCutMaxZ);
        topShape.lineTo(L / 2, rz0);
        topShape.lineTo(mCutMinX, rz0);
        topShape.lineTo(mCutMinX, rz1);
        topShape.lineTo(L / 2, rz1);
      }
      topShape.lineTo(L / 2, D / 2 - frontCornerR);
      if (frontCornerR > 0) {
        topShape.absarc(L / 2 - frontCornerR, D / 2 - frontCornerR, frontCornerR, 0, Math.PI / 2, false);
      }
      const frontNotches: Array<{ minX: number; maxX: number; minZ: number }> = [];
      if (hasSawCutout) {
        frontNotches.push({ minX: cutMinX, maxX: cutMaxX, minZ: cutMinZ });
      }
      if (miterOpenFront) {
        frontNotches.push({
          minX: Math.max(-L / 2 + frontCornerR, mCutMinX),
          maxX: Math.min(L / 2 - frontCornerR, mCutMaxX),
          minZ: mCutMinZ
        });
      }
      frontNotches.sort((a, b) => b.maxX - a.maxX);
      for (const n of frontNotches) {
        topShape.lineTo(n.maxX, D / 2);
        topShape.lineTo(n.maxX, n.minZ);
        topShape.lineTo(n.minX, n.minZ);
        topShape.lineTo(n.minX, D / 2);
      }
      topShape.lineTo(-L / 2 + frontCornerR, D / 2);
      if (frontCornerR > 0) {
        topShape.absarc(-L / 2 + frontCornerR, D / 2 - frontCornerR, frontCornerR, Math.PI / 2, Math.PI, false);
      }
      if (miterOpenLeft) {
        const lz0 = Math.max(-D / 2 + backCornerR, mCutMinZ);
        const lz1 = Math.min(D / 2 - frontCornerR, mCutMaxZ);
        topShape.lineTo(-L / 2, lz1);
        topShape.lineTo(mCutMaxX, lz1);
        topShape.lineTo(mCutMaxX, lz0);
        topShape.lineTo(-L / 2, lz0);
      }
      topShape.lineTo(-L / 2, -D / 2 + backCornerR);
      if (backCornerR > 0) {
        topShape.absarc(-L / 2 + backCornerR, -D / 2 + backCornerR, backCornerR, Math.PI, Math.PI * 1.5, false);
      }

      const addCutoutHolesToShape = (
        shape: THREE.Shape,
        xMin: number,
        xMax: number,
        zMin: number,
        zMax: number
      ) => {
        for (const hole of dogHolePoints) {
          if (
            hole.x - hole.r > xMin + 0.002 &&
            hole.x + hole.r < xMax - 0.002 &&
            hole.z - hole.r > zMin + 0.002 &&
            hole.z + hole.r < zMax - 0.002
          ) {
            const hp = new THREE.Path();
            hp.absarc(hole.x, hole.z, hole.r, 0, Math.PI * 2, true);
            shape.holes.push(hp);
          }
        }
      };

      const topHasCarvedTracks = Boolean(config.includeTTrack) && i === layers - 1;
      const topDadoDepth = topHasCarvedTracks ? Math.min(0.0095, Math.max(0.002, layerH - 0.005)) : 0;
      const baseLayerH = layerH - topDadoDepth;

      if (hasRouterCutout) {
        if (i === layers - 1) {
          addRectHole(topShape, rMinX, rMaxX, rMinZ, rMaxZ);
        } else {
          addRectHole(topShape, rHoleMinX, rHoleMaxX, rHoleMinZ, rHoleMaxZ);
        }
      }
      if (hasMiterCutout && !miterAnyEdgeOpen) {
        addRectHole(topShape, mCutMinX, mCutMaxX, mCutMinZ, mCutMaxZ);
      }
      addCutoutHolesToShape(topShape, -L / 2, L / 2, -D / 2, D / 2);

      const topGeom = new THREE.ExtrudeGeometry(topShape, {
        depth: baseLayerH,
        bevelEnabled: false,
        curveSegments: 10
      });
      topGeom.rotateX(Math.PI / 2);
      topGeom.translate(0, baseLayerH / 2, 0);

      const topMesh = new THREE.Mesh(topGeom, makeTopMat());
      topMesh.position.set(0, layerY - topDadoDepth / 2, 0);
      this.tagPart(topMesh, topKey, topLabel, 'Tampo', topDim, config.topMaterial);
      if (config.doubleTop && i === 1) {
        this.registerExplode(topMesh, 0, 0.09, 0);
      }
      this.topGroup.add(topMesh);

      // Camada superior fresada (9,5 mm) com canais T-Track cavados de canto a canto
      if (topHasCarvedTracks && topDadoDepth > 0.001) {
        const longGroovesZ: number[] = [];
        const showBackGroove = !isZoned || !hasMiterCutout || !miterIsRot90;
        if (showBackGroove) longGroovesZ.push(tTrackBackZ);
        if (hasFrontLine) longGroovesZ.push(tTrackFrontZ);
        if (tTrackLayout === 'double_long') longGroovesZ.push(tTrackMidZ);
        longGroovesZ.sort((a, b) => a - b);

        const filterGrooveRangeZ = (xPos: number, z0: number, z1: number): Array<[number, number]> => {
          let segs: Array<[number, number]> = [[z0, z1]];
          const sub = (minO: number, maxO: number) => {
            const out: Array<[number, number]> = [];
            for (const [a, b] of segs) {
              if (maxO <= a || minO >= b) out.push([a, b]);
              else {
                if (minO - a >= 0.01) out.push([a, minO]);
                if (b - maxO >= 0.01) out.push([maxO, b]);
              }
            }
            segs = out;
          };
          if (hasSawCutout && xPos >= cutMinX - 0.035 && xPos <= cutMaxX + 0.035) {
            sub(cutMinZ - 0.045, cutMaxZ + 0.045);
          }
          if (hasRouterCutout && xPos >= rMinX - 0.035 && xPos <= rMaxX + 0.035) {
            sub(rMinZ, rMaxZ);
          }
          if (hasMiterCutout && xPos >= mCutMinX - 0.035 && xPos <= mCutMaxX + 0.035) {
            sub(mCutMinZ - 0.035, mCutMaxZ + 0.035);
          }
          return segs.filter(([a, b]) => b - a >= 0.12);
        };

        const transGrooves: Array<{ x: number; z0: number; z1: number }> = [];
        if (isZoned) {
          for (const tr of zonedTransTracks) {
            for (const [sz0, sz1] of filterGrooveRangeZ(tr.x, tr.z0, tr.z1)) {
              transGrooves.push({ x: tr.x, z0: sz0, z1: sz1 });
            }
          }
        } else if (isLShape) {
          for (const sx of [transLeftX, transRightX]) {
            const miterBlocksSide =
              hasMiterCutout &&
              ((sx < 0 && miterOpenLeft) || (sx > 0 && miterOpenRight) || Math.abs(mCutCenterX - sx) < 0.55);
            if (!miterBlocksSide) {
              for (const [sz0, sz1] of filterGrooveRangeZ(sx, tTrackBackZ - 0.0095, tTrackFrontZ + 0.0095)) {
                transGrooves.push({ x: sx, z0: sz0, z1: sz1 });
              }
            }
          }
        }

        const zBands: Array<[number, number]> = [];
        let czCur = -D / 2;
        for (const gz of longGroovesZ) {
          const g0 = Math.max(-D / 2, gz - 0.0095);
          const g1 = Math.min(D / 2, gz + 0.0095);
          if (g0 > czCur + 0.002) zBands.push([czCur, g0]);
          czCur = Math.max(czCur, g1);
        }
        if (D / 2 > czCur + 0.002) zBands.push([czCur, D / 2]);

        const cutRects: Array<[number, number, number, number]> = [];
        if (hasSawCutout) cutRects.push([cutMinX, cutMaxX, cutMinZ, cutMaxZ]);
        if (hasRouterCutout) {
          cutRects.push([rMinX, rMaxX, rMinZ, rMaxZ]);
        }
        if (hasMiterCutout) cutRects.push([mCutMinX, mCutMaxX, mCutMinZ, mCutMaxZ]);

        const subtractRect2D = (
          rects: Array<[number, number, number, number]>,
          rx0: number,
          rx1: number,
          rz0: number,
          rz1: number
        ) => {
          const out: Array<[number, number, number, number]> = [];
          for (const [ax0, ax1, az0, az1] of rects) {
            if (rx1 <= ax0 + 0.0005 || rx0 >= ax1 - 0.0005 || rz1 <= az0 + 0.0005 || rz0 >= az1 - 0.0005) {
              out.push([ax0, ax1, az0, az1]);
            } else {
              if (rx0 - ax0 > 0.002) out.push([ax0, rx0, az0, az1]);
              if (ax1 - rx1 > 0.002) out.push([rx1, ax1, az0, az1]);
              const midX0 = Math.max(ax0, rx0);
              const midX1 = Math.min(ax1, rx1);
              if (midX1 - midX0 > 0.002) {
                if (rz0 - az0 > 0.002) out.push([midX0, midX1, az0, rz0]);
                if (az1 - rz1 > 0.002) out.push([midX0, midX1, rz1, az1]);
              }
            }
          }
          return out;
        };

        const dadoLayerY = layerY + (layerH - topDadoDepth) / 2;
        for (const [bz0, bz1] of zBands) {
          let cells: Array<[number, number, number, number]> = [[-L / 2, L / 2, bz0, bz1]];
          for (const tr of transGrooves) {
            if (tr.z0 < bz1 - 0.001 && tr.z1 > bz0 + 0.001) {
              cells = subtractRect2D(cells, tr.x - 0.0095, tr.x + 0.0095, tr.z0, tr.z1);
            }
          }
          for (const [cx0, cx1, cz0, cz1] of cutRects) {
            cells = subtractRect2D(cells, cx0, cx1, cz0, cz1);
          }
          for (const [sx0, sx1, sz0, sz1] of cells) {
              const s = new THREE.Shape();
              const rTL = Math.abs(sx0 - (-L / 2)) < 0.001 && Math.abs(sz0 - (-D / 2)) < 0.001 ? backCornerR : 0;
              const rTR = Math.abs(sx1 - L / 2) < 0.001 && Math.abs(sz0 - (-D / 2)) < 0.001 ? backCornerR : 0;
              const rBR = Math.abs(sx1 - L / 2) < 0.001 && Math.abs(sz1 - D / 2) < 0.001 ? frontCornerR : 0;
              const rBL = Math.abs(sx0 - (-L / 2)) < 0.001 && Math.abs(sz1 - D / 2) < 0.001 ? frontCornerR : 0;
              s.moveTo(sx0 + rTL, sz0);
              s.lineTo(sx1 - rTR, sz0);
              if (rTR > 0) s.absarc(sx1 - rTR, sz0 + rTR, rTR, -Math.PI / 2, 0, false);
              s.lineTo(sx1, sz1 - rBR);
              if (rBR > 0) s.absarc(sx1 - rBR, sz1 - rBR, rBR, 0, Math.PI / 2, false);
              s.lineTo(sx0 + rBL, sz1);
              if (rBL > 0) s.absarc(sx0 + rBL, sz1 - rBL, rBL, Math.PI / 2, Math.PI, false);
              s.lineTo(sx0, sz0 + rTL);
              if (rTL > 0) s.absarc(sx0 + rTL, sz0 + rTL, rTL, Math.PI, Math.PI * 1.5, false);
              addCutoutHolesToShape(s, sx0, sx1, sz0, sz1);

              const cellGeom = new THREE.ExtrudeGeometry(s, {
                depth: topDadoDepth,
                bevelEnabled: false,
                curveSegments: 10
              });
              cellGeom.rotateX(Math.PI / 2);
              cellGeom.translate(0, topDadoDepth / 2, 0);
              const cellMesh = new THREE.Mesh(cellGeom, makeTopMat());
              cellMesh.position.set(0, dadoLayerY, 0);
              this.tagPart(cellMesh, topKey, topLabel, 'Tampo', topDim, config.topMaterial);
              if (config.doubleTop && i === 1) {
                this.registerExplode(cellMesh, 0, 0.09, 0);
              }
              this.topGroup.add(cellMesh);
            }
        }
      }

      // Borda de apoio do rebaixo da tupia (5 mm abaixo do topo na camada superior)
      if (hasRouterCutout && i === layers - 1) {
        const rimH = Math.max(0.003, layerH - routerRecessDepth);
        const rimShape = new THREE.Shape();
        rimShape.moveTo(rMinX, rMinZ);
        rimShape.lineTo(rMaxX, rMinZ);
        rimShape.lineTo(rMaxX, rMaxZ);
        rimShape.lineTo(rMinX, rMaxZ);
        rimShape.closePath();
        addRectHole(rimShape, rHoleMinX, rHoleMaxX, rHoleMinZ, rHoleMaxZ);

        const rimGeom = new THREE.ExtrudeGeometry(rimShape, {
          depth: rimH,
          bevelEnabled: false
        });
        rimGeom.rotateX(Math.PI / 2);
        rimGeom.translate(0, rimH / 2, 0);
        const rimMesh = new THREE.Mesh(rimGeom, makeTopMat());
        rimMesh.position.set(0, cumTopY + rimH / 2, 0);
        this.tagPart(rimMesh, topKey, topLabel, 'Tampo', topDim, config.topMaterial);
        this.topGroup.add(rimMesh);
      }

      cumTopY += layerH;
    }

    // 1a-bis. TRILHOS T-TRACK FRESADOS RENTE AO TAMPO (19 × 9,5 mm)
    if (config.includeTTrack) {
      const effTopTM = dims.effectiveTopT / 1000;
      const tColorHex =
        config.tTrackColor === 'blue'
          ? 0x2563eb
          : config.tTrackColor === 'red'
            ? 0xdc2626
            : 0xe2e8f0;
      const aluMat = new THREE.MeshStandardMaterial({
        color: tColorHex,
        metalness: config.tTrackColor && config.tTrackColor !== 'white' ? 0.55 : 0.78,
        roughness: config.tTrackColor && config.tTrackColor !== 'white' ? 0.32 : 0.25
      });
      const slotMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.3,
        roughness: 0.75
      });

      const addTTrackBar = (
        rawLenM: number,
        cx: number,
        cz: number,
        alongZ: boolean,
        customLabel = 'Trilho T-Track Alumínio Anodizado',
        customModule = 'Acessórios do Tampo'
      ) => {
        const lenM = rawLenM;
        const h = 0.0095;
        const colorLabel =
          config.tTrackColor === 'blue'
            ? 'Alumínio Anodizado Azul'
            : config.tTrackColor === 'red'
              ? 'Alumínio Anodizado Vermelho'
              : 'Alumínio Anodizado Branco/Prata';

        // Como a barra comercial máxima é de 1,0 m (1000 mm), divide em barras separadas de até 1 m
        const parts = lenM > 1.001 ? Math.ceil(lenM / 1.0) : 1;
        let rem = lenM;
        let cursor = -lenM / 2;
        for (let p = 1; p <= parts; p++) {
          const segLen = parts === 1 ? lenM : Math.min(1.0, rem);
          rem -= segLen;
          const visualSegLen = parts > 1 ? Math.max(0.02, segLen - 0.001) : segLen;
          const segCenterOffset = cursor + segLen / 2;
          cursor += segLen;

          const px = alongZ ? cx : cx + segCenterOffset;
          const pz = alongZ ? cz + segCenterOffset : cz;
          const w = alongZ ? 0.019 : visualSegLen;
          const d = alongZ ? visualSegLen : 0.019;
          const partLabel = parts > 1 ? `${customLabel} (Barra ${p}/${parts})` : customLabel;
          const dimLabel = `${Math.round(segLen * 1000)} × 19 × 9,5 mm`;

          const rail = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), aluMat.clone());
          rail.position.set(px, effTopTM - h / 2 + 0.0005, pz);
          this.tagPart(rail, 'hw_ttrack', partLabel, customModule, dimLabel, colorLabel);
          this.registerExplode(rail, 0, 0.07, 0);
          this.topGroup.add(rail);

          const slotW = alongZ ? 0.0085 : visualSegLen;
          const slotD = alongZ ? visualSegLen : 0.0085;
          const slot = new THREE.Mesh(new THREE.BoxGeometry(slotW, 0.002, slotD), slotMat.clone());
          slot.position.set(px, effTopTM - 0.0002, pz);
          this.tagPart(slot, 'hw_ttrack', partLabel, customModule, dimLabel, colorLabel);
          this.registerExplode(slot, 0, 0.07, 0);
          this.topGroup.add(slot);
        }
      };

      const addCornerPiece = (cx: number, cz: number, dirX: number, dirZ: number, otherDirX: number, otherDirZ: number) => {
        const h = 0.0095;
        const halfW = 0.0095;
        const slotHalf = 0.00425;
        const len = cornerLen;

        const buildMiterShape = (hw: number) => {
          const s = new THREE.Shape();
          if (dirX !== 0) {
            // rotateX(-PI/2) mapeia +Y do Shape para -Z no 3D
            const oy = -otherDirZ;
            s.moveTo(-dirX * hw, -oy * hw);
            s.lineTo(dirX * hw, oy * hw);
            s.lineTo(dirX * len, oy * hw);
            s.lineTo(dirX * len, -oy * hw);
            s.closePath();
          } else {
            const sz = -dirZ;
            s.moveTo(-otherDirX * hw, -sz * hw);
            s.lineTo(otherDirX * hw, sz * hw);
            s.lineTo(otherDirX * hw, sz * len);
            s.lineTo(-otherDirX * hw, sz * len);
            s.closePath();
          }
          return s;
        };

        const geo = new THREE.ExtrudeGeometry(buildMiterShape(halfW), { depth: h, bevelEnabled: false });
        geo.rotateX(-Math.PI / 2);
        const colorLabel =
          config.tTrackColor === 'blue'
            ? 'Alumínio Anodizado Azul'
            : config.tTrackColor === 'red'
              ? 'Alumínio Anodizado Vermelho'
              : 'Alumínio Anodizado Branco/Prata';
        const cornerMesh = new THREE.Mesh(geo, aluMat.clone());
        cornerMesh.position.set(cx, effTopTM - h + 0.0005, cz);
        this.tagPart(
          cornerMesh,
          'hw_ttrack_corner',
          'Conector de Quina T-Track 100 mm (45°)',
          'Acessórios do Tampo',
          '100 × 19 × 9,5 mm (Meia-Esquadria 45°)',
          colorLabel
        );
        this.registerExplode(cornerMesh, 0, 0.075, 0);
        this.topGroup.add(cornerMesh);

        const slotGeo = new THREE.ExtrudeGeometry(buildMiterShape(slotHalf), { depth: 0.002, bevelEnabled: false });
        slotGeo.rotateX(-Math.PI / 2);
        const slotMesh = new THREE.Mesh(slotGeo, slotMat.clone());
        slotMesh.position.set(cx, effTopTM - 0.0011, cz);
        this.tagPart(
          slotMesh,
          'hw_ttrack_corner',
          'Conector de Quina T-Track 100 mm (45°)',
          'Acessórios do Tampo',
          '100 × 19 × 9,5 mm (Meia-Esquadria 45°)',
          colorLabel
        );
        this.registerExplode(slotMesh, 0, 0.075, 0);
        this.topGroup.add(slotMesh);
      };

      const showBackTrack = !isZoned || !hasMiterCutout || !miterIsRot90;
      const backSegs = showBackTrack ? filterTrackX(tTrackBackZ, [[tTrackLeftBound, tTrackRightBound]]) : [];
      for (const [x0, x1] of backSegs) {
        addTTrackBar(
          x1 - x0,
          (x0 + x1) / 2,
          tTrackBackZ,
          false,
          isZoned && hasMiterCutout ? 'Trilho T-Track (Batente Esquadria)' : 'Trilho T-Track Alumínio Anodizado',
          isZoned && hasMiterCutout ? 'Zona Serra de Esquadria' : 'Acessórios do Tampo'
        );
      }

      const frontSegs = hasFrontLine
        ? filterTrackX(tTrackFrontZ, [[tTrackLeftBound, tTrackRightBound]])
        : [];
      for (const [x0, x1] of frontSegs) {
        addTTrackBar(
          x1 - x0,
          (x0 + x1) / 2,
          tTrackFrontZ,
          false,
          isZoned ? 'Trilho T-Track (Fixação Frontal)' : 'Trilho T-Track Alumínio Anodizado',
          'Acessórios do Tampo'
        );
      }

      if (tTrackLayout === 'double_long') {
        const midSegs = filterTrackX(tTrackMidZ, [[tTrackLeftBound, tTrackRightBound]]);
        for (const [x0, x1] of midSegs) {
          addTTrackBar(x1 - x0, (x0 + x1) / 2, tTrackMidZ, false);
        }
      } else if (isZoned) {
        for (const tr of zonedTransTracks) {
          const transSegs = filterTrackZ(tr.x, [[tr.z0, tr.z1]]);
          for (const [z0, z1] of transSegs) {
            addTTrackBar(z1 - z0, tr.x, (z0 + z1) / 2, true, tr.label, tr.module);
          }
        }
      } else {
        const endFrontZ = hasFrontLine
          ? tTrackFrontZ + 0.0095
          : countZ >= 2
            ? -startZ - 0.02
            : D / 2 - ovM - apronT - 0.06;
        for (const sideX of [transLeftX, transRightX]) {
          const miterBlocksSide =
            hasMiterCutout &&
            ((sideX < 0 && miterOpenLeft) ||
              (sideX > 0 && miterOpenRight) ||
              Math.abs(mCutCenterX - sideX) < 0.55);
          if (miterBlocksSide) continue;
          const isRight = sideX > 0;
          const backTouchesCorner = backSegs.some(([a, b]) =>
            isRight ? Math.abs(b - tTrackRightBound) < 0.005 : Math.abs(a - tTrackLeftBound) < 0.005
          );
          const frontTouchesCorner =
            hasFrontLine &&
            frontSegs.some(([a, b]) =>
              isRight ? Math.abs(b - tTrackRightBound) < 0.005 : Math.abs(a - tTrackLeftBound) < 0.005
            );
          const sideZ0 = isLShape && backTouchesCorner ? tTrackBackZ + cornerLen + cornerGap : tTrackBackZ - 0.0095;
          const sideZ1 = isLShape && frontTouchesCorner ? tTrackFrontZ - cornerLen - cornerGap : endFrontZ;
          const transSegs = filterTrackZ(sideX, [[sideZ0, sideZ1]]);
          for (const [z0, z1] of transSegs) {
            addTTrackBar(z1 - z0, sideX, (z0 + z1) / 2, true);
          }
          if (isLShape) {
            const horizDirX = isRight ? -1 : 1;
            const transTouchesBack = transSegs.some(([a]) => Math.abs(a - sideZ0) < 0.005);
            if (backTouchesCorner && transTouchesBack) {
              addCornerPiece(sideX, tTrackBackZ, horizDirX, 0, horizDirX, 1);
              addCornerPiece(sideX, tTrackBackZ, 0, 1, horizDirX, 1);
            }
            const transTouchesFront = transSegs.some(([, b]) => Math.abs(b - sideZ1) < 0.005);
            if (frontTouchesCorner && transTouchesFront) {
              addCornerPiece(sideX, tTrackFrontZ, horizDirX, 0, horizDirX, -1);
              addCornerPiece(sideX, tTrackFrontZ, 0, -1, horizDirX, -1);
            }
          }
        }
      }
    }

    // 1b. SERRA DE BANCADA BOSCH GTS 254 EMBUTIDA (SEM PÉS, APONTADA NO COMPRIDO, DENTRO DO QUADRO) + BERÇO
    if (hasSawCutout) {
      const effTopTM = dims.effectiveTopT / 1000;

      const sawModel = buildBoschGts254(config.tableSawExtensionMm ?? 0);
      sawModel.position.set(sawCenterX, effTopTM, sawCenterZ);
      // Aponta o corte no comprido da bancada com a extensão telescópica sempre abrindo para a frente (+Z)
      sawModel.rotation.y = -Math.PI / 2;
      sawModel.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.castShadow = true;
          m.receiveShadow = true;
          m.userData = {
            partKey: 'hw_table_saw',
            label: 'Serra de Bancada Bosch GTS 254 (sem pés)',
            module: 'Equipamento Embutido',
            dimensions: '690 × 690 × 340 mm (Recorte 690 × 690 mm)',
            material: '1800W • Disco 254 mm',
            weightLabel: '19.6 kg'
          };
          this.selectableMeshes.push(m);
        }
      });
      this.tableSawGroup.add(sawModel);
    }

    // 1c. TUPIA INVERTIDA (Placa CCIEAO 205×164 mm ou Placa CNC FNICEL C8 240×200 mm)
    if (hasRouterCutout) {
      const effTopTM = dims.effectiveTopT / 1000;
      const routerModel = isFnicelC8 ? buildFnicelC8RouterTable() : buildRouterTableRt0700();
      routerModel.position.set(routerCenterX, effTopTM, routerCenterZ);
      routerModel.rotation.y = THREE.MathUtils.degToRad(routerRotDeg);
      routerModel.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.castShadow = true;
          m.receiveShadow = true;
          m.userData = {
            partKey: 'hw_router_rt0700',
            label: isFnicelC8
              ? 'Placa Tupia CNC FNICEL C8 240 × 200 mm (Conjunto A)'
              : 'Tupia Makita RT0700CX3 + Placa Elevatória',
            module: 'Equipamento Embutido',
            dimensions: isFnicelC8
              ? 'Placa CNC 240 × 200 × 5 mm • Furo 170 × 140 mm • Encosto 60 mm + Goniômetro'
              : 'Placa 205 × 164 × 5 mm • Furo 136 × 136 mm',
            material: isFnicelC8
              ? 'Liga de Alumínio CNC + Encosto Alumínio + Base Transparente Ø 65 mm'
              : '710W • Ø 65 mm • Elevador 101 mm',
            weightLabel: isFnicelC8 ? '3.2 kg' : '2.8 kg'
          };
          this.selectableMeshes.push(m);
        }
      });
      this.routerGroup.add(routerModel);
    }

    // 1c-bis. SERRA DE ESQUADRIA TELESCÓPICA BOSCH 254 MM (1800W) REBAIXADA RENTE AO TAMPO + APOIO SOBRE PRATELEIRA INFERIOR
    if (config.includeMiterSaw) {
      const effTopTM = dims.effectiveTopT / 1000;
      const miterTableH = 0.1; // altura do rebaixo da caixa (-100 mm)
      const miterBaseY = hasMiterCutout ? effTopTM - miterTableH : effTopTM;

      const miterModel = buildBoschMiterSaw254(
        config.miterSawAngleDeg ?? 0,
        config.miterSawBevelDeg ?? 0
      );
      miterModel.position.set(miterCenterX, miterBaseY, miterCenterZ);
      miterModel.rotation.y = miterRotRad;
      miterModel.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.castShadow = true;
          m.receiveShadow = true;
          if (m.material && !Array.isArray(m.material)) {
            m.material = m.material.clone();
          }
          m.userData = {
            partKey: 'hw_miter_saw',
            label: 'Serra de Esquadria Telescópica Bosch 254 mm',
            module: 'Equipamento Embutido',
            dimensions: hasMiterCutout
              ? `574 × 779 × 645 mm (Rebaixo ${Math.round(miterCutW * 1000)} × ${Math.round(miterCutD * 1000)} mm • Rente ao Tampo)`
              : '574 × 779 × 645 mm • Corte 0°: 90 × 310 mm',
            material: '1.800 W • Disco 254 mm • 4.800 rpm',
            weightLabel: '17.9 kg'
          };
          this.selectableMeshes.push(m);
        }
      });
      this.miterSawGroup.add(miterModel);

      // Apoio / Caixa Elevatória em chapa apoiada sobre a prateleira inferior (sempre limitada dentro do quadro estrutural)
      if (hasMiterCutout) {
        const shelfT = config.shelfThicknessMm / 1000;
        const pedT = shelfT;
        const rawHalfW = miterIsRot90 ? 0.17 : 0.25;
        const rawHalfD = miterIsRot90 ? 0.25 : 0.17;
        const pedCenterX = miterCenterX - Math.sin(miterRotRad) * 0.03;
        const pedCenterZ = miterCenterZ - Math.cos(miterRotRad) * 0.03;
        const minBoundX = -frameL / 2 + apronT;
        const maxBoundX = frameL / 2 - apronT;
        const minBoundZ = frameOffsetZ - (frameD / 2 - apronT);
        const maxBoundZ = frameOffsetZ + (frameD / 2 - apronT);
        const snapThresh = 0.045;
        let standX0 = Math.max(minBoundX, pedCenterX - rawHalfW);
        let standX1 = Math.min(maxBoundX, pedCenterX + rawHalfW);
        let standZ0 = Math.max(minBoundZ, pedCenterZ - rawHalfD);
        let standZ1 = Math.min(maxBoundZ, pedCenterZ + rawHalfD);
        if (miterOpenLeft || standX0 - minBoundX < snapThresh) standX0 = minBoundX;
        if (miterOpenRight || maxBoundX - standX1 < snapThresh) standX1 = maxBoundX;
        if (miterOpenBack || standZ0 - minBoundZ < snapThresh) standZ0 = minBoundZ;
        if (miterOpenFront || maxBoundZ - standZ1 < snapThresh) standZ1 = maxBoundZ;
        const pedW = standX1 - standX0;
        const pedD = standZ1 - standZ0;

        if (pedW >= 0.12 && pedD >= 0.12) {
          const deployedStrY =
            -(config.workingHeightMm / 1000 - effTopTM) + config.stretcherHeightFromFloorMm / 1000;
          const shelfTopY = deployedStrY + strH / 2 + shelfT;
          const pedestalH = config.includeLowerShelf
            ? Math.max(pedT + 0.03, miterBaseY - shelfTopY)
            : miterTableH + pedT;
          const sideH = Math.max(0.02, pedestalH - pedT);
          const standBottomY = miterBaseY - pedestalH;

          const standGroup = new THREE.Group();
          standGroup.position.set((standX0 + standX1) / 2, 0, (standZ0 + standZ1) / 2);
          standGroup.rotation.y = miterRotRad;
          const boxW = miterIsRot90 ? pedD : pedW;
          const boxD = miterIsRot90 ? pedW : pedD;

          const stPocketDepth = Math.min(0.01, pedT * 0.55);
          const stOuterT = Math.max(0.003, pedT - stPocketDepth);
          const stSlotLen = 0.036;
          const stSlotW = 0.009;
          const stScrewMat = new THREE.MeshStandardMaterial({
            color: 0x94a3b8,
            roughness: 0.35,
            metalness: 0.85
          });

          const addStandStadium = (shape: THREE.Shape, cx: number, cy: number, horiz: boolean) => {
            const r = stSlotW / 2;
            const hs = stSlotLen / 2 - r;
            const p = new THREE.Path();
            if (!horiz) {
              const topY = cy + stSlotLen / 2;
              const botCY = cy - hs;
              p.moveTo(cx - r, topY);
              p.lineTo(cx + r, topY);
              p.lineTo(cx + r, botCY);
              p.absarc(cx, botCY, r, 0, Math.PI, true);
              p.lineTo(cx - r, topY);
            } else {
              const lx = cx - hs;
              const rx = cx + hs;
              p.moveTo(lx, cy + r);
              p.lineTo(rx, cy + r);
              p.absarc(rx, cy, r, Math.PI / 2, -Math.PI / 2, true);
              p.lineTo(lx, cy - r);
              p.absarc(lx, cy, r, -Math.PI / 2, Math.PI / 2, true);
            }
            shape.holes.push(p);
          };

          const buildStandPanel = (opts: {
            w: number;
            h: number;
            axis: 'x' | 'z';
            pos: [number, number, number];
            inwardSign: number;
            partKey: string;
            label: string;
            dimLabel: string;
            cuts: Array<{ u: number; v: number; horiz: boolean }>;
          }) => {
            const { w, h, axis, pos, inwardSign, partKey, label, dimLabel, cuts } = opts;
            const makeBase = () => {
              const s = new THREE.Shape();
              s.moveTo(-w / 2, -h / 2);
              s.lineTo(w / 2, -h / 2);
              s.lineTo(w / 2, h / 2);
              s.lineTo(-w / 2, h / 2);
              s.closePath();
              return s;
            };
            const outerGeo = new THREE.ExtrudeGeometry(makeBase(), { depth: stOuterT, bevelEnabled: false });
            const innerShape = makeBase();
            for (const c of cuts) {
              const hw = c.horiz ? stSlotLen / 2 : stSlotW / 2;
              const hh = c.horiz ? stSlotW / 2 : stSlotLen / 2;
              if (
                c.u - hw > -w / 2 + 0.001 &&
                c.u + hw < w / 2 - 0.001 &&
                c.v - hh > -h / 2 + 0.001 &&
                c.v + hh < h / 2 - 0.001
              ) {
                addStandStadium(innerShape, c.u, c.v, c.horiz);
                const screw = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.003, 0.003, 0.003, 10),
                  stScrewMat
                );
                if (axis === 'z') {
                  screw.rotation.x = Math.PI / 2;
                  screw.position.set(
                    pos[0] + c.u,
                    pos[1] + c.v,
                    pos[2] + inwardSign * (pedT / 2 - stPocketDepth + 0.0015)
                  );
                } else {
                  screw.rotation.z = Math.PI / 2;
                  screw.position.set(
                    pos[0] + inwardSign * (pedT / 2 - stPocketDepth + 0.0015),
                    pos[1] + c.v,
                    pos[2] - c.u
                  );
                }
                standGroup.add(screw);
              }
            }
            const innerGeo = new THREE.ExtrudeGeometry(innerShape, { depth: stPocketDepth, bevelEnabled: false });
            const outerMesh = new THREE.Mesh(outerGeo, makeWoodMat(woodTexV));
            const innerMesh = new THREE.Mesh(innerGeo, makeWoodMat(woodTexV));
            const outerStart =
              (axis === 'z' ? pos[2] : pos[0]) +
              (inwardSign > 0 ? -pedT / 2 : pedT / 2 - stOuterT);
            const innerStart =
              (axis === 'z' ? pos[2] : pos[0]) +
              (inwardSign > 0 ? pedT / 2 - stPocketDepth : -pedT / 2);
            if (axis === 'z') {
              outerMesh.position.set(pos[0], pos[1], outerStart);
              innerMesh.position.set(pos[0], pos[1], innerStart);
            } else {
              outerMesh.rotation.y = Math.PI / 2;
              innerMesh.rotation.y = Math.PI / 2;
              outerMesh.position.set(outerStart, pos[1], pos[2]);
              innerMesh.position.set(innerStart, pos[1], pos[2]);
            }
            this.tagPart(outerMesh, partKey, label, 'Prateleira Inferior', dimLabel, config.topMaterial);
            this.tagPart(innerMesh, partKey, label, 'Prateleira Inferior', dimLabel, config.topMaterial);
            standGroup.add(outerMesh, innerMesh);
          };

          const standTop = new THREE.Mesh(
            new THREE.BoxGeometry(boxW, pedT, boxD),
            makeWoodMat(woodTexH)
          );
          standTop.position.set(0, miterBaseY - pedT / 2, 0);
          this.tagPart(
            standTop,
            'miter_stand_top',
            'Base Superior do Apoio (Serra de Esquadria)',
            'Prateleira Inferior',
            `${Math.round(boxW * 1000)} × ${Math.round(boxD * 1000)} × ${config.shelfThicknessMm} mm (Nível -100 mm)`,
            config.topMaterial
          );
          standGroup.add(standTop);

          // 4 Furos Ø 8 mm + Parafusos Sextavados com Porca Borboleta nas sapatas da Serra de Esquadria
          const miterBoltMat = new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            metalness: 0.85,
            roughness: 0.25
          });
          const miterHoleMat = new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            roughness: 0.9
          });
          const cosR = Math.cos(miterRotRad);
          const sinR = Math.sin(miterRotRad);
          const standCenterX = (standX0 + standX1) / 2;
          const standCenterZ = (standZ0 + standZ1) / 2;
          for (const [lx, lz] of [
            [-0.19, -0.153],
            [0.19, -0.153],
            [-0.19, 0.103],
            [0.19, 0.103]
          ]) {
            const wx = miterCenterX + lx * cosR + lz * sinR;
            const wz = miterCenterZ - lx * sinR + lz * cosR;
            if (
              wx >= standX0 + 0.015 &&
              wx <= standX1 - 0.015 &&
              wz >= standZ0 + 0.015 &&
              wz <= standZ1 - 0.015
            ) {
              // Coordenada local dentro de standGroup (já rotacionado por miterRotRad)
              const dx = wx - standCenterX;
              const dz = wz - standCenterZ;
              const sxLocal = dx * cosR - dz * sinR;
              const szLocal = dx * sinR + dz * cosR;

              const mHole = new THREE.Mesh(
                new THREE.CylinderGeometry(0.0045, 0.0045, pedT + 0.001, 12),
                miterHoleMat
              );
              mHole.position.set(sxLocal, miterBaseY - pedT / 2, szLocal);
              standGroup.add(mHole);

              const mStudLen = pedT + 0.032;
              const mStud = new THREE.Mesh(
                new THREE.CylinderGeometry(0.004, 0.004, mStudLen, 10),
                miterBoltMat
              );
              mStud.position.set(sxLocal, miterBaseY - pedT / 2 + 0.004, szLocal);
              this.tagHardware(mStud, 'hw_miter_bolts');
              standGroup.add(mStud);

              const mTopWasher = new THREE.Mesh(
                new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14),
                miterBoltMat
              );
              mTopWasher.position.set(sxLocal, miterBaseY + 0.017, szLocal);
              this.tagHardware(mTopWasher, 'hw_miter_bolts');
              standGroup.add(mTopWasher);

              const mHexHead = new THREE.Mesh(
                new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6),
                miterBoltMat
              );
              mHexHead.position.set(sxLocal, miterBaseY + 0.021, szLocal);
              this.tagHardware(mHexHead, 'hw_miter_bolts');
              standGroup.add(mHexHead);

              const mBotWasher = new THREE.Mesh(
                new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14),
                miterBoltMat
              );
              mBotWasher.position.set(sxLocal, miterBaseY - pedT - 0.001, szLocal);
              this.tagHardware(mBotWasher, 'hw_miter_bolts');
              standGroup.add(mBotWasher);

              const mNutBody = new THREE.Mesh(
                new THREE.CylinderGeometry(0.007, 0.007, 0.007, 12),
                miterBoltMat
              );
              mNutBody.position.set(sxLocal, miterBaseY - pedT - 0.0055, szLocal);
              this.tagHardware(mNutBody, 'hw_miter_bolts');
              standGroup.add(mNutBody);

              const mWingBar = new THREE.Mesh(
                new THREE.BoxGeometry(0.028, 0.009, 0.004),
                miterBoltMat
              );
              mWingBar.position.set(sxLocal, miterBaseY - pedT - 0.0095, szLocal);
              this.tagHardware(mWingBar, 'hw_miter_bolts');
              standGroup.add(mWingBar);
            }
          }

          if (config.includeLowerShelf) {
            const topV = sideH / 2 - stSlotLen / 2 - 0.002;
            for (const sx of [-1, 1]) {
              const sideCuts: Array<{ u: number; v: number; horiz: boolean }> = [];
              for (const u of [-boxD * 0.34, 0, boxD * 0.34]) {
                sideCuts.push({ u, v: topV, horiz: false });
              }
              buildStandPanel({
                w: boxD,
                h: sideH,
                axis: 'x',
                pos: [sx * (boxW / 2 - pedT / 2), standBottomY + sideH / 2, 0],
                inwardSign: -sx,
                partKey: 'miter_stand_side',
                label: 'Lateral do Apoio (Serra de Esquadria)',
                dimLabel: `${Math.round(boxD * 1000)} × ${Math.round(sideH * 1000)} × ${config.shelfThicknessMm} mm`,
                cuts: sideCuts
              });
            }

            const backW = boxW - 2 * pedT;
            const endU = backW / 2 - stSlotLen / 2 - 0.002;
            const backCuts: Array<{ u: number; v: number; horiz: boolean }> = [];
            for (const s of [-1, 1]) {
              backCuts.push({ u: s * endU, v: sideH * 0.25, horiz: true });
              backCuts.push({ u: s * endU, v: -sideH * 0.25, horiz: true });
            }
            for (const u of [-backW * 0.26, 0, backW * 0.26]) {
              backCuts.push({ u, v: topV, horiz: false });
            }
            buildStandPanel({
              w: backW,
              h: sideH,
              axis: 'z',
              pos: [0, standBottomY + sideH / 2, -boxD / 2 + pedT / 2],
              inwardSign: 1,
              partKey: 'miter_stand_back',
              label: 'Painel Traseiro do Apoio (Serra de Esquadria)',
              dimLabel: `${Math.round(backW * 1000)} × ${Math.round(sideH * 1000)} × ${config.shelfThicknessMm} mm`,
              cuts: backCuts
            });

            // Travessa frontal de reforço sob a base superior do apoio (mantém nicho aberto na direção da serra)
            const trackBotYM = config.includeFrontApronTTrack ? -apronH * (2 / 3) - 0.0095 : miterBaseY - pedT;
            const apronBoltY = Math.max(
              -apronH + 0.012,
              Math.min(
                miterBaseY - pedT - 0.012,
                config.includeFrontApronTTrack
                  ? (trackBotYM - apronH) / 2
                  : miterBaseY - pedT - Math.min(0.055, sideH * 0.4) / 2
              )
            );
            const frontRailH = Math.min(
              sideH,
              Math.max(Math.min(0.055, sideH * 0.4), miterBaseY - pedT - apronBoltY + 0.015)
            );
            const frontCuts: Array<{ u: number; v: number; horiz: boolean }> = [
              { u: -endU, v: 0, horiz: true },
              { u: endU, v: 0, horiz: true },
              { u: 0, v: frontRailH / 2 - stSlotLen / 2 - 0.002, horiz: false }
            ];
            buildStandPanel({
              w: backW,
              h: frontRailH,
              axis: 'z',
              pos: [0, miterBaseY - pedT - frontRailH / 2, boxD / 2 - pedT / 2],
              inwardSign: -1,
              partKey: 'miter_stand_front',
              label: 'Reforço Frontal do Apoio (Serra de Esquadria)',
              dimLabel: `${Math.round(backW * 1000)} × ${Math.round(frontRailH * 1000)} × ${config.shelfThicknessMm} mm`,
              cuts: frontCuts
            });

            // 2 Parafusos Ø 8 mm com Porca Borboleta prendendo a caixa de apoio direto na longarina do quadro estrutural
            const standApronTouch =
              (miterOpenFront && Math.abs(standZ1 - maxBoundZ) < 0.005) ||
              (miterOpenBack && Math.abs(standZ0 - minBoundZ) < 0.005) ||
              (miterOpenLeft && Math.abs(standX0 - minBoundX) < 0.005) ||
              (miterOpenRight && Math.abs(standX1 - maxBoundX) < 0.005);
            if (standApronTouch && apronBoltY > -apronH + 0.012 && apronBoltY < miterBaseY - pedT - 0.01) {
              for (const bx of [-backW * 0.32, backW * 0.32]) {
                const aHole = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.0045, 0.0045, pedT + 0.001, 12),
                  miterHoleMat
                );
                aHole.rotation.x = Math.PI / 2;
                aHole.position.set(bx, apronBoltY, boxD / 2 - pedT / 2);
                standGroup.add(aHole);

                const aStudLen = apronT + pedT + 0.022;
                const aStud = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.004, 0.004, aStudLen, 10),
                  miterBoltMat
                );
                aStud.rotation.x = Math.PI / 2;
                aStud.position.set(bx, apronBoltY, boxD / 2 + (apronT - pedT) / 2 - 0.004);
                this.tagHardware(aStud, 'hw_miter_saw');
                standGroup.add(aStud);

                // Cabeça hexagonal + arruela pelo lado externo da longarina
                const aOutWasher = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14),
                  miterBoltMat
                );
                aOutWasher.rotation.x = Math.PI / 2;
                aOutWasher.position.set(bx, apronBoltY, boxD / 2 + apronT + 0.001);
                this.tagHardware(aOutWasher, 'hw_miter_saw');
                standGroup.add(aOutWasher);

                const aHex = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6),
                  miterBoltMat
                );
                aHex.rotation.x = Math.PI / 2;
                aHex.position.set(bx, apronBoltY, boxD / 2 + apronT + 0.005);
                this.tagHardware(aHex, 'hw_miter_saw');
                standGroup.add(aHex);

                // Arruela + porca borboleta pelo lado interno da caixa de apoio
                const aInWasher = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14),
                  miterBoltMat
                );
                aInWasher.rotation.x = Math.PI / 2;
                aInWasher.position.set(bx, apronBoltY, boxD / 2 - pedT - 0.001);
                this.tagHardware(aInWasher, 'hw_miter_saw');
                standGroup.add(aInWasher);

                const aNut = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12),
                  miterBoltMat
                );
                aNut.rotation.x = Math.PI / 2;
                aNut.position.set(bx, apronBoltY, boxD / 2 - pedT - 0.006);
                this.tagHardware(aNut, 'hw_miter_saw');
                standGroup.add(aNut);

                const aWing = new THREE.Mesh(
                  new THREE.BoxGeometry(0.028, 0.009, 0.004),
                  miterBoltMat
                );
                aWing.position.set(bx, apronBoltY, boxD / 2 - pedT - 0.01);
                this.tagHardware(aWing, 'hw_miter_saw');
                standGroup.add(aWing);
              }
            }

            // Base frontal rebaixada apoiada na prateleira inferior c/ 2 parafusos borboleta para fixar a caixa
            const bottomCleatD = Math.min(0.08, boxD * 0.25);
            const shelfL = dims.lowerShelfLength / 1000;
            const shelfD = dims.lowerShelfDepth / 1000;
            const standCX = (standX0 + standX1) / 2;
            const standCZ = (standZ0 + standZ1) / 2;
            const maxLocalZOnShelf =
              miterRotDeg === 90
                ? shelfL / 2 - standCX
                : miterRotDeg === 270
                  ? standCX + shelfL / 2
                  : miterRotDeg === 180
                    ? standCZ - (frameOffsetZ - shelfD / 2)
                    : frameOffsetZ + shelfD / 2 - standCZ;
            const bottomCleatFrontZ = Math.max(
              -boxD / 2 + pedT + bottomCleatD,
              Math.min(boxD / 2, maxLocalZOnShelf - 0.008)
            );
            const bottomCleatZ = bottomCleatFrontZ - bottomCleatD / 2;
            const bottomCleatCuts: Array<{ u: number; v: number; horiz: boolean }> = [
              { u: -endU, v: 0, horiz: true },
              { u: endU, v: 0, horiz: true }
            ];
            const bcOuterShape = new THREE.Shape();
            bcOuterShape.moveTo(-backW / 2, -bottomCleatD / 2);
            bcOuterShape.lineTo(backW / 2, -bottomCleatD / 2);
            bcOuterShape.lineTo(backW / 2, bottomCleatD / 2);
            bcOuterShape.lineTo(-backW / 2, bottomCleatD / 2);
            bcOuterShape.closePath();
            const bcInnerShape = bcOuterShape.clone();
            for (const c of bottomCleatCuts) {
              addStandStadium(bcInnerShape, c.u, c.v, c.horiz);
              const bcScrew = new THREE.Mesh(
                new THREE.CylinderGeometry(0.0022, 0.0014, 0.026, 8),
                stScrewMat
              );
              bcScrew.rotation.z = Math.PI / 2;
              bcScrew.position.set(
                c.u + (c.u > 0 ? 0.008 : -0.008),
                standBottomY + pedT - stPocketDepth + 0.0015,
                bottomCleatZ
              );
              standGroup.add(bcScrew);
            }
            const bcOuterGeo = new THREE.ExtrudeGeometry(bcOuterShape, {
              depth: stOuterT,
              bevelEnabled: false
            });
            const bcInnerGeo = new THREE.ExtrudeGeometry(bcInnerShape, {
              depth: stPocketDepth,
              bevelEnabled: false
            });
            const bcOuterMesh = new THREE.Mesh(bcOuterGeo, makeWoodMat(woodTexH));
            const bcInnerMesh = new THREE.Mesh(bcInnerGeo, makeWoodMat(woodTexH));
            bcOuterMesh.rotation.x = -Math.PI / 2;
            bcInnerMesh.rotation.x = -Math.PI / 2;
            bcOuterMesh.position.set(0, standBottomY, bottomCleatZ);
            bcInnerMesh.position.set(0, standBottomY + stOuterT, bottomCleatZ);
            this.tagPart(
              bcOuterMesh,
              'miter_stand_bottom_front',
              'Base Frontal Rebaixada do Apoio (Serra de Esquadria)',
              'Prateleira Inferior',
              `${Math.round(backW * 1000)} × ${Math.round(bottomCleatD * 1000)} × ${config.shelfThicknessMm} mm`,
              config.topMaterial
            );
            this.tagPart(
              bcInnerMesh,
              'miter_stand_bottom_front',
              'Base Frontal Rebaixada do Apoio (Serra de Esquadria)',
              'Prateleira Inferior',
              `${Math.round(backW * 1000)} × ${Math.round(bottomCleatD * 1000)} × ${config.shelfThicknessMm} mm`,
              config.topMaterial
            );
            standGroup.add(bcOuterMesh, bcInnerMesh);

            const cleatBoltThroughH = pedT + (config.includeLowerShelf ? shelfT : 0);
            for (const bx of [-backW * 0.32, backW * 0.32]) {
              const bHole = new THREE.Mesh(
                new THREE.CylinderGeometry(0.0045, 0.0045, pedT + 0.001, 12),
                miterHoleMat
              );
              bHole.position.set(bx, standBottomY + pedT / 2, bottomCleatZ);
              standGroup.add(bHole);

              const bStudLen = cleatBoltThroughH + 0.022;
              const bStud = new THREE.Mesh(
                new THREE.CylinderGeometry(0.004, 0.004, bStudLen, 10),
                miterBoltMat
              );
              bStud.position.set(bx, standBottomY + pedT + 0.011 - bStudLen / 2, bottomCleatZ);
              this.tagHardware(bStud, 'hw_miter_saw');
              standGroup.add(bStud);

              const bTopWasher = new THREE.Mesh(
                new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14),
                miterBoltMat
              );
              bTopWasher.position.set(bx, standBottomY + pedT + 0.001, bottomCleatZ);
              this.tagHardware(bTopWasher, 'hw_miter_saw');
              standGroup.add(bTopWasher);

              const bNut = new THREE.Mesh(
                new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12),
                miterBoltMat
              );
              bNut.position.set(bx, standBottomY + pedT + 0.006, bottomCleatZ);
              this.tagHardware(bNut, 'hw_miter_saw');
              standGroup.add(bNut);

              const bWing = new THREE.Mesh(
                new THREE.BoxGeometry(0.028, 0.009, 0.004),
                miterBoltMat
              );
              bWing.position.set(bx, standBottomY + pedT + 0.01, bottomCleatZ);
              this.tagHardware(bWing, 'hw_miter_saw');
              standGroup.add(bWing);

              if (config.includeLowerShelf) {
                const bBotWasher = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14),
                  miterBoltMat
                );
                bBotWasher.position.set(bx, standBottomY - shelfT - 0.001, bottomCleatZ);
                this.tagHardware(bBotWasher, 'hw_miter_saw');
                standGroup.add(bBotWasher);

                const bHex = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6),
                  miterBoltMat
                );
                bHex.position.set(bx, standBottomY - shelfT - 0.005, bottomCleatZ);
                this.tagHardware(bHex, 'hw_miter_saw');
                standGroup.add(bHex);
              }
            }
          }

          this.miterSawGroup.add(standGroup);
        }
      }
    }

    // 1d. MORSA DE BANCADA REMOVÍVEL / ENGATE RÁPIDO (acompanha remoção ao dobrar)
    const viseMechY = -Math.min(apronH - 0.025, Math.max(0.032, apronH * 0.42));
    const visePos = config.visePosition ?? 'front_left';
    const viseFrontU =
      visePos === 'front_right' ? L / 2 - sideOvM - apronT - 0.19 : -L / 2 + sideOvM + apronT + 0.19;

    if (config.includeVise) {
      const effTopTM = dims.effectiveTopT / 1000;
      const viseGroup = new THREE.Group();
      const viseWoodMat = new THREE.MeshStandardMaterial({
        map: createWoodTexture('#8b5a2b', '#5c3a1a', true),
        roughness: 0.58,
        metalness: 0.04
      });

      // Mordente traseiro fixo: 350 mm total (centro 250 mm alto + 2 abas laterais 50 mm com furos de fixação)
      const jawTopY = effTopTM - 0.002;
      const jawBotY = viseMechY - 0.034;
      const jawWoodH = Math.max(0.072, jawTopY - jawBotY);
      const jawCenterY = (jawTopY + jawBotY) / 2;
      const rearThick = 0.038;

      const rearCenter = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, jawWoodH, rearThick),
        viseWoodMat
      );
      rearCenter.position.set(0, jawCenterY, rearThick / 2);
      viseGroup.add(rearCenter);

      // 2 abas laterais do mordente traseiro (completando 350 mm) + parafusos passantes na caixa
      const earH = 0.044;
      for (const ex of [-0.15, 0.15]) {
        const ear = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, earH, rearThick * 0.85),
          viseWoodMat
        );
        ear.position.set(ex, viseMechY, (rearThick * 0.85) / 2);
        viseGroup.add(ear);

        const earBolt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.006, 0.006, rearThick + apronT + 0.015, 10),
          hingeSteelMat
        );
        earBolt.rotation.x = Math.PI / 2;
        earBolt.position.set(ex, viseMechY, (rearThick - apronT) / 2);
        viseGroup.add(earBolt);
      }

      // Mordente frontal móvel (250 mm × altura × 42 mm, aberto 40 mm)
      const openGap = 0.04;
      const frontThick = 0.042;
      const frontCenterZ = rearThick + openGap + frontThick / 2;
      const movingWoodJaw = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, jawWoodH, frontThick),
        viseWoodMat
      );
      movingWoodJaw.position.set(0, jawCenterY, frontCenterZ);
      this.tagPart(
        movingWoodJaw,
        'hw_vise',
        'Morsa de Bancada Madeira 250 mm',
        'Acessórios do Tampo',
        'Mordente frontal 250 mm • Traseiro 350 mm • Fuso 1/2"',
        'Madeira Maciça + Aço'
      );
      viseGroup.add(movingWoodJaw);

      // Placa frontal de madeira + bloco do manípulo
      const frontTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.064, 0.016),
        viseWoodMat
      );
      frontTrim.position.set(0, viseMechY, rearThick + openGap + frontThick + 0.008);
      viseGroup.add(frontTrim);

      const hubBlock = new THREE.Mesh(
        new THREE.BoxGeometry(0.042, 0.052, 0.055),
        viseWoodMat
      );
      hubBlock.position.set(0, viseMechY, rearThick + openGap + frontThick + 0.042);
      viseGroup.add(hubBlock);

      // Fuso central 1/2" + 2 guias cilíndricas atravessando a longarina/cabeceira
      const rodLen = 0.24;
      const rodCenterZ = rearThick + openGap + frontThick / 2 - rodLen / 2 + 0.01;
      for (const gx of [-0.085, 0, 0.085]) {
        const rRad = gx === 0 ? 0.0075 : 0.007;
        const rod = new THREE.Mesh(
          new THREE.CylinderGeometry(rRad, rRad, rodLen, 12),
          hingeSteelMat
        );
        rod.rotation.x = Math.PI / 2;
        rod.position.set(gx, viseMechY, rodCenterZ);
        viseGroup.add(rod);
      }

      // Manípulo deslizante com pontas de madeira
      const tommyBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0065, 0.0065, 0.21, 12),
        hingeSteelMat
      );
      tommyBar.rotation.z = Math.PI / 3;
      tommyBar.position.set(0, viseMechY, rearThick + openGap + frontThick + 0.054);
      viseGroup.add(tommyBar);
      for (const endS of [-1, 1]) {
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.012, 0.026, 12),
          viseWoodMat
        );
        cap.rotation.z = Math.PI / 3;
        cap.position.set(
          -endS * Math.sin(Math.PI / 3) * 0.105,
          viseMechY + endS * Math.cos(Math.PI / 3) * 0.105,
          rearThick + openGap + frontThick + 0.054
        );
        viseGroup.add(cap);
      }

      if (visePos === 'side_right') {
        viseGroup.rotation.y = Math.PI / 2;
        viseGroup.position.set(frameL / 2, 0, frameOffsetZ);
      } else {
        viseGroup.position.set(viseFrontU, 0, frameOffsetZ + frameD / 2);
      }
      this.topGroup.add(viseGroup);
    }

    // 2. QUADRO ESTRUTURAL (y = -apronH até 0) — em chapa (Compensado Naval)
    this.apronGroup.position.z = frameOffsetZ;
    const longZ = frameD / 2 - apronT / 2;
    const sawNotchDepthM = hasSawCutout ? Math.max(0, 0.036 - dims.effectiveTopT / 1000) : 0;
    const miterNotchDepthM = hasMiterCutout ? Math.max(0, 0.05 - dims.effectiveTopT / 1000) : 0;
    const miterHitsFrontApron = hasMiterCutout && mCutMaxZ >= frameOffsetZ + frameD / 2 - apronT - 0.01;
    const miterHitsBackApron = hasMiterCutout && mCutMinZ <= frameOffsetZ - frameD / 2 + apronT + 0.01;
    const miterHitsLeftApron = hasMiterCutout && mCutMinX <= -frameL / 2 + apronT + 0.01;
    const miterHitsRightApron = hasMiterCutout && mCutMaxX >= frameL / 2 - apronT - 0.01;
    const minWallLatchMm = Math.ceil((dims.railH / 2 + 25) / 5) * 5;
    const maxWallLatchSpanMm = Math.min(dims.backPanelLengthMm, config.tableLengthMm);
    const maxWallLatchMm = Math.max(
      minWallLatchMm,
      Math.floor((maxWallLatchSpanMm / 2 - dims.railH / 2 - 15) / 5) * 5
    );
    const rawWallLatchMm = config.wallLatchOffsetMm ?? Math.round(config.tableLengthMm * 0.36);
    const wallLatchOffsetM = Math.max(minWallLatchMm, Math.min(maxWallLatchMm, rawWallLatchMm)) / 1000;
    const latchHoleLocalY = Math.max(
      -apronH + 0.012,
      Math.min(-0.012, -(railT + 0.0075 - dims.effectiveTopT / 1000))
    );
    const latchHoleR = 0.0075;
    const pocketDepth = Math.min(0.01, apronT * 0.55);
    const outerLayerT = Math.max(0.003, apronT - pocketDepth);
    const pocketSlotLen = 0.036;
    const pocketSlotW = 0.009;
    const pocketScrewMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.35,
      metalness: 0.85
    });

    interface PocketCutSpec {
      u: number;
      v: number;
      orientation: 'vertical' | 'horizontal';
      horizDir?: number;
    }

    const addStadiumHole = (shape: THREE.Shape, cx: number, cy: number, orientation: 'vertical' | 'horizontal') => {
      const r = pocketSlotW / 2;
      const halfStraight = pocketSlotLen / 2 - r;
      const path = new THREE.Path();
      if (orientation === 'vertical') {
        // Cápsula vertical: topo reto em cy + pocketSlotLen/2, fundo arredondado em cy - halfStraight
        const topY = cy + pocketSlotLen / 2;
        const botCenterY = cy - halfStraight;
        path.moveTo(cx - r, topY);
        path.lineTo(cx + r, topY);
        path.lineTo(cx + r, botCenterY);
        path.absarc(cx, botCenterY, r, 0, Math.PI, true);
        path.lineTo(cx - r, topY);
      } else {
        // Cápsula horizontal
        const leftX = cx - halfStraight;
        const rightX = cx + halfStraight;
        path.moveTo(leftX, cy + r);
        path.lineTo(rightX, cy + r);
        path.absarc(rightX, cy, r, Math.PI / 2, -Math.PI / 2, true);
        path.lineTo(leftX, cy - r);
        path.absarc(leftX, cy, r, -Math.PI / 2, Math.PI / 2, true);
      }
      shape.holes.push(path);
    };

    const buildApronPanelWithCuts = (opts: {
      u0: number;
      u1: number;
      sh: number;
      axis: 'z' | 'x';
      panelCenterPos: number;
      inwardSign: number;
      partKey: string;
      label: string;
      dimLabel: string;
      pocketCuts: PocketCutSpec[];
      throughHoles?: Array<{ u: number; v: number; r: number }>;
      notches?: Array<{ minX: number; maxX: number; depth: number }>;
      dadoTrackY?: number;
      frontEndDadoY?: number;
    }) => {
      const {
        u0,
        u1,
        sh,
        axis,
        panelCenterPos,
        inwardSign,
        partKey,
        label,
        dimLabel,
        pocketCuts,
        throughHoles = [],
        notches = [],
        dadoTrackY,
        frontEndDadoY
      } = opts;
      const sw = u1 - u0;
      if (sw <= 0.004) return;

      const yBot = -apronH;
      const yTop = yBot + sh;

      const topSegs: Array<{ x0: number; x1: number; y: number }> = [];
      let cxNotch = u0;
      for (const n of notches) {
        const nx0 = Math.max(u0, Math.min(u1, n.minX));
        const nx1 = Math.max(u0, Math.min(u1, n.maxX));
        if (nx0 > cxNotch + 0.001) {
          topSegs.push({ x0: cxNotch, x1: nx0, y: yTop });
        }
        if (nx1 > nx0 + 0.001) {
          topSegs.push({ x0: nx0, x1: nx1, y: Math.max(yBot + 0.02, yTop - n.depth) });
          cxNotch = nx1;
        }
      }
      if (cxNotch < u1 - 0.001) {
        topSegs.push({ x0: cxNotch, x1: u1, y: yTop });
      }
      if (topSegs.length === 0) {
        topSegs.push({ x0: u0, x1: u1, y: yTop });
      }

      const localTopAt = (u: number) => {
        for (const seg of topSegs) {
          if (u >= seg.x0 - 0.001 && u <= seg.x1 + 0.001) return seg.y;
        }
        return yTop;
      };

      const makeBaseShape = () => {
        const s = new THREE.Shape();
        s.moveTo(u0, yBot);
        s.lineTo(u1, yBot);
        for (let i = topSegs.length - 1; i >= 0; i--) {
          const seg = topSegs[i];
          s.lineTo(seg.x1, seg.y);
          s.lineTo(seg.x0, seg.y);
        }
        if (frontEndDadoY !== undefined) {
          const fdTop = frontEndDadoY + 0.0095;
          const fdBot = frontEndDadoY - 0.0095;
          const fdIn = u0 + 0.0095;
          const u0Top = localTopAt(u0);
          if (fdTop < u0Top - 0.001 && fdBot > yBot + 0.001) {
            s.lineTo(u0, fdTop);
            s.lineTo(fdIn, fdTop);
            s.lineTo(fdIn, fdBot);
            s.lineTo(u0, fdBot);
          }
        }
        s.closePath();
        for (const h of throughHoles) {
          const minTop = Math.min(localTopAt(h.u - h.r), localTopAt(h.u), localTopAt(h.u + h.r));
          if (h.u - h.r > u0 + 0.004 && h.u + h.r < u1 - 0.004 && h.v + h.r < minTop - 0.003) {
            const hp = new THREE.Path();
            hp.absarc(h.u, h.v, h.r, 0, Math.PI * 2, true);
            s.holes.push(hp);
          }
        }
        return s;
      };

      // 1. Camada externa sólida (ou com rasgo T-Track 19 × 9,5 mm realmente cavado na face externa)
      const outerStart =
        inwardSign < 0
          ? panelCenterPos + apronT / 2 - outerLayerT
          : panelCenterPos - apronT / 2;
      const innerStart =
        inwardSign < 0
          ? panelCenterPos - apronT / 2
          : panelCenterPos + apronT / 2 - pocketDepth;

      const expX = axis === 'x' ? -inwardSign * 0.14 : 0;
      const expZ = axis === 'z' ? -inwardSign * 0.14 : 0;
      const placeLayerMesh = (geo: THREE.ExtrudeGeometry, offsetAlongNormal: number) => {
        const m = new THREE.Mesh(geo, makeWoodMat(topTex));
        if (axis === 'z') {
          m.position.set(0, 0, offsetAlongNormal);
        } else {
          m.rotation.y = Math.PI / 2;
          m.position.set(offsetAlongNormal, 0, 0);
        }
        this.tagPart(m, partKey, label, 'Quadro Estrutural', dimLabel, config.topMaterial);
        this.registerExplode(m, expX, 0, expZ);
        this.apronGroup.add(m);
      };

      const dadoDepth = dadoTrackY !== undefined ? Math.min(0.0095, Math.max(0.002, outerLayerT - 0.004)) : 0;
      if (dadoTrackY !== undefined && dadoDepth > 0.001) {
        const dadoBackT = outerLayerT - dadoDepth;
        const dadoBot = dadoTrackY - 0.0095;
        const dadoTop = dadoTrackY + 0.0095;
        const backOffset = inwardSign < 0 ? outerStart : outerStart + dadoDepth;
        const frontOffset = inwardSign < 0 ? outerStart + dadoBackT : outerStart;

        const backGeo = new THREE.ExtrudeGeometry(makeBaseShape(), {
          depth: dadoBackT,
          bevelEnabled: false,
          curveSegments: 14
        });
        placeLayerMesh(backGeo, backOffset);

        // Faixa inferior abaixo do rasgo T-Track
        if (dadoBot > yBot + 0.002) {
          const botSegs: Array<{ x0: number; x1: number; y: number }> = [];
          for (const seg of topSegs) {
            const clippedY = Math.min(dadoBot, seg.y);
            if (clippedY > yBot + 0.002) {
              botSegs.push({ x0: seg.x0, x1: seg.x1, y: clippedY });
            }
          }
          if (botSegs.length > 0) {
            const botShape = new THREE.Shape();
            botShape.moveTo(botSegs[0].x0, yBot);
            botShape.lineTo(botSegs[botSegs.length - 1].x1, yBot);
            for (let i = botSegs.length - 1; i >= 0; i--) {
              botShape.lineTo(botSegs[i].x1, botSegs[i].y);
              botShape.lineTo(botSegs[i].x0, botSegs[i].y);
            }
            botShape.closePath();
            for (const h of throughHoles) {
              const localBotTop = Math.min(
                dadoBot,
                localTopAt(h.u - h.r),
                localTopAt(h.u),
                localTopAt(h.u + h.r)
              );
              if (h.u - h.r > u0 + 0.004 && h.u + h.r < u1 - 0.004 && h.v + h.r < localBotTop - 0.002) {
                const hp = new THREE.Path();
                hp.absarc(h.u, h.v, h.r, 0, Math.PI * 2, true);
                botShape.holes.push(hp);
              }
            }
            placeLayerMesh(
              new THREE.ExtrudeGeometry(botShape, { depth: dadoDepth, bevelEnabled: false, curveSegments: 14 }),
              frontOffset
            );
          }
        }

        // Faixa superior acima do rasgo T-Track (apenas nos trechos acima de dadoTop)
        for (const seg of topSegs) {
          if (seg.y > dadoTop + 0.002 && seg.x1 - seg.x0 > 0.004) {
            const upShape = new THREE.Shape();
            upShape.moveTo(seg.x0, dadoTop);
            upShape.lineTo(seg.x1, dadoTop);
            upShape.lineTo(seg.x1, seg.y);
            upShape.lineTo(seg.x0, seg.y);
            upShape.closePath();
            for (const h of throughHoles) {
              if (
                h.u - h.r > seg.x0 + 0.004 &&
                h.u + h.r < seg.x1 - 0.004 &&
                h.v - h.r > dadoTop + 0.002 &&
                h.v + h.r < seg.y - 0.002
              ) {
                const hp = new THREE.Path();
                hp.absarc(h.u, h.v, h.r, 0, Math.PI * 2, true);
                upShape.holes.push(hp);
              }
            }
            placeLayerMesh(
              new THREE.ExtrudeGeometry(upShape, { depth: dadoDepth, bevelEnabled: false, curveSegments: 14 }),
              frontOffset
            );
          }
        }
      } else {
        const outerShape = makeBaseShape();
        const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
          depth: outerLayerT,
          bevelEnabled: false,
          curveSegments: 14
        });
        placeLayerMesh(outerGeo, outerStart);
      }

      // 2. Camada interna com os rasgos Pocket Hole realmente recortados na madeira
      const innerShape = makeBaseShape();
      for (const cut of pocketCuts) {
        const halfU = cut.orientation === 'horizontal' ? pocketSlotLen / 2 : pocketSlotW / 2;
        const halfV = cut.orientation === 'vertical' ? pocketSlotLen / 2 : pocketSlotW / 2;
        const localTopCut = Math.min(localTopAt(cut.u - halfU), localTopAt(cut.u + halfU));
        if (
          cut.u - halfU > u0 + 0.0004 &&
          cut.u + halfU < u1 - 0.0004 &&
          cut.v - halfV > yBot + 0.0004 &&
          cut.v + halfV < localTopCut - 0.0004
        ) {
          addStadiumHole(innerShape, cut.u, cut.v, cut.orientation);

          // Cabeça + haste do parafuso dentro do fundo do rasgo cortado na madeira
          const screw = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0034, 0.0034, 0.006, 8),
            pocketScrewMat
          );
          const screwOffsetOut = inwardSign * (apronT / 2 - pocketDepth + 0.0015);
          if (axis === 'z') {
            screw.rotation.x = Math.PI / 2;
            const sy =
              cut.orientation === 'vertical'
                ? cut.v - (pocketSlotLen / 2 - pocketSlotW / 2)
                : cut.v;
            const sx =
              cut.orientation === 'horizontal'
                ? cut.u - (cut.horizDir ?? 1) * (pocketSlotLen / 2 - pocketSlotW / 2)
                : cut.u;
            screw.position.set(sx, sy, panelCenterPos + screwOffsetOut);
          } else {
            screw.rotation.z = Math.PI / 2;
            const sy = cut.v - (pocketSlotLen / 2 - pocketSlotW / 2);
            screw.position.set(panelCenterPos + screwOffsetOut, sy, -cut.u);
          }
          if (cut.orientation === 'vertical') {
            this.topPocketScrews.push({
              mesh: screw,
              basePos: screw.position.clone(),
              retractOffset: new THREE.Vector3(
                axis === 'x' ? inwardSign * 0.014 : 0,
                -0.042,
                axis === 'z' ? inwardSign * 0.014 : 0
              )
            });
          }
          this.apronGroup.add(screw);
        }
      }

      const innerGeo = new THREE.ExtrudeGeometry(innerShape, {
        depth: pocketDepth,
        bevelEnabled: false,
        curveSegments: 14
      });
      const innerMesh = new THREE.Mesh(innerGeo, makeWoodMat(topTex));

      // Posiciona camada interna conforme o eixo e o lado interno
      if (axis === 'z') {
        innerMesh.position.set(0, 0, innerStart);
      } else {
        innerMesh.rotation.y = Math.PI / 2;
        innerMesh.position.set(innerStart, 0, 0);
      }

      this.tagPart(innerMesh, partKey, label, 'Quadro Estrutural', dimLabel, config.topMaterial);
      this.registerExplode(innerMesh, expX, 0, expZ);
      this.apronGroup.add(innerMesh);
    };

    const pocketVertV = -pocketSlotLen / 2 - 0.0006;

    // Longarinas frontal (+1) e traseira (-1) com cortes reais de Pocket Hole (e furos dos ferrolhos na frontal)
    for (const [sign, sideName] of [
      [1, 'Frontal'],
      [-1, 'Traseira']
    ] as const) {
      const longLabel = `Longarina do Quadro (${sideName})`;
      const longDim = `${dims.innerFrameL} × ${dims.apronH} × ${dims.apronT} mm`;
      const cuts: PocketCutSpec[] = [];

      for (const endSign of [-1, 1]) {
        const endX = endSign * (innerFrameL / 2 - pocketSlotLen / 2 - 0.0008);
        cuts.push({ u: endX, v: -apronH * 0.28, orientation: 'horizontal', horizDir: endSign });
        cuts.push({ u: endX, v: -apronH * 0.72, orientation: 'horizontal', horizDir: endSign });
      }
      for (const baySign of [-1, 1]) {
        const bayStart = baySign === -1 ? -innerFrameL / 2 + 0.065 : legW / 2 + 0.04;
        const bayEnd = baySign === -1 ? -legW / 2 - 0.04 : innerFrameL / 2 - 0.065;
        if (bayEnd - bayStart > 0.12) {
          for (const px of [
            bayStart,
            bayStart + 0.055,
            (bayStart + bayEnd) / 2 - 0.025,
            (bayStart + bayEnd) / 2 + 0.025,
            bayEnd - 0.055,
            bayEnd
          ]) {
            cuts.push({ u: px, v: pocketVertV, orientation: 'vertical' });
          }
        }
      }

      const throughHoles: Array<{ u: number; v: number; r: number }> =
        sign === 1
          ? [
            { u: -wallLatchOffsetM, v: latchHoleLocalY, r: latchHoleR },
            { u: wallLatchOffsetM, v: latchHoleLocalY, r: latchHoleR }
          ]
          : [];

      const notchesApron: Array<{ minX: number; maxX: number; depth: number }> = [];
      if (sign === 1 && hasSawCutout && sawNotchDepthM > 0.001) {
        notchesApron.push({
          minX: Math.max(-innerFrameL / 2, cutMinX),
          maxX: Math.min(innerFrameL / 2, cutMaxX),
          depth: sawNotchDepthM
        });
      }
      if (
        miterNotchDepthM > 0.001 &&
        ((sign === 1 && miterHitsFrontApron) || (sign === -1 && miterHitsBackApron))
      ) {
        notchesApron.push({
          minX: Math.max(-innerFrameL / 2, mCutMinX),
          maxX: Math.min(innerFrameL / 2, mCutMaxX),
          depth: miterNotchDepthM
        });
      }
      notchesApron.sort((a, b) => a.minX - b.minX);

      if (sign === 1 && config.includeVise && visePos !== 'side_right') {
        for (const dx of [-0.085, 0, 0.085]) {
          throughHoles.push({ u: viseFrontU + dx, v: viseMechY, r: 0.008 });
        }
        for (const ex of [-0.15, 0.15]) {
          throughHoles.push({ u: viseFrontU + ex, v: viseMechY, r: 0.004 });
        }
      }

      // Furos Ø 8 mm na longarina para prender a caixa de apoio da Serra de Esquadria com porca borboleta
      if (
        hasMiterCutout &&
        config.includeLowerShelf &&
        ((sign === 1 && miterOpenFront) || (sign === -1 && miterOpenBack))
      ) {
        const effTopTM = dims.effectiveTopT / 1000;
        const miterBaseYM = effTopTM - 0.1;
        const shelfT = config.shelfThicknessMm / 1000;
        const deployedStrYM =
          -(config.workingHeightMm / 1000 - effTopTM) + config.stretcherHeightFromFloorMm / 1000;
        const shelfTopYM = deployedStrYM + strH / 2 + shelfT;
        const pedHM = Math.max(shelfT + 0.03, miterBaseYM - shelfTopYM);
        const sideHM = Math.max(0.02, pedHM - shelfT);
        const frontRailHM = Math.min(0.055, sideHM * 0.4);
        const trackBotYM = config.includeFrontApronTTrack ? -apronH * (2 / 3) - 0.0095 : miterBaseYM - shelfT;
        const apronBoltYM = Math.max(
          -apronH + 0.012,
          Math.min(
            miterBaseYM - shelfT - 0.012,
            config.includeFrontApronTTrack ? (trackBotYM - apronH) / 2 : miterBaseYM - shelfT - frontRailHM / 2
          )
        );
        const rawHalfWM = miterIsRot90 ? 0.17 : 0.25;
        const pedCX = miterCenterX - Math.sin(miterRotRad) * 0.03;
        const minBX = -frameL / 2 + apronT;
        const maxBX = frameL / 2 - apronT;
        let sx0 = Math.max(minBX, pedCX - rawHalfWM);
        let sx1 = Math.min(maxBX, pedCX + rawHalfWM);
        if (miterOpenLeft || sx0 - minBX < 0.045) sx0 = minBX;
        if (miterOpenRight || maxBX - sx1 < 0.045) sx1 = maxBX;
        const backWM = (sx1 - sx0) - 2 * shelfT;
        const standCX = (sx0 + sx1) / 2;
        if (apronBoltYM > -apronH + 0.012 && apronBoltYM < miterBaseYM - shelfT - 0.01 && backWM > 0.1) {
          for (const bx of [-backWM * 0.32, backWM * 0.32]) {
            throughHoles.push({ u: standCX + bx, v: apronBoltYM, r: 0.0045 });
          }
        }
      }

      const frontTrackY = -apronH * (2 / 3);
      const frontDogY = config.includeFrontApronTTrack
        ? Math.min(-dogHoleR - 0.012, Math.max(frontTrackY + 0.0095 + dogHoleR + 0.01, -apronH / 3))
        : -apronH / 3;
      if (sign === 1 && config.includeFrontApronDogHoles) {
        const xsMm = computeFrontApronDogHoleXsMm({
          innerFrameL: dims.innerFrameL,
          strT: dims.strT,
          strH: dims.strH,
          dogR: dogHoleR * 1000,
          frontDogYFromTop: -frontDogY * 1000,
          latchOff: wallLatchOffsetM * 1000,
          latchHoleYFromTop: -latchHoleLocalY * 1000,
          apronNotches: notchesApron.map((n) => ({
            minRelX: n.minX * 1000,
            maxRelX: n.maxX * 1000,
            depth: n.depth * 1000
          }))
        });
        for (const xMm of xsMm) {
          throughHoles.push({ u: xMm / 1000, v: frontDogY, r: dogHoleR });
        }
      }

      const addFrontApronTTrackSeg = (x0: number, x1: number) => {
        const lenM = x1 - x0;
        if (lenM < 0.04) return;
        const tColorHex =
          config.tTrackColor === 'blue'
            ? 0x2563eb
            : config.tTrackColor === 'red'
              ? 0xdc2626
              : 0xe2e8f0;
        const colorLabel =
          config.tTrackColor === 'blue'
            ? 'Alumínio Anodizado Azul'
            : config.tTrackColor === 'red'
              ? 'Alumínio Anodizado Vermelho'
              : 'Alumínio Anodizado Branco/Prata';
        const aluMat = new THREE.MeshStandardMaterial({
          color: tColorHex,
          metalness: config.tTrackColor && config.tTrackColor !== 'white' ? 0.55 : 0.78,
          roughness: config.tTrackColor && config.tTrackColor !== 'white' ? 0.32 : 0.25
        });
        const slotMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          metalness: 0.3,
          roughness: 0.75
        });
        const trackY = frontTrackY;
        const trackZ = frameD / 2 - 0.0095 / 2 + 0.0005;
        const parts = lenM > 1.001 ? Math.ceil(lenM / 1.0) : 1;
        let rem = lenM;
        let curX = x0;
        for (let p = 1; p <= parts; p++) {
          const segLen = parts === 1 ? lenM : Math.min(1.0, rem);
          rem -= segLen;
          const visualSegLen = parts > 1 ? Math.max(0.02, segLen - 0.001) : segLen;
          const segCx = curX + segLen / 2;
          curX += segLen;

          const rail = new THREE.Mesh(
            new THREE.BoxGeometry(visualSegLen, 0.019, 0.0095),
            aluMat.clone()
          );
          rail.position.set(segCx, trackY, trackZ);
          this.tagPart(
            rail,
            'hw_ttrack',
            parts > 1 ? `Trilho T-Track Frontal (Barra ${p}/${parts})` : 'Trilho T-Track Frontal (Avental)',
            'Quadro Estrutural',
            `${Math.round(segLen * 1000)} × 19 × 9,5 mm`,
            colorLabel
          );
          this.registerExplode(rail, 0, 0, 0.14);
          this.apronGroup.add(rail);

          const slot = new THREE.Mesh(
            new THREE.BoxGeometry(visualSegLen + 0.0005, 0.008, 0.004),
            slotMat.clone()
          );
          slot.position.set(segCx, trackY, frameD / 2 - 0.0015);
          this.registerExplode(slot, 0, 0, 0.14);
          this.apronGroup.add(slot);
        }
      };

      buildApronPanelWithCuts({
        u0: -innerFrameL / 2,
        u1: innerFrameL / 2,
        sh: apronH,
        axis: 'z',
        panelCenterPos: sign * longZ,
        inwardSign: -sign,
        partKey: 'apron_long',
        label: longLabel,
        dimLabel: longDim,
        pocketCuts: cuts,
        throughHoles,
        notches: notchesApron,
        dadoTrackY: sign === 1 && config.includeFrontApronTTrack ? frontTrackY : undefined
      });
      if (sign === 1 && config.includeFrontApronTTrack) {
        const rightSideHasVise = Boolean(config.includeVise) && visePos === 'side_right';
        const leftHitMiter = miterNotchDepthM > 0.001 && miterHitsLeftApron;
        const rightHitMiter = miterNotchDepthM > 0.001 && miterHitsRightApron;
        const leftHasSideTrack = !leftHitMiter;
        const rightHasSideTrack = !rightSideHasVise && !rightHitMiter;
        const cornerClearance = 0.025; // espaço livre na quina para encaixar ferramentas T-Track
        let txCur = -frameL / 2 + (leftHasSideTrack ? cornerClearance : 0);
        const txMax = frameL / 2 - (rightHasSideTrack ? cornerClearance : 0);
        for (const n of notchesApron) {
          // Só interrompe o T-Track se a cava realmente invadir a faixa do trilho
          if (-n.depth < frontTrackY + 0.0095 - 0.001) {
            if (n.minX > txCur + 0.04) addFrontApronTTrackSeg(txCur, Math.min(txMax, n.minX));
            txCur = Math.max(txCur, n.maxX);
          }
        }
        if (txMax > txCur + 0.04) {
          addFrontApronTTrackSeg(txCur, txMax);
        }
      }
    }

    // Cabeceiras laterais esquerda (-1) e direita (+1) com cortes reais de Pocket Hole
    const sideX = frameL / 2 - apronT / 2;
    for (const [sign, sideName] of [
      [-1, 'Esquerda'],
      [1, 'Direita']
    ] as const) {
      const halfSpan = innerFrameD / 2 - 0.055;
      const sideCuts: PocketCutSpec[] = [
        -halfSpan,
        -halfSpan + 0.05,
        -0.025,
        0.025,
        halfSpan - 0.05,
        halfSpan
      ].map((pz) => ({ u: pz, v: pocketVertV, orientation: 'vertical' as const }));

      const sideLabel = `Cabeceira Lateral (${sideName})`;
      const sideDim = `${dims.frameD} × ${dims.apronH} × ${dims.apronT} mm`;
      const hitSideMiter =
        miterNotchDepthM > 0.001 &&
        ((sign === -1 && miterHitsLeftApron) || (sign === 1 && miterHitsRightApron));

      const sideThroughHoles: Array<{ u: number; v: number; r: number }> = [];
      const sideHasVise = Boolean(config.includeVise) && visePos === 'side_right' && sign === 1;
      const sideTrackY = -apronH * (2 / 3);
      const sideDogY = config.includeFrontApronTTrack
        ? Math.min(-dogHoleR - 0.012, Math.max(sideTrackY + 0.0095 + dogHoleR + 0.01, -apronH / 3))
        : -apronH / 3;

      if (sideHasVise) {
        for (const dz of [-0.085, 0, 0.085]) {
          sideThroughHoles.push({ u: dz, v: viseMechY, r: 0.008 });
        }
        for (const ez of [-0.15, 0.15]) {
          sideThroughHoles.push({ u: ez, v: viseMechY, r: 0.004 });
        }
      } else if (!hitSideMiter && config.includeFrontApronDogHoles) {
        const sideNotches = hitSideMiter
          ? [
            {
              minRelX: (mCutMinZ - frameOffsetZ) * 1000,
              maxRelX: (mCutMaxZ - frameOffsetZ) * 1000,
              depth: miterNotchDepthM * 1000
            }
          ]
          : [];
        const sideXsMm = computeFrontApronDogHoleXsMm({
          innerFrameL: dims.innerFrameD,
          strT: 0,
          dogR: dogHoleR * 1000,
          frontDogYFromTop: -sideDogY * 1000,
          latchOff: 99999,
          latchHoleYFromTop: -latchHoleLocalY * 1000,
          apronNotches: sideNotches
        });
        for (const zMm of sideXsMm) {
          sideThroughHoles.push({ u: zMm / 1000, v: sideDogY, r: dogHoleR });
        }
      }

      // Furos Ø 8 mm na cabeceira lateral para prender a caixa de apoio da Serra de Esquadria com porca borboleta
      if (
        hasMiterCutout &&
        config.includeLowerShelf &&
        ((sign === -1 && miterOpenLeft) || (sign === 1 && miterOpenRight))
      ) {
        const effTopTM = dims.effectiveTopT / 1000;
        const miterBaseYM = effTopTM - 0.1;
        const shelfT = config.shelfThicknessMm / 1000;
        const deployedStrYM =
          -(config.workingHeightMm / 1000 - effTopTM) + config.stretcherHeightFromFloorMm / 1000;
        const shelfTopYM = deployedStrYM + strH / 2 + shelfT;
        const pedHM = Math.max(shelfT + 0.03, miterBaseYM - shelfTopYM);
        const sideHM = Math.max(0.02, pedHM - shelfT);
        const frontRailHM = Math.min(0.055, sideHM * 0.4);
        const trackBotYM = config.includeFrontApronTTrack ? -apronH * (2 / 3) - 0.0095 : miterBaseYM - shelfT;
        const apronBoltYM = Math.max(
          -apronH + 0.012,
          Math.min(
            miterBaseYM - shelfT - 0.012,
            config.includeFrontApronTTrack ? (trackBotYM - apronH) / 2 : miterBaseYM - shelfT - frontRailHM / 2
          )
        );
        const rawHalfDM = miterIsRot90 ? 0.25 : 0.17;
        const pedCZ = miterCenterZ - Math.cos(miterRotRad) * 0.03;
        const minBZ = frameOffsetZ - (frameD / 2 - apronT);
        const maxBZ = frameOffsetZ + (frameD / 2 - apronT);
        let sz0 = Math.max(minBZ, pedCZ - rawHalfDM);
        let sz1 = Math.min(maxBZ, pedCZ + rawHalfDM);
        if (miterOpenBack || sz0 - minBZ < 0.045) sz0 = minBZ;
        if (miterOpenFront || maxBZ - sz1 < 0.045) sz1 = maxBZ;
        const backWM = sz1 - sz0 - 2 * shelfT;
        const standCZ = (sz0 + sz1) / 2;
        if (apronBoltYM > -apronH + 0.012 && apronBoltYM < miterBaseYM - shelfT - 0.01 && backWM > 0.1) {
          for (const bz of [-backWM * 0.32, backWM * 0.32]) {
            sideThroughHoles.push({ u: -(standCZ + bz - frameOffsetZ), v: apronBoltYM, r: 0.0045 });
          }
        }
      }

      const sideNotchesList = hitSideMiter
        ? [
          {
            minX: Math.max(-frameD / 2, -(mCutMaxZ - frameOffsetZ)),
            maxX: Math.min(frameD / 2, -(mCutMinZ - frameOffsetZ)),
            depth: miterNotchDepthM
          }
        ]
        : [];
      buildApronPanelWithCuts({
        u0: -frameD / 2,
        u1: frameD / 2,
        sh: apronH,
        axis: 'x',
        panelCenterPos: sign * sideX,
        inwardSign: -sign,
        partKey: 'apron_side',
        label: sideLabel,
        dimLabel: sideDim,
        pocketCuts: sideCuts,
        throughHoles: sideThroughHoles,
        notches: sideNotchesList,
        dadoTrackY: !sideHasVise && !hitSideMiter && config.includeFrontApronTTrack ? sideTrackY : undefined,
        frontEndDadoY: config.includeFrontApronTTrack ? sideTrackY : undefined
      });

      if (!sideHasVise && !hitSideMiter && config.includeFrontApronTTrack) {
        const addSideApronTTrackSeg = (z0: number, z1: number) => {
          const lenM = z1 - z0;
          if (lenM < 0.04) return;
          const tColorHex =
            config.tTrackColor === 'blue'
              ? 0x2563eb
              : config.tTrackColor === 'red'
                ? 0xdc2626
                : 0xe2e8f0;
          const colorLabel =
            config.tTrackColor === 'blue'
              ? 'Alumínio Anodizado Azul'
              : config.tTrackColor === 'red'
                ? 'Alumínio Anodizado Vermelho'
                : 'Alumínio Anodizado Branco/Prata';
          const aluMat = new THREE.MeshStandardMaterial({
            color: tColorHex,
            metalness: config.tTrackColor && config.tTrackColor !== 'white' ? 0.55 : 0.78,
            roughness: config.tTrackColor && config.tTrackColor !== 'white' ? 0.32 : 0.25
          });
          const slotMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            metalness: 0.3,
            roughness: 0.75
          });
          const trackX = sign * (frameL / 2 - 0.0095 / 2 + 0.0005);
          const parts = lenM > 1.001 ? Math.ceil(lenM / 1.0) : 1;
          let rem = lenM;
          let curZ = z1;
          for (let p = 1; p <= parts; p++) {
            const segLen = parts === 1 ? lenM : Math.min(1.0, rem);
            rem -= segLen;
            const visualSegLen = parts > 1 ? Math.max(0.01, segLen - 0.001) : segLen;
            const segCz = curZ - segLen / 2;
            curZ -= segLen;

            const rail = new THREE.Mesh(
              new THREE.BoxGeometry(0.0095, 0.019, visualSegLen),
              aluMat.clone()
            );
            rail.position.set(trackX, sideTrackY, segCz);
            this.tagPart(
              rail,
              'hw_ttrack',
              parts > 1
                ? `Trilho T-Track Lateral (${sideName} - Barra ${p}/${parts})`
                : `Trilho T-Track Lateral (${sideName})`,
              'Quadro Estrutural',
              `${Math.round(segLen * 1000)} × 19 × 9,5 mm`,
              colorLabel
            );
            this.registerExplode(rail, sign * 0.14, 0, 0);
            this.apronGroup.add(rail);

            const slot = new THREE.Mesh(
              new THREE.BoxGeometry(0.004, 0.008, visualSegLen + 0.0005),
              slotMat.clone()
            );
            slot.position.set(sign * (frameL / 2 - 0.0015), sideTrackY, segCz);
            this.registerExplode(slot, sign * 0.14, 0, 0);
            this.apronGroup.add(slot);
          }
        };

        const tzMin = -frameD / 2;
        const tzMax = frameD / 2 - 0.025; // recuo na quina frontal para encaixar ferramentas T-Track
        if (hitSideMiter && -miterNotchDepthM < sideTrackY + 0.011) {
          const nZ0 = Math.max(tzMin, mCutMinZ - frameOffsetZ);
          const nZ1 = Math.min(tzMax, mCutMaxZ - frameOffsetZ);
          if (nZ0 > tzMin + 0.04) addSideApronTTrackSeg(tzMin, nZ0);
          if (tzMax > nZ1 + 0.04) addSideApronTTrackSeg(nZ1, tzMax);
        } else {
          addSideApronTTrackSeg(tzMin, tzMax);
        }
      }
    }

    // 2 Travessas Divisórias da Caixa sob o tampo (mesma bitola das travessas 45×90 mm)
    for (const rx of ribXsM) {
      const centerRib = new THREE.Mesh(
        new THREE.BoxGeometry(strT, strH, innerFrameD),
        makeWoodMat(woodTexH)
      );
      centerRib.position.set(rx, -strH / 2, 0);
      this.tagPart(
        centerRib,
        'apron_center',
        'Travessa Divisória do Quadro',
        'Quadro Estrutural',
        `${dims.innerFrameD} × ${dims.strH} × ${dims.strT} mm`,
        config.woodSpecies
      );
      this.registerExplode(centerRib, 0, -0.1, 0);
      this.apronGroup.add(centerRib);
    }

    // 4 Chapas batentes de engate (aço zincado 28 × 18 mm) fixas a 90° na face externa superior/inferior das longarinas
    if (config.includeLowerShelf) {
      const zincMat = new THREE.MeshStandardMaterial({
        color: 0xd4dbe4,
        metalness: 0.82,
        roughness: 0.25
      });
      const screwMat = new THREE.MeshStandardMaterial({
        color: 0x475569,
        metalness: 0.75,
        roughness: 0.35
      });

      const minLatchXMm = Math.ceil((dims.legW / 2 + 40) / 5) * 5;
      const hingeAbsXMm = dims.frameL / 2 - dims.apronT - dims.legW;
      const maxLatchXMm = Math.max(minLatchXMm, Math.floor((hingeAbsXMm - 60) / 5) * 5);
      const rawLatchMm = config.lowerShelfLatchOffsetMm ?? Math.round(config.tableLengthMm * 0.28);
      const latchOffsetM = Math.max(minLatchXMm, Math.min(maxLatchXMm, rawLatchMm)) / 1000;

      const addApronCatchPlate = (lx: number, zSign: number, catchY: number) => {
        const outerFaceZ = zSign * (frameD / 2);
        const catchPlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.028, 0.018, 0.003),
          zincMat
        );
        catchPlate.position.set(lx, catchY + 0.009, outerFaceZ + zSign * 0.0015);
        this.tagHardware(catchPlate, 'hw_shelf_latches');
        this.apronGroup.add(catchPlate);

        for (const sx of [-0.0075, 0.0075]) {
          const screw = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0028, 0.0028, 0.002, 10),
            screwMat
          );
          screw.rotation.x = Math.PI / 2;
          screw.position.set(lx + sx, catchY + 0.011, outerFaceZ + zSign * 0.0035);
          this.apronGroup.add(screw);
        }

        const cornerBend = new THREE.Mesh(
          new THREE.BoxGeometry(0.02, 0.004, 0.008),
          zincMat
        );
        cornerBend.position.set(lx, catchY - 0.002, outerFaceZ + zSign * 0.004);
        this.apronGroup.add(cornerBend);

        const hookCurl = new THREE.Mesh(
          new THREE.BoxGeometry(0.02, 0.008, 0.004),
          zincMat
        );
        hookCurl.position.set(lx, catchY + 0.002, outerFaceZ + zSign * 0.0075);
        this.apronGroup.add(hookCurl);
      };

      const addVeioCatchPlate = (lx: number, zSign: number) => {
        const veioHookZ = zSign * (frameD / 2 - apronT * 0.35);
        const veioPlateZ = zSign * (frameD / 2 - apronT * 0.35 - 0.009);
        const catchPlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.028, 0.003, 0.018),
          zincMat
        );
        catchPlate.position.set(lx, -apronH - 0.0015, veioPlateZ);
        this.tagHardware(catchPlate, 'hw_shelf_latches');
        this.apronGroup.add(catchPlate);

        for (const sx of [-0.0075, 0.0075]) {
          const screw = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0028, 0.0028, 0.002, 10),
            screwMat
          );
          screw.position.set(lx + sx, -apronH - 0.0035, veioPlateZ);
          this.apronGroup.add(screw);
        }

        const cornerBend = new THREE.Mesh(
          new THREE.BoxGeometry(0.02, 0.008, 0.004),
          zincMat
        );
        cornerBend.position.set(lx, -apronH + 0.002, veioHookZ + zSign * 0.002);
        this.tagHardware(cornerBend, 'hw_shelf_latches');
        this.apronGroup.add(cornerBend);

        const hookCurl = new THREE.Mesh(
          new THREE.BoxGeometry(0.02, 0.004, 0.008),
          zincMat
        );
        hookCurl.position.set(lx, -apronH + 0.005, veioHookZ - zSign * 0.001);
        this.tagHardware(hookCurl, 'hw_shelf_latches');
        this.apronGroup.add(hookCurl);
      };

      const bottomCornerLatchX = Math.max(
        0.1,
        (dims.innerFrameL / 1000 - 0.004) / 2 - legW / 2
      );

      for (const zSign of [-1, 1]) {
        for (const lx of [-latchOffsetM, latchOffsetM]) {
          addApronCatchPlate(lx, zSign, -apronH);
        }
        // Batentes nas quinas fixados na face do veio do compensado (-apronH) para prender a 2ª prateleira da base
        if (config.includeBottomShelf) {
          for (const blx of [-bottomCornerLatchX, bottomCornerLatchX]) {
            addVeioCatchPlate(blx, zSign);
          }
        }
      }
    }

    // 3. QUADROS DE PERNAS DOBRÁVEIS — Dobradiça pelo lado de dentro com 4 mm de folga sob o tampo (y = -0.004)
    const hingeGap = 0.004;
    const hingeAbsX = frameL / 2 - apronT - legW;
    const legZPos = legFrameD / 2 - legD / 2;
    this.leftLegPivot.position.set(-hingeAbsX, -hingeGap, frameOffsetZ);
    this.rightLegPivot.position.set(+hingeAbsX, -hingeGap, frameOffsetZ);

    // Aba fixa das 4 dobradiças (parafusada sob o tampo em y = 0, lado interno da perna) + pino cilíndrico
    for (const xSign of [-1, 1]) {
      const inwardDir = -xSign; // aponta para o centro da bancada
      for (const zSign of [-1, 1]) {
        // Aba fixa sob o tampo
        const fixedLeaf = new THREE.Mesh(
          new THREE.BoxGeometry(0.042, 0.004, Math.min(legD * 0.92, 0.075)),
          metalDarkMat
        );
        fixedLeaf.position.set(xSign * hingeAbsX + inwardDir * 0.021, -0.002, zSign * legZPos);
        this.tagHardware(fixedLeaf, 'hw_hinges');
        this.apronGroup.add(fixedLeaf);

        // Pino da dobradiça no eixo exato de rotação (y = -hingeGap)
        const pin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.005, 0.005, Math.min(legD * 0.95, 0.078), 12),
          hingeSteelMat
        );
        pin.rotation.x = Math.PI / 2;
        pin.position.set(xSign * hingeAbsX, -hingeGap, zSign * legZPos);
        this.tagHardware(pin, 'hw_hinges');
        this.apronGroup.add(pin);
      }
    }

    const stretcherOffsetFromPivotY =
      -(dims.legTotalWithCaster - 4 - config.stretcherHeightFromFloorMm) / 1000;
    const strCount = config.stretcherCount ?? 1;
    const strPairZ = Math.min(legCrossL / 2 - strT - 0.04, legCrossL * 0.28);

    const buildLegFrame = (
      pivotGroup: THREE.Group,
      side: 'left' | 'right'
    ) => {
      const inwardDir = side === 'left' ? 1 : -1; // direção para o centro da bancada
      const modName = side === 'left' ? 'Pernas Esquerda' : 'Pernas Direita';
      const legKey = side === 'left' ? 'leg_left' : 'leg_right';
      const railKey = side === 'left' ? 'leg_left_rail' : 'leg_right_rail';
      const topRailKey = side === 'left' ? 'leg_left_top_rail' : 'leg_right_top_rail';

      // A perna fica do lado externo do pivô (encostada na cabeceira lateral e subindo até y = 0 sob o tampo)
      const legCenterX = -inwardDir * (legW / 2);

      const railJoint = config.railJointType ?? 'meia_madeira';
      const topSarrafoT = railT;
      const topSarrafoH = railH;
      let bottomSarrafoCenterY = -woodLegL + topSarrafoH / 2 + 0.005;
      if (config.includeLowerShelf && config.includeBottomShelf) {
        const baseCasterOffsetMm = config.flipCasters ? 0 : dims.casterHeightMm;
        const bShelfTMm = config.bottomShelfThicknessMm ?? config.shelfThicknessMm;
        const minBottomHMm = Math.ceil((baseCasterOffsetMm + dims.railH + 5) / 5) * 5;
        const maxBottomHMm = Math.max(
          minBottomHMm,
          Math.floor(
            (config.stretcherHeightFromFloorMm - dims.strH / 2 - bShelfTMm - 20) / 5
          ) * 5
        );
        const effectiveBottomHMm = Math.min(
          maxBottomHMm,
          Math.max(minBottomHMm, config.bottomShelfHeightFromFloorMm ?? minBottomHMm)
        );
        const offsetAboveLegBottomM = (effectiveBottomHMm - baseCasterOffsetMm) / 1000;
        bottomSarrafoCenterY = -woodLegL + offsetAboveLegBottomM - topSarrafoH / 2;
      }

      const outerPocketD = Math.min(0.008, legD * 0.25);
      const innerLegD = Math.max(0.01, legD - outerPocketD);
      const mortiseDepth = Math.min(0.024, innerLegD * 0.65);
      const coreLegD = Math.max(0.004, innerLegD - mortiseDepth);

      const makeLegLayerGeo = (depthZ: number, holeR: number, includeMortise = false) => {
        const s = new THREE.Shape();
        s.moveTo(-legW / 2, -woodLegL);
        s.lineTo(legW / 2, -woodLegL);
        s.lineTo(legW / 2, 0);
        s.lineTo(-legW / 2, 0);
        s.closePath();
        for (const dy of [-railH * 0.24, railH * 0.24]) {
          const hp = new THREE.Path();
          hp.absarc(0, stretcherOffsetFromPivotY + dy, holeR, 0, Math.PI * 2, true);
          s.holes.push(hp);
        }
        if (includeMortise) {
          const mp = new THREE.Path();
          if (railJoint === 'dovetail') {
            const tw = Math.min(legW - 0.006, railT * 0.36);
            const bw = Math.min(legW - 0.006, railT * 0.6);
            const th = railH * 0.64;
            mp.moveTo(-tw / 2, bottomSarrafoCenterY - th / 2);
            mp.lineTo(-bw / 2, bottomSarrafoCenterY + th / 2);
            mp.lineTo(bw / 2, bottomSarrafoCenterY + th / 2);
            mp.lineTo(tw / 2, bottomSarrafoCenterY - th / 2);
          } else {
            const mw =
              railJoint === 'macho_femea'
                ? Math.min(legW - 0.006, railT * 0.46)
                : railJoint === 'meia_madeira'
                  ? Math.min(legW - 0.004, railT + 0.002)
                  : Math.min(legW - 0.006, railT * 0.56);
            const mh =
              railJoint === 'macho_femea'
                ? railH * 0.94
                : railJoint === 'meia_madeira'
                  ? railH * 0.52
                  : railH * 0.6;
            const my =
              railJoint === 'meia_madeira'
                ? bottomSarrafoCenterY - railH * 0.24
                : bottomSarrafoCenterY;
            mp.moveTo(-mw / 2, my - mh / 2);
            mp.lineTo(-mw / 2, my + mh / 2);
            mp.lineTo(mw / 2, my + mh / 2);
            mp.lineTo(mw / 2, my - mh / 2);
          }
          mp.closePath();
          s.holes.push(mp);
        }
        return new THREE.ExtrudeGeometry(s, { depth: depthZ, bevelEnabled: false, curveSegments: 14 });
      };

      for (const zSign of [-1, 1]) {
        const legOuterLayer = new THREE.Mesh(
          makeLegLayerGeo(outerPocketD, 0.0065, false),
          makeWoodMat(legTex)
        );
        const legCoreLayer = new THREE.Mesh(
          makeLegLayerGeo(coreLegD, 0.0028, false),
          makeWoodMat(legTex)
        );
        const legMortiseLayer = new THREE.Mesh(
          makeLegLayerGeo(mortiseDepth, 0.0028, true),
          makeWoodMat(legTex)
        );
        // zSign = +1 (perna trás, face interna em +legD/2); zSign = -1 (perna frente, face interna em -legD/2)
        const mortiseZStart =
          zSign > 0
            ? zSign * legZPos + legD / 2 - outerPocketD - mortiseDepth
            : zSign * legZPos - legD / 2 + outerPocketD;
        // Na verdade a face interna que encosta no sarrafo fica em z = zSign * (legZPos - legD / 2) = zSign * legCrossL / 2!
        const innerFaceMortiseZStart =
          zSign > 0
            ? zSign * legZPos - legD / 2
            : zSign * legZPos + legD / 2 - mortiseDepth;
        const coreZStart =
          zSign > 0
            ? innerFaceMortiseZStart + mortiseDepth
            : innerFaceMortiseZStart - coreLegD;
        const outerZStart =
          zSign > 0
            ? zSign * legZPos + legD / 2 - outerPocketD
            : zSign * legZPos - legD / 2;
        void mortiseZStart;
        legMortiseLayer.position.set(legCenterX, 0, innerFaceMortiseZStart);
        legCoreLayer.position.set(legCenterX, 0, coreZStart);
        legOuterLayer.position.set(legCenterX, 0, outerZStart);

        const legLabel = `Perna Estrutural (${side === 'left' ? 'Esq.' : 'Dir.'})`;
        const legDim = `${Math.round(dims.woodLegLength)} × ${dims.legD} × ${dims.legW} mm`;
        this.tagPart(legMortiseLayer, legKey, legLabel, modName, legDim, config.woodSpecies);
        this.tagPart(legCoreLayer, legKey, legLabel, modName, legDim, config.woodSpecies);
        this.tagPart(legOuterLayer, legKey, legLabel, modName, legDim, config.woodSpecies);
        this.registerExplode(legMortiseLayer, 0, 0, zSign * 0.12);
        this.registerExplode(legCoreLayer, 0, 0, zSign * 0.12);
        this.registerExplode(legOuterLayer, 0, 0, zSign * 0.12);
        pivotGroup.add(legMortiseLayer, legCoreLayer, legOuterLayer);

        // Aba móvel da dobradiça (parafusada na face interna da perna, articulando junto com ela)
        const movingLeaf = new THREE.Mesh(
          new THREE.BoxGeometry(0.004, 0.052, Math.min(legD * 0.92, 0.075)),
          metalDarkMat
        );
        movingLeaf.position.set(inwardDir * 0.002, -0.026, zSign * legZPos);
        this.tagHardware(movingLeaf, 'hw_hinges');
        this.legMovingHingeLeaves.push({
          mesh: movingLeaf,
          basePos: movingLeaf.position.clone(),
          pivot: pivotGroup,
          xSign: side === 'left' ? -1 : 1
        });
        pivotGroup.add(movingLeaf);

        // Rodízio fixo na base da perna (apenas quando rodízios retráteis não estão ativos)
        if (!config.flipCasters) {
          const casterObj = this.buildCasterAssembly(
            casterDia,
            casterH,
            casterPlate,
            config.casterSize === '2in'
          );
          casterObj.position.set(legCenterX, -woodLegL, zSign * legZPos);
          this.tagHardware(casterObj, 'hw_casters');
          this.registerExplode(casterObj, 0, -0.1, zSign * 0.12);
          pivotGroup.add(casterObj);
        }
      }

      // 0b. Rodízios Retráteis (vai exatamente até o final dos pés = legFrameD, com folga de 4 mm da dobradiça)
      if (config.flipCasters) {
        const outwardDir = -inwardDir;
        const flipPivot = new THREE.Group();
        const flipBarLen = legFrameD;
        const flipHingeGap = 0.004; // 4 mm de folga da dobradiça entre o pé e o barrote
        // Pivô no eixo da dobradiça externa (folga de 2 mm p/ cada lado)
        flipPivot.position.set(outwardDir * (legW + flipHingeGap / 2), -woodLegL + 0.002, 0);
        // 0 = recolhido por fora c/ rodinhas p/ cima; inwardDir * Math.PI = girado 180° por baixo das pernas c/ rodinhas no chão
        flipPivot.rotation.z = config.flipCastersDeployed ? inwardDir * Math.PI : 0;

        // Barrote articulado (mesma bitola legW × legD das pernas, mantendo 4 mm de folga da dobradiça)
        const flipBar = new THREE.Mesh(
          new THREE.BoxGeometry(legW, legD, flipBarLen),
          makeWoodMat(legTex)
        );
        flipBar.position.set(outwardDir * (legW / 2 + flipHingeGap / 2), legD / 2, 0);
        this.tagPart(
          flipBar,
          'caster_flip_bar',
          `Barrote dos Rodízios Retráteis (${side === 'left' ? 'Esq.' : 'Dir.'})`,
          modName,
          `${Math.round(flipBarLen * 1000)} × ${dims.legD} × ${dims.legW} mm`,
          config.woodSpecies
        );
        flipPivot.add(flipBar);

        // 2 dobradiças por fora alinhadas nos 2 pés (aba fixa na face externa do pé + aba móvel na face externa do barrote de baixo)
        const hingeW = Math.min(legD * 0.88, 0.06);
        const hingeLeafMat = new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          metalness: 0.82,
          roughness: 0.28
        });
        for (const zSign of [-1, 1]) {
          // Aba fixa parafusada pelo lado de fora na base do pé estrutural
          const legHingeLeaf = new THREE.Mesh(
            new THREE.BoxGeometry(0.004, 0.044, hingeW),
            hingeLeafMat
          );
          legHingeLeaf.position.set(
            outwardDir * (legW + 0.002),
            -woodLegL + 0.024,
            zSign * legZPos
          );
          this.tagHardware(legHingeLeaf, 'hw_hinges');
          this.registerExplode(legHingeLeaf, outwardDir * 0.12, -0.06, 0);
          pivotGroup.add(legHingeLeaf);

          const hingePin = new THREE.Mesh(
            new THREE.CylinderGeometry(0.005, 0.005, hingeW + 0.008, 12),
            hingeSteelMat
          );
          hingePin.rotation.x = Math.PI / 2;
          hingePin.position.set(outwardDir * 0.002, 0, zSign * legZPos);
          this.tagHardware(hingePin, 'hw_hinges');
          flipPivot.add(hingePin);

          // Aba móvel parafusada pelo lado de fora no barrote de baixo
          const barHingeLeaf = new THREE.Mesh(
            new THREE.BoxGeometry(0.004, 0.044, hingeW),
            hingeLeafMat
          );
          barHingeLeaf.position.set(0, 0.024, zSign * legZPos);
          this.tagHardware(barHingeLeaf, 'hw_hinges');
          flipPivot.add(barHingeLeaf);

          const casterObj = this.buildCasterAssembly(
            casterDia,
            casterH,
            casterPlate,
            config.casterSize === '2in'
          );
          casterObj.rotation.set(0, Math.PI / 2, Math.PI);
          const casterInset = Math.max(casterPlate * 0.65, casterDia * 0.65);
          casterObj.position.set(
            outwardDir * (legW / 2 + flipHingeGap / 2),
            legD,
            zSign * Math.max(0.04, flipBarLen / 2 - casterInset)
          );
          this.tagHardware(casterObj, 'hw_casters');
          flipPivot.add(casterObj);
        }

        this.registerExplode(flipPivot, outwardDir * 0.12, -0.06, 0);
        pivotGroup.add(flipPivot);
        this.flipCasterPivots.push({ pivot: flipPivot, inwardDir });
      }

      // 1. Sarrafo Inferior c/ Cava: vão livre entre as 2 pernas (sem encaixe fixo nas pernas, apoiado em barrotes reguláveis)
      const railJointPerEndMm =
        railJoint === 'mortise_tenon' || railJoint === 'dovetail' || railJoint === 'espiga' ? 24 : 20;
      const topRailCutLengthMm = Math.round(dims.legCrossRailLength + 2 * railJointPerEndMm);
      const railCenterX = legCenterX;
      const railLabel = `Sarrafo Inferior c/ Cava (${side === 'left' ? 'Esq.' : 'Dir.'})`;
      const railDimLabel = `${Math.round(dims.legCrossRailLength)} × ${dims.railH} × ${dims.railT} mm (apoiado p/ reajuste)`;
      const notchW = Math.min(legCrossL - 0.04, strT + 0.002);

      if (strCount === 2) {
        // Metade inferior contínua + 3 segmentos superiores formando as 2 cavas em ±strPairZ
        const botHalf = new THREE.Mesh(
          new THREE.BoxGeometry(railT, railH / 2, legCrossL),
          makeWoodMat(woodTexH)
        );
        botHalf.position.set(railCenterX, stretcherOffsetFromPivotY - railH / 4, 0);
        this.tagPart(botHalf, railKey, railLabel, modName, railDimLabel, config.woodSpecies);
        pivotGroup.add(botHalf);

        const outerSegLen = Math.max(0.01, legCrossL / 2 - (strPairZ + notchW / 2));
        for (const zSign of [-1, 1]) {
          const outerSeg = new THREE.Mesh(
            new THREE.BoxGeometry(railT, railH / 2, outerSegLen),
            makeWoodMat(woodTexH)
          );
          outerSeg.position.set(
            railCenterX,
            stretcherOffsetFromPivotY + railH / 4,
            zSign * (strPairZ + notchW / 2 + outerSegLen / 2)
          );
          this.tagPart(outerSeg, railKey, railLabel, modName, railDimLabel, config.woodSpecies);
          pivotGroup.add(outerSeg);
        }

        const midRailLen = Math.max(0.01, 2 * (strPairZ - notchW / 2));
        const midSeg = new THREE.Mesh(
          new THREE.BoxGeometry(railT, railH / 2, midRailLen),
          makeWoodMat(woodTexH)
        );
        midSeg.position.set(railCenterX, stretcherOffsetFromPivotY + railH / 4, 0);
        this.tagPart(midSeg, railKey, railLabel, modName, railDimLabel, config.woodSpecies);
        pivotGroup.add(midSeg);
      } else {
        const sideSegLen = Math.max(0.01, (legCrossL - notchW) / 2);

        for (const zSign of [-1, 1]) {
          const seg = new THREE.Mesh(
            new THREE.BoxGeometry(railT, railH, sideSegLen),
            makeWoodMat(woodTexH)
          );
          seg.position.set(railCenterX, stretcherOffsetFromPivotY, zSign * (notchW / 2 + sideSegLen / 2));
          this.tagPart(seg, railKey, railLabel, modName, railDimLabel, config.woodSpecies);
          pivotGroup.add(seg);
        }

        // Fundo sob a cava central (metade inferior)
        const notchBottom = new THREE.Mesh(
          new THREE.BoxGeometry(railT, railH / 2, notchW),
          makeWoodMat(woodTexH)
        );
        notchBottom.position.set(railCenterX, stretcherOffsetFromPivotY - railH / 4, 0);
        this.tagPart(notchBottom, railKey, railLabel, modName, railDimLabel, config.woodSpecies);
        pivotGroup.add(notchBottom);
      }

      // 2. Sarrafo Inferior Interno de Travamento (sempre embaixo, acompanhando a 2ª prateleira quando ativa)
      const topSarrafoY = bottomSarrafoCenterY;
      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(topSarrafoT, topSarrafoH, legCrossL),
        makeWoodMat(woodTexH)
      );
      topRail.position.set(legCenterX, topSarrafoY, 0);
      this.tagPart(
        topRail,
        topRailKey,
        `Sarrafo Inferior Interno (${side === 'left' ? 'Esq.' : 'Dir.'})`,
        modName,
        `${topRailCutLengthMm} × ${dims.railH} × ${dims.railT} mm (vão ${Math.round(dims.legCrossRailLength)} + 2×${railJointPerEndMm})`,
        config.woodSpecies
      );
      pivotGroup.add(topRail);

      // Parafusos escareados embutidos por fora das 4 pernas segurando o sarrafo da prateleira (removíveis p/ reajuste futuro da serra)
      const chamferMat = new THREE.MeshStandardMaterial({
        color: 0x3b2818,
        roughness: 0.9,
        metalness: 0.05,
        side: THREE.DoubleSide
      });
      const outerScrewHeadMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.25,
        metalness: 0.88
      });
      const phillipsSlotMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.85,
        metalness: 0.1
      });
      const outerLegFaceZ = legFrameD / 2;
      for (const zSign of [-1, 1]) {
        for (const dy of [-railH * 0.24, railH * 0.24]) {
          const sy = stretcherOffsetFromPivotY + dy;

          // Escariado cônico na boca do furo externo
          const chamfer = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0065, 0.0032, 0.006, 14, 1, true),
            chamferMat
          );
          chamfer.rotation.x = zSign > 0 ? Math.PI / 2 : -Math.PI / 2;
          chamfer.position.set(railCenterX, sy, zSign * (outerLegFaceZ - 0.003));
          this.registerExplode(chamfer, 0, 0, zSign * 0.12);
          pivotGroup.add(chamfer);

          // Haste roscada do parafuso atravessando a perna e entrando no sarrafo
          const shaftLen = legD + 0.03;
          const shaft = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0024, 0.0024, shaftLen, 10),
            outerScrewHeadMat
          );
          shaft.rotation.x = Math.PI / 2;
          shaft.position.set(railCenterX, sy, zSign * (outerLegFaceZ - 0.006 - shaftLen / 2));
          this.tagHardware(shaft, 'hw_screws_struct');
          this.registerExplode(shaft, 0, 0, zSign * 0.12);
          pivotGroup.add(shaft);

          // Cabeça cônica escareada do parafuso dentro do furo
          const screwHead = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0052, 0.0024, 0.0035, 14),
            outerScrewHeadMat
          );
          screwHead.rotation.x = zSign > 0 ? Math.PI / 2 : -Math.PI / 2;
          screwHead.position.set(railCenterX, sy, zSign * (outerLegFaceZ - 0.0055));
          this.tagHardware(screwHead, 'hw_screws_struct');
          this.registerExplode(screwHead, 0, 0, zSign * 0.12);
          pivotGroup.add(screwHead);

          // Fenda Phillips (+) na cabeça do parafuso
          const slot1 = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.0012, 0.0012), phillipsSlotMat);
          slot1.position.set(railCenterX, sy, zSign * (outerLegFaceZ - 0.0036));
          this.registerExplode(slot1, 0, 0, zSign * 0.12);
          pivotGroup.add(slot1);

          const slot2 = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.0055, 0.0012), phillipsSlotMat);
          slot2.position.set(railCenterX, sy, zSign * (outerLegFaceZ - 0.0036));
          this.registerExplode(slot2, 0, 0, zSign * 0.12);
          pivotGroup.add(slot2);
        }
      }

      // 3. Encaixes 3D reais nas pontas dos 2 sarrafos (fura/cava real já escavada na perna acima)
      const dowelMat = new THREE.MeshStandardMaterial({
        color: 0x926239,
        roughness: 0.75,
        metalness: 0.05
      });

      const addJointAtRailEnd = (railY: number, key: string, label: string, dim: string) => {
        const jLen = 0.024;
        for (const zSign of [-1, 1]) {
          const endZ = zSign * (legCrossL / 2 + jLen / 2);

          if (railJoint === 'mortise_tenon' || railJoint === 'espiga') {
            const tenon = new THREE.Mesh(
              new THREE.BoxGeometry(railT * 0.52, railH * 0.56, jLen),
              makeWoodMat(woodTexH)
            );
            tenon.position.set(railCenterX, railY, endZ);
            this.tagPart(tenon, key, label, modName, dim, config.woodSpecies);
            pivotGroup.add(tenon);

            if (railJoint === 'espiga') {
              const pin = new THREE.Mesh(
                new THREE.CylinderGeometry(0.0045, 0.0045, railT * 0.7, 10),
                dowelMat
              );
              pin.rotation.z = Math.PI / 2;
              pin.position.set(railCenterX, railY, endZ);
              pivotGroup.add(pin);
            }
          } else if (railJoint === 'dovetail') {
            const dtShape = new THREE.Shape();
            const tw = railT * 0.34;
            const bw = railT * 0.58;
            const th = railH * 0.62;
            dtShape.moveTo(-tw / 2, -th / 2);
            dtShape.lineTo(tw / 2, -th / 2);
            dtShape.lineTo(bw / 2, th / 2);
            dtShape.lineTo(-bw / 2, th / 2);
            dtShape.closePath();
            const dtGeo = new THREE.ExtrudeGeometry(dtShape, { depth: jLen, bevelEnabled: false });
            const dtMesh = new THREE.Mesh(dtGeo, makeWoodMat(woodTexH));
            dtMesh.position.set(railCenterX, railY, zSign > 0 ? legCrossL / 2 : -legCrossL / 2 - jLen);
            this.tagPart(dtMesh, key, label, modName, dim, config.woodSpecies);
            pivotGroup.add(dtMesh);
          } else if (railJoint === 'macho_femea') {
            const tongue = new THREE.Mesh(
              new THREE.BoxGeometry(railT * 0.42, railH * 0.92, jLen * 0.8),
              makeWoodMat(woodTexH)
            );
            tongue.position.set(railCenterX, railY, zSign * (legCrossL / 2 + jLen * 0.4));
            this.tagPart(tongue, key, label, modName, dim, config.woodSpecies);
            pivotGroup.add(tongue);
          } else {
            // meia_madeira: cava de topo nos sarrafos
            const lap = new THREE.Mesh(
              new THREE.BoxGeometry(railT, railH * 0.5, jLen * 0.8),
              makeWoodMat(woodTexH)
            );
            lap.position.set(railCenterX, railY - railH * 0.25, zSign * (legCrossL / 2 + jLen * 0.4));
            this.tagPart(lap, key, label, modName, dim, config.woodSpecies);
            pivotGroup.add(lap);
          }
        }
      };

      // Encaixe permanente apenas no sarrafo inferior da base (o sarrafo da prateleira usa barrotes reguláveis)
      addJointAtRailEnd(
        topSarrafoY,
        topRailKey,
        `Sarrafo Inferior Interno (${side === 'left' ? 'Esq.' : 'Dir.'})`,
        `${topRailCutLengthMm} × ${dims.railH} × ${dims.railT} mm (vão ${Math.round(dims.legCrossRailLength)} + 2×${railJointPerEndMm})`
      );
    };

    buildLegFrame(this.leftLegPivot, 'left');
    buildLegFrame(this.rightLegPivot, 'right');

    // 4. TRAVESSA(S) LONGITUDINAL(IS) COM 2 CAVAS MEIA-MADEIRA (1 central ou 2 paralelas)
    const strLabel =
      strCount === 2
        ? 'Travessa Longitudinal Paralela (c/ Cavas)'
        : 'Travessa Longitudinal Central (c/ Cavas)';
    const strDimLabel = `${dims.stretcherLength} × ${dims.strH} × ${dims.strT} mm`;
    const notchCenterX = Math.max(0.08, hingeAbsX + legW / 2);
    const notchXWidth = railT + 0.002;
    const midSpan = Math.max(0.02, 2 * (notchCenterX - notchXWidth / 2));
    const outerLen = strL / 2 - (notchCenterX + notchXWidth / 2);

    for (let si = 0; si < strCount; si++) {
      const barGroup = new THREE.Group();
      barGroup.userData.targetZ = strCount === 2 ? (si === 0 ? -strPairZ : strPairZ) : 0;
      barGroup.userData.stowedExtraZ = si === 1 ? strT + 0.004 : 0;

      // Metade superior contínua da barra
      const strTopHalf = new THREE.Mesh(
        new THREE.BoxGeometry(strL, strH / 2, strT),
        makeWoodMat(woodTexH)
      );
      strTopHalf.position.set(0, strH / 4, 0);
      this.tagPart(strTopHalf, 'stretcher_long', strLabel, 'Travessas de Travamento', strDimLabel, config.woodSpecies);
      barGroup.add(strTopHalf);

      // Metade inferior central (entre as duas cavas)
      const strMidBot = new THREE.Mesh(
        new THREE.BoxGeometry(midSpan, strH / 2, strT),
        makeWoodMat(woodTexH)
      );
      strMidBot.position.set(0, -strH / 4, 0);
      this.tagPart(strMidBot, 'stretcher_long', strLabel, 'Travessas de Travamento', strDimLabel, config.woodSpecies);
      barGroup.add(strMidBot);

      // Pontas inferiores externas (além das cavas, travando os quadros contra abertura)
      if (outerLen > 0.004) {
        for (const xSign of [-1, 1]) {
          const tail = new THREE.Mesh(
            new THREE.BoxGeometry(outerLen, strH / 2, strT),
            makeWoodMat(woodTexH)
          );
          tail.position.set(xSign * (notchCenterX + notchXWidth / 2 + outerLen / 2), -strH / 4, 0);
          this.tagPart(tail, 'stretcher_long', strLabel, 'Travessas de Travamento', strDimLabel, config.woodSpecies);
          barGroup.add(tail);
        }
      }

      if (config.includeLowerShelf) {
        const strHoleMat = new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          roughness: 0.9,
          metalness: 0.1
        });
        const wingBoltX = (dims.lowerShelfLength / 1000) * 0.28;
        for (const bx of [-wingBoltX, wingBoltX]) {
          const strHole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0045, 0.0045, strH + 0.002, 12),
            strHoleMat
          );
          strHole.position.set(bx, 0, 0);
          barGroup.add(strHole);
        }
      }

      this.centralStretcherMesh.add(barGroup);
    }

    // 5. PRATELEIRA INFERIOR OPCIONAL (+ 2ª Prateleira na Base com recorte de passagem dos puxadores)
    if (config.includeLowerShelf) {
      const shelfL = dims.lowerShelfLength / 1000;
      const shelfD = dims.lowerShelfDepth / 1000;
      const shelfT = config.shelfThicknessMm / 1000;
      const cleatDir = config.lowerShelfCleatDirection ?? 'transversal';
      const hasBottomShelf = Boolean(config.includeBottomShelf);
      const bShelfL = Math.max(0.3, dims.innerFrameL / 1000 - 0.004);
      const bShelfD = Math.max(0.2, legFrameD - 0.004);
      const bShelfT = (config.bottomShelfThicknessMm ?? config.shelfThicknessMm) / 1000;

      const handleZ = strT / 2 + 0.024;
      const bottomHandleX = Math.min(shelfL * 0.28, bShelfL * 0.28);
      const topHandleX = hasBottomShelf ? shelfL * 0.14 : shelfL * 0.28;
      const topHandles = [-topHandleX, topHandleX].map((hx) => {
        if (!hasSawCutout) return hx;
        const sawMinX = sawCenterX - 0.32;
        const sawMaxX = sawCenterX + 0.32;
        if (hx < sawMinX || hx > sawMaxX) return hx;
        const candLeft = sawMinX - 0.06;
        const candRight = sawMaxX + 0.06;
        const limitX = shelfL * 0.42;
        const leftOk = candLeft >= -limitX;
        const rightOk = candRight <= limitX;
        if (leftOk && rightOk) {
          return Math.abs(hx - candLeft) <= Math.abs(hx - candRight) ? candLeft : candRight;
        }
        return rightOk ? candRight : leftOk ? candLeft : hx;
      });
      const cutHalfW = 0.0625; // 125 mm de largura
      const cutHalfD = 0.035; // 70 mm de profundidade (reto, comportando o puxador inclinado em 15°)

      type ShelfHole = { x0: number; x1: number; z0: number; z1: number };
      const handleHoles: ShelfHole[] = hasBottomShelf
        ? [-bottomHandleX, bottomHandleX].map((hx) => ({
          x0: hx - cutHalfW,
          x1: hx + cutHalfW,
          z0: handleZ - cutHalfD,
          z1: handleZ + cutHalfD
        }))
        : [];
      const upperCleatHoles: ShelfHole[] = [];

      const addShelfRectWithHoles = (
        targetGroup: THREE.Group,
        rx0: number,
        rx1: number,
        rz0: number,
        rz1: number,
        thickM: number,
        holes: ShelfHole[],
        partKey: string,
        label: string,
        dimLabel: string
      ) => {
        if (holes.length === 0) {
          const m = new THREE.Mesh(
            new THREE.BoxGeometry(rx1 - rx0, thickM, rz1 - rz0),
            makeWoodMat(topTex)
          );
          m.position.set((rx0 + rx1) / 2, 0, (rz0 + rz1) / 2);
          this.tagPart(m, partKey, label, 'Prateleira Inferior', dimLabel, config.topMaterial);
          targetGroup.add(m);
          return;
        }

        const xsRaw = [rx0, rx1];
        const zsRaw = [rz0, rz1];
        for (const h of holes) {
          if (h.x0 > rx0 && h.x0 < rx1) xsRaw.push(h.x0);
          if (h.x1 > rx0 && h.x1 < rx1) xsRaw.push(h.x1);
          if (h.z0 > rz0 && h.z0 < rz1) zsRaw.push(h.z0);
          if (h.z1 > rz0 && h.z1 < rz1) zsRaw.push(h.z1);
        }

        const sortUniq = (arr: number[]) =>
          Array.from(new Set(arr.map((v) => Math.round(v * 10000) / 10000))).sort((a, b) => a - b);
        const xs = sortUniq(xsRaw);
        const zs = sortUniq(zsRaw);

        for (let xi = 0; xi < xs.length - 1; xi++) {
          const x0 = xs[xi];
          const x1 = xs[xi + 1];
          if (x1 - x0 <= 0.002) continue;
          const cx = (x0 + x1) / 2;
          for (let zi = 0; zi < zs.length - 1; zi++) {
            const z0 = zs[zi];
            const z1 = zs[zi + 1];
            if (z1 - z0 <= 0.002) continue;
            const cz = (z0 + z1) / 2;
            const inHole = holes.some((h) => cx > h.x0 && cx < h.x1 && cz > h.z0 && cz < h.z1);
            if (inHole) continue;

            const m = new THREE.Mesh(
              new THREE.BoxGeometry(x1 - x0, thickM, z1 - z0),
              makeWoodMat(topTex)
            );
            m.position.set(cx, 0, cz);
            this.tagPart(m, partKey, label, 'Prateleira Inferior', dimLabel, config.topMaterial);
            targetGroup.add(m);
          }
        }
      };

      if (cleatDir === 'full') {
        const shelfLabel = 'Prateleira Inferior Completa (c/ Recorte nos Pés)';
        const shelfDimLabel = `${dims.lowerShelfLength} × ${dims.lowerShelfDepth} × ${config.shelfThicknessMm} mm`;
        const centerSpanD = Math.max(0.05, legCrossL - 0.004);
        addShelfRectWithHoles(
          this.lowerShelfGroup,
          -shelfL / 2,
          shelfL / 2,
          -centerSpanD / 2,
          centerSpanD / 2,
          shelfT,
          handleHoles,
          'lower_shelf',
          shelfLabel,
          shelfDimLabel
        );

        const tabL = Math.max(0.1, dims.innerFrameL / 1000 - 2 * legW - 0.004);
        for (const zSign of [-1, 1]) {
          const tz0 = zSign > 0 ? centerSpanD / 2 : -shelfD / 2;
          const tz1 = zSign > 0 ? shelfD / 2 : -centerSpanD / 2;
          addShelfRectWithHoles(
            this.lowerShelfGroup,
            -tabL / 2,
            tabL / 2,
            tz0,
            tz1,
            shelfT,
            handleHoles,
            'lower_shelf',
            shelfLabel,
            shelfDimLabel
          );
        }
      } else {
        addShelfRectWithHoles(
          this.lowerShelfGroup,
          -shelfL / 2,
          shelfL / 2,
          -shelfD / 2,
          shelfD / 2,
          shelfT,
          handleHoles,
          'lower_shelf',
          'Prateleira Inferior Encaixável',
          `${dims.lowerShelfLength} × ${dims.lowerShelfDepth} × ${config.shelfThicknessMm} mm`
        );
      }

      // 4 Furos Ø 8 mm + Parafusos com Porca Borboleta para prender a prateleira nos 2 barrotes (ou barra central)
      const wingnutMat = new THREE.MeshStandardMaterial({
        color: 0xd4dbe4,
        metalness: 0.85,
        roughness: 0.25
      });
      const boltHoleMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.9,
        metalness: 0.1
      });
      const wingBoltX = shelfL * 0.28;
      const wingBoltZs = strCount === 2 ? [-strPairZ, strPairZ] : [0];
      for (const bx of [-wingBoltX, wingBoltX]) {
        for (const bz of wingBoltZs) {
          const hole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0045, 0.0045, shelfT + 0.001, 12),
            boltHoleMat
          );
          hole.position.set(bx, 0, bz);
          this.lowerShelfGroup.add(hole);

          // Parafuso atravessa a prateleira e o barrote (cabeça hexagonal em baixo + porca borboleta em cima)
          const studLen = shelfT + strH + 0.014;
          const stud = new THREE.Mesh(
            new THREE.CylinderGeometry(0.004, 0.004, studLen, 10),
            wingnutMat
          );
          stud.position.set(bx, strH / 2 - 0.001, bz);
          this.tagHardware(stud, 'hw_shelf_wingnuts');
          this.lowerShelfGroup.add(stud);

          // Arruela + cabeça hexagonal em baixo (sob o barrote, local +Y)
          const botWasher = new THREE.Mesh(
            new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14),
            wingnutMat
          );
          botWasher.position.set(bx, shelfT / 2 + strH + 0.001, bz);
          this.tagHardware(botWasher, 'hw_shelf_wingnuts');
          this.lowerShelfGroup.add(botWasher);

          const hexHead = new THREE.Mesh(
            new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6),
            wingnutMat
          );
          hexHead.position.set(bx, shelfT / 2 + strH + 0.005, bz);
          this.tagHardware(hexHead, 'hw_shelf_wingnuts');
          this.lowerShelfGroup.add(hexHead);

          // Arruela + porca borboleta em cima (sobre a prateleira aberta, local -Y)
          const topWasher = new THREE.Mesh(
            new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14),
            wingnutMat
          );
          topWasher.position.set(bx, -shelfT / 2 - 0.001, bz);
          this.tagHardware(topWasher, 'hw_shelf_wingnuts');
          this.lowerShelfGroup.add(topWasher);

          const nutBody = new THREE.Mesh(
            new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12),
            wingnutMat
          );
          nutBody.position.set(bx, -shelfT / 2 - 0.006, bz);
          this.tagHardware(nutBody, 'hw_shelf_wingnuts');
          this.lowerShelfGroup.add(nutBody);

          const wingBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.028, 0.009, 0.004),
            wingnutMat
          );
          wingBar.position.set(bx, -shelfT / 2 - 0.01, bz);
          this.tagHardware(wingBar, 'hw_shelf_wingnuts');
          this.lowerShelfGroup.add(wingBar);
        }
      }
      // 4 Furos Ø 8 mm + Parafusos c/ Cabeça Hexagonal em baixo e Porca Borboleta em cima p/ fixar a Serra Bosch GTS 254
      if (hasSawCutout) {
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const gx = sawCenterX + sx * 0.225;
            const gzWorld = sawCenterZ - 0.01 + sz * 0.215;
            // lowerShelfGroup gira 180° em X quando aberto: local Z = -world Z, local -Y = cima
            const gz = -gzWorld;

            const sHole = new THREE.Mesh(
              new THREE.CylinderGeometry(0.0045, 0.0045, shelfT + 0.001, 12),
              boltHoleMat
            );
            sHole.position.set(gx, 0, gz);
            this.lowerShelfGroup.add(sHole);

            const sStudLen = shelfT + 0.036;
            const sStud = new THREE.Mesh(
              new THREE.CylinderGeometry(0.004, 0.004, sStudLen, 10),
              wingnutMat
            );
            sStud.position.set(gx, -0.012, gz);
            this.tagHardware(sStud, 'hw_saw_bolts');
            this.lowerShelfGroup.add(sStud);

            const sBotWasher = new THREE.Mesh(
              new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14),
              wingnutMat
            );
            sBotWasher.position.set(gx, shelfT / 2 + 0.001, gz);
            this.tagHardware(sBotWasher, 'hw_saw_bolts');
            this.lowerShelfGroup.add(sBotWasher);

            const sHexHead = new THREE.Mesh(
              new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6),
              wingnutMat
            );
            sHexHead.position.set(gx, shelfT / 2 + 0.005, gz);
            this.tagHardware(sHexHead, 'hw_saw_bolts');
            this.lowerShelfGroup.add(sHexHead);

            const sTopWasher = new THREE.Mesh(
              new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14),
              wingnutMat
            );
            sTopWasher.position.set(gx, -shelfT / 2 - 0.024, gz);
            this.tagHardware(sTopWasher, 'hw_saw_bolts');
            this.lowerShelfGroup.add(sTopWasher);

            const sNutBody = new THREE.Mesh(
              new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12),
              wingnutMat
            );
            sNutBody.position.set(gx, -shelfT / 2 - 0.029, gz);
            this.tagHardware(sNutBody, 'hw_saw_bolts');
            this.lowerShelfGroup.add(sNutBody);

            const sWingBar = new THREE.Mesh(
              new THREE.BoxGeometry(0.028, 0.009, 0.004),
              wingnutMat
            );
            sWingBar.position.set(gx, -shelfT / 2 - 0.033, gz);
            this.tagHardware(sWingBar, 'hw_saw_bolts');
            this.lowerShelfGroup.add(sWingBar);
          }
        }
      }

      // 2 Furos Ø 8 mm na prateleira inferior para prender a base frontal rebaixada da caixa da Serra de Esquadria
      if (hasMiterCutout) {
        const pedT = shelfT;
        const rawHalfW = miterIsRot90 ? 0.17 : 0.25;
        const rawHalfD = miterIsRot90 ? 0.25 : 0.17;
        const pedCenterX = miterCenterX - Math.sin(miterRotRad) * 0.03;
        const pedCenterZ = miterCenterZ - Math.cos(miterRotRad) * 0.03;
        const minBoundX = -frameL / 2 + apronT;
        const maxBoundX = frameL / 2 - apronT;
        const minBoundZ = frameOffsetZ - (frameD / 2 - apronT);
        const maxBoundZ = frameOffsetZ + (frameD / 2 - apronT);
        let standX0 = Math.max(minBoundX, pedCenterX - rawHalfW);
        let standX1 = Math.min(maxBoundX, pedCenterX + rawHalfW);
        let standZ0 = Math.max(minBoundZ, pedCenterZ - rawHalfD);
        let standZ1 = Math.min(maxBoundZ, pedCenterZ + rawHalfD);
        if (miterOpenLeft || standX0 - minBoundX < 0.045) standX0 = minBoundX;
        if (miterOpenRight || maxBoundX - standX1 < 0.045) standX1 = maxBoundX;
        if (miterOpenBack || standZ0 - minBoundZ < 0.045) standZ0 = minBoundZ;
        if (miterOpenFront || maxBoundZ - standZ1 < 0.045) standZ1 = maxBoundZ;
        const pedW = standX1 - standX0;
        const pedD = standZ1 - standZ0;
        const boxW = miterIsRot90 ? pedD : pedW;
        const boxD = miterIsRot90 ? pedW : pedD;
        const backW = boxW - 2 * pedT;
        const bottomCleatD = Math.min(0.08, boxD * 0.25);
        const standCX = (standX0 + standX1) / 2;
        const standCZ = (standZ0 + standZ1) / 2;
        const maxLocalZOnShelf =
          miterRotDeg === 90
            ? shelfL / 2 - standCX
            : miterRotDeg === 270
              ? standCX + shelfL / 2
              : miterRotDeg === 180
                ? standCZ - (frameOffsetZ - shelfD / 2)
                : frameOffsetZ + shelfD / 2 - standCZ;
        const bottomCleatFrontZ = Math.max(
          -boxD / 2 + pedT + bottomCleatD,
          Math.min(boxD / 2, maxLocalZOnShelf - 0.008)
        );
        const bottomCleatZ = bottomCleatFrontZ - bottomCleatD / 2;
        const cosR = Math.cos(miterRotRad);
        const sinR = Math.sin(miterRotRad);
        if (backW > 0.08) {
          for (const bx of [-backW * 0.32, backW * 0.32]) {
            const wx = standCX + bx * cosR + bottomCleatZ * sinR;
            const wz = standCZ - bx * sinR + bottomCleatZ * cosR;
            const localX = wx;
            const localZ = -(wz - frameOffsetZ);
            if (Math.abs(localX) <= shelfL / 2 - 0.008 && Math.abs(localZ) <= shelfD / 2 - 0.008) {
              const mShelfHole = new THREE.Mesh(
                new THREE.CylinderGeometry(0.0045, 0.0045, shelfT + 0.001, 12),
                boltHoleMat
              );
              mShelfHole.position.set(localX, 0, localZ);
              this.lowerShelfGroup.add(mShelfHole);
            }
          }
        }
      }

      // 4 Furos Ø 8 mm + Parafusos com Porca Borboleta para prender a 2ª prateleira da base nos 2 sarrafos inferiores
      if (hasBottomShelf) {
        const bWingX = dims.innerFrameL / 2000 - legW / 2;
        const bWingZ = Math.max(0.05, legCrossL - 0.004) * 0.28;
        for (const bx of [-bWingX, bWingX]) {
          for (const bz of [-bWingZ, bWingZ]) {
            const bHole = new THREE.Mesh(
              new THREE.CylinderGeometry(0.0045, 0.0045, bShelfT + 0.001, 12),
              boltHoleMat
            );
            bHole.position.set(bx, 0, bz);
            this.bottomShelfGroup.add(bHole);

            const bStudLen = bShelfT + railH + 0.014;
            const bStud = new THREE.Mesh(
              new THREE.CylinderGeometry(0.004, 0.004, bStudLen, 10),
              wingnutMat
            );
            bStud.position.set(bx, railH / 2 - 0.001, bz);
            this.tagHardware(bStud, 'hw_shelf_wingnuts');
            this.bottomShelfGroup.add(bStud);

            const bBotWasher = new THREE.Mesh(
              new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14),
              wingnutMat
            );
            bBotWasher.position.set(bx, bShelfT / 2 + railH + 0.001, bz);
            this.tagHardware(bBotWasher, 'hw_shelf_wingnuts');
            this.bottomShelfGroup.add(bBotWasher);

            const bHexHead = new THREE.Mesh(
              new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6),
              wingnutMat
            );
            bHexHead.position.set(bx, bShelfT / 2 + railH + 0.005, bz);
            this.tagHardware(bHexHead, 'hw_shelf_wingnuts');
            this.bottomShelfGroup.add(bHexHead);

            const bTopWasher = new THREE.Mesh(
              new THREE.CylinderGeometry(0.009, 0.009, 0.002, 14),
              wingnutMat
            );
            bTopWasher.position.set(bx, -bShelfT / 2 - 0.001, bz);
            this.tagHardware(bTopWasher, 'hw_shelf_wingnuts');
            this.bottomShelfGroup.add(bTopWasher);

            const bNutBody = new THREE.Mesh(
              new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12),
              wingnutMat
            );
            bNutBody.position.set(bx, -bShelfT / 2 - 0.006, bz);
            this.tagHardware(bNutBody, 'hw_shelf_wingnuts');
            this.bottomShelfGroup.add(bNutBody);

            const bWingBar = new THREE.Mesh(
              new THREE.BoxGeometry(0.028, 0.009, 0.004),
              wingnutMat
            );
            bWingBar.position.set(bx, -bShelfT / 2 - 0.01, bz);
            this.tagHardware(bWingBar, 'hw_shelf_wingnuts');
            this.bottomShelfGroup.add(bWingBar);
          }
        }
      }

      // 2 Puxadores Classic 10 cm Cromados na face inferior da prateleira (deslocados de z = 0 para não colidir com a travessa central)
      const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.92,
        roughness: 0.16
      });
      // Puxadores com inclinação ergonômica de 15° (em V) para levantar supinando com conforto
      const addChromeShelfHandle = (targetGroup: THREE.Group, hx: number, thicknessM: number) => {
        const handleGroup = new THREE.Group();
        handleGroup.position.set(hx, -thicknessM / 2, handleZ);
        const supinationTilt = -Math.sign(hx || 1) * (15 * Math.PI / 180);
        handleGroup.rotation.y = Math.PI / 2 + supinationTilt;

        for (const hz of [-0.038, 0.038]) {
          const flange = new THREE.Mesh(
            new THREE.CylinderGeometry(0.014, 0.014, 0.004, 16),
            chromeMat
          );
          flange.position.set(0, -0.002, hz);
          handleGroup.add(flange);

          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.006, 0.008, 0.024, 12),
            chromeMat
          );
          post.position.set(0, -0.014, hz);
          handleGroup.add(post);
        }

        const grip = new THREE.Mesh(
          new THREE.BoxGeometry(0.014, 0.009, 0.098),
          chromeMat
        );
        grip.position.set(0, -0.029, 0);
        handleGroup.add(grip);

        this.tagHardware(handleGroup, 'hw_shelf_handles');
        targetGroup.add(handleGroup);
      };

      for (const hx of topHandles) {
        addChromeShelfHandle(this.lowerShelfGroup, hx, shelfT);
      }

      // 5b. 2ª PRATELEIRA NA BASE (Completa c/ Recorte nos Pés + Furos p/ tacos da superior + 2 Puxadores)
      if (hasBottomShelf) {
        const bLabel = 'Prateleira da Base Completa (c/ Recorte nos Pés)';
        const bDim = `${Math.round(bShelfL * 1000)} × ${Math.round(bShelfD * 1000)} × ${Math.round(bShelfT * 1000)} mm`;
        const bCenterSpanD = Math.max(0.05, legCrossL - 0.004);
        addShelfRectWithHoles(
          this.bottomShelfGroup,
          -bShelfL / 2,
          bShelfL / 2,
          -bCenterSpanD / 2,
          bCenterSpanD / 2,
          bShelfT,
          upperCleatHoles,
          'bottom_shelf',
          bLabel,
          bDim
        );

        const bTabL = Math.max(0.1, dims.innerFrameL / 1000 - 2 * legW - 0.004);
        for (const zSign of [-1, 1]) {
          const tz0 = zSign > 0 ? bCenterSpanD / 2 : -bShelfD / 2;
          const tz1 = zSign > 0 ? bShelfD / 2 : -bCenterSpanD / 2;
          addShelfRectWithHoles(
            this.bottomShelfGroup,
            -bTabL / 2,
            bTabL / 2,
            tz0,
            tz1,
            bShelfT,
            upperCleatHoles,
            'bottom_shelf',
            bLabel,
            bDim
          );
        }

        for (const hx of [-bottomHandleX, bottomHandleX]) {
          addChromeShelfHandle(this.bottomShelfGroup, hx, bShelfT);
        }
      }

      // 4 Fechos Rápidos Reguláveis GH-4001 (alça vermelha voltada para dentro da prateleira, sem colidir com o quadro/parede)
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
      const minLatchXMm = Math.ceil((dims.legW / 2 + 40) / 5) * 5;
      const hingeAbsXMm = dims.frameL / 2 - dims.apronT - dims.legW;
      const maxLatchXMm = Math.max(minLatchXMm, Math.floor((hingeAbsXMm - 60) / 5) * 5);
      const rawLatchMm = config.lowerShelfLatchOffsetMm ?? Math.round(config.tableLengthMm * 0.28);
      const latchOffsetM = Math.max(minLatchXMm, Math.min(maxLatchXMm, rawLatchMm)) / 1000;

      const addShelfClasp = (
        targetGroup: THREE.Group,
        targetDepthM: number,
        targetThickM: number,
        lx: number,
        zSign: number,
        catchPlaneHalfZ = frameD / 2
      ) => {
        const bodyZ = zSign * (targetDepthM / 2 - 0.022);
        const latchY = -targetThickM / 2 - 0.0015;
        const hookReach = Math.max(0.036, catchPlaneHalfZ - (targetDepthM / 2 - 0.022) - 0.002);
        const rodLen = Math.max(0.016, hookReach - 0.018);

        const base = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.003, 0.032), zincMat);
        base.position.set(lx, latchY, bodyZ);
        this.tagHardware(base, 'hw_shelf_latches');
        targetGroup.add(base);

        for (const ex of [-0.01, 0.01]) {
          const ear = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.011, 0.014), zincMat);
          ear.position.set(lx + ex, latchY - 0.006, bodyZ);
          this.tagHardware(ear, 'hw_shelf_latches');
          targetGroup.add(ear);
        }

        const barPivot = new THREE.Group();
        barPivot.position.set(lx, latchY - 0.008, bodyZ);
        barPivot.userData.zSign = zSign;
        barPivot.userData.shelfLayer = targetGroup === this.bottomShelfGroup ? 'bottom' : 'upper';

        const pivotPin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.004, 0.004, 0.026, 12),
          zincMat
        );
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

        const screwRod = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0025, 0.0025, rodLen, 10),
          zincMat
        );
        screwRod.rotation.x = Math.PI / 2;
        screwRod.position.set(0, 0, zSign * (rodLen / 2));
        hookPivot.add(screwRod);

        // Contraporca de regulagem zero-folga + pino-guia cônico lateral
        const lockNut = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0045, 0.0045, 0.005, 6),
          zincMat
        );
        lockNut.rotation.x = Math.PI / 2;
        lockNut.position.set(0, 0, zSign * Math.max(0.008, rodLen * 0.6));
        hookPivot.add(lockNut);

        const guidePin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.003, 0.004, 0.012, 10),
          zincMat
        );
        guidePin.position.set(lx + 0.022, latchY + 0.004, zSign * (targetDepthM / 2 - 0.008));
        this.tagHardware(guidePin, 'hw_shelf_latches');
        targetGroup.add(guidePin);

        for (const sx of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.024, 8), zincMat);
          leg.rotation.x = Math.PI / 2;
          leg.rotation.z = -sx * zSign * 0.45;
          leg.position.set(sx * 0.006, 0, zSign * (hookReach - 0.01));
          hookPivot.add(leg);
        }
        const hookFront = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0024, 0.0024, 0.022, 8),
          zincMat
        );
        hookFront.rotation.z = Math.PI / 2;
        hookFront.position.set(0, 0, zSign * hookReach);
        hookPivot.add(hookFront);

        this.tagHardware(barPivot, 'hw_shelf_latches');
        targetGroup.add(barPivot);
        this.shelfLatchBars.push(barPivot);
      };

      const bottomCornerLatchX = Math.max(
        0.1,
        (dims.innerFrameL / 1000 - 0.004) / 2 - legW / 2
      );
      const bCenterDepthM = Math.max(0.05, legCrossL - 0.004);

      for (const zSign of [-1, 1]) {
        for (const lx of [-latchOffsetM, latchOffsetM]) {
          addShelfClasp(this.lowerShelfGroup, shelfD, shelfT, lx, zSign);
        }
        if (hasBottomShelf) {
          for (const blx of [-bottomCornerLatchX, bottomCornerLatchX]) {
            addShelfClasp(
              this.bottomShelfGroup,
              bCenterDepthM,
              bShelfT,
              blx,
              zSign,
              frameD / 2 - apronT * 0.35
            );
          }
        }
      }
    }

    // 6. FIXAÇÃO NA PAREDE (Painel ou Faixas Traseiras + Barrote Inferior + Sarrafo Batente Frontal + 2 Calços + 2 Trincos)
    const lipAboveWallY = config.overhangMm / 1000;
    const backT = dims.backPanelThicknessMm / 1000;
    const lipT = backT * 2;
    const backL = dims.backPanelLengthMm / 1000;
    const backH = dims.backPanelHeightMm / 1000;
    const makeRoundedWallBottom = (
      w: number,
      h: number,
      d: number,
      radius = 0.025,
      holes?: Array<{ x: number; z: number; r: number }>
    ) => {
      const r = Math.min(radius, w * 0.45, h * 0.45);
      const g = this.createRoundedTopBoxGeometry(w, d, h, { bl: r, br: r }, holes);
      g.rotateX(Math.PI / 2);
      return g;
    };

    const ledgerBoltFracs = [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42];
    const topPanelBoltFracs = [-0.44, -0.15, 0.15, 0.44];
    const midPanelBoltFracs = [-0.44, 0, 0.44];
    const ledgerBoltY = wallY - wallLedgerH / 2;
    const topPanelBoltY = wallY + D + 0.112 - 0.045;
    const midPanelBoltY = wallY + D * 0.45;
    const wallHoleR = 0.006;

    if ((config.wallBackMode ?? 'full') === 'strips') {
      const bottomStripH = wallLedgerH + 0.12;
      const bottomStripCenterY = wallY - wallLedgerH + bottomStripH / 2;
      const bottomHoles = ledgerBoltFracs.map((f) => ({
        x: f * wallLedgerL,
        z: -(ledgerBoltY - bottomStripCenterY),
        r: wallHoleR
      }));
      const bottomStrip = new THREE.Mesh(
        makeRoundedWallBottom(backL, bottomStripH, backT, 0.025, bottomHoles),
        makeWoodMat(topTex)
      );
      bottomStrip.position.set(0, bottomStripCenterY, backT / 2);
      this.tagPart(
        bottomStrip,
        'wall_ledger_back_bottom',
        'Faixa Protetora de Parede (Inferior)',
        'Fixação na Parede',
        `${dims.backPanelLengthMm} × ${dims.wallLedgerH + 120} × ${dims.backPanelThicknessMm} mm`,
        config.topMaterial
      );
      this.wallMountGroup.add(bottomStrip);

      const topStripH = 0.22;
      const topStripCenterY = wallY + D + 0.112 - topStripH / 2;
      const topStripHoles = topPanelBoltFracs.map((f) => ({
        x: f * backL,
        z: -(topPanelBoltY - topStripCenterY),
        r: wallHoleR
      }));
      const topStrip = new THREE.Mesh(
        makeRoundedWallBottom(backL, topStripH, backT, 0.001, topStripHoles),
        makeWoodMat(topTex)
      );
      topStrip.position.set(0, topStripCenterY, backT / 2);
      this.tagPart(
        topStrip,
        'wall_ledger_back_top',
        'Faixa Protetora de Parede (Superior)',
        'Fixação na Parede',
        `${dims.backPanelLengthMm} × 220 × ${dims.backPanelThicknessMm} mm`,
        config.topMaterial
      );
      this.wallMountGroup.add(topStrip);

      // Organizador opcional entre a faixa inferior e a superior (Pegboard, French Cleat ou Placa Lisa)
      const orgMode = config.wallCenterOrganizer ?? 'none';
      const bottomTopY = wallY - wallLedgerH + bottomStripH;
      const topBotY = wallY + D + 0.112 - topStripH;
      const gapH = topBotY - bottomTopY - 0.02;
      const gapCenterY = (bottomTopY + topBotY) / 2;

      if (orgMode !== 'none' && gapH > 0.15) {
        if (orgMode === 'pegboard') {
          const pegT = Math.min(backT, 0.006);
          const pegMat = new THREE.MeshStandardMaterial({
            color: 0xcba678,
            roughness: 0.72,
            metalness: 0.04
          });
          const pegMesh = new THREE.Mesh(
            new THREE.BoxGeometry(backL, gapH, pegT),
            pegMat
          );
          pegMesh.position.set(0, gapCenterY, pegT / 2);
          this.tagPart(
            pegMesh,
            'wall_pegboard',
            'Pegboard Perfurado de Parede',
            'Fixação na Parede',
            `${dims.backPanelLengthMm} × ${Math.round(gapH * 1000)} × ${Math.round(pegT * 1000)} mm (furos Ø 6 mm / 32 mm)`,
            'Eucatex / MDF Perfurado'
          );
          this.wallMountGroup.add(pegMesh);

          // Grade de furos Ø 6 mm instanciada (alta performance em 1 draw call)
          const holeStep = 0.032;
          const cols = Math.max(1, Math.floor((backL - 0.06) / holeStep) + 1);
          const rows = Math.max(1, Math.floor((gapH - 0.06) / holeStep) + 1);
          const holeCount = cols * rows;
          const holeGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.001, 10);
          holeGeo.rotateX(Math.PI / 2);
          const holeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
          const holeInst = new THREE.InstancedMesh(holeGeo, holeMat, holeCount);
          const dummy = new THREE.Object3D();
          const startHX = -((cols - 1) * holeStep) / 2;
          const startHY = gapCenterY - ((rows - 1) * holeStep) / 2;
          let idx = 0;
          for (let c = 0; c < cols; c++) {
            for (let r = 0; r < rows; r++) {
              dummy.position.set(startHX + c * holeStep, startHY + r * holeStep, pegT + 0.0003);
              dummy.updateMatrix();
              holeInst.setMatrixAt(idx++, dummy.matrix);
            }
          }
          holeInst.instanceMatrix.needsUpdate = true;
          this.wallMountGroup.add(holeInst);
        } else if (orgMode === 'french_cleat') {
          const cleatH = 0.075;
          const cleatStep = 0.16;
          const cleatCount = Math.max(2, Math.floor((gapH - 0.04) / cleatStep) + 1);
          const cleatStartY = gapCenterY - ((cleatCount - 1) * cleatStep) / 2;
          for (let ci = 0; ci < cleatCount; ci++) {
            const cy = cleatStartY + ci * cleatStep;
            const cleatShape = new THREE.Shape();
            cleatShape.moveTo(0, -cleatH / 2);
            cleatShape.lineTo(backT, -cleatH / 2);
            cleatShape.lineTo(backT, cleatH / 2 - backT);
            cleatShape.lineTo(0, cleatH / 2);
            cleatShape.closePath();
            const cleatGeo = new THREE.ExtrudeGeometry(cleatShape, {
              depth: backL,
              bevelEnabled: false
            });
            cleatGeo.rotateY(Math.PI / 2);
            cleatGeo.translate(-backL / 2, 0, 0);
            const cleatMesh = new THREE.Mesh(cleatGeo, makeWoodMat(woodTexH));
            cleatMesh.position.set(0, cy, 0);
            this.tagPart(
              cleatMesh,
              'wall_french_cleat',
              'Régua French Cleat (Mão Amiga 45°)',
              'Fixação na Parede',
              `${dims.backPanelLengthMm} × ${Math.round(cleatH * 1000)} × ${dims.backPanelThicknessMm} mm`,
              config.topMaterial
            );
            this.wallMountGroup.add(cleatMesh);
          }
        } else if (orgMode === 'solid') {
          const solidMesh = new THREE.Mesh(
            new THREE.BoxGeometry(backL, gapH, backT),
            makeWoodMat(topTex)
          );
          solidMesh.position.set(0, gapCenterY, backT / 2);
          this.tagPart(
            solidMesh,
            'wall_center_panel',
            'Placa Organizadora Central (Parede)',
            'Fixação na Parede',
            `${dims.backPanelLengthMm} × ${Math.round(gapH * 1000)} × ${dims.backPanelThicknessMm} mm`,
            config.topMaterial
          );
          this.wallMountGroup.add(solidMesh);
        }
      }
    } else {
      const backCenterY = wallY - wallLedgerH + backH / 2;
      const backHoles = [
        ...topPanelBoltFracs.map((f) => ({ x: f * backL, z: -(topPanelBoltY - backCenterY), r: wallHoleR })),
        ...midPanelBoltFracs.map((f) => ({ x: f * backL, z: -(midPanelBoltY - backCenterY), r: wallHoleR })),
        ...ledgerBoltFracs.map((f) => ({ x: f * wallLedgerL, z: -(ledgerBoltY - backCenterY), r: wallHoleR }))
      ];
      const backPanel = new THREE.Mesh(
        makeRoundedWallBottom(backL, backH, backT, 0.025, backHoles),
        makeWoodMat(topTex)
      );
      backPanel.position.set(0, backCenterY, backT / 2);
      this.tagPart(
        backPanel,
        'wall_ledger_back',
        'Painel Protetor de Parede (Traseiro)',
        'Fixação na Parede',
        `${dims.backPanelLengthMm} × ${dims.backPanelHeightMm} × ${dims.backPanelThicknessMm} mm`,
        config.topMaterial
      );
      this.wallMountGroup.add(backPanel);
    }

    const ledgerHoles = ledgerBoltFracs.map((f) => ({
      x: f * wallLedgerL,
      z: 0,
      r: wallHoleR
    }));
    const ledgerMesh = new THREE.Mesh(
      makeRoundedWallBottom(wallLedgerL, wallLedgerH, wallLedgerT, 0.025, ledgerHoles),
      makeWoodMat(woodTexH)
    );
    ledgerMesh.position.set(0, wallY - wallLedgerH / 2, backT + wallLedgerT / 2);
    this.tagPart(
      ledgerMesh,
      'wall_ledger',
      'Barrote de Apoio Inferior de Parede',
      'Fixação na Parede',
      `${dims.wallLedgerLength} × ${dims.wallLedgerH} × ${dims.wallLedgerT} mm`,
      config.woodSpecies
    );
    this.registerExplode(ledgerMesh, 0, 0, 0.1);
    this.wallMountGroup.add(ledgerMesh);

    const lipH = wallLedgerH + lipAboveWallY;
    const lipBottomY = wallY - wallLedgerH;
    const lipTopY = wallY + lipAboveWallY;
    const lipRInner = Math.min(0.004, backT * 0.35, Math.max(0.002, lipAboveWallY * 0.25));
    const lipROuter = Math.min(0.014, backT - 0.002, Math.max(0.004, lipAboveWallY * 0.65));
    const lipDimLabel = `${dims.wallLedgerLength} × ${dims.wallLedgerH + config.overhangMm} × ${dims.backPanelThicknessMm} mm (×2 = ${dims.backPanelThicknessMm * 2} mm)`;
    for (let li = 0; li < 2; li++) {
      const rTop = li === 0 ? lipRInner : lipROuter;
      const bodyH = Math.max(0.03, lipH - rTop);
      const bodyCenterY = lipBottomY + bodyH / 2;
      const layerZ = backT + wallLedgerT + backT / 2 + li * backT;
      const layerExpZ = 0.18 + li * 0.08;
      const layerHoles = ledgerBoltFracs.map((f) => ({
        x: f * wallLedgerL,
        z: -(ledgerBoltY - bodyCenterY),
        r: wallHoleR
      }));

      const lipLayer = new THREE.Mesh(
        makeRoundedWallBottom(wallLedgerL, bodyH, backT, 0.025, layerHoles),
        makeWoodMat(topTex)
      );
      lipLayer.position.set(0, bodyCenterY, layerZ);
      this.tagPart(
        lipLayer,
        'wall_ledger_lip',
        'Sarrafo Batente Frontal (Parede)',
        'Fixação na Parede',
        lipDimLabel,
        config.topMaterial
      );
      this.registerExplode(lipLayer, 0, 0, layerExpZ);
      this.wallMountGroup.add(lipLayer);

      // Perfil superior assimétrico: R4 mm interno (trava no canal) / R14 mm externo (rampa de giro suave)
      const crownShape = new THREE.Shape();
      if (li === 0) {
        crownShape.moveTo(-backT / 2, 0);
        crownShape.lineTo(backT / 2, 0);
        crownShape.lineTo(backT / 2, rTop);
        crownShape.lineTo(-backT / 2 + rTop, rTop);
        crownShape.absarc(-backT / 2 + rTop, 0, rTop, Math.PI / 2, Math.PI, false);
      } else {
        crownShape.moveTo(-backT / 2, 0);
        crownShape.lineTo(backT / 2, 0);
        crownShape.absarc(backT / 2 - rTop, 0, rTop, 0, Math.PI / 2, false);
        crownShape.lineTo(-backT / 2, rTop);
        crownShape.closePath();
      }
      const crownGeom = new THREE.ExtrudeGeometry(crownShape, {
        depth: wallLedgerL,
        bevelEnabled: false,
        curveSegments: 14
      });
      crownGeom.translate(0, 0, -wallLedgerL / 2);
      crownGeom.rotateY(-Math.PI / 2);
      const crownMesh = new THREE.Mesh(crownGeom, makeWoodMat(topTex));
      crownMesh.position.set(0, lipTopY - rTop, layerZ);
      this.tagPart(
        crownMesh,
        'wall_ledger_lip',
        'Sarrafo Batente Frontal (Parede)',
        'Fixação na Parede',
        lipDimLabel,
        config.topMaterial
      );
      this.registerExplode(crownMesh, 0, 0, layerExpZ);
      this.wallMountGroup.add(crownMesh);
    }

    // Parafusos sextavados 10×100 mm + arruela + escariado + haste roscada na fixação na parede
    const wallChamferMat = new THREE.MeshStandardMaterial({
      color: 0x3b2818,
      roughness: 0.9,
      metalness: 0.05,
      side: THREE.DoubleSide
    });
    const addWallHexBolt = (bx: number, by: number, bzFront: number, radius = 0.0085, expZ = 0) => {
      // Escariado cônico na boca do furo
      const chamfer = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 1.45, 0.0055, 0.005, 16, 1, true),
        wallChamferMat
      );
      chamfer.rotation.x = Math.PI / 2;
      chamfer.position.set(bx, by, bzFront - 0.0025);
      if (expZ) this.registerExplode(chamfer, 0, 0, expZ);
      this.wallMountGroup.add(chamfer);

      // Haste roscada entrando na madeira e alvenaria
      const boltShaftLen = 0.095;
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0048, 0.0048, boltShaftLen, 12),
        hingeSteelMat
      );
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(bx, by, bzFront - boltShaftLen / 2);
      this.tagHardware(shaft, 'hw_wall_anchors');
      if (expZ) this.registerExplode(shaft, 0, 0, expZ);
      this.wallMountGroup.add(shaft);

      const washer = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 1.45, radius * 1.45, 0.0025, 16),
        hingeSteelMat
      );
      washer.rotation.x = Math.PI / 2;
      washer.position.set(bx, by, bzFront - 0.001);
      this.tagHardware(washer, 'hw_wall_anchors');
      if (expZ) this.registerExplode(washer, 0, 0, expZ);
      this.wallMountGroup.add(washer);

      const hexHead = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, 0.0065, 6),
        metalDarkMat
      );
      hexHead.rotation.x = Math.PI / 2;
      hexHead.position.set(bx, by, bzFront + 0.003);
      this.tagHardware(hexHead, 'hw_wall_anchors');
      if (expZ) this.registerExplode(hexHead, 0, 0, expZ);
      this.wallMountGroup.add(hexHead);
    };

    // 6 chumbadores/parafusos ao longo do barrote de apoio inferior (atravessando o batente frontal)
    const lipFrontZ = backT + wallLedgerT + lipT;
    for (const frac of ledgerBoltFracs) {
      addWallHexBolt(frac * wallLedgerL, ledgerBoltY, lipFrontZ, 0.0085, 0.26);
    }

    // Parafusos de fixação do painel traseiro / faixa superior na alvenaria
    for (const frac of topPanelBoltFracs) {
      addWallHexBolt(frac * backL, topPanelBoltY, backT, 0.0065);
    }
    if ((config.wallBackMode ?? 'full') === 'full') {
      for (const frac of midPanelBoltFracs) {
        addWallHexBolt(frac * backL, midPanelBoltY, backT, 0.0065);
      }
    }

    // 2 Trincos Ferrolho (travando para baixo dentro dos furos da longarina do quadro)
    const foldedTopEdgeY = wallY + D;
    const latchPlateMat = new THREE.MeshStandardMaterial({
      color: 0xd4dbe4,
      metalness: 0.85,
      roughness: 0.25
    });
    const latchBoltMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.9,
      roughness: 0.2
    });

    for (const lx of [-wallLatchOffsetM, wallLatchOffsetM]) {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(railH, 0.11, railT),
        makeWoodMat(woodTexH)
      );
      block.position.set(lx, foldedTopEdgeY + 0.057, backT + railT / 2);
      this.tagPart(
        block,
        'wall_latch_block',
        'Calço de Madeira do Trinco',
        'Fixação na Parede',
        `110 × ${dims.railH} × ${dims.railT} mm`,
        config.woodSpecies
      );
      this.registerExplode(block, 0, 0.08, 0.1);
      this.wallMountGroup.add(block);

      // Base fixa do Trinco Ferrolho na face frontal do calço (apontando para baixo)
      const latchZ = backT + railT + 0.002;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.095, 0.003), latchPlateMat);
      plate.position.set(lx, foldedTopEdgeY + 0.057, latchZ);
      this.tagHardware(plate, 'hw_latches');
      this.registerExplode(plate, 0, 0.08, 0.14);
      this.wallMountGroup.add(plate);

      // Guia cilíndrica fixa do ferrolho
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0065, 0.0065, 0.052, 12),
        latchPlateMat
      );
      sleeve.position.set(lx, foldedTopEdgeY + 0.038, latchZ + 0.0055);
      this.tagHardware(sleeve, 'hw_latches');
      this.registerExplode(sleeve, 0, 0.08, 0.14);
      this.wallMountGroup.add(sleeve);

      // Pino ferrolho móvel longo: entra 25 mm dentro do furo da longarina e sobe ao abrir
      const boltGroup = new THREE.Group();
      const boltLen = 0.115 + ovM;
      const tipClosedY = foldedTopEdgeY - ovM - 0.025;
      const boltBaseY = tipClosedY + boltLen / 2;
      boltGroup.position.set(lx, boltBaseY, latchZ + 0.0055);
      boltGroup.userData.baseY = boltBaseY;
      boltGroup.userData.baseZ = latchZ + 0.0055;
      boltGroup.userData.liftDistance = ovM + 0.035;

      const boltRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, boltLen, 12),
        latchBoltMat
      );
      boltRod.position.set(0, 0, 0);
      boltGroup.add(boltRod);

      const boltHandle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 0.024, 10),
        latchBoltMat
      );
      boltHandle.rotation.x = Math.PI / 2;
      boltHandle.position.set(0, boltLen / 2 - 0.032, 0.011);
      boltGroup.add(boltHandle);

      this.tagHardware(boltGroup, 'hw_latches');
      this.wallMountGroup.add(boltGroup);
      this.latchLevers.push(boltGroup);
    }

    // Reposiciona silhueta humana proporcional ao comprimento
    this.humanGroup.position.set(L / 2 + 0.52, 0, D * 0.55 + 0.35);

    this.applyAnimationAndTransforms();
    this.rebuildDimensions();
    if (this.stressMap) {
      this.applyStressMap();
    }
    this.applyHighlights();
  }

  private rebuildDimensions() {
    if (this.dimsGroup) {
      this.scene.remove(this.dimsGroup);
      this.clearGroup(this.dimsGroup);
      this.dimsGroup = null;
    }
    if (!this.model || !this.showDimensions) return;
    this.lastDimLiftY = this.currentFlipLiftY;
    this.dimsGroup = buildDimensionsGroup(
      this.model,
      this.animationProgress < 0.5,
      this.currentFlipLiftY
    );
    this.scene.add(this.dimsGroup);
  }

  private applyAnimationAndTransforms() {
    if (!this.model) return;
    const { config, dims } = this.model;
    const t = clamp01(this.animationProgress);

    const D = config.tableDepthMm / 1000;
    const H = config.workingHeightMm / 1000;
    const effTopT = dims.effectiveTopT / 1000;
    const apronT = dims.apronT / 1000;
    const apronH = dims.apronH / 1000;
    const legFrameD = dims.legFrameDepth / 1000;
    const legD = dims.legD / 1000;
    const strT = dims.strT / 1000;
    const strH = dims.strH / 1000;
    const wallY = dims.wallLedgerHeightMm / 1000;

    // 1. Abertura dos quadros de pernas (aguarda abertura das travas + retirada sequencial da(s) prateleira(s))
    const legOpenStart = config.includeLowerShelf
      ? config.includeBottomShelf
        ? 0.21
        : 0.14
      : 0;
    const legOpenSpan = config.includeLowerShelf ? (config.includeBottomShelf ? 0.15 : 0.22) : 0.3;
    const legOpen = smoothstep((t - legOpenStart) / legOpenSpan);
    const foldAngle = (1 - legOpen) * (Math.PI / 2);
    this.leftLegPivot.rotation.z = foldAngle;
    this.rightLegPivot.rotation.z = -foldAngle;

    // 2. Travessa longitudinal central: guardada em cima do quadro -> encaixada nas cavas centrais (t: 0.30 -> 0.55)
    const strProg = smoothstep((t - 0.3) / 0.25);
    const frameD = dims.frameD / 1000;
    const frameOffsetZ = config.overhangMode === 'back_only' ? (config.overhangMm / 1000) / 2 : 0;
    const deployedStrY = -(H - effTopT) + config.stretcherHeightFromFloorMm / 1000;

    // Posição guardada: centralizada sobre a longarina superior do quadro estrutural, sem encostar no tampo/trinco
    const stowedY = -Math.max(apronH / 2, strH / 2 + 0.015);
    const stowedZ = frameOffsetZ + frameD / 2 + strT / 2 + 0.002;
    const hoverAboveNotchY = deployedStrY + strH * 0.85;

    if (strProg <= 0.72) {
      // Fase A: sai de cima do quadro em arco para fora (-localY) até alinhar sobre as cavas
      const u = smoothstep(strProg / 0.72);
      const arcOutY = -Math.sin(u * Math.PI) * 0.16;
      this.centralStretcherMesh.position.set(
        0,
        lerp(stowedY, hoverAboveNotchY, u) + arcOutY,
        lerp(stowedZ, frameOffsetZ, u)
      );
      for (const bar of this.centralStretcherMesh.children) {
        const targetZ = typeof bar.userData.targetZ === 'number' ? bar.userData.targetZ : 0;
        const stowedExtraZ =
          typeof bar.userData.stowedExtraZ === 'number' ? bar.userData.stowedExtraZ : 0;
        bar.position.z = lerp(stowedExtraZ, targetZ, u);
      }
    } else {
      // Fase B: desce reto no eixo Y encaixando nas cavas meia-madeira
      const u = smoothstep((strProg - 0.72) / 0.28);
      this.centralStretcherMesh.position.set(
        0,
        lerp(hoverAboveNotchY, deployedStrY, u),
        frameOffsetZ
      );
      for (const bar of this.centralStretcherMesh.children) {
        const targetZ = typeof bar.userData.targetZ === 'number' ? bar.userData.targetZ : 0;
        bar.position.z = targetZ;
      }
    }

    // 3. Trincos ferrolho de parede abrem (sobem) antes de tombar (t: 0.50 -> 0.62)
    const latchOpen = smoothstep((t - 0.5) / 0.12);
    for (const lever of this.latchLevers) {
      const baseY = typeof lever.userData.baseY === 'number' ? lever.userData.baseY : lever.position.y;
      const liftDist =
        typeof lever.userData.liftDistance === 'number' ? lever.userData.liftDistance : 0.055;
      lever.position.y = baseY + latchOpen * liftDist;
    }

    // 4. Tombamento em curva apoiado sobre o topo do barrote (t: 0.55 -> 0.78) + rolagem para frente (t: 0.78 -> 0.84)
    const tiltProg = smoothstep((t - 0.55) / 0.23);
    const rollProg = smoothstep((t - 0.78) / 0.06);
    // Com rodízios retráteis: ficam dobrados na parede (0°), descem durante o tombamento (55% -> 72%) para tocar o chão sobre os rodízios alinhados ao barrote, e recolhem no final (95% -> 100%)
    const flipDeployU = config.flipCasters
      ? smoothstep((t - 0.55) / 0.17) * (1 - smoothstep((t - 0.95) / 0.05))
      : 0;
    const flipLiftMax = config.flipCasters ? dims.casterHeightMm / 1000 + dims.legD / 1000 - 0.002 : 0;

    const pose = computeBenchTiltPose({
      D,
      H: H + flipLiftMax * (1 - smoothstep((t - 0.95) / 0.05)),
      effTopT,
      apronT: dims.wallLedgerT / 1000,
      apronH: dims.wallLedgerH / 1000,
      lipT: (dims.backPanelThicknessMm * 2) / 1000,
      backT: dims.backPanelThicknessMm / 1000,
      ov: config.overhangMm / 1000,
      legFrameD,
      legD,
      wallY,
      tiltProg,
      rollProg
    });

    this.benchRoot.rotation.x = pose.theta;
    for (const fc of this.flipCasterPivots) {
      fc.pivot.rotation.z = fc.inwardDir * Math.PI * flipDeployU;
    }
    this.currentFlipLiftY = flipLiftMax * flipDeployU;
    const flipDropY = config.flipCasters ? flipLiftMax * (1 - flipDeployU) * rollProg : 0;
    this.benchRoot.position.set(0, pose.benchY - flipDropY, pose.benchZ);

    // 4b. Parafusar os parafusos Pocket Hole que fixam o tampo ao quadro (t: 0.785 -> 0.84)
    const screwProg = smoothstep((t - 0.785) / 0.055);
    for (const sc of this.topPocketScrews) {
      sc.mesh.position.copy(sc.basePos).addScaledVector(sc.retractOffset, 1 - screwProg);
      sc.mesh.rotation.y = (1 - screwProg) * Math.PI * 10;
    }

    // 5. Prateleira inferior opcional: guardada na parte inferior quando fechada (t = 0) e encaixada sobre a travessa (t = 1)
    if (config.includeLowerShelf) {
      const hasBottomShelf = Boolean(config.includeBottomShelf);
      // Fechos rápidos GH-4001: abrem antes da retirada de cada prateleira e ficam fechados no restante do tempo
      const upperPulseEnd = hasBottomShelf ? 0.035 : 0.045;
      const upperLatchPulse =
        t <= upperPulseEnd ? Math.sin(smoothstep(t / upperPulseEnd) * Math.PI) : 0;
      const bottomLatchPulse =
        hasBottomShelf && t >= 0.10 && t <= 0.135
          ? Math.sin(smoothstep((t - 0.10) / 0.035) * Math.PI)
          : 0;

      for (const bar of this.shelfLatchBars) {
        const zSign = typeof bar.userData.zSign === 'number' ? bar.userData.zSign : 1;
        const pulse = bar.userData.shelfLayer === 'bottom' ? bottomLatchPulse : upperLatchPulse;
        const handleAngle = -zSign * pulse * (Math.PI * 0.32);
        bar.rotation.x = handleAngle;
        const hookPivot = bar.userData.hookPivot as THREE.Object3D | undefined;
        if (hookPivot) {
          hookPivot.rotation.x = -handleAngle + zSign * pulse * 0.25;
        }
      }

      const shelfT = config.shelfThicknessMm / 1000;
      const shelfDir = config.lowerShelfCleatDirection ?? 'transversal';
      const legW = dims.legW / 1000;
      const flipExtraY = config.flipCasters ? legW + 0.004 : 0;
      const bShelfT = (config.bottomShelfThicknessMm ?? config.shelfThicknessMm) / 1000;
      const stowGap = 0.004; // 4 mm de folga entre os itens guardados
      const bottomOffset = hasBottomShelf ? bShelfT + stowGap : 0;

      // Quando há 2ª prateleira, ela fica encostada nas pernas/barrote dobrado (1ª a entrar ao fechar) e a superior logo por fora (última a entrar ao fechar)
      const minClearOuterY = hasBottomShelf
        ? 0.004 + legW + flipExtraY + bottomOffset + shelfT + stowGap
        : shelfDir === 'transversal'
          ? shelfT + strH + stowGap
          : 0.004 + legW + flipExtraY + shelfT + stowGap;
      const stowedOuterY = Math.max(apronH, minClearOuterY);
      const stowedShelfY = -(stowedOuterY - shelfT / 2);
      const clearLegsY = stowedShelfY - 0.32;
      const frameL = dims.frameL / 1000;
      const targetShelfY = deployedStrY + strH / 2 + shelfT / 2;

      const hasEquip = Boolean(config.includeTableSaw || config.includeRouterTable || config.includeMiterSaw);
      const hasFlip = Boolean(config.flipCasters);
      const bottomEnterStart = 0.84;
      const bottomEnterEnd = hasFlip ? 0.88 : 0.90;
      const shelfStart = hasBottomShelf ? bottomEnterEnd : 0.84;
      const shelfEnd = hasEquip ? (hasFlip ? 0.915 : 0.95) : hasFlip ? 0.95 : 1.0;
      const shelfSpan = Math.max(0.02, shelfEnd - shelfStart);
      const topRemoveStart = hasBottomShelf ? 0.035 : 0.045;
      const topRemoveEnd = hasBottomShelf ? 0.105 : 0.14;

      if (t <= topRemoveEnd) {
        // 1ª a sair da parede: Prateleira superior (externa)
        this.lowerShelfGroup.visible = this.groupVisibility.lowerShelf;
        const u = smoothstep((t - topRemoveStart) / (topRemoveEnd - topRemoveStart));
        this.lowerShelfGroup.rotation.set(0, 0, 0);
        this.lowerShelfGroup.position.set(
          0,
          lerp(stowedShelfY, clearLegsY, u),
          Math.sin(u * Math.PI * 0.5) * 0.24
        );
      } else if (t < shelfStart) {
        this.lowerShelfGroup.visible = false;
      } else {
        // Entra 2º na bancada (t: shelfStart -> shelfEnd) e sai 1º ao fechar
        this.lowerShelfGroup.visible = this.groupVisibility.lowerShelf;
        this.lowerShelfGroup.rotation.set(Math.PI, 0, 0);
        const u = smoothstep((t - shelfStart) / shelfSpan);
        const slideU = smoothstep(u / 0.72);
        const dropU = smoothstep((u - 0.62) / 0.38);
        const dir = config.lowerShelfCleatDirection ?? 'transversal';

        if (dir === 'longitudinal') {
          this.lowerShelfGroup.position.set(
            (1 - slideU) * (frameL * 0.45),
            lerp(targetShelfY + 0.05, targetShelfY, dropU),
            frameOffsetZ
          );
        } else if (dir === 'full') {
          const availV = Math.max(0.02, -apronH - 0.015 - (targetShelfY + 0.015));
          const halfShelfL = Math.max(0.2, dims.lowerShelfLength / 2000);
          const maxTiltSin = Math.min(0.42, availV / 2 / halfShelfL);
          const tiltZ = (1 - smoothstep((u - 0.55) / 0.3)) * Math.asin(maxTiltSin);
          const entryCenterY = targetShelfY + 0.015 + availV / 2;
          const settleY = lerp(entryCenterY, targetShelfY, smoothstep((u - 0.58) / 0.42));
          this.lowerShelfGroup.rotation.set(Math.PI, 0, tiltZ);
          this.lowerShelfGroup.position.set(
            0,
            settleY,
            frameOffsetZ + (1 - slideU) * (frameD * 0.65)
          );
        } else {
          this.lowerShelfGroup.position.set(
            0,
            lerp(targetShelfY + 0.05, targetShelfY, dropU),
            frameOffsetZ + (1 - slideU) * (frameD * 0.65)
          );
        }
      }

      // 5a. 2ª Prateleira na Base (guardada por dentro: sai 2º da parede t: 0.135 -> 0.21; entra 1º na bancada t: 0.84 -> 0.88/0.90)
      if (hasBottomShelf) {
        const woodLegL = dims.woodLegLength / 1000;
        const baseCasterOffsetMm = config.flipCasters ? 0 : dims.casterHeightMm;
        const bShelfTMm = config.bottomShelfThicknessMm ?? config.shelfThicknessMm;
        const minBottomHMm = Math.ceil((baseCasterOffsetMm + dims.railH + 5) / 5) * 5;
        const maxBottomHMm = Math.max(
          minBottomHMm,
          Math.floor(
            (config.stretcherHeightFromFloorMm - dims.strH / 2 - bShelfTMm - 20) / 5
          ) * 5
        );
        const effectiveBottomHMm = Math.min(
          maxBottomHMm,
          Math.max(minBottomHMm, config.bottomShelfHeightFromFloorMm ?? minBottomHMm)
        );
        const offsetAboveLegBottomM = (effectiveBottomHMm - baseCasterOffsetMm) / 1000;
        const stowedBottomOuterY = stowedOuterY - shelfT - stowGap;
        const stowedBottomShelfY = -(stowedBottomOuterY - bShelfT / 2);
        const clearBottomY = stowedBottomShelfY - 0.34;
        const targetBottomShelfY = -0.004 - woodLegL + offsetAboveLegBottomM + bShelfT / 2;

        if (t <= 0.21) {
          this.bottomShelfGroup.visible = this.groupVisibility.lowerShelf;
          const u = smoothstep((t - 0.135) / 0.075);
          this.bottomShelfGroup.rotation.set(0, 0, 0);
          this.bottomShelfGroup.position.set(
            0,
            lerp(stowedBottomShelfY, clearBottomY, u),
            Math.sin(u * Math.PI * 0.5) * 0.24
          );
        } else if (t < bottomEnterStart) {
          this.bottomShelfGroup.visible = false;
        } else {
          this.bottomShelfGroup.visible = this.groupVisibility.lowerShelf;
          const bottomSpan = Math.max(0.02, bottomEnterEnd - bottomEnterStart);
          const u = smoothstep((t - bottomEnterStart) / bottomSpan);
          const slideU = smoothstep(u / 0.72);
          const availV = Math.max(0.02, deployedStrY - strH / 2 - 0.015 - (targetBottomShelfY + 0.015));
          const halfB = Math.max(0.2, dims.innerFrameL / 2000);
          const maxTiltSin = Math.min(0.42, availV / 2 / halfB);
          const tiltZ = (1 - smoothstep((u - 0.55) / 0.3)) * Math.asin(maxTiltSin);
          const entryCenterY = targetBottomShelfY + 0.015 + availV / 2;
          const settleY = lerp(entryCenterY, targetBottomShelfY, smoothstep((u - 0.58) / 0.42));
          this.bottomShelfGroup.rotation.set(Math.PI, 0, tiltZ);
          this.bottomShelfGroup.position.set(
            0,
            settleY,
            frameOffsetZ + (1 - slideU) * (frameD * 0.65)
          );
        }
      }
    }

    // 5b. Serra de Bancada Bosch GTS 254 embutida (encaixa por cima somente após as prateleiras estarem no lugar)
    if (config.includeTableSaw) {
      const hasFlip = Boolean(config.flipCasters);
      const sawStart = config.includeLowerShelf
        ? hasFlip
          ? config.includeBottomShelf
            ? 0.915
            : 0.90
          : config.includeBottomShelf
            ? 0.95
            : 0.92
        : 0.84;
      const sawEnd = hasFlip ? 0.95 : 1.0;
      const sawSpan = Math.max(0.02, sawEnd - sawStart);
      if (t < sawStart) {
        this.tableSawGroup.visible = false;
      } else {
        this.tableSawGroup.visible = this.groupVisibility.tableSaw;
        const u = smoothstep((t - sawStart) / sawSpan);
        this.tableSawGroup.position.set(0, (1 - u) * 0.22, 0);
      }
    }

    // 5c. Tupia Makita RT0700CX3 com elevador (encaixa por cima no rebaixo quando em uso)
    if (config.includeRouterTable) {
      const hasFlip = Boolean(config.flipCasters);
      const routerStart = config.includeLowerShelf
        ? hasFlip
          ? config.includeBottomShelf
            ? 0.915
            : 0.90
          : config.includeBottomShelf
            ? 0.95
            : 0.92
        : 0.84;
      const routerEnd = hasFlip ? 0.95 : 1.0;
      const routerSpan = Math.max(0.02, routerEnd - routerStart);
      if (t < routerStart) {
        this.routerGroup.visible = false;
      } else {
        this.routerGroup.visible = this.groupVisibility.router;
        const u = smoothstep((t - routerStart) / routerSpan);
        this.routerGroup.position.set(0, (1 - u) * 0.16, 0);
      }
    }

    // 5d. Serra de Esquadria Telescópica Bosch 254 mm (apoiada sobre o tampo quando aberta)
    if (config.includeMiterSaw) {
      const hasFlip = Boolean(config.flipCasters);
      const miterStart = config.includeLowerShelf
        ? hasFlip
          ? config.includeBottomShelf
            ? 0.915
            : 0.90
          : config.includeBottomShelf
            ? 0.95
            : 0.92
        : 0.84;
      const miterEnd = hasFlip ? 0.95 : 1.0;
      const miterSpan = Math.max(0.02, miterEnd - miterStart);
      if (t < miterStart) {
        this.miterSawGroup.visible = false;
      } else {
        this.miterSawGroup.visible = this.groupVisibility.miterSaw;
        const u = smoothstep((t - miterStart) / miterSpan);
        this.miterSawGroup.position.set(0, (1 - u) * 0.24, 0);
      }
    }

    // Aplica visibilidade manual dos grupos estruturais
    this.topGroup.visible = this.groupVisibility.top;
    this.apronGroup.visible = this.groupVisibility.apron;
    this.leftLegPivot.visible = this.groupVisibility.leftLeg;
    this.rightLegPivot.visible = this.groupVisibility.rightLeg;
    this.centralStretcherMesh.visible = this.groupVisibility.stretchers;
    this.wallMountGroup.visible = this.groupVisibility.wallMount;

    // 6. Vista Explodida (desloca todos os módulos e peças internas para inspeção completa de encaixes)
    const exp = this.exploded ? 1 : 0;
    for (const item of this.explodedItems) {
      item.obj.position.copy(item.basePos).addScaledVector(item.offset, exp);
    }
    const hingeAbsX = (dims.frameL / 2 - dims.apronT - dims.legW) / 1000;
    this.topGroup.position.y = exp * 0.28;
    this.leftLegPivot.position.x = -hingeAbsX - exp * 0.22;
    this.rightLegPivot.position.x = +hingeAbsX + exp * 0.22;
    // Mantém cada dobradiça superior inteira (aba móvel acompanhando pino e aba fixa na vista explodida)
    for (const leaf of this.legMovingHingeLeaves) {
      const dxWorld = -leaf.xSign * exp * 0.22;
      const rotZ = leaf.pivot.rotation.z;
      const cosZ = Math.cos(rotZ);
      const sinZ = Math.sin(rotZ);
      leaf.mesh.position.set(
        leaf.basePos.x + dxWorld * cosZ,
        leaf.basePos.y - dxWorld * sinZ,
        leaf.basePos.z
      );
    }
    for (const lever of this.latchLevers) {
      const baseZ = typeof lever.userData.baseZ === 'number' ? lever.userData.baseZ : lever.position.z;
      lever.position.z = baseZ + exp * 0.14;
      if (exp > 0) lever.position.y += 0.08;
    }
    if (exp > 0) {
      this.centralStretcherMesh.position.y += 0.14;
      this.lowerShelfGroup.position.y += 0.1;
      this.lowerShelfGroup.position.z += 0.16;
      this.bottomShelfGroup.position.y -= 0.08;
      this.bottomShelfGroup.position.z += 0.22;
      if (config.includeTableSaw) this.tableSawGroup.position.y += 0.34;
      if (config.includeRouterTable) this.routerGroup.position.y += 0.3;
      if (config.includeMiterSaw) this.miterSawGroup.position.y += 0.34;
    }
  }

  public setAnimationProgress(progress: number) {
    const prevFolded = this.animationProgress < 0.5;
    this.animationProgress = clamp01(progress);
    this.applyAnimationAndTransforms();
    if (
      prevFolded !== (this.animationProgress < 0.5) ||
      Math.abs(this.currentFlipLiftY - this.lastDimLiftY) > 0.001
    ) {
      this.rebuildDimensions();
    }
  }

  public setExploded(exploded: boolean) {
    this.exploded = exploded;
    this.applyAnimationAndTransforms();
  }

  public setXrayTop(xray: boolean) {
    this.xrayTop = xray;
    for (const mat of this.topMaterials) {
      mat.transparent = xray;
      mat.opacity = xray ? 0.32 : 1.0;
      mat.needsUpdate = true;
    }
  }

  public setShowWallAndFloor(show: boolean) {
    this.showWallAndFloor = show;
    this.envGroup.visible = show;
  }

  public setShowHuman(show: boolean) {
    this.showHuman = show;
    this.humanGroup.visible = show;
  }

  public setShowDimensions(show: boolean) {
    this.showDimensions = show;
    this.rebuildDimensions();
  }

  public setStressMap(enabled: boolean) {
    if (this.stressMap === enabled) return;
    this.stressMap = enabled;
    this.applyStressMap();
    this.applyHighlights();
  }

  private applyStressMap() {
    for (const mesh of this.selectableMeshes) {
      if (!mesh.userData.origMaterial) {
        mesh.userData.origMaterial = mesh.material;
      }
      if (this.stressMap) {
        if (!mesh.userData.stressMaterial && this.model) {
          const pk = (mesh.userData.partKey as string) || '';
          mesh.userData.stressMaterial = createStressHeatmapMaterial(mesh, pk, this.model);
        }
        if (mesh.userData.stressMaterial) {
          mesh.material = mesh.userData.stressMaterial;
        }
      } else if (mesh.userData.origMaterial) {
        mesh.material = mesh.userData.origMaterial;
      }
    }
  }

  public setGroupVisibility(vis: WorkbenchGroupVisibility) {
    this.groupVisibility = { ...vis };
    this.applyAnimationAndTransforms();
  }

  public setTheme(isLight: boolean) {
    if (this.isLightTheme === isLight) return;
    this.isLightTheme = isLight;
    this.scene.background = new THREE.Color(isLight ? '#e8eef5' : '#0f141c');
    this.ambientLight.intensity = isLight ? 0.72 : 0.55;
    this.keyLight.intensity = isLight ? 1.45 : 1.35;
    this.buildEnvironment();
    this.envGroup.visible = this.showWallAndFloor;
  }

  public setSelectedPart(key: string | null) {
    this.selectedPartKey = key;
    this.applyHighlights();
  }

  private applyHighlights() {
    for (const mesh of this.selectableMeshes) {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (!mat?.emissive) continue;
      const pk = mesh.userData.partKey as string;
      if (this.selectedPartKey && pk === this.selectedPartKey) {
        mat.emissive.setHex(0x0284c7);
        mat.emissiveIntensity = 0.55;
      } else if (this.hoveredPartKey && pk === this.hoveredPartKey) {
        mat.emissive.setHex(0xf59e0b);
        mat.emissiveIntensity = 0.32;
      } else {
        const orig = this.originalEmissive.get(mesh);
        mat.emissive.copy(orig ?? new THREE.Color(0x000000));
        mat.emissiveIntensity = 0;
      }
    }
  }

  public setCameraPreset(preset: CameraPreset) {
    const center = new THREE.Vector3(0, 0.72, this.animationProgress < 0.5 ? 0.25 : 0.72);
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

    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos,
      startTarget: this.controls.target.clone(),
      endTarget: center,
      startTime: performance.now(),
      durationMs: 420
    };
  }

  private isObjectVisible(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  private raycastPointer(e: PointerEvent): THREE.Mesh | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.selectableMeshes, false);
    const visibleHit = hits.find((h) => this.isObjectVisible(h.object));
    return visibleHit ? (visibleHit.object as THREE.Mesh) : null;
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (this.ruler.isActive) {
      if (this.hoveredPartKey !== null) {
        this.hoveredPartKey = null;
        this.applyHighlights();
      }
      this.callbacks.onHoverPart?.(null);
      this.ruler.handleMouseMove(e.clientX, e.clientY, e.shiftKey);
      return;
    }

    const hit = this.raycastPointer(e);
    if (hit && hit.userData.partKey) {
      const key = hit.userData.partKey as string;
      if (this.hoveredPartKey !== key) {
        this.hoveredPartKey = key;
        this.applyHighlights();
      }
      this.renderer.domElement.style.cursor = 'pointer';
      this.callbacks.onHoverPart?.({
        key,
        label: hit.userData.label,
        module: hit.userData.module,
        dimensions: hit.userData.dimensions,
        material: hit.userData.material,
        weightLabel: hit.userData.weightLabel,
        machiningNote:
          this.stressMap && key !== 'hw_wall_anchors'
            ? getStressSummaryForPart(key)
            : hit.userData.machiningNote,
        screenX: e.clientX,
        screenY: e.clientY
      });
    } else {
      if (this.hoveredPartKey !== null) {
        this.hoveredPartKey = null;
        this.applyHighlights();
      }
      this.renderer.domElement.style.cursor = 'grab';
      this.callbacks.onHoverPart?.(null);
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 5) return; // foi arrasto de órbita
    if (this.ruler.isActive) {
      this.ruler.handleClick(e.clientX, e.clientY, e.shiftKey);
      return;
    }
    const hit = this.raycastPointer(e);
    const key = hit?.userData.partKey ?? null;
    this.callbacks.onSelectPart?.(key);
  };

  private handlePointerLeave = () => {
    if (this.ruler.isActive) {
      this.ruler.handleMouseLeave();
    }
    if (this.hoveredPartKey !== null) {
      this.hoveredPartKey = null;
      this.applyHighlights();
    }
    this.callbacks.onHoverPart?.(null);
  };

  public resize() {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private animate = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    if (this.camAnim) {
      const elapsed = performance.now() - this.camAnim.startTime;
      const u = smoothstep(elapsed / this.camAnim.durationMs);
      this.camera.position.lerpVectors(this.camAnim.startPos, this.camAnim.endPos, u);
      this.controls.target.lerpVectors(this.camAnim.startTarget, this.camAnim.endTarget, u);
      if (elapsed >= this.camAnim.durationMs) {
        this.camAnim = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    this.disposed = true;
    this.ruler.dispose();
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointerleave', this.handlePointerLeave);
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
