import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { afterEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { previewZip } from '@/io/archive'
import { byId } from '@/domain/model'
import {
  attachment,
  collect,
  createWorkspace,
  current,
  listWorkspaces,
  readWorkspace,
  removeWorkspace,
} from '@/storage/library'
import { Session } from '@/storage/session'

const input = () =>
  previewZip(new Blob([new Uint8Array(readFileSync('docs/fixtures/studio-v1-attachment.zip'))]))

afterEach(() => {
  vi.restoreAllMocks()
})

it('a draft edit touches only its row and the workspace head, leaving PDF bytes alone', async () => {
  const data = await input()
  const key = await createWorkspace(data)
  const session = new Session(key, await readWorkspace(key))
  const writes: [string, IDBValidKey | undefined][] = []
  const put = IDBObjectStore.prototype.put
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
    this: IDBObjectStore,
    value,
    id,
  ) {
    writes.push([this.name, id])
    return put.call(this, value, id)
  })
  session.edit((w) => {
    byId(w.items, 'review')!.body += 'Δ'
  })
  expect(await session.flush()).toBe(true)
  expect(writes).toEqual([
    ['heads', key],
    ['records', [key, 'items', 'review']],
  ])
  const stored = await attachment(key, 'reading2026')
  expect(await stored.arrayBuffer()).toEqual(await data.files.get('reading2026')!.arrayBuffer())
})

it('rolls back a new workspace after a failed attachment write, including queued records', async () => {
  const bundle = await input()
  const key = await createWorkspace(bundle)
  const before = await listWorkspaces()
  const put = IDBObjectStore.prototype.put
  const writes: string[] = []
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
    this: IDBObjectStore,
    value,
    id,
  ) {
    writes.push(this.name)
    if (this.name === 'files') throw new DOMException('Test limit', 'QuotaExceededError')
    return put.call(this, value, id)
  })
  await expect(createWorkspace(bundle)).rejects.toThrow('Test limit')
  expect(writes).toContain('records')
  expect(writes.at(-1)).toBe('files')
  expect(await current()).toEqual(key)
  expect(await listWorkspaces()).toEqual(before)
  expect(await readWorkspace(key)).toEqual(bundle.data)
})

it('rolls back a failed record save and retries the complete in-memory edit', async () => {
  const bundle = await input()
  const key = await createWorkspace(bundle)
  const session = new Session(key, await readWorkspace(key))
  const put = IDBObjectStore.prototype.put
  const intercepted = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
    this: IDBObjectStore,
    value,
    id,
  ) {
    if (this.name === 'records') throw new DOMException('Test limit', 'QuotaExceededError')
    return put.call(this, value, id)
  })
  session.edit((w) => {
    byId(w.items, 'review')!.body = 'edited'
  })
  expect(await session.flush()).toBe(false)
  expect(session.get().status).toBe('Unsaved')
  expect(await readWorkspace(key)).toEqual(bundle.data)
  intercepted.mockRestore()
  expect(await session.retry()).toBe(true)
  expect(byId((await readWorkspace(key)).items, 'review')?.body).toBe('edited')
})

it('atomically removes one workspace and rolls back all deletes on a synchronous failure', async () => {
  const bundle = await input()
  const original = await createWorkspace(bundle)
  const currentKey = await createWorkspace(bundle)
  const before = await listWorkspaces()
  await expect(removeWorkspace(currentKey, bundle.data.rev)).rejects.toThrow('Switch workspaces')
  await expect(removeWorkspace(original, bundle.data.rev + 1)).rejects.toThrow(
    'changed in another tab',
  )
  const remove = IDBObjectStore.prototype.delete
  const intercepted = vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementation(function (
    this: IDBObjectStore,
    id,
  ) {
    if (this.name === 'files') throw new Error('Interrupted removal')
    return remove.call(this, id)
  })
  await expect(removeWorkspace(original, bundle.data.rev)).rejects.toThrow('Interrupted removal')
  intercepted.mockRestore()
  expect(await listWorkspaces()).toEqual(before)
  expect(await readWorkspace(original)).toEqual(bundle.data)
  expect(await (await attachment(original, 'reading2026')).arrayBuffer()).toEqual(
    await bundle.files.get('reading2026')!.arrayBuffer(),
  )
  await removeWorkspace(original, bundle.data.rev)
  await expect(readWorkspace(original)).rejects.toThrow('no longer available')
  await expect(attachment(original, 'reading2026')).rejects.toThrow('Attachment not found')
  expect(await readWorkspace(currentKey)).toEqual(bundle.data)
  expect(await current()).toBe(currentKey)
  expect(await (await attachment(currentKey, 'reading2026')).arrayBuffer()).toEqual(
    await bundle.files.get('reading2026')!.arrayBuffer(),
  )
})

it('reads byte-backed files and previously stored blobs without rewriting originals', async () => {
  const bundle = await input()
  const id = 'reading2026'
  const file = bundle.files.get(id)!
  const key = await createWorkspace(bundle)
  const db = await openDB('research-os-public', 1)
  try {
    const record = await db.get('files', [key, id])
    expect(record.bytes).toEqual(await file.arrayBuffer())
    const oldFile = new Blob([file], { type: 'application/pdf' })
    await db.put('files', oldFile, [key, id])
    expect((await attachment(key, id)).type).toBe('application/pdf')
    const exported = await collect(key, await readWorkspace(key))
    expect(await exported.files.get(id)!.arrayBuffer()).toEqual(await file.arrayBuffer())
    expect(await db.get('files', [key, id])).toBeInstanceOf(Blob)
  } finally {
    db.close()
  }
})
