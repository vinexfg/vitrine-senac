import { readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('./docs', import.meta.url))
const port = Number(process.env.PORT ?? 8765)
const base = 'http://127.0.0.1:' + port
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
}

const server = createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }

  try {
    const url = new URL(request.url, base)
    let file = resolve(root, '.' + decodeURIComponent(url.pathname))
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(404).end()
      return
    }
    if ((await stat(file)).isDirectory()) {
      if (!url.pathname.endsWith('/')) {
        response.writeHead(308, { Location: url.pathname + '/' + url.search }).end()
        return
      }
      file = resolve(file, 'index.html')
    }
    const type = types[extname(file)]
    if (!type) {
      response.writeHead(404).end()
      return
    }
    const body = await readFile(file)
    response.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' })
    response.end(request.method === 'HEAD' ? undefined : body)
  } catch {
    response.writeHead(404).end()
  }
})

server.listen(port, '127.0.0.1', () => console.log('Vitrine Senac em ' + base + '/'))
