import { expect, it } from 'vitest'
import { parseTable } from '@/io/csv'
import { readSource } from '@/io/files'
import { sourceText } from '@/domain/model'

it('preserves quoted, multiline CSV record locations', () => {
  const body = 'id,label\n1,"two\nlines"\n2,"a,b"\n'
  const table = parseTable(body)
  expect(table.rows).toHaveLength(2)
  expect(table.rows[0].cells[1]).toBe('two\nlines')
  expect(body.slice(table.rows[1].from, table.rows[1].to)).toBe('2,"a,b"')
})
it('keeps a UTF-8 BOM, mixed line breaks, whitespace and extensions', async () => {
  const times = '\ufeffone\r\ntwo\nthree\rfour   \r\n'
  const r = await readSource(new File([times], 'data.tsx'), [], null)
  expect(r.filename).toBe('data.tsx')
  expect(r.format).toBe('TypeScript')
  expect(sourceText(r)).toEqual(times)
})
