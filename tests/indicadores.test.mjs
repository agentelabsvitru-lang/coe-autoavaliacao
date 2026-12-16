import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cartoesV3, indicadoresDoCoe, nomeComparavel, respostaIndicadores } from '../src/indicadores.js';
import { exemplo } from './exemplo.mjs';

// Linhas de teste (analistas fictícios): P1 devolvido e depois aprovado; P2 aprovado com ressalva de primeira;
// P3 ainda em análise; P4 só rascunho; P5 aprovado de primeira, com contagem TO-BE gravada.
let id = 0;
const av = (analista, user_id, process_name, round, coe_status, summary = '{}') =>
  ({ id: ++id, analista, user_id, process_name, app_code: 'APP', round, coe_status, summary });
const linhas = () => {
  id = 0;
  return [
    av('Analista A', 1, 'Processo 1', 1, 'devolvido'),
    av('Analista A', 1, 'processo 1 ', 2, 'aprovado'),
    av('Analista B', 2, 'Processo 2', 1, 'aprovado_ressalva'),
    av('Analista B', 2, 'Processo 3', 1, 'em_analise'),
    av('Analista A', 1, 'Processo 4', 1, 'rascunho'),
    av('Analista B', 2, 'Processo 5', 1, 'aprovado', JSON.stringify({ atividades: { humanas: 4, script: 1, servico: 2, regra: 0 } })),
  ];
};

test('certificadas: última rodada aprovada (com ou sem ressalva) ÷ processos enviados ao CoE', () => {
  const r = indicadoresDoCoe(linhas());
  assert.deepEqual(r.certificadas, { certificados: 3, enviados: 4, pct: 75 }); // P1, P2, P5 de P1, P2, P3, P5
});

test('conformes: análises decididas aprovadas ÷ decididas; mostra também sem as com ressalva', () => {
  const r = indicadoresDoCoe(linhas());
  assert.deepEqual(r.conformes, { decididas: 4, conformes: 3, pct: 75, pctSemRessalva: 50 });
});

test('qualidade por analista: aprovado na primeira validação, processo contado uma vez (regra da Fernanda)', () => {
  const r = indicadoresDoCoe(linhas());
  const a = r.qualidade.analistas.find((x) => x.analista === 'Analista A');
  const b = r.qualidade.analistas.find((x) => x.analista === 'Analista B');
  assert.deepEqual([a.processos, a.aprovados, a.pct], [1, 0, 0]); // P1 devolvido na primeira
  assert.deepEqual([b.processos, b.aprovados, b.pct], [2, 2, 100]); // P2 e P5; P3 ainda sem decisão
  assert.equal(r.qualidade.pct, 67);
  assert.equal(r.qualidade.analistas[0].analista, 'Analista A'); // pior primeiro, para chamar atenção
});

test('TO-BE: conta os certificados que já têm a contagem de atividades gravada', () => {
  assert.deepEqual(indicadoresDoCoe(linhas()).toBe, { certificadosComContagem: 1, certificados: 3 });
});

test('sem autoavaliações: nada quebra e os % ficam sem dados', () => {
  const r = indicadoresDoCoe([]);
  assert.equal(r.certificadas.pct, null);
  assert.equal(cartoesV3(r, null)[0].valor, 'sem dados');
});

test('cartões: os 11 da V3 na ordem da planilha, com a situação de cada um', () => {
  const { arquivo, ...m } = exemplo();
  const c = cartoesV3(indicadoresDoCoe(linhas()), m);
  assert.equal(c.length, 11);
  assert.deepEqual(c.map((x) => x.frente), ['Governança', 'Governança', 'Migração', 'Migração', 'Migração',
    'Qualidade', 'Qualidade', 'Qualidade', 'Observabilidade', 'Observabilidade', 'Observabilidade']);
  assert.equal(c[2].valor, '45 de 253');
  assert.equal(c[4].situacao, 'falta_dado');
  assert.deepEqual(c.filter((x) => x.situacao === 'medido').length, 5);
  assert.ok(c.every((x) => !/—|–/.test(JSON.stringify(x)))); // regra do projeto: sem travessão
});

