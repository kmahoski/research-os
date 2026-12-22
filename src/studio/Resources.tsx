import { countLabel } from '@/ui/labels'
import { wordCount, lineCount } from '@/domain/counts'
import { useMemo } from 'react'
import { usePageValue } from './viewMemory'
import {
  Archive,
  ArrowCounterClockwise,
  DownloadSimple,
  FileArrowUp,
  PencilSimple,
  Plus,
  Star,
  UploadSimple,
  LinkBreak,
  SlidersHorizontal,
  MagnifyingGlass,
  X,
  CheckCircle,
  Clock,
  SortAscending,
} from '@phosphor-icons/react'
import { type Resource, assetTypes, isMember, byId } from '@/domain/model'
import { matches } from '@/domain/search'
import { citingDocuments } from '@/domain/citations'
import { bibtex, normalizeDoi } from '@/io/bibtex'
import { download } from '@/io/export'
import { useStudio } from './context'
import { Empty, Kind, Action } from '@/ui/primitives'

function choice(values: string[]) {
  return [...new Set(values.filter(Boolean))].sort().map((v) => (
    <option key={v} value={v}>
      {v}
    </option>
  ))
}
export function FilterSearch({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (term: string) => void
  placeholder?: string
}) {
  return (
    <div className="filter-search">
      <MagnifyingGlass size={17} />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder || label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.currentTarget.form) e.preventDefault()
        }}
      />
      {value && (
        <Action
          label="Clear Search"
          icon={X}
          onClick={(e) => {
            onChange('')
            e.currentTarget.parentElement?.querySelector('input')?.focus()
          }}
        />
      )}
    </div>
  )
}

