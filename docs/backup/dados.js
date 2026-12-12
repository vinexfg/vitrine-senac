/* Liga o painel aos dados reais da API local (porta 4174). */
(function () {
  'use strict';

  var API = '/api/runs';
  var API_MODO = API.replace(/runs$/, 'schedule');
  var agendamento = null;
  var salvandoModo = false;
  var revisaoModo = 0;
  var erroModo = '';
  var historicoCarregado = false;
  var chaveAlertas = '';
  var LIMITE_TABELA = 5;
  var runsAtuais = [];
  var apiDisponivel = false;
  var enviandoExecucao = false;
  var revisaoExecucoes = 0;
  var consultaPendente = false;
  var ultimaConsulta = 0;
  var execucaoAcompanhada = null;
  var DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  var MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun',
    'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  var numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  var numeroLongo = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });

  function texto(el, valor) { if (el) el.textContent = valor; }
  function q(sel) { return document.querySelector(sel); }
  function qq(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  function atualizarAlertas() {
    var falhas = runsAtuais.filter(function (run) { return run.outcome === 'failure'; });
    var total = falhas.length;
    var resumo = !apiDisponivel
      ? (historicoCarregado ? 'Serviço indisponível. Exibindo os últimos alertas carregados.' : 'Sem conexão com o serviço de verificação.')
      : total === 0 ? 'Nenhuma execução com divergência.'
      : total === 1 ? '1 execução com divergência.' : total + ' execuções com divergência.';
    var botao = q('#brc-alertas');
    var distintivo = botao.querySelector('.d2-badge-count');
    texto(distintivo, total > 99 ? '99+' : total);
    distintivo.hidden = total === 0;
    botao.setAttribute('aria-label', 'Alertas de divergência' + (total ? ' (' + total + ')' : ''));
    texto(q('#brc-alertas-resumo'), resumo);

    var chave = falhas.map(function (run) { return run.id; }).join('|');
    if (chave === chaveAlertas) return;
    chaveAlertas = chave;
    var itens = falhas.map(function (run) {
      var item = document.createElement('li');
      var detalhes = document.createElement('details');
      var titulo = document.createElement('summary');
      var data = dataCurta(run.finishedAt || run.startedAt);
      titulo.textContent = cenarioNome(run) + ' · ' + data.dia + ' às ' + data.hora;
      var descricao = document.createElement('p');
      descricao.textContent = nota(run);
      detalhes.append(titulo, descricao);
      var divergencias = (run.verification && run.verification.criteria || []).filter(function (criterio) {
        return criterio.status === 'diverged';
      });
      if (divergencias.length) {
        var evidencias = document.createElement('ul');
        divergencias.forEach(function (criterio) {
          var evidencia = document.createElement('li');
          var valor = function (dado) {
            return dado === null ? 'ausente' : dado === true ? 'presente' : dado === false ? 'ausente' : dado;
          };
          evidencia.textContent = 'Item ' + criterio.itemId + ' · esperado ' + valor(criterio.expected) +
            ' · recuperado ' + valor(criterio.observed);
          evidencias.append(evidencia);
        });
        detalhes.append(evidencias);
      } else if (run.report && run.report.reason) {
        var motivo = document.createElement('p');
        motivo.textContent = run.report.reason;
        detalhes.append(motivo);
      }
      item.append(detalhes);
      return item;
    });
    q('#brc-alertas-lista').replaceChildren(...itens);
  }

  function atualizarModo() {
    var botao = q('#brc-modo');
    var auto = agendamento && agendamento.mode === 'automatic';
    botao.disabled = salvandoModo || !agendamento || !apiDisponivel;
    botao.setAttribute('aria-checked', String(Boolean(auto)));
    texto(q('#brc-modo-valor'), agendamento ? (auto ? 'Automático' : 'Manual') : 'Indisponível');
    var detalhe = 'Ative para testar a restauração do último plano usado a cada 24 h.';
    if (!apiDisponivel || !agendamento) detalhe = 'Agendamento indisponível. Verifique a conexão com a API local.';
    else if (auto) {
      var proximo = dataCurta(agendamento.nextAt);
      var quando = Date.parse(agendamento.nextAt) <= Date.now() ? 'Aguardando execução' :
        'Próximo teste ' + proximo.dia + ' às ' + proximo.hora;
      detalhe = planoNome(agendamento.plan) + (agendamento.backupSource === 's3' ? ' · Amazon S3' : ' · local') +
        ' · ' + (agendamento.backupSource === 's3' && !agendamento.s3Available ? 'origem S3 indisponível' : quando);
    }
    texto(q('#brc-modo-detalhe'), salvandoModo ? 'Salvando modo…' : erroModo || detalhe);
  }

  async function consultarModo() {
    var revisao = revisaoModo;
    try {
      var resposta = await fetch(API_MODO, { signal: AbortSignal.timeout(4000) });
      if (!resposta.ok) throw new Error();
      var dados = await resposta.json();
      if (revisao === revisaoModo) agendamento = dados;
    } catch {
      if (revisao === revisaoModo) agendamento = null;
    }
    atualizarModo();
  }

  async function alternarModo() {
    if (!agendamento || salvandoModo) return;
    var mode = agendamento.mode === 'automatic' ? 'manual' : 'automatic';
    salvandoModo = true;
    erroModo = '';
    revisaoModo += 1;
    atualizarModo();
    try {
      var resposta = await fetch(API_MODO, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: mode }),
        signal: AbortSignal.timeout(8000)
      });
      var dados = await resposta.json();
      if (!resposta.ok) throw new Error(dados.error);
      agendamento = dados;
    } catch (erro) {
      erroModo = erro.name === 'TimeoutError' || erro.name === 'TypeError'
        ? 'Não foi possível confirmar a alteração. Consulte o modo e tente novamente.'
        : erro.message;
    } finally {
      revisaoModo += 1;
      salvandoModo = false;
      atualizarModo();
      void consultarModo();
    }
  }

  q('#brc-alertas').addEventListener('click', function () {
    q('#brc-alertas-dialogo').showModal();
    carregar();
  });
  q('#brc-modo').addEventListener('click', alternarModo);

  function segundos(valor) {
    if (typeof valor !== 'number' || !isFinite(valor)) return null;
    return numero.format(valor) + ' s';
  }

  function planoNome(plano) {
    if (plano === 'inventory') return 'Estoque fictício';
    if (plano === 'nexus') return 'Banco do Nexus';
    return 'Registros de clientes';
  }

  function cenarioNome(run) {
    if (run.plan === 'inventory') {
      return run.scenario === 'success' ? 'Saldo correto' : 'Saldo divergente';
    }
    if (run.plan === 'nexus') {
      return run.scenario === 'success' ? 'Banco íntegro' : 'Banco com divergência';
    }
    return run.scenario === 'success' ? 'Backup completo' : 'Backup incompleto';
  }

  function situacao(run) {
    if (run.outcome === 'success') return { classe: 'success', rotulo: 'Aprovado' };
    if (run.outcome === 'failure') return { classe: 'failed', rotulo: 'Falha' };
    if (run.outcome === 'running') return { classe: 'pending', rotulo: 'Executando' };
    return { classe: 'failed', rotulo: 'Erro' };
  }

  /* Quantos registros voltaram: critérios atendidos ou registros observados. */
  function conferidos(run) {
    var criterios = run.verification && run.verification.criteria;
    if (criterios && criterios.length) {
      var ok = criterios.filter(function (c) { return c.status === 'met'; }).length;
      return { ok: ok, total: criterios.length };
    }
    var relatorio = run.report;
    if (relatorio && relatorio.actual_records && relatorio.actual_records.length) {
      var total = relatorio.expected_records && relatorio.expected_records.length
        ? relatorio.expected_records.length : relatorio.actual_records.length;
      return { ok: relatorio.actual_records.length, total: total };
    }
    return null;
  }

  function nota(run) {
    if (run.outcome === 'error') return (run.error || 'Erro na execução').slice(0, 60);
    var c = conferidos(run);
    var base = planoNome(run.plan);
    if (c) return base + ' · ' + c.ok + ' de ' + c.total;
    return base + ' · ' + (run.backupSource === 's3' ? 'S3' : 'local');
  }

  function dataCurta(iso) {
    var d = new Date(iso);
    return { dia: d.getDate() + ' ' + MESES_CURTOS[d.getMonth()],
      hora: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') };
  }

  function duracao(run) {
    if (run.report && typeof run.report.duration_seconds === 'number') return run.report.duration_seconds;
    if (run.startedAt && run.finishedAt) {
      return (Date.parse(run.finishedAt) - Date.parse(run.startedAt)) / 1000;
    }
    return null;
  }

  function normalizarBusca(valor) {
    return valor.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function aplicarBusca() {
    var termos = normalizarBusca(q('#brc-busca-execucoes').value).trim().split(/\s+/).filter(Boolean);
    var vazio = q('#brc-busca-sem-resultados');
    if (vazio) vazio.remove();
    var linhas = qq('#view-execucoes tbody tr');
    var correspondencias = 0;
    linhas.forEach(function (linha) {
      var conteudo = normalizarBusca(linha.textContent);
      linha.hidden = !termos.every(function (termo) { return conteudo.includes(termo); });
      if (!linha.hidden) correspondencias += 1;
    });
    var tabela = q('#view-execucoes tbody');
    if (!correspondencias && tabela) {
      var aviso = tabela.insertRow();
      aviso.id = 'brc-busca-sem-resultados';
      var celula = aviso.insertCell();
      celula.colSpan = 5;
      celula.textContent = termos.length ? 'Nenhuma execução corresponde à busca.' : 'Nenhuma execução registrada.';
    }
  }

  function atualizarAcoes() {
    var ativa = runsAtuais.some(function (run) { return run.outcome === 'running'; });
    qq('[data-verificacao]').forEach(function (botao) {
      botao.disabled = !apiDisponivel || enviandoExecucao || ativa ||
        (botao.dataset.verificacao === 'reexecutar' && !runsAtuais.length);
    });
  }

  function mostrarStatus(mensagem) {
    var status = q('#brc-execucao-status');
    status.textContent = mensagem;
    status.hidden = false;
  }

  async function iniciarVerificacao(modo) {
    if (!apiDisponivel || enviandoExecucao || runsAtuais.some(function (run) { return run.outcome === 'running'; })) return;
    var anterior = runsAtuais[0];
    var opcoes = {
      plan: anterior && anterior.plan || 'customers',
      backupSource: anterior && anterior.backupSource || 'local',
      scenario: modo === 'reexecutar' && anterior ? anterior.scenario : 'success'
    };
    enviandoExecucao = true;
    atualizarAcoes();
    window.brcMostrarExecucoes();
    var busca = q('#brc-busca-execucoes');
    busca.value = '';
    aplicarBusca();
    mostrarStatus('Solicitando verificação…');
    try {
      var resposta = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(opcoes),
        signal: AbortSignal.timeout(8000)
      });
      var execucao = await resposta.json();
      if (!resposta.ok) throw new Error(execucao.error || 'Não foi possível iniciar a verificação.');
      revisaoExecucoes += 1;
      execucaoAcompanhada = execucao.id;
      renderizar([execucao].concat(runsAtuais.filter(function (run) { return run.id !== execucao.id; })));
      window.brcToast('Verificação iniciada');
    } catch (erro) {
      mostrarStatus(erro.name === 'TimeoutError' || erro.name === 'TypeError'
        ? 'Não foi possível confirmar o início. Confira o histórico antes de tentar novamente.'
        : erro.message);
      ultimaConsulta = 0;
    } finally {
      enviandoExecucao = false;
      atualizarAcoes();
    }
  }

  q('#brc-busca-execucoes').addEventListener('input', aplicarBusca);
  qq('[data-verificacao]').forEach(function (botao) {
    botao.addEventListener('click', function () { iniciarVerificacao(botao.dataset.verificacao); });
  });

  function renderizar(runs) {
    runs = (runs || []).slice().sort(function (a, b) { return Date.parse(b.startedAt) - Date.parse(a.startedAt); });
    runsAtuais = runs;
    atualizarAcoes();
    var acompanhada = runs.find(function (run) { return run.id === execucaoAcompanhada; });
    if (acompanhada) {
      var situacaoAtual = situacao(acompanhada).rotulo;
      mostrarStatus('Verificação: ' + situacaoAtual + (acompanhada.outcome === 'error' && acompanhada.error ? ' · ' + acompanhada.error : ''));
      if (acompanhada.outcome !== 'running') execucaoAcompanhada = null;
    }
    var encerradas = runs.filter(function (r) { return r.outcome !== 'running'; });
    var aprovadas = encerradas.filter(function (r) { return r.outcome === 'success'; });
    var falhas = encerradas.filter(function (r) { return r.outcome === 'failure'; });
    var ultima = encerradas[0] || null;

    /* ── Cartões de cima ─────────────────────────── */
    var cartoes = qq('.d2-card-feature');
    if (cartoes[0]) {
      var p = cartoes[0].querySelector('.d2-pill-badge');
      var restaura = ultima && ultima.report ? ultima.report.restore_duration_seconds : null;
      p.removeAttribute('data-contar');
      var duracaoRestauracao = segundos(restaura);
      texto(p, duracaoRestauracao || '—');
      p.dataset.toast = duracaoRestauracao ? 'Restauração concluída em ' + duracaoRestauracao : 'Tempo de restauração indisponível';
    }
    if (cartoes[1]) {
      var c = ultima ? conferidos(ultima) : null;
      var registros = cartoes[1].querySelector('.d2-pill-badge');
      texto(registros, c ? c.ok + ' de ' + c.total : '—');
      registros.dataset.toast = c ? c.ok + ' de ' + c.total + ' registros conferidos' : 'Conferência indisponível';
    }
    if (cartoes[2]) {
      var alvo = cartoes[2].querySelector('.d2-pill-badge');
      var mes = ultima ? MESES[new Date(ultima.startedAt).getMonth()] : null;
      texto(alvo, mes || '—');
      alvo.dataset.toast = mes ? 'Mês da última execução: ' + mes : 'Nenhuma execução registrada';
    }

    /* ── Banner: última aprovada ─────────────────── */
    var banner = q('.d2-banner-title');
    if (banner && aprovadas[0]) {
      var d = dataCurta(aprovadas[0].finishedAt || aprovadas[0].startedAt);
      banner.innerHTML = 'Última execução <span>aprovada</span>';
      banner.title = 'Aprovada em ' + d.dia + ' às ' + d.hora;
    }

    /* ── Último resultado ────────────────────────── */
    var c2 = ultima ? conferidos(ultima) : null;
    texto(q('.d2-stock-price'), c2 ? c2.ok + ' de ' + c2.total : '—');
    var bandeira = q('.d2-stock-flag-pill .d2-flag-icon');
    if (bandeira && ultima) texto(bandeira, ultima.backupSource === 's3' ? 'S3' : 'local');

    var relatorio = ultima && ultima.report;
    var stats = qq('.d2-stock-stats-grid .d2-stat-val');
    var valores = [
      relatorio ? segundos(relatorio.prepare_duration_seconds) : null,
      null,
      relatorio ? segundos(relatorio.restore_duration_seconds) : null,
      relatorio ? segundos(relatorio.verify_duration_seconds) : null,
      null,
      ultima ? segundos(duracao(ultima)) : null
    ];
    stats.forEach(function (el, i) {
      var v = valores[i] == null ? '—' : valores[i];
      el.removeAttribute('data-contar');
      el.textContent = v;
      el.title = v === '—' ? 'A API não mede esta etapa' : '';
    });

    /* ── Cartões de métrica ──────────────────────── */
    var sucesso = q('#brc-taxa-sucesso');
    var divergencias = q('#brc-taxa-divergencias');
    var taxa = encerradas.length ? Math.round((aprovadas.length / encerradas.length) * 1000) / 10 : null;
    if (sucesso) { sucesso.removeAttribute('data-contar'); texto(sucesso, taxa == null ? '—' : numero.format(taxa) + '%'); }
    var taxaFalha = encerradas.length ? Math.round((falhas.length / encerradas.length) * 1000) / 10 : null;
    if (divergencias) { divergencias.removeAttribute('data-contar'); texto(divergencias, taxaFalha == null ? '—' : numero.format(taxaFalha) + '%'); }

    var selos = qq('.d2-metric-tile .d2-metric-badge');
    if (selos[0]) texto(selos[0], aprovadas.length + ' ok');
    if (selos[1]) texto(selos[1], falhas.length + (falhas.length === 1 ? ' aberta' : ' abertas'));
    var subs = qq('.d2-metric-tile .d2-badge-subtext');
    if (subs[0]) texto(subs[0], encerradas.length + ' execuções');
    if (subs[1] && falhas[0]) texto(subs[1], dataCurta(falhas[0].finishedAt || falhas[0].startedAt).dia);

    /* ── Taxa de sucesso grande ──────────────────── */
    var saldo = q('.d2-balance-amount');
    if (saldo) { saldo.removeAttribute('data-contar'); texto(saldo, taxa == null ? '—' : numero.format(taxa) + '%'); }

    var provas = q('.d2-invest-summary-text strong');
    if (provas) { provas.removeAttribute('data-contar'); texto(provas, encerradas.length + ' provas'); }

    atualizarAlertas();

    /* ── Tabela de execuções recentes ────────────── */
    var tabela = q('#tabelaExecucoes');
    if (tabela) {
      tabela.innerHTML = runs.slice(0, LIMITE_TABELA).map(function (run) {
        var s = situacao(run);
        var d = dataCurta(run.startedAt);
        var t = duracao(run);
        return '<tr>' +
          '<td><div class="d2-checkbox" data-check></div></td>' +
          '<td><div class="d2-activity-cell"><span class="d2-activity-icon ' + s.classe + '"></span><span>' + cenarioNome(run) + '</span></div></td>' +
          '<td style="font-weight:700">' + (t == null ? '—' : segundos(t)) + '</td>' +
          '<td><span style="font-weight:700">' + d.dia + '</span><span class="d2-date-subtext">' + d.hora + '</span></td>' +
          '<td style="color:#8c919d">' + nota(run) + '</td>' +
          '<td style="text-align:right"><span class="d2-status-tag ' + s.classe + '">' + s.rotulo + '</span></td>' +
          '</tr>';
      }).join('');
      ligarChecks(tabela);
    }

    /* ── Histórico completo (tela Execuções) ─────── */
    var historico = q('#view-execucoes tbody');
    if (historico) {
      historico.innerHTML = runs.map(function (run) {
        var s = situacao(run);
        var d = dataCurta(run.startedAt);
        var t = duracao(run);
        return '<tr><td><div class="d2-activity-cell"><span>' + cenarioNome(run) + '</span></div></td>' +
          '<td style="font-weight:700">' + (t == null ? '—' : segundos(t)) + '</td>' +
          '<td><span style="font-weight:700">' + d.dia + '</span><span class="d2-date-subtext">' + d.hora + '</span></td>' +
          '<td style="color:#8c919d">' + nota(run) + '</td>' +
          '<td style="text-align:right"><span class="d2-status-tag ' + s.classe + '">' + s.rotulo + '</span></td></tr>';
      }).join('');
    }

    aplicarBusca();

    /* ── Evidências ──────────────────────────────── */
    var contagemArquivos = q('#view-evidencias .d2-card-section-title span:last-child');
    if (contagemArquivos) texto(contagemArquivos, encerradas.length + ' arquivos');

    /* ── Gráfico por dia ─────────────────────────── */
    desenharGrafico(encerradas);

    if (window.brcContadores) window.brcContadores();
  }

  function desenharGrafico(runs) {
    var dias = window.brcDias;
    if (!dias) return;

    var hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    var contagem = {};
    dias.forEach(function (item) { contagem[item.dia] = 0; });

    runs.forEach(function (run) {
      var d = new Date(run.startedAt);
      d.setHours(0, 0, 0, 0);
      var diferenca = Math.round((hoje - d) / 86400000);
      if (diferenca < 0 || diferenca > 6) return;
      var nome = DIAS_SEMANA[d.getDay()];
      if (nome in contagem) contagem[nome] += 1;
    });

    var maior = Math.max(1, Math.max.apply(null, dias.map(function (i) { return contagem[i.dia] || 0; })));
    dias.forEach(function (item) {
      var valor = contagem[item.dia] || 0;
      item.valor = String(valor);
      item.y = Math.round(100 - (valor / maior) * 78);
    });

    var linha = document.querySelector('#linhaGrafico');
    if (linha) {
      var caminho = 'M 0,' + dias[0].y;
      dias.forEach(function (item) { caminho += ' L ' + item.x + ',' + item.y; });
      caminho += ' L 340,' + dias[dias.length - 1].y;
      linha.setAttribute('d', caminho);
    }

    var eixo = document.querySelectorAll('.d2-chart-y-axis span');
    if (eixo.length === 4) {
      eixo[0].textContent = String(maior);
      eixo[1].textContent = String(Math.round(maior * 0.66));
      eixo[2].textContent = String(Math.round(maior * 0.33));
      eixo[3].textContent = '0';
    }

    var nomeHoje = DIAS_SEMANA[new Date().getDay()];
    if (window.brcSelecionarDia) window.brcSelecionarDia(nomeHoje);
  }

  /* As linhas novas precisam do mesmo clique dos quadradinhos. */
  function ligarChecks(raiz) {
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-check]'), function (caixa) {
      caixa.addEventListener('click', function () {
        caixa.classList.toggle('checked');
        caixa.innerHTML = caixa.classList.contains('checked')
          ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>'
          : '';
      });
    });
  }

  function avisar(mensagem) {
    if (typeof window.brcToast === 'function') window.brcToast(mensagem);
    var marca = document.querySelector('.d2-header-right');
    if (marca && !document.querySelector('#brc-api-status')) {
      var aviso = document.createElement('span');
      aviso.id = 'brc-api-status';
      aviso.textContent = 'API fora';
      aviso.style.cssText = 'font-size:10px;font-weight:800;padding:3px 8px;border-radius:999px;' +
        'background:rgba(239,68,68,.12);color:#f87171;margin-left:6px';
      aviso.title = 'A API da porta 4174 não respondeu';
      marca.appendChild(aviso);
    }
  }

  function carregar() {
    if (consultaPendente) return;
    consultaPendente = true;
    ultimaConsulta = Date.now();
    var revisaoConsulta = revisaoExecucoes;
    var controle = typeof AbortController === 'function' ? new AbortController() : null;
    var limite = setTimeout(function () { if (controle) controle.abort(); }, 4000);

    fetch(API, { signal: controle ? controle.signal : undefined, headers: { Accept: 'application/json' } })
      .then(function (resposta) {
        if (!resposta.ok) throw new Error('HTTP ' + resposta.status);
        return resposta.json();
      })
      .then(function (runs) {
        apiDisponivel = true;
        historicoCarregado = true;
        void consultarModo();
        if (revisaoConsulta === revisaoExecucoes) renderizar(runs);
        var aviso = q('#brc-api-status');
        if (aviso) aviso.remove();
      })
      .catch(function () {
        apiDisponivel = false;
        atualizarAlertas();
        atualizarModo();
        avisar('Sem conexão com o serviço de verificação.');
      })
      .finally(function () {
        clearTimeout(limite);
        consultaPendente = false;
        atualizarAcoes();
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', carregar);
  } else {
    carregar();
  }

  setInterval(function () {
    var ativa = runsAtuais.some(function (run) { return run.outcome === 'running'; });
    if (!document.hidden && (ativa || Date.now() - ultimaConsulta >= 20000)) carregar();
  }, 1500);
})();
