import { cpSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
const target = 'public/pdfjs'
mkdirSync(target, { recursive: true })
for (const file of [
  'build/pdf.worker.min.mjs',
  'standard_fonts',
  'cmaps',
  'wasm',
  'iccs',
  'LICENSE',
]) {
  cpSync(join('node_modules/pdfjs-dist', file), join(target, file), {
    recursive: true,
    force: true,
  })
}

import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const manifest = JSON.parse(readFileSync('package.json', 'utf8'))
const notices = []
for (const name of Object.keys(manifest.dependencies)) {
  const dir = join('node_modules', name)
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  const file = readdirSync(dir).find((f) => /^license(\.md|\.txt)?$/i.test(f))
  notices.push(
    name +
      ' ' +
      pkg.version +
      ' · ' +
      pkg.license +
      '\n' +
      (file ? readFileSync(join(dir, file), 'utf8') : pkg.author + '\n' + pkg.repository),
  )
}
writeFileSync('public/notices.txt', notices.join('\n\n'))
