import { countLabel } from '@/ui/labels'
import { wordCount, lineCount } from '@/domain/counts'
import { useState, useCallback, useEffect, useMemo } from 'react'
import {
  ArrowCounterClockwise,
  ArrowClockwise,
  MagnifyingGlass,
  ClockCounterClockwise,
  Export,
  ListBullets,
  DotsThree,
  ArrowElbowDownLeft,
} from '@phosphor-icons/react'
import { openSearchPanel, gotoLine } from '@codemirror/search'
import type { EditorView } from '@codemirror/view'
import { isCode, type Resource } from '@/domain/model'
import { useStudio } from '@/studio/context'
import { Action } from '@/ui/primitives'
import { NoteButton } from '@/reader/controls'
import { Source, type Cursor } from './Source'
import { Preview, CsvTable } from './Preview'

export function Editor({ r }: { r: Resource }) {
  const { desk, undo, patch, show, select, clearJump, prefs, mobile, change: display } = useStudio()
  const [cursor, setCursor] = useState<Cursor>({ line: 1, column: 1, selected: 0 })
  const [view, setView] = useState<EditorView | null>(null)
  const [search, setSearch] = useState(false)
  const ready = useCallback((cm: EditorView | null) => setView(cm), [])
  const wrap = prefs.wrapCode ?? mobile
  const prose = ['Markdown', 'LaTeX'].includes(r.format)
  const modes: Resource['mode'][] = prose
    ? ['Source', 'Preview', 'Split']
    : r.format === 'CSV'
      ? ['Source', 'Table']
      : r.format === 'HTML'
        ? ['Source', 'Preview', 'Split']
        : ['Source']
  const mode = modes.includes(r.mode) ? r.mode : 'Source'
  const source = mode === 'Source' || mode === 'Split'
  const { words, lines } = useMemo(
    () => ({
      words: wordCount(r.body),
      lines: lineCount(r.body),
    }),
    [r.body],
  )
  const cursorLabel = 'Ln ' + cursor.line + ', Col ' + cursor.column
  const eol = r.breaks ? 'Mixed' : r.eol === '\r\n' ? 'CRLF' : r.eol === '\r' ? 'CR' : 'LF'
  function change(mode: Resource['mode']) {
    select(null)
    clearJump()
    patch(r.id, { mode })
  }
  useEffect(() => {
    if (search && view && source) {
      setSearch(false)
      requestAnimationFrame(() => {
        if (view.dom.isConnected) openSearchPanel(view)
      })
    }
  }, [search, view, source])
  return (
    <>
      <div
        className={'editor-tools toolbar' + (modes.length === 1 ? ' single-mode' : '')}
        role="group"
        aria-label="Editor Tools"
      >
        {modes.length > 1 && (
          <div className="segments" role="group" aria-label="Document View">
            {modes.map((m) => (
              <button aria-pressed={mode === m} key={m} onClick={() => change(m)}>
                {m}
              </button>
            ))}
          </div>
        )}
        <div className="grow" />
        <div className="secondary-tools">
          <Action
            icon={ArrowCounterClockwise}
            label="Undo"
            disabled={!desk.can(r.id, 'undo')}
            onClick={() => undo(r.id, 'undo')}
          />
          <Action
            icon={ArrowClockwise}
            label="Redo"
            disabled={!desk.can(r.id, 'redo')}
            onClick={() => undo(r.id, 'redo')}
          />
        </div>
        <Action
          icon={MagnifyingGlass}
          label="Find"
          onClick={() => {
            if (view && source) openSearchPanel(view)
            else {
              change('Source')
              setSearch(true)
            }
          }}
        />
        <div className="secondary-tools">
          <Action
            icon={ListBullets}
            label="Outline"
            onClick={() => show({ name: 'Outline', item: r.id })}
          />
          <Action
            icon={ClockCounterClockwise}
            label="Snapshots"
            onClick={() => show({ name: 'History', item: r.id })}
          />
        </div>
        <NoteButton r={r} />
        <Action icon={Export} label="Export" onClick={() => show({ name: 'Export', item: r.id })} />
        <Action
          className="compact-tools"
          icon={DotsThree}
          label="Document Actions"
          onClick={() => show({ name: 'Document Actions', item: r.id })}
        />
      </div>
      <div className={'editing mode-' + mode}>
        {source && <Source r={r} onReady={ready} onCursor={setCursor} />}
        {(mode === 'Preview' || mode === 'Split') && <Preview r={r} />}
        {mode === 'Table' && <CsvTable r={r} />}
      </div>
      <footer className="editor-foot">
        <span className="source-format truncate">
          {r.format}
          {r.sample && <span> · Example</span>}
        </span>
        {source && isCode(r) && (
          <>
            <span className="source-eol" title="Line Endings">
              {eol}
            </span>
            <button
              className="toggle-wrap"
              aria-pressed={wrap}
              onClick={() => display({ wrapCode: !wrap })}
              title="Wrap Long Lines"
              aria-label="Wrap Long Lines"
            >
              <ArrowElbowDownLeft size={14} />
              <span>Wrap</span>
            </button>
          </>
        )}
        <span className="grow" />
        {source && view && (
          <>
            {cursor.selected > 0 && (
              <span className="selection-size">{cursor.selected.toLocaleString()} selected</span>
            )}
            <button
              className="cursor-position"
              title="Go to Line"
              aria-label={'Go to Line · ' + cursorLabel}
              onClick={() => gotoLine(view)}
            >
              {cursorLabel}
            </button>
          </>
        )}
        <span className="doc-size">
          <span className="word-count">{countLabel(words, 'word')}</span>
          <span className="line-count">{countLabel(lines, 'line')}</span>
        </span>
      </footer>
    </>
  )
}
