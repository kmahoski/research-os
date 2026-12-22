import { usePageValue } from './viewMemory'
import { surfaceText } from '@/reader/Surface'
import { SafeMarkdown } from '@/ui/Markdown'
import { useState } from 'react'
import {
  ArrowUpRight,
  ArrowBendDownRight,
  DotsThree,
  Archive,
  ArrowCounterClockwise,
  PencilSimple,
  PushPin,
  Plus,
  Highlighter,
  NotePencil,
  X,
} from '@phosphor-icons/react'
import {
  colors,
  sourceLimit,
  textLimitMessage,
  limitProblem,
  getItem,
  makeAnchor,
  recordBase,
  byId,
  type Note,
  type Resource,
} from '@/domain/model'
import { capture, locator, resolve } from '@/domain/anchors'
import { useStudio } from './context'
import { Action, Buttons, Dialog, Empty, Palette } from '@/ui/primitives'

// Native readonly textareas in WebKit do not extend a selection with
// Shift+Arrow. Keep native caret navigation, but disallow every edit at source.
function protectPassage(field: HTMLTextAreaElement | null) {
  if (!field) return
  const prevent = (event: Event) => event.preventDefault()
  field.addEventListener('beforeinput', prevent)
  return () => field.removeEventListener('beforeinput', prevent)
}

export function NoteForm() {
  const { w, modal, show, edit, select, inspect, notify, route, color, setColor } = useStudio()
  const prev = byId(w.notes, modal!.id)
  const r = getItem(w, modal!.item ?? prev?.target)
  const [anchor, setAnchor] = useState(modal!.anchor ?? prev?.anchor ?? makeAnchor(r))
  const [text, setText] = useState(prev?.text ?? '')
  const [selecting, choose] = useState(false)
  const [available] = useState(() => (r && route === 'Studio' ? surfaceText(r) : ''))
  const [shade, setShade] = useState(prev?.color ?? modal?.color ?? color)
  const [projects, setProjects] = useState(prev?.projects ?? (w.project ? [w.project] : []))
  const highlight = !text.trim() && !!anchor.quote
  const limit =
    text.length > sourceLimit
      ? textLimitMessage
      : prev
        ? ''
        : limitProblem('notes', w.notes.length + 1)
  const location = locator(anchor, false)
  return (
    <Dialog title={prev ? 'Edit Note' : 'Add Note'}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (limit || (!anchor.quote && !text.trim())) return
          const n: Note = {
            ...(prev ?? recordBase()),
            target: r?.id ?? null,
            text,
            anchor,
            color: shade,
            projects: r ? [] : projects,
          }
          edit((d) => {
            if (prev) d.notes[d.notes.findIndex((v) => v.id === n.id)] = n
            else d.notes.unshift(n)
          })
          show(null)
          setColor(shade)
          select(null)
          window.getSelection()?.removeAllRanges()
          if (!prev && route === 'Studio' && r && window.innerWidth >= 1180)
            inspect('Notes', r.id, n.id)
          notify(highlight ? 'Highlight added' : prev ? 'Note updated' : 'Note added')
        }}
      >
        {r ? (
          <div className="note-source source-summary">
            <strong>{r.title}</strong>
            {(location || anchor.section) && (
              <span>
                {[location, location !== anchor.section ? anchor.section : '']
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            )}
          </div>
        ) : (
          <fieldset className="checklist">
            <legend>Projects</legend>
            {w.projects
              .filter((p) => !p.archived)
              .map((p) => (
                <label key={p.id}>
                  <input
                    type="checkbox"
                    checked={projects.includes(p.id)}
                    onChange={(e) =>
                      setProjects(
                        e.target.checked
                          ? [...projects, p.id]
                          : projects.filter((id) => id !== p.id),
                      )
                    }
                  />
                  {p.name}
                </label>
              ))}
          </fieldset>
        )}
        {r && available && (
          <button type="button" className="text-action" onClick={() => choose(!selecting)}>
            {selecting ? 'Hide Source' : anchor.quote ? 'Change Passage' : 'Select Passage'}
          </button>
        )}
        {r && selecting && (
          <label>
            Source Text
            <small>Select the passage with Shift and the arrow keys, or drag to select.</small>
            <textarea
              rows={7}
              aria-label="Source Text"
              ref={protectPassage}
              value={available}
              aria-readonly="true"
              inputMode="none"
              spellCheck={false}
              onChange={(e) => {
                e.currentTarget.value = available
              }}
              onSelect={(e) => {
                const { selectionStart: start, selectionEnd: end } = e.currentTarget
                if (end > start) {
                  const preview = ['Preview', 'Split'].includes(r.mode) && !r.pages.length && r.body
                  const selected = capture(
                    r,
                    available,
                    start,
                    end,
                    '',
                    preview ? 'preview' : undefined,
                  )
                  if (selected.quote) setAnchor(selected)
                }
              }}
            />
          </label>
        )}
        {anchor.quote ? (
          <div className="quote-review">
            <blockquote className={'excerpt c' + shade}>{anchor.quote}</blockquote>
            {r && (
              <button
                type="button"
                className="text-action"
                onClick={() => {
                  setAnchor({ ...anchor, quote: '', before: '', after: '', start: null, end: null })
                  choose(false)
                }}
              >
                Remove Passage
              </button>
            )}
          </div>
        ) : (
          r && (
            <label>
              Locator (optional)
              <input
                placeholder="Section, figure, row or run ID"
                maxLength={200}
                value={anchor.label}
                onChange={(e) => setAnchor({ ...anchor, label: e.target.value })}
              />
            </label>
          )
        )}
        <label>
          Commentary
          <textarea
            value={text}
            data-autofocus
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder={
              r ? 'Write your interpretation in Markdown…' : 'Write a standalone Markdown note…'
            }
          />
        </label>
        <div className="row wrap">
          Highlight Color <Palette value={shade} onChange={setShade} />
        </div>
        {prev && <small>Changing this note leaves inserted draft passages intact.</small>}
        {limit && <p role="alert">{limit}</p>}
        <Buttons>
          <button
            type="submit"
            className="primary"
            disabled={!!limit || (!text.trim() && !anchor.quote)}
          >
            {highlight ? 'Save Highlight' : 'Save Note'}
          </button>
        </Buttons>
      </form>
    </Dialog>
  )
}

