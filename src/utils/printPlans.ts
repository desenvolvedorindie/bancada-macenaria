import { CuttingUnit, formatCutBox, formatCutDim, formatSectionLabel } from '../components/cutting/cuttingUnit';
import { PurchaseItem } from '../types/workbench';
import { LinearCuttingGroupResult } from './cuttingOptimizer1D';
import { CuttingResult2D } from './cuttingOptimizer2D';
import { WeightAnalysisReport } from './weightAnalysis';

const PALETTE = [
  { fill: '#e0f2fe', stroke: '#0284c7', text: '#0369a1' },
  { fill: '#d1fae5', stroke: '#059669', text: '#047857' },
  { fill: '#fef3c7', stroke: '#d97706', text: '#b45309' },
  { fill: '#ede9fe', stroke: '#7c3aed', text: '#6d28d9' },
  { fill: '#ffe4e6', stroke: '#e11d48', text: '#be123c' },
  { fill: '#cffafe', stroke: '#0891b2', text: '#0e7490' }
];

const BAR_COLORS = ['#0284c7', '#059669', '#d97706', '#7c3aed', '#db2777', '#0d9488'];

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatBRL(v: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    Number.isFinite(v) ? v : 0
  );
}

function openPrintDoc(title: string, bodyHtml: string): void {
  const win = window.open('', '_blank');
  if (!win) {
    alert('Permita pop-ups no navegador para visualizar e imprimir / salvar em PDF.');
    return;
  }

  win.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(title)}</title>
