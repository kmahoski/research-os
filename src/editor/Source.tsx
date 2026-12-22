import { useLayoutEffect, useRef } from 'react'
import { EditorState, Compartment, Annotation } from '@codemirror/state'
import {
  EditorView,
  Decoration,
  lineNumbers,
  keymap,
  highlightActiveLine,
  placeholder,
} from '@codemirror/view'
import { bracketMatching } from '@codemirror/language'
import { defaultKeymap } from '@codemirror/commands'
import { search, searchKeymap } from '@codemirror/search'
import { language, highlight } from './syntax'
import { limitSource } from './limit'
import { useStudio } from '@/studio/context'
import { getItem, isCode, type Resource } from '@/domain/model'
import { capture, highlighted, resolve } from '@/domain/anchors'
import { shiftLinks } from '@/domain/citations'
import type { Position } from './history'

const external = Annotation.define<boolean>()
export type Cursor = { line: number; column: number; selected: number }
function getCursor(state: EditorState): Cursor {
  const { head, from, to } = state.selection.main
  const line = state.doc.lineAt(head)
  return { line: line.number, column: head - line.from + 1, selected: to - from }
}
function clamp(pos: Position, length: number) {
  return { anchor: Math.min(pos.anchor, length), head: Math.min(pos.head, length) }
}
export function Source({
  r,
  onReady,
  onCursor,
}: {
  r: Resource
  onReady: (view: EditorView | null) => void
  onCursor: (position: Cursor) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const { w, session, desk, undo, select, jump, notify, prefs, mobile } = useStudio()
  const wrap = !isCode(r) || (prefs.wrapCode ?? mobile)
  const wrapping = useRef(new Compartment())
  const marks = useRef(new Compartment())
  const { id, format } = r
  const current = jump?.id === id ? jump : null
  useLayoutEffect(() => {
    const item = getItem(session.get().data, id)!
    const start = desk.position(id)
    const source = item.body
    const cm = new EditorView({
      parent: container.current!,
      state: EditorState.create({
        doc: source,
        selection: clamp(start, source.length),
        extensions: [
          EditorView.contentAttributes.of({
            'aria-label': item.title + ' source',
            'aria-multiline': 'true',
            spellcheck: 'false',
            tabindex: '0',
          }),
          EditorState.phrases.of({
            next: 'Next',
            previous: 'Previous',
            all: 'All',
            'match case': 'Match case',
            regexp: 'Regex',
            'by word': 'Whole words',
            replace: 'Replace',
            'replace all': 'Replace All',
            go: 'Go',
          }),
          limitSource(notify),
          language(format),
          highlight,
          placeholder(
            format === 'Markdown' || format === 'LaTeX'
              ? 'Start writing in ' + format + '…'
              : 'Start typing…',
          ),
          bracketMatching(),
          search({ top: true }),
          isCode(item) ? [lineNumbers(), highlightActiveLine()] : [],
          wrapping.current.of([]),
          marks.current.of([]),
          keymap.of([
            {
              key: 'Mod-z',
              run: () => {
                undo(id, 'undo')
                return true
              },
            },
            {
              key: 'Mod-Shift-z',
              run: () => {
                undo(id, 'redo')
                return true
              },
            },
            {
              key: 'Mod-y',
              run: () => {
                undo(id, 'redo')
                return true
              },
            },
            ...searchKeymap,
            ...defaultKeymap,
          ]),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged && !update.selectionSet) return
            onCursor(getCursor(update.state))
            if (update.transactions.some((t) => t.annotation(external))) return
            const before = getItem(session.get().data, id)!
            const main = update.state.selection.main
            if (update.docChanged) {
              let links = before.links
              update.changes.iterChanges((_from, _to, from, to, insert) => {
                links = shiftLinks(links, from, from + (_to - _from), insert.length)
              })
              desk.changed(
                before,
                update.transactions.some(
                  (t) => t.isUserEvent('input.type') || t.isUserEvent('delete'),
                ),
              )
              session.edit((data) => {
                const target = getItem(data, id)!
                target.body = update.state.doc.toString()
                target.links = links
              })
            }
            const after = getItem(session.get().data, id)!
            desk.move(id, {
              anchor: main.anchor,
              head: main.head,
              top: update.view.scrollDOM.scrollTop,
            })
            if (!main.empty) {
              const anchor = capture(
                after,
                after.body,
                main.from,
                main.to,
                '',
                isCode(item) ? 'code' : 'text',
              )
              select(anchor.quote ? { id, anchor } : null)
            } else select(null)
          }),
          EditorView.domEventHandlers({
            focus(event, v) {
              // WebKit may return from Find with a DOM caret at the start of
              // the document, before the editor has observed the focus change.
              // Keep the current match, including the direction of a selection.
              if (
                !(event.relatedTarget instanceof Element) ||
                !event.relatedTarget.closest('.cm-search')
              )
                return
              const { anchor, head } = v.state.selection.main
              const visible = (pos: number) =>
                v.visibleRanges.some(({ from, to }) => pos >= from && pos <= to)
              if (!visible(anchor) || !visible(head)) return
              const a = v.domAtPos(anchor)
              const h = v.domAtPos(head)
              v.contentDOM.ownerDocument
                .getSelection()
                ?.setBaseAndExtent(a.node, a.offset, h.node, h.offset)
            },
            scroll(_event, v) {
              desk.move(id, { top: v.scrollDOM.scrollTop })
            },
          }),
        ],
      }),
    })
    view.current = cm
    cm.scrollDOM.scrollTop = start.top
    onReady(cm)
    onCursor(getCursor(cm.state))
    queueMicrotask(() => {
      if (view.current === cm && desk.takeFocus(id) && !document.querySelector('dialog[open]'))
        cm.focus()
    })
    return () => {
      onReady(null)
      view.current = null
      cm.destroy()
    }
  }, [desk, id, format, session, onReady, onCursor, undo, select, notify])

  useLayoutEffect(() => {
    view.current!.dispatch({
      effects: wrapping.current.reconfigure(wrap ? EditorView.lineWrapping : []),
    })
  }, [wrap, id, format])

  useLayoutEffect(() => {
    view.current!.contentDOM.setAttribute('aria-label', r.title + ' source')
  }, [r.title, id, format])

  useLayoutEffect(() => {
    const cm = view.current!
    if (cm.state.doc.toString() === r.body) return
    const pos = desk.position(r.id)
    cm.dispatch({
      changes: { from: 0, to: cm.state.doc.length, insert: r.body },
      selection: clamp(pos, r.body.length),
      annotations: external.of(true),
    })
    cm.scrollDOM.scrollTop = pos.top
  }, [r.body, r.id, desk])

  useLayoutEffect(() => {
    const cm = view.current!
    const notes = w.notes.filter(
      (n) => !n.archived && n.target === id && n.anchor.kind !== 'preview',
    )
    const matches = highlighted(r.body, notes, current?.anchor)
    const decorations = matches.map((m) =>
      Decoration.mark({ class: m.focus ? 'cm-passage' : 'cm-note c' + m.color }).range(
        m.start,
        m.end,
      ),
    )
    cm.dispatch({
      effects: marks.current.reconfigure(
        EditorView.decorations.of(Decoration.set(decorations, true)),
      ),
    })
  }, [w.notes, id, r.body, current])
  useLayoutEffect(() => {
    const cm = view.current!
    if (current?.anchor.quote) {
      const hit = resolve(cm.state.doc.toString(), current.anchor)
      if (!hit) {
        notify('The source changed. Select a new passage and reattach the note.')
        return
      }
      cm.dispatch({
        selection: { anchor: hit.start, head: hit.end },
        effects: EditorView.scrollIntoView(hit.start, { y: 'center' }),
        annotations: external.of(true),
      })
    } else {
      const pos = desk.position(id)
      cm.dispatch({ selection: clamp(pos, cm.state.doc.length), annotations: external.of(true) })
      if (!pos.top && pos.head) cm.dispatch({ effects: EditorView.scrollIntoView(pos.head) })
      else {
        // CodeMirror adjusts for estimated block heights on its first measurement.
        // Restore the recorded pixel offset after that measurement, before a user scroll.
        cm.scrollDOM.scrollTop = pos.top
        const frame = requestAnimationFrame(() => {
          if (view.current === cm) cm.scrollDOM.scrollTop = pos.top
        })
        return () => cancelAnimationFrame(frame)
      }
    }
  }, [current, desk, id, notify])
  return (
    <div
      ref={container}
      className="source-editor"
      onInput={(event) => {
        // CodeMirror commits Find and Replace on keyup or change. Pasting
        // from a context menu can otherwise leave Enter using the old query.
        const field = event.target
        if (
          field instanceof HTMLInputElement &&
          field.type === 'text' &&
          field.closest('.cm-search') &&
          !(event.nativeEvent as InputEvent).isComposing
        )
          field.dispatchEvent(new Event('change'))
      }}
    />
  )
}
