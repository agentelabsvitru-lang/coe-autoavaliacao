// Contagens reais da exportação do Lovable de 11/12/2026, resumidas: só números e nomes de etapa, onda e área.
// Os totais batem com o Dashboard do Lovable: 418 no total, 165 cancelados, 253 no escopo, 45 migrados (18%).
export const exemplo = () => ({
  arquivo: 'controle-migracao-2026-12-11.xlsx',
  total: 418,
  cancelados: 165,
  escopo: 253,
  migrados: 45,
  a_migrar: 208,
  pct_migrados: 18,
  por_etapa: {
    'Impedido (TI/Área)': 57, Migrado: 45, 'Em mapeamento': 37, Backlog: 33, 'Aguardando início do desenvolvimento': 33,
    Impedido: 30, 'Em desenvolvimento': 6, 'Impedido (em revisão c/ a área)': 4, 'Em homologação': 3,
    'Em análise COE': 3, 'Aguardando validação do mapeamento': 2,
  },
  por_etapa_e_onda: [
    { etapa: 'Migrado', onda: 'Onda 1', qtd: 10 },
    { etapa: 'Migrado', onda: 'Onda 3', qtd: 9 },
    { etapa: 'Impedido', onda: 'Onda 4', qtd: 14 },
    { etapa: 'Impedido (TI/Área)', onda: 'Sem onda', qtd: 39 },
  ],
  impedidos: 91,
  impedidos_por_area: { Presencial: 17, 'Secretaria Acadêmica': 17, Financeiro: 13, RH: 5 },
  impedidos_por_onda: { 'Onda 1': 6, 'Onda 2': 14, 'Onda 4': 16, 'Sem onda': 40 },
  prazo: { com_data_prevista: 8, com_prevista_e_real: 6, no_prazo: 5 },
});
