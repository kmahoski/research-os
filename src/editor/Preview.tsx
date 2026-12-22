import { htmlText } from '@/io/books'
import { SafeMarkdown } from '@/ui/Markdown'
import { parseTable } from '@/io/csv'
import { useMemo } from 'react'
import { problem, type Resource } from '@/domain/model'
import { citations, bibliography } from '@/domain/citations'
import { capture, resolve } from '@/domain/anchors'
import { useStudio } from '@/studio/context'
import { useScroll } from '@/reader/controls'
import { Surface } from '@/reader/Surface'
import { previewText } from './previewText'
import { Explorer } from '@/reader/Figures'

function HtmlPreview({ source }: { source: string }) {
  const result = useMemo(() => {
    try {
      return { lines: htmlText(source).split('\n') }
    } catch (error) {
      return { error: problem(error) }
    }
  }, [source])
  if (!result.lines)
    return <p role="alert">{result.error} Open Source to view or edit the original HTML.</p>
  return result.lines.map((line, i) => <p key={i}>{line}</p>)
}

export function Preview({ r }: { r: Resource }) {
  const { w, open } = useStudio()
  const { ref } = useScroll(r)
  const cites = useMemo(() => citations(r, w.items), [r, w.items])
  const entries = bibliography(cites)
  const text = useMemo(() => previewText(r, cites), [r, cites])
  return (
    <div className="pane-scroll preview" ref={ref} tabIndex={0} aria-label="Preview">
      {r.format === 'LaTeX' && (
        <p className="tex-limit">
          Partial LaTeX preview · Sections, math and citations. Unsupported commands remain in the
          source.
        </p>
      )}
      <article className="paper-sheet">
        {r.sample && <div className="rubric">Teaching Example</div>}
        <Surface r={r} kind="preview">
          {r.format === 'HTML' ? (
            <HtmlPreview source={r.body} />
          ) : (
            <SafeMarkdown text={text} refs={cites} />
          )}
        </Surface>
        {entries.length > 0 && (
          <section className="references">
            <h2>Bibliography</h2>
            <ol>
              {entries.map((v) => (
                <li key={v.id}>
                  {[v.author, v.year].filter(Boolean).join(' · ')}{' '}
                  <button onClick={() => open(v.id)}>{v.title}</button>
                  {v.venue ? ' · ' + v.venue : ''}
                  {v.doi ? ' · ' + v.doi : ''}
                </li>
              ))}
            </ol>
          </section>
        )}
        {r.sample && r.id === 'comparison' && <Explorer />}
      </article>
    </div>
  )
}

export function CsvTable({ r }: { r: Resource }) {
  const { show, jump } = useStudio()
  const { ref } = useScroll(r)
  const { head, rows, errors, truncated } = useMemo(() => parseTable(r.body), [r.body])
  const anchor = jump?.id === r.id ? jump.anchor : null
  const target = anchor && resolve(r.body, anchor)
  const focus = target
    ? rows.findIndex((row) => row.from <= target.start && row.to >= target.end) + 1
    : 0
  return (
    <div className="pane-scroll table-preview" ref={ref} tabIndex={0} aria-label="CSV Table">
      {errors.map((message, i) => (
        <p role="alert" key={i}>
          {message}
        </p>
      ))}
      {anchor?.quote && !focus && (
        <p role="alert">Row needs review. The original excerpt is preserved.</p>
      )}
      {truncated && <p>Showing the first 2,000 rows. Open Source for the full file.</p>}
      <table>
        <thead>
          <tr>
            <th>Row</th>
            {head?.map((v, i) => (
              <th key={i}>{v}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={i}
              className={focus === i + 1 ? 'active-row' : ''}
              ref={(el) => {
                if (el && focus === i + 1) el.scrollIntoView({ block: 'center' })
              }}
            >
              <th>
                <button
                  className="text-action"
                  aria-label={'Annotate Row ' + (i + 1)}
                  onClick={() => {
                    const anchor = capture(r, r.body, row.from, row.to, '', 'row')
                    show({
                      name: 'Note',
                      item: r.id,
                      anchor: { ...anchor, label: 'row ' + (i + 1) },
                    })
                  }}
                >
                  {i + 1}
                </button>
              </th>
              {row.cells.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
