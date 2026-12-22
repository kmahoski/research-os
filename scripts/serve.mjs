import { createServer } from 'node:http'
import { createReadStream, statSync, existsSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'

const root = resolve('out')
if (!existsSync(resolve(root, 'index.html'))) throw new Error('Run pnpm build first.')
const types = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.txt': 'text/plain',
}
const port = Number(process.env.PORT || 3000)
createServer((request, response) => {
  let path
  try {
    path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
  } catch {
    response.writeHead(400).end()
    return
  }
  const file = resolve(root, '.' + (path === '/' ? '/index.html' : path))
  if (
    !file.startsWith(root + sep) ||
    path.includes('\0') ||
    !statSync(file, { throwIfNoEntry: false })?.isFile()
  ) {
    response.writeHead(404).end()
    return
  }
  response.writeHead(200, {
    'Content-Type': types[extname(file)] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy':
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  })
  createReadStream(file).pipe(response)
}).listen(port, '127.0.0.1', () => console.log('Research OS at http://127.0.0.1:' + port))
