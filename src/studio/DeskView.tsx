import { useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookmarkSimple,
  BookmarksSimple,
  Minus,
  Plus,
  CaretLeft,
  CaretRight,
  Export,
  Highlighter,
  X,
  BookOpen,
  FileText,
  Note,
  Sidebar,
  DotsThree,
  ListBullets,
} from '@phosphor-icons/react'
import { useStudio } from './context'
import { getItem, sources, type Resource } from '@/domain/model'
import { Action, Kind, Palette } from '@/ui/primitives'
import { Manuscript } from '@/reader/Manuscript'
import { Pipeline, Explorer } from '@/reader/Figures'
import { ItemNotes, SelectionTools } from './Notes'
import { Details, Related } from './Details'
import { NoteButton, useScroll } from '@/reader/controls'
import dynamic from 'next/dynamic'
import { Media } from '@/reader/Media'

const Editor = dynamic(() => import('@/editor/Editor').then((m) => m.Editor), {
  ssr: false,
  loading: () => (
    <div className="empty" role="status">
      Opening document…
    </div>
  ),
})
// The rail and inspector can be opened independently. Measure the space left
// for documents and keep the user's preferred ratio when the window shrinks.
function usePanelWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(window.innerWidth)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

export function DeskView() {
  const { w, edit, inspected, inspector, mobile, focus, focused, focusPane, inspect } = useStudio()
  const source = getItem(w, w.split)
  const draft = getItem(w, w.active)!
  const left = source && focused === source.id
  const [desk, deskWidth] = usePanelWidth()
  const [views, available] = usePanelWidth()
  const compact = !!source && !mobile && available < 670
  const both = !!source && !mobile && !compact
  const minimum = both ? Math.max(25, Math.ceil((320 * 100) / (available - 9))) : 25
  const clamp = (n: number) => Math.max(minimum, Math.min(100 - minimum, n))
  const [ratio, setRatio] = useState<number>()
  function apply(n: number) {
    edit((d) => {
      d.ratio = clamp(n)
    })
    setRatio(undefined)
  }
  const value = clamp(ratio ?? w.ratio)
  const showInspector = inspected && !!inspector && !focus
  return (
    <div className="desk" ref={desk}>
      <div
        ref={views}
        className={'panes' + (both ? ' paired' : '') + (mobile && showInspector ? ' offstage' : '')}
        style={
          both
            ? {
                gridTemplateColumns:
                  'minmax(0,' + value + 'fr) 9px minmax(0,' + (100 - value) + 'fr)',
              }
            : undefined
        }
      >
        {source && (both || left) && <Pane key={source.id} r={source} paired={both} />}
        {both && (
          <div
            role="separator"
            aria-orientation="vertical"
            tabIndex={0}
            aria-label="Resize Source and Draft"
            aria-valuemin={minimum}
            aria-valuemax={100 - minimum}
            aria-valuenow={Math.round(value)}
            className="divider"
            title="Drag to resize · Double-click to reset"
            onDoubleClick={() => apply(50)}
            onKeyDown={(e) => {
              if (e.key === 'Home') {
                e.preventDefault()
                apply(50)
                return
              }
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault()
                const next = clamp(value + (e.key === 'ArrowRight' ? 3 : -3))
                if (next !== value) apply(next)
              }
            }}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                const rect = views.current!.getBoundingClientRect()
                setRatio(clamp((100 * (e.clientX - rect.left - 4.5)) / (rect.width - 9)))
              }
            }}
            onPointerUp={() => {
              if (ratio !== undefined) apply(value)
            }}
            onPointerCancel={() => setRatio(undefined)}
          />
        )}
        {(!source || both || !left) && <Pane key={draft.id} r={draft} paired={both} />}
      </div>
      {showInspector && (
        <Inspector
          key={inspected.id}
          r={inspected}
          limit={Math.max(288, Math.min(500, Math.floor(deskWidth / 2)))}
        />
      )}
      {mobile && !focus && (
        <div className="mobile-switch">
          <button
            aria-pressed={!showInspector && (!source || !!left)}
            onClick={() => {
              focusPane(source?.id ?? draft.id)
              inspect(null)
            }}
          >
            <BookOpen />
            {source ? 'Source' : draft.authored ? 'Editor' : 'Reader'}
          </button>
          <button aria-pressed={!!showInspector} onClick={() => inspect('Notes')}>
            <Note />
            Notes
          </button>
          {source ? (
            <button
              aria-pressed={!showInspector && !left}
              onClick={() => {
                focusPane(draft.id)
                inspect(null)
              }}
            >
              <FileText />
              Draft
            </button>
          ) : w.draft && w.draft !== draft.id ? (
            <MobileDraft />
          ) : (
            <button onClick={() => inspect('Details')}>
              <Sidebar />
              Details
            </button>
          )}
        </div>
      )}
    </div>
  )
}
function MobileDraft() {
  const { split, w } = useStudio()
  return (
    <button onClick={() => split(w.active!, w.draft!)}>
      <FileText />
      Draft
    </button>
  )
}
function Inspector({ r, limit }: { r: Resource; limit: number }) {
  const { w, inspector, inspect, requestedNote, mobile, prefs, change } = useStudio()
  const panel = useRef<HTMLElement>(null)
  const [width, setWidth] = useState<number>()
  function bounded(n: number) {
    return Math.round(Math.min(limit, Math.max(288, n)))
  }
  function proposed(clientX: number) {
    return bounded(panel.current!.getBoundingClientRect().right - clientX)
  }
  const count = w.notes.filter((n) => !n.archived && n.target === r.id).length
  return (
    <aside
      ref={panel}
      className="inspector"
      aria-label="Inspector"
      style={!mobile && width ? { width } : undefined}
    >
      {!mobile && (
        <div
          className="resize-inspector"
          tabIndex={0}
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize Inspector"
          aria-valuemin={288}
          aria-valuemax={limit}
          aria-valuenow={bounded(
            width ?? prefs.inspector ?? Math.max(314, Math.min(354, window.innerWidth * 0.24)),
          )}
          title="Drag to resize. Double-click to reset."
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) setWidth(proposed(e.clientX))
          }}
          onPointerCancel={() => setWidth(undefined)}
          onPointerUp={(e) => {
            if (width) change({ inspector: proposed(e.clientX) })
            setWidth(undefined)
          }}
          onDoubleClick={() => change({ inspector: null })}
          onKeyDown={(e) => {
            if (e.key === 'Home') {
              e.preventDefault()
              change({ inspector: null })
            }
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault()
              change({
                inspector: bounded(
                  panel.current!.getBoundingClientRect().width + (e.key === 'ArrowLeft' ? 16 : -16),
                ),
              })
            }
          }}
        />
      )}
      <div className="inspector-tabs">
        <div className="segments" role="group" aria-label="Inspector Section">
          {(['Notes', 'Details', 'Related'] as const).map((tab) => (
            <button key={tab} aria-pressed={inspector === tab} onClick={() => inspect(tab)}>
              {tab}
              {tab === 'Notes' && <span>{count}</span>}
            </button>
          ))}
        </div>
        <Action icon={X} label="Close Inspector" onClick={() => inspect(null)} />
      </div>
      <div
        className="inspector-scroll"
        key={inspector === 'Notes' ? (requestedNote?.nonce ?? inspector) : inspector}
      >
        {inspector === 'Notes' ? (
          <ItemNotes r={r} requested={requestedNote?.id} />
        ) : inspector === 'Details' ? (
          <Details r={r} />
        ) : (
          <Related r={r} />
        )}
      </div>
    </aside>
  )
}
function Pane({ r, paired }: { r: Resource; paired: boolean }) {
  const { focusPane, focused, jump, clearJump, show, inspector, inspect } = useStudio()
  const editor = sources.includes(r.format)
  const anchor = jump?.id === r.id ? jump.anchor : null
  return (
    <section
      className={'pane' + (focused === r.id ? ' current' : '')}
      aria-label={r.title}
      onPointerDown={() => focusPane(r.id)}
      onFocus={() => focusPane(r.id)}
    >
      {paired && (
        <div className="pair-title">
          <Kind r={r} />
          <strong className="truncate">{r.title}</strong>
          <Action
            label="Resource Details"
            icon={DotsThree}
            onClick={() => inspect(inspector ? null : 'Details', r.id)}
          />
        </div>
      )}
      {r.archived && (
        <div className="save-warning">
          Archived resource
          <button onClick={() => show({ name: 'Archive', item: r.id })}>Restore</button>
        </div>
      )}
      {anchor?.quote && (
        <div className="passage">
          <span className="truncate" title={anchor.quote}>
            “{anchor.quote}”
          </span>
          <Action label="Dismiss Passage" icon={X} onClick={clearJump} />
        </div>
      )}
      {editor ? <Editor r={r} /> : <Reader r={r} />}
      <SelectionTools r={r} />
    </section>
  )
}
function Reader({ r }: { r: Resource }) {
  const { patch, show, desk, select, clearJump, color, setColor } = useStudio()
  const { ref, restore } = useScroll(r)
  const [palette, setPalette] = useState(false)
  const [tools, setTools] = useState(false)
  const marked = r.marks.includes(r.pos)
  const paged = r.count > 1 || ['PDF', 'EPUB'].includes(r.format)
  function move(page: number) {
    if (!Number.isInteger(page) || page < 1 || page > r.count || page === r.pos) return
    desk.move(r.id, { preview: 0 })
    select(null)
    clearJump()
    patch(r.id, { pos: page, status: page === r.count ? 'Finished' : 'Reading' })
  }
  function zoom(step: number) {
    patch(r.id, { zoom: Math.min(3, Math.max(0.5, Math.round((r.zoom + step) * 10) / 10)) })
  }
  return (
    <>
      <div
        className={'reader-tools toolbar' + (tools ? ' expanded' : '')}
        role="group"
        aria-label="Reader Tools"
        onKeyDown={(e) => {
          if (e.key === 'Escape' && (tools || palette)) {
            e.stopPropagation()
            setPalette(false)
            setTools(false)
          }
        }}
      >
        {paged && (
          <>
            <div className="tool-group pagination">
              <Action
                label="Contents"
                icon={ListBullets}
                onClick={() => show({ name: 'Contents', item: r.id })}
              />
              <Action
                label="Previous Page"
                icon={CaretLeft}
                disabled={r.pos <= 1}
                onClick={() => move(r.pos - 1)}
              />
              <input
                key={r.pos}
                type="number"
                min={1}
                max={r.count}
                defaultValue={r.pos}
                aria-label="Page"
                style={{ width: Math.max(34, 14 + String(r.count).length * 9) }}
                inputMode="numeric"
                onFocus={(e) => e.target.select()}
                onBlur={(e) => {
                  const n = +e.target.value
                  move(n)
                  e.target.value = String(Number.isInteger(n) && n >= 1 && n <= r.count ? n : r.pos)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur()
                }}
              />
              <span className="of">/</span>
              <span className="page-count">{r.count}</span>
              <Action
                label="Next Page"
                icon={CaretRight}
                disabled={r.pos >= r.count}
                onClick={() => move(r.pos + 1)}
              />
            </div>
            <i />
          </>
        )}
        <div className="tool-group zoom-group">
          <Action
            label="Zoom Out"
            icon={Minus}
            disabled={r.zoom <= 0.5}
            onClick={() => zoom(-0.1)}
          />
          <button className="zoom" title="Reset Zoom" onClick={() => patch(r.id, { zoom: 1 })}>
            {Math.round(r.zoom * 100)}%
          </button>
          <Action label="Zoom In" icon={Plus} disabled={r.zoom >= 3} onClick={() => zoom(0.1)} />
        </div>
        <div className="grow" />
        <div className="tool-group mark-tools">
          <button
            aria-label={marked ? 'Remove Bookmark' : 'Bookmark Page'}
            title={marked ? 'Remove Bookmark' : 'Bookmark Page'}
            aria-pressed={marked}
            className="icon-button"
            onClick={() =>
              patch(r.id, {
                marks: marked ? r.marks.filter((n) => n !== r.pos) : [...r.marks, r.pos],
              })
            }
          >
            <BookmarkSimple weight={marked ? 'fill' : 'regular'} />
          </button>
          {r.marks.length > 0 && (
            <Action
              icon={BookmarksSimple}
              label="Bookmarks"
              onClick={() => show({ name: 'Bookmarks', item: r.id })}
            />
          )}
          <button
            className={'icon-button pen c' + color}
            title="Highlight Color"
            aria-label="Highlight Color"
            aria-expanded={palette}
            onClick={() => setPalette(!palette)}
          >
            <Highlighter />
          </button>
        </div>
        <i />
        <NoteButton r={r} />
        <Action icon={Export} label="Export" onClick={() => show({ name: 'Export', item: r.id })} />
        <Action
          className="extra-tools"
          icon={DotsThree}
          label="More Reader Tools"
          aria-expanded={tools}
          onClick={() => setTools(!tools)}
        />
      </div>
      {paged && (
        <div className="page-progress" aria-hidden>
          <div style={{ width: (100 * r.pos) / r.count + '%' }} />
        </div>
      )}
      {palette && (
        <div className="palette-row">
          <Palette
            value={color}
            onChange={(c) => {
              setColor(c)
              setPalette(false)
            }}
          />
          <Action icon={X} label="Close Colors" onClick={() => setPalette(false)} />
        </div>
      )}
      <div
        className="pane-scroll"
        ref={ref}
        tabIndex={0}
        aria-label="Reader"
        onKeyDown={(e) => {
          if (
            e.target !== e.currentTarget ||
            !paged ||
            e.metaKey ||
            e.ctrlKey ||
            e.altKey ||
            e.shiftKey ||
            e.currentTarget.scrollWidth > e.currentTarget.clientWidth
          )
            return
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault()
            move(r.pos + (e.key === 'ArrowLeft' ? -1 : 1))
          }
        }}
      >
        {r.pages.length ? (
          <Manuscript r={r} />
        ) : r.format === 'Diagram' || r.format === 'Explorer' ? (
          <article className="paper-sheet" style={{ fontSize: 18 * r.zoom }}>
            <h1>{r.title}</h1>
            {r.format === 'Diagram' ? <Pipeline /> : <Explorer />}
          </article>
        ) : (
          <Media r={r} onReady={restore} />
        )}
        {paged && (
          <div className="page-buttons">
            <button disabled={r.pos === 1} onClick={() => move(r.pos - 1)}>
              <ArrowLeft />
              Previous
            </button>
            <span>
              {r.pos} / {r.count}
            </span>
            <button disabled={r.pos === r.count} onClick={() => move(r.pos + 1)}>
              Next
              <ArrowRight />
            </button>
          </div>
        )}
      </div>
    </>
  )
}
