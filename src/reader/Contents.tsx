import { useMemo, useState } from 'react'
import { BookmarkSimple, Note } from '@phosphor-icons/react'
import { makeAnchor, plainPage, type Resource } from '@/domain/model'
import { useStudio } from '@/studio/context'
import { Dialog, Empty } from '@/ui/primitives'

export function Contents({ r, bookmarks = false }: { r: Resource; bookmarks?: boolean }) {
  const { w, open } = useStudio()
  const [query, setQuery] = useState('')
  const [marked, filter] = useState(bookmarks)
  const [limit, more] = useState(100)
  const label = r.format === 'EPUB' ? 'Chapter' : 'Page'
  const counts = useMemo(() => {
    const result = new Map<number, number>()
    for (const n of w.notes)
      if (n.target === r.id && !n.archived)
        result.set(n.anchor.page, (result.get(n.anchor.page) || 0) + 1)
    return result
  }, [w.notes, r.id])
  const pages = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    const marks = new Set(r.marks)
    const results = []
    for (let page = 1; page <= r.count; page++) {
      if (marked && !marks.has(page)) continue
      const title = r.pages[page - 1]?.find(([kind]) => kind === 'h')?.[1]
      const text = plainPage(r, page)
      const name = typeof title === 'string' ? title : text.trim().split('\n', 1)[0].slice(0, 95)
      if (
        !term ||
        (label + ' ' + page).toLowerCase().includes(term) ||
        text.toLocaleLowerCase().includes(term)
      )
        results.push({ page, name, starred: marks.has(page) })
    }
    return results
  }, [r, marked, query, label])
  return (
    <Dialog title={bookmarks ? 'Bookmarks' : 'Contents'}>
      <div className="stack">
        <div className="row wrap contents-filter">
          <input
            type="search"
            className="grow"
            aria-label="Find a page"
            data-autofocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={'Find a ' + label.toLowerCase() + ' or phrase'}
          />
          <button className="secondary" aria-pressed={marked} onClick={() => filter(!marked)}>
            <BookmarkSimple weight={marked ? 'fill' : 'regular'} /> Bookmarks
          </button>
        </div>
        <div className="contents-list">
          {pages.slice(0, limit).map(({ page, name, starred }) => (
            <button
              className="result"
              key={page}
              aria-current={page === r.pos ? 'page' : undefined}
              onClick={() => open(r.id, { ...makeAnchor(r), page })}
            >
              <span className="page-index">
                {label} {page}
              </span>
              <span className="grow truncate">{name}</span>
              {starred && (
                <span aria-label="Bookmarked" role="img">
                  <BookmarkSimple weight="fill" size={15} />
                </span>
              )}
              {counts.has(page) && (
                <small>
                  <Note size={14} /> {counts.get(page)}
                </small>
              )}
            </button>
          ))}
          {pages.length > limit && (
            <button className="result text-action" onClick={() => more(limit + 100)}>
              Show More
            </button>
          )}
          {!pages.length && (
            <Empty title={marked ? 'No Matching Bookmarks' : 'No Pages Found'}>
              <p>
                {marked
                  ? 'Bookmark a page from the reader toolbar.'
                  : 'Try a page number or another phrase.'}
              </p>
            </Empty>
          )}
        </div>
      </div>
    </Dialog>
  )
}