export function Scope() {
  const { w, edit } = useStudio()
  return (
    <select
      aria-label="Filter by Project"
      value={w.project || ''}
      onChange={(e) =>
        edit((d) => {
          d.project = e.target.value || null
        })
      }
    >
      <option value="">All Projects</option>
      {w.projects
        .filter((v) => !v.archived)
        .map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
    </select>
  )
}

export function ResourceHeader({ reference = false }: { reference?: boolean }) {
  return (
    <div className="resource-header" aria-hidden>
      <span>{reference ? 'Reference' : 'Resource'}</span>
      <span>{reference ? 'DOI or Type' : 'Type'}</span>
      <span>{reference ? 'Citations' : 'Progress'}</span>
      <span>Actions</span>
    </div>
  )
}

function Progress({ r }: { r: Resource }) {
  if (r.count > 1) {
    const label = r.format === 'EPUB' ? 'Chapter' : 'Page'
    return (
      <div className="reading-progress">
        <span>
          {label} {r.pos} of {r.count}
        </span>
        <div aria-hidden>
          <span style={{ width: (100 * r.pos) / r.count + '%' }} />
        </div>
      </div>
    )
  }
  if (r.authored) {
    const lines = !['Markdown', 'LaTeX', 'Text'].includes(r.format)
    return (
      <span>
        {lines ? countLabel(lineCount(r.body), 'line') : countLabel(wordCount(r.body), 'word')}
      </span>
    )
  }
  return (
    <span className="resource-status" data-status={r.status}>
      {r.status === 'Finished' ? (
        <CheckCircle size={14} />
      ) : r.status === 'Reading' ? (
        <Clock size={14} />
      ) : (
        <span className="unread" />
      )}
      {r.status}
    </span>
  )
}

export function ResourceRow({
  r,
  reference = false,
  sources = [],
  project = false,
}: {
  r: Resource
  reference?: boolean
  sources?: Resource[]
  project?: boolean
}) {
  const { w, show, open, patch, notify } = useStudio()
  return (
    <div className="resource-line" role="group" aria-label={r.title}>
      <button className="resource-main" onClick={() => open(r.id)}>
        <span className="resource-icon">
          <Kind r={r} size={21} />
        </span>
        <span className="grow">
          <strong>{r.title}</strong>
          <small>
            {[
              r.author,
              r.year,
              reference ? r.venue : r.format,
              reference
                ? r.key
                  ? '@' + r.key
                  : 'Missing key'
                : r.tags
                    .filter((tag) => tag.toLowerCase() !== r.format.toLowerCase())
                    .slice(0, 3)
                    .join(', '),
              r.sample ? 'Example' : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </small>
        </span>
      </button>
      <div className="resource-cell description" title={reference ? r.doi || r.bibType : r.type}>
        {reference ? r.doi || r.bibType : r.type}
      </div>
      <div className="resource-cell">
        {reference ? <span>{sources.length} citing</span> : <Progress r={r} />}
      </div>
      <div className="row row-actions">
        <button
          className="icon-button"
          aria-pressed={r.fav}
          aria-label={r.fav ? 'Remove Favorite' : 'Favorite'}
          title={r.fav ? 'Remove Favorite' : 'Favorite'}
          onClick={() => patch(r.id, { fav: !r.fav })}
        >
          <Star weight={r.fav ? 'fill' : 'regular'} className={r.fav ? 'favorite' : ''} />
        </button>
        <Action
          label="Edit Details"
          icon={PencilSimple}
          onClick={() => show({ name: 'Resource', item: r.id })}
        />
        {project && w.project ? (
          <Action
            label="Remove from Project"
            icon={LinkBreak}
            onClick={() => {
              patch(r.id, { projects: r.projects.filter((id) => id !== w.project) })
              notify('Removed from this project. The library copy and notes are intact.')
            }}
          />
        ) : (
          <Action
            label={r.archived ? 'Restore Resource' : 'Archive Resource'}
            icon={r.archived ? ArrowCounterClockwise : Archive}
            onClick={() => show({ name: 'Archive', item: r.id })}
          />
        )}
      </div>
      {reference && sources.length > 0 && (
        <div className="citing">
          <span>Cited by</span>
          {sources.map((v) => (
            <button key={v.id} onClick={() => open(v.id)}>
              {v.title}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Resources({ title }: { title: string }) {
  const { w, show } = useStudio()
  const [type, setType] = usePageValue('type', ''),
    [tag, setTag] = usePageValue('tag', ''),
    [author, setAuthor] = usePageValue('author', ''),
    [status, setStatus] = usePageValue('status', ''),
    [query, setQuery] = usePageValue('query', '')
  const [sort, setSort] = usePageValue('sort', 'Library Order')
  const [favorites, setFavorites] = usePageValue('favorites', false)
  const [advanced, toggleAdvanced] = usePageValue('advanced', false)
  const [limit, more] = usePageValue('limit', 80)
  const active = [type, tag, author, status].filter(Boolean).length
  const narrowed = !!(active || query || favorites)
  function reset() {
    setType('')
    setTag('')
    setAuthor('')
    setStatus('')
    setQuery('')
    setFavorites(false)
  }
  const reference = title === 'References'
  const library = title === 'Library'
  const all = useMemo(
    () =>
      w.items.filter(
        (r) =>
          !r.archived &&
          (library ||
            (reference
              ? r.reference
              : title === 'Experiments'
                ? r.type === 'Experiment'
                : title === 'Documents'
                  ? r.authored
                  : assetTypes.includes(r.type))),
      ),
    [library, title, reference, w.items],
  )
  const filtered = all.filter(
    (r) =>
      isMember(r, w.project) &&
      (!favorites || r.fav) &&
      (!type || r.type === type) &&
      (!tag || r.tags.includes(tag)) &&
      (!author || r.author === author) &&
      (!status || r.status === status) &&
      matches(r, query),
  )
  if (sort === 'Title') filtered.sort((a, b) => a.title.localeCompare(b.title))
  if (sort === 'Author')
    filtered.sort((a, b) => a.author.localeCompare(b.author) || a.title.localeCompare(b.title))
  if (sort === 'Year')
    filtered.sort((a, b) => b.year.localeCompare(a.year, undefined, { numeric: true }))
  if (sort === 'Recent') filtered.sort((a, b) => b.updated.localeCompare(a.updated))
  const kind = reference
    ? 'Reference'
    : title === 'Experiments'
      ? 'Experiment'
      : title === 'Research Assets'
        ? 'Asset'
        : 'Document'
  const citing = useMemo(() => (reference ? citingDocuments(w.items) : null), [reference, w.items])
  const duplicates = useMemo(() => {
    if (!reference) return []
    const seen = new Set<string>()
    return all.filter((r) => {
      const key = normalizeDoi(r.doi)
      if (!key) return false
      if (seen.has(key)) return true
      seen.add(key)
      return false
    })
  }, [all, reference])
  return (
    <div className="page-body collection">
      <div className="page-heading">
        <h1>{title}</h1>
        <div className="row wrap">
          {reference ? (
            <>
              <button className="secondary" onClick={() => show({ name: 'BibTeX' })}>
                <UploadSimple />
                Import BibTeX
              </button>
              <button
                className="secondary"
                disabled={!filtered.length}
                onClick={() => download(bibtex(filtered), 'references.bib')}
              >
                <DownloadSimple />
                Export BibTeX
              </button>
            </>
          ) : (
            kind !== 'Experiment' && (
              <button
                className={library ? 'primary' : 'secondary'}
                onClick={() => show({ name: 'Files' })}
              >
                <FileArrowUp />
                Import Files
              </button>
            )
          )}
          <button
            className={library ? 'secondary' : 'primary'}
            onClick={() => show({ name: 'Resource', type: library ? 'Web Reference' : kind })}
          >
            <Plus />
            New {library ? 'Web Reference' : kind}
          </button>
        </div>
      </div>
      {duplicates.length > 0 && (
        <p role="alert">
          Duplicate DOI found in {duplicates.map((r) => r.title).join(', ')}. Edit Details to
          resolve.
        </p>
      )}
      <div className="filters collect-filters">
        <FilterSearch
          label={'Search ' + title}
          placeholder={'Search ' + title.toLowerCase()}
          value={query}
          onChange={setQuery}
        />
        <Scope />
        <button
          className="secondary"
          aria-pressed={favorites}
          onClick={() => setFavorites(!favorites)}
          aria-label="Favorites Only"
          title="Favorites Only"
        >
          <Star size={16} weight={favorites ? 'fill' : 'regular'} />
          <span>Favorites</span>
        </button>
        <button
          className="secondary"
          aria-expanded={advanced}
          aria-controls="advanced-filters"
          onClick={() => toggleAdvanced(!advanced)}
        >
          <SlidersHorizontal size={17} />
          Filters{active > 0 ? ' (' + active + ')' : ''}
        </button>
      </div>
      <div className="filters filter-tray" id="advanced-filters" hidden={!advanced}>
        <select aria-label="Filter by Type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All Types</option>
          {choice(all.map((r) => r.type))}
        </select>
        <select aria-label="Filter by Tag" value={tag} onChange={(e) => setTag(e.target.value)}>
          <option value="">All Tags</option>
          {choice(all.flatMap((r) => r.tags))}
        </select>
        {(library || reference) && (
          <select
            aria-label="Filter by Author"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
          >
            <option value="">All Authors</option>
            {choice(all.map((r) => r.author))}
          </select>
        )}
        {library && (
          <select
            aria-label="Reading Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option>Unread</option>
            <option>Reading</option>
            <option>Finished</option>
          </select>
        )}
      </div>
      <div className="collection-summary">
        <span>
          {countLabel(filtered.length, 'item')}
          {w.project ? ' in ' + byId(w.projects, w.project)?.name : ''}
        </span>
        {narrowed && (
          <button className="text-action reset-filter" onClick={reset}>
            Clear Filters <X size={13} />
          </button>
        )}
        <div className="sort-control">
          <SortAscending size={17} />
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            <option>Library Order</option>
            <option>Recent</option>
            <option>Title</option>
            {(library || reference) && (
              <>
                <option>Author</option>
                <option>Year</option>
              </>
            )}
          </select>
        </div>
      </div>
      <div className="resources">
        {filtered.length > 0 && <ResourceHeader reference={reference} />}
        {filtered.slice(0, limit).map((r) => (
          <ResourceRow key={r.id} r={r} reference={reference} sources={citing?.get(r.id)} />
        ))}
      </div>
      {filtered.length > limit && (
        <button className="secondary more-results" onClick={() => more(limit + 80)}>
          Show More · {filtered.length - limit} remaining
        </button>
      )}
      {!filtered.length && (
        <Empty
          title={
            narrowed
              ? 'No Matching Resources'
              : library
                ? 'Your Library Is Empty'
                : 'No ' + title + ' Here Yet'
          }
        >
          <p>
            {narrowed
              ? 'Try a different search or clear the current filters.'
              : 'Add a resource here or select a different project.'}
          </p>
          {narrowed ? (
            <button className="secondary" onClick={reset}>
              Reset Filters
            </button>
          ) : (
            <button
              className="secondary"
              onClick={() => show(library ? { name: 'Files' } : { name: 'Resource', type: kind })}
            >
              {library ? 'Import Local Files' : 'Create ' + kind}
            </button>
          )}
        </Empty>
      )}
    </div>
  )
}
