import { openDB, type DBSchema } from 'idb'
import { uid, type Workspace, type Package, type AttachmentMap } from '../domain/model'
import { workspaceSchema } from '../domain/model'
import { validate } from '../io/migration'

export const groups = ['items', 'notes', 'projects', 'versions'] as const
type Group = (typeof groups)[number]
type Row = Workspace[Group][number]
type Key = [string, string]
// Some WebKit stores reject structured-cloned Blob and File objects. Read older
// records as-is and use portable bytes only for newly added originals.
type StoredFile = Blob | { bytes: ArrayBuffer; mime: string }
function originalFile(value: StoredFile): Blob {
  return value instanceof Blob ? value : new Blob([value.bytes], { type: value.mime })
}
type Head = Omit<Workspace, Group> & { order: Record<Group, string[]> }
type Stores = {
  root: { key: string; value: string }
  heads: { key: string; value: Head }
  files: { key: Key; value: StoredFile }
  records: { key: [string, Group, string]; value: Row }
}
interface LibraryDB extends DBSchema, Stores {}
const db = () =>
  openDB<LibraryDB>('research-os-public', 1, {
    upgrade(d) {
      for (const store of ['root', 'heads', 'files', 'records'] as const) d.createObjectStore(store)
    },
  })
function header(w: Workspace): Head {
  const { items, notes, versions, projects, ...meta } = w
  const ids = (group: Row[]) => group.map((v) => v.id)
  return {
    ...meta,
    order: {
      items: ids(items),
      notes: ids(notes),
      versions: ids(versions),
      projects: ids(projects),
    },
  }
}

export class Conflict extends Error {
  constructor() {
    super('This workspace changed in another tab. Both copies are available.')
  }
}
export type Summary = {
  id: string
  name: string
  example: boolean
  items: number
  notes: number
  rev: number
}

export async function listWorkspaces(): Promise<Summary[]> {
  const d = await db()
  try {
    const tx = d.transaction('heads')
    const [heads, ids] = await Promise.all([tx.store.getAll(), tx.store.getAllKeys()])
    return heads.map((h, i) => ({
      id: ids[i],
      name: h.name,
      example: h.example,
      items: h.order.items.length,
      notes: h.order.notes.length,
      rev: h.rev,
    }))
  } finally {
    d.close()
  }
}
export async function current() {
  const d = await db()
  try {
    return await d.get('root', 'active')
  } finally {
    d.close()
  }
}
export async function selectWorkspace(key: string) {
  const d = await db()
  try {
    const tx = d.transaction(['root', 'heads'], 'readwrite')
    if (!(await tx.objectStore('heads').getKey(key)))
      throw new Error('Workspace no longer available')
    await tx.objectStore('root').put(key, 'active')
    await tx.done
  } finally {
    d.close()
  }
}

export async function readWorkspace(key: string) {
  const d = await db()
  try {
    const tx = d.transaction(['heads', 'records'])
    const h = await tx.objectStore('heads').get(key)
    if (!h) throw new Error('Workspace no longer available')
    const { order, ...meta } = h
    const store = tx.objectStore('records')
    const records = await Promise.all(
      groups.map(async (group) => {
        // IDs are ASCII. Fetch a group in one request and retain the user's order.
        const range = IDBKeyRange.bound([key, group, ''], [key, group, '\uffff'])
        const rows = await store.getAll(range)
        const index = new Map(rows.map((row) => [row.id, row]))
        return [group, order[group].map((id) => index.get(id))]
      }),
    )
    return workspaceSchema.parse({ ...meta, ...Object.fromEntries(records) })
  } finally {
    d.close()
  }
}

export async function attachment(key: string, id: string) {
  const d = await db()
  try {
    const file = await d.get('files', [key, id])
    if (!file) throw new Error('Attachment not found')
    return originalFile(file)
  } finally {
    d.close()
  }
}
export async function collect(
  key: string,
  data: Workspace,
  pending: AttachmentMap = new Map(),
): Promise<Package> {
  const files = new Map<string, Blob>()
  const items = data.items.filter((r) => r.attached)
  if (!items.length) return { data, files }
  const d = await db()
  try {
    const tx = d.transaction('files')
    const originals = await Promise.all(
      items.map((r) => pending.get(r.id) ?? tx.store.get([key, r.id])),
    )
    await tx.done
    items.forEach((r, i) => {
      const blob = originals[i]
      if (!blob) throw new Error('Attachment not found for ' + r.title)
      files.set(r.id, originalFile(blob))
    })
    return { data, files }
  } finally {
    d.close()
  }
}

