import { countLabel } from '@/ui/labels'
import { useEffect, useState } from 'react'
import { FileArrowUp, CheckCircle } from '@phosphor-icons/react'
import { useStudio } from './context'
import { Buttons, Dialog, Kind } from '@/ui/primitives'
import { readBatch } from '@/io/files'
import { showItem, problem, type Resource } from '@/domain/model'
import { parseBib } from '@/io/bibtex'
import { limits } from '@/io/archive'

export function FileImport() {
  const { modal, w, edit, open, notify, session, show } = useStudio()
  const [input, setInput] = useState<File[]>(modal?.files || [])
  const [result, setResult] = useState<Awaited<ReturnType<typeof readBatch>>>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!input.length) return
    let closed = false
    setBusy(true)
    setResult(undefined)
    setError('')
    readBatch(input, w.items, w.project)
      .then((batch) => {
        if (!closed) setResult(batch)
      })
      .catch((e) => {
        if (!closed) setError(problem(e))
      })
      .finally(() => {
        if (!closed) setBusy(false)
      })
    return () => {
      closed = true
    }
  }, [input, w.items, w.project])
  async function add() {
    if (!result?.items.length) return
    const next = result.items[0]
    try {
      edit(
        (d) => {
          d.items.push(...result.items)
          showItem(d, next)
        },
        result.files,
        result.digests,
      )
      open(next.id)
      if (await session.flush()) notify('Imported ' + countLabel(result.items.length, 'file'))
      else show({ name: 'Save' })
    } catch (e) {
      setError(problem(e))
    }
  }
  return (
    <Dialog title="Import Files">
      <div className="stack">
        <label
          className="drop-zone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setInput([...e.dataTransfer.files])
          }}
        >
          <FileArrowUp size={30} />
          <strong>Choose Files or Drop Here</strong>
          <small>PDF, EPUB, images, documents, code and data</small>
          <input
            aria-label="Choose Files"
            type="file"
            multiple
            onChange={(e) => {
              setInput([...(e.target.files || [])])
              e.target.value = ''
            }}
          />
        </label>
        <small>
          Originals stay in this browser. Up to 64 MiB per file, 4 MiB per text file. Use References
          to import BibTeX entries.
        </small>
        {busy && <p role="status">Reading local files…</p>}
        {error && <p role="alert">{error}</p>}
        {result?.errors.map((message, i) => (
          <p key={i} role="alert">
            {message}
          </p>
        ))}
        {result?.items.map((r) => (
          <div className="row" key={r.id}>
            <Kind r={r} />
            <div className="grow">
              {r.title}
              <br />
              <small>
                {r.format} ·{' '}
                {r.count > 1
                  ? r.count + (r.format === 'EPUB' ? ' chapters' : ' pages')
                  : Math.ceil(r.size / 1024) + ' KiB'}
                {r.format === 'PDF' &&
                  !r.index.some(Boolean) &&
                  ' · No selectable text. Page notes only.'}
              </small>
            </div>
            <CheckCircle />
          </div>
        ))}
        <Buttons>
          <button className="primary" disabled={busy || !result?.items.length} onClick={add}>
            Import{result?.items.length ? ' ' + result.items.length : ''}
          </button>
        </Buttons>
      </div>
    </Dialog>
  )
}
export function BibImport() {
  const { w, edit, show, notify, go } = useStudio()
  const [text, setText] = useState('')
  const [items, setItems] = useState<Resource[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const [reading, setReading] = useState(false)
  const [visible, setVisible] = useState(60)
  function inspect(source: string) {
    setVisible(60)
    if (new Blob([source]).size > limits.text) {
      setItems([])
      setWarnings(['BibTeX text exceeds 4 MiB. Import fewer entries at a time.'])
      return
    }
    const result = parseBib(source, w.items)
    setItems(result.items)
    setWarnings(result.warnings)
  }
  return (
    <Dialog title="Import BibTeX" wide>
      <div className="stack">
        <label>
          BibTeX File
          <input
            type="file"
            accept=".bib,.bibtex,.txt"
            disabled={reading}
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              e.currentTarget.value = ''
              setItems([])
              setWarnings([])
              setText('')
              if (file.size > limits.text) {
                setWarnings(['BibTeX file exceeds 4 MiB.'])
                return
              }
              setReading(true)
              try {
                const content = new TextDecoder('utf-8', { fatal: true }).decode(
                  await file.arrayBuffer(),
                )
                setText(content)
                inspect(content)
              } catch {
                setWarnings(['Could not read this BibTeX file. Choose a UTF-8 text file.'])
              } finally {
                setReading(false)
              }
            }}
          />
        </label>
        <label>
          Entries
          <textarea
            rows={7}
            disabled={reading}
            value={text}
            onChange={(e) => {
              setItems([])
              setWarnings([])
              setText(e.target.value)
            }}
            placeholder="Paste BibTeX here"
          />
        </label>
        {reading && <p role="status">Reading entries…</p>}
        {(items.length > 0 || warnings.length > 0) && (
          <strong role="status">
            {items.length} ready to import · {warnings.length}{' '}
            {warnings.length === 1 ? 'warning' : 'warnings'}
          </strong>
        )}
        {warnings.slice(0, visible).map((m, i) => (
          <p key={i} role="alert">
            {m}
          </p>
        ))}
        {items.slice(0, visible).map((r) => (
          <div className="row" key={r.id}>
            <Kind r={r} />
            {r.title} · {r.key}
          </div>
        ))}
        {Math.max(items.length, warnings.length) > visible && (
          <button type="button" className="text-action" onClick={() => setVisible(visible + 60)}>
            Show More
          </button>
        )}
        <Buttons>
          {items.length ? (
            <button
              className="primary"
              onClick={() => {
                edit((d) => {
                  d.items.push(
                    ...items.map((r) => ({ ...r, projects: w.project ? [w.project] : [] })),
                  )
                })
                show(null)
                go('References')
                notify(countLabel(items.length, 'reference') + ' added')
              }}
            >
              Import {items.length}
            </button>
          ) : (
            <button className="primary" disabled={!text.trim()} onClick={() => inspect(text)}>
              Preview Entries
            </button>
          )}
        </Buttons>
      </div>
    </Dialog>
  )
}
