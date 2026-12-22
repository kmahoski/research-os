import {
  extensions,
  lineStyle,
  resource,
  problem,
  type Resource,
  recordLimits,
  type AttachmentMap,
} from '../domain/model'
import { epub } from './books'
import { limits } from './archive'
import { indexPdf } from './pdf'
import { suggestKey } from './bibtex'

const formats = new Map(Object.entries(extensions).map(([name, ext]) => [ext.toLowerCase(), name]))
for (const [name, list] of Object.entries({
  Image: ['webp', 'gif', 'jpg', 'jpeg', 'bmp', 'avif'],
  Markdown: ['markdown', 'mdown'],
  Text: ['text', 'log'],
  HTML: ['htm'],
  TypeScript: ['tsx', 'mts', 'cts'],
  JavaScript: ['jsx', 'cjs', 'mjs'],
  Bash: ['zsh', 'bash'],
  YAML: ['yml'],
  Configuration: ['cfg', 'conf', 'properties'],
  LaTeX: ['latex'],
}))
  for (const ext of list) formats.set(ext, name)

export async function readSource(
  file: File,
  items: Resource[],
  project: string | null,
): Promise<Resource> {
  const ext = file.name.split('.').at(-1)?.toLowerCase() || ''
  const format = formats.get(ext)
  if (!format)
    throw new Error(
      ext === 'zip' ? 'Use Settings to import workspace ZIPs.' : 'Unsupported file type.',
    )
  if (!file.size) throw new Error('Empty file.')
  if (file.size > limits.one) throw new Error('File exceeds 64 MiB.')
  const r = resource({
    filename: file.name,
    title: file.name,
    format,
    mime: file.type,
    attached: true,
    size: file.size,
    projects: project ? [project] : [],
  })
  if (format === 'PDF' || format === 'EPUB') {
    r.reference = true
    r.authored = false
    r.key = suggestKey(items, r.title)
    r.type = format === 'PDF' ? 'Paper' : 'Book'
    if (format === 'PDF') Object.assign(r, await indexPdf(file))
    else {
      r.index = await epub(file)
      r.count = r.index.length
    }
  } else if (format === 'Image') {
    r.authored = false
    r.type = 'Figure'
    const image = await createImageBitmap(file).catch(() => null)
    if (!image) throw new Error('This image cannot be decoded.')
    image.close()
  } else {
    if (file.size > limits.text) throw new Error('Text source exceeds 4 MiB.')
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
      await file.arrayBuffer(),
    )
    if (text.includes('\0')) throw new Error('Binary or non-UTF-8 file.')
    Object.assign(r, lineStyle(text))
    r.body = text.replace(/\r\n?/g, '\n')
    if (['HTML', 'Markdown', 'LaTeX', 'Text'].includes(format)) {
      r.type = 'Document'
      r.mode = format === 'HTML' ? 'Preview' : 'Source'
    } else if (format === 'CSV') {
      r.type = 'Dataset'
      r.mode = 'Table'
    } else
      r.type = ['YAML', 'TOML', 'Configuration', 'JSON'].includes(format) ? 'Configuration' : 'Code'
  }
  return r
}
// Store a checksum with the short-lived recovery entry, never a binary in localStorage.
export async function fileChecksum(file: Blob) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, '0')).join('')
}
export async function readBatch(input: File[], existing: Resource[], project: string | null) {
  const errors: string[] = [],
    items: Resource[] = [],
    files: AttachmentMap = new Map(),
    digests = new Map<string, string>()
  let total = existing.reduce((s, r) => s + r.size, 0)
  for (const file of input) {
    try {
      if (existing.length + items.length >= recordLimits.items)
        throw new Error('The resource limit for this workspace has been reached.')
      if (total + file.size > 192 * 1024 * 1024)
        throw new Error('Workspace attachment limit of 192 MiB reached.')
      const r = await readSource(file, [...existing, ...items], project)
      digests.set(r.id, await fileChecksum(file))
      files.set(r.id, file)
      items.push(r)
      total += file.size
    } catch (e) {
      errors.push(file.name + ' · ' + problem(e))
    }
  }
  return { errors, items, files, digests }
}