export type Delta = { head: Head; rows: [Group, Row][] }
export function diff(previous: Workspace | undefined, w: Workspace): Delta {
  const rows: Delta['rows'] = []
  for (const group of groups) {
    if (w[group] === previous?.[group]) continue
    const old = new Map<string, Row>(previous?.[group].map((r) => [r.id, r]))
    for (const r of w[group]) if (old.get(r.id) !== r) rows.push([group, r])
  }
  return { head: header(w), rows }
}

export function applyDelta(base: Workspace, { head, rows }: Delta) {
  const { order, ...meta } = head
  const records = groups.map((group) => {
    const byId = new Map<string, Row>(base[group].map((r) => [r.id, r]))
    for (const [type, r] of rows) if (type === group) byId.set(r.id, r)
    return [group, order[group].map((id) => byId.get(id))]
  })
  return workspaceSchema.parse({ ...meta, ...Object.fromEntries(records) })
}

export async function persist(
  key: string,
  previous: Workspace | undefined,
  w: Workspace,
  files: AttachmentMap,
  first = false,
) {
  const delta = diff(previous, w)
  // Finish file reads before opening a transaction so it cannot auto-commit.
  const originals = new Map<string, StoredFile>()
  for (const [id, blob] of files)
    originals.set(id, { bytes: await blob.arrayBuffer(), mime: blob.type })
  const d = await db()
  try {
    const tx = d.transaction(['heads', 'records', 'files', 'root'], 'readwrite', {
      durability: 'strict',
    })
    const heads = tx.objectStore('heads')
    const root = tx.objectStore('root')
    if (first) {
      const existing = await root.get('active')
      if (existing) return existing
    }
    const old = await heads.get(key)
    if (old?.rev !== previous?.rev) throw new Conflict()
    // Queue every write in the same transaction. Do not await work outside IndexedDB here.
    const writes: Promise<unknown>[] = []
    try {
      writes.push(heads.put(delta.head, key))
      for (const [group, row] of delta.rows)
        writes.push(tx.objectStore('records').put(row, [key, group, row.id]))
      for (const [id, file] of originals) writes.push(tx.objectStore('files').put(file, [key, id]))
      if (!previous) writes.push(root.put(key, 'active'))
      await Promise.all([...writes, tx.done])
    } catch (error) {
      try {
        tx.abort()
      } catch {}
      await Promise.allSettled([...writes, tx.done])
      throw error
    }
    return key
  } finally {
    d.close()
  }
}
export async function createWorkspace({ data, files }: Package, first = false) {
  const checked = validate(data, files)
  return persist(uid(), undefined, checked.data, files, first)
}

export async function removeWorkspace(key: string, revision: number) {
  const d = await db()
  try {
    const tx = d.transaction(['root', 'heads', 'records', 'files'], 'readwrite', {
      durability: 'strict',
    })
    if ((await tx.objectStore('root').get('active')) === key)
      throw new Error('Switch workspaces before removing this one.')
    const head = await tx.objectStore('heads').get(key)
    if (head?.rev !== revision) throw new Conflict()
    const writes: Promise<unknown>[] = []
    try {
      writes.push(tx.objectStore('heads').delete(key))
      const records = tx.objectStore('records')
      const files = tx.objectStore('files')
      // Delete the entire key range, including rows missing from a stale order list.
      for (const store of [records, files])
        writes.push(store.delete(IDBKeyRange.bound([key], [key, []])))
      await Promise.all([...writes, tx.done])
    } catch (error) {
      // A synchronous exception while queuing a later delete must roll back the head too.
      try {
        tx.abort()
      } catch {}
      await Promise.allSettled([...writes, tx.done])
      throw error
    }
  } finally {
    d.close()
  }
}
