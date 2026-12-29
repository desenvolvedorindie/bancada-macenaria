import {
  ALL_LUMBER_SECTIONS,
  SHEET_MATERIAL_CATALOG,
  WOOD_SPECIES_CATALOG
} from '../data/catalogs';
import {
  BenchGeometryModel,
  CuttingSettings,
  PurchaseItem,
  SheetMaterial,
  WoodSpecies
} from '../types/workbench';
import { summarizeBarCounts } from './optimizer/tTrackBarOptimizer';
import { ProjectCuttingSummary, resolveBarLengthMm, resolveSheetDimensions } from './cuttingGroups';

function estimateSheetPrice(material: string, thicknessMm: number): number {
  const base =
    SHEET_MATERIAL_CATALOG[material as SheetMaterial]?.pricePerSheet18mmBRL ?? 230;
  const thickFactor = thicknessMm / 18;
  return Math.round(base * thickFactor);
}

function estimateBarPrice(
  material: string,
  thicknessMm: number,
  widthMm: number,
  barLengthMm: number
): number {
  const speciesMult =
    WOOD_SPECIES_CATALOG[material as WoodSpecies]?.priceMultiplier ?? 1.0;
  const secId = `${Math.min(thicknessMm, widthMm)}x${Math.max(thicknessMm, widthMm)}`;
  const known = ALL_LUMBER_SECTIONS[secId];
  const pricePerM = known
    ? known.defaultPricePerMeterBRL
    : Math.max(6, (thicknessMm * widthMm) / 240);
  return Math.round(pricePerM * speciesMult * (barLengthMm / 1000) * 100) / 100;
}

export function syncPurchasesFromModel(
  model: BenchGeometryModel,
  cutting: ProjectCuttingSummary,
  settings: CuttingSettings,
  existing: PurchaseItem[]
): PurchaseItem[] {
  const existingBySource = new Map<string, PurchaseItem>();
  const customItems: PurchaseItem[] = [];

  for (const item of existing) {
    if (item.isCustom) {
      customItems.push(item);
    } else {
      existingBySource.set(item.sourceKey, item);
    }
  }

  const synced: PurchaseItem[] = [];
  const barLen = resolveBarLengthMm(settings);

  const upsert = (
    sourceKey: string,
    base: Omit<PurchaseItem, 'id' | 'sourceKey' | 'purchased'>
  ) => {
    const prev = existingBySource.get(sourceKey);
    synced.push({
      id: prev?.id ?? `item_${sourceKey.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
      sourceKey,
      name: base.name,
      category: base.category,
      spec: base.spec,
      qty: base.qty,
      unit: base.unit,
      unitPriceBRL: prev ? prev.unitPriceBRL : base.unitPriceBRL,
      purchased: prev ? prev.purchased : false,
      notes: prev?.notes ?? base.notes
    });
  };

  // 1. Chapas 2D
  for (const plan of cutting.sheetPlans) {
    if (plan.totalSheets <= 0) continue;
    const { widthMm: sheetW, heightMm: sheetH } = resolveSheetDimensions(settings, plan.groupKey);
    upsert(plan.groupKey, {
      name: `Chapa ${plan.material} ${plan.thicknessMm} mm`,
      category: 'Chapas',
      spec: `${sheetW} × ${sheetH} mm • ${plan.totalPieces} peça(s) • aprov. ${plan.overallEfficiencyPct.toFixed(0)}%`,
      qty: plan.totalSheets,
      unit: 'chapa',
      unitPriceBRL: estimateSheetPrice(plan.material, plan.thicknessMm)
    });
  }

  // 2. Barrotes / Caibros / Sarrafos 1D
  for (const lp of cutting.linearPlans) {
    if (lp.totalBars <= 0 || lp.groupKey.startsWith('ttrack::')) continue;
    upsert(lp.groupKey, {
      name: `${lp.material} — ${lp.sectionLabel}`,
      category: 'Madeira Maciça',
      spec: `Barras de ${(barLen / 1000).toFixed(2).replace('.', ',')} m • ${lp.totalPieces} corte(s) • ${lp.totalUsedM.toFixed(2)} m úteis (${lp.efficiencyPct.toFixed(0)}%)`,
      qty: lp.totalBars,
      unit: 'barra',
      unitPriceBRL: estimateBarPrice(lp.material, lp.thicknessMm, lp.widthMm, barLen)
    });
  }

  const tTrackPlan = cutting.linearPlans.find((lp) => lp.groupKey === 'ttrack::19x9.5');

  // 3. Ferragens & Insumos
  for (const hw of model.hardware) {
    if (hw.id === 'hw_ttrack' && tTrackPlan) {
      const buyMeters = Math.round(tTrackPlan.totalStockM * 100) / 100;
      const breakdown = summarizeBarCounts(tTrackPlan.bars)
        .map((c) => `${c.qty}× ${(c.lengthMm / 1000).toFixed(2).replace('.', ',')} m`)
        .join(' + ');
      upsert(`hw::${hw.id}`, {
        name: hw.name,
        category: hw.category,
        spec: `${hw.spec} • ${tTrackPlan.totalUsedM.toFixed(2)} m úteis (${breakdown}, aprov. ${tTrackPlan.efficiencyPct.toFixed(0)}%)`,
        qty: buyMeters,
        unit: 'm',
        unitPriceBRL: 65
      });
      continue;
    }
    upsert(`hw::${hw.id}`, {
      name: hw.name,
      category: hw.category,
      spec: hw.spec,
      qty: hw.qty,
      unit: hw.unit,
      unitPriceBRL: hw.defaultUnitPriceBRL
    });
  }

  return [...synced, ...customItems];
}

export function exportBomToCsv(projectName: string, items: PurchaseItem[]): void {
  const headers = [
    'Status',
    'Categoria',
    'Material / Item',
    'Especificação',
    'Quantidade',
    'Unidade',
    'Preço Unitário (R$)',
    'Subtotal (R$)'
  ];

  const escapeCsv = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(';') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows = items.map((it) => [
    it.purchased ? 'Comprado' : 'Pendente',
    it.category,
    it.name,
    it.spec,
    it.qty,
    it.unit,
    it.unitPriceBRL.toFixed(2).replace('.', ','),
    (it.qty * it.unitPriceBRL).toFixed(2).replace('.', ',')
  ]);

  const total = items.reduce((acc, it) => acc + it.qty * it.unitPriceBRL, 0);
  rows.push(['', '', 'TOTAL ESTIMADO', '', '', '', '', total.toFixed(2).replace('.', ',')]);

  const csvContent =
    '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCsv).join(';')).join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const slug = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bancada';
  link.download = `lista-materiais-${slug}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
