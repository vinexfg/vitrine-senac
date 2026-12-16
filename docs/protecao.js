/* Bloqueio simples contra cópia e inspeção nas demonstrações. */
(() => {
  if (window.__protecaoDemo) return;
  window.__protecaoDemo = true;

  const estilo = document.createElement('style');
  estilo.textContent =
    'html, body { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }\n' +
    'input, textarea, select, [contenteditable="true"] { -webkit-user-select: text; user-select: text; }\n' +
    'img, a { -webkit-user-drag: none; }';
  document.head.appendChild(estilo);

  const editavel = (alvo) => {
    if (!alvo || !alvo.tagName) return false;
    const tag = alvo.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || alvo.isContentEditable;
  };

  // Botão direito: bloqueado fora dos campos de formulário.
  document.addEventListener('contextmenu', (e) => {
    if (!editavel(e.target)) e.preventDefault();
  }, true);

  // Atalhos de inspeção, código-fonte, salvar, imprimir e copiar.
  document.addEventListener('keydown', (e) => {
    const k = (e.key || '').toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    const campo = editavel(e.target);

    const devtools =
      e.key === 'F12' ||
      (ctrl && e.shiftKey && ['i', 'j', 'c', 'k', 'e', 'm'].includes(k)) ||
      (e.metaKey && e.altKey && ['i', 'j', 'c', 'u'].includes(k)) ||
      (ctrl && e.altKey && !campo && ['i', 'j', 'c', 'u'].includes(k));

    const copiar =
      (ctrl && !e.shiftKey && ['u', 's', 'p'].includes(k)) ||
      (ctrl && !e.shiftKey && !campo && ['a', 'c', 'x'].includes(k));

    if (devtools || copiar) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    }
  }, true);

  // Seleção, arraste e cópia fora dos campos.
  for (const evento of ['selectstart', 'dragstart', 'copy', 'cut']) {
    document.addEventListener(evento, (e) => {
      if (!editavel(e.target)) e.preventDefault();
    }, true);
  }

  try {
    console.log(
      '%c⛔ Inspeção bloqueada. Esta demonstração é protegida.',
      'color:#fff;background:#b3261e;padding:6px 12px;border-radius:6px;font:700 14px system-ui;'
    );
  } catch {}
})();
