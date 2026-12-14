/* PAINEL · seção MEGAKPOP (inteligência de dados do fan game). Lê public.painel_megakpop (mesma chave do painel) e desenha
   tudo dentro de #mk-corpo. Chamado por index.html: PainelMk.pede({ chave, API, ANON }). Só números agregados (sem dado pessoal).
   Regras de alerta/recomendação: megakpop-regras.js (a mesma do relatório semanal). "pouca amostra" = menos de 30 partidas
   (20 respostas por pergunta, 100 sessões por variante de A/B). Texto vindo do banco só entra por esc(). */
(function () {
  var NOMES = (window.MkRegras && MkRegras.NOMES) || {};
  var MEMBROS = { rm: 'RM', jin: 'Jin', suga: 'SUGA', 'j-hope': 'J-Hope', jimin: 'Jimin', v: 'V', 'jung-kook': 'Jung Kook' };
  var CORES = { guess: '#ff4fa3', quiz: '#8955f7', who: '#2ec4b6', chant: '#ffb800', setlist: '#ff5a36', memory: '#ff85c5', booth: '#6b7fd7', megamatch: '#ff007f', adivinhe: '#ffe500', dorama: '#c77dff' };
  var ESTADO = { dias: 14, D: null, P: null, jogoEtapa: null, ctx: null, t: 0 };
  var $ = function (id) { return document.getElementById(id); };
  var n = function (x) { return (x == null ? 0 : +x).toLocaleString('pt-BR'); };
  var f1 = function (x) { return x == null ? '—' : (+x).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 1 }); };
  var pct = function (a, b) { return b ? f1(100 * a / b) + '%' : '—'; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var nome = function (j) { return NOMES[j] || (j === 'dorama' ? 'Dorama' : j); };
  var cor = function (j) { return CORES[j] || '#8d99ba'; };
  var mem = function (m) { return MEMBROS[m] || m; };
  var pill = function (v, bom, mau, txt) { return '<span class="pill ' + (v >= bom ? 'bom' : v <= mau ? 'mau' : 'med') + '">' + (txt || f1(v) + '%') + '</span>'; };
  var pouca = function (x) { return x && x.amostra === 'pouca' ? ' <span class="pill mau" title="menos de 30 casos: não tire conclusão">pouca amostra</span>' : ''; };
  var seg = function (s) { s = +s || 0; return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60 ? (s % 60) + ' s' : ''); };
  var bloco = function (t, aj, corpo, cls) { return '<div class="bloco glass' + (cls ? ' ' + cls : '') + '"><h3>' + t + '</h3>' + (aj ? '<p class="aj">' + aj + '</p>' : '') + corpo + '</div>'; };
  var barra = function (rot, v, max, c, txt) { return '<div class="et" style="--cor:' + c + '"><span title="' + esc(rot) + '">' + esc(rot) + '</span><span class="bar"><i style="width:' + (max ? Math.max(v ? 1.5 : 0, 100 * v / max) : 0) + '%"></i></span><b>' + txt + '</b></div>'; };
  var tabela = function (cab, linhas, vazio) { return '<div class="rolar"><table><thead><tr>' + cab.map(function (c, i) { return '<th' + (i === 0 ? ' class="esq"' : '') + '>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' + (linhas.length ? linhas.join('') : '<tr><td colspan="' + cab.length + '" class="esq">' + (vazio || 'Sem dados ainda neste período.') + '</td></tr>') + '</tbody></table></div>'; };
  var lista = function (linhas) { return '<div class="lista">' + (linhas.length ? linhas.join('') : '<div><span>Sem dados ainda.</span><span></span></div>') + '</div>'; };
  var lin = function (a, b) { return '<div><span>' + a + '</span><span>' + b + '</span></div>'; };

  function estilo() {
    if ($('mk-css')) return;
    var s = document.createElement('style'); s.id = 'mk-css';
    s.textContent = '.mk-kpis{margin-bottom:16px}.mk-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(420px,100%),1fr));gap:14px;margin-bottom:14px}.mk-g>*{min-width:0}' +
      '.mk-it{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;align-items:start;padding:8px 0;border-top:1px solid var(--line);font-size:13.5px;line-height:1.45}.mk-it:first-child{border-top:0}' +
      '.mk-seg button{height:30px;padding:0 12px;border-radius:99px;font-size:12.5px;font-weight:600;color:var(--txt-2);background:rgba(255,255,255,.05);box-shadow:inset 0 0 0 1px var(--line)}.mk-seg button[aria-pressed=true]{color:#02040a;background:linear-gradient(115deg,#fff,var(--a1));box-shadow:none}' +
      '.mk-seg{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.mk-et{font:500 11px var(--f-mono);color:var(--txt-3)}.mk-nota{font-size:12px;color:var(--txt-3);margin:8px 0 0}.mk-mat td,.mk-mat th{padding:6px 7px;font-size:12px}';
    document.head.appendChild(s);
  }

  function desenha() {
    var D = ESTADO.D, P = ESTADO.P; if (!D) return;
    var R = window.MkRegras ? MkRegras.analisa(D, P) : { itens: [], ordem: [], resumo: {} };
    var r = D.resumo, J = D.jogos || [], cmp = D.compartilhar || {}, pv = D.preventa || {}, dor = D.dorama || {};
    var concl = r.partidas ? 100 * r.concluidas / r.partidas : null, K = R.resumo.k, d1 = R.resumo.d1;
    var h = '';
    // ---- KPIs
    var kp = [[n(r.sessoes), 'sessões'], [n(r.aparelhos), 'jogadores (aparelhos)'], [n(r.novos), 'jogadores novos'], [n(r.partidas), 'partidas de minijogos'],
      [concl == null ? '—' : f1(concl) + '%', 'conclusão geral'], [f1(r.jogos_por_sessao), 'minijogos por sessão (quem joga)'], [d1 == null ? '—' : f1(d1) + '%', 'volta no dia seguinte (D1)'],
      [K == null ? '—' : f1(K), 'K-fator (novos por quem compartilha)'], [n((D.erros || []).reduce(function (s, e) { return s + e.n; }, 0)), 'erros de JavaScript', (D.erros || []).length > 0]];
    h += '<div class="kpis mk-kpis">' + kp.map(function (x) { return '<div class="kpi glass' + (x[2] ? ' kpi--alerta' : '') + '"><b>' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('') + '</div>';
    if (!r.sessoes) h += '<div class="bloco glass" style="margin-bottom:14px"><p class="aj" style="margin:0">Ainda não chegou nenhum dado de produção neste período. O jogo só envia eventos quando está no ar (localhost e testes ficam de fora). Assim que o jogo entrar no Hub, os números aparecem aqui sozinhos.</p></div>';

    // ---- alertas e recomendações
    var ic = { alerta: '🔴', aviso: '🟡', info: '🔵' };
    h += bloco('O que fazer agora', 'Leitura automática dos números (mesma regra do relatório de segunda). Só dispara com amostra suficiente.',
      R.itens.length ? R.itens.slice(0, 14).map(function (i) { return '<div class="mk-it"><span>' + ic[i.nivel] + '</span><span>' + esc(i.texto) + '</span></div>'; }).join('') : '<p class="aj" style="margin:0">Nada fora do normal (ou amostra ainda pequena demais para alertar).</p>', '') .replace('class="bloco glass"', 'class="bloco glass" style="margin-bottom:14px"');

    // ---- ranking + ordem sugerida
    var maxP = Math.max.apply(null, J.map(function (j) { return j.iniciadas; }).concat([1]));
    var rank = J.map(function (j) {
      return '<tr><td class="esq"><span style="color:' + cor(j.jogo) + '">●</span> ' + esc(nome(j.jogo)) + pouca(j) + '</td><td>' + n(j.iniciadas) + '</td><td>' + n(j.aparelhos) + '</td><td>' + pill(j.concl_pct, 60, 30) + '</td><td>' + seg(j.tempo_medio) + '</td><td>' + (j.score_pct == null ? (j.score_medio == null ? '—' : f1(j.score_medio) + ' pts') : f1(j.score_pct) + '%') + '</td></tr>';
    });
    var ordem = R.ordem.map(function (o) { return '<tr><td>' + o.pos + 'º</td><td class="esq"><span style="color:' + cor(o.jogo) + '">●</span> ' + esc(nome(o.jogo)) + pouca({ amostra: o.amostra }) + '</td><td>' + f1(o.nota) + '%</td></tr>'; });
    h += '<div class="mk-g">' + bloco('Ranking dos minijogos', 'Partidas iniciadas, conclusão (chegou ao resultado), tempo médio das concluídas e pontuação média (% do máximo).',
        tabela(['Minijogo', 'Partidas', 'Jogadores', 'Conclusão', 'Tempo médio', 'Pontuação'], rank) + '<div style="margin-top:12px" class="funil">' + J.map(function (j) { return barra(nome(j.jogo), j.iniciadas, maxP, cor(j.jogo), n(j.iniciadas)); }).join('') + '</div>') +
      bloco('Ordem sugerida no hub', 'SÓ SUGESTÃO (não muda o Lipy Score nem o jogo). Ordena pela taxa de conclusão suavizada: poucas partidas puxam para a média, para não premiar amostra pequena. Confirme no teste A/B antes de mudar.',
        tabela(['Pos.', 'Minijogo', 'Nota'], ordem)) + '</div>';

    // ---- profundidade (funil por etapa) + modos
    var jogosEt = J.map(function (j) { return j.jogo; }).filter(function (j) { return (D.etapas || []).some(function (e) { return e.jogo === j && e.total; }); });
    if (!ESTADO.jogoEtapa || (jogosEt.indexOf(ESTADO.jogoEtapa) < 0 && ESTADO.jogoEtapa !== 'dorama')) ESTADO.jogoEtapa = jogosEt[0] || 'dorama';
    var sel = jogosEt.concat(['dorama']).map(function (j) { return '<button type="button" data-mkj="' + j + '" aria-pressed="' + (j === ESTADO.jogoEtapa) + '">' + esc(nome(j)) + '</button>'; }).join('');
    var fun;
    if (ESTADO.jogoEtapa === 'dorama') {
      var F = dor.funil || [], mx = F.length ? F[0].chegaram : 1;
      fun = F.map(function (e) { return barra('cena ' + e.k, e.chegaram, mx, cor('dorama'), n(e.chegaram) + (e.saiu_aqui ? ' · −' + e.saiu_aqui : '')); }).join('') || '<p class="aj">Sem dados.</p>';
      fun += '<p class="mk-nota">Episódios: ' + (dor.episodios || []).map(function (e) { return esc(mem(e.ep)) + ' ' + n(e.iniciados) + ' (' + f1(e.concl_pct) + '% terminam)' + (e.amostra === 'pouca' ? '*' : ''); }).join(' · ') + '</p>' +
        '<p class="mk-nota">Finais: ' + (dor.finais || []).map(function (e) { return esc(e.final) + ' ' + n(e.n); }).join(' · ') + ' · * pouca amostra</p>';
    } else {
      var E = (D.etapas || []).filter(function (e) { return e.jogo === ESTADO.jogoEtapa; }), mx2 = E.length ? E[0].chegaram : 1;
      fun = E.map(function (e) { var tx = e.chegaram ? Math.round(100 * e.saiu_aqui / e.chegaram) : 0; return barra(e.k === 0 ? 'só abriu' : 'etapa ' + e.k, e.chegaram, mx2, cor(ESTADO.jogoEtapa), n(e.chegaram) + (e.saiu_aqui ? ' · −' + e.saiu_aqui + ' (' + tx + '%)' : '')); }).join('') || '<p class="aj">Sem dados.</p>';
      fun += E.length && E[0].amostra === 'pouca' ? '<p class="mk-nota"><span class="pill mau">pouca amostra</span></p>' : '';
    }
    var modos = (D.modos || []).map(function (m) { return lin(esc(m.modo) + pouca(m), n(m.iniciadas) + ' partidas · conclusão ' + f1(m.concl_pct) + '%'); });
    var quizv = (D.quiz_variantes || []).slice(0, 8).map(function (m) { return lin('Quiz ' + esc(m.variante) + pouca(m), n(m.iniciadas) + ' partidas · conclusão ' + f1(m.concl_pct) + '% · acerto ' + f1(m.score_pct) + '%'); });
    h += '<div class="mk-g">' + bloco('Profundidade: até onde vão', 'Quantas partidas chegaram a cada etapa (e quantas saíram ali: −N). Etapa 0 = abriu e saiu antes da 1ª pergunta.', '<div class="mk-seg" id="mk-seg">' + sel + '</div><div class="funil">' + fun + '</div>') +
      bloco('Modo e variantes', 'Normal, duelo (link de amigo) e desafio da semana; e quais quizzes (era/categoria) mais rodam.', lista(modos) + '<div style="height:10px"></div>' + lista(quizv)) + '</div>';

    // ---- retenção + jogos por sessão + fluxo
    var RE = D.retencao || [], t1 = 0, d1n = 0, t7 = 0, d7n = 0;
    RE.forEach(function (x) { if (x.d1_valido) { t1 += x.tamanho; d1n += x.d1 || 0; } if (x.d7_valido) { t7 += x.tamanho; d7n += x.d7 || 0; } });
    var ret = RE.map(function (x) { return '<tr><td class="esq">' + esc(x.d0.slice(8, 10) + '/' + x.d0.slice(5, 7)) + '</td><td>' + n(x.tamanho) + '</td><td>' + (x.d1_valido ? pct(x.d1, x.tamanho) : '…') + '</td><td>' + (x.d7_valido ? pct(x.d7, x.tamanho) : '…') + '</td></tr>'; });
    var JS = D.jogos_por_sessao || [], mxs = Math.max.apply(null, JS.map(function (x) { return x.sessoes; }).concat([1]));
    var fl = (D.fluxo || []).slice(0, 12).map(function (x) { return '<tr><td class="esq">' + esc(nome(x.de)) + ' → ' + esc(nome(x.para)) + '</td><td>' + n(x.n) + '</td></tr>'; });
    h += '<div class="mk-g">' + bloco('Retenção por coorte (dia do 1º acesso)', 'D1 = voltou no dia seguinte; D7 = voltou em algum dos 7 dias seguintes. "…" = ainda não deu tempo. Total D1: <b>' + (t1 ? f1(100 * d1n / t1) + '%' : '—') + '</b> · D7: <b>' + (t7 ? f1(100 * d7n / t7) + '%' : '—') + '</b>' + (t1 && t1 < 30 ? ' <span class="pill mau">pouca amostra</span>' : ''),
        tabela(['Coorte', 'Jogadores', 'D1', 'D7'], ret)) +
      bloco('Minijogos por sessão', 'Quantos minijogos a pessoa começa numa visita (6 = 6 ou mais).', '<div class="funil">' + JS.map(function (x) { return barra(x.faixa + (x.faixa === 6 ? '+' : '') + ' minijogo(s)', x.sessoes, mxs, '#2ad8ff', n(x.sessoes)); }).join('') + '</div>' +
        '<h3 style="margin-top:16px">Entrada → próximo minijogo</h3><p class="aj">Primeiro minijogo da sessão e o que a pessoa joga em seguida.</p>' + tabela(['Fluxo', 'Sessões'], fl)) + '</div>';

    // ---- perfil
    var MB = D.membros || [], mxm = Math.max.apply(null, MB.map(function (x) { return x.n; }).concat([1])), ER = D.eras || [], mxe = Math.max.apply(null, ER.map(function (x) { return x.n; }).concat([1]));
    h += '<div class="mk-g">' + bloco('Membro favorito', 'Distribuição entre quem criou a carteirinha (só o id do membro, nada de apelido).', '<div class="funil">' + MB.map(function (x) { return barra(mem(x.membro), x.n, mxm, '#ff007f', n(x.n)); }).join('') + '</div>') +
      bloco('Era favorita', 'Distribuição das eras escolhidas.', '<div class="funil">' + ER.map(function (x) { return barra(x.era, x.n, mxe, '#8955f7', n(x.n)); }).join('') + '</div>') + '</div>';

    // ---- conteúdo difícil
    var DF = (D.dificeis || []).map(function (q) { return '<tr><td class="esq"><span style="color:' + cor(q.jogo) + '">●</span> ' + esc(nome(q.jogo)) + '</td><td class="esq">' + esc(q.id) + '</td><td>' + n(q.n) + '</td><td>' + pill(100 - q.erro_pct, 50, 25, f1(q.erro_pct) + '% erram') + '</td><td>' + (q.tent_medio == null ? '—' : f1(q.tent_medio)) + '</td><td>' + f1(q.seg_medio) + ' s</td><td>' + (q.amostra === 'pouca' ? '<span class="pill mau">pouca amostra</span>' : '') + '</td></tr>'; });
    h += '<div class="mk-g">' + bloco('Perguntas e dicas mais difíceis', 'Taxa de erro por id estável (quiz: c:/e:categoria:n · quem: membro:tipo · adivinhe: membro; setlist: rodada). Para melhorar o conteúdo: muito difícil = rever enunciado/dica; muito fácil = subir o nível. Mínimo de 5 respostas.', tabela(['Minijogo', 'Id', 'Respostas', 'Erro', 'Tentativas', 'Tempo', ''], DF), 'mk-largo') + '</div>';

    // ---- compartilhar / duelos
    var canais = (cmp.canais || []).map(function (c) { return lin(esc(c.canal), n(c.n)); });
    var kf = [['Painéis de compartilhar abertos', cmp.paineis_abertos], ['Cartões gerados', cmp.cartoes], ['Quem compartilhou (aparelhos)', cmp.compartilhadores], ['Links abertos (desafio/compartilhado)', cmp.links_abertos],
      ['Sessões vindas de link', cmp.sessoes_de_link], ['Partidas iniciadas por quem veio de link', cmp.partidas_de_link], ['Jogadores NOVOS que vieram de link', cmp.novos_via_link], ['Jogadores novos no total', cmp.novos_total]];
    var mxk = Math.max.apply(null, kf.map(function (x) { return x[1] || 0; }).concat([1]));
    var du = D.duelos || {}, dures = (du.resultado || []).map(function (x) { return lin(esc(x.resultado), n(x.n)); });
    h += '<div class="mk-g">' + bloco('Compartilhamento e K-fator', 'Cartão gerado → ação → link aberto → partida → jogador novo. K = novos jogadores via link ÷ quem compartilhou' + (K != null ? ' = <b>' + f1(K) + '</b>' : ' (sem amostra ainda)') + '.',
        '<div class="funil">' + kf.map(function (x) { return barra(x[0], x[1] || 0, mxk, '#3ef08a', n(x[1])); }).join('') + '</div><h3 style="margin-top:14px">Canal usado</h3>' + lista(canais)) +
      bloco('Duelos', 'Desafios entre amigos (link com seed: mesma partida para os dois).', lista([lin('Links de desafio abertos', n(du.links)), lin('Desafios criados (botão desafiar)', n(du.criados)), lin('Aceitos', n(du.aceitos) + ' (' + pct(du.aceitos, du.links) + ' dos links)'), lin('Concluídos', n(du.concluidos)), lin('Pedidos de revanche', n(du.revanches))].concat(dures)) +
        '<p class="mk-nota">Por minijogo: ' + (du.por_jogo || []).map(function (x) { return esc(nome(x.jogo)) + ' ' + n(x.aceitos); }).join(' · ') + '</p>') + '</div>';

    // ---- música / pacotes / pré-venda
    var MU = (D.musicas || []).map(function (m) { return '<tr><td class="esq">' + esc(m.faixa) + pouca(m) + '</td><td>' + n(m.tocadas) + '</td><td>' + pct(m.puladas, m.tocadas) + '</td><td>' + pct(m.ate_o_fim, m.tocadas) + '</td><td>' + (m.seg_ouvidos == null ? '—' : seg(m.seg_ouvidos)) + '</td><td>' + n(m.favoritadas) + '</td></tr>'; });
    var pk = D.pacotes || {}, pvm = Math.max(pv.card || 0, 1);
    h += '<div class="mk-g">' + bloco('Músicas', 'Mais tocadas, % puladas (skip) e quanto tempo se ouve em média.', tabela(['Faixa', 'Tocadas', 'Puladas', 'Até o fim', 'Ouvido', 'Favoritas'], MU)) +
      bloco('Pré-venda Dorama+ e fotocards', 'Funil (aparelhos distintos): viu o card → abriu → marcou o aceite → clicou comprar. "Voltou ?preventa=ok" = pós-pagamento.',
        '<div class="funil">' + [['Viu o card', pv.card], ['Abriu os detalhes', pv.abriu], ['Marcou o aceite', pv.marcou], ['Clicou em comprar', pv.comprar], ['Voltou com ?preventa=ok', pv.voltou_ok]].map(function (x) { return barra(x[0], x[1] || 0, pvm, '#ffe500', n(x[1]) + ' · ' + pct(x[1], pv.card)); }).join('') + '</div>' +
        (pv.card < 30 ? '<p class="mk-nota"><span class="pill mau">pouca amostra</span></p>' : '') +
        '<h3 style="margin-top:16px">Fotocards</h3>' + lista([lin('Pacotes abertos', n(pk.abertos) + ' por ' + n(pk.aparelhos) + ' jogadores'), lin('Com carta rara ou melhor', n(pk.raras)), lin('Com lendária', n(pk.lendarias)), lin('Álbum aberto', n(pk.albuns) + ' vezes')])) + '</div>';

    // ---- público
    var ID = (D.idiomas || []).map(function (x) { return lin(esc(x.idioma), n(x.n) + ' sessões · ' + pct(x.n, r.sessoes)); }), PA = (D.paises || []).map(function (x) { return lin(esc(x.pais), n(x.aparelhos) + ' jogadores · ' + n(x.n) + ' sessões'); });
    var AP = (D.aparelhos || []).map(function (x) { return lin(esc(x.tipo), n(x.n) + ' sessões · ' + pct(x.n, r.sessoes)); }), NA = (D.navegadores || []).map(function (x) { return lin(esc(x.nav), n(x.n) + ' sessões'); });
    h += '<div class="mk-g">' + bloco('Idioma e país', null, '<h3 style="font-size:.85rem;color:var(--txt-3)">Idioma</h3>' + lista(ID) + '<h3 style="font-size:.85rem;color:var(--txt-3);margin-top:12px">País</h3>' + lista(PA)) +
      bloco('Aparelho e navegador', null, lista(AP) + '<h3 style="font-size:.85rem;color:var(--txt-3);margin-top:12px">Navegador</h3>' + lista(NA)) + '</div>';

    // ---- origem × minijogo favorito + canais
    var CF = D.canal_favorito || [], canais2 = [], jgs = [];
    CF.forEach(function (x) { if (canais2.indexOf(x.canal) < 0) canais2.push(x.canal); if (jgs.indexOf(x.jogo) < 0) jgs.push(x.jogo); });
    jgs.sort(); var tot = {}; CF.forEach(function (x) { tot[x.canal] = (tot[x.canal] || 0) + x.n; });
    var mat = CF.reduce(function (m, x) { (m[x.canal] = m[x.canal] || {})[x.jogo] = x.n; return m; }, {});
    var mt = '<table class="mk-mat"><thead><tr><th class="esq">Canal</th>' + jgs.map(function (j) { return '<th title="' + esc(nome(j)) + '" style="color:' + cor(j) + '">' + esc(nome(j).slice(0, 7)) + '</th>'; }).join('') + '<th>Jogadores</th></tr></thead><tbody>' +
      (canais2.map(function (c) { return '<tr><td class="esq">' + esc(c) + '</td>' + jgs.map(function (j) { var v = (mat[c] || {})[j] || 0, p = tot[c] ? Math.round(100 * v / tot[c]) : 0; return '<td style="background:rgba(42,216,255,' + (p / 160).toFixed(2) + ')">' + (v ? p + '%' : '') + '</td>'; }).join('') + '<td>' + n(tot[c]) + '</td></tr>'; }).join('') || '<tr><td colspan="' + (jgs.length + 2) + '" class="esq">Sem dados ainda.</td></tr>') + '</tbody></table>';
    var CN = (D.canais || []).map(function (c) { return '<tr><td class="esq">' + esc(c.canal) + pouca(c) + '</td><td>' + n(c.sessoes) + '</td><td>' + n(c.aparelhos) + '</td><td>' + f1(c.jogou_pct) + '%</td><td>' + f1(c.concluiu_pct) + '%</td><td>' + f1(c.jogos_por_sessao) + '</td></tr>'; });
    h += '<div class="mk-g">' + bloco('Origem × minijogo favorito', 'De onde veio o jogador (1ª visita) e qual minijogo ele mais joga: % dentro de cada canal. Para saber que público quer o quê.', '<div class="rolar">' + mt + '</div>') +
      bloco('Funil por origem', 'Da visita ao minijogo concluído, por canal (utm/origem do link; "compartilhamento" = links do próprio jogo).', tabela(['Canal', 'Sessões', 'Jogadores', 'Jogou', 'Concluiu', 'Jogos/sessão'], CN)) + '</div>';

    // ---- A/B
    var AB = (D.ab || []).map(function (x) { return '<tr><td class="esq">' + esc(x.exp) + '</td><td>' + esc(x.variante) + '</td><td>' + n(x.sessoes) + '</td><td>' + (x.clique_hub_pct == null ? '—' : f1(x.clique_hub_pct) + '%') + '</td><td>' + f1(x.partidas_por_sessao) + '</td><td>' + f1(x.novos_pct) + '%</td><td>' + f1(x.duas_mais_pct) + '%</td><td>' + f1(x.concluiu_pct) + '%</td><td>' + (x.amostra === 'pouca' ? '<span class="pill mau">pouca amostra</span>' : '') + '</td></tr>'; });
    var HC = (D.hub_cliques || []).map(function (x) { return lin(esc(x.bloco), 'posição média ' + f1(x.posicao_media) + ' · ' + n(x.n) + ' cliques'); });
    h += '<div class="mk-g">' + bloco('Testes A/B do hub', 'hub_ordem: B = MegaMatch e Adivinhe no topo da lista · hub_badge: B = selo NEW nos dois. Atribuição fixa por aparelho. A decisão só vale com 100+ sessões por variante e diferença estatística (o texto de "O que fazer agora" diz quando). Desligar/forçar: constante AB e ?mk_ab= em js/analytics.js.',
        tabela(['Teste', 'Var.', 'Sessões', 'Clicou no hub', 'Partidas/sessão', 'Jogou os novos', '2+ jogos', 'Concluiu 1+', ''], AB)) +
      bloco('Cliques no hub', 'Que bloco recebe o clique e em que posição da grade estava.', lista(HC)) + '</div>';

    // ---- performance e erros
    var PF = (D.perf || []).map(function (p) { return '<tr><td class="esq">' + esc(p.tipo) + (p.leve ? ' · leve' : '') + '</td><td>' + n(p.n) + '</td><td>' + f1(p.p50 / 1000) + ' s</td><td>' + pill(-p.p90, -4000, -6000, f1(p.p90 / 1000) + ' s') + '</td></tr>'; });
    var ER2 = (D.erros || []).map(function (e) { return '<tr><td class="esq">' + esc(e.tipo) + '</td><td class="esq" style="white-space:normal">' + esc(e.msg) + (e.linha ? ' · linha ' + e.linha : '') + '</td><td>' + n(e.n) + '</td><td>' + n(e.aparelhos) + '</td></tr>'; });
    h += '<div class="mk-g">' + bloco('Tempo até jogável', 'Do abrir da página até o loader sumir (mediana p50 e 90% p90). Meta: p90 abaixo de 4 s.', tabela(['Aparelho', 'Sessões', 'p50', 'p90'], PF)) +
      bloco('Erros de JavaScript', 'Cada erro conta uma vez por sessão (máx. 10). Mensagem limpa, sem dado pessoal.', tabela(['Tipo', 'Mensagem', 'Vezes', 'Aparelhos'], ER2, 'Nenhum erro neste período.')) + '</div>';

    $('mk-corpo').innerHTML = h;
    $('mk-estado').textContent = 'janela: ' + new Date(D.config.ini).toLocaleDateString('pt-BR') + ' a ' + new Date(D.config.fim).toLocaleDateString('pt-BR') + ' · atualizado ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function rpc(ctx, corpo) {
    return fetch(ctx.API + '/rest/v1/rpc/painel_megakpop', { method: 'POST', headers: { apikey: ctx.ANON, Authorization: 'Bearer ' + ctx.ANON, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }).then(function (r) { return r.ok ? r.json() : null; });
  }
  function pede(ctx, forca) {
    estilo(); ESTADO.ctx = ctx || ESTADO.ctx; ctx = ESTADO.ctx; if (!ctx || !ctx.chave) return;
    if (!forca && Date.now() - ESTADO.t < 120000) return; ESTADO.t = Date.now();
    var d = ESTADO.dias;
    Promise.all([rpc(ctx, { p_chave: ctx.chave, p_dias: d, p_ate: 0 }), rpc(ctx, { p_chave: ctx.chave, p_dias: d, p_ate: d })]).then(function (x) {
      if (!x[0] || !x[0].config) return; ESTADO.D = x[0]; ESTADO.P = x[1] && x[1].config ? x[1] : null; $('sec-mk').hidden = false; desenha();
    }).catch(function () { });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-mkd]'); if (b) { ESTADO.dias = +b.getAttribute('data-mkd'); document.querySelectorAll('[data-mkd]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); pede(null, true); return; }
    var j = e.target.closest && e.target.closest('[data-mkj]'); if (j) { ESTADO.jogoEtapa = j.getAttribute('data-mkj'); desenha(); }
  });
  window.PainelMk = { pede: pede, _estado: ESTADO, _desenha: desenha };
})();
