import {
  BenchGeometryModel,
  CameraPreset,
  CuttingSettings,
  Parts3DGroupFilter,
  Parts3DGroupMode,
  PurchaseItem,
  ViewMode,
  WorkbenchConfig,
  WorkbenchGroupKey,
  WorkbenchGroupVisibility,
  WorkbenchProject
} from '../types/workbench';
import { ProjectCuttingSummary } from '../utils/cuttingGroups';

export interface WorkbenchContextValue {
  projects: WorkbenchProject[];
  currentProject: WorkbenchProject;
  model: BenchGeometryModel;
  cutting: ProjectCuttingSummary;
  purchases: PurchaseItem[];
  viewMode: ViewMode;
  setViewMode: (m: ViewMode) => void;
  parts3dFilter: Parts3DGroupFilter;
  setParts3dFilter: (f: Parts3DGroupFilter) => void;
  parts3dGroupMode: Parts3DGroupMode;
  setParts3dGroupMode: (m: Parts3DGroupMode) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;

  updateConfig: (patch: Partial<WorkbenchConfig>) => void;
  applyPreset: (presetId: string) => void;
  updateCuttingSettings: (patch: Partial<CuttingSettings>) => void;

  selectProject: (id: string) => void;
  addProject: (name?: string) => void;
  duplicateCurrentProject: () => void;
  renameCurrentProject: (name: string) => void;
  deleteCurrentProject: () => void;
  exportCurrentProject: () => void;
  importProjectFromFile: (file: File) => Promise<void>;

  updatePurchaseItem: (id: string, patch: Partial<PurchaseItem>) => void;
  addCustomPurchaseItem: (item: Omit<PurchaseItem, 'id' | 'sourceKey' | 'isCustom'>) => void;
  deletePurchaseItem: (id: string) => void;
  resetDefaultPrices: () => void;

  selectedPartKey: string | null;
  setSelectedPartKey: (key: string | null) => void;
  animationProgress: number;
  setAnimationProgress: (v: number | ((prev: number) => number)) => void;
  isPlaying: boolean;
  setIsPlaying: (v: boolean | ((prev: boolean) => boolean)) => void;
  explodedView: boolean;
  setExplodedView: (v: boolean) => void;
  xrayTop: boolean;
  setXrayTop: (v: boolean) => void;
  showWallAndFloor: boolean;
  setShowWallAndFloor: (v: boolean) => void;
  showHuman: boolean;
  setShowHuman: (v: boolean) => void;
  showDimensions: boolean;
  setShowDimensions: (v: boolean) => void;
  stressMap: boolean;
  setStressMap: (v: boolean) => void;
  groupVisibility: WorkbenchGroupVisibility;
  toggleGroupVisibility: (key: WorkbenchGroupKey) => void;
  setGroupVisibilityPatch: (patch: Partial<WorkbenchGroupVisibility>) => void;
  resetGroupVisibility: () => void;
  cameraRequest: { preset: CameraPreset; seq: number } | null;
  requestCamera: (preset: CameraPreset) => void;
}

export const DEFAULT_GROUP_VISIBILITY: WorkbenchGroupVisibility = {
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
