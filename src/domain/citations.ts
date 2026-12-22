import { locator } from './anchors'
import { makeAnchor, type Workspace, type Anchor, type Resource, type CitationLink } from './model'

export type Citation = {
  source?: Resource
  key: string
  locator: string
  anchor: Anchor
  offset: number
  token: string
  asset: boolean
}

function masked(body: string, tex: boolean) {
  // Preserve UTF-16 offsets so identical citation strings can have distinct internal links.
  const literal = tex
    ? /\\begin\{(verbatim\*?|lstlisting|minted)\}[\s\S]*?(?:\\end\{\1\}|$)|\\verb\*?(.).*?\2|(?<!\\)%[^\n]*/g
    : /^ {0,3}((\x60|~)\2{2,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1\2*[ \t]*$|(?![\s\S]))|^(?: {4}|\t).*|<!--[\s\S]*?(?:-->|(?![\s\S]))|(\x60+)[^\n]*?\3|\\\[/gm
  return body.replace(literal, (v) => ' '.repeat(v.length))
}
export function citationIndex(items: Resource[]) {
  const refs = new Map<string, Resource>()
  for (const item of items) {
    refs.set('id:' + item.id, item)
    for (const key of [item.key, ...item.aliases]) if (key) refs.set('key:' + key, item)
  }
  return refs
}
export function citations(
  doc: Resource,
  items: Resource[] | ReadonlyMap<string, Resource>,
): Citation[] {
  const tex = doc.format === 'LaTeX'
  if (!tex && doc.format !== 'Markdown') return []
  const expr = tex
    ? /\\cite(?:\[([^\]]+)\])?\{([^{}]+)\}|\\href\{research:([\w.-]+)\}\{([^{}]+)\}/g
    : /\[@([^\s,\]]+)(?:,\s*([^\]]+))?\]|\[([^\]\n]+)\]\(research:([\w.-]+)\)/g
  const matches = masked(doc.body, tex).matchAll(expr)
  const links = new Map(doc.links.map((link) => [link.offset, link]))
  const refs = Array.isArray(items) ? citationIndex(items) : items
  return Array.from(matches, (m) => {
    const token = doc.body.slice(m.index, m.index + m[0].length)
    const offset = m.index
    const link = links.get(offset)
    const assetId = tex ? m[3] : m[4]
    const key = (tex ? m[2] : m[1]) || assetId
    const where = (tex ? m[1] : m[2]) || ''
    const source = refs.get(
      link?.token === token ? 'id:' + link.target : (assetId ? 'id:' : 'key:') + key,
    )
    const anchor = makeAnchor(source)
    const page = where.match(/^(p\.|page|ch\.)\s*(\d+)/i)
    anchor.page = page ? Number(page[2]) : 1
    if (page) anchor.kind = page[1].toLowerCase().startsWith('ch') ? 'chapter' : 'page'
    else if (!where) anchor.kind = 'item'
    return {
      key,
      locator: where,
      offset,
      token,
      source,
      anchor: link?.token === token ? link.anchor : anchor,
      asset: Boolean(assetId),
    }
  })
}
export function bibliography(refs: Citation[]) {
  const sources = new Map<string, Resource>()
  for (const c of refs)
    if (c.source && !c.asset && !sources.has(c.source.id)) sources.set(c.source.id, c.source)
  return [...sources.values()]
}
export function attribution(r: Resource) {
  return [r.author, r.year].filter(Boolean).join(', ') || r.title
}
export function insertion(
  format: string,
  r: Resource | undefined,
  anchor: Anchor,
  quote: string,
  text: string,
  where: string,
) {
  const tex = format === 'LaTeX'
  const place = where.trim().replace(/[\[\]{}\n]/g, ' ')
  let token = ''
  if (r?.reference && r.key) {
    token = tex
      ? '\\cite' + (place ? '[' + place + ']' : '') + '{' + r.key + '}'
      : '[@' + r.key + (place ? ', ' + place : '') + ']'
  } else if (r) {
    const title = [r.title, place]
      .filter(Boolean)
      .join(', ')
      .replace(/[\[\]{}\n]/g, ' ')
    token = tex
      ? '\\href{research:' + r.id + '}{' + title + '}'
      : '[' + title + '](research:' + r.id + ')'
  }
  const passage = quote.trim() ? '“' + quote.trim() + '”' : ''
  const snippet = [passage, text.trim()].filter(Boolean).join('\n\n')
  const content = [snippet, token].filter(Boolean).join(' ')
  return {
    content,
    token,
    anchor: { ...anchor, label: place === locator(anchor) ? anchor.label : place },
  }
}
export function shiftLinks(links: CitationLink[], from: number, to: number, inserted: number) {
  return links.flatMap((l) => {
    if (l.offset + l.token.length <= from) return [l]
    if (l.offset >= to) return [{ ...l, offset: l.offset + inserted - (to - from) }]
    return []
  })
}
export function backlinks(w: Workspace, id: string) {
  const refs = citationIndex(w.items)
  return w.items.filter(
    (r) =>
      r.id !== id &&
      (r.related.includes(id) || citations(r, refs).some((c) => c.source?.id === id)),
  )
}

// Build the reverse index once for a whole list, including aliases and pinned links.
export function citingDocuments(items: Resource[]) {
  const refs = citationIndex(items)
  const result = new Map<string, Resource[]>()
  for (const doc of items) {
    const seen = new Set<string>()
    for (const { source } of citations(doc, refs)) {
      if (!source || seen.has(source.id)) continue
      seen.add(source.id)
      if (!result.has(source.id)) result.set(source.id, [])
      result.get(source.id)!.push(doc)
    }
  }
  return result
}
