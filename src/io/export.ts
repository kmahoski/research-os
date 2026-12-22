import {
  sourceText,
  extensions,
  getItem,
  type Resource,
  type Workspace,
  type Package,
} from '../domain/model'
import { locator } from '../domain/anchors'
import { citations } from '../domain/citations'
import { bibtex } from './bibtex'
import { limits, pack } from './archive'
import { validate } from './migration'

const encoder = new TextEncoder()
function clean(name: string, byteBudget = 240) {
  const safe =
    name
      .replace(/[\p{Cc}<>:"/\\|?*]/gu, '-')
      .trim()
      .replace(/^\.+|\.+$/g, '') || 'Untitled'
  const suffix = safe.match(/\.[A-Za-z0-9_-]{1,16}$/)?.[0] ?? ''
  // Keep the extension and complete Unicode code points even when truncating.
  const stem = Array.from(safe.slice(0, safe.length - suffix.length)).slice(0, 130 - suffix.length)
  while (stem.length && encoder.encode(stem.join('') + suffix).length > byteBudget) stem.pop()
  return (stem.join('').trimEnd() || 'Untitled') + suffix
}
const imageExtensions = new Map([
  ['image/jpeg', 'jpg'],
  ['image/webp', 'webp'],
  ['image/png', 'png'],
  ['image/gif', 'gif'],
  ['image/bmp', 'bmp'],
  ['image/avif', 'avif'],
])
export function fileName(item: Resource) {
  if (item.filename) return clean(item.filename)
  const image = item.format === 'Image' && imageExtensions.get(item.mime)
  const ext = image || (Object.hasOwn(extensions, item.format) ? extensions[item.format] : 'txt')
  return clean(item.title.toLowerCase().endsWith('.' + ext) ? item.title : item.title + '.' + ext)
}
export function notesMarkdown(w: Workspace, id?: string) {
  return (
    '# ' +
    w.name +
    ' · Notes\n\n' +
    w.notes
      .filter((n) => !id || n.target === id)
      .map((n) => {
        const r = getItem(w, n.target)
        return (
          '## ' +
          [
            r?.title || 'Standalone Note',
            locator(n.anchor, false),
            n.anchor.section !== locator(n.anchor) ? n.anchor.section : '',
            n.archived ? 'Archived' : '',
          ]
            .filter(Boolean)
            .join(' · ') +
          '\n\n' +
          (n.anchor.quote ? '> ' + n.anchor.quote.replace(/\n/g, '\n> ') + '\n\n' : '') +
          n.text
        )
      })
      .join('\n\n')
  )
}
export function matchingBib(w: Workspace, item: Resource) {
  const entries = new Map<string, Resource>()
  for (const c of citations(item, w.items))
    if (c.source && !c.asset) entries.set(c.key, { ...c.source, key: c.key })
  return bibtex([...entries.values()])
}
export const plain = (s: string) => new Blob([s], { type: 'text/plain;charset=utf-8' })
export async function draftZip(w: Workspace, item: Resource) {
  const name = fileName(item)
  return pack(
    new Map([
      [name, plain(sourceText(item))],
      [name === 'references.bib' ? 'citations.bib' : 'references.bib', plain(matchingBib(w, item))],
    ]),
  )
}
export async function exportZip(bundle: Package) {
  const { data, files } = validate(bundle.data, bundle.files)
  const parts = new Map<string, Blob>([
    ['workspace.json', plain(JSON.stringify(data))],
    ['references.bib', plain(bibtex(data.items.filter((r) => r.reference)))],
    ['notes.md', plain(notesMarkdown(data))],
  ])
  for (const r of data.items) {
    if (r.body || r.authored)
      parts.set(
        'documents/' + r.id + '-' + clean(fileName(r), 250 - r.id.length),
        plain(sourceText(r)),
      )
    if (r.attached) parts.set('files/' + r.id, files.get(r.id)!)
  }
  if (
    parts.size > limits.entries ||
    parts.get('workspace.json')!.size > limits.manifest ||
    [...parts.values()].reduce((n, b) => n + b.size, 0) > limits.expanded
  ) {
    throw new Error(
      'Workspace exceeds the portable ZIP limits. Export sources and original files individually.',
    )
  }
  const zip = await pack(parts)
  if (zip.size > limits.expanded) throw new Error('Workspace exceeds 256 MiB ZIP limit.')
  return zip
}
export function download(blob: Blob | string, name: string) {
  const url = URL.createObjectURL(typeof blob === 'string' ? plain(blob) : blob)
  const a = document.createElement('a')
  a.href = url
  a.download = clean(name)
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
