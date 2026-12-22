import {
  isMember,
  isCode,
  makeAnchor,
  plainPage,
  type Workspace,
  type Resource,
  type Anchor,
  type Note,
} from './model'
import { capture } from './anchors'

export function searchable(r: Resource) {
  return [
    r.title,
    r.type,
    r.format,
    r.author,
    r.key,
    ...r.aliases,
    r.doi,
    r.year,
    r.url,
    r.venue,
    r.filename,
    ...r.tags,
  ].join('\n')
}
export function contains(text: string, query: string) {
  return text.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
}
// Linked notes follow their parent across projects. Index resources once per
// query instead of scanning the full library for each note.
export function projectNotes(w: Workspace, query = '', limit = Infinity) {
  if (limit <= 0) return []
  const term = query.trim()
  const items = w.project || term ? new Map(w.items.map((r) => [r.id, r])) : undefined
  const notes: Note[] = []
  for (const note of w.notes) {
    if (note.archived) continue
    const item = note.target ? items?.get(note.target) : undefined
    if (!isMember(item ?? note, w.project)) continue
    if (term) {
      const { quote, label, section } = note.anchor
      const text = [note.text, quote, label, section, item ? searchable(item) : ''].join(' ')
      if (!contains(text, term)) continue
    }
    notes.push(note)
    if (notes.length >= limit) break
  }
  return notes
}
export function matches(r: Resource, query: string) {
  if (!query.trim()) return true
  return (
    contains(searchable(r), query) ||
    contains(r.body, query) ||
    r.index.some((p) => contains(p, query)) ||
    r.pages.some((_, i) => contains(plainPage(r, i + 1), query))
  )
}

export type Result = { r?: Resource; note?: Note; label: string; detail: string; anchor?: Anchor }
export function find(w: Workspace, input: string, split = false) {
  const query = input.trim().toLocaleLowerCase()
  const hits: Result[] = []
  const byResource = new Map(w.items.map((r) => [r.id, r]))
  const items = w.items.filter((r) => !r.archived && (!split || r.id !== w.active))
  const coverage = items.filter(
    (r) =>
      r.attached &&
      ((r.format === 'PDF' && (r.index.length < r.count || r.index.some((p) => !p))) ||
        r.format === 'Image'),
  )
  for (const r of items) {
    if (!query || contains(searchable(r), query)) {
      hits.push({
        r,
        label: r.title,
        detail: [r.format, r.author, r.key && '@' + r.key].filter(Boolean).join(' · '),
      })
      continue
    }
    if (!matches(r, query)) continue
    const pages = r.pages.length
      ? r.pages.map((_, i) => plainPage(r, i + 1))
      : r.index.length
        ? r.index
        : [r.body]
    const hit = pages.findIndex((p) => contains(p, query))
    const page = pages[hit] ?? r.body
    const start = page.toLocaleLowerCase().indexOf(query)
    const end = start + query.length
    const excerpt = page.slice(Math.max(0, start - 40), end + 65).trim()
    const anchor =
      r.pages.length || r.index.length
        ? { ...makeAnchor(r), page: hit + 1 }
        : capture(r, page, start, end, '', isCode(r) ? 'code' : 'text')
    hits.push({
      r,
      label: r.title,
      anchor,
      detail: (r.count > 1 ? 'Page ' + (hit + 1) + ' · ' : '') + excerpt,
    })
  }
  if (!split && query)
    for (const n of w.notes)
      if (
        !n.archived &&
        contains([n.text, n.anchor.quote, n.anchor.section, n.anchor.label].join(' '), query)
      ) {
        const r = n.target ? byResource.get(n.target) : undefined
        hits.push({
          r,
          note: n,
          label: 'Note · ' + (r?.title || 'Standalone'),
          detail: n.text || n.anchor.quote,
          anchor: n.anchor,
        })
      }
  if (query) {
    function rank(hit: Result) {
      if (hit.note) return 4
      const title = hit.label.toLocaleLowerCase()
      if (title === query || hit.r?.key.toLocaleLowerCase() === query) return 0
      if (title.startsWith(query)) return 1
      if (title.includes(query)) return 2
      return hit.anchor ? 5 : 3
    }
    hits.sort((a, b) => rank(a) - rank(b))
  }
  return { hits, coverage }
}