export function NoteCard({
  n,
  global = false,
  selected = false,
}: {
  n: Note
  global?: boolean
  selected?: boolean
}) {
  const { w, open, show, selection, edit, notify, review: unresolved } = useStudio()
  const r = getItem(w, n.target)
  const [more, setMore] = useState(false)
  const a = n.anchor
  const scope = locator(a, false)
  const point = [scope, scope !== a.section ? a.section : ''].filter(Boolean).join(' · ')
  const place = point || (!r ? 'Standalone' : r.type)
  const review =
    unresolved.has(n.id) ||
    !!(r && a.quote && ['text', 'row', 'code', 'run'].includes(a.kind) && !resolve(r.body, a))
  const attach = !!(r && selection?.id === r.id && selection.anchor.quote)
  return (
    <article
      className={'note-card c' + n.color}
      id={'note-' + n.id}
      aria-current={selected || undefined}
      aria-label={place + ' · ' + colors[n.color]}
    >
      <div className="note-top">
        <button
          className="note-locator"
          disabled={!r}
          onClick={() => r && open(r.id, a)}
          title={r ? 'Open source at ' + place : place}
        >
          <span aria-hidden className="note-dot" />
          <span className="truncate">{place}</span>
        </button>
        <Action
          icon={PencilSimple}
          label="Edit Note"
          onClick={() => show({ name: 'Note', id: n.id })}
        />
        <button
          className="icon-button note-more"
          aria-expanded={more}
          aria-label="Note Actions"
          onClick={() => setMore(!more)}
        >
          <DotsThree size={18} weight="bold" />
        </button>
      </div>
      {global && r && (
        <button className="note-parent" onClick={() => open(r.id, a)}>
          {r.title}
          <ArrowUpRight size={14} />
        </button>
      )}
      {a.quote && !r && <blockquote className="excerpt">{a.quote}</blockquote>}
      {a.quote && r && (
        <button
          className="quoted"
          onClick={() => r && open(r.id, a)}
          title={'Go to passage · ' + place}
        >
          <blockquote className="excerpt">{a.quote}</blockquote>
        </button>
      )}
      {n.text && (
        <div className="commentary">
          <SafeMarkdown text={n.text} />
        </div>
      )}
      {review && <p className="review">Needs review · Select a new passage to reattach.</p>}
      <div className="note-footer">
        {!n.archived && (
          <button className="text-action" onClick={() => show({ name: 'Insert', id: n.id })}>
            <ArrowBendDownRight size={16} weight="bold" />
            Insert in Draft
          </button>
        )}
        {r && <Action label="Go to Source" icon={ArrowUpRight} onClick={() => open(r.id, a)} />}
      </div>
      {more && (
        <div className="note-options">
          {r && a.quote && (
            <button
              onClick={() => {
                if (!attach) {
                  notify('Select a replacement passage in this source first.')
                  return
                }
                edit((d) => {
                  byId(d.notes, n.id)!.anchor = selection!.anchor
                })
                notify('Passage reattached')
                setMore(false)
              }}
            >
              <PushPin />
              Reattach Selection
            </button>
          )}
          <button
            onClick={() => {
              edit((d) => {
                byId(d.notes, n.id)!.archived = !n.archived
              })
              setMore(false)
              notify(n.archived ? 'Note restored' : 'Note archived')
            }}
          >
            {n.archived ? <ArrowCounterClockwise /> : <Archive />}
            {n.archived ? 'Restore Note' : 'Archive Note'}
          </button>
        </div>
      )}
    </article>
  )
}

