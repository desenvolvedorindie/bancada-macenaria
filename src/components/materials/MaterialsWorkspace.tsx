import React, { useEffect, useMemo, useState } from 'react';
import { getUrlParam, setUrlParams } from '../../utils/urlState';
import { Download, Plus, Printer, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';
import { PurchaseCategory } from '../../types/workbench';
import { exportBomToCsv } from '../../utils/bomSync';
import { printBomReport } from '../../utils/printPlans';

const CATEGORIES: Array<'Todas' | PurchaseCategory> = [
  'Todas',
  'Chapas',
  'Madeira Maciça',
  'Rodízios & Movimento',
  'Dobradiças & Trincos',
  'Parafusos & Fixação',
  'Acabamento & Cola',
  'Extras'
];

const formatBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    Number.isFinite(v) ? v : 0
  );

export const MaterialsWorkspace: React.FC = () => {
  const {
    currentProject,
    purchases,
    updatePurchaseItem,
    addCustomPurchaseItem,
    deletePurchaseItem,
    resetDefaultPrices
  } = useWorkbench();

  const [categoryFilter, setCategoryFilter] = useState<'Todas' | PurchaseCategory>(() => {
    const c = getUrlParam('matCat');
    return c && CATEGORIES.includes(c as 'Todas' | PurchaseCategory)
      ? (c as 'Todas' | PurchaseCategory)
      : 'Todas';
  });

  useEffect(() => {
    setUrlParams({ matCat: categoryFilter });
  }, [categoryFilter]);
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSpec, setNewSpec] = useState('');
  const [newQty, setNewQty] = useState(1);
  const [newUnit, setNewUnit] = useState('un');
  const [newPrice, setNewPrice] = useState(0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchases.filter((it) => {
      if (categoryFilter !== 'Todas' && it.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.spec.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q)
      );
    });
  }, [purchases, categoryFilter, search]);

  const stats = useMemo(() => {
    const totalBRL = purchases.reduce((acc, it) => acc + it.qty * it.unitPriceBRL, 0);
    const purchasedBRL = purchases
      .filter((it) => it.purchased)
      .reduce((acc, it) => acc + it.qty * it.unitPriceBRL, 0);
    const boughtCount = purchases.filter((it) => it.purchased).length;
    return {
      totalBRL,
      purchasedBRL,
      remainingBRL: Math.max(0, totalBRL - purchasedBRL),
      boughtCount,
      totalCount: purchases.length
    };
  }, [purchases]);

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addCustomPurchaseItem({
      name: newName.trim(),
      category: 'Extras',
      spec: newSpec.trim() || 'Item adicional do projeto',
      qty: Math.max(1, newQty),
      unit: newUnit.trim() || 'un',
      unitPriceBRL: Math.max(0, newPrice),
      purchased: false
    });
    setNewName('');
    setNewSpec('');
    setNewQty(1);
    setNewPrice(0);
    setShowAddForm(false);
  };

  return (
    <div
      className="planar-workspace"
      style={{ flexDirection: 'column', padding: 16, gap: 12, overflow: 'hidden' }}
    >
      {/* KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Orçamento Total Estimado</span>
          <span className="kpi-value" style={{ color: 'var(--primary)' }}>
            {formatBRL(stats.totalBRL)}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Já Comprado</span>
          <span className="kpi-value" style={{ color: 'var(--success)' }}>
            {formatBRL(stats.purchasedBRL)}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Falta Comprar</span>
          <span className="kpi-value" style={{ color: 'var(--accent)' }}>
            {formatBRL(stats.remainingBRL)}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Checklist de Itens</span>
          <span className="kpi-value">
            {stats.boughtCount} / {stats.totalCount}
          </span>
        </div>
      </div>

      {/* Barra de Filtros e Ações */}
      <div
        className="card"
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 12px'
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <div style={{ position: 'relative', width: 220 }}>
            <Search
              size={13}
              style={{
                position: 'absolute',
                left: 9,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)'
              }}
            />
            <input
              className="input"
              style={{ paddingLeft: 28 }}
              placeholder="Buscar material..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`btn ${categoryFilter === cat ? 'active' : ''}`}
              style={{ padding: '4px 8px', fontSize: 11.5 }}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn" onClick={() => setShowAddForm((v) => !v)}>
            <Plus size={13} /> Item Extra
          </button>
          <button className="btn" onClick={resetDefaultPrices} title="Restaurar preços estimados padrão">
            <RotateCcw size={13} /> Preços Padrão
          </button>
          <button className="btn" onClick={() => exportBomToCsv(currentProject.name, purchases)}>
            <Download size={13} /> CSV
          </button>
          <button
            className="btn btn-primary"
            onClick={() => printBomReport(currentProject.name, purchases)}
          >
            <Printer size={13} /> Imprimir / PDF
          </button>
        </div>
      </div>

      {/* Formulário de Item Customizado */}
      {showAddForm && (
        <form
          onSubmit={handleAddCustom}
          className="card"
          style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 8 }}
        >
          <div style={{ flex: 2, minWidth: 180 }}>
            <label className="field-label">Nome do Item</label>
            <input
              className="input"
              required
              placeholder="Ex: Lixa 120 e 220 / Broca escareadora"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <div style={{ flex: 2, minWidth: 180 }}>
            <label className="field-label">Especificação</label>
            <input
              className="input"
              placeholder="Detalhes opcionais"
              value={newSpec}
              onChange={(e) => setNewSpec(e.target.value)}
            />
          </div>
          <div style={{ width: 80 }}>
            <label className="field-label">Qtd</label>
            <input
              type="number"
              className="input"
              min={1}
              value={newQty}
              onChange={(e) => setNewQty(Number(e.target.value))}
            />
          </div>
          <div style={{ width: 80 }}>
            <label className="field-label">Unid.</label>
            <input
              className="input"
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
            />
          </div>
          <div style={{ width: 110 }}>
            <label className="field-label">Preço Unit. (R$)</label>
            <input
              type="number"
              className="input"
              min={0}
              step="0.50"
              value={newPrice}
              onChange={(e) => setNewPrice(Number(e.target.value))}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Adicionar
          </button>
        </form>
      )}

      {/* Tabela de Materiais */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-color)',
          borderRadius: 10
        }}
      >
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 42, textAlign: 'center' }}>OK</th>
              <th style={{ width: 145 }}>Categoria</th>
              <th>Material / Ferragem</th>
              <th>Especificação (sincronizada do 3D e Corte)</th>
              <th style={{ width: 90 }}>Qtd</th>
              <th style={{ width: 130 }}>Preço Unit. (R$)</th>
              <th style={{ width: 120 }}>Subtotal</th>
              <th style={{ width: 44 }}></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr
                key={item.id}
                style={{ opacity: item.purchased ? 0.62 : 1 }}
              >
                <td style={{ textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    checked={item.purchased}
                    onChange={(e) => updatePurchaseItem(item.id, { purchased: e.target.checked })}
                  />
                </td>
                <td>
                  <span className="badge badge-info">{item.category}</span>
                </td>
                <td style={{ fontWeight: 700, textDecoration: item.purchased ? 'line-through' : 'none' }}>
                  {item.name}
                </td>
                <td style={{ color: 'var(--text-muted)' }}>{item.spec}</td>
                <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                  {item.qty} {item.unit}
                </td>
                <td>
                  <input
                    type="number"
                    className="input"
                    style={{ width: 105, fontFamily: 'var(--font-mono)' }}
                    min={0}
                    step="0.50"
                    value={item.unitPriceBRL}
                    onChange={(e) =>
                      updatePurchaseItem(item.id, {
                        unitPriceBRL: Math.max(0, Number(e.target.value))
                      })
                    }
                  />
                </td>
                <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--primary)' }}>
                  {formatBRL(item.qty * item.unitPriceBRL)}
                </td>
                <td>
                  {item.isCustom && (
                    <button
                      className="btn btn-icon btn-danger"
                      onClick={() => deletePurchaseItem(item.id)}
                      title="Remover item extra"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
