import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ALL_LUMBER_SECTIONS,
  CASTER_CATALOG,
  DEFAULT_CUTTING_SETTINGS,
  WORKBENCH_PRESETS
} from '../data/catalogs';
import {
  createNewProject,
  exportProjectToJson,
  loadProjectsFromStorage,
  saveProjectsToStorage
} from '../data/storage';
import {
  BenchGeometryModel,
  CameraPreset,
  CuttingSettings,
  PurchaseItem,
  ViewMode,
  WorkbenchConfig,
  WorkbenchGroupKey,
  WorkbenchGroupVisibility,
  WorkbenchProject
} from '../types/workbench';
import { syncPurchasesFromModel } from '../utils/bomSync';
import { computeAllCuttingPlans, ProjectCuttingSummary, resolveSheetDimensions } from '../utils/cuttingGroups';
import { computeWorkbenchModel } from '../utils/workbenchEngine';

interface WorkbenchContextValue {
  projects: WorkbenchProject[];
  currentProject: WorkbenchProject;
  model: BenchGeometryModel;
  cutting: ProjectCuttingSummary;
  purchases: PurchaseItem[];
  viewMode: ViewMode;
  setViewMode: (m: ViewMode) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;

  // Config & Presets
  updateConfig: (patch: Partial<WorkbenchConfig>) => void;
  applyPreset: (presetId: string) => void;
  updateCuttingSettings: (patch: Partial<CuttingSettings>) => void;

  // Projetos
  selectProject: (id: string) => void;
  addProject: (name?: string) => void;
  duplicateCurrentProject: () => void;
  renameCurrentProject: (name: string) => void;
  deleteCurrentProject: () => void;
  exportCurrentProject: () => void;
  importProjectFromFile: (file: File) => Promise<void>;

  // Compras / BOM
  updatePurchaseItem: (id: string, patch: Partial<PurchaseItem>) => void;
  addCustomPurchaseItem: (item: Omit<PurchaseItem, 'id' | 'sourceKey' | 'isCustom'>) => void;
  deletePurchaseItem: (id: string) => void;
  resetDefaultPrices: () => void;

  // Estado 3D & Seleção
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
  resetGroupVisibility: () => void;
  cameraRequest: { preset: CameraPreset; seq: number } | null;
  requestCamera: (preset: CameraPreset) => void;
}

