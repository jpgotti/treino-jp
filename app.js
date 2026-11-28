/* Interface do app. A lógica testável mora em nucleo.js. Dados ficam só no aparelho (localStorage). */
(function () {
  'use strict';
  var TB = window.TB, $app = document.getElementById('app'), $cam = document.getElementById('camada');
  var CHAVE = 'treino-jp-v1', FCMAX = 190;
  var IC = {
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    no: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
    voltar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    freq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="16" rx="3"/><path d="M3.5 9.5h17M8 3v3M16 3v3"/><path d="M8 14.5l2.5 2.5L16 12"/></svg>',
    menos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 12h12"/></svg>',
    mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 12h12M12 6v12"/></svg>'
  };

  /* ---------- estado salvo ---------- */
  function carregar() {
    try { var s = JSON.parse(localStorage.getItem(CHAVE)); if (s && s.v === 1) return s; } catch (e) {}
    return { v: 1, checks: {}, reg: {}, dias: {} };
  }
  var E = carregar();
  function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(E)); } catch (e) {} }

  /* "Hoje" pode ser simulado com ?hoje=aaaa-mm-dd, só para teste. */
  var param = new URLSearchParams(location.search).get('hoje');
  function hoje() { return /^\d{4}-\d{2}-\d{2}$/.test(param || '') ? param : TB.iso(new Date()); }

  var T = null, V = { tela: 'hoje', dia: hoje(), aberto: {} };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function md(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function num(v) { return String(v).replace('.', ','); }
  function cap(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function lerNum(v) { return parseFloat(String(v).replace(',', '.')); }

  /* ---------- marcações ---------- */
  function checks(data, ex, n) {
    var d = E.checks[data] = E.checks[data] || {}, a = d[ex.id] || [];
    while (a.length < n) a.push(false);
    return a.slice(0, n);
  }
  function series(data, ex) { return TB.numSeries(T, ex, data); }
  function feito(data, ex) { return checks(data, ex, series(data, ex)).every(Boolean); }
  /* Toque na série k: marca da 1 até a k. Tocar de novo na última marcada desmarca só ela. */
  function marcarSerie(data, ex, k) {
    var n = series(data, ex), atual = checks(data, ex, n).filter(Boolean).length, novo = (k === atual) ? k - 1 : k;
    E.checks[data] = E.checks[data] || {};
    E.checks[data][ex.id] = Array.from({ length: n }, function (_, i) { return i < novo; });
    salvar();
  }
  function marcarItens(data, lista, valor) {
    E.checks[data] = E.checks[data] || {};
    lista.forEach(function (ex) { E.checks[data][ex.id] = Array(series(data, ex)).fill(valor); });
    salvar();
  }

  function diarios() { return [T.mobilidade, T.alongamento]; }
  function itensDe(secao) { return secao.blocos.reduce(function (a, b) { return a.concat(b.itens); }, []); }
  function itensDoDia(data) {
    var s = TB.sessaoDoDia(T, data);
    return itensDe(T.mobilidade).concat(s ? itensDe(s) : [], itensDe(T.alongamento));
  }
  function progresso(data) {
    var it = itensDoDia(data);
    return { feitos: it.filter(function (ex) { return feito(data, ex); }).length, total: it.length };
  }

  /* Concluir (ou desfazer) um dia marca (ou desmarca) todos os itens dele. Vale para o botão e para a semana do perfil. */
  function marcarDia(data, feitoDia) {
    if (feitoDia) E.dias[data] = true; else delete E.dias[data];
    marcarItens(data, itensDoDia(data), feitoDia);
  }

  function regDe(id) { return E.reg[id] = E.reg[id] || []; }
  function regHoje(id, data) { var x = regDe(id).filter(function (r) { return r.d === data; })[0]; return x ? x.v : undefined; }
  function setReg(id, data, v) {
    var l = regDe(id).filter(function (x) { return x.d !== data; });
    if (v !== '' && !isNaN(+v)) l.push({ d: data, v: +v });
    l.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    E.reg[id] = l; salvar();
  }
  function degrauEm(data) { var r = TB.vigente(regDe('degrau'), data); return r ? r.v : 1; }

  /* ---------- tela Hoje ---------- */
  function semanaTopo() {
    var seg = TB.segundaDe(V.dia), h = hoje(), out = '';
    for (var k = 0; k < 7; k++) {
      var s = TB.somaDias(seg, k), st = TB.estadoDia(E.dias, s, h, T.inicio), c = 'day';
      if (st === 'f' || st === 's' || st === 'x') c += ' ' + st;
      if (k === 6) c += ' fds';
      if (s === V.dia) c += ' sel';
      if (s === h) c += ' hoje';
      out += '<button class="' + c + '" data-dia="' + s + '" aria-label="' + TB.dataLonga(s) + '">' + TB.CURTO_DIA[k + 1] + '<i></i></button>';
    }
    return '<nav class="week" aria-label="Semana">' + out + '</nav>';
  }

  function campo(attr, rot, un, valor, extra) {
    return '<label class="field"><small>' + rot + '</small><input inputmode="decimal" ' + attr + ' value="' +
      (valor === undefined ? '' : num(valor)) + '" aria-label="' + rot + ' em ' + un + '"><em>' + un + '</em></label>' + (extra || '');
  }

  function cardEx(ex, data, idx) {
    var n = series(data, ex), a = checks(data, ex, n), ok = a.every(Boolean);
    var corrida = ex.Registro === 'degrau', dg = corrida ? degrauEm(data) : 0;
    var meta = corrida ? 'Degrau ' + dg + ' · ' + esc(T.degraus[dg - 1] || '') :
      esc(TB.doseDoDia(T, ex, data)) + (ex.Descanso ? ' · descanso ' + esc(ex.Descanso) : '');
    var temZona = /tiros|zona 2/i.test(ex.nome);
    var h = '<div class="card' + (ok ? ' done' : '') + (temZona || corrida ? ' pad' : '') + '">';
    h += '<div class="row"><button class="abre" data-abre="' + idx + '"><div class="t"><h3>' + esc(ex.nome) + '</h3><p>' + meta + '</p></div>' +
      '<span class="mais-info" aria-hidden="true">' + IC.chev + '</span></button>' + (ok ? '<div class="chk">' + IC.ok + '</div>' : '') + '</div>';
    if (corrida) {
      h += '<div class="degrau"><span>Degrau</span><div class="stp"><button class="icon" data-deg="-1" aria-label="Descer um degrau"' + (dg <= 1 ? ' disabled' : '') + '>' + IC.menos +
        '</button><b>' + dg + '<small> de ' + T.degraus.length + '</small></b><button class="icon" data-deg="1" aria-label="Subir um degrau"' +
        (dg >= T.degraus.length ? ' disabled' : '') + '>' + IC.mais + '</button></div></div>';
      var vAnt = TB.ultimoAntes(regDe(ex.id), data);
      h += '<div class="log">' + campo('data-reg="' + idx + '"', 'Corrida', 'km/h', regHoje(ex.id, data)) +
        '<p class="last">' + (vAnt ? 'Última vez: <b>' + num(vAnt.v) + ' km/h</b>' : 'Velocidade dos trechos de corrida') + '</p></div>';
    } else if (ex.Registro !== 'nada') {
      var ant = TB.ultimoAntes(regDe(ex.id), data);
      var rot = { carga: 'Carga', ajuda: 'Ajuda', tempo: 'Tempo' }[ex.Registro], un = ex.Registro === 'tempo' ? 's' : 'kg';
      h += '<div class="log">' + campo('data-reg="' + idx + '"', rot, un, regHoje(ex.id, data)) +
        '<p class="last">' + (ant ? 'Última vez: <b>' + num(ant.v) + ' ' + un + '</b>' : 'Primeira vez') + '</p></div>';
    }
    if (n === 1) {
      h += '<div class="acoes"><span></span><button class="marca' + (ok ? ' ok' : '') + '" data-set="' + idx + ':1" aria-pressed="' + ok + '"><span class="bolinha">' +
        (ok ? IC.ok : '') + '</span>' + (ok ? 'Feito' : 'Marcar como feito') + '</button></div>';
    } else {
      var k = a.filter(Boolean).length;
      h += '<div class="series"><span>Séries</span><div class="pills">';
      for (var i = 1; i <= n; i++) {
        h += '<button class="pill' + (i <= k ? ' ok' : '') + '" data-set="' + idx + ':' + i + '" aria-label="Série ' + i + (i <= k ? ', feita' : '') + '">' + (i <= k ? IC.ok : i) + '</button>';
      }
      h += '</div></div>';
    }
    if (/tiros/i.test(ex.nome)) h += zona([[100, 133, 'Leve ≤133', 'calm'], [133, 162, ''], [162, FCMAX, 'Tiro 162–180', 'hot']], [133, 162]);
    if (/zona 2/i.test(ex.nome)) h += zona([[100, 114, ''], [114, 133, 'Z2 114–133', 'calm'], [133, FCMAX, '']], [114, 133]);
    return h + '</div>';
  }

  function zona(faixas, marcas) {
    var ini = 100, tot = FCMAX - ini, cols = faixas.map(function (f) { return ((Math.min(f[1], FCMAX) - Math.max(f[0], ini)) / tot * 100).toFixed(1) + '%'; });
    var h = '<div class="zbar" style="grid-template-columns:' + cols.join(' ') + '">';
    faixas.forEach(function (f) { h += '<div class="z ' + (f[3] || '') + '">' + esc(f[2]) + '</div>'; });
    h += '</div><div class="zticks">';
    marcas.forEach(function (m) { h += '<span style="left:' + ((m - ini) / tot * 100).toFixed(1) + '%">' + m + '</span>'; });
    return h + '<span style="right:0;transform:none">' + FCMAX + ' bpm</span></div>';
  }

  /* Cartão de uma seção diária (mobilidade no começo, alongamento no fim), com lista recolhida e modo guiado. */
  function cardDiario(secao, num_, d, minutos) {
    var it = itensDe(secao), f = it.filter(function (ex) { return feito(d, ex); }).length, tudo = f === it.length, chave = secao.nome;
    var h = '<section class="sec"><div class="card' + (tudo ? ' done' : '') + '"><div class="row">' +
      '<div class="t"><h3>' + num_ + '. ' + esc(secao.nome) + '</h3><p>' + f + ' de ' + it.length + ' · ~' + minutos + ' min</p></div>' +
      (!tudo ? '<button class="btn pri sm" data-guia="' + esc(chave) + '">' + (f ? 'Continuar' : 'Fazer guiada') + '</button>' : '<div class="chk">' + IC.ok + '</div>') + '</div>' +
      '<div class="acoes"><button class="lnk" data-lista="' + esc(chave) + '">' + (V.aberto[chave] ? 'Fechar lista' : 'Ver a lista') + '</button>' +
      '<button class="marca' + (tudo ? ' ok' : '') + '" data-diaria="' + esc(chave) + '" aria-pressed="' + tudo + '"><span class="bolinha">' +
      (tudo ? IC.ok : '') + '</span>' + (tudo ? 'Feita' : 'Marcar como feita') + '</button></div></div>';
    if (V.aberto[chave]) it.forEach(function (ex) { LISTA.push(ex); h += cardEx(ex, d, LISTA.length - 1); });
    return h + '</section>';
  }

  var LISTA = []; // exercícios da tela atual, por índice
  function telaHoje() {
    var d = V.dia, h = hoje(), s = TB.sessaoDoDia(T, d), sem = TB.indiceSemana(T, d) + 1, pr = progresso(d);
    LISTA = [];
    var html = '<header class="top"><button class="perfil-btn" data-perfil="1" aria-label="Abrir frequência e resumo"><span class="av sm">' + IC.freq +
      '</span><span class="pt"><b>' + esc(T.titulo) + '</b><small>Frequência e resumo</small></span>' + IC.chev + '</button>' +
      '<button class="icon" data-ir="orient" aria-label="Orientações">' + IC.info + '</button></header>' + semanaTopo();
    var nome = s ? s.nome : 'Livre';
    html += '<section class="hero"><p class="eyebrow">' + TB.dataLonga(d) + (d === h ? ' · hoje' : '') + ' · semana ' + sem + '</p>' +
      '<h1>' + esc(nome) + '</h1>' + (s && s.nota ? '<p class="nota">' + esc(s.nota) + '</p>' : '') +
      '<div class="bar"><span style="width:' + Math.round(100 * pr.feitos / pr.total) + '%"></span></div>' +
      '<p class="small">' + pr.feitos + ' de ' + pr.total + ' itens</p></section>';

    // Joelho ao acordar: o monitor do tendão, anotado antes de tudo
    var jAnt = TB.ultimoAntes(regDe('joelho'), d);
    html += '<section class="sec"><div class="card diario-campo"><div class="t"><h3>Joelho ao acordar</h3><p>Dor de 0 a 10</p></div>' +
      '<div class="log">' + campo('data-dreg="joelho"', 'Dor', '/10', regHoje('joelho', d)) +
      '<p class="last">' + (jAnt ? 'Última: <b>' + num(jAnt.v) + '</b> em ' + TB.dataCurta(jAnt.d) : 'Primeira anotação') + '</p></div></div></section>';

    html += cardDiario(T.mobilidade, 1, d, 15);
    var bi = 2;
    if (s) s.blocos.forEach(function (b) {
      var n = b.itens.filter(function (ex) { return feito(d, ex); }).length;
      html += '<section class="sec"><div class="sech"><h2>' + (bi++) + '. ' + esc(b.nome) + '</h2><span>' + n + ' de ' + b.itens.length + '</span></div>';
      b.itens.forEach(function (ex) { LISTA.push(ex); html += cardEx(ex, d, LISTA.length - 1); });
      html += '</section>';
    });
    html += cardDiario(T.alongamento, bi, d, 5);

    if (d <= h) {
      html += '<section class="sec"><div class="card diario-campo"><div class="t"><h3>Esforço da sessão</h3><p>De 0 a 10, no fim</p></div>' +
        '<div class="log">' + campo('data-dreg="esforco"', 'Esforço', '/10', regHoje('esforco', d)) + '</div></div></section>';
      html += '<div class="concluir">' + (E.dias[d]
        ? '<button class="btn pri full" data-concluir="0" aria-pressed="true"><span class="bola">' + IC.ok + '</span>Treino concluído</button>'
        : '<button class="btn sec2 full" data-concluir="1" aria-pressed="false">Concluir treino</button>') + '</div>';
    }
    $app.innerHTML = html;
  }

  /* ---------- detalhe ---------- */
  function abrirDetalhe(ex) {
    var l = regDe(ex.id), h = '', corrida = ex.Registro === 'degrau';
    h += '<div class="scrim" data-fechar="1"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(ex.nome) + '">' +
      '<div class="sheet-top"><div class="grab"></div></div><div class="row" style="justify-content:space-between;align-items:flex-start"><h1>' + esc(ex.nome) + '</h1>' +
      '<button class="icon" data-fechar="1" aria-label="Fechar">' + IC.x + '</button></div>' +
      '<div class="chips"><span class="chip">' + esc(corrida ? 'Degrau ' + degrauEm(V.dia) : TB.doseDoDia(T, ex, V.dia)) + '</span>' +
      (ex.Descanso ? '<span class="chip">Descanso ' + esc(ex.Descanso) + '</span>' : '') + '</div>' +
      '<h2 class="h">Como fazer</h2><ol class="steps">' + ex.passos.map(function (p) { return '<li>' + md(p) + '</li>'; }).join('') + '</ol>';
    if (ex['Atenção']) h += '<p class="note">' + md(cap(ex['Atenção'])) + '</p>';
    if (ex['Se não tiver']) h += '<p class="note calm"><b>Se não tiver:</b> ' + md(ex['Se não tiver']) + '</p>';
    if (ex['Evolução']) h += '<h2 class="h">Como evoluir</h2><p class="nota">' + md(cap(ex['Evolução'])) + '</p>';
    if (corrida) {
      var atual = degrauEm(V.dia);
      h += '<h2 class="h">Degraus</h2><ol class="degraus">' + T.degraus.map(function (g, i) {
        return '<li class="' + (i + 1 === atual ? 'atual' : i + 1 < atual ? 'passou' : '') + '"><b>' + (i + 1) + '</b><span>' + esc(g) + '</span></li>';
      }).join('') + '</ol>';
    }
    if (ex.Registro !== 'nada' && l.length) {
      var un = corrida ? 'km/h' : ex.Registro === 'tempo' ? 's' : 'kg';
      h += '<h2 class="h">Sua evolução</h2><div class="card pad chart">' + grafico(l, un) +
        '<p>' + (corrida ? 'Velocidade' : { carga: 'Carga', ajuda: 'Ajuda', tempo: 'Tempo' }[ex.Registro]) + ' em ' + un + ', por dia de treino.</p></div>';
    }
    var termo = ex.Busca || ex.nome;
    h += '<a class="google" href="https://www.google.com/search?q=' + encodeURIComponent(termo) + '" target="_blank" rel="noopener">' +
      '<span>Ficou em dúvida?<b>Pesquisar "' + esc(termo) + '" no Google</b></span>' + IC.chev + '</a>';
    $cam.innerHTML = h + '</div>';
  }

  function grafico(l, un) {
    var pts = l.slice(-8), W = 300, H = 110, vs = pts.map(function (p) { return p.v; });
    var mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs); if (mx === mn) { mx += 1; mn -= 1; }
    function X(i) { return pts.length === 1 ? W / 2 : 16 + i * (W - 32) / (pts.length - 1); }
    function Y(v) { return 24 + (mx - v) / (mx - mn) * (H - 52); }
    var poly = pts.map(function (p, i) { return X(i).toFixed(0) + ',' + Y(p.v).toFixed(0); }).join(' ');
    var g = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Evolução em ' + un + '">' +
      '<polyline points="' + poly + '" fill="none" style="stroke:var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>';
    pts.forEach(function (p, i) {
      g += '<circle cx="' + X(i).toFixed(0) + '" cy="' + Y(p.v).toFixed(0) + '" r="4" style="fill:var(--accent)"/>' +
        '<text x="' + X(i).toFixed(0) + '" y="' + (Y(p.v) - 9).toFixed(0) + '" font-size="11" font-weight="700" text-anchor="middle" style="fill:var(--ink-2)">' + num(p.v) + '</text>' +
        '<text x="' + X(i).toFixed(0) + '" y="' + (H - 4) + '" font-size="10.5" text-anchor="middle" style="fill:var(--ink-3)">' + TB.dataCurta(p.d) + '</text>';
    });
    return g + '</svg>';
  }

  /* ---------- modo guiado (mobilidade e alongamento; o tempo ele acompanha no relógio) ---------- */
  var G = null;
  function secaoDiaria(nome) { return nome === 'Alongamento' ? T.alongamento : T.mobilidade; }
  function abrirGuia(nome) {
    var it = itensDe(secaoDiaria(nome)), i = 0;
    while (i < it.length - 1 && feito(V.dia, it[i])) i++;
    G = { nome: nome, i: i }; desenharGuia();
  }
  function desenharGuia() {
    var it = itensDe(secaoDiaria(G.nome)), ex = it[G.i], d = V.dia, tempo = TB.tempoGuiado(ex);
    var segs = it.map(function (m, k) { return '<i class="' + (k === G.i ? 'c' : feito(d, m) ? 'd' : '') + '"></i>'; }).join('');
    var h = '<div class="guia" role="dialog" aria-modal="true" aria-label="' + esc(G.nome) + ' guiada"><div><div class="gtop"><button class="icon" data-gfechar="1" aria-label="Fechar">' + IC.x + '</button>' +
      '<b class="gtit">' + esc(G.nome) + ' · ' + (G.i + 1) + ' de ' + it.length + '</b><span style="width:44px"></span></div>' +
      '<div class="segs" style="grid-template-columns:repeat(' + it.length + ',1fr)">' + segs + '</div>' +
      '<div class="gcorpo"><h1>' + esc(ex.nome) + '</h1><p class="dose-g">' + esc(TB.doseDoDia(T, ex, d)) + '</p>' +
      (tempo ? '<p class="nota">Acompanhe o tempo no seu relógio.</p>' : '') +
      '<ol class="steps">' + ex.passos.map(function (p) { return '<li>' + md(p) + '</li>'; }).join('') + '</ol>';
    if (ex['Atenção']) h += '<p class="note">' + md(cap(ex['Atenção'])) + '</p>';
    h += '</div></div><div class="ctrl"><button class="btn sec2" data-g="voltar"' + (G.i === 0 ? ' disabled' : '') + '>Voltar</button>' +
      '<button class="btn pri" data-g="feito">Feito</button><button class="btn sec2" data-g="pular">Pular</button></div></div>';
    $cam.innerHTML = h;
    var g = document.querySelector('.guia'); if (g) g.scrollTop = 0;
  }
  function guiaIr(i) {
    if (i >= itensDe(secaoDiaria(G.nome)).length) { sair(); return; }
    G.i = Math.max(0, i); desenharGuia();
  }
  function guiaFeito() {
    marcarItens(V.dia, [itensDe(secaoDiaria(G.nome))[G.i]], true);
    guiaIr(G.i + 1);
  }
  function fecharGuia() { G = null; $cam.innerHTML = ''; render(); }

  /* ---------- voltar do celular ----------
     Toda tela ou camada fora da tela Hoje ganha uma entrada no histórico: o voltar do Android e o gesto de voltar
     fecham a camada em vez de sair do app. Os botões de fechar passam por sair(), que usa o mesmo caminho. */
  var nivel = false;
  function entrar() { if (!nivel) { history.pushState({ camada: 1 }, ''); nivel = true; } }
  function sair() { if (nivel) history.back(); else fecharUm(); }
  function fecharUm() {
    nivel = false;
    if (G) { fecharGuia(); return; }
    if ($cam.innerHTML) { $cam.innerHTML = ''; return; }
    if (V.tela !== 'hoje') { V.tela = 'hoje'; render(); scrollTo(0, 0); }
  }
  window.addEventListener('popstate', fecharUm);
  if (history.state && history.state.camada) history.replaceState(null, '');

  /* ---------- frequência e resumo ---------- */
  function paginaPerfil() {
    $app.innerHTML = '<div class="back"><button class="icon" data-ir="hoje" aria-label="Voltar">' + IC.voltar + '</button><b>Frequência e resumo</b></div>' + telaPerfil();
  }
  function telaPerfil() {
    var h = hoje(), html = '<section class="sec">';
    var seg = TB.segundaDe(h), strip = '';
    for (var k = 0; k < 7; k++) {
      var s = TB.somaDias(seg, k), st = TB.estadoDia(E.dias, s, h, T.inicio);
      if (k === 6 && st === 'c') st = 'o';
      strip += '<button data-toggle="' + s + '"' + (s > h ? ' disabled' : '') + ' class="' + (s === h ? 'hojec' : '') + '" aria-label="' + TB.dataLonga(s) +
        '"><span>' + TB.CURTO_DIA[k + 1] + '</span><span class="dot ' + st + '">' + (st === 'f' || st === 's' ? IC.ok : st === 'x' ? IC.no : '') +
        '</span><span class="dt">' + +s.slice(8) + '</span></button>';
    }
    html += '<div class="card pad"><div class="wkh"><h2>Esta semana</h2><span>Hoje é ' + TB.NOMES_DIA[TB.diaSemana(h)].toLowerCase() + ', ' +
      TB.dataCurta(h) + '</span></div><div class="strip">' + strip + '</div></div>';

    if (h < T.inicio) {
      html += '<div class="sech" style="padding-top:20px"><h2>Frequência total</h2></div><div class="card pad"><p class="nota" style="margin:0">' +
        'A contagem começa na ' + TB.dataLonga(T.inicio).toLowerCase() + '.</p></div>';
    } else {
      var fq = TB.frequencia(T, E.dias, h), sems = fq.semanas.slice(-8), base = fq.semanas.length - sems.length;
      html += '<div class="sech" style="padding-top:20px"><h2>Frequência total</h2><span>' + fq.semanas.length + ' semana' + (fq.semanas.length > 1 ? 's' : '') +
        (fq.extras ? ' · ' + fq.extras + ' extra' + (fq.extras > 1 ? 's' : '') : '') + '</span></div>' +
        '<div class="card pad"><div class="stats"><div><b>' + fq.feitos + '</b><small>feitos</small></div><div><b class="hot">' + fq.furados +
        '</b><small>furados</small></div><div><b>' + (fq.aproveitamento === null ? '—' : fq.aproveitamento + '%') + '</b><small>aproveitamento</small></div></div>' +
        '<div class="cal"><span></span>' + TB.CURTO_DIA.slice(1).map(function (x) { return '<span>' + x + '</span>'; }).join('');
      sems.forEach(function (w, i) {
        html += '<span class="wk">Sem ' + (base + i + 1) + '</span>' + w.map(function (c) {
          var st = c.estado; if (TB.diaSemana(c.data) === 7 && st === 'c') st = 'o';
          return '<span class="dot ' + st + '">' + (st === 'f' || st === 's' ? IC.ok : st === 'x' ? IC.no : '') + '</span>';
        }).join('');
      });
      html += '</div><div class="leg"><span><i class="dot f">' + IC.ok + '</i>Feito</span><span><i class="dot x">' + IC.no + '</i>Furou</span><span><i class="dot s">' +
        IC.ok + '</i>Extra</span><span><i class="dot h"></i>Hoje</span></div></div>';
    }
    html += '<button class="btn pri full" style="margin-top:14px" data-resumo="1">Enviar resumo da semana</button>';
    return html + '</section>';
  }

  function enviarResumo(botao) {
    var txt = TB.resumo(T, E, hoje());
    if (navigator.share) { navigator.share({ text: txt }).catch(function () {}); return; }
    var fim = function () { botao.textContent = 'Resumo copiado'; setTimeout(function () { botao.textContent = 'Enviar resumo da semana'; }, 2000); };
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(fim, function () { prompt('Copie o resumo:', txt); });
    else prompt('Copie o resumo:', txt);
  }

  /* ---------- orientações ---------- */
  function telaOrient() {
    $app.innerHTML = '<div class="back"><button class="icon" data-ir="hoje" aria-label="Voltar">' + IC.voltar + '</button><b>Orientações</b></div>' +
      '<section class="sec"><div class="card pad"><ul class="orient">' + T.orientacoes.map(function (o) { return '<li>' + md(o) + '</li>'; }).join('') + '</ul></div></section>';
  }

  function render() {
    if (V.tela === 'orient') telaOrient(); else if (V.tela === 'perfil') paginaPerfil(); else telaHoje();
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button,[data-fechar]'); if (!b) return;
    var ds = b.dataset;
    if (ds.ir === 'hoje') { sair(); return; }
    if (ds.ir) { entrar(); V.tela = ds.ir; render(); scrollTo(0, 0); return; }
    if (ds.dia) { V.dia = ds.dia; render(); return; }
    if (ds.lista) { V.aberto[ds.lista] = !V.aberto[ds.lista]; render(); return; }
    if (ds.abre) { entrar(); abrirDetalhe(LISTA[+ds.abre]); return; }
    if (ds.fechar) { sair(); return; }
    if (ds.perfil) { entrar(); V.tela = 'perfil'; render(); scrollTo(0, 0); return; }
    if (ds.diaria) {
      var it = itensDe(secaoDiaria(ds.diaria)), todos = it.every(function (x) { return feito(V.dia, x); });
      marcarItens(V.dia, it, !todos); render(); return;
    }
    if (ds.set) { var p = ds.set.split(':'); marcarSerie(V.dia, LISTA[+p[0]], +p[1]); render(); return; }
    if (ds.deg) {
      var novo = Math.min(T.degraus.length, Math.max(1, degrauEm(V.dia) + +ds.deg));
      setReg('degrau', V.dia, novo); render(); return;
    }
    if (ds.concluir) { marcarDia(V.dia, ds.concluir === '1'); render(); return; }
    if (ds.guia) { entrar(); abrirGuia(ds.guia); return; }
    if (ds.gfechar) { sair(); return; }
    if (ds.g === 'voltar') { guiaIr(G.i - 1); return; }
    if (ds.g === 'pular') { guiaIr(G.i + 1); return; }
    if (ds.g === 'feito') { guiaFeito(); return; }
    if (ds.toggle) { marcarDia(ds.toggle, !E.dias[ds.toggle]); render(); return; }
    if (ds.resumo) { enviarResumo(b); return; }
  });
  document.addEventListener('change', function (e) {
    var t = e.target.dataset || {}, v = lerNum(e.target.value);
    if (t.reg !== undefined) { setReg(LISTA[+t.reg].id, V.dia, isNaN(v) ? '' : v); render(); return; }
    if (t.dreg) {
      if (!isNaN(v)) v = Math.min(10, Math.max(0, v));
      setReg(t.dreg, V.dia, isNaN(v) ? '' : v); render();
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !$cam.innerHTML) return;
    sair();
  });

  /* Folha arrastável: puxar para baixo, com o conteúdo no topo, fecha. */
  var arr = null;
  document.addEventListener('touchstart', function (e) {
    var sh = e.target.closest('.sheet'); if (!sh) return;
    var naAlca = !!e.target.closest('.grab,.sheet-top');
    if (sh.scrollTop > 0 && !naAlca) return;
    arr = { sh: sh, y0: e.touches[0].clientY, dy: 0 };
    sh.style.transition = 'none';
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!arr) return;
    arr.dy = Math.max(0, e.touches[0].clientY - arr.y0);
    if (arr.dy > 0) { arr.sh.style.transform = 'translateY(' + arr.dy + 'px)'; if (e.cancelable) e.preventDefault(); }
  }, { passive: false });
  document.addEventListener('touchend', function () {
    if (!arr) return;
    var sh = arr.sh, fecha = arr.dy > 110; arr = null;
    sh.style.transition = 'transform .2s ease';
    if (fecha) { sh.style.transform = 'translateY(100%)'; setTimeout(sair, 180); } else sh.style.transform = '';
  });

  /* ---------- início ---------- */
  fetch('treino.md', { cache: 'no-cache' }).then(function (r) {
    if (!r.ok) throw new Error('não consegui abrir o treino.md (' + r.status + ')');
    return r.text();
  }).then(function (txt) {
    T = TB.lerTreino(txt); render();
  }).catch(function (e) {
    $app.innerHTML = '<div class="erro"><b>O treino não abriu.</b><br>' + esc(e.message) + '<br><br>Se você editou o treino.md, confira essa linha.</div>';
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
