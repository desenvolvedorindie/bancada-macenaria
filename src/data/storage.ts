import { DEFAULT_CUTTING_SETTINGS, DEFAULT_WORKBENCH_CONFIG } from './catalogs';
import { WorkbenchConfig, WorkbenchProject } from '../types/workbench';

const STORAGE_KEY = 'bancada_studio_projects_v1';
const ACTIVE_ID_KEY = 'bancada_studio_active_project_id_v1';

export function createNewProject(
  name = 'Bancada Garagem 210×85',
  config: WorkbenchConfig = { ...DEFAULT_WORKBENCH_CONFIG }
): WorkbenchProject {
  const now = new Date().toISOString();
  return {
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    createdAt: now,
    updatedAt: now,
    config: { ...config },
    cuttingSettings: { ...DEFAULT_CUTTING_SETTINGS },
    purchases: []
  };
}

export function loadProjectsFromStorage(): {
  projects: WorkbenchProject[];
  activeProjectId: string;
} {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkbenchProject[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Migra projetos legados que tinham 'lcm_500x500' para a nova Placa FNICEL C8 240×200 mm
        for (const p of parsed) {
          if ((p.config as unknown as Record<string, unknown>)?.routerKitId === 'lcm_500x500') {
            p.config.routerKitId = 'fnicel_c8_240x200';
          }
        }
        const savedActive = window.localStorage.getItem(ACTIVE_ID_KEY);
        const activeId = parsed.some((p) => p.id === savedActive) ? savedActive! : parsed[0].id;
        return { projects: parsed, activeProjectId: activeId };
      }
    }
  } catch {
    // Fallback para projeto inicial
  }
  const initial = createNewProject();
  return { projects: [initial], activeProjectId: initial.id };
}

export function saveProjectsToStorage(
  projects: WorkbenchProject[],
  activeProjectId: string
): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    window.localStorage.setItem(ACTIVE_ID_KEY, activeProjectId);
  } catch {
    // Ignora cota/erro de storage
  }
}

export function exportProjectToJson(project: WorkbenchProject): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bancada';
  link.download = `${slug}.bancada.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
