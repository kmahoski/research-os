import { z } from './schema'

export const colors = ['Yellow', 'Mint', 'Lilac', 'Blue', 'Coral'] as const
export const documentTypes = [
  'Document',
  'Literature Review',
  'Paper',
  'Article',
  'Report',
  'Chapter',
  'Technical Note',
  'Source File',
]
export const assetTypes = [
  'Application',
  'Dataset',
  'Model',
  'Code',
  'Repository',
  'Figure',
  'Visualization',
  'Plot',
  'Configuration',
  'Other',
]
export const types = [
  ...documentTypes,
  'Book',
  'Web Reference',
  'File',
  ...assetTypes,
  'Experiment',
]
export const extensions: Record<string, string> = {
  Markdown: 'md',
  LaTeX: 'tex',
  Text: 'txt',
  Python: 'py',
  R: 'r',
  Julia: 'jl',
  JavaScript: 'js',
  TypeScript: 'ts',
  SQL: 'sql',
  Bash: 'sh',
  HTML: 'html',
  CSS: 'css',
  JSON: 'json',
  CSV: 'csv',
  BibTeX: 'bib',
  YAML: 'yaml',
  TOML: 'toml',
  Configuration: 'ini',
  PDF: 'pdf',
  EPUB: 'epub',
  Image: 'png',
}
export const sources = Object.keys(extensions).filter((f) => !['Image', 'PDF', 'EPUB'].includes(f))
export const now = () => new Date().toISOString()
export const uid = () => crypto.randomUUID() as string
export const keyPattern = /^[\p{L}\p{N}_][\p{L}\p{N}_.:+/-]*$/u
export const idSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,119}$/)
  .refine((s) => !['constructor', '__proto__', 'prototype'].includes(s))
const ids = z.array(idSchema)
const int = z.number().int().nonnegative()
const page = z.number().int().positive().max(100000)
const field = z.string().max(8000)
const title = z
  .string()
  .min(1)
  .max(1000)
  .refine((x) => Boolean(x.trim()))
export const sourceLimit = 16_000_000
export const textLimitMessage =
  'Text exceeds the limit of ' + sourceLimit.toLocaleString() + ' characters.'
const source = z.string().max(sourceLimit)
const common = {
  id: idSchema,
  revision: int,
  created: field,
  updated: field,
  archived: z.boolean(),
}
const projectSchema = z.object({ ...common, name: title })
const color = z.number().int().min(0).max(4)
export const anchorSchema = z.object({
  page,
  section: field,
  quote: source,
  before: field,
  after: field,
  start: int.nullable(),
  end: int.nullable(),
  revision: int,
  kind: z.enum(['page', 'chapter', 'text', 'code', 'preview', 'row', 'figure', 'run', 'item']),
  label: field,
})
const noteSchema = z.object({
  ...common,
  target: idSchema.nullable(),
  anchor: anchorSchema,
  text: source,
  color,
  projects: ids,
})
const linkSchema = z.object({
  id: idSchema,
  target: idSchema,
  token: field,
  offset: int,
  anchor: anchorSchema,
})
const lineEnd = z.enum(['\n', '\r\n', '\r'])
const lineBreaks = z.string().regex(/^[lnr]*$/)
const versionSchema = z.object({
  id: idSchema,
  r: idSchema,
  date: field,
  name: title,
  body: source,
  eol: lineEnd.optional(),
  breaks: lineBreaks.optional(),
  links: z.array(linkSchema),
})
export const blockSchema = z.union([
  z.tuple([z.enum(['h', 'p', 'figure', 'math', 'caption']), source]),
  z.tuple([z.literal('table'), z.array(z.array(z.string()))]),
])
export const pagesSchema = z.array(z.array(blockSchema))
const key = z
  .string()
  .max(200)
  .refine((k) => k === '' || keyPattern.test(k), 'Invalid citation key')
