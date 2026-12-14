(() => {
  function normalizar(valor) {
    return valor.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
  }

  function aplicarBusca(busca) {
    const formulario = document.querySelector(".d1-search");
    if (!formulario) return;
    formulario.elements.q.value = busca;
    const termo = normalizar(busca);
    const monitores = [...document.querySelectorAll(".d1-monitor-card")];
    const filtrados = monitores.filter((monitor) => {
      const nome = monitor.querySelector(".d1-monitor-name").textContent;
      const endereco = monitor.querySelector(".d1-monitor-url").textContent;
      const corresponde = normalizar(nome + " " + endereco).includes(termo);
      monitor.hidden = !corresponde;
      monitor.style.display = corresponde ? "" : "none";
      return corresponde;
    });

    const contador = formulario.querySelector(".d1-tag");
    contador.textContent = busca ? filtrados.length + " de " + monitores.length : monitores.length + " no total";
    formulario.querySelector("[data-senac-limpar]")?.remove();
    document.getElementById("senac-busca-vazia")?.remove();
    if (busca) {
      const limpar = document.createElement("button");
      limpar.type = "button";
      limpar.className = "d1-btn d1-btn-ghost";
      limpar.dataset.senacLimpar = "";
      limpar.textContent = "Limpar";
      contador.before(limpar);
    }
    if (busca && !filtrados.length) {
      const vazio = document.createElement("p");
      vazio.id = "senac-busca-vazia";
      vazio.className = "d1-empty";
      vazio.setAttribute("role", "status");
      vazio.textContent = "Nenhum monitor encontrado.";
      document.querySelector("#dashboard-monitors").append(vazio);
    }
  }

  function pesquisar(busca) {
    const url = new URL(location.href);
    if (busca) url.searchParams.set("q", busca);
    else url.searchParams.delete("q");
    history.replaceState(null, "", url);
    aplicarBusca(busca);
  }

  // Aviso fixo no rodapé: aparece mesmo com a página rolada.
  let avisoAtual = null;
  let avisoTimer = 0;
  function avisar(mensagem) {
    if (!avisoAtual) {
      avisoAtual = document.createElement("div");
      avisoAtual.id = "senac-green-status";
      avisoAtual.className = "d1-toast";
      avisoAtual.setAttribute("role", "status");
      avisoAtual.setAttribute("aria-live", "polite");
      document.body.append(avisoAtual);
    }
    avisoAtual.textContent = mensagem;
    avisoAtual.classList.add("is-on");
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => avisoAtual?.classList.remove("is-on"), 3200);
  }

  // Um botão de ação mostra que foi acionado, sem recarregar a página.
  function marcarBotao(botao, texto) {
    if (!botao || botao.dataset.rotuloOriginal) return;
    botao.dataset.rotuloOriginal = botao.textContent.trim();
    const rotulo = botao.querySelector("[data-check-label]");
    if (rotulo) rotulo.textContent = texto;
    else botao.textContent = texto;
    setTimeout(() => {
      if (rotulo) rotulo.textContent = botao.dataset.rotuloOriginal;
      else botao.textContent = botao.dataset.rotuloOriginal;
      delete botao.dataset.rotuloOriginal;
    }, 2600);
  }

  // O atalho de uma seção fica marcado como ativo e confirma o toque.
  function marcarSecao(atalho) {
    const nome = atalho.getAttribute("title") || atalho.getAttribute("aria-label") || "";
    const botoes = document.querySelectorAll(".d1-nav-btn");
    if (botoes.length) {
      botoes.forEach((botao) => botao.classList.toggle("is-active", botao === atalho));
    }
    if (nome) avisar("Seção " + nome + " aberta.");
  }

  // O cartão inteiro abre os detalhes do monitor.
  function hrefDoCartao(cartao) {
    const link = cartao.querySelector(".d1-monitor-actions a.d1-btn-dark, .d1-monitor-name a");
    return link ? link.href : "";
  }

  document.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const formulario = evento.target;
    if (formulario.matches("form.d1-search")) {
      pesquisar(formulario.elements.q.value.trim());
      return;
    }
    if (formulario.matches("[data-senac-exit]")) {
      location.assign(window.vitrineMotion.link(formulario.action));
      return;
    }
    if (formulario.matches("[data-manual-check]")) {
      marcarBotao(formulario.querySelector("button"), "Verificando…");
      avisar("Checagem simulada de " + formulario.dataset.manualCheck + ". Consulte o histórico do monitor.");
      return;
    }
    if (formulario.querySelector(".row-action-pause")) {
      marcarBotao(formulario.querySelector(".row-action-pause"), "Pausado");
      avisar("Monitor pausado nesta demonstração. A auto-checagem continua.");
      return;
    }
    avisar("Demonstração do Green Signal. Os monitores de exemplo permanecem disponíveis para consulta.");
  });

  document.addEventListener("click", (evento) => {
    if (evento.target.closest("[data-senac-limpar]")) {
      pesquisar("");
      document.querySelector(".d1-search")?.elements.q.focus();
      return;
    }

    const cartao = evento.target.closest(".d1-monitor-card");
    if (cartao && !evento.target.closest("a, button, input, select, label, form")) {
      const destino = hrefDoCartao(cartao);
      if (destino) location.assign(destino);
      return;
    }

    // Atalhos para uma seção da própria página não recarregam o painel.
    const atalho = evento.target.closest('a[href*="#"]');
    if (!atalho || atalho.target || evento.metaKey || evento.ctrlKey) return;
    const url = new URL(atalho.href);
    if (url.pathname !== location.pathname || !url.hash) return;
    const destino = document.getElementById(url.hash.slice(1));
    if (!destino) return;
    evento.preventDefault();
    const reduzir = window.vitrineMotion.reduced;
    const movimento = reduzir ? "auto" : "smooth";
    // No computador a rolagem é da área do painel, abaixo do cabeçalho fixo.
    const area = document.querySelector(".d1-main");
    const cabecalho = document.querySelector(".d1-header");
    const topo = cabecalho ? cabecalho.getBoundingClientRect().height + 12 : 18;
    if (area && area.scrollHeight > area.clientHeight + 2) {
      const base =
        destino.getBoundingClientRect().top - area.getBoundingClientRect().top + area.scrollTop - topo;
      area.scrollTo({ top: Math.max(0, Math.round(base)), behavior: movimento });
    } else {
      destino.scrollIntoView({ behavior: movimento, block: "start" });
    }
    history.replaceState(null, "", url.hash);
    marcarSecao(atalho);
  });

  aplicarBusca(new URL(location.href).searchParams.get("q") ?? "");
})();
