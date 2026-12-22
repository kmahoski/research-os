import { Fragment } from 'react'
import katex from 'katex'
import { type Resource } from '@/domain/model'
import { Pipeline } from './Figures'
import { Surface } from './Surface'
export function Manuscript({ r }: { r: Resource }) {
  return (
    <article
      className="paper-sheet manuscript"
      style={{ fontSize: 'calc(var(--reading-size) * ' + r.zoom + ')' }}
    >
      <Surface r={r}>
        {r.pos === 1 ? (
          <header className="byline">
            <div className="rubric">
              {r.sample ? 'Sample Manuscript' : r.type}
              {r.year && (
                <>
                  <span>·</span>
                  {r.year}
                </>
              )}
            </div>
            <h1>{r.title}</h1>
            <div className="authors">{r.author}</div>
          </header>
        ) : (
          <div className="running-title">{r.title}</div>
        )}
        {r.pages[r.pos - 1]?.map(([type, value], i) => (
          <Fragment key={i}>
            {type === 'h' && <h2>{value}</h2>}
            {type === 'p' && <p>{value}</p>}
            {type === 'figure' &&
              (value === 'pipeline' ? <Pipeline /> : <figcaption>{value}</figcaption>)}
            {type === 'caption' && <figcaption>{value}</figcaption>}
            {type === 'math' && (
              <div
                className="formula"
                dangerouslySetInnerHTML={{
                  __html: katex.renderToString(value, {
                    displayMode: true,
                    throwOnError: false,
                    trust: false,
                    maxExpand: 500,
                    maxSize: 10,
                  }),
                }}
              />
            )}
            {type === 'table' && (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      {value[0]?.map((cell, i) => (
                        <th key={i}>{cell}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {value.slice(1).map((row, i) => (
                      <tr key={i}>
                        {row.map((c, j) => (
                          <td key={j}>{c}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Fragment>
        ))}
      </Surface>
      <footer>
        {r.sample ? 'Fictional teaching example' : r.venue}
        <span>
          {r.pos} / {r.count}
        </span>
      </footer>
    </article>
  )
}
