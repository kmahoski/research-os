import { countLabel } from '@/ui/labels'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react'
import { IconContext, X, FileArrowUp } from '@phosphor-icons/react'
import { getItem, showItem, uid, isCode, type Resource, type Anchor } from '@/domain/model'
import { recoveries, type Session, type Edit } from '@/storage/session'
import { Desk, type Position } from '@/editor/history'
import {
  Context,
  type StudioState,
  type Modal,
  type Destination,
  type Route,
  type InspectorTab,
  type Selection,
  type PromptDraft,
} from './context'
import { Rail, Header, Tabs } from './Chrome'
import { Settings } from './Settings'
import { Dialogs } from './Dialogs'
import { View } from './View'
import { CollectionScroll, type PageState } from './viewMemory'
import { DeskView } from './DeskView'
import { storePreferences, usePreferences } from './preferences'

type Back = {
  route: Route
  active: string | null
  split: string | null
  panes: (Pick<Resource, 'id' | 'pos' | 'mode'> & { position: Position })[]
  inspector: InspectorTab | null
  focused: string | null
}
const narrow = () => window.innerWidth < 900
export function Studio({
  session,
  load,
}: {
  session: Session
  load: (key?: string) => Promise<void>
}) {
  const { data: w, status } = useSyncExternalStore(session.subscribe, session.get, session.get)
  const { edit } = session
  const { prefs, change } = usePreferences()
  useEffect(() => storePreferences(prefs), [prefs])
  const [pages] = useState(() => new Map<Route, Partial<PageState>>())
  const [desk] = useState(() => new Desk(session.key))
  const [route, setRoute] = useState<Route>(w.active ? 'Studio' : 'Home')
  const [modal, show] = useState<Modal | null>(() =>
    recoveries(session.key, w).length ? { name: 'Save' } : null,
  )
  const [mobile, setMobile] = useState(narrow)
  const [rail, setRail] = useState(!narrow() && !w.split)
  const [focus, setFocus] = useState(false)
  const toggleFocus = useCallback(() => setFocus((old) => !old), [])
  const [focused, setFocused] = useState(w.active)
  const [inspector, setInspector] = useState<InspectorTab | null>(
    window.innerWidth >= 1180 && !w.split ? 'Notes' : null,
  )
  const [requestedNote, requestNote] = useState<StudioState['requestedNote']>(null)
  const [selection, select] = useState<Selection | null>(null)
  // Keep unexported prompts only for the lifetime of this workspace session.
  const [prompt, setPrompt] = useState<PromptDraft>({ question: '', chosen: [], passage: null })
  const [jump, setJump] = useState<Destination | null>(null)
  const [color, setColor] = useState(0)
  const [trail, setTrail] = useState<Back[]>([])
  const [review, setReview] = useState<ReadonlySet<string>>(new Set())
  const checkPassages = useCallback((ids: string[], missing: string[]) => {
    if (!ids.length) return
    setReview((previous) => {
      const unresolved = new Set(missing)
      if (ids.every((id) => previous.has(id) === unresolved.has(id))) return previous
      const next = new Set(previous)
      for (const id of ids)
        if (unresolved.has(id)) next.add(id)
        else next.delete(id)
      return next
    })
  }, [])
  const [dragging, setDragging] = useState(false)
  const [notice, setNotice] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const notify = useCallback((text: string) => {
    if (timer.current) clearTimeout(timer.current)
    setNotice(text)
    timer.current = setTimeout(() => setNotice(''), 4200)
  }, [])
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )
  const currentPane = w.split && focused === w.split ? w.split : w.active
  const inspected = getItem(w, currentPane)
  const focusPane = useCallback((id: string) => setFocused(id), [])
  const inspect = useCallback((tab: InspectorTab | null, id?: string, noteId?: string) => {
    if (id) setFocused(id)
    requestNote(noteId ? { id: noteId, nonce: uid() } : null)
    setInspector(tab)
  }, [])
  const clearJump = useCallback(() => setJump(null), [])
  const patch = useCallback(
    (id: string, change: Partial<Resource>) =>
      edit((data) => {
        const r = getItem(data, id)
        if (r) Object.assign(r, change)
      }),
    [edit],
  )
  const undo = useCallback(
    (id: string, kind: 'undo' | 'redo') => {
      const r = getItem(session.get().data, id)
      if (!r) return
      const frame = desk.step(r, kind)
      if (!frame) return
      patch(id, { body: frame.body, links: frame.links, eol: frame.eol, breaks: frame.breaks })
      select(null)
    },
    [desk, session, patch],
  )
  const go = useCallback(
    (dest: Route) => {
      setRoute(dest)
      show(null)
      if (dest !== 'Studio') {
        setFocus(false)
        if (dest === 'AI Assistant' && selection) {
          setPrompt((old) =>
            old.passage === selection
              ? old
              : {
                  ...old,
                  passage: selection,
                  chosen: [...new Set([...old.chosen, '@selection'])],
                },
          )
        }
        select(null)
        setJump(null)
      }
      if (narrow()) setRail(false)
    },
    [selection],
  )
  function open(id: string, anchor?: Anchor) {
    // Forms can create and activate a resource in a single transaction before
    // this render has seen it. Use that record but keep the previous view for Back.
    const current = session.get().data
    const r = getItem(current, id)
    if (!r) {
      notify('This resource is missing.')
      return
    }
    if (anchor && (!Number.isInteger(anchor.page) || anchor.page < 1 || anchor.page > r.count)) {
      notify('Cited page unavailable. The source has ' + countLabel(r.count, 'page') + '.')
      return
    }
    if (anchor || route !== 'Studio') {
      const panes = [w.active, w.split].flatMap((item) => {
        const previous = getItem(w, item)
        return previous
          ? [
              {
                id: previous.id,
                mode: previous.mode,
                pos: previous.pos,
                position: desk.position(previous.id),
              },
            ]
          : []
      })
      setTrail((old) => [
        ...(route === 'Studio' ? old.slice(-20) : []),
        {
          route,
          active: w.active,
          split: w.split,
          panes,
          inspector,
          focused,
        },
      ])
      if (anchor && !anchor.quote) desk.move(id, { preview: 0, top: 0 })
    } else setTrail([])
    if (anchor || current.active !== id || current.split)
      edit((data) => {
        const target = getItem(data, id)!
        showItem(data, target)
        if (anchor) {
          target.pos = anchor.page
          if (
            anchor.kind === 'code' ||
            anchor.kind === 'text' ||
            (isCode(target) && anchor.kind !== 'row')
          )
            target.mode = 'Source'
          if (anchor.kind === 'row') target.mode = 'Table'
          if (anchor.kind === 'preview') target.mode = 'Preview'
        }
      })
    select(null)
    setFocused(id)
    setJump(anchor ? { id, anchor, nonce: uid() } : null)
    if (mobile) setInspector(null)
    go('Studio')
  }
  function split(source: string, draft: string, prepare?: Edit) {
    edit((data) => {
      prepare?.(data)
      const left = getItem(data, source),
        right = getItem(data, draft)
      if (!right) return
      if (left && source !== draft) showItem(data, left)
      showItem(data, right)
      if (left && source !== draft) data.split = source
    })
    setInspector(null)
    setFocused(draft)
    setRail(false)
    select(null)
    setJump(null)
    setTrail([])
    go('Studio')
  }
  function back() {
    const last = trail.at(-1)
    if (!last) return
    setTrail(trail.slice(0, -1))
    if (last.route !== 'Studio') {
      go(last.route)
      return
    }
    for (const pane of last.panes) desk.move(pane.id, pane.position)
    edit((data) => {
      for (const pane of last.panes) {
        const target = getItem(data, pane.id)
        if (target) {
          target.pos = pane.pos
          target.mode = pane.mode
        }
      }
      if (last.active) showItem(data, getItem(data, last.active)!)
      if (last.split && last.split !== last.active) {
        if (!data.tabs.includes(last.split)) data.tabs.push(last.split)
        data.split = last.split
      }
    })
    setJump(null)
    setFocused(last.focused)
    setInspector(last.inspector)
    select(null)
    go(last.route)
  }
  useEffect(() => {
    function resize() {
      const m = narrow()
      if (m !== mobile) {
        setRail(!m)
        setMobile(m)
      }
      if (m !== mobile || (!m && window.innerWidth < 1180)) setInspector(null)
    }
    function shortcuts(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || modal || document.querySelector('dialog[open]'))
        return
      const command = e.metaKey || e.ctrlKey
      if (command && e.key === ',') {
        e.preventDefault()
        go('Settings')
        return
      }
      if (
        (command && e.key === '/') ||
        (e.key === '?' &&
          !(
            e.target instanceof HTMLElement &&
            e.target.closest('input,select,textarea,[contenteditable]')
          ))
      ) {
        e.preventDefault()
        show({ name: 'Shortcuts' })
        return
      }
      if (command && e.shiftKey && e.key.toLowerCase() === 'f' && w.active && route === 'Studio') {
        e.preventDefault()
        toggleFocus()
        return
      }
      if (command && e.key === '\\') {
        e.preventDefault()
        if (!focus) setRail((old) => !old)
        return
      }
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        if (!modal) show({ name: 'Search' })
      }
      if (e.key === 'Escape' && !modal) {
        if (focus) setFocus(false)
        else if (mobile && rail) setRail(false)
        else if (selection) select(null)
        else if (inspector) setInspector(null)
        else setJump(null)
      }
    }
    const warn = (e: BeforeUnloadEvent) => {
      if (session.get().status !== 'Saved Locally') {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('resize', resize)
    window.addEventListener('keydown', shortcuts)
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', shortcuts)
      window.removeEventListener('beforeunload', warn)
    }
  }, [mobile, session, inspector, rail, modal, focus, selection, route, w.active, go, toggleFocus])
  const icons = useMemo(() => ({ size: 18, 'aria-hidden': true as const }), [])
  const showingRail = rail && !focus
  return (
    <IconContext.Provider value={icons}>
      <Context.Provider
        value={{
          prefs,
          change,
          pages,
          prompt,
          setPrompt,
          w,
          session,
          desk,
          edit,
          load,
          route,
          go,
          open,
          back: trail.length ? back : null,
          jump,
          clearJump,
          selection,
          select,
          review,
          checkPassages,
          modal,
          show,
          notify,
          patch,
          undo,
          inspect,
          requestedNote,
          inspector,
          inspected,
          split,
          mobile,
          focus,
          focused: currentPane,
          focusPane,
          color,
          setColor,
        }}
      >
        <div
          data-theme={w.theme}
          data-density={prefs.density}
          data-width={prefs.width}
          data-face={prefs.face}
          data-spacing={prefs.spacing}
          style={
            {
              '--reading-scale': prefs.size / 100,
              '--inspector-size': prefs.inspector ? prefs.inspector + 'px' : undefined,
            } as CSSProperties
          }
          className={'studio' + (focus ? ' focus' : '')}
          onClickCapture={(e) => {
            // WebKit can leave focus on the enclosing scroll area or the body.
            // Keep the button as the return target without stealing an editor selection.
            const button = e.target instanceof Element ? e.target.closest('button') : null
            const active = document.activeElement
            if (button && button !== active && active?.contains(button))
              button.focus({ preventScroll: true })
          }}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault()
              if (!modal && !document.querySelector('dialog[open]')) {
                e.dataTransfer.dropEffect = 'copy'
                setDragging(true)
              }
            }
          }}
          onDragLeave={(e) => {
            if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)))
              setDragging(false)
          }}
          onDragEnd={() => setDragging(false)}
          onDrop={(e) => {
            setDragging(false)
            if (e.dataTransfer.files.length) {
              e.preventDefault()
              if (!modal && !document.querySelector('dialog[open]'))
                show({ name: 'Files', files: [...e.dataTransfer.files] })
            }
          }}
        >
          {!mobile && (
            <button
              className="skip-link"
              onClick={() => {
                const area = document.querySelector<HTMLElement>(
                  '.current .cm-content, .current .pane-scroll, .page-scroll',
                )
                ;(area || document.querySelector<HTMLElement>('.workspace'))?.focus()
              }}
            >
              Skip to Content
            </button>
          )}
          {showingRail && <Rail close={() => setRail(false)} />}
          <main className="workspace" tabIndex={-1}>
            {!focus && <Header toggle={() => setRail(!rail)} rail={showingRail} />}
            {status === 'Unsaved' && (
              <div className="save-warning" role="alert">
                Unsaved · {session.get().message}
                <button onClick={() => show({ name: 'Save' })}>Retry or Recover</button>
              </div>
            )}
            <Tabs toggleFocus={toggleFocus} />
            {route === 'Studio' && w.active ? (
              <DeskView />
            ) : (
              <CollectionScroll key={route}>
                {route === 'Settings' ? <Settings /> : <View />}
              </CollectionScroll>
            )}
          </main>
          {dragging && !modal && (
            <div className="file-target" role="status">
              <div>
                <FileArrowUp size={36} weight="duotone" />
                <strong>Drop Files to Review</strong>
                <span>Choose what to import before saving.</span>
              </div>
            </div>
          )}
          {modal && <Dialogs key={modal.name} />}
          {notice && (
            <div className="toast" role="status">
              <span>{notice}</span>
              <button aria-label="Dismiss" onClick={() => setNotice('')}>
                <X />
              </button>
            </div>
          )}
        </div>
      </Context.Provider>
    </IconContext.Provider>
  )
}
