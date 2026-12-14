/* Painel Backup Restore Checker — interações */

const $ = function (sel, root) { return (root || document).querySelector(sel); };
const $$ = function (sel, root) { return Array.from((root || document).querySelectorAll(sel)); };

/* ── Aviso rápido ────────────────────────────────────── */
const toast = $('#toast');
let toastTimer = 0;

function mostrarToast(texto) {
  if (!texto) return;
  clearTimeout(toastTimer);
  toast.textContent = texto;
  toast.hidden = false;
  toast.style.animation = 'none';
  void toast.offsetWidth;
  toast.style.animation = '';
  toastTimer = setTimeout(function () { toast.hidden = true; }, 2200);
}

$$('[data-toast]').forEach(function (el) {
  el.addEventListener('click', function () { mostrarToast(el.dataset.toast); });
});

window.brcToast = mostrarToast;

/* ── Troca de visão ──────────────────────────────────── */
const VIEWS = {
  geral: { id: 'view-geral', titulo: 'Visão geral' },
  execucoes: { id: 'view-execucoes', titulo: 'Execuções' },
  planos: { id: 'view-planos', titulo: 'Planos' },
  evidencias: { id: 'view-evidencias', titulo: 'Evidências' },
  config: { id: 'view-config', titulo: 'Configurações' },
  ajuda: { id: 'view-ajuda', titulo: 'Ajuda' }
};

function mostrarView(nome) {
  const destino = VIEWS[nome];
  if (!destino) return;

  $$('.brc-view').forEach(function (view) { view.hidden = view.id !== destino.id; });

  const visivel = $('#' + destino.id);
  if (!visivel) return;
  visivel.classList.remove('brc-enter');
  void visivel.offsetWidth;
  visivel.classList.add('brc-enter');
  animarContadores(visivel);
  const principal = $('.d2-main');
  if (principal) principal.scrollTop = 0;
  if (visivel.scrollTop) visivel.scrollTop = 0;

  $$('.d2-nav-item').forEach(function (item) {
    item.classList.toggle('active', item.dataset.view === nome);
  });
  $$('.d2-sidebar-btn, .d2-sidebar-top-logo').forEach(function (botao) {
    if (botao.dataset.view) botao.classList.toggle('active', botao.dataset.view === nome);
  });
}

/* Interruptores das configurações */
$$('[data-switch]').forEach(function (interruptor) {
  interruptor.addEventListener('click', function () {
    interruptor.classList.toggle('active');
  });
});

$$('[data-view]').forEach(function (el) {
  el.addEventListener('click', function () { mostrarView(el.dataset.view); });
});

$('#brc-abrir-busca').addEventListener('click', function () {
  mostrarView('execucoes');
  $('#brc-busca-execucoes').focus();
});

window.brcMostrarExecucoes = function () { mostrarView('execucoes'); };

/* ── Tema claro e escuro ─────────────────────────────── */
const tema = $('#temaToggle');
const CHAVE_TEMA = 'brc-tema';
let trocandoTema = false;

function pintarIcones(escuro) {
  $('#iconeLua').classList.toggle('active', escuro);
  $('#iconeSol').classList.toggle('active', !escuro);
}

/* Bolha orgânica do v14: o tema novo cresce do botão. */
const PONTOS = 10;
const QUADROS = 30;
const OSCILA = 0.24;

function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function caminhoFechado(pts) {
  const n = pts.length;
  const f = function (v) { return v.toFixed(1); };
  let d = 'M ' + f(pts[0][0]) + ' ' + f(pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ' C ' + f(c1x) + ' ' + f(c1y) + ' ' + f(c2x) + ' ' + f(c2y) + ' ' + f(p2[0]) + ' ' + f(p2[1]);
  }
  return d + ' Z';
}

