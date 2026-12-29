import { SHEET_MATERIAL_CATALOG, WOOD_SPECIES_CATALOG } from '../data/catalogs';
import { BenchGeometryModel, SheetMaterial, WoodSpecies } from '../types/workbench';

export type WeightPlacement = 'wall_folded' | 'bench_removable' | 'wall_fixed';

export interface WeightEntry {
  id: string;
  name: string;
  module: string;
  material: string;
  densityLabel: string;
  spec: string;
  qty: number;
  unit: string;
  unitWeightKg: number;
  totalWeightKg: number;
  sharePct: number;
  placement: WeightPlacement;
}

export interface ModuleWeightSummary {
  module: string;
  weightKg: number;
  sharePct: number;
  itemCount: number;
  color: string;
}

export interface WeightAnalysisReport {
  entries: WeightEntry[];
  byModule: ModuleWeightSummary[];
  totalBenchKg: number;
  wallMountedKg: number;
  wallFixedKg: number;
  removableKg: number;
  stretchersKg: number;
  liftEffortWithStretchersKgf: number;
  liftEffortWithoutStretchersKgf: number;
  liftErgonomics: 'light' | 'moderate' | 'heavy';
  wallLedgerBolts: number;
  wallBoltCapacityEachKg: number;
  wallLedgerTotalCapacityKg: number;
  wallBoltUtilizationPct: number;
  wallBoltStatus: 'ok' | 'warning' | 'overload';
  shearPerBoltKg: number;
  castersTotalCapacityKg: number;
  simulatedWorkLoadKg: number;
  totalLoadedKg: number;
  loadPerCasterKg: number;
  casterUtilizationPct: number;
  remainingPayloadKg: number;
  casterStatus: 'ok' | 'warning' | 'overload';
}

