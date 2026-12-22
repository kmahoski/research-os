import { useState } from 'react'
import { useStudio } from './context'
import {
  getItem,
  byId,
  isDraft,
  resource,
  uid,
  showItem,
  limitProblem,
  sourceLimit,
  textLimitMessage,
  type Resource,
} from '@/domain/model'
import { locator } from '@/domain/anchors'
import { attribution, insertion, shiftLinks } from '@/domain/citations'
import { Buttons, Dialog } from '@/ui/primitives'

export function Insert() {
  const { w, modal, desk, split, show, edit, open, notify } = useStudio()
  const note = byId(w.notes, modal!.id)!
  const source = getItem(w, note.target)
  const drafts = w.items.filter((r) => !r.archived && isDraft(r) && r.id !== source?.id)
  const [id, setId] = useState(drafts.find((r) => r.id === w.draft)?.id || drafts[0]?.id || '')
  const [title, setTitle] = useState('')
  const [format, setFormat] = useState('Markdown')
  const [quote, setQuote] = useState(note.anchor.quote)
  const [text, setText] = useState(note.text)
  const [place, setPlace] = useState(locator(note.anchor))
  const [error, setError] = useState('')
  const [append, setAppend] = useState(true)
  const selected = byId(drafts, id)
  const pos = desk.position(id)
  const caret = Math.min(pos.head, selected?.body.length || 0)
  const line = selected?.body.slice(0, caret).split('\n').length
  const { content, token, anchor } = insertion(
    selected?.format ?? format,
    source,
    note.anchor,
    quote,
    text,
    place,
  )
  const cite = source?.reference && source.key
  function submit() {
    const draft =
      selected ?? resource({ title: title.trim(), format, projects: w.project ? [w.project] : [] })
    const at = append ? draft.body.length : caret
    const before = draft.body.slice(0, at)
    const after = draft.body.slice(at)
    const prefix = before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : ''
    const block = prefix + content + (after ? '\n\n' : '\n')
    const limit = selected ? '' : limitProblem('items', w.items.length + 1)
    if (limit || draft.body.length + block.length > sourceLimit) {
      setError(limit || textLimitMessage)
      return
    }
    const offset = at + prefix.length + content.length - token.length
    const links = shiftLinks(draft.links, at, at, block.length)
    if (token && source) {
      const copy = { ...anchor }
      const match = place.trim().match(/^(?:p\.|page|ch\.)\s*(\d+)$/i)
      if (match && +match[1] !== anchor.page) {
        if (+match[1] < 1 || +match[1] > source.count) {
          setError('Locator outside the source. Enter a number from 1 to ' + source.count + '.')
          return
        }
        Object.assign(copy, {
          page: +match[1],
          quote: '',
          before: '',
          after: '',
          start: null,
          end: null,
        })
      }
      links.push({ id: uid(), target: source.id, anchor: copy, offset, token })
    }
    const next: Resource = { ...draft, body: before + block + after, links, mode: 'Source' }
    desk.changed(draft)
    const end = at + block.length
    desk.move(draft.id, { anchor: end, head: end })
    const apply = (d: typeof w) => {
      if (selected) Object.assign(getItem(d, id)!, next)
      else d.items.push(next)
    }
    if (source) split(source.id, draft.id, apply)
    else {
      edit((d) => {
        apply(d)
        showItem(d, next)
      })
      open(draft.id)
    }
    show(null)
    notify('Inserted in ' + draft.title + '. Use Undo to remove it.')
  }
  return (
    <Dialog title="Insert in Draft" wide>
      <form
        className="stack insert-form"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className={selected ? 'insert-target' : 'stack'}>
          <label>
            Draft
            <select data-autofocus value={id} onChange={(e) => setId(e.target.value)}>
              {drafts.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} · {r.format}
                </option>
              ))}
              <option value="">Create New Draft</option>
            </select>
          </label>
          {!selected && (
            <div className="row wrap">
              <label className="grow">
                Draft Title
                <input
                  required
                  value={title}
                  maxLength={300}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label>
                Format
                <select value={format} onChange={(e) => setFormat(e.target.value)}>
                  <option>Markdown</option>
                  <option>LaTeX</option>
                </select>
              </label>
            </div>
          )}
          {selected && (
            <label>
              Insert At
              <select
                value={append ? 'end' : 'cursor'}
                onChange={(e) => setAppend(e.target.value === 'end')}
              >
                <option value="end">Append to end</option>
                <option value="cursor">Remembered caret · Line {line}</option>
              </select>
            </label>
          )}
        </div>
        {note.anchor.quote && (
          <label className={'insert-quote c' + note.color}>
            Quoted Passage
            <textarea rows={3} value={quote} onChange={(e) => setQuote(e.target.value)} />
          </label>
        )}
        <label>
          Commentary
          <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        {source && (
          <div className="row wrap source-summary">
            <div className="grow note-source">
              <strong>{source.title}</strong>
              {cite && <span>{attribution(source)}</span>}
            </div>
            <label className="locator">
              Locator
              <input
                value={place}
                maxLength={180}
                aria-invalid={error.startsWith('Locator ')}
                onChange={(e) => {
                  setError('')
                  setPlace(e.target.value)
                }}
              />
            </label>
          </div>
        )}
        {token && (
          <div className="insert-token">
            <span>{cite ? 'Citation' : 'Link'}</span>
            <code className="token-preview">{token}</code>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <Buttons>
          <button className="primary" disabled={!content || (!selected && !title.trim())}>
            {cite ? 'Insert with Citation' : source ? 'Insert with Link' : 'Insert Note'}
          </button>
        </Buttons>
      </form>
    </Dialog>
  )
}
