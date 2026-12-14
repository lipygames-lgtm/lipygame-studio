/* MEGAKPOP — regras de leitura dos números (alertas, anomalias, recomendações e ordem sugerida do hub).
   Código ÚNICO usado pelo painel do estúdio (navegador: window.MkRegras) e pelo relatório semanal (Node: require).
   Entrada: o JSON de public.painel_megakpop() da janela atual (cur) e da janela anterior de mesmo tamanho (prev, pode ser null).
   Saída: { itens: [{nivel, tipo, jogo?, texto}], ordem: [{jogo, conclusao, partidas, motivo}], resumo }.
   Nível: 'alerta' (agir), 'aviso' (olhar), 'info'. Tudo exige AMOSTRA mínima (MIN = 30 partidas, 20 respostas por pergunta,
   100 sessões por variante de A/B): abaixo disso a regra nem dispara. A ordem sugerida é SÓ sugestão: não altera o Lipy Score. */
(function (raiz, fab) { if (typeof module === 'object' && module.exports) module.exports = fab(); else raiz.MkRegras = fab(); })(this, function () {
  var MIN = 30, MIN_Q = 20, MIN_AB = 100;
  var NOMES = { guess: 'Adivinhe a Música', quiz: 'Quiz por Era', who: 'Quem é Quem', chant: 'Fanchant', setlist: 'Setlist', memory: 'Memória de Fotocards', booth: 'Photobooth', megamatch: 'MegaMatch', adivinhe: 'Adivinhe o Membro' };
  var nome = function (j) { return NOMES[j] || j; };
  var pc = function (a, b) { return b ? 100 * a / b : null; };
  var f1 = function (x) { return x == null ? '—' : (Math.round(x * 10) / 10).toString().replace('.', ','); };
  var mapa = function (l, k) { var m = {}; (l || []).forEach(function (x) { m[x[k]] = x; }); return m; };
  // z de duas proporções (p1 de n1 contra p2 de n2)
  function z2(x1, n1, x2, n2) { if (!n1 || !n2) return 0; var p = (x1 + x2) / (n1 + n2), se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2)); return se ? (x1 / n1 - x2 / n2) / se : 0; }

  function analisa(cur, prev) {
    var itens = [], push = function (nivel, tipo, texto, jogo) { itens.push({ nivel: nivel, tipo: tipo, texto: texto, jogo: jogo || null }); };
    if (!cur) return { itens: itens, ordem: [], resumo: {} };
    var J = cur.jogos || [], JP = mapa(prev && prev.jogos, 'jogo'), totalPartidas = (cur.resumo && cur.resumo.partidas) || 0;

    // 1. conclusão baixa / queda de conclusão / minijogo que ninguém escolhe
    J.forEach(function (j) {
      if (j.iniciadas < MIN) return;
      if (j.concl_pct < 30) push('alerta', 'conclusao_baixa', nome(j.jogo) + ': só ' + f1(j.concl_pct) + '% das ' + j.iniciadas + ' partidas chegam ao fim (alerta abaixo de 30%). Veja em qual etapa o pessoal sai e encurte ou facilite.', j.jogo);
      var p = JP[j.jogo];
      if (p && p.iniciadas >= MIN && p.concl_pct - j.concl_pct >= 10) push('alerta', 'queda_conclusao', nome(j.jogo) + ': conclusão caiu de ' + f1(p.concl_pct) + '% para ' + f1(j.concl_pct) + '% (' + f1(p.concl_pct - j.concl_pct) + ' pontos) em relação ao período anterior. Algo mudou (conteúdo, bug, público novo).', j.jogo);
      if (p && p.iniciadas >= MIN && j.concl_pct - p.concl_pct >= 10) push('info', 'alta_conclusao', nome(j.jogo) + ': conclusão subiu de ' + f1(p.concl_pct) + '% para ' + f1(j.concl_pct) + '%.', j.jogo);
    });
    if (totalPartidas >= 100) {
      var n = J.length || 1;
      J.forEach(function (j) {
        var fatia = 100 * j.iniciadas / totalPartidas;
        if (fatia < 100 / n / 3) push('aviso', 'ninguem_escolhe', nome(j.jogo) + ' recebe só ' + f1(fatia) + '% das partidas (uma fatia igual seria ' + f1(100 / n) + '%). Ou o ícone/posição não chama, ou o público não quer. Mover para o topo do hub e medir de novo (teste A/B hub_ordem).', j.jogo);
      });
      // jogo que está entre os últimos em partidas mas entre os melhores em conclusão: "tesouro escondido"
      var ord = J.filter(function (j) { return j.iniciadas >= MIN; }).slice().sort(function (a, b) { return b.concl_pct - a.concl_pct; });
      if (ord.length >= 4) {
        var topo = ord[0], vol = J.slice().sort(function (a, b) { return b.iniciadas - a.iniciadas; }), pos = vol.findIndex(function (x) { return x.jogo === topo.jogo; });
        if (pos >= vol.length - 3) push('aviso', 'mover_topo', 'Mover ' + nome(topo.jogo) + ' para o topo do hub: tem a MELHOR conclusão (' + f1(topo.concl_pct) + '%) mas é o ' + (pos + 1) + 'º em partidas de ' + vol.length + '.', topo.jogo);
      }
    }

    // 2. pico de abandono por etapa (etapa que perde ≥ 25% de quem chega, e ≥ 2× a média do jogo)
    var porJogo = {};
    (cur.etapas || []).forEach(function (e) { (porJogo[e.jogo] = porJogo[e.jogo] || []).push(e); });
    Object.keys(porJogo).forEach(function (jg) {
      var es = porJogo[jg].filter(function (e) { return e.chegaram >= MIN; }); if (es.length < 3) return;
      var taxas = es.map(function (e) { return e.saiu_aqui / e.chegaram; }), media = taxas.reduce(function (a, b) { return a + b; }, 0) / taxas.length;
      es.forEach(function (e, i) { if (taxas[i] >= .25 && taxas[i] >= 2 * media) push('aviso', 'pico_abandono', nome(jg) + ': na etapa ' + e.k + ' saem ' + f1(100 * taxas[i]) + '% de quem chega (' + e.saiu_aqui + ' de ' + e.chegaram + '), contra média de ' + f1(100 * media) + '%. Encurtar o jogo ou facilitar essa etapa.', jg); });
    });
    var dor = cur.dorama || {};
    (function () {
      var fu = (dor.funil || []).filter(function (e) { return e.chegaram >= MIN; });
      fu.forEach(function (e) { if (e.saiu_aqui / e.chegaram >= .2) push('aviso', 'pico_abandono_dorama', 'Dorama: na cena ' + e.k + ' saem ' + f1(100 * e.saiu_aqui / e.chegaram) + '% de quem chega (' + e.saiu_aqui + ' de ' + e.chegaram + '). Rever o ritmo/texto dessa cena.', 'dorama'); });
    })();

    // 3. conteúdo: perguntas difíceis e fáceis demais
    (cur.dificeis || []).forEach(function (q) {
      if (q.n < MIN_Q) return;
      if (q.erro_pct >= 70) push('aviso', 'pergunta_dificil', nome(q.jogo) + ' · ' + q.id + ': ' + f1(q.erro_pct) + '% erram (' + q.n + ' respostas). Rever o enunciado/dica ou trocar a pergunta.', q.jogo);
    });
    (cur.dificeis || []).slice().reverse().forEach(function (q) { if (q.n >= 50 && q.erro_pct <= 5) push('info', 'pergunta_facil', nome(q.jogo) + ' · ' + q.id + ': só ' + f1(q.erro_pct) + '% erram (' + q.n + ' respostas): fácil demais, pode virar pergunta de nível difícil.', q.jogo); });

    // 4. retenção
    var ret = function (r) { var c = (r || []).filter(function (x) { return x.d1_valido; }), t = c.reduce(function (a, x) { return a + x.tamanho; }, 0), d = c.reduce(function (a, x) { return a + (x.d1 || 0); }, 0); return t >= MIN ? 100 * d / t : null; };
    var d1 = ret(cur.retencao), d1p = prev ? ret(prev.retencao) : null;
    if (d1 != null && d1 < 15) push('aviso', 'retencao_baixa', 'Retenção D1 em ' + f1(d1) + '% (menos de 15% voltam no dia seguinte). Presente diário, notificação e desafio da semana são as alavancas.');
    if (d1 != null && d1p != null && d1p - d1 >= 5) push('alerta', 'queda_retencao', 'Retenção D1 caiu de ' + f1(d1p) + '% para ' + f1(d1) + '%.');

    // 5. compartilhamento (K-fator)
    var cmp = cur.compartilhar || {}, k = cmp.compartilhadores >= MIN ? cmp.novos_via_link / cmp.compartilhadores : null;
    if (k != null) push(k < .1 ? 'aviso' : 'info', 'k_fator', 'K-fator de compartilhamento: ' + f1(k) + ' novo(s) jogador(es) por quem compartilhou (' + cmp.novos_via_link + ' novos via link / ' + cmp.compartilhadores + ' compartilhadores). ' + (k < .1 ? 'Quase ninguém entra por link: testar o texto/cartão e o botão "Desafiar um amigo".' : k >= 1 ? 'Crescimento viral!' : 'Bom, dá para melhorar o cartão e o texto.'));

    // 6. erros e desempenho
    (cur.erros || []).forEach(function (e) { if (e.aparelhos >= 5) push('alerta', 'erro_js', 'Erro de JavaScript em ' + e.aparelhos + ' aparelhos (' + e.n + 'x): ' + e.tipo + ' · ' + e.msg + (e.linha ? ' (linha ' + e.linha + ')' : '') + '.'); });
    (cur.perf || []).forEach(function (p) { if (p.n >= MIN && p.p90 > 6000) push('aviso', 'carga_lenta', 'Carga lenta em ' + p.tipo + (p.leve ? ' (modo leve)' : '') + ': 90% abrem em até ' + f1(p.p90 / 1000) + ' s (mediana ' + f1(p.p50 / 1000) + ' s). Meta: tempo até jogável < 4 s.'); });

    // 7. pré-venda
    var pv = cur.preventa || {};
    if (pv.card >= 100) {
      if (pv.abriu / pv.card < .03) push('aviso', 'preventa_card', 'Pré-venda Dorama+: só ' + f1(pc(pv.abriu, pv.card)) + '% de quem vê o card abre os detalhes (' + pv.abriu + ' de ' + pv.card + '). Rever o card (arte, texto, posição).');
      if (pv.abriu >= 30 && pv.comprar / pv.abriu < .03) push('aviso', 'preventa_compra', 'Pré-venda: de ' + pv.abriu + ' que abriram, ' + pv.comprar + ' clicaram em comprar (' + f1(pc(pv.comprar, pv.abriu)) + '%). Rever preço/benefícios/consentimento.');
    }

    // 8. música
    (cur.musicas || []).forEach(function (m) { if (m.tocadas >= MIN && m.puladas / m.tocadas >= .5) push('info', 'musica_pulada', 'Faixa ' + m.faixa + ' é pulada em ' + f1(pc(m.puladas, m.tocadas)) + '% das vezes (' + m.tocadas + ' tocadas): talvez tirar da fila de abertura.'); });

    // 9. A/B (só conclui com amostra e diferença estatística)
    var ab = {}; (cur.ab || []).forEach(function (x) { (ab[x.exp] = ab[x.exp] || {})[x.variante] = x; });
    Object.keys(ab).forEach(function (exp) {
      var A = ab[exp].A, B = ab[exp].B; if (!A || !B) return;
      if (A.sessoes < MIN_AB || B.sessoes < MIN_AB) { push('info', 'ab_amostra', 'Teste ' + exp + ': ainda sem amostra (A ' + A.sessoes + ' / B ' + B.sessoes + ' sessões; precisa de ' + MIN_AB + ' em cada).'); return; }
      var z = z2(Math.round(B.novos_pct * B.sessoes / 100), B.sessoes, Math.round(A.novos_pct * A.sessoes / 100), A.sessoes);
      var difu = B.partidas_por_sessao - A.partidas_por_sessao;
      if (Math.abs(z) >= 1.96) push('aviso', 'ab_resultado', 'Teste ' + exp + ': a variante ' + (z > 0 ? 'B' : 'A') + ' vence em "jogou MegaMatch/Adivinhe" (' + f1(B.novos_pct) + '% em B contra ' + f1(A.novos_pct) + '% em A, z=' + f1(z) + '). Partidas por sessão: A ' + f1(A.partidas_por_sessao) + ' · B ' + f1(B.partidas_por_sessao) + '. Se manter a vencedora, desligar o teste (AB em js/analytics.js).');
      else push('info', 'ab_resultado', 'Teste ' + exp + ': sem diferença significativa (B ' + f1(B.novos_pct) + '% × A ' + f1(A.novos_pct) + '% em "jogou os novos"; z=' + f1(z) + '; partidas por sessão ' + f1(difu) + ' de diferença). Continuar medindo.');
    });

    // 10. ordem sugerida do hub: conclusão (média ponderada com a global, para não premiar amostra pequena)
    var glob = J.reduce(function (a, j) { return a + j.concluidas; }, 0) / (J.reduce(function (a, j) { return a + j.iniciadas; }, 0) || 1) * 100, K = 20;
    var ordem = J.map(function (j) {
      var suav = (j.concluidas + K * glob / 100) / (j.iniciadas + K) * 100;   // encolhe para a média quando há poucas partidas
      return { jogo: j.jogo, conclusao: j.concl_pct, partidas: j.iniciadas, nota: suav, amostra: j.iniciadas >= MIN ? 'ok' : 'pouca' };
    }).sort(function (a, b) { return b.nota - a.nota; });
    ordem.forEach(function (o, i) { o.pos = i + 1; o.motivo = 'conclusão suavizada ' + f1(o.nota) + '% (real ' + f1(o.conclusao) + '%, ' + o.partidas + ' partidas)' + (o.amostra === 'pouca' ? ' · pouca amostra' : ''); });
    var peso = { alerta: 0, aviso: 1, info: 2 };
    itens.sort(function (a, b) { return peso[a.nivel] - peso[b.nivel]; });
    return { itens: itens, ordem: ordem, resumo: { d1: d1, k: k, conclusao_global: glob } };
  }
  return { analisa: analisa, nome: nome, MIN: MIN, NOMES: NOMES };
});
