/* =====================================================================
 * Indicadores CoE: dashboard com abas e página de detalhe por indicador (padrão do protótipo V4 da Mel, 15/12).
 * Dados: GET /api/indicadores-coe (11 cartões com id, base do cálculo e ficha) e GET /api/migracao/contagens.
 * Usa os utilitários do app.js (window.CoeApp). Rotas: #/admin/indicadores e #/admin/indicadores/<id>.
 * ===================================================================== */
(function () {
  'use strict';
  var A = null; // window.CoeApp, preenchido em ver()
  var ABAS = [['geral', 'Visão geral'], ['Migração', 'Migração'], ['Governança', 'Governança'], ['Qualidade', 'Qualidade'], ['Observabilidade', 'Observabilidade']];
  var SIT = { medido: ['Medido', 'ok'], a_implementar: ['A implementar', 'warn'], falta_dado: ['Falta dado', 'warn'], fora: ['Fora do Labs', 'mut'] };
  var COR = { 'Migração': '#3b6fd4', 'Governança': '#1f8a5b', 'Qualidade': '#3b6fd4', 'Observabilidade': '#7a8699' };
  var aba = 'geral';

  function h(s) { return A.h(s); }
  function porId(d, id) { return d.cartoes.filter(function (c) { return c.id === id; })[0]; }
  function sit(c) { var s = SIT[c.situacao] || [c.situacao, 'mut']; return '<span class="ind-sit ' + s[1] + '">' + s[0] + '</span>'; }
  function base(c) { return c.num != null && c.den != null ? c.num + ' de ' + c.den : ''; }
  function dia(d) { return d ? A.dataBR(d + 'T12:00:00Z') : 'sem envio'; }

  /* ---------- peças visuais ---------- */
  function kpi(c, titulo, valor, sub) {
    return '<a class="ind-kpi" style="--cor:' + (COR[c.frente] || '#7a8699') + '" href="#/admin/indicadores/' + c.id + '">' +
      '<span>' + h(titulo) + '</span><b>' + h(valor) + '</b><small>' + h(sub) + '</small>' +
      '<em><i>' + h(c.fonte) + '</i><i>Detalhes ↗</i></em></a>';
  }
  function rosca(pct, rotulo) {
    var r = 46, v = Math.max(0, Math.min(100, pct || 0)), comp = 2 * Math.PI * r;
    return '<svg class="ind-rosca" viewBox="0 0 120 120" role="img" aria-label="' + v + '% ' + h(rotulo) + '">' +
      '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#e8ebf0" stroke-width="14"/>' +
      '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#3b6fd4" stroke-width="14" stroke-dasharray="' + (comp * v / 100) + ' ' + comp + '" transform="rotate(-90 60 60)"/>' +
      '<text x="60" y="62" text-anchor="middle" font-size="24" font-weight="700" fill="currentColor">' + v + '%</text>' +
      '<text x="60" y="80" text-anchor="middle" font-size="10" fill="#5b6472">' + h(rotulo) + '</text></svg>';
  }
  function barra(rotulo, pct, cor, href) {
    var v = pct == null ? 0 : pct;
    return '<a class="ind-barra" href="' + href + '"><span>' + h(rotulo) + '</span><b>' + (pct == null ? 'sem dados' : pct + '%') + '</b>' +
      '<div class="ind-trilho"><i style="width:' + v + '%;background:' + cor + '"></i></div></a>';
  }
  function barrasMapa(mapa, cor) {
    var pares = Object.keys(mapa || {}).map(function (k) { return [k, mapa[k]]; }).sort(function (x, y) { return y[1] - x[1]; });
    var max = Math.max.apply(null, [1].concat(pares.map(function (p) { return p[1]; })));
    return pares.map(function (p) {
      return '<div class="ind-linha"><span>' + h(p[0]) + '</span><div class="ind-trilho"><i style="width:' + Math.round(100 * p[1] / max) + '%;background:' + cor + '"></i></div><b>' + p[1] + '</b></div>';
    }).join('');
  }
  function evolucao(dias) {
    var pts = (dias || []).slice().reverse();
    if (pts.length < 2) return '<p class="small muted">A linha aparece a partir do segundo dia de envio do robô.</p>';
    var L = 600, Al = 150, m = 26;
    function x(i) { return m + i * (L - 2 * m) / (pts.length - 1); }
    function y(v) { return Al - m - v * (Al - 2 * m) / 100; }
    return '<svg viewBox="0 0 ' + L + ' ' + Al + '" role="img" aria-label="Evolução do percentual migrado">' +
      '<polyline fill="none" stroke="#3b6fd4" stroke-width="2.5" points="' + pts.map(function (p, i) { return x(i) + ',' + y(p.pct_migrados); }).join(' ') + '"/>' +
      pts.map(function (p, i) { return '<circle cx="' + x(i) + '" cy="' + y(p.pct_migrados) + '" r="3" fill="#3b6fd4"><title>' + h(dia(p.dia)) + ': ' + p.pct_migrados + '%</title></circle>'; }).join('') + '</svg>';
  }
  function cobertura(d) {
    var n = { medido: 0, falta: 0, fora: 0 };
    d.cartoes.forEach(function (c) { if (c.situacao === 'medido') n.medido++; else if (c.situacao === 'fora') n.fora++; else n.falta++; });
    var t = d.cartoes.length;
    function seg(v, cor) { return v ? '<i style="flex:' + v + ';background:' + cor + '"></i>' : ''; }
    return '<section class="card"><div><h2>Cobertura dos indicadores</h2><p class="small muted">Disponibilidade dos ' + t + ' indicadores da V3</p></div>' +
      '<div class="ind-cob"><b>' + n.medido + '/' + t + '</b><span>indicadores medidos</span></div>' +
      '<div class="ind-pilha">' + seg(n.medido, '#1f8a5b') + seg(n.falta, '#d39b2a') + seg(n.fora, '#a3abb8') + '</div>' +
      '<div class="ind-leg"><span><i style="background:#1f8a5b"></i>Medidos</span><b>' + n.medido + '</b><span><i style="background:#d39b2a"></i>Falta dado</span><b>' + n.falta + '</b>' +
      '<span><i style="background:#a3abb8"></i>Fora do Labs</span><b>' + n.fora + '</b></div></section>';
  }
  function atencao(d) {
    function item(c) { return '<a class="ind-item" href="#/admin/indicadores/' + c.id + '"><i>' + (c.situacao === 'fora' ? '↗' : '!') + '</i><span><b>' + h(c.indicador) + '</b><small>' + h(c.detalhe) + '</small></span><em>›</em></a>'; }
    var falta = d.cartoes.filter(function (c) { return c.situacao === 'falta_dado' || c.situacao === 'a_implementar'; });
    var fora = d.cartoes.filter(function (c) { return c.situacao === 'fora'; });
    if (!falta.length && !fora.length) return '';
    return '<section class="card"><div class="card-head"><h2>Pontos de atenção</h2><span class="small muted">' + (falta.length + fora.length) + ' indicadores pendentes; clique para detalhar</span></div>' +
      '<div class="grid g2"><div class="ind-lista"><h3>Dados incompletos · ' + falta.length + '</h3>' + falta.map(item).join('') + '</div>' +
      '<div class="ind-lista"><h3>Fontes externas · ' + fora.length + '</h3>' + fora.map(item).join('') + '</div></div></section>';
  }

  /* ---------- abas ---------- */
  function visaoGeral(d, mig) {
    var M01 = porId(d, 'M01'), M02 = porId(d, 'M02'), G01 = porId(d, 'G01'), G02 = porId(d, 'G02'), Q03 = porId(d, 'Q03');
    var c = mig[0];
    return '<div class="ind-kpis">' +
      kpi(M01, 'Processos migrados', M01.pct == null ? '-' : M01.pct + '%', M01.num == null ? M01.detalhe : M01.num + ' de ' + M01.den + ' processos') +
      kpi(M02, 'Processos impedidos', M02.num == null ? '-' : String(M02.num), 'impedidos no escopo') +
      kpi(G01, 'Entregas certificadas', G01.valor, base(G01) + ' processos enviados ao CoE') +
      kpi(G02, 'Análises conformes', G02.valor, base(G02) + ' análises') +
      kpi(Q03, 'Qualidade na 1ª validação', Q03.valor, Q03.den + ' processos na base') + '</div>' +
      '<div class="ind-meio">' +
      '<section class="card"><div class="card-head"><div><h2>Avanço da migração</h2><p class="small muted">' + (c ? c.escopo + ' processos no escopo' : 'aguardando o robô') + '</p></div><a class="small" href="#/admin/indicadores/M01">Detalhes ↗</a></div>' +
      (c ? '<div class="ind-rosca-linha">' + rosca(c.pct_migrados, 'migrados') + '<div class="ind-num"><b>' + c.migrados + '</b><span>Migrados</span><b>' + c.a_migrar + '</b><span>A migrar</span></div></div>' +
        '<p class="small muted">' + c.impedidos + ' impedidos no escopo · <a href="#/admin/indicadores/M02">ver impedimentos</a></p>' : '') + '</section>' +
      '<section class="card"><div><h2>Governança e qualidade</h2><p class="small muted">Resultados medidos no Labs</p></div>' +
      barra('Entregas certificadas', G01.pct, '#1f8a5b', '#/admin/indicadores/G01') + barra('Análises conformes', G02.pct, '#1f8a5b', '#/admin/indicadores/G02') +
      barra('Qualidade na 1ª validação', Q03.pct, '#3b6fd4', '#/admin/indicadores/Q03') + '<p class="small muted">Clique no indicador para ver a base de cálculo.</p></section>' +
      cobertura(d) + '</div>' + atencao(d);
  }
  function abaFrente(d, mig, frente) {
    var cs = d.cartoes.filter(function (c) { return c.frente === frente; });
    var c = mig[0], extra = '';
    if (frente === 'Migração' && c) {
      extra = '<div class="grid g2"><section class="card"><h2>Evolução do % migrado</h2>' + evolucao(mig) + '</section>' +
        '<section class="card"><h2>Impedidos por área</h2>' + barrasMapa(c.impedidos_por_area, '#a11a1a') + '</section></div>' +
        '<section class="card"><h2>Processos por etapa</h2>' + barrasMapa(c.por_etapa, '#3b6fd4') + '<p class="small muted">Etapa por onda na tela <a href="#/admin/migracao">Migração Sydle</a>.</p></section>';
    }
    return '<div class="grid g3">' + cs.map(function (x) {
      return '<a class="ind-cartao" href="#/admin/indicadores/' + x.id + '"><span class="ind-id">' + x.id + '</span><span>' + h(x.indicador) + '</span><b>' + h(x.valor) + '</b>' +
        '<small>' + h(x.detalhe) + '</small><em>' + sit(x) + '<i>' + h(x.fonte) + ' · Detalhes ↗</i></em></a>';
    }).join('') + '</div>' + extra;
  }

  /* ---------- página de detalhe ---------- */
  function detalhe(d, mig, id) {
    var c = porId(d, id);
    if (!c) return '<p>Indicador não encontrado. <a href="#/admin/indicadores">Voltar</a></p>';
    var i = d.cartoes.indexOf(c), ant = d.cartoes[i - 1], prox = d.cartoes[i + 1], m = mig[0], extra = '';
    if (id === 'M01' && m) extra = '<section class="card"><h2>Evolução do % migrado</h2>' + evolucao(mig) + '</section><section class="card"><h2>Processos por etapa</h2>' + barrasMapa(m.por_etapa, '#3b6fd4') + '</section>';
    if (id === 'M02' && m) extra = '<section class="card"><h2>Impedidos por área</h2>' + barrasMapa(m.impedidos_por_area, '#a11a1a') + '</section>';
    if (id === 'Q03' && d.analistas && d.analistas.length) {
      extra = '<section class="card flush"><div class="card-head"><h2>Por analista</h2></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Analista</th><th>Processos</th><th>Aprovados na 1ª</th><th>%</th></tr></thead><tbody>' +
        d.analistas.map(function (a) { return '<tr><td>' + h(a.analista) + '</td><td>' + a.processos + '</td><td>' + a.aprovados + '</td><td>' + (a.pct == null ? '' : a.pct + '%') + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    }
    var f = c.ficha || {};
    // "45 de 253" vira 18% em destaque, com a base embaixo; amostra (falta dado) continua como contagem
    var principal = c.situacao === 'medido' && c.pct != null && / de /.test(c.valor) ? c.pct + '%' : c.valor;
    return '<div class="head"><div><p class="small"><a class="back" href="#/admin/indicadores">Indicadores CoE</a> / ' + h(c.frente) + ' / ' + c.id + '</p>' +
      '<h1>' + h(c.indicador) + '</h1></div><div class="row no-print">' + (ant ? '<a class="btn" href="#/admin/indicadores/' + ant.id + '">‹ ' + ant.id + '</a>' : '') + (prox ? '<a class="btn" href="#/admin/indicadores/' + prox.id + '">' + prox.id + ' ›</a>' : '') + '</div></div>' +
      '<div class="grid g3"><div class="tile"><span>Resultado</span><b>' + h(principal) + '</b><small>' + h(base(c) && base(c) !== principal ? base(c) : c.detalhe) + '</small></div>' +
      '<div class="tile"><span>Situação</span><b style="font-size:18px">' + sit(c) + '</b><small>Fonte: ' + h(c.fonte) + '</small></div>' +
      '<div class="tile"><span>Dados de</span><b style="font-size:18px">' + h(dia(d.migracaoDia)) + '</b><small>migração pelo robô; Labs em tempo real</small></div></div>' +
      '<section class="card ind-ficha"><div><h3>Leitura atual</h3><p>' + h(c.detalhe) + '</p></div><div><h3>Como é calculado</h3><p>' + h(f.calculo) + '</p></div>' +
      '<div><h3>Limitações</h3><p>' + h(f.limitacoes) + '</p></div><div><h3>Próximo passo sugerido</h3><p>' + h(f.proximo) + '</p></div></section>' + extra;
  }

  /* ---------- exportação ---------- */
  function csv(d) {
    var linhas = [['ID', 'Dimensão', 'Indicador', 'Resultado', 'Numerador', 'Denominador', 'Situação', 'Fonte', 'Contexto']].concat(d.cartoes.map(function (c) {
      return [c.id, c.frente, c.indicador, c.valor, c.num == null ? '' : c.num, c.den == null ? '' : c.den, (SIT[c.situacao] || [c.situacao])[0], c.fonte, c.detalhe];
    }));
    var txt = '﻿' + linhas.map(function (l) { return l.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
    a.download = 'CoE_Indicadores_' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- entrada ---------- */
  async function ver(id) {
    A = window.CoeApp;
    var r = await Promise.all([A.api('/api/indicadores-coe'), A.api('/api/migracao/contagens?dias=60')]);
    var d = r[0], mig = r[1].dias || [];
    if (id) { A.app.innerHTML = A.layout('#/admin/indicadores', detalhe(d, mig, id)); A.bindLayout(); return; }
    var medidos = d.cartoes.filter(function (c) { return c.situacao === 'medido'; }).length;
    function desenhar() {
      A.app.innerHTML = A.layout('#/admin/indicadores',
        '<div class="head"><div><p class="ind-sobre">Monitoramento do CoE</p><h1>Indicadores CoE</h1><p class="lead">Migração, governança, qualidade e observabilidade em um só lugar: ' + medidos + ' de ' + d.cartoes.length + ' indicadores medidos. Clique em um indicador para ver como é calculado.</p></div>' +
        '<div class="ind-acoes no-print"><small>Migração: dados de ' + h(dia(d.migracaoDia)) + '</small><div class="row"><button type="button" class="btn" id="ind-csv">Extrair dados · CSV</button><button type="button" class="btn primary" id="ind-pdf">Exportar PDF</button></div></div></div>' +
        '<nav class="ind-abas no-print" role="tablist">' + ABAS.map(function (a) { return '<button type="button" role="tab" aria-selected="' + (aba === a[0]) + '" data-aba="' + a[0] + '">' + a[1] + '</button>'; }).join('') + '</nav>' +
        (aba === 'geral' ? visaoGeral(d, mig) : abaFrente(d, mig, aba)) +
        '<p class="small muted">Fontes: Labs (autoavaliações, em tempo real), Lovable (pelo robô, uma vez por dia), Zeev e integrações (extração pendente). Indicador sem dado não representa zero.</p>');
      A.bindLayout();
      Array.prototype.forEach.call(document.querySelectorAll('[data-aba]'), function (b) { b.addEventListener('click', function () { aba = b.getAttribute('data-aba'); desenhar(); }); });
      document.getElementById('ind-csv').addEventListener('click', function () { csv(d); });
      document.getElementById('ind-pdf').addEventListener('click', function () { window.print(); });
    }
    desenhar();
  }
  window.CoeIndicadores = { ver: ver };
})();