test('simplificação: cruza AS-IS do Lovable e TO-BE do Labs pelo nome (sem acento e maiúscula), humanas + script', () => {
  const asIs = [{ processo: 'PROCESSO  5', humanas: 8, scripts: 2 }, { processo: 'Processo 2', humanas: 3, scripts: 0 }];
  const r = indicadoresDoCoe(linhas(), asIs);
  // só o P5 tem TO-BE gravado: AS-IS 8+2 = 10, TO-BE 4+1 = 5 -> 50%; humanas 8 -> 4 -> 50%
  assert.deepEqual(r.simplificacao, { casados: 1, pct: 50, manuais: 50, asIs: 10, toBe: 5 });
  const c = cartoesV3(r, null);
  assert.equal(c[5].valor, '50%');
  assert.equal(c[5].situacao, 'medido');
  assert.equal(c[6].valor, '50%');
  assert.equal(nomeComparavel(' Emissão  de Diploma '), 'emissao de diploma');
});

test('simplificação sem casar nomes: falta dado e diz por quê', () => {
  const c = cartoesV3(indicadoresDoCoe(linhas(), [{ processo: 'Outro', humanas: 1, scripts: 1 }]), null);
  assert.equal(c[5].situacao, 'falta_dado');
  assert.match(c[5].detalhe, /nenhum com o mesmo nome no Lovable/);
});

test('dashboard: cada cartão tem id na ordem da V3, base do cálculo (num ÷ den) e ficha técnica', () => {
  const { arquivo, ...m } = exemplo();
  const c = cartoesV3(indicadoresDoCoe(linhas()), m);
  assert.deepEqual(c.map((x) => x.id), ['G01', 'G02', 'M01', 'M02', 'M03', 'Q01', 'Q02', 'Q03', 'O01', 'O02', 'O03']);
  const g01 = c.find((x) => x.id === 'G01');
  assert.deepEqual([g01.num, g01.den, g01.pct], [3, 4, 75]); // mesma conta do teste das certificadas
  const q03 = c.find((x) => x.id === 'Q03');
  assert.deepEqual([q03.num, q03.den, q03.pct], [2, 3, 67]); // 2 aprovados de 3 primeiras validações
  const m01 = c.find((x) => x.id === 'M01');
  assert.deepEqual([m01.num, m01.den, m01.pct], [m.migrados, m.escopo, m.pct_migrados]);
  for (const x of c) {
    assert.ok(x.ficha && x.ficha.calculo && x.ficha.limitacoes && x.ficha.proximo, `ficha completa em ${x.id}`);
  }
});

test('dashboard: sem dado não vira zero (pct null nos que não têm base)', () => {
  const c = cartoesV3(indicadoresDoCoe([]), null);
  for (const id of ['G01', 'M01', 'Q01', 'O01']) assert.equal(c.find((x) => x.id === id).pct, null, id);
});

// Revisão da Fernanda no PR #3 (16/12): os três testes abaixo.
test('Q01 sem nenhum nome casado com o Lovable: sem base (num, den e pct null), como no Q02', () => {
  const c = cartoesV3(indicadoresDoCoe(linhas(), [{ processo: 'Outro', humanas: 1, scripts: 1 }]), null);
  const q01 = c.find((x) => x.id === 'Q01');
  assert.deepEqual([q01.num, q01.den, q01.pct], [null, null, null]); // antes: "1 de 3" certificados com TO-BE
  assert.equal(q01.situacao, 'falta_dado');
});

test('API: lista por analista só para admin; quem tem só a liberação recebe os totais', () => {
  const coe = indicadoresDoCoe(linhas());
  const admin = respostaIndicadores(coe, null, true);
  const liberado = respostaIndicadores(coe, null, false);
  assert.equal(admin.analistas.length, 2);
  assert.equal('analistas' in liberado, false);
  assert.doesNotMatch(JSON.stringify(liberado), /Analista A|Analista B/); // nome de analista não sai em lugar nenhum
  assert.equal(liberado.cartoes.find((x) => x.id === 'Q03').pct, 67); // o total continua
});

test('id vem do próprio cartão, não da posição na lista', () => {
  const c = cartoesV3(indicadoresDoCoe(linhas()), null);
  const id = (nome) => c.find((x) => x.indicador === nome).id;
  assert.equal(id('Simplificação do processo'), 'Q01');
  assert.equal(id('Índice de qualidade por analista'), 'Q03');
  assert.equal(id('Sucesso das integrações críticas'), 'O03');
});
