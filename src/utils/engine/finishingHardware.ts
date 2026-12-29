import { BenchGeometryModel } from '../../types/workbench';

/** Calcula metragem estimada e itens de acabamento, segurança na parede e elétrica. */
export function buildEdgeUhmwAndPowerHardware(
  tableLengthMm: number,
  tableDepthMm: number,
  includeLowerShelf: boolean,
  lowerShelfLength: number,
  lowerShelfDepth: number,
  includeTableSaw: boolean,
  effectiveTopTMm = 30,
  apronHMm = 160
): BenchGeometryModel['hardware'] {
  const edgeLenM =
    Math.ceil(
      (tableLengthMm +
        tableDepthMm * 2 +
        (includeLowerShelf ? lowerShelfLength * 2 + lowerShelfDepth * 2 : 0)) /
        1000
    ) + 2;
  const perChainM = Math.ceil(((tableDepthMm + 150 + 2 * (effectiveTopTMm + apronHMm)) / 1000) * 10) / 10;
  const totalChainM = Math.ceil(perChainM * 2 * 2) / 2;

  return [
    {
      id: 'hw_edge_banding',
      name: 'Fita de Borda PVC 0,45–1 mm (35 mm)',
      category: 'Acabamento & Cola',
      spec: 'Acabamento nas bordas aparentes do tampo (frente/laterais) e prateleira(s)',
      qty: edgeLenM,
      unit: 'm',
      unitWeightKg: 0.03,
      defaultUnitPriceBRL: 3.5
    },
    {
      id: 'hw_uhmw_tape',
      name: 'Fita Deslizante UHMW Autoadesiva (25 mm × 0,25 mm)',
      category: 'Acabamento & Cola',
      spec: 'Baixo atrito atrás/borda traseira dos tampos e na crista do batente da parede',
      qty: Math.ceil((tableLengthMm * 2) / 1000),
      unit: 'm',
      unitWeightKg: 0.02,
      defaultUnitPriceBRL: 18
    },
    {
      id: 'hw_safety_chains',
      name: 'Corrente de Segurança Galvanizada (Elos 4 mm)',
      category: 'Dobradiças & Trincos' as const,
      spec: `2 lances de ~${perChainM.toFixed(1).replace('.', ',')} m cada (~${totalChainM.toFixed(1).replace('.', ',')} m total) ligando os parafusos centrais superiores ao batente`,
      qty: totalChainM,
      unit: 'm',
      unitWeightKg: 0.35,
      defaultUnitPriceBRL: 16
    },
    {
      id: 'hw_safety_chain_hooks',
      name: 'Kit Ganchos S + Ganchos/Pitões p/ Corrente de Segurança',
      category: 'Dobradiças & Trincos' as const,
      spec: '2× ganchos no sarrafo batente frontal + 2× ganchos S + 2× olhais nos parafusos superiores',
      qty: 2,
      unit: 'conj',
      unitWeightKg: 0.12,
      defaultUnitPriceBRL: 14
    },
    ...(includeTableSaw
      ? [
          {
            id: 'hw_emergency_button',
            name: 'Botão de Emergência Cogumelo c/ Caixa Amarela (CP1-E)',
            category: 'Extras' as const,
            spec: 'Caixa amarela c/ cogumelo vermelho na quina frontal ao lado da Serra de Bancada (corta alimentação geral)',
            qty: 1,
            unit: 'un',
            unitWeightKg: 0.25,
            defaultUnitPriceBRL: 45
          },
          {
            id: 'hw_power_strip',
            name: 'Régua Elétrica 20A (4–6 Tomadas)',
            category: 'Extras' as const,
            spec: 'Posicionada sobre a prateleira inferior (alimentação controlada pelo botão de emergência)',
            qty: 1,
            unit: 'un',
            unitWeightKg: 0.65,
            defaultUnitPriceBRL: 95
          }
        ]
      : [])
  ];
}
