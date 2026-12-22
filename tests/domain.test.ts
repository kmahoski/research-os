import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { example } from '@/domain/example'
import { capture, resolve } from '@/domain/anchors'
import { citations, bibliography, shiftLinks, insertion } from '@/domain/citations'
import { resource, makeAnchor, byId, safeUrl } from '@/domain/model'
import { graph } from '@/domain/graph'
import { previewZip, pack, safePath } from '@/io/archive'
import { exportZip, matchingBib } from '@/io/export'
import { validate } from '@/io/migration'
import { bibtex, duplicate, parseBib } from '@/io/bibtex'
import { find, projectNotes } from '@/domain/search'
import { htmlText } from '@/io/books'

describe('anchors and references', () => {
  it('uses context on a repeated phrase and never guesses after ambiguous edits', () => {
    const r = resource({
      title: 'Test',
      format: 'Python',
      body: 'alpha\nrepeat\nbeta\nrepeat\ngamma',
    })
    const i = r.body.lastIndexOf('repeat')
    const a = capture(r, r.body, i, i + 6)
    expect(a).toMatchObject({ label: 'line 4', revision: r.revision })
    expect(resolve(r.body, a)?.start).toBe(i)
    expect(resolve('changed\nrepeat\nrepeat\nchanged', a)).toBeNull()
    expect(resolve('single repeat', a)?.start).toBe(7)
    expect(resolve(r.body, { ...a, before: '', after: '' })).toBeNull()
  })
  it('distinguishes multiple identical tokens, aliases and unknown keys', () => {
    const w = example()
    const r = w.items[0]
    const a = { ...makeAnchor(r), page: 3 }
    const { token } = insertion('Markdown', r, a, 'passage', 'comment', 'p. 3')
    const doc = resource({ title: 'Draft', body: token + ' then ' + token + ' [@missing]' })
    doc.links = [
      {
        id: 'two',
        anchor: { ...a, quote: 'second' },
        target: r.id,
        offset: token.length + 6,
        token,
      },
    ]
    doc.links = shiftLinks(doc.links, 0, 0, 4)
    doc.body = 'new ' + doc.body
    r.aliases = [r.key]
    r.key = 'edited'
    const refs = citations(doc, w.items)
    expect(refs.map((c) => c.anchor.quote)).toEqual(['', 'second', ''])
    expect(refs[0].source?.id).toBe(r.id)
    expect(refs[2].source).toBeUndefined()
    expect(bibliography(refs)).toEqual([r])
    expect(matchingBib(w, doc)).toContain('@article{ellison2026')
    expect(shiftLinks(doc.links, doc.links[0].offset + 2, doc.links[0].offset + 3, 1)).toHaveLength(
      0,
    )
    expect(insertion('LaTeX', r, a, '', '', 'p. 3').token).toBe('\\cite[p. 3]{edited}')
  })
  it('ignores fenced, indented, escaped and inline examples', () => {
    const body = [
      '\x60\x60\x60md',
      '[@abc]',
      '\x60\x60\x60',
      '    [@x]',
      '\\[@escaped]',
      '\x60[@abc]\x60',
      '[@real]',
      '~~~',
      '[@unclosed]',
    ].join('\n')
    expect(citations(resource({ body, title: 'Test' }), []).map((r) => r.key)).toEqual(['real'])
    const tex =
      '\\verb|\\cite{example}| % \\cite{ignored}\n\\begin{verbatim}\\cite{ignore}\\end{verbatim}\n\\cite[p. 3]{real}'
    expect(
      citations(resource({ body: tex, title: 'Test', format: 'LaTeX' }), []).map((r) => r.key),
    ).toEqual(['real'])
  })
  it('round trips nested BibTeX and reports collisions and unsupported macros', () => {
    const input =
      '@inproceedings{Müller2026,\n title={An {ABC} for {β}},author="Ana Müller and H. {de la Cruz}", year=2026, booktitle={École},doi={https://doi.org/10.1111/TeSt}, note={nested {a {b}}}}'
    const { items, warnings } = parseBib(input)
    expect(warnings).toEqual([])
    expect(items[0].author).toContain('Müller')
    const second = parseBib(bibtex(items))
    expect(second.items[0].bibFields).toContainEqual(['note', 'nested {a {b}}'])
    expect(second.items[0].title).toBe('An {ABC} for {β}')
    expect(duplicate(items, 'new', 'DOI: 10.1111/test')).toMatch(/DOI/)
    expect(parseBib(input, items).warnings[0]).toMatch(/key/)
    expect(parseBib('@string{a="journal"}').warnings[0]).toMatch(/Unsupported/)
    const batch = parseBib('@book{large,title={' + 'x'.repeat(1001) + '}}\n' + input)
    expect(batch.warnings[0]).toContain('Skipped large')
    expect(batch.items.map((r) => r.key)).toEqual(['Müller2026'])
  })
})
describe('workspace portability', () => {
  it.each(['studio-v1.zip', 'studio-v1-attachment.zip'])(
    'round trips all semantic records and bytes of %s',
    async (path) => {
      const prev = await previewZip(
        new Blob([new Uint8Array(readFileSync('docs/fixtures/' + path))]),
      )
      const next = await previewZip(await exportZip(prev))
      expect(next.legacy).toBe(false)
      expect(next.data).toEqual(prev.data)
      for (const [key, file] of prev.files)
        expect(await next.files.get(key)?.arrayBuffer()).toEqual(await file.arrayBuffer())
    },
  )
  it('rejects traversal, duplicate keys, orphans and invalid locators', async () => {
    for (const name of [
      '../../x',
      '/unsafe',
      'C:/path',
      '..\\note',
      'file/./x',
      'dir//file',
      'bad\0.txt',
    ])
      expect(safePath(name)).toBe(false)
    const zip = await pack(new Map([['ab/cd', new Blob(['test'])]]))
    const raw = new Uint8Array(await zip.arrayBuffer())
    const marker = new TextEncoder().encode('ab/cd')
    for (let i = 0; i < raw.length; i++)
      if (marker.every((v, j) => raw[i + j] === v)) raw.set(new TextEncoder().encode('../cd'), i)
    await expect(previewZip(new Blob([raw]))).rejects.toThrow(/unsafe|path|filename/i)
    const w = example()
    w.items[1].key = w.items[0].key
    expect(() => validate(w, new Map())).toThrow(/citation key/i)
    w.items[1].key = 'review'
    w.notes[0].target = 'absent'
    expect(() => validate(w, new Map())).toThrow(/resource/)
    w.notes[0].target = w.items[0].id
    w.notes[0].anchor.page = 7
    expect(() => validate(w, new Map())).toThrow(/location/)
  })
  it('extracts text without embedded content and disallows unsafe URL schemes', () => {
    expect(
      htmlText('<script>alert()</script><p>One</p><img src="x"><iframe>Abuse</iframe><p>Two</p>'),
    ).toBe('One\nTwo')
    for (const x of [
      'javascript:evil()',
      'data:text/html,evil',
      'file:///abc',
      '//other.site',
      'https://abc@example.org',
    ])
      expect(safeUrl(x)).toBe('')
  })
  it('builds actual note, citation, and membership edges and can search text', () => {
    const w = example()
    expect(graph(w).edges.map((e) => e.verb)).toEqual(
      expect.arrayContaining(['belongs to', 'annotates', 'cites', 'related to']),
    )
    expect(find(w, 'Understanding CSS').hits).toHaveLength(0)
    expect(find(w, 'the pooled vector').hits[0].anchor?.page).toBe(3)
    expect(byId(w.items, 'comparison')?.related).toContain('model')
  })
})

it('scopes linked notes by their source and standalone notes by their own memberships', () => {
  const w = example()
  const first = w.notes[0]
  const attached = byId(w.items, first.target)!
  w.project = w.projects[1].id
  attached.projects = [w.projects[0].id]
  const standalone = {
    ...first,
    id: 'loose',
    target: null,
    projects: [w.project],
    text: 'Забелешка',
  }
  w.notes = [first, standalone]
  expect(projectNotes(w)).toEqual([standalone])
  expect(projectNotes(w, 'забелешка')).toEqual([standalone])
  attached.projects.push(w.project)
  expect(projectNotes(w, 'mara ellison')).toEqual([first])
  expect(projectNotes(w, '', 1)).toEqual([first])
  w.project = null
  expect(projectNotes(w)).toEqual(w.notes)
  first.archived = true
  expect(projectNotes(w)).toEqual([standalone])
})
