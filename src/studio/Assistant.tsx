import { countLabel } from '@/ui/labels'
import { useMemo, useState } from 'react'
import { Copy, DownloadSimple, FileText, LockSimple, Quotes } from '@phosphor-icons/react'
import { isMember } from '@/domain/model'
import { locator } from '@/domain/anchors'
import { contains } from '@/domain/search'
import { useStudio } from './context'
import { FilterSearch, Scope } from './Resources'
import { download } from '@/io/export'

export function Assistant() {
  const { w, prompt, setPrompt, notify } = useStudio()
  const { question, chosen, passage } = prompt
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(50)
  const sources = useMemo(() => {
    const resources = new Map(w.items.map((r) => [r.id, r]))
    const material = w.notes
      .filter((n) => !n.archived)
      .map((n) => ({
        id: n.id,
        target: n.target,
        anchor: n.anchor,
        text: n.text,
        projects: n.projects,
      }))
    if (passage)
      material.unshift({
        id: '@selection',
        target: passage.id,
        anchor: passage.anchor,
        text: '',
        projects: [],
      })
    return material.map((m) => {
      const r = m.target ? resources.get(m.target) : undefined
      const title = r?.title || 'Standalone Note'
      const place = locator(m.anchor, false)
      const attribution = [
        title,
        r?.author,
        r?.year,
        r?.key && '@' + r.key,
        place,
        r?.sample ? 'Fictional teaching example' : '',
      ]
        .filter(Boolean)
        .join(' · ')
      return {
        id: m.id,
        title,
        place,
        attribution,
        available: m.id === '@selection' || isMember(r ?? m, w.project),
        content: [m.anchor.quote && '“' + m.anchor.quote + '”', m.text].filter(Boolean).join('\n'),
      }
    })
  }, [w.items, w.notes, w.project, passage])
  const matches = useMemo(
    () =>
      sources.filter(
        (s) =>
          s.available && (!query || contains(s.attribution, query) || contains(s.content, query)),
      ),
    [sources, query],
  )
  const selected = new Set(chosen)
  const included = sources.filter((s) => selected.has(s.id))
  const text = [
    question.trim(),
    ...included.map((s, i) => '[' + (i + 1) + '] ' + s.attribution + '\n' + s.content),
  ]
    .filter(Boolean)
    .join('\n\n')
  function choose(chosen: string[]) {
    setPrompt({ ...prompt, chosen })
  }
  return (
    <div className="page-body prompt-builder">
      <div className="page-heading">
        <h1>AI Assistant</h1>
        <span className="local-only">
          <LockSimple weight="duotone" size={16} />
          Local Only
        </span>
      </div>
      <p className="muted">
        Build a prompt from your notes and passages. Nothing is sent to a model.
      </p>
      <button
        className="text-action jump-preview"
        onClick={() => {
          const preview = document.getElementById('prompt-preview')
          preview?.focus({ preventScroll: true })
          preview?.scrollIntoView({ block: 'start' })
        }}
      >
        Jump to Preview
      </button>
      <div className="prompt-columns">
        <div className="prompt-input">
          <label>
            Instructions
            <textarea
              placeholder="What should the assistant help you understand?"
              rows={4}
              value={question}
              onChange={(e) => setPrompt({ ...prompt, question: e.target.value })}
            />
          </label>
          <div className="block-heading">
            <h2>Sources</h2>
            <button
              className="text-action"
              onClick={() => choose([...new Set([...chosen, ...matches.map((s) => s.id)])])}
              disabled={!matches.some((s) => !selected.has(s.id))}
            >
              {query ? 'Select Matches' : 'Select All'}
            </button>
          </div>
          <div className="filters">
            <FilterSearch
              label="Search Sources"
              placeholder="Find notes or passages"
              value={query}
              onChange={setQuery}
            />
            <Scope />
          </div>
          {matches.slice(0, limit).map((s) => (
            <label className="source-choice" key={s.id}>
              <input
                type="checkbox"
                checked={selected.has(s.id)}
                onChange={(e) =>
                  choose(e.target.checked ? [...chosen, s.id] : chosen.filter((id) => id !== s.id))
                }
              />
              <span className="grow">
                <span className="source-label">
                  <strong className="truncate" title={s.attribution}>
                    {s.id === '@selection' ? 'Selected Passage' : s.title}
                  </strong>
                  {s.place && <small>{s.place}</small>}
                </span>
                <small>{s.content}</small>
              </span>
            </label>
          ))}
          {matches.length > limit && (
            <button className="secondary" onClick={() => setLimit(limit + 50)}>
              Show More Sources
            </button>
          )}
          {!matches.length && (
            <p className="muted">
              {query
                ? 'No sources match your search.'
                : 'Add a note or select a passage in the reader first.'}
            </p>
          )}
        </div>
        <section
          className="prompt-output"
          id="prompt-preview"
          tabIndex={-1}
          aria-label="Prompt Preview"
        >
          <div className="block-heading">
            <h2>
              <FileText weight="duotone" size={19} />
              Prompt Preview
            </h2>
            {included.length > 0 && (
              <button className="text-action" onClick={() => choose([])}>
                Clear Sources
              </button>
            )}
          </div>
          {text ? (
            <pre tabIndex={0} aria-label="Prompt text" role="region">
              {text}
            </pre>
          ) : (
            <div className="prompt-empty">
              <Quotes weight="duotone" size={30} />
              <strong>Your Prompt</strong>
              <p>
                Enter instructions or select a source to see the exact text you can copy or
                download.
              </p>
            </div>
          )}
          <div className="prompt-actions">
            <small role="status">
              {countLabel(included.length, 'source')} · {countLabel(text.length, 'character')}
            </small>
            <div className="row wrap">
              <button
                className="secondary"
                disabled={!text}
                onClick={() => download(text, 'prompt.txt')}
              >
                <DownloadSimple />
                Download
              </button>
              <button
                className="primary"
                disabled={!text}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(text)
                    notify('Prompt copied')
                  } catch {
                    notify('Clipboard unavailable. Use Download to keep your prompt.')
                  }
                }}
              >
                <Copy />
                Copy Prompt
              </button>
            </div>
          </div>
          <small className="prompt-hint">
            This prompt lasts until you reload or switch workspaces.
          </small>
        </section>
      </div>
    </div>
  )
}
