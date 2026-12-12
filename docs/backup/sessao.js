/* Sessão da demonstração: o painel exige o código do login. */
(function () {
  var KEY = 'senac-brc';
  var LOGIN = 'login.html';
  var ok = false;

  try { ok = sessionStorage.getItem(KEY) === '1'; } catch (e) { ok = false; }

  if (!ok) {
    window.location.replace(LOGIN);
    return;
  }

  function sair() {
    try { sessionStorage.removeItem(KEY); } catch (e) { /* modo privado */ }
    window.location.replace(LOGIN);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var botoes = document.querySelectorAll('[data-sair]');
    Array.prototype.forEach.call(botoes, function (botao) {
      botao.addEventListener('click', function (event) {
        event.preventDefault();
        sair();
      });
    });
  });
})();
