import { countLabel } from '@/ui/labels'
import { wordCount } from '@/domain/counts'
import { usePageValue } from './viewMemory'
import {
  ArrowCounterClockwise,
  ArrowRight,
  DownloadSimple,
  FolderPlus,
  FolderOpen,
  FileText,
  Columns,
  BookOpen,
  NotePencil,
  Plus,
  UploadSimple,
} from '@phosphor-icons/react'
import { useStudio } from './context'
import { getItem, byId, colors, isMember, isDraft, type Resource } from '@/domain/model'
import { projectNotes } from '@/domain/search'
import { Empty } from '@/ui/primitives'
import { ResourceHeader, FilterSearch, ResourceRow, Resources, Scope } from './Resources'
import { NotesGrid } from './Notes'
import { Projects } from './Projects'
import { download, notesMarkdown } from '@/io/export'
import { KnowledgeGraph } from './KnowledgeGraph'
import { Assistant } from './Assistant'

export function View() {
  const { route } = useStudio()
  switch (route) {
    case 'Home':
    case 'Studio':
      return <Home />
    case 'Projects':
      return <Projects />
    case 'Notes':
      return <AllNotes />
    case 'Archive':
      return <Archived />
    case 'Knowledge Graph':
      return <KnowledgeGraph />
    case 'AI Assistant':
      return <Assistant />
    default:
      return <Resources key={route} title={route} />
  }
}
function Home() {
  const { w, show, go, open, split } = useStudio()
  const scoped = w.items.filter((r) => !r.archived && isMember(r, w.project))
  const favorites = scoped.filter((r) => r.fav)
  const recent = w.recent
    .map((r) => getItem(w, r))
    .filter((r): r is Resource => !!r && !r.archived && isMember(r, w.project))
  const notes = projectNotes(w, '', 3)
  const reading = recent.find((r) => !r.authored && (r.reference || r.pages.length > 0))
  const draft = recent.find(isDraft)
  const remaining = recent.length
    ? recent.filter((r) => r !== reading && r !== draft).slice(0, 4)
    : scoped.slice(0, 6)
  return (
    <div className="page-body home">
      <div className="page-heading">
        <h1>{w.name}</h1>
        {scoped.length > 0 && (
          <div className="row wrap">
            <button className="secondary" onClick={() => show({ name: 'Files' })}>
              <UploadSimple />
              Import Files
            </button>
            <button
              className="primary"
              onClick={() => show({ name: 'Resource', type: 'Document' })}
            >
              <Plus />
              New Document
            </button>
          </div>
        )}
      </div>
      <div className="filters">
        {w.projects.some((p) => !p.archived) && <Scope />}
        {w.example ? (
          <>
            <span className="muted">Fictional teaching material</span>
            <button className="text-action" onClick={() => show({ name: 'Blank' })}>
              Start Blank
              <ArrowRight />
            </button>
          </>
        ) : (
          <button className="text-action" onClick={() => go('Settings')}>
            Manage Workspaces
            <ArrowRight />
          </button>
        )}
      </div>
      {!scoped.length ? (
        <StartWork />
      ) : (
        <section>
          <div className="block-heading">
            <h2>{recent.length ? 'Resume Work' : 'Project Resources'}</h2>
            {!recent.length && (
              <button className="text-action" onClick={() => go('Library')}>
                Open Library
                <ArrowRight size={15} />
              </button>
            )}
            {reading && draft && (
              <button className="text-action" onClick={() => split(reading.id, draft.id)}>
                <Columns size={16} />
                Open Side by Side
              </button>
            )}
          </div>
          {(reading || draft) && (
            <div className="resume-work">
              {reading && (
                <button className="continue-in" onClick={() => open(reading.id)}>
                  <span>
                    <BookOpen weight="duotone" />
                    Continue Reading <ArrowRight size={17} />
                  </span>
                  <strong>{reading.title}</strong>
                  <small>
                    {[
                      reading.author,
                      reading.count > 1
                        ? (reading.format === 'EPUB' ? 'Chapter ' : 'Page ') +
                          reading.pos +
                          ' of ' +
                          reading.count
                        : reading.format,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </button>
              )}
              {draft && (
                <button className="continue-in writing" onClick={() => open(draft.id)}>
                  <span>
                    <NotePencil weight="duotone" />
                    Continue Writing <ArrowRight size={17} />
                  </span>
                  <strong>{draft.title}</strong>
                  <small>
                    {draft.format} · {countLabel(wordCount(draft.body), 'word')}
                  </small>
                </button>
              )}
            </div>
          )}
          {remaining.length > 0 && <ResourceHeader />}
          {remaining.map((r) => (
            <ResourceRow key={r.id} r={r} />
          ))}
        </section>
      )}
      {notes.length > 0 && (
        <section>
          <div className="block-heading">
            <h2>Recent Notes</h2>
            <button className="text-action" onClick={() => go('Notes')}>
              View All Notes <ArrowRight size={15} />
            </button>
          </div>
          <NotesGrid notes={notes} />
        </section>
      )}
      {favorites.length > 0 && (
        <section>
          <h2>Favorites</h2>
          <ResourceHeader />
          {favorites.map((r) => (
            <ResourceRow key={r.id} r={r} />
          ))}
        </section>
      )}
    </div>
  )
}

function StartWork() {
  const { show, w, go } = useStudio()
  return (
    <section className="start-work">
      <div className="start-import">
        <span className="start-folder">
          <FolderOpen size={36} weight="duotone" />
        </span>
        <h2>{w.project ? 'Add a Source to This Project' : 'Bring in Your First Source'}</h2>
        <p>Drop a PDF, book, document, or dataset here. Your originals stay in this browser.</p>
        <button className="primary" onClick={() => show({ name: 'Files' })}>
          <UploadSimple />
          Import Files
        </button>
      </div>
      <div className="start-actions">
        <button onClick={() => show({ name: 'Resource', type: 'Document' })}>
          <FileText weight="duotone" size={21} />
          <span className="grow">New Document</span>
          <ArrowRight />
        </button>
        <button onClick={() => show({ name: 'Note' })}>
          <NotePencil weight="duotone" size={21} />
          <span className="grow">Standalone Note</span>
          <ArrowRight />
        </button>
        <button onClick={() => show({ name: 'Project' })}>
          <FolderPlus weight="duotone" size={21} />
          <span className="grow">New Project</span>
          <ArrowRight />
        </button>
        {w.project && w.items.some((r) => !r.archived) && (
          <button onClick={() => go('Projects')}>
            <FolderOpen weight="duotone" size={21} />
            <span className="grow">Add Existing Resources</span>
            <ArrowRight />
          </button>
        )}
      </div>
    </section>
  )
}

function AllNotes() {
  const { w, show } = useStudio()
  const [query, setQuery] = usePageValue('query', '')
  const [filter, setFilter] = usePageValue('filter', '')
  const [color, setColor] = usePageValue('color', '')
  const notes = projectNotes(w, query).filter(
    (n) =>
      (!color || n.color === Number(color)) &&
      (!filter ||
        (filter === 'Highlights' && n.anchor.quote) ||
        (filter === 'Standalone' && !n.target) ||
        (filter === 'Commentary' && n.text) ||
        (filter === 'Linked' && n.target)),
  )
  return (
    <div className="page-body">
      <div className="page-heading">
        <h1>Notes</h1>
        <div className="row wrap">
          <button
            className="secondary"
            disabled={!notes.length}
            onClick={() => download(notesMarkdown({ ...w, notes }), 'notes.md')}
          >
            <DownloadSimple />
            Export Notes
          </button>
          <button className="primary" onClick={() => show({ name: 'Note' })}>
            <Plus />
            New Note
          </button>
        </div>
      </div>
      <div className="filters">
        <FilterSearch
          label="Search Notes"
          placeholder="Search notes and passages"
          value={query}
          onChange={setQuery}
        />
        <Scope />
        <select aria-label="Note Type" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All Notes</option>
          <option>Highlights</option>
          <option>Commentary</option>
          <option>Linked</option>
          <option>Standalone</option>
        </select>
        <select
          aria-label="Highlight Color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
        >
          <option value="">All Colors</option>
          {colors.map((c, i) => (
            <option key={i} value={i}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div className="collection-summary">
        <span role="status">{countLabel(notes.length, 'note')}</span>
        {(query || filter || color) && (
          <button
            className="text-action reset-filter"
            onClick={() => {
              setQuery('')
              setFilter('')
              setColor('')
            }}
          >
            Clear Filters
          </button>
        )}
      </div>
      {notes.length ? (
        <NotesGrid notes={notes} />
      ) : (
        <Empty title="No Notes Found">
          <p>Try another filter, or add a standalone note.</p>
          {!(query || filter || color) && (
            <button className="secondary" onClick={() => show({ name: 'Note' })}>
              Add a Note
            </button>
          )}
        </Empty>
      )}
    </div>
  )
}
function Archived() {
  const { w, edit, go } = useStudio()
  const projects = w.projects.filter((p) => p.archived)
  const notes = w.notes.filter((n) => n.archived)
  const items = w.items.filter((r) => r.archived)
  return (
    <div className="page-body">
      <h1>Archive</h1>
      <p className="muted">
        Archived work keeps its original files, project membership, and links.
      </p>
      {projects.map((p) => (
        <div className="work-row" key={p.id}>
          <div className="grow">{p.name}</div>
          <button
            className="secondary"
            onClick={() =>
              edit((d) => {
                byId(d.projects, p.id)!.archived = false
              })
            }
          >
            <ArrowCounterClockwise />
            Restore Project
          </button>
        </div>
      ))}
      {items.length > 0 && <ResourceHeader />}
      {items.map((r) => (
        <ResourceRow key={r.id} r={r} />
      ))}
      <NotesGrid notes={notes} />
      {!projects.length && !notes.length && !items.length && (
        <Empty title="The Archive Is Empty">
          <p>Restore archived resources, projects, and notes here.</p>
          <button className="secondary" onClick={() => go('Library')}>
            Browse Library
            <ArrowRight />
          </button>
        </Empty>
      )}
    </div>
  )
}
