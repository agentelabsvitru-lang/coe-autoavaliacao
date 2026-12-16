// Fichas técnicas dos 11 indicadores da V3: o texto da página de detalhe de cada indicador (pedido da Mel em 15/12,
// a partir das fichas do protótipo V4). Descrevem o cálculo que está em indicadores.js; mudou a regra, muda a ficha.
export const FICHAS = {
  G01: {
    calculo: 'Processos cuja última rodada enviada ao CoE está aprovada (com ou sem ressalva) ÷ processos enviados ao CoE. Processo = nome + código do app, como no Painel gráfico.',
    limitacoes: 'Considera só os processos que passaram pela autoavaliação do Labs; certificações feitas fora dele não entram.',
    proximo: 'Listar os processos enviados ao CoE com a situação da última rodada.',
  },
  G02: {
    calculo: 'Análises decididas pelo CoE (aprovado, aprovado com ressalva ou devolvido): aprovadas, com ou sem ressalva ÷ total decidido. O percentual sem contar as com ressalva aparece ao lado.',
    limitacoes: 'Conta análises (rodadas), não processos: um processo devolvido e reenviado conta duas vezes.',
    proximo: 'Mostrar as ressalvas por item do manual, com os filtros que já existem no Labs.',
  },
  M01: {
    calculo: 'Processos migrados ÷ processos no escopo (cadastrados no Lovable menos os cancelados). O robô envia as contagens uma vez por dia.',
    limitacoes: 'Depende da etapa estar atualizada no Lovable; o número muda uma vez por dia, no envio do robô.',
    proximo: 'Meta por onda, para comparar previsto x realizado.',
  },
  M02: {
    calculo: 'Processos do escopo em etapa de impedimento (Impedido, Impedido TI/Área, Impedido em revisão com a área), por área e por onda.',
    limitacoes: 'O motivo e a data de início do impedimento não vêm do Lovable.',
    proximo: 'Trazer o motivo e há quanto tempo o processo está impedido.',
  },
  M03: {
    calculo: 'Entre os processos com data prevista e data real no Lovable: concluídos até a data prevista ÷ total com as duas datas.',
    limitacoes: 'Poucos processos têm as duas datas preenchidas: é uma amostra, não uma taxa consolidada. Ainda não usa a data da GMUD.',
    proximo: 'Preencher as datas no Lovable ou trazer a data da GMUD do Zeev.',
  },
  Q01: {
    calculo: '(Atividades do AS-IS − atividades do TO-BE) ÷ atividades do AS-IS, contando humanas e de script, nos processos certificados cujo nome bate com o Lovable.',
    limitacoes: 'O TO-BE só é gravado nas autoavaliações feitas a partir de 11/12, e o nome do processo precisa ser igual nos dois lados.',
    proximo: 'Usar a extração da engenharia reversa como referência do AS-IS e a IA do Labs para comparar com o TO-BE entregue.',
  },
  Q02: {
    calculo: 'Mesma base da simplificação, só com as atividades humanas: (humanas no AS-IS − humanas no TO-BE) ÷ humanas no AS-IS.',
    limitacoes: 'As mesmas da simplificação do processo.',
    proximo: 'O mesmo da simplificação do processo.',
  },
  Q03: {
    calculo: 'Processos aprovados na primeira validação do CoE ÷ processos com a primeira validação concluída, no total e por analista (a lista por analista aparece só para admin).',
    limitacoes: 'Considera a primeira rodada enviada por analista e processo; rodadas em rascunho não contam.',
    proximo: 'Acompanhar a evolução mês a mês por analista.',
  },
  O01: {
    calculo: 'Chamados do aplicativo Fluxo Zeev - Falhas: tempo da abertura até a conclusão, comparado com o SLA da prioridade.',
    limitacoes: 'Ainda não extraído. O acesso à API do Zeev foi testado em 15/12.',
    proximo: 'Extração diária pela API do Zeev, junto com o envio do robô.',
  },
  O02: {
    calculo: 'Tarefa Avaliar atendimento do chamado no Zeev: respostas de "Demanda solucionada?" e a nota da avaliação.',
    limitacoes: 'Ainda não extraído. O acesso à API do Zeev foi testado em 15/12.',
    proximo: 'Extração diária pela API do Zeev, junto com o envio do robô.',
  },
  O03: {
    calculo: 'Taxa de sucesso das integrações críticas, a partir dos logs de execução.',
    limitacoes: 'A fonte dos logs está em análise com o Neto.',
    proximo: 'Definir quais integrações entram e de onde vêm os logs.',
  },
};