const DEFAULT_GROUP_VISIBILITY: WorkbenchGroupVisibility = {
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

function computeAutoApronHeightMm(cfg: WorkbenchConfig): number {
  const legSec = ALL_LUMBER_SECTIONS[cfg.legSectionId] ?? ALL_LUMBER_SECTIONS['70x70'];
  const strSec = ALL_LUMBER_SECTIONS[cfg.stretcherSectionId] ?? ALL_LUMBER_SECTIONS['45x90'];
  const caster = CASTER_CATALOG[cfg.casterSize] ?? CASTER_CATALOG['2in'];
  const legW = legSec.widthMm;
  const strH = strSec.heightMm;
  const casterDepthMm = Math.max(
    caster.wheelDiameterMm,
    cfg.casterSize === '2in' ? 50 : caster.plateSizeMm
  );
  // Folga extra de 15 mm para acomodar com folga rodízios (incl. freio/giro), dobradiças e tolerâncias da madeira
  const casterClearanceMm = 15;
  const legNeed = cfg.flipCasters
    ? 4 + legW + 4 + legW / 2 + Math.max(legW, casterDepthMm) / 2
    : 4 + Math.max(legW, caster.plateSizeMm);
  const legStackDepth = cfg.flipCasters ? 4 + legW * 2 + 4 : 4 + legW;

  let requiredMm = legNeed + casterClearanceMm;
  if (cfg.includeLowerShelf) {
    const shelfT = cfg.shelfThicknessMm;
    if (cfg.includeBottomShelf) {
      const bShelfT = cfg.bottomShelfThicknessMm ?? shelfT;
      requiredMm = Math.max(
        legNeed + casterClearanceMm,
        legStackDepth + 4 + bShelfT + 4 + shelfT + 2
      );
    } else if ((cfg.lowerShelfCleatDirection ?? 'transversal') === 'transversal') {
      requiredMm = Math.max(legNeed + casterClearanceMm, shelfT + strH + 4);
    } else {
      requiredMm = Math.max(legNeed + casterClearanceMm, legStackDepth + shelfT + 4);
    }
  }
  return Math.max(60, Math.ceil(requiredMm / 5) * 5);
}

const WorkbenchContext = createContext<WorkbenchContextValue | null>(null);

export const WorkbenchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialData = useMemo(() => loadProjectsFromStorage(), []);
  const [projects, setProjects] = useState<WorkbenchProject[]>(initialData.projects);
  const [activeProjectId, setActiveProjectId] = useState<string>(initialData.activeProjectId);

  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return window.localStorage.getItem('bancada_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  // Estado 3D (persistido no localStorage)
  const [initial3DPrefs] = useState(() => {
    try {
      const raw = window.localStorage.getItem('bancada_3d_view_settings');
      return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  });
  const [selectedPartKey, setSelectedPartKey] = useState<string | null>(null);
  const [animationProgress, setAnimationProgress] = useState<number>(1.0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [explodedView, setExplodedView] = useState<boolean>(Boolean(initial3DPrefs.explodedView));
  const [xrayTop, setXrayTop] = useState<boolean>(Boolean(initial3DPrefs.xrayTop));
  const [showWallAndFloor, setShowWallAndFloor] = useState<boolean>(
    initial3DPrefs.showWallAndFloor !== undefined ? Boolean(initial3DPrefs.showWallAndFloor) : true
  );
  const [showHuman, setShowHuman] = useState<boolean>(
    initial3DPrefs.showHuman !== undefined ? Boolean(initial3DPrefs.showHuman) : true
  );
  const [showDimensions, setShowDimensions] = useState<boolean>(
    initial3DPrefs.showDimensions !== undefined ? Boolean(initial3DPrefs.showDimensions) : true
  );
  const [stressMap, setStressMap] = useState<boolean>(Boolean(initial3DPrefs.stressMap));
  const [groupVisibility, setGroupVisibility] = useState<WorkbenchGroupVisibility>(() => ({
    ...DEFAULT_GROUP_VISIBILITY,
    ...((initial3DPrefs.groupVisibility as Partial<WorkbenchGroupVisibility>) ?? {})
  }));
  const [cameraRequest, setCameraRequest] = useState<{ preset: CameraPreset; seq: number } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'bancada_3d_view_settings',
        JSON.stringify({
          explodedView,
          xrayTop,
          showWallAndFloor,
          showHuman,
          showDimensions,
          stressMap,
          groupVisibility
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [explodedView, xrayTop, showWallAndFloor, showHuman, showDimensions, stressMap, groupVisibility]);

  const toggleGroupVisibility = useCallback((key: WorkbenchGroupKey) => {
    setGroupVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const resetGroupVisibility = useCallback(() => {
    setGroupVisibility(DEFAULT_GROUP_VISIBILITY);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('bancada_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    saveProjectsToStorage(projects, activeProjectId);
  }, [projects, activeProjectId]);

  // Loop de Play/Pause da animação 3D
  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setAnimationProgress((prev) => {
        const next = prev + dt * 0.16;
        if (next >= 1) {
          setIsPlaying(false);
          return 1;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  const currentProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId]
  );

  const sheetLimit = useMemo(() => {
    const { widthMm, heightMm } = resolveSheetDimensions(currentProject.cuttingSettings);
    return {
      sheetWidthMm: widthMm,
      sheetHeightMm: heightMm,
      marginMm: currentProject.cuttingSettings.sheetMarginMm,
      kerfMm: currentProject.cuttingSettings.sheetKerfMm
    };
  }, [currentProject.cuttingSettings]);

  const model = useMemo(
    () => computeWorkbenchModel(currentProject.config, sheetLimit),
    [currentProject.config, sheetLimit]
  );

  const cutting = useMemo(
    () => computeAllCuttingPlans(model, currentProject.cuttingSettings),
    [model, currentProject.cuttingSettings]
  );

  const purchases = useMemo(
    () =>
      syncPurchasesFromModel(
        model,
        cutting,
        currentProject.cuttingSettings,
        currentProject.purchases
      ),
    [model, cutting, currentProject.cuttingSettings, currentProject.purchases]
  );

  const mutateCurrentProject = useCallback(
    (updater: (p: WorkbenchProject) => WorkbenchProject) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === currentProject.id
            ? { ...updater(p), updatedAt: new Date().toISOString() }
            : p
        )
      );
    },
    [currentProject.id]
  );

  const updateConfig = useCallback(
    (patch: Partial<WorkbenchConfig>) => {
      mutateCurrentProject((p) => {
        const { widthMm, heightMm } = resolveSheetDimensions(p.cuttingSettings);
        const maxL = Math.max(1200, Math.max(widthMm, heightMm));
        const maxD = Math.max(600, Math.min(widthMm, heightMm));
        const merged = { ...p.config, ...patch };
        if (merged.autoApronHeight && patch.apronHeightMm === undefined) {
          merged.apronHeightMm = computeAutoApronHeightMm(merged);
        }
        if (
          merged.alignShelfToTableSaw &&
          merged.includeLowerShelf &&
          merged.includeTableSaw &&
          patch.stretcherHeightFromFloorMm === undefined
        ) {
          const strH = (ALL_LUMBER_SECTIONS[merged.stretcherSectionId] ?? ALL_LUMBER_SECTIONS['45x90']).heightMm;
          merged.stretcherHeightFromFloorMm = Math.max(
            180,
            Math.round(merged.workingHeightMm - 340 - strH / 2 - merged.shelfThicknessMm)
          );
        }
        return {
          ...p,
          config: {
            ...merged,
            tableLengthMm: Math.min(merged.tableLengthMm, maxL),
            tableDepthMm: Math.min(merged.tableDepthMm, maxD)
          }
        };
      });
    },
    [mutateCurrentProject]
  );

  const applyPreset = useCallback(
    (presetId: string) => {
      const preset = WORKBENCH_PRESETS.find((pr) => pr.id === presetId);
      if (!preset) return;
      mutateCurrentProject((p) => {
        const { widthMm, heightMm } = resolveSheetDimensions(p.cuttingSettings);
        const maxL = Math.max(1200, Math.max(widthMm, heightMm));
        const maxD = Math.max(600, Math.min(widthMm, heightMm));
        return {
          ...p,
          config: {
            ...preset.config,
            tableLengthMm: Math.min(preset.config.tableLengthMm, maxL),
            tableDepthMm: Math.min(preset.config.tableDepthMm, maxD)
          }
        };
      });
    },
    [mutateCurrentProject]
  );

  const updateCuttingSettings = useCallback(
    (patch: Partial<CuttingSettings>) => {
      mutateCurrentProject((p) => {
        const nextSettings = { ...p.cuttingSettings, ...patch };
        const { widthMm, heightMm } = resolveSheetDimensions(nextSettings);
        const maxL = Math.max(1200, Math.max(widthMm, heightMm));
        const maxD = Math.max(600, Math.min(widthMm, heightMm));
        return {
          ...p,
          cuttingSettings: nextSettings,
          config: {
            ...p.config,
            tableLengthMm: Math.min(p.config.tableLengthMm, maxL),
            tableDepthMm: Math.min(p.config.tableDepthMm, maxD)
          }
        };
      });
    },
    [mutateCurrentProject]
  );

  const selectProject = useCallback((id: string) => {
    setActiveProjectId(id);
    setSelectedPartKey(null);
  }, []);

  const addProject = useCallback((name?: string) => {
    const p = createNewProject(name || `Bancada #${projects.length + 1}`);
    setProjects((prev) => [...prev, p]);
    setActiveProjectId(p.id);
  }, [projects.length]);

  const duplicateCurrentProject = useCallback(() => {
    const copy: WorkbenchProject = {
      ...currentProject,
      id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${currentProject.name} (Cópia)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      config: { ...currentProject.config },
      cuttingSettings: { ...currentProject.cuttingSettings },
      purchases: purchases.map((it) => ({ ...it }))
    };
    setProjects((prev) => [...prev, copy]);
    setActiveProjectId(copy.id);
  }, [currentProject, purchases]);

  const renameCurrentProject = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      mutateCurrentProject((p) => ({ ...p, name: trimmed }));
    },
    [mutateCurrentProject]
  );

  const deleteCurrentProject = useCallback(() => {
    if (projects.length <= 1) return;
    const remaining = projects.filter((p) => p.id !== currentProject.id);
    setProjects(remaining);
    setActiveProjectId(remaining[0].id);
  }, [projects, currentProject.id]);

  const exportCurrentProject = useCallback(() => {
    exportProjectToJson({ ...currentProject, purchases });
  }, [currentProject, purchases]);

  const importProjectFromFile = useCallback(async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text) as Partial<WorkbenchProject>;
    if (!parsed.config || typeof parsed.config.tableLengthMm !== 'number') {
      throw new Error('Arquivo JSON inválido para Bancada Studio 3D.');
    }
    const imported: WorkbenchProject = {
      id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: parsed.name || file.name.replace(/\.json$/i, ''),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      config: parsed.config,
      cuttingSettings: { ...DEFAULT_CUTTING_SETTINGS, ...(parsed.cuttingSettings ?? {}) },
      purchases: Array.isArray(parsed.purchases) ? parsed.purchases : []
    };
    setProjects((prev) => [...prev, imported]);
    setActiveProjectId(imported.id);
  }, []);

  const updatePurchaseItem = useCallback(
    (id: string, patch: Partial<PurchaseItem>) => {
      mutateCurrentProject((p) => ({
        ...p,
        purchases: purchases.map((it) => (it.id === id ? { ...it, ...patch } : it))
      }));
    },
    [mutateCurrentProject, purchases]
  );

  const addCustomPurchaseItem = useCallback(
    (item: Omit<PurchaseItem, 'id' | 'sourceKey' | 'isCustom'>) => {
      const id = `custom_${Date.now()}`;
      const next: PurchaseItem = { ...item, id, sourceKey: id, isCustom: true };
      mutateCurrentProject((p) => ({
        ...p,
        purchases: [...purchases, next]
      }));
    },
    [mutateCurrentProject, purchases]
  );

  const deletePurchaseItem = useCallback(
    (id: string) => {
      mutateCurrentProject((p) => ({
        ...p,
        purchases: purchases.filter((it) => it.id !== id)
      }));
    },
    [mutateCurrentProject, purchases]
  );

  const resetDefaultPrices = useCallback(() => {
    mutateCurrentProject((p) => ({
      ...p,
      purchases: purchases.filter((it) => it.isCustom)
    }));
  }, [mutateCurrentProject, purchases]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const requestCamera = useCallback((preset: CameraPreset) => {
    setCameraRequest((prev) => ({ preset, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const value: WorkbenchContextValue = {
    projects,
    currentProject,
    model,
    cutting,
    purchases,
    viewMode,
    setViewMode,
    theme,
    toggleTheme,
    updateConfig,
    applyPreset,
    updateCuttingSettings,
    selectProject,
    addProject,
    duplicateCurrentProject,
    renameCurrentProject,
    deleteCurrentProject,
    exportCurrentProject,
    importProjectFromFile,
    updatePurchaseItem,
    addCustomPurchaseItem,
    deletePurchaseItem,
    resetDefaultPrices,
    selectedPartKey,
    setSelectedPartKey,
    animationProgress,
    setAnimationProgress,
    isPlaying,
    setIsPlaying,
    explodedView,
    setExplodedView,
    xrayTop,
    setXrayTop,
    showWallAndFloor,
    setShowWallAndFloor,
    showHuman,
    setShowHuman,
    showDimensions,
    setShowDimensions,
    stressMap,
    setStressMap,
    groupVisibility,
    toggleGroupVisibility,
    resetGroupVisibility,
    cameraRequest,
    requestCamera
  };

  return <WorkbenchContext.Provider value={value}>{children}</WorkbenchContext.Provider>;
};

export function useWorkbench(): WorkbenchContextValue {
  const ctx = useContext(WorkbenchContext);
  if (!ctx) throw new Error('useWorkbench deve ser usado dentro de WorkbenchProvider');
  return ctx;
}
