import Papa from 'papaparse'

type Row = { cells: string[]; from: number; to: number }
// The parsed cursor marks logical CSV records, including quoted fields with line breaks.
export function parseTable(body: string) {
  const rows: Row[] = [],
    errors: string[] = []
  const bom = body.startsWith('\ufeff') ? 1 : 0
  let from = bom,
    truncated = false
  Papa.parse<string[]>(body, {
    step: ({ data, meta, errors: issues }, parser) => {
      if (rows.length > 2000) {
        parser.abort()
        truncated = true
        return
      }
      const next = meta.cursor + bom
      if (from >= body.length) return
      const to = body[next - 1] === '\n' ? next - 1 : next
      rows.push({ cells: data, from, to })
      from = next
      for (const issue of issues) if (issue.type !== 'Delimiter') errors.push(issue.message)
    },
  })
  return { head: rows.shift()?.cells, rows, errors, truncated }
}