function quadrosBolha(x, y, w, h) {
  const longe = Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));
  const raioFinal = longe / (1 - OSCILA) + 60;
  const fase = Array.from({ length: PONTOS }, function () { return Math.random() * Math.PI * 2; });
  const giro = Math.random() * Math.PI * 2;
  const quadros = [];

  for (let s = 0; s <= QUADROS; s++) {
    const p = s / QUADROS;
    const r = Math.max(2, raioFinal * easeInOut(p));
    const t = p * Math.PI * 2.2;
    const pts = [];
    for (let i = 0; i < PONTOS; i++) {
      const a = (i / PONTOS) * Math.PI * 2 + giro + p * 0.9;
      const k = 1 + OSCILA * (
        0.55 * Math.sin(2 * a + fase[i] + t) +
        0.3 * Math.sin(3 * a - t * 1.4 + fase[(i + 3) % PONTOS]) +
        0.15 * Math.sin(5 * a + t * 0.7)
      );
      pts.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]);
    }
    quadros.push({ clipPath: 'path("' + caminhoFechado(pts) + '")' });
  }
  return quadros;
}

function trocarTema(escuro) {
  document.body.classList.toggle('tema-escuro', escuro);
  pintarIcones(escuro);
}

function aplicarTema(escuro, animar) {
  if (!animar || window.vitrineMotion.reduced) {
    trocarTema(escuro);
    return;
  }

  const reduzido = window.vitrineMotion.reduced;
  const caixa = tema.getBoundingClientRect();
  const cx = caixa.left + caixa.width / 2;
  const cy = caixa.top + caixa.height / 2;

  if (document.startViewTransition && !reduzido) {
    document.documentElement.classList.add('liquid-switching');
    const transicao = document.startViewTransition(function () { trocarTema(escuro); });
    transicao.ready
      .then(function () {
        document.documentElement.animate(
          quadrosBolha(cx, cy, window.innerWidth, window.innerHeight),
          { duration: 1150, easing: 'linear', pseudoElement: '::view-transition-new(root)' }
        );
      })
      .catch(function () { /* sem suporte à bolha */ });
    transicao.finished.finally(function () {
      document.documentElement.classList.remove('liquid-switching');
    });
    return;
  }

  if (trocandoTema) return;
  trocandoTema = true;

  const x = cx;
  const y = cy;
  const raio = Math.hypot(window.innerWidth, window.innerHeight) * 1.15;

  const veu = document.createElement('div');
  veu.className = 'brc-veu';
  veu.style.left = x + 'px';
  veu.style.top = y + 'px';
  veu.style.setProperty('--d', raio * 2 + 'px');
  veu.style.background = escuro ? '#0b0d11' : '#f2f4f7';
  document.body.appendChild(veu);

  requestAnimationFrame(function () { veu.classList.add('abrir'); });

  setTimeout(function () { trocarTema(escuro); }, 300);

  setTimeout(function () {
    veu.classList.add('sair');
  }, 780);

  setTimeout(function () {
    veu.remove();
    trocandoTema = false;
  }, 1120);
}

if (tema) {
  tema.addEventListener('click', function () {
    const escuro = !document.body.classList.contains('tema-escuro');
    try { localStorage.setItem(CHAVE_TEMA, escuro ? 'escuro' : 'claro'); } catch (e) { /* modo privado */ }
    aplicarTema(escuro, true);
  });
}

/* ── Gráfico: dia selecionado ────────────────────────── */
const DIAS = [
  { dia: 'qua', x: 20, y: 88, valor: '2' },
  { dia: 'qui', x: 70, y: 78, valor: '3' },
  { dia: 'sex', x: 120, y: 55, valor: '5' },
  { dia: 'sab', x: 170, y: 62, valor: '4' },
  { dia: 'dom', x: 220, y: 22, valor: '7' },
  { dia: 'seg', x: 270, y: 72, valor: '3' },
  { dia: 'ter', x: 320, y: 75, valor: '3' }
];