const MODULE_COLORS: Record<string, string> = {
  Tampo: '#38bdf8',
  'Quadro Estrutural': '#f59e0b',
  'Pernas Esquerda': '#10b981',
  'Pernas Direita': '#34d399',
  'Travessas de Travamento': '#a855f7',
  'Prateleira Inferior': '#06b6d4',
  'Rodízios & Ferragens': '#f43f5e',
  'Fixação na Parede': '#64748b'
};

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function computeWeightAnalysis(
  model: BenchGeometryModel,
  simulatedWorkLoadKg = 0
): WeightAnalysisReport {
  const safeWorkLoad = Math.max(0, simulatedWorkLoadKg);
  const woodDensity =
    WOOD_SPECIES_CATALOG[model.config.woodSpecies as WoodSpecies]?.densityKgM3 ?? 520;
  const sheetDensity =
    SHEET_MATERIAL_CATALOG[model.config.topMaterial as SheetMaterial]?.densityKgM3 ?? 620;

  const rawEntries: Omit<WeightEntry, 'sharePct'>[] = [];

  // 1. Peças de madeira e chapa
  for (const part of model.parts) {
    const placement: WeightPlacement =
      part.module === 'Fixação na Parede'
        ? 'wall_fixed'
        : part.module === 'Prateleira Inferior'
          ? 'bench_removable'
          : 'wall_folded';

    rawEntries.push({
      id: `part_${part.key}`,
      name: part.label,
      module: part.module,
      material: part.material,
      densityLabel: `${part.kind === 'sheet' ? sheetDensity : woodDensity} kg/m³`,
      spec:
        part.kind === 'sheet'
          ? `${part.lengthMm} × ${part.widthMm} × ${part.thicknessMm} mm`
          : `${part.lengthMm} mm (${part.sectionLabel})`,
      qty: part.qty,
      unit: 'pç',
      unitWeightKg: round2(part.weightKgEach),
      totalWeightKg: round2(part.totalWeightKg),
      placement
    });
  }

  // 2. Ferragens (exclui cola/verniz que são consumíveis de aplicação)
  const benchHardwareIds = new Set([
    'hw_casters',
    'hw_hinges',
    'hw_screws_struct',
    'hw_screws_top',
    'hw_caster_bolts',
    'hw_ttrack',
    'hw_ttrack_corner',
    'hw_vise',
    'hw_emergency_button',
    'hw_power_strip',
    'hw_edge_banding'
  ]);
  const removableHardwareIds = new Set([
    'hw_table_saw',
    'hw_router_rt0700',
    'hw_miter_saw',
    'hw_bench_dogs'
  ]);
  const wallHardwareIds = new Set(['hw_latches', 'hw_wall_anchors', 'hw_safety_chains', 'hw_safety_chain_hooks', 'hw_uhmw_tape']);

  for (const hw of model.hardware) {
    if (!benchHardwareIds.has(hw.id) && !removableHardwareIds.has(hw.id) && !wallHardwareIds.has(hw.id)) continue;
    const isWall = wallHardwareIds.has(hw.id);
    const isRemovable = removableHardwareIds.has(hw.id);
    const totalW = round2(hw.qty * hw.unitWeightKg);
    rawEntries.push({
      id: `hw_${hw.id}`,
      name: hw.name,
      module: isWall
        ? 'Fixação na Parede'
        : hw.id === 'hw_table_saw' || hw.id === 'hw_router_rt0700' || hw.id === 'hw_miter_saw'
          ? 'Equipamentos Embutidos'
          : isRemovable || hw.id === 'hw_vise'
            ? 'Acessórios do Tampo'
            : 'Rodízios & Ferragens',
      material: hw.category,
      densityLabel: isRemovable ? 'Equipamento / Aço' : 'Aço / PU',
      spec: hw.spec,
      qty: hw.qty,
      unit: hw.unit,
      unitWeightKg: round2(hw.unitWeightKg),
      totalWeightKg: totalW,
      placement: isWall ? 'wall_fixed' : isRemovable ? 'bench_removable' : 'wall_folded'
    });
  }

  const wallMountedKg = round1(
    rawEntries
      .filter((e) => e.placement === 'wall_folded')
      .reduce((acc, e) => acc + e.totalWeightKg, 0)
  );
  const removableKg = round1(
    rawEntries
      .filter((e) => e.placement === 'bench_removable')
      .reduce((acc, e) => acc + e.totalWeightKg, 0)
  );
  const wallFixedKg = round1(
    rawEntries
      .filter((e) => e.placement === 'wall_fixed')
      .reduce((acc, e) => acc + e.totalWeightKg, 0)
  );
  const totalBenchKg = round1(wallMountedKg + removableKg);

  const entries: WeightEntry[] = rawEntries.map((e) => ({
    ...e,
    sharePct:
      e.placement === 'wall_fixed' || totalBenchKg <= 0
        ? 0
        : round1((e.totalWeightKg / totalBenchKg) * 100)
  }));

  // Agrupamento por módulo (somente o que compõe a bancada móvel/dobrável)
  const modMap = new Map<string, { weightKg: number; itemCount: number }>();
  for (const e of entries) {
    if (e.placement === 'wall_fixed') continue;
    const cur = modMap.get(e.module) ?? { weightKg: 0, itemCount: 0 };
    cur.weightKg += e.totalWeightKg;
    cur.itemCount += e.qty;
    modMap.set(e.module, cur);
  }

  const byModule: ModuleWeightSummary[] = Array.from(modMap.entries())
    .map(([module, data]) => ({
      module,
      weightKg: round1(data.weightKg),
      sharePct: totalBenchKg > 0 ? round1((data.weightKg / totalBenchKg) * 100) : 0,
      itemCount: data.itemCount,
      color: MODULE_COLORS[module] ?? '#38bdf8'
    }))
    .sort((a, b) => b.weightKg - a.weightKg);

  // Esforço para bascular pela borda frontal apoiada no barrote (alavanca ~50% do peso pendurado, incluindo travessas guardadas sobre o quadro)
  const stretchersKg = round1(
    entries
      .filter((e) => e.module === 'Travessas de Travamento')
      .reduce((acc, e) => acc + e.totalWeightKg, 0)
  );
  const liftEffortWithStretchersKgf = round1(wallMountedKg * 0.5);
  const liftEffortWithoutStretchersKgf = round1(Math.max(0, wallMountedKg - stretchersKg) * 0.5);

  const liftErgonomics: 'light' | 'moderate' | 'heavy' =
    liftEffortWithStretchersKgf <= 22
      ? 'light'
      : liftEffortWithStretchersKgf <= 34
        ? 'moderate'
        : 'heavy';

  const wallLedgerBolts = 6;
  const wallBoltCapacityEachKg = 75; // carga de cisalhamento segura por bucha S12 + parafuso 10x100 mm em alvenaria
  const wallLedgerTotalCapacityKg = wallLedgerBolts * wallBoltCapacityEachKg;
  const wallBoltUtilizationPct =
    wallLedgerTotalCapacityKg > 0 ? round1((wallMountedKg / wallLedgerTotalCapacityKg) * 100) : 0;
  const wallBoltStatus: 'ok' | 'warning' | 'overload' =
    wallBoltUtilizationPct > 100 ? 'overload' : wallBoltUtilizationPct > 75 ? 'warning' : 'ok';
  const shearPerBoltKg = round1(wallMountedKg / wallLedgerBolts);

  // Rodízios e carga útil
  const castersTotalCapacityKg = model.weight.castersTotalCapacityKg;
  const totalLoadedKg = round1(totalBenchKg + safeWorkLoad);
  const loadPerCasterKg = round1(totalLoadedKg / 4);
  const casterUtilizationPct =
    castersTotalCapacityKg > 0 ? round1((totalLoadedKg / castersTotalCapacityKg) * 100) : 0;
  const remainingPayloadKg = round1(castersTotalCapacityKg - totalLoadedKg);

  const casterStatus: 'ok' | 'warning' | 'overload' =
    casterUtilizationPct > 100 ? 'overload' : casterUtilizationPct > 75 ? 'warning' : 'ok';

  return {
    entries,
    byModule,
    totalBenchKg,
    wallMountedKg,
    wallFixedKg,
    removableKg,
    stretchersKg,
    liftEffortWithStretchersKgf,
    liftEffortWithoutStretchersKgf,
    liftErgonomics,
    wallLedgerBolts,
    wallBoltCapacityEachKg,
    wallLedgerTotalCapacityKg,
    wallBoltUtilizationPct,
    wallBoltStatus,
    shearPerBoltKg,
    castersTotalCapacityKg,
    simulatedWorkLoadKg: safeWorkLoad,
    totalLoadedKg,
    loadPerCasterKg,
    casterUtilizationPct,
    remainingPayloadKg,
    casterStatus
  };
}
