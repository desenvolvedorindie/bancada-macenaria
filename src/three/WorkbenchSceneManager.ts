import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SHEET_MATERIAL_CATALOG, WOOD_SPECIES_CATALOG } from '../data/catalogs';
import { BenchGeometryModel, CameraPreset, Parts3DGroupFilter, Parts3DGroupMode, WorkbenchGroupVisibility } from '../types/workbench';
import { ProjectCuttingSummary } from '../utils/cuttingGroups';
import { buildPartsLineup3D } from './builders/partsLineupBuilder';
import { buildDimensionsGroup } from './dimensions3D';
import { buildHumanSilhouette } from './humanSilhouette';
import { WorkbenchRuler } from './ruler/WorkbenchRuler';
import { createWoodTexture } from './textures';
import { getStressSummaryForPart } from './stressHeatmap';
import { RulerLiveState } from '../types/ruler';
import { clamp01, smoothstep, type FlipCasterPivotItem, type LegMovingHingeLeaf, type SafetyChainAnim, type SceneBuildContext, type TopPocketScrewAnim } from './builders/sceneBuildTypes';
import { assembleWorkbenchModel } from './builders/modelAssembler';
import { applyAnimationAndTransformsImpl } from './builders/animationTransforms';
import {
  applyMeshHighlights,
  applyStressMapToMeshes,
  BenchSceneGroups,
  buildGarageEnvironment,
  clearThreeGroup,
  createBenchSceneGroups,
  getCameraPresetPose,
  initRendererAndControls,
  raycastSelectableMesh,
  setupSceneLights,
  tagPartMesh
} from './builders/sceneHelpers';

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

export class WorkbenchSceneManager {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private rafId: number | null = null;
  private disposed = false;

  private ambientLight: THREE.AmbientLight;
  private keyLight: THREE.DirectionalLight;
  private groups: BenchSceneGroups;
  private humanGroup: THREE.Group;
  private dimsGroup: THREE.Group | null = null;

  private model: BenchGeometryModel | null = null;
  private latchLevers: THREE.Object3D[] = [];
  private shelfLatchBars: THREE.Object3D[] = [];
  private flipCasterPivots: FlipCasterPivotItem[] = [];
  private legMovingHingeLeaves: LegMovingHingeLeaf[] = [];
  private topPocketScrews: TopPocketScrewAnim[] = [];
  private safetyChains: SafetyChainAnim[] = [];
  public ruler: WorkbenchRuler;

  private topMaterials: THREE.MeshStandardMaterial[] = [];
  private selectableMeshes: THREE.Mesh[] = [];
  private originalEmissive = new Map<THREE.Mesh, THREE.Color>();
  private partsLineupGroup = new THREE.Group();
  private lineupSelectableMeshes: THREE.Mesh[] = [];
  private lineupEmissive = new Map<THREE.Mesh, THREE.Color>();
  private isParts3DMode = false;
  private parts3dFilter: Parts3DGroupFilter = 'all';
  private parts3dGroupMode: Parts3DGroupMode = 'module';
  private parts3dCutting: ProjectCuttingSummary | null = null;

