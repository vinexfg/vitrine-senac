(() => {
  function avisar(mensagem) {
    let aviso = document.getElementById("senac-green-status");
    if (!aviso) {
      aviso = document.createElement("div");
      aviso.id = "senac-green-status";
      aviso.className = "alert";
      aviso.setAttribute("role", "status");
      document.querySelector("main").prepend(aviso);
    }
    aviso.textContent = mensagem;
    aviso.scrollIntoView({ block: "nearest" });
  }

  document.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const formulario = evento.target;
    if (formulario.matches("[data-senac-exit]")) {
      location.assign("./index.html");
      return;
    }
    if (formulario.matches("[data-manual-check]")) {
      avisar("Checagem simulada de " + formulario.dataset.manualCheck + ". Consulte o histórico do monitor.");
      return;
    }
    avisar("Demonstração do Green Signal. Os monitores de exemplo permanecem disponíveis para consulta.");
  });

  document.addEventListener("click", (evento) => {
    if (!evento.target.closest("[data-senac-admin]")) return;
    evento.preventDefault();
    avisar("A administração está disponível na instalação do Green Signal.");
  });
})();
