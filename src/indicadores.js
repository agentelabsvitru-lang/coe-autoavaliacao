// Indicadores do CoE (aba V3 aprovada pela Mel em 11/12/2026): cálculo a partir das autoavaliações do Labs
// (tabela evaluations) e das contagens da migração (migracao_contagens). Funções puras: testes em
// ../tests/indicadores.test.mjs. De-para completo: docs/projeto/coe-indicadores-de-para.md.
//
// As regras seguem o Painel gráfico da Fernanda (GET /api/reports/painel), para os números baterem com o dela:
// processo = nome (sem maiúsculas e espaços nas pontas) + código do app; última rodada = maior id.

const DECIDIDO = ['aprovado', 'aprovado_ressalva', 'devolvido'];
const APROVADO = ['aprovado', 'aprovado_ressalva'];
const pct = (a, b) => (b ? Math.round((100 * a) / b) : null);
const chaveProc = (e) => `${String(e.process_name || '').trim().toLowerCase()}|${e.app_code || ''}`;
const status = (e) => e.coe_status || 'rascunho';

/** Governança e qualidade por analista. `avaliacoes`: linhas de evaluations com analista (nome) e summary (JSON). */
export function indicadoresDoCoe(avaliacoes) {
  const ordenadas = [...avaliacoes].sort((a, b) => a.id - b.id);
  const ultima = new Map();
  const enviados = new Set();
  const primeira = new Map(); // analista|processo -> primeira rodada enviada ao CoE
  const decididas = { total: 0, aprovado: 0, ressalva: 0 };
  for (const e of ordenadas) {
    const p = chaveProc(e);
    ultima.set(p, e);
    if (status(e) === 'rascunho') continue;
    enviados.add(p);
    const k = `${e.user_id}|${p}`;
    if (!primeira.has(k)) primeira.set(k, e);
    if (DECIDIDO.includes(status(e))) {
      decididas.total += 1;
      if (status(e) === 'aprovado') decididas.aprovado += 1;
      if (status(e) === 'aprovado_ressalva') decididas.ressalva += 1;
    }
  }
  const certificados = [...ultima.values()].filter((e) => APROVADO.includes(status(e)));
  const porAnalista = new Map();
  for (const e of primeira.values()) {
    if (!DECIDIDO.includes(status(e))) continue; // primeira validação ainda não concluída
    const a = porAnalista.get(e.analista) || { analista: e.analista, processos: 0, aprovados: 0 };
    a.processos += 1;
    if (status(e) !== 'devolvido') a.aprovados += 1;
    porAnalista.set(e.analista, a);
  }
  const analistas = [...porAnalista.values()].map((a) => ({ ...a, pct: pct(a.aprovados, a.processos) }))
    .sort((x, y) => (x.pct ?? 0) - (y.pct ?? 0) || y.processos - x.processos);
  const somaProc = analistas.reduce((s, a) => s + a.processos, 0);
  const somaAprov = analistas.reduce((s, a) => s + a.aprovados, 0);
  const comToBe = certificados.filter((e) => {
    try { return Number.isInteger(JSON.parse(e.summary || '{}').atividades?.humanas); } catch { return false; }
  });
  return {
    certificadas: { certificados: certificados.length, enviados: enviados.size, pct: pct(certificados.length, enviados.size) },
    conformes: {
      decididas: decididas.total, conformes: decididas.aprovado + decididas.ressalva,
      pct: pct(decididas.aprovado + decididas.ressalva, decididas.total),
      pctSemRessalva: pct(decididas.aprovado, decididas.total),
    },
    qualidade: { pct: pct(somaAprov, somaProc), processos: somaProc, analistas },
    toBe: { certificadosComContagem: comToBe.length, certificados: certificados.length },
  };
}

const cartao = (frente, indicador, valor, detalhe, situacao, fonte) => ({ frente, indicador, valor, detalhe, situacao, fonte });
const fmt = (n) => (n === null || n === undefined ? 'sem dados' : `${n}%`);

/**
 * Os 11 indicadores da V3 ("Evolução do nível de automação" a Mel marcou "Não vamos utilizar"), na ordem da planilha.
 * situacao: medido | a_implementar | falta_dado | fora (depende de sistema fora do Labs e do Lovable).
 */
export function cartoesV3(coe, migracao) {
  const m = migracao;
  const semMig = 'aguardando o primeiro envio do robô';
  return [
    cartao('Governança', '% de entregas certificadas pelo CoE', fmt(coe.certificadas.pct),
      `${coe.certificadas.certificados} de ${coe.certificadas.enviados} processos enviados ao CoE (última rodada aprovada)`,
      'medido', 'Labs'),
    cartao('Governança', '% de análises CoE conformes', fmt(coe.conformes.pct),
      `${coe.conformes.conformes} de ${coe.conformes.decididas} análises; sem contar as com ressalva: ${fmt(coe.conformes.pctSemRessalva)}`,
      'medido', 'Labs'),
    cartao('Migração', 'Processos por etapa e onda', m ? `${m.migrados} de ${m.escopo}` : '-',
      m ? `${m.pct_migrados}% migrados; detalhe por etapa e onda na tela Migração Sydle` : semMig, m ? 'medido' : 'falta_dado', 'Lovable'),
    cartao('Migração', 'Impedimentos por área e onda', m ? String(m.impedidos) : '-',
      m ? 'impedidos no escopo; detalhe por área e onda na tela Migração Sydle' : semMig, m ? 'medido' : 'falta_dado', 'Lovable'),
    cartao('Migração', '% de entregas no prazo por semana (GMUD)', m ? `${m.prazo.no_prazo} de ${m.prazo.com_prevista_e_real}` : '-',
      'poucos processos têm data prevista e data real no Lovable; falta preencher (ou trazer a data da GMUD)', 'falta_dado', 'Lovable'),
    cartao('Qualidade', 'Simplificação do processo', '-',
      `TO-BE registrado em ${coe.toBe.certificadosComContagem} de ${coe.toBe.certificados} processos certificados; falta o AS-IS por processo`,
      'a_implementar', 'Labs + Lovable'),
    cartao('Qualidade', 'Redução de atividades manuais', '-',
      'mesma base da simplificação, só atividades humanas', 'a_implementar', 'Labs + Lovable'),
    cartao('Qualidade', 'Índice de qualidade por analista', fmt(coe.qualidade.pct),
      `aprovados na primeira validação, ${coe.qualidade.processos} processos; por analista no Painel gráfico`, 'medido', 'Labs'),
    cartao('Observabilidade', 'Incidentes e tempo de resolução', '-', 'chamados da sustentação: a definir com o Neto', 'fora', 'Sustentação'),
    cartao('Observabilidade', 'Índice de satisfação do cliente', '-', 'pesquisa de satisfação: a definir com o Neto', 'fora', 'Sustentação'),
    cartao('Observabilidade', 'Sucesso das integrações críticas', '-', 'logs das integrações: em análise com o Neto', 'fora', 'Integrações'),
  ];
}
