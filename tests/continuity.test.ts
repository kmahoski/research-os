import { expect, it } from 'vitest'
import raw from '../src/domain/example.json'
import { example } from '@/domain/example'
import { citations, citingDocuments } from '@/domain/citations'
import { closeTab, resource, makeAnchor, sourceText, snapshot } from '@/domain/model'
import { migrate, validate } from '@/io/migration'
import { exportZip, fileName } from '@/io/export'
import { unpack, previewZip } from '@/io/archive'
import { resolve } from '@/domain/anchors'
import { find } from '@/domain/search'

it('ignores comments, longer closing fences, literal LaTeX, and an unfinished code section', () => {
  const doc = resource({
    title: 'Draft',
    body: [
      '<!-- [@example] -->',
      '~~~js',
      '[@inExample]',
      '~~~~~',
      '[@visible, Ch. 4]',
      '\x60\x60\x60md',
      '[@incomplete]',
    ].join('\n'),
  })
  const refs = citations(doc, [])
  expect(refs.map((c) => c.key)).toEqual(['visible'])
  expect(refs[0].anchor).toMatchObject({ page: 4, kind: 'chapter' })
  const tex = resource({
    title: 'Test',
    format: 'LaTeX',
    body: [
      '\\verb*|\\cite{one}|',
      '\\cite[p. 2]{two}',
      '\\begin{lstlisting}',
      '\\cite{three}',
    ].join('\n'),
  })
  expect(citations(tex, []).map((c) => c.key)).toEqual(['two'])
})
it('indexes repeated references, renamed keys, and asset links once per citing document', () => {
  const original = resource({ title: 'A Book', key: 'modern', aliases: ['first'] })
  const asset = resource({ title: 'Results', format: 'CSV' })
  const first = resource({ title: 'Discussion', body: '[@modern] and [@first] and [@modern]' })
  const second = resource({ title: 'Results', body: '[@first] [Data](research:' + asset.id + ')' })
  const reverse = citingDocuments([original, asset, first, second])
  expect(reverse.get(original.id)).toEqual([first, second])
  expect(reverse.get(asset.id)).toEqual([second])
})
it('keeps source ending styles, snapshot identities, and note locations in a Studio migration', async () => {
  const old = structuredClone(raw)
  const item = old.items.find((r) => r.id === 'review')!
  const original = 'α\r\none\ntwo\rthree  \r\n[@ellison2026, p. 3]'
  item.body = original
  const entry = old.notes.find((n) => n.r === item.id)!
  entry.quote = 'two\rthree'
  const w = migrate(
    { ...old, versions: [{ id: 'snap', r: item.id, date: '2026-01-01', body: 'Old\r\nText' }] },
    'Test',
    new Map(),
  )
  const doc = w.items.find((r) => r.id === 'review')!
  expect(doc.body).toBe('α\none\ntwo\nthree  \n[@ellison2026, p. 3]')
  expect(sourceText(doc)).toBe(original)
  expect(resolve(doc.body, w.notes.find((n) => n.id === entry.id)!.anchor)).toEqual({
    start: 6,
    end: 15,
  })
  expect(citations(doc, w.items)[0].offset).toBe(doc.body.indexOf('[@'))
  expect(w.versions[0]).toMatchObject({ id: 'snap', r: 'review', body: 'Old\nText', eol: '\r\n' })
  expect(snapshot(doc, 'New')).toMatchObject({ breaks: 'lnrl', eol: '\r\n' })
  const zip = await exportZip({ data: w, files: new Map() })
  const parts = await unpack(zip, 'book')
  const document = [...parts].find(([key]) => key.startsWith('documents/review-'))!
  expect(await document[1].text()).toBe(original)
  expect((await previewZip(zip)).data).toEqual(w)
})
it('uses the retained suffix on long multilingual downloads and the MIME type on untitled image files', () => {
  const title = '線'.repeat(200)
  expect(fileName(resource({ title, format: 'Markdown' }))).toMatch(/\.md$/)
  const name = fileName(resource({ title, format: 'TypeScript', filename: title + '.tsx' }))
  expect(name).toMatch(/\.tsx$/)
  expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(240)
  expect(fileName(resource({ title: 'Figure', format: 'Image', mime: 'image/jpeg' }))).toBe(
    'Figure.jpg',
  )
  expect(fileName(resource({ title: 'Data', format: 'constructor' }))).toBe('Data.txt')
})
it('closing either side of a split focuses the surviving resource and rejects an orphaned split', () => {
  const w = example()
  w.active = 'review'
  w.split = 'ellison2026'
  expect(() => validate({ ...w, active: null }, new Map())).toThrow('Invalid open tabs')
  closeTab(w, 'review')
  expect(w.active).toBe('ellison2026')
  expect(w.split).toBeNull()
  w.split = 'py'
  closeTab(w, 'py')
  expect(w.active).toBe('ellison2026')
  expect(w.split).toBeNull()
})
it('rejects two pinned destinations for one visible citation', () => {
  const w = example()
  const r = w.items[0]
  const doc = w.items.find((v) => v.id === 'review')!
  const token = '[@ellison2026]'
  doc.body = token
  const link = { id: 'first', token, offset: 0, target: r.id, anchor: makeAnchor(r) }
  doc.links = [link, { ...link, id: 'second' }]
  expect(() => validate(w, new Map())).toThrow('Duplicate citation position')
})
it('ranks an exact resource title or key first without returning every note on that item', () => {
  const w = example()
  const r = w.items[0]
  expect(find(w, r.title).hits[0].r?.id).toBe(r.id)
  expect(find(w, r.key).hits[0].r?.id).toBe(r.id)
  expect(find(w, r.title).hits.filter((n) => n.note)).toHaveLength(0)
})
