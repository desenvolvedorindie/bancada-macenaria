import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, Search, Wrench } from 'lucide-react';
import { useWorkbench } from '../../context/WorkbenchContext';

type ToolCategory = 'Elétricas' | 'Brocas & Gabaritos' | 'Manuais & Medição' | 'EPIs';

interface ToolItem {
  id: string;
  name: string;
  category: ToolCategory;
  spec: string;
  usedIn: string;
  required: boolean;
}

const STORAGE_KEY = 'bancada_studio_owned_tools_v1';

const CATEGORIES: Array<'Todas' | ToolCategory> = [
  'Todas',
  'Elétricas',
  'Brocas & Gabaritos',
  'Manuais & Medição',
  'EPIs'
];

export const ToolsWorkspace: React.FC = () => {
  const { currentProject, model } = useWorkbench();
  const cfg = currentProject.config;
  const { dims } = model;

  const [categoryFilter, setCategoryFilter] = useState<'Todas' | ToolCategory>('Todas');
  const [search, setSearch] = useState('');
  const [ownedIds, setOwnedIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ownedIds));
    } catch {
      // ignora erro de cota
    }
  }, [ownedIds]);

  const tools = useMemo<ToolItem[]>(() => {
    const list: ToolItem[] = [
      // Elétricas
      {
        id: 'tool_circular_saw',
        name: 'Serra Circular Manual (c/ Trilho ou Guia) ou Esquadrejadeira',
        category: 'Elétricas',
        spec: 'Disco p/ madeira/MDF 24–60 dentes',
        usedIn: 'Corte do tampo, longarinas, cabeceiras, painel de parede e cavas meia-madeira',
        required: true
      },
      {
        id: 'tool_drill_driver',
        name: 'Parafusadeira / Furadeira a Bateria (12V–20V)',
        category: 'Elétricas',
        spec: 'Mandril 10–13 mm com controle de torque',
        usedIn: 'Montagem do quadro, dobradiças, fechos GH-4001, rodízios e Pocket Holes',
        required: true
      },
      {
        id: 'tool_hammer_drill',
        name: 'Martelete Perfurador (ou Furadeira de Impacto)',
        category: 'Elétricas',
        spec: 'Compatível com broca de alvenaria Ø 12 mm',
        usedIn: `Fixação do barrote (${Math.round(dims.wallLedgerHeightMm)} mm), painel e calços dos ferrolhos na parede`,
        required: true
      },
      {
        id: 'tool_orbital_sander',
        name: 'Lixadeira Roto-Orbital',
        category: 'Elétricas',
        spec: 'Discos grão 120, 180 e 220',
        usedIn: 'Acabamento e quebra de quinas vivas antes da seladora/verniz',
        required: true
      },
      {
        id: 'tool_router',
        name: 'Tupia Laminadora ou de Coluna',
        category: 'Elétricas',
        spec: 'Pinça 6 mm / 8 mm com guia paralela',
        usedIn: [
          'Arredondamento de bordas e quinas (fresa roundover)',
          cfg.includeTTrack ? 'Canaletas T-Track (19 × 9,5 mm)' : '',
          cfg.includeRouterTable ? 'Rebaixo de 5 mm da placa RT0700CX3' : ''
        ]
          .filter(Boolean)
          .join(' + '),
        required: true
      },
      ...(cfg.includeTableSaw || cfg.includeRouterTable || cfg.includeBottomShelf
        ? [
            {
              id: 'tool_jigsaw',
              name: 'Serra Tico-Tico',
              category: 'Elétricas' as const,
              spec: 'Lâmina para corte limpo em compensado/madeira',
              usedIn: [
                cfg.includeTableSaw ? 'Recorte em U da Bosch GTS 254' : '',
                cfg.includeRouterTable ? 'Abertura interna da placa da tupia' : '',
                cfg.includeBottomShelf ? 'Recortes dos 4 pés na 2ª prateleira' : ''
              ]
                .filter(Boolean)
                .join(' + '),
              required: true
            }
          ]
        : []),

      // Brocas & Gabaritos
      {
        id: 'tool_pocket_jig',
        name: 'Gabarito Pocket Hole',
        category: 'Brocas & Gabaritos',
        spec: 'Ajustado p/ chapa de ' + (dims.apronT ?? cfg.topThicknessMm) + ' mm',
        usedIn: 'Guiar furação inclinada dos rasgos Pocket Hole na caixa estrutural',
        required: true
      },
      {
        id: 'tool_pocket_step_bit',
        name: 'Broca Escalonada p/ Pocket Hole (c/ Limitador)',
        category: 'Brocas & Gabaritos',
        spec: 'Ø 9,5 mm (3/8") com anel limitador de profundidade',
        usedIn: 'Usinagem dos rasgos Pocket Hole nas longarinas e cabeceiras',
        required: true
      },
      {
        id: 'tool_long_driver_bit',
        name: 'Ponta Longa para Parafusadeira (150 mm)',
        category: 'Brocas & Gabaritos',
        spec: 'PH2 ou SQ2 magnética (comprimento ≥ 150 mm)',
        usedIn: 'Aperto dos parafusos dentro dos rasgos Pocket Hole sem bater na madeira',
        required: true
      },
      {
        id: 'tool_forstner_15',
        name: 'Broca Forstner ou Chata Ø 15 mm (ou 16 mm)',
        category: 'Brocas & Gabaritos',
        spec: 'Corte limpo sem lascar o compensado',
        usedIn: '2 furos na longarina frontal do quadro para encaixe dos trincos ferrolho da parede',
        required: true
      },
      ...(cfg.includeDogHoles
        ? [
            {
              id: 'tool_forstner_dog',
              name: `Broca Forstner Ø ${cfg.dogHoleDiameterMm ?? 20} mm`,
              category: 'Brocas & Gabaritos' as const,
              spec: `Diâmetro exato ${cfg.dogHoleDiameterMm ?? 20} mm para Bench Dogs sem folga`,
              usedIn: 'Furação da malha de Dog Holes no tampo',
              required: true
            },
            {
              id: 'tool_drill_guide',
              name: 'Guia Vertical de Furação (90°)',
              category: 'Brocas & Gabaritos' as const,
              spec: 'Gabarito de furo perpendicular para furadeira manual',
              usedIn: 'Garantir furos de Dog Holes exatamente a 90° no tampo',
              required: true
            }
          ]
        : []),
      {
        id: 'tool_router_roundover',
        name: 'Fresas de Arredondamento (Roundover) c/ Rolamento (R3 mm e R12,7 mm / ½")',
        category: 'Brocas & Gabaritos',
        spec: 'Haste 6 mm ou 1/4" com rolamento guia (R3 mm quebra-quina + R12,7 mm batente)',
        usedIn: 'Quebra-quina R2–R3 mm no tampo/lado interno do batente e arredondamento R12–R14 mm na crista frontal do batente de parede',
        required: true
      },
      ...(cfg.includeTTrack
        ? [
            {
              id: 'tool_router_bit_ttrack',
              name: 'Fresa Reta p/ Tupia Ø 19 mm (ou Ø 10–12 mm em 2 passes)',
              category: 'Brocas & Gabaritos' as const,
              spec: 'Haste compatível com sua tupia, profundidade 9,5 mm',
              usedIn: 'Fresagem dos canais para trilhos T-Track rentes ao tampo',
              required: true
            }
          ]
        : []),
      {
        id: 'tool_wood_bits',
        name: 'Jogo de Brocas p/ Madeira (Ø 3, 4, 5, 6, 8, 10 mm)',
        category: 'Brocas & Gabaritos',
        spec: 'Aço rápido ou ponta centralizadora',
        usedIn: 'Pré-furos estruturais, dobradiças, puxadores e passagem de parafusos',
        required: true
      },
      {
        id: 'tool_countersink',
        name: 'Escareador para Madeira',
        category: 'Brocas & Gabaritos',
        spec: 'Conicidade padrão para parafusos cabeça chata',
        usedIn: 'Rebaixar cabeças de parafusos rente à superfície da madeira',
        required: true
      },
      {
        id: 'tool_masonry_bit',
        name: 'Broca de Wídea / SDS-Plus Ø 12 mm',
        category: 'Brocas & Gabaritos',
        spec: 'Comprimento útil ≥ 120 mm',
        usedIn: 'Furação na alvenaria para buchas S12 / parabolts do barrote e parede',
        required: true
      },

      // Manuais & Medição
      {
        id: 'tool_clamps',
        name: 'Grampos / Sargentos (mín. 4 unidades)',
        category: 'Manuais & Medição',
        spec: 'Abertura 300–600 mm (ou barra longa p/ tampo duplo)',
        usedIn: 'Prensagem da caixa no tampo, esquadro do quadro e colagem',
        required: true
      },
      {
        id: 'tool_chisel',
        name: 'Formão (16–20 mm)',
        category: 'Manuais & Medição',
        spec: 'Lâmina afiada p/ limpeza de cavas',
        usedIn: 'Limpeza e ajuste das cavas meia-madeira nas travessas e sarrafos das pernas',
        required: true
      },
      {
        id: 'tool_mallet',
        name: 'Macete de Borracha ou Madeira',
        category: 'Manuais & Medição',
        spec: 'Batida macia para não marcar as peças',
        usedIn: 'Apoio ao formão e encaixe das travessas meia-madeira',
        required: true
      },
      {
        id: 'tool_tape_measure',
        name: 'Trena (5 m)',
        category: 'Manuais & Medição',
        spec: 'Trava firme e fita larga (≥ 19 mm)',
        usedIn: 'Marcação e conferência de todas as peças e vãos',
        required: true
      },
      {
        id: 'tool_square',
        name: 'Esquadro (Carpinteiro ou Combinado)',
        category: 'Manuais & Medição',
        spec: '90° conferido (300 mm recomendado)',
        usedIn: 'Conferência de esquadro do quadro estrutural, pernas e cortes',
        required: true
      },
      {
        id: 'tool_level',
        name: 'Nível Bolha ou Laser (≥ 80 cm)',
        category: 'Manuais & Medição',
        spec: 'Precisão p/ nivelamento em alvenaria',
        usedIn: 'Nivelamento do barrote de parede e prumo dos calços dos ferrolhos',
        required: true
      },
      {
        id: 'tool_wrenches',
        name: 'Chave Combinada / Soquete (10 mm, 13 mm e 17 mm)',
        category: 'Manuais & Medição',
        spec: 'Catraca facilita aperto em cantos',
        usedIn: 'Aperto dos parafusos sextavados dos rodízios, chumbadores da parede e contraporcas GH-4001',
        required: true
      },
      {
        id: 'tool_brush_roller',
        name: 'Pincel ou Rolo de Espuma',
        category: 'Manuais & Medição',
        spec: 'Para aplicação uniforme de seladora/verniz',
        usedIn: 'Aplicação de Seladora/Verniz PU fosco nas chapas e madeira maciça',
        required: true
      },
      {
        id: 'tool_glue_spreader',
        name: 'Espátula para Cola',
        category: 'Manuais & Medição',
        spec: 'Plástica ou dentada',
        usedIn: 'Espalhamento uniforme de Cola PVA no tampo duplo e junções',
        required: true
      },

      // EPIs
      {
        id: 'tool_epi_glasses',
        name: 'Óculos de Proteção',
        category: 'EPIs',
        spec: 'Lente transparente anti-impacto',
        usedIn: 'Proteção contra cavacos e poeira em todos os cortes e furações',
        required: true
      },
      {
        id: 'tool_epi_ear',
        name: 'Protetor Auricular',
        category: 'EPIs',
        spec: 'Tipo concha ou plugue (≥ 20 dB NRR)',
        usedIn: 'Proteção auditiva ao operar serra circular, tupia e martelete',
        required: true
      },
      {
        id: 'tool_epi_mask',
        name: 'Máscara PFF2 (ou Respirador)',
        category: 'EPIs',
        spec: 'Filtro para poeira fina de madeira/MDF e alvenaria',
        usedIn: 'Lixamento, fresagem, cortes e furação na parede',
        required: true
      },
      {
        id: 'tool_epi_gloves',
        name: 'Luvas de Proteção',
        category: 'EPIs',
        spec: 'Tátil / raspa fina para manuseio de chapas',
        usedIn: 'Movimentação de chapas, madeira maciça e montagem na parede',
        required: true
      }
    ];
    return list;
  }, [cfg, dims.apronT, dims.wallLedgerHeightMm]);

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tools.filter((t) => {
      if (categoryFilter !== 'Todas' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.spec.toLowerCase().includes(q) ||
        t.usedIn.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [tools, categoryFilter, search]);

  const ownedCount = tools.filter((t) => ownedIds[t.id]).length;
  const missingCount = tools.length - ownedCount;

  const toggleOwned = (id: string) => {
    setOwnedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div
      className="planar-workspace"
      style={{ flexDirection: 'column', padding: 16, gap: 12, overflow: 'auto' }}
    >
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Ferramentas do Projeto</span>
          <span className="kpi-value" style={{ color: 'var(--primary)' }}>
            {tools.length} itens
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Lista completa para corte, furação e montagem
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Já Tenho</span>
          <span className="kpi-value" style={{ color: 'var(--success)' }}>
            {ownedCount}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {tools.length > 0 ? `${Math.round((ownedCount / tools.length) * 100)}% do checklist` : '0%'}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Faltam / Providenciar</span>
          <span
            className="kpi-value"
            style={{ color: missingCount > 0 ? 'var(--accent)' : 'var(--success)' }}
          >
            {missingCount}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {missingCount > 0 ? 'Itens pendentes para compra/empréstimo' : 'Tudo pronto para montar'}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Opcionais Ativos</span>
          <span className="kpi-value" style={{ fontSize: 13, lineHeight: 1.35 }}>
            {[
              cfg.includeDogHoles ? `Dog Holes Ø${cfg.dogHoleDiameterMm ?? 20}` : null,
              cfg.includeTTrack ? 'T-Track' : null,
              cfg.includeTableSaw ? 'GTS 254' : null,
              cfg.includeRouterTable ? 'RT0700' : null,
              cfg.includeMiterSaw ? 'Esquadria 254' : null
            ]
              .filter(Boolean)
              .join(' • ') || 'Estrutura Base'}
          </span>
        </div>
      </div>

      <div className="card" style={{ padding: 14 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <Wrench size={16} color="var(--accent)" />
            <span>Lista de Ferramentas para Montagem Completa</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  className={`btn btn-sm ${categoryFilter === cat ? 'btn-primary' : ''}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: 'var(--bg-0)',
                border: '1px solid var(--border)',
                borderRadius: 6,
                padding: '4px 8px'
              }}
            >
              <Search size={13} color="var(--text-muted)" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar ferramenta..."
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--text)',
                  fontSize: '0.78rem',
                  width: 150
                }}
              />
            </div>
          </div>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 70 }}>Tenho</th>
              <th>Ferramenta</th>
              <th>Categoria</th>
              <th>Especificação</th>
              <th>Onde é Usada</th>
            </tr>
          </thead>
          <tbody>
            {filteredTools.map((tool) => {
              const owned = Boolean(ownedIds[tool.id]);
              return (
                <tr
                  key={tool.id}
                  onClick={() => toggleOwned(tool.id)}
                  style={{
                    cursor: 'pointer',
                    opacity: owned ? 0.65 : 1
                  }}
                >
                  <td>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleOwned(tool.id);
                      }}
                      title={owned ? 'Marcar como pendente' : 'Marcar como já tenho'}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        borderColor: owned ? 'var(--success)' : undefined,
                        color: owned ? 'var(--success)' : undefined
                      }}
                    >
                      {owned ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                    </button>
                  </td>
                  <td style={{ fontWeight: 600, textDecoration: owned ? 'line-through' : 'none' }}>
                    {tool.name}
                  </td>
                  <td>
                    <span className="badge">{tool.category}</span>
                  </td>
                  <td className="mono" style={{ fontSize: '0.76rem' }}>
                    {tool.spec}
                  </td>
                  <td style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>{tool.usedIn}</td>
                </tr>
              );
            })}
            {filteredTools.length === 0 && (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>
                  Nenhuma ferramenta encontrada para este filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
