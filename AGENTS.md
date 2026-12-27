# Bancada Studio 3D — Mapa de Convenções (IA & Dev)

## 1. Sistema de Coordenadas & Unidades
- **Engine / Config / UI (`src/utils/`, `src/types/workbench.ts`)**: todas as medidas em **milímetros (`mm`)**, áreas em **m²**, pesos em **kg**.
- **Three.js (`src/three/`, `src/components/execution/guideScenes/`)**: medidas em **metros (`m` = `mm / 1000`)**.
  - **Eixo `X`**: largura/comprimento da bancada (`-L/2` esquerda → `+L/2` direita).
  - **Eixo `Y`**: altura vertical (`-H/2` piso → `+H/2` face superior do tampo na vista padrão).
  - **Eixo `Z`**: profundidade (`-D/2` traseira/parede → `+D/2` frente do operador).

## 2. Arquitetura & Limite de Linhas (`<= 500` linhas por arquivo em `src/`)
- **Tipos**: `src/types/workbench.ts` e `*Types.ts`.
- **Lógica Pura (sem React/DOM)**: `src/utils/engine/` (dimensões, peças, validações, multiboard), `src/utils/cuttingGroups.ts` (planos de corte, área exposta de pintura e Stain), `src/utils/bomSync.ts`, `src/utils/routerOptimizer.ts`.
- **Estado & Derivados Memoizados**: `src/context/WorkbenchContext.tsx` (`model`, `cutting`, `purchases` via `useMemo`).
- **Persistência**:
  - `localStorage` em `src/data/storage.ts` (`bancada_studio_projects_v1`), `src/components/tools/ToolsWorkspace.tsx` (`bancada_studio_owned_tools_v1`) e `src/components/execution/ExecutionWorkspace.tsx`.
  - URL Query String em `src/utils/urlState.ts` (`?tab=`, `?gPhase=`, `?gSlide=`, `?ePhase=`, `?eLayout=`, `?cutGroup=`, `?matCat=`, `?toolCat=`).
- **Builders 3D**: `src/three/builders/` (`topLayoutComputed.ts`, `apronBuilder.ts`, `legsBuilder.ts`, `shelfBuilder.ts`, `wallMountBuilder.ts`, `miterStandBuilder.ts`).
- **Guia 3D por Etapas**: `src/components/execution/executionPhasesBuilder.ts` (+ `executionEarlyPhases.ts`, `executionLatePhases.ts`) e `src/components/execution/guideScenes/`.

## 3. Abas em `src/App.tsx` (`ViewMode`)
`'3d'` (eager, WebGL montado) · `'cutting'` · `'materials'` · `'weights'` · `'execution'` · `'tools'` · `'guide'` (carregadas sob demanda via `React.lazy` + `Suspense`).

## 4. Comandos Rápidos
- `npm test`: roda testes unitários Vitest (`vitest run`, ~1s) sobre cálculos puros.
- `npm run build`: `tsc --noEmit && vite build` com chunks separados (`three-vendor`, `react-vendor`, `icons-vendor`).
