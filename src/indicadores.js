// Indicadores do CoE (aba V3 aprovada pela Mel em 11/12/2026): cálculo a partir das autoavaliações do Labs
// (tabela evaluations) e das contagens da migração (migracao_contagens). Funções puras: testes em
// ../tests/indicadores.test.mjs. De-para completo: docs/projeto/coe-indicadores-de-para.md.
//
// As regras seguem o Painel gráfico da Fernanda (GET /api/reports/painel), para os números baterem com o dela:
// processo = nome (sem maiúsculas e espaços nas pontas) + código do app; última rodada = maior id.

import { FICHAS } from './indicadores-fichas.js';

const DECIDIDO = ['aprovado', 'aprovado_ressalva', 'devolvido'];
const APROVADO = ['aprovado', 'aprovado_ressalva'];
const pct = (a, b) => (b ? Math.round((100 * a) / b) : null);
// Nome de processo para cruzar Lovable (AS-IS) com o Labs (TO-BE): sem acento, maiúscula nem espaço sobrando.
export const nomeComparavel = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/\s+/g, ' ').trim();
const chaveProc = (e) => `${String(e.process_name || '').trim().toLowerCase()}|${e.app_code || ''}`;
const status = (e) => e.coe_status || 'rascunho';

/** Governança e qualidade por analista. `avaliacoes`: linhas de evaluations com analista (nome) e summary (JSON). */
export function indicadoresDoCoe(avaliacoes, asIs = []) {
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
  const toBeDe = (e) => { try { return JSON.parse(e.summary || '{}').atividades || null; } catch { return null; } };
  const comToBe = certificados.filter((e) => Number.isInteger(toBeDe(e)?.humanas));
  // Simplificação (V3): mesmo nível de detalhe nos dois lados, atividades humanas + de script (o Lovable só tem essas).
  const asIsPorNome = new Map(asIs.map((a) => [nomeComparavel(a.processo), a]));
  const soma = { asIs: 0, toBe: 0, asIsHumanas: 0, toBeHumanas: 0, casados: 0 };
  for (const e of comToBe) {
    const a = asIsPorNome.get(nomeComparavel(e.process_name));
    if (!a || a.humanas + a.scripts === 0) continue;
    const t = toBeDe(e);
    soma.casados += 1;
    soma.asIs += a.humanas + a.scripts;
    soma.toBe += t.humanas + (t.script || 0);
    soma.asIsHumanas += a.humanas;
    soma.toBeHumanas += t.humanas;
  }
  return {
    certificadas: { certificados: certificados.length, enviados: enviados.size, pct: pct(certificados.length, enviados.size) },
    conformes: {
      decididas: decididas.total, conformes: decididas.aprovado + decididas.ressalva,
      pct: pct(decididas.aprovado + decididas.ressalva, decididas.total),
      pctSemRessalva: pct(decididas.aprovado, decididas.total),
    },
    qualidade: { pct: pct(somaAprov, somaProc), processos: somaProc, analistas },
    toBe: { certificadosComContagem: comToBe.length, certificados: certificados.length },
    simplificacao: { casados: soma.casados, pct: pct(soma.asIs - soma.toBe, soma.asIs),
      manuais: pct(soma.asIsHumanas - soma.toBeHumanas, soma.asIsHumanas), asIs: soma.asIs, toBe: soma.toBe },
  };
}

const cartao = (id, frente, indicador, valor, detalhe, situacao, fonte) => ({ id, frente, indicador, valor, detalhe, situacao, fonte });
const faltaCasar = (coe) => (coe.toBe.certificadosComContagem
  ? `TO-BE em ${coe.toBe.certificadosComContagem} de ${coe.toBe.certificados} certificados, mas nenhum com o mesmo nome no Lovable`
  : `TO-BE gravado em 0 de ${coe.toBe.certificados} certificados (vale para as autoavaliações a partir de agora)`);
function simplificacao(coe) {
  const s = coe.simplificacao;
  return s.casados
    ? cartao('Q01', 'Qualidade', 'Simplificação do processo', `${s.pct}%`,
      `${s.asIs} atividades no AS-IS para ${s.toBe} no TO-BE, em ${processos(s.casados)}`, 'medido', 'Labs + Lovable')
    : cartao('Q01', 'Qualidade', 'Simplificação do processo', '-', faltaCasar(coe), 'falta_dado', 'Labs + Lovable');
}
function manuais(coe) {
  const s = coe.simplificacao;
  return s.casados
    ? cartao('Q02', 'Qualidade', 'Redução de atividades manuais', `${s.manuais}%`,
      `atividades humanas, AS-IS x TO-BE, em ${processos(s.casados)}`, 'medido', 'Labs + Lovable')
    : cartao('Q02', 'Qualidade', 'Redução de atividades manuais', '-', 'mesma base da simplificação, só atividades humanas', 'falta_dado', 'Labs + Lovable');
}
const processos = (n) => `${n} ${n === 1 ? 'processo certificado' : 'processos certificados'}`;
const fmt = (n) => (n === null || n === undefined ? 'sem dados' : `${n}%`);

/**
 * Os 11 indicadores da V3 ("Evolução do nível de automação" a Mel marcou "Não vamos utilizar"), na ordem da planilha.
 * situacao: medido | a_implementar | falta_dado | fora (depende de sistema fora do Labs e do Lovable).
 */