export const resourceSchema = z.object({
  ...common,
  title,
  type: title,
  format: title,
  body: source,
  authored: z.boolean(),
  projects: ids,
  tags: z.array(field),
  related: ids,
  fav: z.boolean(),
  status: z.enum(['Unread', 'Reading', 'Finished']),
  key,
  aliases: z.array(key),
  author: field,
  year: field,
  venue: field,
  url: field,
  doi: field,
  short: field,
  bibType: field,
  bibFields: z.array(z.tuple([field, source])),
  reference: z.boolean(),
  pages: pagesSchema,
  pos: page,
  count: page,
  marks: z.array(page),
  zoom: z.number().min(0.4).max(4),
  links: z.array(linkSchema),
  filename: field,
  mime: field,
  attached: z.boolean(),
  size: int,
  index: z.array(source),
  mode: z.enum(['Source', 'Preview', 'Split', 'Table']),
  sample: z.boolean(),
  breaks: lineBreaks.default(''),
  eol: lineEnd,
})
export const themeSchema = z.enum(['light', 'dark', 'system'])
export const recordLimits = { projects: 5000, items: 10000, notes: 50000, versions: 50000 } as const
export function limitProblem(group: keyof typeof recordLimits, proposed: number) {
  const max = recordLimits[group]
  if (proposed <= max) return ''
  const label = group === 'items' ? 'resources' : group === 'versions' ? 'snapshots' : group
  return 'A workspace can hold up to ' + max.toLocaleString() + ' ' + label + '.'
}

export const workspaceSchema = z.object({
  schemaVersion: z.literal(2),
  name: title,
  example: z.boolean(),
  rev: int,
  theme: themeSchema,
  projects: z.array(projectSchema).max(recordLimits.projects),
  items: z.array(resourceSchema).max(recordLimits.items),
  notes: z.array(noteSchema).max(recordLimits.notes),
  versions: z.array(versionSchema).max(recordLimits.versions),
  active: idSchema.nullable(),
  tabs: ids,
  draft: idSchema.nullable(),
  recent: ids,
  project: idSchema.nullable(),
  split: idSchema.nullable(),
  ratio: z.number().min(25).max(75),
})
export type Resource = z.infer<typeof resourceSchema>
export type Project = z.infer<typeof projectSchema>
export type Note = z.infer<typeof noteSchema>
export type Anchor = z.infer<typeof anchorSchema>
export type Version = z.infer<typeof versionSchema>
export type CitationLink = z.infer<typeof linkSchema>
export type Workspace = z.infer<typeof workspaceSchema>
export type AttachmentMap = Map<string, Blob>
export type Package = { data: Workspace; files: AttachmentMap }
export const emptyPackage = (data: Workspace): Package => ({ data, files: new Map() })
export const blank = (name = 'My Workspace'): Workspace => ({
  schemaVersion: 2,
  name,
  example: false,
  rev: 0,
  theme: 'system',
  projects: [],
  items: [],
  notes: [],
  versions: [],
  active: null,
  tabs: [],
  draft: null,
  recent: [],
  project: null,
  split: null,
  ratio: 50,
})
export function recordBase(date = now()) {
  return { id: uid(), revision: 1, created: date, updated: date, archived: false }
}
export function resource(init: Partial<Resource> & Pick<Resource, 'title'>): Resource {
  return {
    ...recordBase(),
    type: 'Document',
    format: 'Markdown',
    body: '',
    authored: true,
    projects: [],
    tags: [],
    related: [],
    fav: false,
    status: 'Unread',
    key: '',
    aliases: [],
    author: '',
    year: '',
    venue: '',
    url: '',
    doi: '',
    short: '',
    bibType: 'article',
    bibFields: [],
    reference: false,
    pages: [],
    pos: 1,
    count: 1,
    marks: [],
    zoom: 1,
    links: [],
    filename: '',
    mime: '',
    attached: false,
    size: 0,
    index: [],
    mode: 'Source',
    sample: false,
    breaks: '',
    eol: '\n',
    ...init,
  }
}
export function makeAnchor(item?: Resource): Anchor {
  const kind =
    item?.format === 'EPUB'
      ? 'chapter'
      : item?.format === 'PDF' || item?.pages.length
        ? 'page'
        : item?.type === 'Experiment'
          ? 'run'
          : item?.format === 'Image' || item?.format === 'Diagram'
            ? 'figure'
            : 'item'
  return {
    kind,
    page: item?.pos || 1,
    revision: item?.revision || 0,
    section: '',
    quote: '',
    before: '',
    after: '',
    start: null,
    end: null,
    label: '',
  }
}
export const byId = <T extends { id: string }>(list: T[], id?: string | null) =>
  list.find((x) => x.id === id)
