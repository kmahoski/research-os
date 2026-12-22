import { EditorState } from '@codemirror/state'
import { expect, it, vi } from 'vitest'
import { limitProblem, recordLimits, resource, sourceLimit } from '@/domain/model'
import { lineCount, wordCount } from '@/domain/counts'
import { countLabel } from '@/ui/labels'
import { Desk } from '@/editor/history'
import { limitSource } from '@/editor/limit'
import { bibtex, parseBib } from '@/io/bibtex'

it('rejects oversize edits in CodeMirror without changing the text or blocking the next edit', () => {
  const report = vi.fn()
  const original = 'x'.repeat(sourceLimit)
  const state = EditorState.create({ doc: original, extensions: [limitSource(report)] })
  const tooLong = state.update({ changes: { from: 0, insert: 'one extra line\n' } })
  expect(tooLong.docChanged).toBe(false)
  expect(tooLong.state.doc).toBe(state.doc)
  expect(report).toHaveBeenCalledOnce()
  const valid = tooLong.state.update({ changes: { from: 0, to: 1, insert: 'a' } })
  expect(valid.docChanged).toBe(true)
  expect(valid.state.doc.length).toBe(sourceLimit)
  expect(valid.state.sliceDoc(0, 2)).toBe('ax')
})

it('retains a full undo and redo step for a large revision', () => {
  const desk = new Desk('synthetic')
  const large = resource({ title: 'Long draft', body: 'a'.repeat(12_000_100) })
  desk.changed(large)
  const after = { ...large, body: large.body + ' [@example]' }
  const before = desk.step(after, 'undo')
  expect(before?.body.length).toBe(large.body.length)
  expect(desk.step(large, 'redo')?.body.endsWith(' [@example]')).toBe(true)
})

it('keeps additional publication fields in BibTeX regardless of input order', () => {
  const { items, warnings } = parseBib(
    '% Example for a student @book{skip,title={Example}}\n' +
      '@inproceedings{márquez, publisher={Teaching Press}, title={Practice}, booktitle={A {Nested} Conference}, year={2026}}',
  )
  expect(warnings).toEqual([])
  expect(items).toHaveLength(1)
  expect(items[0].venue).toBe('A {Nested} Conference')
  const result = parseBib(bibtex([{ ...items[0], venue: 'Updated Conference' }]))
  expect(result.warnings).toEqual([])
  expect(result.items[0].bibFields).toEqual(
    expect.arrayContaining([
      ['booktitle', 'Updated Conference'],
      ['publisher', 'Teaching Press'],
    ]),
  )
})

it('checks incoming references against existing aliases and earlier rows before reaching capacity', () => {
  const ref = resource({ title: 'Existing', key: 'new', aliases: ['first'] })
  const entries =
    '@article{first,title={Alias}}\n@book{book,title={Unique},doi={10.111/ABC}}\n@book{other,title={Again},doi={https://doi.org/10.111/abc}}'
  const result = parseBib(entries, [ref])
  expect(result.items.map((r) => r.key)).toEqual(['book'])
  expect(result.warnings).toEqual([
    'Citation key already used by Existing.',
    'DOI already used by Unique.',
  ])
  const full = parseBib(entries, Array(recordLimits.items).fill(ref))
  expect(full.items).toHaveLength(0)
  expect(full.warnings[0]).toContain('resources')
  expect(limitProblem('versions', recordLimits.versions)).toBe('')
  expect(limitProblem('versions', recordLimits.versions + 1)).toContain('snapshots')
})

it('counts whitespace-separated words, empty lines and trailing newlines consistently', () => {
  expect(wordCount('   \n\t')).toBe(0)
  expect(wordCount('Δοκιμή\u00a0за\n  едно\tтестирање')).toBe(4)
  expect(wordCount('word '.repeat(50_000))).toBe(50_000)
  expect(lineCount('')).toBe(1)
  expect(lineCount('one\n\ntwo\n')).toBe(4)
  expect(countLabel(1, 'file')).toBe('1 file')
  expect(countLabel(0, 'file')).toBe('0 files')
  expect(countLabel(2, 'entry', 'entries')).toBe('2 entries')
})
