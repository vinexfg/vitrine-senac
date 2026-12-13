(() => {
  const sidebar = document.querySelector(".d1-sidebar");
  const path = document.querySelector(".d1-sidebar-bg path");
  const reduzirMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let yAtual = null;
  let animacao = 0;
  let brilho = null;

  // Luz verde suave que acompanha o recorte.
  function prepararBrilho() {
    if (!sidebar || brilho) return;
    brilho = document.createElement("div");
    brilho.className = "d1-sidebar-glow";
    brilho.setAttribute("aria-hidden", "true");
    sidebar.append(brilho);
  }

  function alturaDaBarra() {
    return Math.round(sidebar.getBoundingClientRect().height);
  }

  function centroDoAtivo(altura) {
    const ativo = document.querySelector(".d1-nav-btn.is-active");
    if (!ativo) return null;
    const caixa = sidebar.getBoundingClientRect();
    const alvo = ativo.getBoundingClientRect();
    return Math.round(alvo.top - caixa.top + alvo.height / 2);
  }

  // O vão tem duas curvas em S no topo e na base e uma ponta redonda de
  // raio 12 no meio. A ponta redonda evita o bico fino que mostrava degraus.
  function aplicar(y, altura) {
    const largura = 76;
    const ombro = 36; // onde a ponta redonda começa
    const bico = 22; // ponto mais fundo do vão
    const raio = ombro - bico; // 14: raio da ponta
    const k = +(raio * 0.5523).toFixed(2); // ajuste do arco de círculo
    const alcance = 44;
    const topo = Math.max(24, y - alcance);
    const base = Math.min(altura - 24, y + alcance);
    path.setAttribute(
      "d",
      `M 36,0 L ${largura},0 L ${largura},${topo} ` +
        `C ${largura},${topo + 24} ${ombro + 22},${y - raio} ${ombro},${y - raio} ` +
        `C ${ombro - k},${y - raio} ${bico},${y - k} ${bico},${y} ` +
        `C ${bico},${y + k} ${ombro - k},${y + raio} ${ombro},${y + raio} ` +
        `C ${ombro + 22},${y + raio} ${largura},${base - 24} ${largura},${base} ` +
        `L ${largura},${altura} L 36,${altura} A 36,36 0 0,1 0,${altura - 36} ` +
        `L 0,36 A 36,36 0 0,1 36,0 Z`
    );
    path.parentElement.setAttribute("viewBox", `0 0 76 ${altura}`);
    if (brilho) brilho.style.transform = `translate3d(0, ${y}px, 0)`;
    yAtual = y;
  }

  // O recorte branco desliza até o ícone escolhido.
  function animar(destino, altura) {
    cancelAnimationFrame(animacao);
    const inicio = yAtual;
    const partida = performance.now();
    const duracao = 420;
    const passo = (agora) => {
      const t = Math.max(0, Math.min(1, (agora - partida) / duracao));
      const suave = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      aplicar(inicio + (destino - inicio) * suave, altura);
      if (t < 1) animacao = requestAnimationFrame(passo);
    };
    animacao = requestAnimationFrame(passo);
  }

  function desenharRecorte(semAnimacao) {
    if (!sidebar || !path) return;
    const altura = alturaDaBarra();
    if (!altura) return;
    const destino = centroDoAtivo(altura);
    if (destino === null) return;
    if (semAnimacao || reduzirMovimento || yAtual === null || Math.abs(destino - yAtual) < 1) {
      cancelAnimationFrame(animacao);
      aplicar(destino, altura);
      return;
    }
    animar(destino, altura);
  }

  // O item ativo vem do template. Clicar num link que troca de página não
  // deve mover o recorte para um ícone que fica sem o fundo branco.
  prepararBrilho();
  desenharRecorte(true);
  window.addEventListener("resize", () => desenharRecorte(true));
  window.addEventListener("load", () => desenharRecorte(true));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => desenharRecorte(true));
  if (sidebar && "ResizeObserver" in window) {
    new ResizeObserver(() => desenharRecorte(true)).observe(sidebar);
  }

  // Um atalho de seção pode trocar o item ativo sem recarregar a página.
  const menu = document.querySelector(".d1-nav");
  if (menu && "MutationObserver" in window) {
    new MutationObserver(() => desenharRecorte())
      .observe(menu, { subtree: true, attributes: true, attributeFilter: ["class"] });
  }

  // Relógio e data do cabeçalho.
  const relogio = document.getElementById("d1-clock");
  const data = document.getElementById("d1-date");
  function marcarHora() {
    const agora = new Date();
    if (relogio) {
      relogio.textContent = agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    }
    if (data) {
      data.textContent = agora.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
    }
  }
  marcarHora();
  setInterval(marcarHora, 20000);

  // Os números dos cartões sobem de zero ao abrir o painel.
  function contarNumeros() {
    if (reduzirMovimento) return;
    document.querySelectorAll(".d1-stat-value").forEach((alvo) => {
      const original = alvo.textContent;
      const total = Number(original.replace(/\D/g, ""));
      if (!total) return;
      const sufixo = original.replace(/[\d\s]/g, "");
      const inicio = performance.now();
      const duracao = 950;
      const passo = (agora) => {
        const t = Math.max(0, Math.min(1, (agora - inicio) / duracao));
        const suave = 1 - (1 - t) ** 3;
        alvo.textContent = Math.round(total * suave) + sufixo;
        if (t < 1) requestAnimationFrame(passo);
        else alvo.textContent = original;
      };
      requestAnimationFrame(passo);
    });
  }
  contarNumeros();

  // Gráfico de latência.
  const caixa = document.getElementById("dashboard-chart");
  if (!caixa) return;

  function lerPontos() {
    try {
      const pontos = JSON.parse(caixa.dataset.points || "[]");
      return Array.isArray(pontos) ? pontos : [];
    } catch {
      return [];
    }
  }

  function caminhoSuave(pontos) {
    if (pontos.length < 2) return "";
    let d = `M ${pontos[0][0]},${pontos[0][1]}`;
    for (let i = 0; i < pontos.length - 1; i += 1) {
      const atual = pontos[i];
      const proximo = pontos[i + 1];
      const meio = (atual[0] + proximo[0]) / 2;
      d += ` C ${meio},${atual[1]} ${meio},${proximo[1]} ${proximo[0]},${proximo[1]}`;
    }
    return d;
  }

  let ultimoDesenho = "";
  let primeiroDesenho = true;

  function desenharGrafico(forcar) {
    const pontos = lerPontos();
    if (!caixa || pontos.length < 2) return;
    if (!forcar && caixa.dataset.points === ultimoDesenho) return;
    ultimoDesenho = caixa.dataset.points || "";

    const largura = Math.max(caixa.clientWidth, 280);
    // A altura vem do cartão, para o gráfico caber na tela sem rolagem.
    const altura = Math.max(140, Math.round(caixa.clientHeight) || 210);
    const esquerda = 38;
    const direita = largura - 14;
    const topo = 18;
    const base = altura - 26;
    const valores = pontos.map((p) => Number(p.ms) || 0);
    // Escala curta: os tempos reais ficam entre 1 e 10 ms.
    const maximo = Math.max(10, Math.ceil((Math.max(...valores) * 1.3) / 10) * 10);
    const escalaY = (ms) => base - (ms / maximo) * (base - topo);
    const passo = (direita - esquerda) / (pontos.length - 1);
    const coords = pontos.map((p, i) => [esquerda + i * passo, escalaY(Number(p.ms) || 0)]);

    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Latência das últimas checagens em milissegundos");

    const defs = document.createElementNS(ns, "defs");
    defs.innerHTML =
      '<linearGradient id="d1-chart-fill" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#22c55e" stop-opacity="0.28"/>' +
      '<stop offset="100%" stop-color="#22c55e" stop-opacity="0.02"/>' +
      "</linearGradient>";
    svg.append(defs);

    for (const valor of [maximo, Math.round(maximo / 2), 0]) {
      const y = escalaY(valor);
      const linha = document.createElementNS(ns, "line");
      linha.setAttribute("x1", esquerda);
      linha.setAttribute("x2", direita);
      linha.setAttribute("y1", y);
      linha.setAttribute("y2", y);
      linha.setAttribute("class", "d1-chart-grid");
      svg.append(linha);

      const rotulo = document.createElementNS(ns, "text");
      rotulo.setAttribute("x", esquerda - 8);
      rotulo.setAttribute("y", y + 4);
      rotulo.setAttribute("text-anchor", "end");
      rotulo.setAttribute("class", "d1-chart-axis");
      rotulo.textContent = `${valor}`;
      svg.append(rotulo);
    }

    const d = caminhoSuave(coords);
    const area = document.createElementNS(ns, "path");
    area.setAttribute("d", `${d} L ${direita},${base} L ${esquerda},${base} Z`);
    area.setAttribute("class", "d1-chart-area");
    svg.append(area);

    const linha = document.createElementNS(ns, "path");
    linha.setAttribute("d", d);
    linha.setAttribute("class", "d1-chart-line");
    svg.append(linha);

    // Na primeira carga a linha é desenhada da esquerda para a direita.
    const animar = primeiroDesenho && !reduzirMovimento;
    if (animar) {
      const comprimento = linha.getTotalLength();
      if (comprimento) {
        const partida = performance.now();
        const duracao = 1000;
        linha.setAttribute("stroke-dasharray", `${comprimento}`);
        linha.setAttribute("stroke-dashoffset", `${comprimento}`);
        const desenhar = (agora) => {
          const t = Math.max(0, Math.min(1, (agora - partida) / duracao));
          const suave = 1 - (1 - t) ** 3;
          linha.setAttribute("stroke-dashoffset", `${comprimento * (1 - suave)}`);
          if (t < 1) requestAnimationFrame(desenhar);
        };
        requestAnimationFrame(desenhar);
      }
      area.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 320, fill: "backwards" });
    }

    pontos.forEach((ponto, indice) => {
      const [x, y] = coords[indice];
      const circulo = document.createElementNS(ns, "circle");
      circulo.setAttribute("cx", x);
      circulo.setAttribute("cy", y);
      circulo.setAttribute("r", indice === pontos.length - 1 ? 4.5 : 3);
      const estado = !ponto.success ? "is-down" : ponto.is_slow ? "is-slow" : "";
      circulo.setAttribute("class", `d1-chart-dot ${estado}`.trim());
      const titulo = document.createElementNS(ns, "title");
      titulo.textContent = `${ponto.monitor} · ${ponto.label} · ${ponto.ms} ms`;
      circulo.append(titulo);
      svg.append(circulo);
      if (animar) {
        circulo.animate(
          [{ opacity: 0, transform: "scale(.2)" }, { opacity: 1, transform: "scale(1)" }],
          {
            duration: 320,
            delay: 260 + indice * Math.min(60, 620 / pontos.length),
            easing: "ease-out",
            fill: "backwards",
          }
        );
      }
    });

    const marcas = [0, Math.floor((pontos.length - 1) / 2), pontos.length - 1];
    for (const indice of marcas) {
      const rotulo = document.createElementNS(ns, "text");
      rotulo.setAttribute("x", coords[indice][0]);
      rotulo.setAttribute("y", altura - 6);
      rotulo.setAttribute("text-anchor", indice === 0 ? "start" : indice === pontos.length - 1 ? "end" : "middle");
      rotulo.setAttribute("class", "d1-chart-axis");
      rotulo.textContent = pontos[indice].label;
      svg.append(rotulo);
    }

    const ultimo = pontos[pontos.length - 1];
    const selo = document.createElement("span");
    selo.className = "d1-chart-badge";
    selo.textContent = `${ultimo.ms} ms`;
    const ultimoX = (coords[coords.length - 1][0] / largura) * 100;
    selo.style.left = `${Math.min(92, Math.max(8, ultimoX))}%`;
    selo.style.top = `${(coords[coords.length - 1][1] / altura) * 100}%`;

    caixa.replaceChildren(svg, selo);
    primeiroDesenho = false;
  }

  desenharGrafico();
  window.addEventListener("resize", () => desenharGrafico(true));
  document.addEventListener("dashboard-refreshed", () => desenharGrafico(true));
})();