  private animationProgress = 1.0;
  private currentFlipLiftY = 0;
  private lastDimLiftY = 0;
  private exploded = false;
  private explodedItems: Array<{ obj: THREE.Object3D; basePos: THREE.Vector3; offset: THREE.Vector3 }> = [];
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
    miterSaw: true,
    tTrack: true,
    vise: true,
    multiboard: true,
    chains: true,
    wallTop: true
  };
  private isLightTheme = false;
  private selectedPartKey: string | null = null;
  private hoveredPartKey: string | null = null;
  private hoveredTTrackSegId: string | null = null;
  private hoverTTrackOutline: THREE.LineSegments | null = null;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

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

    const init = initRendererAndControls(container);
    this.scene = init.scene;
    this.camera = init.camera;
    this.renderer = init.renderer;
    this.controls = init.controls;

    const lights = setupSceneLights(this.scene);
    this.ambientLight = lights.ambientLight;
    this.keyLight = lights.keyLight;

    this.groups = createBenchSceneGroups(this.scene);
    buildGarageEnvironment(this.groups.envGroup, this.isLightTheme);

    this.humanGroup = buildHumanSilhouette();
    this.humanGroup.position.set(1.55, 0, 0.85);
    this.scene.add(this.humanGroup);
    this.partsLineupGroup.visible = false;
    this.scene.add(this.partsLineupGroup);

    this.ruler = new WorkbenchRuler({
      renderer: this.renderer,
      camera: this.camera,
      getTargetObjects: () => [this.groups.benchRoot, this.groups.wallMountGroup, this.groups.envGroup],
      onStateChange: (state) => this.callbacks.onRulerStateChange?.(state)
    });
    this.scene.add(this.ruler.group);

    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointerleave', this.handlePointerLeave);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.animate();
  }

  private tagPart = (
    mesh: THREE.Mesh,
    key: string,
    label: string,
    module: string,
    dimensions: string,
    material: string
  ) => {
    tagPartMesh(mesh, this.model, this.selectableMeshes, this.originalEmissive, key, label, module, dimensions, material);
  };

  private registerExplode = (obj: THREE.Object3D, ox: number, oy: number, oz: number) => {
    this.explodedItems.push({ obj, basePos: obj.position.clone(), offset: new THREE.Vector3(ox, oy, oz) });
  };

  private tagHardware = (obj: THREE.Object3D, hwId: string) => {
    const hw = this.model?.hardware.find((h) => h.id === hwId);
    if (!hw) return;
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (child.material instanceof THREE.MeshStandardMaterial) {
          child.material = child.material.clone();
        }
        this.tagPart(child, hwId, hw.name, hw.category, hw.spec, `Ferragem • ${hw.qty} ${hw.unit}`);
      }
    });
  };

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
    this.safetyChains = [];
    this.explodedItems = [];

    const g = this.groups;
    for (const grp of [
      g.wallMountGroup,
      g.topGroup,
      g.apronGroup,
      g.leftLegPivot,
      g.rightLegPivot,
      g.centralStretcherMesh,
      g.lowerShelfGroup,
      g.bottomShelfGroup,
      g.tableSawGroup,
      g.routerGroup,
      g.miterSawGroup
    ]) {
      clearThreeGroup(grp);
    }

    const { config } = model;
    const woodSpec = WOOD_SPECIES_CATALOG[config.woodSpecies];
    const sheetSpec = SHEET_MATERIAL_CATALOG[config.topMaterial];
    const woodTexH = createWoodTexture(woodSpec.colorHex, woodSpec.grainHex, true);
    const woodTexV = createWoodTexture(woodSpec.colorHex, woodSpec.grainHex, false);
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

    const ctx: SceneBuildContext = {
      model,
      ...this.groups,
      humanGroup: this.humanGroup,
      woodTexH,
      woodTexV,
      topTex,
      hingeSteelMat: new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.82, roughness: 0.25 }),
      metalDarkMat: new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.32 }),
      makeWoodMat,
      makeTopMat,
      tagPart: this.tagPart,
      tagHardware: this.tagHardware,
      registerExplode: this.registerExplode,
      latchLevers: this.latchLevers,
      shelfLatchBars: this.shelfLatchBars,
      flipCasterPivots: this.flipCasterPivots,
      legMovingHingeLeaves: this.legMovingHingeLeaves,
      topPocketScrews: this.topPocketScrews,
      safetyChains: this.safetyChains,
      selectableMeshes: this.selectableMeshes
    };

    assembleWorkbenchModel(ctx);

    this.applyAnimationAndTransforms();
    this.rebuildDimensions();
    if (this.stressMap) {
      applyStressMapToMeshes(this.selectableMeshes, true, this.model);
    }
    if (this.isParts3DMode) this.rebuildPartsLineup(false);
    this.applyHighlights();
  }

  private rebuildDimensions() {
    if (this.dimsGroup) {
      this.scene.remove(this.dimsGroup);
      clearThreeGroup(this.dimsGroup);
      this.dimsGroup = null;
    }
    if (!this.model || !this.showDimensions) return;
    this.lastDimLiftY = this.currentFlipLiftY;
    this.dimsGroup = buildDimensionsGroup(this.model, this.animationProgress < 0.5, this.currentFlipLiftY);
    this.scene.add(this.dimsGroup);
  }

  private applyAnimationAndTransforms() {
    if (!this.model) return;
    this.currentFlipLiftY = applyAnimationAndTransformsImpl({
      model: this.model,
      animationProgress: this.animationProgress,
      exploded: this.exploded,
      groupVisibility: this.groupVisibility,
      ...this.groups,
      latchLevers: this.latchLevers,
      shelfLatchBars: this.shelfLatchBars,
      flipCasterPivots: this.flipCasterPivots,
      legMovingHingeLeaves: this.legMovingHingeLeaves,
      topPocketScrews: this.topPocketScrews,
      safetyChains: this.safetyChains,
      explodedItems: this.explodedItems
    });
  }

  public setAnimationProgress(progress: number) {
    const prevFolded = this.animationProgress < 0.5;
    this.animationProgress = clamp01(progress);
    this.applyAnimationAndTransforms();
    if (prevFolded !== (this.animationProgress < 0.5) || Math.abs(this.currentFlipLiftY - this.lastDimLiftY) > 0.001) {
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
    this.groups.envGroup.visible = show;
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
    applyStressMapToMeshes(this.selectableMeshes, this.stressMap, this.model);
    this.applyHighlights();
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
    buildGarageEnvironment(this.groups.envGroup, this.isLightTheme);
    this.groups.envGroup.visible = this.showWallAndFloor;
  }

  public setSelectedPart(key: string | null) {
    this.selectedPartKey = key;
    this.applyHighlights();
  }

  private applyHighlights() {
    const meshes = this.isParts3DMode ? this.lineupSelectableMeshes : this.selectableMeshes;
    const emissiveMap = this.isParts3DMode ? this.lineupEmissive : this.originalEmissive;
    applyMeshHighlights(meshes, this.selectedPartKey, this.hoveredPartKey, emissiveMap, this.hoveredTTrackSegId);
    this.updateHoverTTrackOutline(meshes);
  }

  private clearHoverTTrackOutline() {
    if (!this.hoverTTrackOutline) return;
    this.scene.remove(this.hoverTTrackOutline);
    this.hoverTTrackOutline.geometry.dispose();
    (this.hoverTTrackOutline.material as THREE.Material).dispose();
    this.hoverTTrackOutline = null;
  }

  private updateHoverTTrackOutline(meshes: THREE.Mesh[]) {
    this.clearHoverTTrackOutline();
    if (!this.hoveredTTrackSegId) return;
    const box = new THREE.Box3();
    let hasAny = false;
    for (const m of meshes) {
      if (m.userData.tTrackSegId !== this.hoveredTTrackSegId || !m.visible) continue;
      box.expandByObject(m);
      hasAny = true;
    }
    if (!hasAny || box.isEmpty()) return;
    box.expandByScalar(0.002);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z));
    const mat = new THREE.LineBasicMaterial({
      color: 0xfef08a,
      depthTest: false,
      transparent: true,
      opacity: 0.98
    });
    const outline = new THREE.LineSegments(edges, mat);
    outline.position.copy(center);
    outline.renderOrder = 25;
    this.scene.add(outline);
    this.hoverTTrackOutline = outline;
  }

  public setParts3DState(enabled: boolean, filter: Parts3DGroupFilter, groupMode: Parts3DGroupMode, cutting: ProjectCuttingSummary) {
    const modeChanged = this.isParts3DMode !== enabled;
    const optsChanged = this.parts3dFilter !== filter || this.parts3dGroupMode !== groupMode || this.parts3dCutting !== cutting;
    this.isParts3DMode = enabled;
    this.parts3dFilter = filter;
    this.parts3dGroupMode = groupMode;
    this.parts3dCutting = cutting;
    this.groups.benchRoot.visible = !enabled;
    this.groups.wallMountGroup.visible = !enabled;
    this.humanGroup.visible = !enabled && this.showHuman;
    this.groups.envGroup.visible = !enabled && this.showWallAndFloor;
    this.partsLineupGroup.visible = enabled;
    if (this.dimsGroup) this.dimsGroup.visible = !enabled;
    if (enabled && (modeChanged || optsChanged)) this.rebuildPartsLineup(modeChanged || optsChanged);
    else if (!enabled && modeChanged) { this.rebuildDimensions(); this.setCameraPreset('perspective'); }
    this.applyHighlights();
  }

  private rebuildPartsLineup(frameCamera: boolean) {
    if (!this.model) return;
    const b = buildPartsLineup3D(this.partsLineupGroup, this.model, this.parts3dCutting, this.parts3dFilter, this.parts3dGroupMode, this.showDimensions, this.lineupSelectableMeshes, this.lineupEmissive);
    if (frameCamera) {
      const dist = Math.max(3.6, Math.max(b.totalSpanX * 0.62, b.totalDepthZ * 0.85));
      this.camAnim = { startPos: this.camera.position.clone(), endPos: new THREE.Vector3(b.centerX + dist * 0.14, dist * 0.78, b.centerZ + dist * 0.88), startTarget: this.controls.target.clone(), endTarget: new THREE.Vector3(b.centerX, 0.05, b.centerZ), startTime: performance.now(), durationMs: 420 };
    }
  }

  public setCameraPreset(preset: CameraPreset) {
    const { endPos, center } = getCameraPresetPose(preset, this.animationProgress < 0.5);
    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos,
      startTarget: this.controls.target.clone(),
      endTarget: center,
      startTime: performance.now(),
      durationMs: 420
    };
  }

  private raycastPointer(e: PointerEvent): THREE.Mesh | null {
    const meshes = this.isParts3DMode ? this.lineupSelectableMeshes : this.selectableMeshes;
    return raycastSelectableMesh(e, this.renderer.domElement, this.camera, this.raycaster, this.pointer, meshes);
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (this.ruler.isActive) {
      if (this.hoveredPartKey !== null || this.hoveredTTrackSegId !== null) {
        this.hoveredPartKey = null;
        this.hoveredTTrackSegId = null;
        this.applyHighlights();
      }
      this.callbacks.onHoverPart?.(null);
      this.ruler.handleMouseMove(e.clientX, e.clientY, e.shiftKey);
      return;
    }

    const hit = this.raycastPointer(e);
    if (hit && hit.userData.partKey) {
      const key = hit.userData.partKey as string;
      const segId = (hit.userData.tTrackSegId as string | undefined) ?? null;
      if (this.hoveredPartKey !== key || this.hoveredTTrackSegId !== segId) {
        this.hoveredPartKey = key;
        this.hoveredTTrackSegId = segId;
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
      if (this.hoveredPartKey !== null || this.hoveredTTrackSegId !== null) {
        this.hoveredPartKey = null;
        this.hoveredTTrackSegId = null;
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
    if (dist > 5) return;
    if (this.ruler.isActive) {
      this.ruler.handleClick(e.clientX, e.clientY, e.shiftKey);
      return;
    }
    const hit = this.raycastPointer(e);
    this.callbacks.onSelectPart?.(hit?.userData.partKey ?? null);
  };

  private handlePointerLeave = () => {
    if (this.ruler.isActive) this.ruler.handleMouseLeave();
    if (this.hoveredPartKey !== null || this.hoveredTTrackSegId !== null) {
      this.hoveredPartKey = null;
      this.hoveredTTrackSegId = null;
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
      if (elapsed >= this.camAnim.durationMs) this.camAnim = null;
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