<style>
  * { box-sizing: border-box; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
  body { margin: 20px; color: #0f172a; background: #fff; }
  h1, h2, h3 { margin: 0 0 8px 0; }
  .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 10px; border-bottom: 2px solid #e2e8f0; }
  .btn { background: #0284c7; color: #fff; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 700; cursor: pointer; }
  .page { page-break-after: always; margin-bottom: 28px; }
  .page:last-child { page-break-after: auto; }
  .meta { font-size: 12px; color: #475569; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
  th { background: #f1f5f9; font-weight: 700; }
  .badge { display: inline-block; padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #e0f2fe; color: #0369a1; }
  @media print { .no-print { display: none !important; } body { margin: 8mm; } }
</style>
</head>
<body>
  <div class="toolbar no-print">
    <strong>${escapeHtml(title)}</strong>
    <button class="btn" onclick="window.print()">Imprimir / Salvar PDF</button>
  </div>
  ${bodyHtml}
</body>
</html>`);
  win.document.close();
}

export function printSheetCuttingPlan(
  projectName: string,
  plans: CuttingResult2D[],
  unit: CuttingUnit = 'mm'
): void {
  let html = '';
  let sheetCounter = 1;

  for (const plan of plans) {
    for (const sheet of plan.sheets) {
      const piecesSvg = sheet.placedPieces
        .map((p, idx) => {
          const c = PALETTE[idx % PALETTE.length];
          const fs = Math.min(28, Math.max(12, p.w / 22));
          return `<g transform="translate(${p.x}, ${p.y})">
            <rect width="${p.w}" height="${p.h}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2" />
            <text x="${p.w / 2}" y="${p.h / 2 - 10}" text-anchor="middle" fill="#0f172a" font-size="${fs}" font-weight="700">${escapeHtml(p.label)}</text>
            <text x="${p.w / 2}" y="${p.h / 2 + 16}" text-anchor="middle" fill="${c.text}" font-size="${Math.max(11, fs - 3)}" font-weight="700">${formatCutBox([p.w, p.h], unit)} ${p.rotated ? '↻' : ''}</text>
          </g>`;
        })
        .join('');

      const rows = sheet.placedPieces
        .map(
          (p, idx) => `<tr>
            <td>#${idx + 1}</td>
            <td><strong>${escapeHtml(p.label)}</strong></td>
            <td>${escapeHtml(p.module)}</td>
            <td>X=${formatCutDim(p.x, unit)}, Y=${formatCutDim(p.y, unit)}</td>
            <td><strong>${formatCutBox([p.w, p.h], unit)}</strong> ${p.rotated ? '(90°)' : ''}</td>
          </tr>`
        )
        .join('');

      html += `<div class="page">
        <h2>CHAPA ${String(sheetCounter++).padStart(2, '0')} — ${escapeHtml(plan.material)} ${formatCutDim(plan.thicknessMm, unit)}</h2>
        <div class="meta">
          Projeto: <strong>${escapeHtml(projectName)}</strong> • Chapa: ${formatCutBox([sheet.sheetWidthMm, sheet.sheetHeightMm], unit)} • Refilo: ${formatCutDim(sheet.marginMm, unit)} • Serra: ${formatCutDim(sheet.kerfMm, unit)} •
          <span class="badge">Aproveitamento: ${sheet.efficiencyPct.toFixed(1)}%</span>
        </div>
        <svg viewBox="0 0 ${sheet.sheetWidthMm} ${sheet.sheetHeightMm}" style="width:100%;max-height:420px;border:2px solid #334155;background:#fefce8;">
          <rect x="${sheet.marginMm}" y="${sheet.marginMm}" width="${sheet.sheetWidthMm - 2 * sheet.marginMm}" height="${sheet.sheetHeightMm - 2 * sheet.marginMm}" fill="none" stroke="#94a3b8" stroke-dasharray="10,6" stroke-width="2" />
          ${piecesSvg}
        </svg>
        <table>
          <thead><tr><th>#</th><th>Peça</th><th>Módulo</th><th>Posição</th><th>Corte Final</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
    }
  }

  openPrintDoc(`Plano de Corte 2D — ${projectName}`, html || '<p>Nenhuma chapa para imprimir.</p>');
}

export function printLinearCuttingPlan(
  projectName: string,
  groups: LinearCuttingGroupResult[],
  unit: CuttingUnit = 'mm'
): void {
  const html = groups
    .map((g) => {
      const barsHtml = g.bars
        .map((bar) => {
          let cursor = 0;
          const rects = bar.segments
            .map((seg, idx) => {
              const x = cursor;
              cursor += seg.lengthMm + g.kerfMm;
              const col = BAR_COLORS[idx % BAR_COLORS.length];
              const labelFontSize = Math.min(14, Math.max(7.5, Math.floor((seg.lengthMm - 14) / Math.max(1, seg.label.length * 0.56))));
              return `<g transform="translate(${x}, 4)">
                <rect width="${seg.lengthMm}" height="46" rx="4" fill="${col}" />
                <text x="${seg.lengthMm / 2}" y="22" text-anchor="middle" fill="#fff" font-size="22" font-weight="700">${formatCutDim(seg.lengthMm, unit)}</text>
                <text x="${seg.lengthMm / 2}" y="40" text-anchor="middle" fill="#e2e8f0" font-size="${labelFontSize}">${escapeHtml(seg.label)}</text>
              </g>`;
            })
            .join('');

          return `<div style="margin-bottom:14px;">
            <div style="font-size:12px;font-weight:700;margin-bottom:4px;">
              Barra #${bar.barIndex} — Uso: ${formatCutDim(bar.usedMm, unit)} (${bar.efficiencyPct.toFixed(1)}%) • Retalho: ${formatCutDim(bar.wasteMm, unit)}
            </div>
            <svg viewBox="0 0 ${bar.barLengthMm} 54" style="width:100%;height:46px;border:1px solid #94a3b8;background:#f8fafc;border-radius:4px;">
              ${rects}
            </svg>
          </div>`;
        })
        .join('');

      return `<div class="page">
        <h2>${escapeHtml(g.material)} — Seção ${escapeHtml(formatSectionLabel(g.sectionLabel, unit))}</h2>
        <div class="meta">
          Projeto: <strong>${escapeHtml(projectName)}</strong> • Barras comerciais de ${formatCutDim(g.barLengthMm, unit)} • Total: <strong>${g.totalBars} barra(s)</strong> • Serra: ${formatCutDim(g.kerfMm, unit)} •
          <span class="badge">Aproveitamento: ${g.efficiencyPct.toFixed(1)}%</span>
        </div>
        ${barsHtml}
      </div>`;
    })
    .join('');

  openPrintDoc(`Plano de Corte Linear (Barrotes) — ${projectName}`, html || '<p>Nenhum barrote para imprimir.</p>');
}

export function printBomReport(projectName: string, items: PurchaseItem[]): void {
  const total = items.reduce((acc, it) => acc + it.qty * it.unitPriceBRL, 0);
  const rows = items
    .map(
      (it) => `<tr>
        <td>${it.purchased ? '☑' : '☐'}</td>
        <td>${escapeHtml(it.category)}</td>
        <td><strong>${escapeHtml(it.name)}</strong></td>
        <td>${escapeHtml(it.spec)}</td>
        <td>${it.qty} ${escapeHtml(it.unit)}</td>
        <td>${formatBRL(it.unitPriceBRL)}</td>
        <td><strong>${formatBRL(it.qty * it.unitPriceBRL)}</strong></td>
      </tr>`
    )
    .join('');

  const html = `
    <h2>Lista de Materiais e Orçamento — ${escapeHtml(projectName)}</h2>
    <div class="meta">Total de itens: <strong>${items.length}</strong> • Valor estimado total: <strong>${formatBRL(total)}</strong></div>
    <table>
      <thead>
        <tr><th>OK</th><th>Categoria</th><th>Item</th><th>Especificação</th><th>Qtd</th><th>Unitário</th><th>Subtotal</th></tr>
      </thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr><td colspan="6" style="text-align:right;font-weight:800;">TOTAL ESTIMADO</td><td style="font-weight:800;">${formatBRL(total)}</td></tr>
      </tfoot>
    </table>
  `;

  openPrintDoc(`Lista de Materiais — ${projectName}`, html);
}

export function printWeightReport(projectName: string, report: WeightAnalysisReport): void {
  const placementLabel = (p: string) =>
    p === 'wall_folded' ? 'Sobe p/ Parede' : p === 'bench_removable' ? 'Removível' : 'Fixo na Parede';

  const rows = report.entries
    .map(
      (e) => `<tr>
        <td><strong>${escapeHtml(e.name)}</strong></td>
        <td>${escapeHtml(e.module)}</td>
        <td>${escapeHtml(e.material)} (${escapeHtml(e.densityLabel)})</td>
        <td>${escapeHtml(e.spec)}</td>
        <td>${e.qty} ${escapeHtml(e.unit)}</td>
        <td>${e.unitWeightKg.toFixed(2)} kg</td>
        <td><strong>${e.totalWeightKg.toFixed(2)} kg</strong></td>
        <td>${e.placement === 'wall_fixed' ? '—' : `${e.sharePct.toFixed(1)}%`}</td>
        <td>${placementLabel(e.placement)}</td>
      </tr>`
    )
    .join('');

  const html = `
    <h2>Relatório de Pesos & Cargas — ${escapeHtml(projectName)}</h2>
    <div class="meta">
      Peso Total da Bancada: <strong>${report.totalBenchKg} kg</strong> •
      Peso Pendurado na Parede: <strong>${report.wallMountedKg} kg</strong> •
      Esforço p/ Bascular: <strong>~${report.liftEffortWithStretchersKgf} kgf</strong> •
      Capacidade 4 Rodízios: <strong>${report.castersTotalCapacityKg} kg</strong>
      (${report.shearPerBoltKg} kg/bucha no barrote de parede)
    </div>
    <table>
      <thead>
        <tr><th>Peça / Item</th><th>Módulo</th><th>Material</th><th>Dimensão / Espec.</th><th>Qtd</th><th>Unit.</th><th>Total</th><th>%</th><th>Destino</th></tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;

  openPrintDoc(`Relatório de Pesos — ${projectName}`, html);
}
