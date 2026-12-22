import { z } from '../domain/schema'
import {
  blank,
  lineStyle,
  sources,
  recordBase,
  resource,
  workspaceSchema,
  idSchema,
  pagesSchema,
  makeAnchor,
  themeSchema,
  splitList,
  byId,
  safeUrl,
  type Workspace,
  type AttachmentMap,
  type Resource,
} from '../domain/model'

const text = z.string().default('')
const n = z.number().int().positive()
const legacy = z.object({
  items: z.array(
    z.object({
      id: idSchema,
      title: z.string(),
      type: z.string(),
      format: z.string(),
      body: text,
      project: z.array(z.string()),
      tags: text,
      related: z.array(idSchema).default([]),
      author: text,
      year: z.union([z.string(), z.number()]).transform(String).default(''),
      key: text,
      pos: n.default(1),
      count: n.optional(),
      pages: pagesSchema.default([]),
      marks: z.array(n).default([]),
      short: text,
      venue: text,
      doi: text,
      url: text,
      fav: z.boolean().default(false),
      attached: z.boolean().default(false),
      mime: text,
      filename: text,
      updated: text,
    }),
  ),
  notes: z.array(
    z.object({
      id: idSchema,
      r: idSchema.nullish(),
      p: n,
      quote: text,
      text,
      section: text,
      color: z.number().int().min(0).max(4),
      updated: text,
    }),
  ),
  versions: z.array(z.object({ id: idSchema, r: idSchema, body: z.string(), date: z.string() })),
  projects: z.array(z.string()),
  active: idSchema.nullable(),
  tabs: z.array(idSchema),
  draft: idSchema.nullable(),
  recent: z.array(idSchema),
  theme: themeSchema,
  rev: z.number().int().nonnegative(),
})

export function migrate(
  raw: unknown,
  name: string,
  files: AttachmentMap,
  example = false,
): Workspace {
  const input = legacy.parse(raw)
  const w = blank(name)
  const { active, tabs, draft, recent, theme, rev } = input
  Object.assign(w, { active, tabs, draft, recent, theme, rev, example })
  w.projects = input.projects.map((name, i) => ({
    ...recordBase(),
    name,
    id: 'project-' + (i + 1),
  }))
  for (const x of input.items) {
    const {
      id,
      title,
      type,
      format,
      body,
      related,
      author,
      year,
      key,
      pos,
      pages,
      marks,
      short,
      venue,
      doi,
      url,
      fav,
      attached,
      mime,
      filename,
    } = x
    const date = x.updated || new Date().toISOString()
    const r = resource({
      id,
      title,
      type,
      format,
      // CodeMirror positions always count a line break as one character.
      body: sources.includes(format) ? body.replace(/\r\n?/g, '\n') : body,
      related,
      author,
      year,
      key,
      pos,
      pages,
      marks,
      short,
      venue,
      doi,
      url,
      fav,
      attached,
      mime,
      filename,
      updated: date,
      created: date,
      size: files.get(id)?.size || 0,
      tags: splitList(x.tags),
      count: x.count ?? (pages.length || 1),
      authored: type === 'Document' || type === 'Code',
      reference: Boolean(
        author || year || venue || doi || ['Paper', 'Book', 'Web Reference'].includes(type),
      ),
      projects: x.project.map((p) => {
        const project = w.projects.find((v) => v.name === p)
        if (!project) throw new Error('Missing project ' + p)
        return project.id
      }),
      mode:
        format === 'CSV'
          ? 'Table'
          : type === 'Article' || type === 'Experiment'
            ? 'Preview'
            : 'Source',
      sample:
        example ||
        venue.startsWith('Research OS · Sample') ||
        (id === 'reading2026' && author === 'Research OS Demo'),
      ...lineStyle(body),
    })
    w.items.push(r)
  }
  w.notes = input.notes.map((x) => {
    const item = byId(w.items, x.r)
    const anchor = makeAnchor(item)
    if (anchor.kind === 'item' && x.quote) anchor.kind = 'text'
    return {
      ...recordBase(x.updated || undefined),
      id: x.id,
      target: x.r ?? null,
      text: x.text,
      color: x.color,
      projects: [],
      anchor: {
        ...anchor,
        page: x.p,
        quote: item && sources.includes(item.format) ? x.quote.replace(/\r\n?/g, '\n') : x.quote,
        section: x.section,
      },
    }
  })
  w.versions = input.versions.map((x) => ({
    ...x,
    ...lineStyle(x.body),
    body: x.body.replace(/\r\n?/g, '\n'),
    name: 'Studio Snapshot',
    links: [],
  }))
  return w
}

