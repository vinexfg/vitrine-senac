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

  function avisar(mensagem) {
    let aviso = document.getElementById("senac-green-status");
    if (!aviso) {
      aviso = document.createElement("div");
      aviso.id = "senac-green-status";
      aviso.className = "d1-flash-item";
      aviso.setAttribute("role", "status");
      (document.querySelector(".d1-main") ?? document.querySelector("main")).prepend(aviso);
    }
    aviso.textContent = mensagem;
    aviso.scrollIntoView({ block: "nearest" });
  }

  document.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const formulario = evento.target;
    if (formulario.matches("form.d1-search")) {
      pesquisar(formulario.elements.q.value.trim());
      return;
    }
    if (formulario.matches("[data-senac-exit]")) {
      location.assign(formulario.action);
      return;
    }
    if (formulario.matches("[data-manual-check]")) {
      avisar("Checagem simulada de " + formulario.dataset.manualCheck + ". Consulte o histórico do monitor.");
      return;
    }
    avisar("Demonstração do Green Signal. Os monitores de exemplo permanecem disponíveis para consulta.");
  });

  document.addEventListener("click", (evento) => {
    if (!evento.target.closest("[data-senac-limpar]")) return;
    pesquisar("");
    document.querySelector(".d1-search")?.elements.q.focus();
  });

  aplicarBusca(new URL(location.href).searchParams.get("q") ?? "");
})();
