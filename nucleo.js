/* Núcleo do app: leitura do treino.md, datas, séries, degraus da corrida, frequência e resumo.
   Sem DOM, para poder ser testado no Node (.contexto/testes.js). */
(function (raiz) {
  'use strict';

  var DIAS = { 'segunda': 1, 'terça': 2, 'quarta': 3, 'quinta': 4, 'sexta': 5, 'sábado': 6, 'domingo': 7 };
  var NOMES_DIA = ['', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  var CURTO_DIA = ['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro',
    'outubro', 'novembro', 'dezembro'];
  var REGISTROS = { 'carga': 1, 'ajuda': 1, 'tempo': 1, 'degrau': 1, 'nada': 1 };
  var CAMPOS = ['Dose', 'Descanso', 'Semana 1', 'Registro', 'Busca', 'Atenção', 'Evolução', 'Se não tiver'];

  function erro(linha, msg) {
    var e = new Error('treino.md, linha ' + linha + ': ' + msg);
    e.linha = linha;
    return e;
  }

  function slug(s) {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  /* Lê o treino.md. Falha fechada: qualquer linha fora do formato lança erro com o número da linha. */
  function lerTreino(md) {
    // Comentários viram linhas em branco, para a numeração continuar batendo com o arquivo.
    md = md.replace(/<!--[\s\S]*?-->/g, function (m) { return m.replace(/[^\n]/g, ''); });
    var linhas = md.split('\n');
    var t = { titulo: '', inicio: null, orientacoes: [], mobilidade: null, alongamento: null, degraus: [], dias: {} };
    var secao = null, bloco = null, ex = null, emLista = false;

    function fecharEx() {
      if (!ex) return;
      ['Dose', 'Registro'].forEach(function (c) {
        if (!ex[c]) throw erro(ex.linha, '"' + ex.nome + '" está sem o campo "' + c + ':"');
      });
      if (!ex.passos.length) throw erro(ex.linha, '"' + ex.nome + '" está sem "Como fazer:"');
      ex = null; emLista = false;
    }

    for (var i = 0; i < linhas.length; i++) {
      var n = i + 1, ln = linhas[i].replace(/\s+$/, '');
      if (!ln.trim()) { continue; }
      var m;
      if ((m = ln.match(/^# (.+)$/))) { t.titulo = m[1].trim(); continue; }
      if ((m = ln.match(/^Início: .*?(\d{2})\/(\d{2})\/(\d{4})/))) {
        t.inicio = m[3] + '-' + m[2] + '-' + m[1]; continue;
      }
      if ((m = ln.match(/^## (.+)$/))) {
        fecharEx(); bloco = null;
        var cab = m[1].trim();
        if (cab === 'Orientações gerais') { secao = { tipo: 'orientacoes' }; continue; }
        if (cab === 'Corrida — Degraus') { secao = { tipo: 'degraus' }; continue; }
        var p = cab.split(' — ');
        if (p.length !== 2) throw erro(n, 'título de dia precisa ser "## Dia — Nome", veio "' + cab + '"');
        var chave = p[0].trim().toLowerCase();
        if (chave === 'todos os dias') {
          var qual = p[1].trim();
          if (qual !== 'Mobilidade' && qual !== 'Alongamento') throw erro(n, '"Todos os dias" só pode ser Mobilidade ou Alongamento');
          secao = { tipo: 'diario', nome: qual, nota: '', blocos: [] };
          if (qual === 'Mobilidade') t.mobilidade = secao; else t.alongamento = secao;
        } else if (DIAS[chave]) {
          var d = DIAS[chave];
          if (t.dias[d]) throw erro(n, 'dia repetido: "' + cab + '"');
          secao = t.dias[d] = { tipo: 'dia', dia: d, nome: p[1].trim(), nota: '', blocos: [] };
        } else {
          throw erro(n, 'dia desconhecido: "' + p[0] + '"');
        }
        continue;
      }
      if ((m = ln.match(/^### (.+)$/))) {
        fecharEx();
        if (!secao || secao.tipo === 'orientacoes' || secao.tipo === 'degraus') throw erro(n, 'bloco fora de um dia');
        bloco = { nome: m[1].trim(), itens: [] };
        secao.blocos.push(bloco);
        continue;
      }
      if ((m = ln.match(/^#### (.+)$/))) {
        fecharEx();
        if (!bloco) throw erro(n, 'exercício fora de um bloco ("### ...")');
        ex = { nome: m[1].trim(), id: slug(m[1]), linha: n, passos: [] };
        bloco.itens.push(ex);
        continue;
      }
      if (secao && secao.tipo === 'orientacoes') {
        if ((m = ln.match(/^- (.+)$/))) { t.orientacoes.push(m[1]); continue; }
        throw erro(n, 'nas orientações, cada item começa com "- "');
      }
      if (secao && secao.tipo === 'degraus') {
        if ((m = ln.match(/^- (.+)$/))) { t.degraus.push(m[1]); continue; }
        throw erro(n, 'nos degraus, cada degrau começa com "- "');
      }
      if (ex) {
        if (ln === 'Como fazer:') { emLista = true; continue; }
        if (emLista && (m = ln.match(/^\d+\. (.+)$/))) { ex.passos.push(m[1]); continue; }
        var achou = false;
        for (var c = 0; c < CAMPOS.length; c++) {
          var pref = CAMPOS[c] + ':';
          if (ln.indexOf(pref) === 0) {
            var v = ln.slice(pref.length).trim();
            if (!v) throw erro(n, 'campo "' + pref + '" vazio');
            if (CAMPOS[c] === 'Registro' && !REGISTROS[v]) {
              throw erro(n, 'Registro tem de ser carga, ajuda, tempo, degrau ou nada; veio "' + v + '"');
            }
            ex[CAMPOS[c]] = v; achou = true; emLista = false; break;
          }
        }
        if (!achou) throw erro(n, 'linha não reconhecida dentro de "' + ex.nome + '": "' + ln + '"');
        continue;
      }
      if (secao && !bloco) { secao.nota += (secao.nota ? ' ' : '') + ln; continue; }
      if (!secao) continue; // texto solto antes do primeiro dia (subtítulo)
      throw erro(n, 'linha fora de lugar: "' + ln + '"');
    }
    fecharEx();
    if (!t.inicio) throw erro(1, 'falta a linha "Início: ... dd/mm/aaaa"');
    if (!t.mobilidade) throw erro(1, 'falta a seção "## Todos os dias — Mobilidade"');
    if (!t.alongamento) throw erro(1, 'falta a seção "## Todos os dias — Alongamento"');
    var usaDegrau = Object.keys(t.dias).some(function (d) {
      return t.dias[d].blocos.some(function (b) { return b.itens.some(function (e) { return e.Registro === 'degrau'; }); });
    });
    if (usaDegrau && !t.degraus.length) throw erro(1, 'há corrida com "Registro: degrau", mas falta a seção "## Corrida — Degraus"');
    return t;
  }

  /* ---------- datas (sempre em horário local, formato aaaa-mm-dd) ---------- */
  function iso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function data(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function somaDias(s, n) { var d = data(s); d.setDate(d.getDate() + n); return iso(d); }
  function diaSemana(s) { var w = data(s).getDay(); return w === 0 ? 7 : w; } // 1 = segunda … 7 = domingo
  function segundaDe(s) { return somaDias(s, 1 - diaSemana(s)); }
  function diasEntre(a, b) { return Math.round((data(b) - data(a)) / 864e5); }
  function dataLonga(s) { var d = data(s); return NOMES_DIA[diaSemana(s)] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()]; }
  function dataCurta(s) { var p = s.split('-'); return p[2] + '/' + p[1]; }

  /* Semana do programa: 0 na semana do início. Antes do início conta como a semana 0. */
  function indiceSemana(t, s) { return Math.max(0, Math.floor(diasEntre(segundaDe(t.inicio), segundaDe(s)) / 7)); }

  function sessaoDoDia(t, s) { return t.dias[diaSemana(s)] || null; }

  /* Dose da data: na semana 1, "Semana 1:" substitui a dose quando existe. */
  function doseDoDia(t, ex, s) { return indiceSemana(t, s) === 0 && ex['Semana 1'] ? ex['Semana 1'] : ex.Dose; }
  /* Séries a marcar: o número antes do "×"; sem "×", uma só. */
  function numSeries(t, ex, s) { var m = String(doseDoDia(t, ex, s)).match(/^(\d+)\s*×/); return m ? +m[1] : 1; }
  function descansoSeg(ex) { var m = String(ex.Descanso || '').match(/(\d+)\s*s/); return m ? +m[1] : 0; }

  /* Tempo do modo guiado: "60 s por lado" → {s:60, lados:2}; "1 × 30–45 s" → {s:30, lados:1}. */
  function tempoGuiado(ex) {
    var d = String(ex.Dose), m;
    if ((m = d.match(/(\d+)\s*s por lado/))) return { s: +m[1], lados: 2 };
    if ((m = d.match(/^(?:\d+\s*×\s*)?(\d+)(?:–\d+)?\s*s$/))) return { s: +m[1], lados: 1 };
    return null;
  }

  /* ---------- frequência ---------- */
  /* Estado de um dia: f feito, x furou, h hoje pendente, c futuro, s domingo feito (extra), o domingo vazio.
     Segunda a sábado são dias de treino; domingo só soma. */
  function estadoDia(dias, s, hoje, inicio) {
    var extra = diaSemana(s) === 7, feito = !!dias[s];
    if (extra) return feito ? 's' : 'o';
    if (feito) return 'f';
    if (s < inicio) return 'c';
    if (s === hoje) return 'h';
    return s < hoje ? 'x' : 'c';
  }
  function frequencia(t, dias, hoje) {
    var ini = segundaDe(t.inicio), fim = somaDias(segundaDe(hoje), 6), semanas = [], f = 0, x = 0, e = 0;
    for (var seg = ini; seg <= fim; seg = somaDias(seg, 7)) {
      var linha = [];
      for (var k = 0; k < 7; k++) {
        var s = somaDias(seg, k), st = estadoDia(dias, s, hoje, t.inicio);
        if (st === 'f') f++; if (st === 'x') x++; if (st === 's') e++;
        linha.push({ data: s, estado: st });
      }
      semanas.push(linha);
    }
    return { semanas: semanas, feitos: f, furados: x, extras: e, aproveitamento: f + x ? Math.round(100 * f / (f + x)) : null };
  }

  /* Valor vigente na data: o último registro até ela, inclusive (degrau da corrida). */
  function vigente(lista, s) {
    var r = null;
    (lista || []).forEach(function (x) { if (x.d <= s && (!r || x.d >= r.d)) r = x; });
    return r;
  }
  /* Último registro antes da data (para "última vez"). */
  function ultimoAntes(lista, s) {
    var r = null;
    (lista || []).forEach(function (x) { if (x.d < s && (!r || x.d >= r.d)) r = x; });
    return r;
  }

  function num(v) { return String(v).replace('.', ','); }

  /* Resumo da semana da data, para colar na conversa: uma linha por dia até hoje, com o que foi anotado. */
  function resumo(t, est, hoje) {
    var reg = est.reg || {}, seg = segundaDe(hoje), L = [], semana = indiceSemana(t, hoje) + 1;
    var ROT = { f: 'feito', s: 'extra', x: 'furou', h: 'em andamento', c: 'antes do início', o: 'livre' };
    function val(id, d) { var x = (reg[id] || []).filter(function (r) { return r.d === d; })[0]; return x ? x.v : null; }
    L.push('Treino — semana ' + semana + ' (' + dataCurta(seg) + ' a ' + dataCurta(somaDias(seg, 6)) + ')');
    for (var k = 0; k < 7; k++) {
      var d = somaDias(seg, k);
      if (d > hoje) break;
      var se = sessaoDoDia(t, d), st = estadoDia(est.dias || {}, d, hoje, t.inicio);
      var linha = NOMES_DIA[k + 1] + ' ' + dataCurta(d) + ' · ' + (se ? se.nome : 'livre') + ' · ' + ROT[st];
      var j = val('joelho', d), e = val('esforco', d);
      if (j !== null) linha += ' · joelho ao acordar ' + num(j) + '/10';
      if (e !== null) linha += ' · esforço ' + num(e) + '/10';
      L.push(linha);
      if (!se) continue;
      se.blocos.forEach(function (b) {
        b.itens.forEach(function (ex) {
          var v = val(ex.id, d);
          if (ex.Registro === 'degrau') {
            var dg = vigente(reg.degrau, d);
            if (dg || v !== null) L.push('  - ' + ex.nome + ': ' + [dg ? 'degrau ' + dg.v : '', v !== null ? num(v) + ' km/h' : ''].filter(Boolean).join(', '));
            return;
          }
          if (v === null) return;
          var un = ex.Registro === 'tempo' ? ' s' : ' kg', pre = ex.Registro === 'ajuda' ? 'ajuda ' : '';
          L.push('  - ' + ex.nome + ': ' + pre + num(v) + un);
        });
      });
    }
    return L.join('\n');
  }

  var api = {
    lerTreino: lerTreino, slug: slug, iso: iso, somaDias: somaDias, diaSemana: diaSemana, segundaDe: segundaDe,
    dataLonga: dataLonga, dataCurta: dataCurta, indiceSemana: indiceSemana,
    sessaoDoDia: sessaoDoDia, numSeries: numSeries, doseDoDia: doseDoDia, descansoSeg: descansoSeg, tempoGuiado: tempoGuiado,
    estadoDia: estadoDia, frequencia: frequencia, vigente: vigente, ultimoAntes: ultimoAntes, resumo: resumo,
    NOMES_DIA: NOMES_DIA, CURTO_DIA: CURTO_DIA
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.TB = api;
})(this);
