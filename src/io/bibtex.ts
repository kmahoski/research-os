import {
  keyPattern,
  limitProblem,
  problem,
  resource,
  resourceSchema,
  type Resource,
} from '../domain/model'

export const normalizeDoi = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)/i, '')
    .trim()
export function duplicate(items: Resource[], key: string, doi: string, except?: string) {
  const value = normalizeDoi(doi)
  const match = items.find(
    (r) =>
      r.id !== except &&
      ((key && [r.key, ...r.aliases].includes(key)) || (value && normalizeDoi(r.doi) === value)),
  )
  if (!match) return ''
  return (
    ([match.key, ...match.aliases].includes(key) && key ? 'Citation key' : 'DOI') +
    ' already used by ' +
    match.title +
    '.'
  )
}
export function suggestKey(items: Resource[], title: string) {
  const base =
    title
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '')
      .slice(0, 28) || 'source'
  let key = base
  for (let i = 2; items.some((r) => [r.key, ...r.aliases].includes(key)); i++) key = base + i
  return key
}
function balanced(s: string) {
  let depth = 0
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\') {
      i++
      continue
    }
    if (s[i] === '{') depth++
    if (s[i] === '}' && --depth < 0) return false
  }
  return depth === 0
}
const known = ['author', 'title', 'year', 'url', 'doi']
const venueFields = ['journal', 'booktitle', 'publisher']
export function bibtex(items: Resource[]) {
  return (
    items
      .filter((r) => r.key)
      .map((r) => {
        const type = /^[a-zA-Z]+$/.test(r.bibType) ? r.bibType : 'misc'
        const venueKey =
          venueFields.find((name) => r.bibFields.some(([k, value]) => name === k && value)) ??
          (type === 'book' ? 'publisher' : type === 'inproceedings' ? 'booktitle' : 'journal')
        const fields = [
          ['author', r.author],
          ['title', r.title],
          ['year', r.year],
          [venueKey, r.venue],
          ['doi', r.doi],
          ['url', r.url],
          ...r.bibFields.filter(
            ([k]) => k !== venueKey && !known.includes(k) && /^[\w-]+$/.test(k),
          ),
        ]
        return (
          '@' +
          type +
          '{' +
          r.key +
          ',\n' +
          fields
            .filter(([, v]) => v)
            .map(([k, v]) => {
              const clean = balanced(v) ? v : v.replace(/[{}]/g, '\\$&')
              return '  ' + k + ' = {' + clean + '}'
            })
            .join(',\n') +
          '\n}'
        )
      })
      .join('\n\n') + '\n'
  )
}

// Scan balanced groups, including quoted values with brace-protected quotes.
function readEntry(text: string, at: number) {
  let i = at
  const skip = () => {
    while (/\s/.test(text[i] ?? '')) i++
  }
  const word = () => {
    skip()
    const start = i
    while (/[\w-]/.test(text[i] ?? '')) i++
    return text.slice(start, i).toLowerCase()
  }
  function group(open: string) {
    const close = open === '{' ? '}' : open
    let depth = 0
    const start = ++i
    while (i < text.length) {
      const c = text[i++]
      if (c === '\\') {
        i++
        continue
      }
      if (c === close && depth === 0) return text.slice(start, i - 1)
      if (c === '{') depth++
      if (c === '}') depth--
    }
    throw new Error('Unclosed field')
  }
  const type = word()
  if (!type || ['preamble', 'string', 'comment'].includes(type))
    throw new Error('Unsupported directive @' + type)
  skip()
  const open = text[i++]
  if (open !== '{' && open !== '(') throw new Error('Expected entry body')
  const end = open === '{' ? '}' : ')'
  const start = i
  while (i < text.length && text[i] !== ',' && text[i] !== end) i++
  const key = text.slice(start, i).trim()
  if (key.length > 200 || !keyPattern.test(key)) throw new Error('Invalid citation key ' + key)
  const fields = new Map<string, string>()
  while (text[i] === ',') {
    i++
    skip()
    if (text[i] === end) break
    const name = word()
    skip()
    if (!name || text[i++] !== '=') throw new Error('Invalid field in ' + key)
    skip()
    const c = text[i]
    let value
    if (c === '{' || c === '"') value = group(c)
    else {
      const start = i
      while (i < text.length && text[i] !== ',' && text[i] !== end) i++
      value = text.slice(start, i).trim()
      if (!/^\d+$/.test(value)) throw new Error('Unsupported macro in ' + key)
    }
    if (fields.has(name)) throw new Error('Duplicate field ' + name)
    fields.set(name, value)
    skip()
  }
  if (text[i] !== end) throw new Error('Invalid or unsupported entry ' + key)
  const get = (key: string) => fields.get(key) || ''
  if (!get('title').trim()) throw new Error('Missing title for ' + key)
  const item = resource({
    title: get('title'),
    author: get('author'),
    year: get('year'),
    url: get('url'),
    doi: get('doi'),
    key,
    bibType: type,
    bibFields: [...fields],
    venue: venueFields.map(get).find(Boolean) || '',
    reference: true,
    authored: false,
    type: type === 'book' ? 'Book' : 'Paper',
    format: 'Reference',
  })
  return { item, next: i + 1 }
}
export function parseBib(text: string, existing: Resource[] = []) {
  const items: Resource[] = [],
    warnings: string[] = []
  // Index the library and the accepted part of this batch once, including aliases.
  const keys = new Map<string, string>()
  const dois = new Map<string, string>()
  function include(item: Resource) {
    for (const key of [item.key, ...item.aliases])
      if (key && !keys.has(key)) keys.set(key, item.title)
    const doi = normalizeDoi(item.doi)
    if (doi && !dois.has(doi)) dois.set(doi, item.title)
  }
  existing.forEach(include)
  let index = 0
  while (index < text.length) {
    const pos = text.indexOf('@', index)
    const skipped = text
      .slice(index, pos < 0 ? undefined : pos)
      .replace(/^\s*%.*$/gm, '')
      .trim()
    if (skipped) warnings.push('Skipped unsupported text near ' + skipped.slice(0, 36))
    if (pos < 0) break
    const rowStart = Math.max(index, text.lastIndexOf('\n', pos - 1) + 1)
    if (/^\s*%/.test(text.slice(rowStart, pos))) {
      const next = text.indexOf('\n', pos)
      if (next < 0) break
      index = next + 1
      continue
    }
    try {
      const { item, next } = readEntry(text, pos + 1)
      index = next
      const check = resourceSchema.safeParse(item)
      if (!check.success) {
        warnings.push('Skipped ' + item.key + ' · ' + problem(check.error))
        continue
      }
      const keyMatch = keys.get(item.key)
      const doiMatch = dois.get(normalizeDoi(item.doi))
      if (keyMatch) warnings.push('Citation key already used by ' + keyMatch + '.')
      else if (doiMatch) warnings.push('DOI already used by ' + doiMatch + '.')
      else {
        const limit = limitProblem('items', existing.length + items.length + 1)
        if (limit) return { items: [], warnings: [limit + ' Import fewer entries at a time.'] }
        items.push(item)
        include(item)
      }
    } catch (e) {
      warnings.push(e instanceof Error ? e.message : 'Invalid BibTeX')
      const next = text.slice(pos + 1).search(/^\s*@/m)
      if (next < 0) break
      index = pos + 1 + next
    }
  }
  if (!items.length && !warnings.length) warnings.push('No BibTeX entries found.')
  return { items, warnings }
}