export function cartoesV3(coe, migracao) { // coe = indicadoresDoCoe(avaliacoes, migracao?.as_is)
  return comBase(cartoesSimples(coe, migracao), coe, migracao);
}

/**
 * Resposta de GET /api/indicadores-coe. A lista por analista (nome e resultado de cada um) só vai para admin do CoE:
 * quem tem só a liberação de indicadores recebe os totais, sem os nomes (revisão da Fernanda no PR #3, 16/12).
 */
export function respostaIndicadores(coe, migracao, admin) {
  const r = { cartoes: cartoesV3(coe, migracao), migracaoDia: migracao ? migracao.dia : null };
  if (admin) r.analistas = coe.qualidade.analistas;
  return r;
}

/** Ids na ordem da planilha V3: G = governança, M = migração, Q = qualidade, O = observabilidade. Cada cartão leva o seu id. */
export const IDS = ['G01', 'G02', 'M01', 'M02', 'M03', 'Q01', 'Q02', 'Q03', 'O01', 'O02', 'O03'];

/**
 * Acrescenta a cada cartão o id, a base do cálculo (num ÷ den e o percentual como número, null quando não há) e a
 * ficha técnica, para o dashboard e a página de detalhe. Os textos dos cartões continuam os mesmos.
 */
function comBase(cartoes, coe, m) {
  const s = coe.simplificacao;
  const base = {
    G01: [coe.certificadas.certificados, coe.certificadas.enviados, coe.certificadas.pct],
    G02: [coe.conformes.conformes, coe.conformes.decididas, coe.conformes.pct],
    M01: m ? [m.migrados, m.escopo, m.pct_migrados] : [null, null, null],
    M02: m ? [m.impedidos, m.escopo, pct(m.impedidos, m.escopo)] : [null, null, null],
    M03: m ? [m.prazo.no_prazo, m.prazo.com_prevista_e_real, pct(m.prazo.no_prazo, m.prazo.com_prevista_e_real)] : [null, null, null],
    // sem nenhum nome casado não há base da simplificação: null, como no Q02 (o motivo fica no detalhe do cartão)
    Q01: s.casados ? [s.asIs - s.toBe, s.asIs, s.pct] : [null, null, null],
    Q02: s.casados ? [null, null, s.manuais] : [null, null, null],
    Q03: [coe.qualidade.analistas.reduce((t, a) => t + a.aprovados, 0), coe.qualidade.processos, coe.qualidade.pct],
  };
  return cartoes.map((c) => {
    const [num, den, p] = base[c.id] || [null, null, null];
    return { ...c, num, den, pct: p ?? null, ficha: FICHAS[c.id] };
  });
}

function cartoesSimples(coe, migracao) {
  const m = migracao;
  const semMig = 'aguardando o primeiro envio do robô';
  return [
    cartao('G01', 'Governança', '% de entregas certificadas pelo CoE', fmt(coe.certificadas.pct),
      `${coe.certificadas.certificados} de ${coe.certificadas.enviados} processos enviados ao CoE (última rodada aprovada)`,
      'medido', 'Labs'),
    cartao('G02', 'Governança', '% de análises CoE conformes', fmt(coe.conformes.pct),
      `${coe.conformes.conformes} de ${coe.conformes.decididas} análises; sem contar as com ressalva: ${fmt(coe.conformes.pctSemRessalva)}`,
      'medido', 'Labs'),
    cartao('M01', 'Migração', 'Processos por etapa e onda', m ? `${m.migrados} de ${m.escopo}` : '-',
      m ? `${m.pct_migrados}% migrados; detalhe por etapa e onda na tela Migração Sydle` : semMig, m ? 'medido' : 'falta_dado', 'Lovable'),
    cartao('M02', 'Migração', 'Impedimentos por área e onda', m ? String(m.impedidos) : '-',
      m ? 'impedidos no escopo; detalhe por área e onda na tela Migração Sydle' : semMig, m ? 'medido' : 'falta_dado', 'Lovable'),
    cartao('M03', 'Migração', '% de entregas no prazo por semana (GMUD)', m ? `${m.prazo.no_prazo} de ${m.prazo.com_prevista_e_real}` : '-',
      'poucos processos têm data prevista e data real no Lovable; falta preencher (ou trazer a data da GMUD)', 'falta_dado', 'Lovable'),
    simplificacao(coe),
    manuais(coe),
    cartao('Q03', 'Qualidade', 'Índice de qualidade por analista', fmt(coe.qualidade.pct),
      `aprovados na primeira validação, ${coe.qualidade.processos} processos; por analista no Painel gráfico`, 'medido', 'Labs'),
    cartao('O01', 'Observabilidade', 'Incidentes e tempo de resolução', '-', 'Zeev, aplicativo Fluxo Zeev - Falhas: abertura até a conclusão contra o SLA da prioridade; falta a extração', 'fora', 'Zeev'),
    cartao('O02', 'Observabilidade', 'Índice de satisfação do cliente', '-', 'Zeev, tarefa Avaliar atendimento do chamado (Demanda solucionada? e avaliação); falta a extração', 'fora', 'Zeev'),
    cartao('O03', 'Observabilidade', 'Sucesso das integrações críticas', '-', 'logs das integrações: em análise com o Neto', 'fora', 'Integrações'),
  ];
}
