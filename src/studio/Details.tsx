import {
  Star,
  Archive,
  PencilSimple,
  DownloadSimple,
  ArrowUpRight,
  Copy,
  LinkBreak,
  ArrowCounterClockwise,
  LinkSimple,
} from '@phosphor-icons/react'
import { useStudio } from './context'
import { isMember, safeUrl, type Resource, getItem } from '@/domain/model'
import { useMemo, useState } from 'react'
import { citingDocuments } from '@/domain/citations'
import { Kind, Action } from '@/ui/primitives'

export function Details({ r }: { r: Resource }) {
  const { w, patch, show, open, notify } = useStudio()
  const citations = useMemo(() => citingDocuments(w.items), [w.items])
  const other = citations.get(r.id) ?? []
  return (
    <div className="inspector-content stack details">
      <div>
        <div className="row wrap muted">
          <Kind r={r} />
          {r.type} · {r.format}
        </div>
        <h2>{r.title}</h2>
        {r.sample && <small>Fictional teaching example</small>}
      </div>
      <div className="row wrap">
        <button className="secondary" onClick={() => show({ name: 'Resource', item: r.id })}>
          <PencilSimple />
          Edit Details
        </button>
        <button
          className="secondary"
          aria-label={r.fav ? 'Remove Favorite' : 'Favorite'}
          aria-pressed={r.fav}
          onClick={() => patch(r.id, { fav: !r.fav })}
        >
          <Star weight={r.fav ? 'fill' : 'regular'} />
        </button>
      </div>
      <dl>
        {[
          ['Authors', r.author],
          ['Year', r.year],
          ['Venue', r.venue],
          ['DOI', r.doi],
          ['Citation Key', r.key],
          ['Tags', r.tags.join(', ')],
          ['Original', r.filename],
          ['Revision', String(r.revision)],
        ]
          .filter(([, v]) => v)
          .map(([label, v]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {label === 'Citation Key' ? (
                  <div className="row key-value">
                    <code>{v}</code>
                    <Action
                      label="Copy Citation Key"
                      icon={Copy}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(v)
                          notify('Citation key copied')
                        } catch {
                          notify('Select the key to copy it manually.')
                        }
                      }}
                    />
                  </div>
                ) : (
                  v
                )}
              </dd>
            </div>
          ))}
      </dl>
      {safeUrl(r.url) && (
        <a href={safeUrl(r.url)} target="_blank" rel="noreferrer">
          Open External Link <ArrowUpRight />
        </a>
      )}
      <label>
        Reading Status
        <select
          value={r.status}
          onChange={(e) => patch(r.id, { status: e.target.value as Resource['status'] })}
        >
          <option>Unread</option>
          <option>Reading</option>
          <option>Finished</option>
        </select>
      </label>
      <fieldset className="checklist">
        <legend>Projects</legend>
        {w.projects
          .filter((p) => !p.archived)
          .map((p) => (
            <label key={p.id}>
              <input
                type="checkbox"
                checked={isMember(r, p.id)}
                onChange={(e) =>
                  patch(r.id, {
                    projects: e.target.checked
                      ? [...r.projects, p.id]
                      : r.projects.filter((id) => id !== p.id),
                  })
                }
              />
              {p.name}
            </label>
          ))}
        <button className="text-action" onClick={() => show({ name: 'Project', item: r.id })}>
          New Project
        </button>
      </fieldset>
      {other.length > 0 && (
        <div>
          <h3>
            Cited By <small>({other.length})</small>
          </h3>
          {other.map((v) => (
            <button className="result" key={v.id} onClick={() => open(v.id)}>
              <Kind r={v} />
              {v.title}
            </button>
          ))}
        </div>
      )}
      <div className="row wrap detail-actions">
        <button className="secondary" onClick={() => show({ name: 'Export', item: r.id })}>
          <DownloadSimple />
          Export
        </button>
        <button className="secondary" onClick={() => show({ name: 'Archive', item: r.id })}>
          <Archive />
          {r.archived ? 'Restore' : 'Archive'}
        </button>
      </div>
    </div>
  )
}
export function Related({ r }: { r: Resource }) {
  const { w, edit, open } = useStudio()
  const [removed, remember] = useState<{ id: string; outgoing: number; incoming: number }>()
  const linked = new Set([
    ...r.related,
    ...w.items.filter((v) => v.related.includes(r.id)).map((v) => v.id),
  ])
  const available = w.items.filter((v) => !v.archived && !linked.has(v.id) && v.id !== r.id)
  return (
    <div className="inspector-content stack">
      <label>
        Link a Resource
        <select
          value=""
          onChange={(e) => {
            const id = e.target.value
            if (id) {
              edit((d) => {
                getItem(d, r.id)!.related.push(id)
              })
              remember(undefined)
            }
          }}
        >
          <option value="">Choose a resource…</option>
          {available.map((v) => (
            <option key={v.id} value={v.id}>
              {v.title}
            </option>
          ))}
        </select>
      </label>
      {removed && (
        <div className="unlink-feedback row">
          <span role="status">Link removed</span>
          <button
            className="text-action"
            onClick={() => {
              edit((d) => {
                if (removed.outgoing >= 0)
                  getItem(d, r.id)!.related.splice(removed.outgoing, 0, removed.id)
                if (removed.incoming >= 0)
                  getItem(d, removed.id)!.related.splice(removed.incoming, 0, r.id)
              })
              remember(undefined)
            }}
          >
            <ArrowCounterClockwise size={15} />
            Undo
          </button>
        </div>
      )}
      {linked.size > 0 ? (
        <section>
          <h3>
            Linked Resources <small>({linked.size})</small>
          </h3>
          {[...linked].map((id) => {
            const v = getItem(w, id)!
            return (
              <div className="row related-row" key={id}>
                <button className="result grow" onClick={() => open(id)}>
                  <span className="resource-icon">
                    <Kind r={v} />
                  </span>
                  <span className="grow">
                    <strong>{v.title}</strong>
                    <small>
                      {[v.type, v.format, v.archived ? 'Archived' : ''].filter(Boolean).join(' · ')}
                    </small>
                  </span>
                </button>
                <Action
                  label={'Unlink ' + v.title}
                  icon={LinkBreak}
                  onClick={() => {
                    remember({
                      id,
                      outgoing: r.related.indexOf(id),
                      incoming: v.related.indexOf(r.id),
                    })
                    edit((d) => {
                      const a = getItem(d, r.id)!,
                        b = getItem(d, id)!
                      a.related = a.related.filter((x) => x !== id)
                      b.related = b.related.filter((x) => x !== r.id)
                    })
                  }}
                />
              </div>
            )
          })}
        </section>
      ) : (
        <div className="empty">
          <LinkSimple size={25} />
          <h3>No Linked Resources</h3>
          <p>Connect a paper, draft, or dataset using the selector above.</p>
        </div>
      )}
    </div>
  )
}
