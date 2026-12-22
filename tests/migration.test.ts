import 'fake-indexeddb/auto'
import { expect, it, describe } from 'vitest'
import { readFileSync } from 'node:fs'
import { previewZip, pack } from '@/io/archive'
import { createWorkspace, readWorkspace, listWorkspaces, collect, current } from '@/storage/library'
import { Session } from '@/storage/session'
import { example } from '@/domain/example'
import { emptyPackage } from '@/domain/model'

const fixture = (name: string) => new Blob([new Uint8Array(readFileSync('docs/fixtures/' + name))])
describe('Studio migration', () => {
  it.each([
    ['studio-v1.zip', 12, 6, 3, 'ellison2026'],
    ['studio-v1-attachment.zip', 13, 7, 4, 'reading2026'],
  ] as const)('isolates %s', async (path, items, notes, tabs, active) => {
    const preview = await previewZip(fixture(path))
    const w = preview.data
    expect(preview.legacy).toBe(true)
    expect(w.items).toHaveLength(items)
    expect(w.notes).toHaveLength(notes)
    expect(w.tabs).toHaveLength(tabs)
    expect(w.active).toBe(active)
    expect(w.projects).toHaveLength(4)
    expect(w.items.find((x) => x.id === 'ellison2026')?.pages).toHaveLength(5)
    expect(w.items.find((x) => x.id === 'ellison2026')?.pages[2][4][0]).toBe('math')
    expect(w.items.find((x) => x.id === 'ellison2026')?.pages[3][2][0]).toBe('table')
    const existing = await listWorkspaces()
    const key = await createWorkspace(preview)
    expect(await listWorkspaces()).toHaveLength(existing.length + 1)
    expect(existing.some((record) => record.id === key)).toBe(false)
    const stored = await readWorkspace(key)
    expect(stored).toEqual(w)
    const result = await collect(key, stored)
    if (items === 13) {
      expect(stored.items[0]).toMatchObject({ pos: 2, marks: [2], count: 2, attached: true })
      expect(stored.notes[0]).toMatchObject({
        id: 'n7',
        color: 3,
        anchor: { page: 2 },
        text: expect.stringContaining('Проверка'),
      })
      expect(stored.versions[0]).toMatchObject({
        id: 'snapshot-1',
        r: 'review',
        date: '2026-12-22T12:00:00.000Z',
      })
      expect(await result.files.get('reading2026')?.arrayBuffer()).toEqual(
        await fixture('reading-test.pdf').arrayBuffer(),
      )
    }
  })
  it('rejects malformed and incomplete ZIPs without touching the current workspace', async () => {
    const before = await current()
    const { data } = await previewZip(fixture('studio-v1-attachment.zip'))
    const zip = (obj: unknown) =>
      pack(new Map([['workspace.json', new Blob([JSON.stringify(obj)])]]))
    await expect(previewZip(await zip(data))).rejects.toThrow(/attachment/)
    await expect(previewZip(await zip({ ...data, schemaVersion: 55 }))).rejects.toThrow(/version/)
    await expect(previewZip(new Blob(['broken']))).rejects.toThrow()
    await expect(
      previewZip(await zip({ ...data, items: [data.items[0], data.items[0]] })),
    ).rejects.toThrow(/Duplicate/)
    await expect(previewZip(await zip({ ...data, tabs: ['unknown'] }))).rejects.toThrow(
      /Missing resource/,
    )
    expect(await current()).toBe(before)
  })
  it('commits revisions and refuses a stale tab without dropping edits', async () => {
    const key = await createWorkspace(emptyPackage(example()))
    const a = new Session(key, await readWorkspace(key))
    const b = new Session(key, await readWorkspace(key))
    a.edit((w) => {
      w.items[1].body = 'first'
    })
    expect(a.get().status).toEqual('Saving')
    expect(await a.flush()).toBe(true)
    expect(a.get().data.items[1].revision).toBe(2)
    expect(a.get().data.items[0].revision).toBe(1)
    b.edit((w) => {
      w.items[1].body = 'second'
    })
    expect(await b.flush()).toBe(false)
    expect(b.get()).toMatchObject({ status: 'Unsaved', conflict: true })
    expect(b.get().data.items[1].body).toBe('second')
    expect((await readWorkspace(key)).items[1].body).toBe('first')
  })
})
