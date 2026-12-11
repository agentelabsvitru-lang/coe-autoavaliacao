// Regras da rota que recebe as contagens do robô do Lovable no Labs (protótipo, 11/12/2026).
// Funções puras, sem Cloudflare: testadas em ../tests/regras.test.mjs.
//
// O Labs guarda SÓ números (decisão de 09/12): o Excel do Lovable tem nome e e-mail dos pontos focais, então a rota
// recusa qualquer campo fora da lista abaixo e qualquer texto com cara de e-mail.

const INTEIROS = ['total', 'cancelados', 'escopo', 'migrados', 'a_migrar', 'pct_migrados', 'impedidos'];
const MAPAS = ['por_etapa', 'impedidos_por_area', 'impedidos_por_onda'];
const PRAZO = ['com_data_prevista', 'com_prevista_e_real', 'no_prazo'];
const PERMITIDOS = new Set([...INTEIROS, ...MAPAS, 'por_etapa_e_onda', 'prazo']);
export const TAMANHO_MAXIMO = 64 * 1024; // bytes do corpo; a exportação de 11/12 dá ~4 KB

const inteiro = (v) => Number.isInteger(v) && v >= 0 && v <= 1_000_000;
// Rótulo = nome de etapa, onda ou área. Nunca nome de pessoa nem e-mail (não há como provar o primeiro; o segundo sim).
const rotuloOk = (s) => typeof s === 'string' && s.length > 0 && s.length <= 120 && !s.includes('@');

function validarMapa(nome, mapa, erros) {
  if (!mapa || typeof mapa !== 'object' || Array.isArray(mapa)) return erros.push(`${nome}: precisa ser um objeto`);
  for (const [k, v] of Object.entries(mapa)) {
    if (!rotuloOk(k)) erros.push(`${nome}: rótulo inválido`);
    if (!inteiro(v)) erros.push(`${nome}.${k}: precisa ser inteiro >= 0`);
  }
}

function validarEtapaOnda(lista, erros) {
  if (!Array.isArray(lista)) return erros.push('por_etapa_e_onda: precisa ser uma lista');
  for (const item of lista) {
    const chaves = Object.keys(item || {}).sort().join(',');
    if (chaves !== 'etapa,onda,qtd' || !rotuloOk(item.etapa) || !rotuloOk(item.onda) || !inteiro(item.qtd)) {
      erros.push('por_etapa_e_onda: cada item é {etapa, onda, qtd}');
      return;
    }
  }
}

/** Confere o JSON de contagens.py. Devolve { ok, erros, dados } com só os campos permitidos. */
export function validarContagens(c) {
  const erros = [];
  if (!c || typeof c !== 'object' || Array.isArray(c)) return { ok: false, erros: ['corpo precisa ser um objeto'] };
  for (const k of Object.keys(c)) if (!PERMITIDOS.has(k)) erros.push(`campo não permitido: ${k}`);
  for (const k of INTEIROS) if (!inteiro(c[k])) erros.push(`${k}: precisa ser inteiro >= 0`);
  for (const k of MAPAS) validarMapa(k, c[k], erros);
  validarEtapaOnda(c.por_etapa_e_onda, erros);
  if (!c.prazo || PRAZO.some((k) => !inteiro(c.prazo[k])) || Object.keys(c.prazo).length !== PRAZO.length) {
    erros.push(`prazo: precisa ter só ${PRAZO.join(', ')}`);
  }
  if (!erros.length) {
    // Mesmas regras do Dashboard do Lovable (contagens.py): se não fecham, o arquivo veio quebrado.
    if (c.total - c.cancelados !== c.escopo) erros.push('total - cancelados precisa ser igual ao escopo');
    if (c.migrados + c.a_migrar !== c.escopo) erros.push('migrados + a_migrar precisa ser igual ao escopo');
  }
  if (erros.length) return { ok: false, erros };
  const dados = Object.fromEntries([...PERMITIDOS].map((k) => [k, c[k]]));
  return { ok: true, erros: [], dados };
}

/** Dia (AAAA-MM-DD) no horário de Brasília: uma linha por dia na tabela. */
export function diaEmBrasilia(agora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
}

export const diaValido = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Compara a chave do robô sem vazar por tempo de resposta. Chave vazia no servidor = rota fechada. */
export function chaveConfere(recebida, esperada) {
  if (typeof esperada !== 'string' || esperada.length < 32 || typeof recebida !== 'string') return false;
  const a = new TextEncoder().encode(recebida);
  const b = new TextEncoder().encode(esperada);
  let dif = a.length ^ b.length;
  for (let i = 0; i < b.length; i += 1) dif |= (a[i] ?? 0) ^ b[i];
  return dif === 0;
}
