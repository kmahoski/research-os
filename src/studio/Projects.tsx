import { countLabel } from '@/ui/labels'
import { projectNotes } from '@/domain/search'
import { usePageValue } from './viewMemory'
import { useState } from 'react'
import {
  Archive,
  CheckCircle,
  FolderSimple,
  PencilSimple,
  Plus,
  LinkSimple,
} from '@phosphor-icons/react'
import { getItem, byId, isMember, type Project } from '@/domain/model'
import { useStudio, routes } from './context'
import { Action, Buttons, Dialog, Empty } from '@/ui/primitives'
import { ResourceHeader, ResourceRow } from './Resources'
import { NotesGrid } from './Notes'
import { destinationIcons } from './destinations'

export function ArchiveProject() {
  const { w, modal, show, edit, notify } = useStudio()
  const project = byId(w.projects, modal?.id)
  if (!project) return null
  const count = w.items.filter((r) => isMember(r, project.id)).length
  return (
    <Dialog title="Archive Project">
      <div className="stack">
        <p>
          Archive <strong>{project.name}</strong>?
        </p>
        <p>
          Its {countLabel(count, 'resource')}, notes, and memberships will remain intact. You can
          restore the project from Archive.
        </p>
        <Buttons>
          <button
            className="primary"
            onClick={() => {
              edit((d) => {
                byId(d.projects, project.id)!.archived = true
                if (d.project === project.id) d.project = null
              })
              show(null)
              notify('Project archived. You can restore it from Archive.')
            }}
          >
            <Archive />
            Archive Project
          </button>
        </Buttons>
      </div>
    </Dialog>
  )
}

function ProjectRow({ p, count, tone }: { p: Project; count: number; tone: number }) {
  const { w, show, edit } = useStudio()
  const current = w.project === p.id
  return (
    <div className="project-row" data-current={current}>
      <button
        className={'project-name project-link tone' + tone}
        aria-pressed={current}
        onClick={() =>
          edit((d) => {
            d.project = p.id
          })
        }
      >
        <FolderSimple weight="duotone" size={23} />
        <span className="grow">
          <strong className="truncate" title={p.name}>
            {p.name}
          </strong>
          <small>{countLabel(count, 'resource')}</small>
        </span>
        {current && <CheckCircle size={16} weight="fill" className="selected-project" />}
      </button>
      <Action
        label={'Rename ' + p.name}
        icon={PencilSimple}
        onClick={() => show({ name: 'Project', id: p.id })}
      />
      <Action
        label={'Archive ' + p.name}
        icon={Archive}
        onClick={() => show({ name: 'Archive Project', id: p.id })}
      />
    </div>
  )
}

function ProjectContents() {
  const { w, edit, go, show, notify } = useStudio()
  const p = byId(w.projects, w.project)
  const items = w.items.filter((r) => !r.archived && isMember(r, w.project))
  const other = w.items.filter((r) => !r.archived && !isMember(r, w.project))
  const notes = projectNotes(w)
  const [option, setOption] = useState('')
  const [limit, setLimit] = usePageValue('limit', 80)
  return (
    <section>
      <div className="block-heading">
        <h2>{p?.name || 'All Projects'}</h2>
        {p && (
          <button
            className="text-action"
            onClick={() =>
              edit((d) => {
                d.project = null
              })
            }
          >
            Show All Projects
          </button>
        )}
      </div>
      <nav className="destinations" aria-label="Project Views">
        {routes.slice(1, -1).map((route) => {
          const Glyph = destinationIcons[route]
          return (
            <button key={route} onClick={() => go(route)}>
              <Glyph size={16} />
              {route}
            </button>
          )
        })}
      </nav>
      {p && other.length > 0 && (
        <form
          className="row add-membership"
          onSubmit={(e) => {
            e.preventDefault()
            if (!other.some((r) => r.id === option)) return
            edit((d) => {
              getItem(d, option)!.projects.push(p.id)
            })
            setOption('')
            notify('Added to ' + p.name)
          }}
        >
          <select
            aria-label="Add Existing Resource"
            value={option}
            onChange={(e) => setOption(e.target.value)}
          >
            <option value="">Choose an existing resource…</option>
            {other.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title}
              </option>
            ))}
          </select>
          <button className="secondary" disabled={!option}>
            <LinkSimple />
            Add to Project
          </button>
        </form>
      )}
      <div className="collection-summary" role="status">
        {countLabel(items.length, 'resource')} · {countLabel(notes.length, 'note')}
      </div>
      {items.length > 0 && <ResourceHeader />}
      {items.slice(0, limit).map((v) => (
        <ResourceRow key={v.id} r={v} project />
      ))}
      {items.length > limit && (
        <button className="secondary more-results" onClick={() => setLimit(limit + 80)}>
          Show More Resources
        </button>
      )}
      {notes.length > 0 && (
        <>
          <h3>Notes</h3>
          <NotesGrid notes={notes} />
        </>
      )}
      {p && !items.length && !notes.length && (
        <Empty title="No Resources Yet">
          <p>
            {other.length
              ? 'Add a resource above or import a file.'
              : 'Import a file or start a document to begin.'}
          </p>
          <button className="secondary" onClick={() => show({ name: 'Files' })}>
            Import Files
          </button>
        </Empty>
      )}
    </section>
  )
}

export function Projects() {
  const { w, show } = useStudio()
  const projects = w.projects.filter((p) => !p.archived)
  const counts = new Map<string, number>()
  for (const r of w.items)
    if (!r.archived) for (const id of r.projects) counts.set(id, (counts.get(id) ?? 0) + 1)
  return (
    <div className="page-body projects">
      <div className="page-heading">
        <h1>Projects</h1>
        <button className="primary" onClick={() => show({ name: 'Project' })}>
          <Plus />
          New Project
        </button>
      </div>
      {projects.length ? (
        <div className="project-directory">
          {projects.map((p, i) => (
            <ProjectRow key={p.id} p={p} count={counts.get(p.id) ?? 0} tone={i % 5} />
          ))}
        </div>
      ) : (
        <Empty title="Create Your First Project">
          <p>Group resources and notes without duplicating your files.</p>
        </Empty>
      )}
      <ProjectContents key={w.project} />
    </div>
  )
}
