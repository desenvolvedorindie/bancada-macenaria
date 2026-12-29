export type CuttingUnit = 'mm' | 'cm';

export function formatCutVal(mm: number, unit: CuttingUnit): string {
  if (unit === 'mm') return String(Math.round(mm));
  const cm = Math.round(mm) / 10;
  return Number.isInteger(cm) ? String(cm) : cm.toFixed(1).replace('.', ',');
}

export function formatCutDim(mm: number, unit: CuttingUnit): string {
  return `${formatCutVal(mm, unit)} ${unit}`;
}

export function formatCutBox(valsMm: number[], unit: CuttingUnit, sep = ' × '): string {
  return `${valsMm.map((v) => formatCutVal(v, unit)).join(sep)} ${unit}`;
}

export function formatSectionLabel(sectionLabel: string, unit: CuttingUnit): string {
  if (unit === 'mm') return sectionLabel;
  const nums = sectionLabel.match(/\d+(?:[.,]\d+)?/g);
  if (!nums || nums.length < 2) return sectionLabel;
  const vals = nums.map((n) => Number(n.replace(',', '.')));
  return formatCutBox(vals, 'cm', '×');
}