export function ItemNotes({ r, requested }: { r: Resource; requested?: string }) {
  const { w, show, selection } = useStudio()
  const [filter, setFilter] = useState('All Pages')
  const [limit, showMore] = useState(48)
  const notes = w.notes.filter((n) => n.target === r.id && !n.archived)
  // A passage may refer to a card beyond the first batch. Reveal it first
  // without changing the stored order or mounting every note on the paper.
  const current =
    filter === 'All Pages' && requested ? notes.findIndex((n) => n.id === requested) : -1
  if (current > 0) notes.unshift(...notes.splice(current, 1))
  const visible = notes.filter((n) =>
    filter === 'This Page'
      ? n.anchor.page === r.pos
      : filter === 'Highlights'
        ? n.anchor.quote
        : filter === 'Commentary'
          ? n.text
          : true,
  )
  return (
    <>
      <div className="inspector-tools">
        <select
          aria-label="Filter Notes"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option>All Pages</option>
          <option>This Page</option>
          <option>Highlights</option>
          <option>Commentary</option>
        </select>
        <Action
          label="New Note"
          icon={Plus}
          onClick={() =>
            show({
              name: 'Note',
              item: r.id,
              anchor: selection?.id === r.id ? selection.anchor : undefined,
            })
          }
        />
      </div>
      <div className="note-list">
        {visible.slice(0, limit).map((n) => (
          <NoteCard n={n} key={n.id} selected={current >= 0 && n.id === requested} />
        ))}
        {visible.length > limit && (
          <button className="secondary" onClick={() => showMore(limit + 48)}>
            Show More Notes · {visible.length - limit} remaining
          </button>
        )}
        {!visible.length && (
          <Empty title="No Notes Here">
            <p>Select text to highlight it or add a note to the whole resource.</p>
            <button className="secondary" onClick={() => show({ name: 'Note', item: r.id })}>
              Add Note
            </button>
          </Empty>
        )}
      </div>
    </>
  )
}

export function SelectionTools({ r }: { r: Resource }) {
  const { selection, show, edit, select, color, setColor, notify, inspector, inspect, w } =
    useStudio()
  if (selection?.id !== r.id) return null
  const { anchor } = selection
  return (
    <div className="selection-tools" onMouseDown={(e) => e.preventDefault()}>
      <Palette value={color} onChange={setColor} />
      <button
        onClick={() => {
          const problem = limitProblem('notes', w.notes.length + 1)
          if (problem) return notify(problem)
          const base = recordBase()
          edit((d) => {
            d.notes.unshift({
              ...base,
              target: r.id,
              anchor,
              text: '',
              color,
              projects: [],
            })
          })
          select(null)
          window.getSelection()?.removeAllRanges()
          if (inspector === 'Notes') inspect('Notes', r.id, base.id)
          notify('Highlight added')
        }}
      >
        <Highlighter />
        Highlight
      </button>
      <button className="primary" onClick={() => show({ name: 'Note', item: r.id, anchor, color })}>
        <NotePencil />
        Add Note
      </button>
      <Action
        icon={X}
        label="Clear Selection"
        onClick={() => {
          select(null)
          window.getSelection()?.removeAllRanges()
        }}
      />
    </div>
  )
}

export function NotesGrid({ notes }: { notes: Note[] }) {
  const [limit, show] = usePageValue('noteLimit', 48)
  return (
    <>
      {notes.length > 0 && (
        <div className="all-notes">
          {notes.slice(0, limit).map((n) => (
            <NoteCard n={n} key={n.id} global />
          ))}
        </div>
      )}
      {notes.length > limit && (
        <button className="secondary more-results" onClick={() => show(limit + 48)}>
          Show More Notes
        </button>
      )}
    </>
  )
}
