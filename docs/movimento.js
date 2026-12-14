// Uma escolha por aba. Carregar antes do CSS e dos scripts de cada demonstração.
(() => {
  'use strict'
  const key = 'senac.animacoes'
  const modes = ['completas', 'reduzidas', 'sistema']
  const url = new URL(location.href)
  let mode = url.searchParams.get('animacoes')
  if (!modes.includes(mode)) {
    try { mode = sessionStorage.getItem(key) } catch {}
  }
  if (!modes.includes(mode)) mode = 'completas'
  try { sessionStorage.setItem(key, mode) } catch {}
  const reduced = mode === 'reduzidas' ||
    (mode === 'sistema' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  document.documentElement.dataset.animacoes = reduced ? 'reduzidas' : 'completas'

  // O modo também segue no link para funcionar com arquivos abertos sem servidor.
  function link(path) {
    const dest = new URL(path, location.href)
    if (dest.origin === location.origin && /\.html$/i.test(dest.pathname)) {
      dest.searchParams.set('animacoes', mode)
    }
    return dest.href
  }
  window.vitrineMotion = { reduced, mode, link }
  document.addEventListener('DOMContentLoaded', () => {
    const select = document.getElementById('modo-animacoes')
    if (select) {
      select.value = mode
      select.addEventListener('change', () => {
        url.searchParams.set('animacoes', select.value)
        location.replace(url.href)
      })
    }
    for (const a of document.querySelectorAll('a[href]')) {
      if (a.getAttribute('href').startsWith('#')) continue
      if (/\.html$/i.test(a.pathname)) a.href = link(a.href)
    }
  })
  window.addEventListener('pageshow', () => document.body.classList.remove('is-saindo'))
})()