function selecionarDia(dia) {
  const ponto = DIAS.find(function (d) { return d.dia === dia; });
  if (!ponto) return;

  $$('.d2-day-label').forEach(function (el) {
    el.classList.toggle('active', el.dataset.dia === dia);
  });

  const coluna = $('#colunaDia');
  const linha = $('#linhaDia');
  const circulo = $('#pontoDia');
  const caixa = $('#valorDia');

  if (coluna) {
    coluna.setAttribute('x', String(ponto.x - 18));
    coluna.setAttribute('y', String(ponto.y));
    coluna.setAttribute('height', String(116 - ponto.y));
  }
  if (linha) {
    linha.setAttribute('x', String(ponto.x - 4));
    linha.setAttribute('y', String(ponto.y));
    linha.setAttribute('height', String(116 - ponto.y));
  }
  if (circulo) {
    circulo.setAttribute('cx', String(ponto.x));
    circulo.setAttribute('cy', String(ponto.y));
  }
  if (caixa) {
    caixa.textContent = ponto.valor;
    caixa.style.left = Math.min(78, Math.max(2, (ponto.x / 340) * 100 - 4)) + '%';
    caixa.style.top = Math.max(2, ponto.y - 26) + 'px';
    caixa.classList.remove('pop');
    void caixa.offsetWidth;
    caixa.classList.add('pop');
  }
}

window.brcDias = DIAS;
window.brcSelecionarDia = selecionarDia;

$$('.d2-day-label').forEach(function (el) {
  el.addEventListener('click', function () { selecionarDia(el.dataset.dia); });
});

/* ── Checkboxes ──────────────────────────────────────── */
$$('[data-check]').forEach(function (caixa) {
  caixa.addEventListener('click', function () {
    caixa.classList.toggle('checked');
    caixa.innerHTML = caixa.classList.contains('checked')
      ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>'
      : '';
  });
});


/* ── Números que contam ──────────────────────────────── */
function animarContadores(raiz) {
  const alvos = $$('[data-contar]', raiz || document);

  alvos.forEach(function (el, indice) {
    const texto = String(el.dataset.contar);
    const alvo = Number(texto.replace(',', '.'));
    const sufixo = el.dataset.sufixo || '';
    const decimais = (texto.split(',')[1] || '').length;
    if (window.vitrineMotion.reduced) {
      el.textContent = texto + sufixo;
      return;
    }
    const duracao = 900;
    let inicio = 0;

    function quadro(agora) {
      if (!inicio) inicio = agora;
      const t = Math.min(1, (agora - inicio) / duracao);
      const suave = 1 - Math.pow(1 - t, 3);
      const valor = alvo * suave;
      el.textContent = valor.toFixed(decimais).replace('.', ',') + sufixo;
      if (t < 1) {
        requestAnimationFrame(quadro);
      } else {
        el.textContent = texto + sufixo;
      }
    }

    setTimeout(function () { requestAnimationFrame(quadro); }, indice * 70);
  });
}

/* ── Estado inicial ──────────────────────────────────── */
selecionarDia('dom');

let temaSalvo = 'claro';
try { temaSalvo = localStorage.getItem(CHAVE_TEMA) || 'claro'; } catch (e) { /* modo privado */ }
if (temaSalvo === 'escuro') aplicarTema(true, false);

const caminhoGrafico = $('#linhaGrafico');
if (caminhoGrafico && caminhoGrafico.getTotalLength) {
  caminhoGrafico.style.setProperty('--c', String(Math.ceil(caminhoGrafico.getTotalLength())));
}

window.brcContadores = animarContadores;

setTimeout(function () { animarContadores(); }, 260);

const primeiraVisao = $('#view-geral');
if (primeiraVisao) primeiraVisao.classList.add('brc-enter');

/* ── Escala do painel ──────────────────────────────────
   Em telas grandes o painel cresce como o zoom do
   navegador: nada estica, tudo fica proporcional. */
const painel = $('.d2-container');
const LARGURA_BASE = 1360;
const ALTURA_BASE = 820;
const ESCALA_MAX = 1.6;

function ajustarEscala() {
  if (!painel) return;
  const porLargura = (window.innerWidth - 24) / LARGURA_BASE;
  const porAltura = (window.innerHeight - 24) / ALTURA_BASE;
  const escala = Math.min(porLargura, porAltura, ESCALA_MAX);
  painel.style.zoom = escala > 1.02 ? String(Math.round(escala * 1000) / 1000) : '';
}

ajustarEscala();
window.addEventListener('resize', ajustarEscala);