function unique(values: string[], label: string) {
  if (new Set(values).size !== values.length) throw new Error('Duplicate ' + label)
}
export function validate(raw: unknown, files: AttachmentMap) {
  const w = workspaceSchema.parse(raw)
  const warnings: string[] = []
  const all = new Map(w.items.map((r) => [r.id, r]))
  const projectIds = new Set(w.projects.map((p) => p.id))
  const attached = new Set<string>()
  function checkItem(id: string): Resource {
    const r = all.get(id)
    if (!r) throw new Error('Missing resource ' + id)
    return r
  }
  function checkProjects(ids: string[]) {
    unique(ids, 'project membership')
    for (const id of ids) if (!projectIds.has(id)) throw new Error('Missing project ' + id)
  }
  for (const group of [w.items, w.projects, w.notes, w.versions])
    unique(
      group.map((x) => x.id),
      'record ID',
    )
  unique(
    w.projects.map((p) => p.name.toLowerCase()),
    'project name',
  )
  unique(
    w.items.flatMap((r) => [r.key, ...r.aliases].filter(Boolean)),
    'citation key or alias',
  )
  unique(w.tabs, 'tab')
  if (w.project) checkProjects([w.project])
  for (const id of [...w.tabs, ...w.recent, w.active, w.draft, w.split]) if (id) checkItem(id)
  if (
    (w.active && !w.tabs.includes(w.active)) ||
    (w.split && (!w.active || !w.tabs.includes(w.split) || w.split === w.active))
  )
    throw new Error('Invalid open tabs')
  for (const r of w.items) {
    checkProjects(r.projects)
    unique(r.related, 'relationship')
    r.related.forEach(checkItem)
    if (r.related.includes(r.id)) throw new Error('A resource cannot be related to itself')
    if (
      r.pos > r.count ||
      r.marks.some((m) => m > r.count) ||
      (r.pages.length && r.count !== r.pages.length)
    )
      throw new Error('Invalid page for ' + r.title)
    if (r.url && !safeUrl(r.url)) warnings.push('Unsafe link disabled for ' + r.title)
    if (r.attached) {
      const file = files.get(r.id)
      if (!file || !file.size || file.size !== r.size)
        throw new Error('Missing or incomplete attachment for ' + r.title)
      attached.add(r.id)
    }
  }
  for (const id of files.keys())
    if (!attached.has(id)) throw new Error('Unexpected attachment ' + id)
  for (const n of w.notes) {
    checkProjects(n.projects)
    if (n.target && n.anchor.page > checkItem(n.target).count)
      throw new Error('Invalid note location ' + n.id)
  }
  for (const v of w.versions) checkItem(v.r)
  for (const r of [...w.items, ...w.versions]) {
    unique(
      r.links.map((l) => l.id),
      'citation link',
    )
    const offsets = new Set<number>()
    for (const link of r.links) {
      if (offsets.has(link.offset)) throw new Error('Duplicate citation position')
      offsets.add(link.offset)
      if (
        link.anchor.page > checkItem(link.target).count ||
        !link.token ||
        !r.body.startsWith(link.token, link.offset)
      )
        throw new Error('Invalid citation link ' + link.id)
    }
  }
  return { data: w, files, warnings }
}
export function decodeWorkspace(raw: unknown, name: string, files: AttachmentMap) {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid workspace.json')
  if ('schemaVersion' in raw || 'version' in raw) {
    if (!('schemaVersion' in raw) || raw.schemaVersion !== 2)
      throw new Error('Unsupported workspace version')
    return { ...validate(raw, files), legacy: false }
  }
  return { ...validate(migrate(raw, name, files), files), legacy: true }
}
