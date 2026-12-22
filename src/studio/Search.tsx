import { countLabel } from '@/ui/labels'
import { useMemo, useRef, useState } from 'react'
import {
  NotePencil,
  MagnifyingGlass,
  ArrowElbowDownLeft,
  WarningCircle,
} from '@phosphor-icons/react'
import { useStudio } from './context'
import { Dialog, Empty, Kind } from '@/ui/primitives'
import { find, type Result } from '@/domain/search'
import { getItem, problem } from '@/domain/model'
import { indexPdf } from '@/io/pdf'
import { attachment } from '@/storage/library'

function Match({ value, query }: { value: string; query: string }) {
  const term = query.trim()
  const start = value.toLocaleLowerCase().indexOf(term.toLocaleLowerCase())
  if (!term || start < 0) return value
  const stop = start + term.length
  return (
    <>
      {value.slice(0, start)}
      <mark>{value.slice(start, stop)}</mark>
      {value.slice(stop)}
    </>
  )
}

export function Search({ pair = false }: { pair?: boolean }) {
  const { w, open, show, split, session, edit } = useStudio()
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const [limit, setLimit] = useState(60)
  const [progress, setProgress] = useState('')
  const results = useRef<HTMLDivElement>(null)
  const { hits, coverage } = useMemo(() => find(w, query, pair), [w, query, pair])
  const unindexed = coverage.filter((v) => v.format === 'PDF' && !v.index.length)
  async function indexFiles() {
    setProgress('Indexing locally…')
    try {
      for (const r of unindexed) {
        const { index } = await indexPdf(await attachment(session.key, r.id))
        edit((d) => {
          getItem(d, r.id)!.index = index
        })
      }
      setProgress('')
    } catch (e) {
      setProgress(problem(e))
    }
  }
  function choose(h: Result) {
    if (pair && h.r) split(w.active!, h.r.id)
    else if (h.r) open(h.r.id, h.anchor)
    else if (h.note) show({ name: 'Note', id: h.note.id })
  }
  return (
    <Dialog title={pair ? 'Open Side by Side' : 'Search Workspace'} wide>
      <div className="stack command-search">
        <div className="search-input">
          <MagnifyingGlass size={20} />
          <input
            type="search"
            data-autofocus
            aria-label="Search Workspace"
            autoComplete="off"
            aria-controls="search-results"
            aria-describedby="result-feedback"
            placeholder="Search all projects, authors, tags, notes and text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setIndex(0)
              setLimit(60)
              if (results.current) results.current.scrollTop = 0
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                show(null)
                return
              }
              if (e.key === 'Enter' && hits[index]) {
                e.preventDefault()
                choose(hits[index])
              }
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                if (e.key === 'ArrowDown' && index + 1 === limit && limit < hits.length)
                  setLimit(limit + 60)
                const i = Math.max(
                  0,
                  Math.min(index + (e.key === 'ArrowDown' ? 1 : -1), hits.length - 1, limit),
                )
                requestAnimationFrame(() =>
                  document.getElementById('search-' + i)?.scrollIntoView({ block: 'nearest' }),
                )
                setIndex(i)
              }
            }}
          />
        </div>
        <div className="search-summary">
          <span>
            {query.trim()
              ? countLabel(hits.length, 'match', 'matches')
              : pair
                ? 'Available resources'
                : 'Across all projects'}
          </span>
          <span className="search-keys">
            <kbd>↑</kbd>
            <kbd>↓</kbd> Navigate <kbd>↵</kbd> Open
          </span>
        </div>
        <span id="result-feedback" className="sr-only" role="status">
          {hits[index]
            ? index + 1 + ' of ' + hits.length + ' · ' + hits[index].label
            : 'No matches'}
        </span>
        <div className="search-results" id="search-results" ref={results}>
          {hits.slice(0, limit).map((hit, i) => (
            <button
              className="result"
              id={'search-' + i}
              key={hit.note ? 'note-' + hit.note.id : 'item-' + hit.r?.id}
              onFocus={() => setIndex(i)}
              aria-current={i === index}
              onClick={() => choose(hit)}
            >
              <span className="result-icon">
                {hit.note ? <NotePencil /> : hit.r && <Kind r={hit.r} />}
              </span>
              <span className="grow truncate">
                <Match value={hit.label} query={query} />
                <small className="truncate">
                  <Match value={hit.detail} query={query} />
                </small>
              </span>
              {i === index && <ArrowElbowDownLeft size={16} />}
            </button>
          ))}
          {!hits.length && (
            <Empty title="No Matches">
              <p>Try another title, author, key, or phrase.</p>
            </Empty>
          )}
          {hits.length > limit && (
            <button className="text-action" onClick={() => setLimit(limit + 60)}>
              More Results
            </button>
          )}
        </div>
        {!!coverage.length && (
          <small className="coverage">
            <WarningCircle size={15} /> Text search is limited for{' '}
            {countLabel(coverage.length, 'attachment')}. Titles and notes are still searchable.
          </small>
        )}
        {unindexed.length > 0 && (
          <button
            className="secondary"
            onClick={indexFiles}
            disabled={progress.startsWith('Indexing')}
          >
            Index {countLabel(unindexed.length, 'Local PDF')}
          </button>
        )}
        {progress && <span role="status">{progress}</span>}
      </div>
    </Dialog>
  )
}
