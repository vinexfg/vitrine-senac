(function () {
  'use strict'

  const panel = document.currentScript.dataset.panel
  const nativeFetch = window.fetch.bind(window)
  const json = (value, status = 200) => new Response(JSON.stringify(value), {
    status, headers: { 'Content-Type': 'application/json' },
  })
  const error = (message, status) => json({ error: message }, status)
  let fixturePromise

  function fixture() {
    if (location.protocol === 'file:') {
      if (!fixturePromise) fixturePromise = Promise.resolve(JSON.parse(document.getElementById('dados-locais').textContent))
      return fixturePromise
    }
    if (!fixturePromise) {
      fixturePromise = nativeFetch('./dados-exemplo.json').then(response => {
        if (!response.ok) throw new Error('A demonstração não foi carregada.')
        return response.json()
      }).catch(failure => {
        fixturePromise = undefined
        throw failure
      })
    }
    return fixturePromise
  }

  function page(items, params) {
    const limit = Number(params.get('limit') ?? 100)
    const offset = Number(params.get('offset') ?? 0)
    return { limit, offset, count: items.length, items: items.slice(offset, offset + limit) }
  }

  function list(items, params, dateField) {
    const from = params.get('from')
    const to = params.get('to')
    const filters = ['customerId', 'productId', 'kind']
    return items.filter(row => {
      const date = row[dateField].slice(0, 10)
      return (!from || date >= from) && (!to || date <= to) &&
        filters.every(key => !params.has(key) || row[key] === params.get(key))
    })
  }

  async function nexus(url, method) {
    const path = url.pathname
    if (path === '/health') return json({ status: 'ok', service: 'NexusCoreERP' })
    if (path === '/api/logout' && method === 'POST') return json({ ok: true })
    if (method !== 'GET') return error('Este painel de demonstração é de leitura.', 405)
    if (path === '/api/session') return json({ role: 'consulta', presentation: true })

    const data = await fixture()
    const query = url.searchParams
    if (path === '/api/financial-report') return json(data.financial[query.get('period') ?? 'month'])
    if (path.startsWith('/api/orders/')) {
      const order = data.orderDetails[path.split('/').at(-1)]
      return order ? json({ ...order, createdAt: order.placedAt }) : error('Pedido não encontrado.', 404)
    }
    if (path.startsWith('/api/invoices/')) {
      const invoice = data.invoiceDetails[path.split('/').at(-1)]
      return invoice ? json(invoice) : error('Fatura não encontrada.', 404)
    }
    if (path === '/api/orders' || path === '/api/invoices') {
      const isOrders = path.endsWith('orders')
      const items = isOrders
        ? list(data.orders, query, 'placedAt').map(row => ({ ...row, createdAt: row.placedAt }))
        : list(data.invoices, query, 'issuedAt')
      return json({ ...page(items, query), currency: 'BRL', totalCents: items.reduce((sum, row) => sum + row.totalCents, 0) })
    }
    if (path === '/api/stock/movements') {
      const items = list(data.movements, query, 'occurredAt').map(row => ({ ...row, createdAt: row.occurredAt }))
      return json(page(items, query))
    }
    const resources = {
      '/api/dashboard': data.dashboard, '/api/products': data.products,
      '/api/customers': data.customers, '/api/stock': data.stock, '/api/company-cards': data.companyCards,
    }
    return Object.hasOwn(resources, path) ? json(resources[path]) : error('Tela não disponível na demonstração.', 404)
  }

  let demoMode = { mode: 'manual' }

  async function backup(url, method, body) {
    const history = await fixture()
    if (url.pathname === '/api/schedule') {
      if (method === 'POST') {
        const { mode } = JSON.parse(body)
        if (!['manual', 'automatic'].includes(mode)) return error('Modo inválido.', 400)
        demoMode = mode === 'automatic' ? {
          mode, plan: history[0].plan, backupSource: 'local',
          nextAt: new Date(Date.now() + 86400000).toISOString(),
        } : { mode }
      }
      return json(demoMode)
    }
    if (url.pathname !== '/api/runs') return error('Tela não disponível na demonstração.', 404)
    if (method === 'GET') return json(history)
    if (method !== 'POST') return error('Método não permitido.', 405)
    if (history.some(run => run.outcome === 'running')) return error('Já existe uma simulação em andamento.', 409)

    const input = JSON.parse(body)
    const example = history.find(run => run.scenario === input.scenario && run.outcome !== 'running')
    if (!example) return error('Cenário fictício indisponível.', 400)
    const run = {
      ...example, id: 'demo-' + Date.now(), outcome: 'running',
      startedAt: new Date().toISOString(), finishedAt: null, report: null, verification: null,
    }
    history.unshift(run)
    setTimeout(() => {
      Object.assign(run, {
        outcome: example.outcome, finishedAt: new Date().toISOString(),
        report: example.report, verification: example.verification,
      })
    }, 1800)
    return json(run, 202)
  }

  if (panel === 'nexus') {
    const NativeEventSource = window.EventSource
    window.EventSource = class DemoEventSource extends EventTarget {
      constructor(url, options) {
        super()
        if (url !== '/api/stock/events') return new NativeEventSource(url, options)
        this.timer = setTimeout(() => this.dispatchEvent(new Event('ready')), 0)
      }
      close() { clearTimeout(this.timer) }
    }
  }

  window.fetch = async (input, options) => {
    if (location.protocol === 'file:' && typeof input === 'string' && /^\/(api\/|health$)/.test(input)) {
      const local = new URL(input, 'https://demo.invalid')
      const method = options?.method ?? 'GET'
      return panel === 'nexus' ? nexus(local, method) : backup(local, method, options?.body)
    }
    const url = new URL(typeof input === 'string' ? input : input.url ?? input, location.href)
    if (url.origin !== location.origin || !(url.pathname.startsWith('/api/') || url.pathname === '/health')) {
      return nativeFetch(input, options)
    }
    const method = options?.method ?? input.method ?? 'GET'
    return panel === 'nexus' ? nexus(url, method) : backup(url, method, options?.body)
  }
})()
