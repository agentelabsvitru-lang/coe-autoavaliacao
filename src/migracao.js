/* =====================================================================
 * Indicadores da migracao Sydle (vindos do robo que exporta o Excel do Lovable).
 * POST /api/migracao/contagens  robo -> Labs, com "Authorization: Bearer <ROBO_CHAVE>" (segredo do Worker).
 * GET  /api/migracao/contagens  painel "Migração Sydle" (login do app; perfil Admin CoE, como os Relatórios).
 * So numeros: o Excel do Lovable tem nome e e-mail dos pontos focais e a rota recusa qualquer outro campo
 * (regras em migracao-regras.js). Uma linha por dia; reenvio do mesmo dia substitui.
 * ===================================================================== */
import { chaveConfere, diaEmBrasilia, diaValido, TAMANHO_MAXIMO, validarContagens } from './migracao-regras.js';
import { cartoesV3, indicadoresDoCoe } from './indicadores.js';

export const SQL_TABELA = `CREATE TABLE IF NOT EXISTS migracao_contagens (
  dia TEXT PRIMARY KEY, recebido_em TEXT NOT NULL, dados TEXT NOT NULL CHECK (json_valid(dados)))`;

export function registrarMigracao(rota, { json, HttpError }) {
  rota('POST', '/api/migracao/contagens', null, async (c) => {
    const token = (c.req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!chaveConfere(token, c.env.ROBO_CHAVE)) throw new HttpError(401, 'Chave do robô inválida.');
    const texto = await c.req.text();
    if (new TextEncoder().encode(texto).length > TAMANHO_MAXIMO) throw new HttpError(413, 'Corpo grande demais.');
    let b;
    try { b = JSON.parse(texto); } catch { throw new HttpError(400, 'JSON inválido.'); }
    const embrulhado = b && typeof b === 'object' && 'contagens' in b;
    const dia = embrulhado && b.dia !== undefined ? b.dia : diaEmBrasilia();
    if (!diaValido(dia)) throw new HttpError(400, 'dia precisa ser AAAA-MM-DD.');
    const { ok, erros, dados } = validarContagens(embrulhado ? b.contagens : b);
    if (!ok) return json({ error: 'Contagens inválidas.', detalhes: erros }, 422);
    await c.env.DB.prepare(
      `INSERT INTO migracao_contagens (dia, recebido_em, dados) VALUES (?1, ?2, ?3)
       ON CONFLICT(dia) DO UPDATE SET recebido_em = excluded.recebido_em, dados = excluded.dados`,
    ).bind(dia, new Date().toISOString(), JSON.stringify(dados)).run();
    return json({ ok: true, dia, escopo: dados.escopo, migrados: dados.migrados });
  });

  rota('GET', '/api/migracao/contagens', 'indicadores', async (c) => {
    const pedido = Number(c.url.searchParams.get('dias') || 60);
    const dias = Number.isInteger(pedido) && pedido > 0 ? Math.min(pedido, 366) : 60;
    const { results } = await c.env.DB.prepare(
      'SELECT dia, recebido_em, dados FROM migracao_contagens ORDER BY dia DESC LIMIT ?1',
    ).bind(dias).all();
    // o as_is (nome e AS-IS de cada processo) fica de fora da lista: só os indicadores usam
    return json({ dias: results.map((r) => { const { as_is: _a, ...d } = JSON.parse(r.dados); return { dia: r.dia, recebido_em: r.recebido_em, ...d }; }) });
  });

  // Indicadores CoE (aba V3 aprovada pela Mel em 11/12): cartões consolidados, mesmas regras do Painel gráfico.
  rota('GET', '/api/indicadores-coe', 'indicadores', async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT e.id, e.user_id, e.process_name, e.app_code, e.round, COALESCE(e.coe_status,'rascunho') AS coe_status, e.summary,
              u.name AS analista FROM evaluations e JOIN users u ON u.id = e.user_id ORDER BY e.id LIMIT 5000`).all();
    const ult = await c.env.DB.prepare('SELECT dia, dados FROM migracao_contagens ORDER BY dia DESC LIMIT 1').first();
    const migracao0 = ult ? JSON.parse(ult.dados) : null;
    const coe = indicadoresDoCoe(results, (migracao0 && migracao0.as_is) || []);
    const migracao = ult ? { dia: ult.dia, ...migracao0 } : null;
    return json({ cartoes: cartoesV3(coe, migracao), analistas: coe.qualidade.analistas, migracaoDia: migracao && migracao.dia });
  });
}
