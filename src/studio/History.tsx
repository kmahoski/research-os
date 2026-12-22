import { countLabel } from '@/ui/labels'
import { useState } from 'react'
import { ArrowCounterClockwise, Archive, ClockCounterClockwise, Plus } from '@phosphor-icons/react'
import { closeTab, getItem, snapshot, lineStyle, limitProblem, type Resource } from '@/domain/model'
import { backlinks } from '@/domain/citations'
import { capture } from '@/domain/anchors'
import { useStudio } from './context'
import { Buttons, Dialog, Empty } from '@/ui/primitives'

export function History({ r }: { r: Resource }) {
  const { w, desk, edit, show, notify } = useStudio()
  const [name, setName] = useState('')
  const [id, pick] = useState('')
  const versions = w.versions.filter((v) => v.r === r.id)
  const chosen = versions.find((v) => v.id === id)
  const limit = limitProblem('versions', w.versions.length + 1)
  if (chosen)
    return (
      <Dialog title="Restore Snapshot" wide>
        <div className="stack">
          <h3>{chosen.name}</h3>
          <pre className="snapshot">{chosen.body}</pre>
          <p>A snapshot of the current source and its citation links will be saved first.</p>
          {limit && <p role="alert">{limit}</p>}
          <Buttons cancel={false}>
            <button className="secondary" onClick={() => pick('')}>
              Back
            </button>
            <button
              className="primary"
              disabled={!!limit}
              onClick={() => {
                desk.changed(r)
                desk.move(r.id, { top: 0, preview: 0, anchor: 0, head: 0 })
                edit((d) => {
                  const target = getItem(d, r.id)!
                  d.versions.unshift(
                    snapshot(target, 'Before restoring ' + chosen.name.slice(0, 90)),
                  )
                  if (chosen.eol) {
                    target.eol = chosen.eol
                    target.breaks = chosen.breaks ?? ''
                  } else if (chosen.body.includes('\r'))
                    Object.assign(target, lineStyle(chosen.body))
                  target.body = chosen.body.replace(/\r\n?/g, '\n')
                  target.links = chosen.links
                })
                show(null)
                notify('Snapshot restored. Previous source saved in Snapshots.')
              }}
            >
              Restore Snapshot
            </button>
          </Buttons>
        </div>
      </Dialog>
    )
  return (
    <Dialog title="Snapshots">
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim() || limit) return
          edit((d) => {
            d.versions.unshift(snapshot(r, name.trim()))
          })
          setName('')
        }}
      >
        <input
          data-autofocus
          aria-label="Snapshot Name"
          placeholder="Snapshot name"
          required
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="primary" disabled={!name.trim() || !!limit}>
          <Plus />
          Save Snapshot
        </button>
      </form>
      {limit && <p role="alert">{limit}</p>}
      {versions.map((v) => (
        <button className="result version" key={v.id} onClick={() => pick(v.id)}>
          <ClockCounterClockwise />
          <span className="grow">
            <strong>{v.name}</strong>
            <br />
            <small>{new Date(v.date).toLocaleString()}</small>
          </span>
          <ArrowCounterClockwise />
        </button>
      ))}
      {!versions.length && (
        <Empty title="No Snapshots Yet">
          <p>Give this revision a name to return to it later.</p>
        </Empty>
      )}
    </Dialog>
  )
}

export function ArchiveItem({ r }: { r: Resource }) {
  const { w, edit, go, show, notify } = useStudio()
  const notes = w.notes.filter((n) => n.target === r.id)
  const incoming = backlinks(w, r.id)
  const action = r.archived ? 'Restore' : 'Archive'
  return (
    <Dialog title={action + ' Resource'}>
      <div className="stack">
        <h3>{r.title}</h3>
        <p>
          {countLabel(notes.length, 'note')} · {countLabel(incoming.length, 'incoming link')} ·{' '}
          {countLabel(r.projects.length, 'project')}
        </p>
        {incoming.length > 0 && <p>{incoming.map((item) => item.title).join(', ')}</p>}
        <p>
          Archiving keeps the original, notes, snapshots and links available in Archive. To remove
          it from one project, change Projects in Details.
        </p>
        <Buttons>
          <button
            className="primary"
            onClick={() => {
              edit((d) => {
                getItem(d, r.id)!.archived = !r.archived
                if (!r.archived) {
                  closeTab(d, r.id)
                  if (d.draft === r.id) d.draft = null
                }
              })
              show(null)
              go(r.archived ? 'Library' : 'Archive')
              notify(r.archived ? 'Resource restored' : 'Resource archived')
            }}
          >
            <Archive />
            {action}
          </button>
        </Buttons>
      </div>
    </Dialog>
  )
}
export function Outline({ r }: { r: Resource }) {
  const { open } = useStudio()
  const headings = [
    ...r.body.matchAll(
      /^(?:#{1,6}\s+(.+)|\\(?:chapter|(?:sub){0,2}section)\*?\{(.+?)\}|(?:export |async |public )*(?:class|function|def|struct|interface)\s+(.+))$/gm,
    ),
  ]
  return (
    <Dialog title="Outline">
      {headings.length ? (
        headings.map((m) => (
          <button
            key={m.index}
            className="result"
            onClick={() =>
              open(r.id, capture(r, r.body, m.index, m.index + m[0].length, '', 'text'))
            }
          >
            {m[1] || m[2] || m[3]}
          </button>
        ))
      ) : (
        <Empty title="No Headings Found">
          <p>Add headings or named functions to navigate long files.</p>
        </Empty>
      )}
    </Dialog>
  )
}