export const getItem = (w: Workspace, id?: string | null) => byId(w.items, id)
export const isDraft = (r: Resource) => r.authored && ['Markdown', 'LaTeX'].includes(r.format)
export const isCode = (r: Resource) =>
  sources.includes(r.format) && !['Markdown', 'LaTeX', 'Text'].includes(r.format)
export const safeUrl = (value: string) => {
  try {
    const u = new URL(value)
    if (['http:', 'https:'].includes(u.protocol) && !u.username && !u.password) return u.href
  } catch {}
  return ''
}
export const splitList = (s: string) => [
  ...new Set(
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  ),
]
export const isMember = (r: { projects: string[] }, id: string | null) =>
  !id || r.projects.includes(id)
export function showItem(w: Workspace, r: Resource) {
  if (!w.tabs.includes(r.id)) w.tabs.push(r.id)
  w.active = r.id
  w.recent = [r.id, ...w.recent.filter((x) => x !== r.id)].slice(0, 30)
  w.split = null
  if (isDraft(r)) w.draft = r.id
}
export function closeTab(w: Workspace, id: string) {
  const i = w.tabs.indexOf(id)
  w.tabs = w.tabs.filter((t) => t !== id)
  if (w.active === id) {
    w.active = w.split ?? w.tabs[Math.min(i, w.tabs.length - 1)] ?? null
    w.split = null
  } else if (w.split === id) w.split = null
}
export function snapshot(r: Resource, name: string): Version {
  return {
    id: uid(),
    r: r.id,
    date: now(),
    name,
    body: r.body,
    eol: r.eol,
    breaks: r.breaks,
    links: r.links.map((l) => ({ ...l, anchor: { ...l.anchor } })),
  }
}
export function sourceText(r: Resource) {
  if (!r.breaks && r.eol === '\n' && !r.body.includes('\r')) return r.body
  let line = 0
  return r.body.replace(/\r\n?|\n/g, () => {
    const e = r.breaks[line++]
    return e === 'n' ? '\n' : e === 'r' ? '\r' : e === 'l' ? '\r\n' : r.eol
  })
}
export function lineStyle(text: string) {
  const endings = text.match(/\r\n?|\n/g) ?? []
  const eol = endings[0] === '\r\n' ? '\r\n' : endings[0] === '\r' ? '\r' : '\n'
  return {
    eol: eol as Resource['eol'],
    breaks: endings.every((s) => s === eol)
      ? ''
      : endings.map((s) => (s === '\n' ? 'n' : s === '\r' ? 'r' : 'l')).join(''),
  }
}
export const plainPage = (r: Resource, n: number) =>
  r.pages[n - 1]?.map(([kind, v]) => (kind === 'table' ? v.flat().join(' ') : v)).join('\n') ??
  r.index[n - 1] ??
  ''
export const problem = (cause: unknown) =>
  cause instanceof z.ZodError
    ? cause.issues
        .slice(0, 3)
        .map((i) => i.path.join('.') + ' · ' + i.message)
        .join(', ')
    : cause instanceof Error
      ? cause.message
      : String(cause)
