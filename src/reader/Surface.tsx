import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { capture, highlighted, resolve } from '@/domain/anchors'
import { type Anchor, type Resource } from '@/domain/model'
import { useStudio } from '@/studio/context'

type Segment = { node: Text; at: number; end: number }
function segments(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Segment[] = []
  let node = walker.nextNode(),
    text = ''
  while (node) {
    if (
      node instanceof Text &&
      node.data &&
      !node.parentElement?.closest('[data-no-anchor],.katex-mathml')
    ) {
      const last = nodes.at(-1)
      if (last) {
        const block = (n: Node) =>
          n.parentElement?.closest('p,h1,h2,h3,h4,h5,h6,li,td,th,figcaption,pre,blockquote')
        if (
          block(node) !== block(last.node) ||
          last.node.parentElement?.nextElementSibling?.tagName === 'BR'
        )
          text += '\n'
      }
      const at = text.length
      text += node.data
      nodes.push({ node, at, end: text.length })
    }
    node = walker.nextNode()
  }
  return { text, nodes }
}
export function surfaceText(r: Resource) {
  const surface = [...document.querySelectorAll<HTMLElement>('[data-surface]')].find(
    (el) => el.dataset.surface === r.id,
  )
  if (surface) return segments(surface).text
  return r.body
}
function rangeFor(nodes: Segment[], start: number, end: number) {
  const first = nodes.find((n) => n.end > start)
  const last = nodes.find((n) => n.end >= end)
  if (!first || !last) return
  const range = document.createRange()
  range.setStart(first.node, Math.max(0, start - first.at))
  range.setEnd(last.node, Math.max(0, end - last.at))
  return range
}
function offset(nodes: Segment[], node: Node, at: number) {
  const seg = nodes.find((s) => s.node === node)
  if (seg) return seg.at + at
  const next = nodes.find(
    (s) => s.node === node.childNodes[at] || node.childNodes[at]?.contains(s.node),
  )
  if (next) return next.at
  const prev = nodes.filter((s) => node.contains(s.node)).at(-1)
  return prev?.end
}
export function Surface({
  r,
  kind,
  children,
  ready = true,
  className = '',
}: {
  r: Resource
  kind?: Anchor['kind']
  children: ReactNode
  ready?: boolean
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, select, jump, focusPane, notify, inspect, checkPassages } = useStudio()
  const current = jump?.id === r.id ? jump : null
  const replay = useRef('')
  useLayoutEffect(() => {
    const root = ref.current
    if (!root || !ready) return
    const { text, nodes } = segments(root)
    function selected() {
      const s = window.getSelection()
      if (
        !s ||
        s.rangeCount === 0 ||
        s.isCollapsed ||
        !root?.contains(s.anchorNode) ||
        !root.contains(s.focusNode)
      )
        return
      const range = s.getRangeAt(0)
      const from = offset(nodes, range.startContainer, range.startOffset)
      const to = offset(nodes, range.endContainer, range.endOffset)
      if (from === undefined || to === undefined || from >= to) return
      const headings = [...root.querySelectorAll('h1,h2,h3,h4,h5,h6')]
      const heading = headings
        .filter(
          (h) =>
            h.contains(range.startContainer) ||
            Boolean(
              h.compareDocumentPosition(range.startContainer) & Node.DOCUMENT_POSITION_FOLLOWING,
            ),
        )
        .at(-1)
      const anchor = capture(r, text, from, to, heading?.textContent?.slice(0, 250) ?? '', kind)
      if (!anchor.quote) return
      focusPane(r.id)
      select({ id: r.id, anchor })
    }
    const notes = w.notes.filter(
      (n) =>
        !n.archived &&
        n.target === r.id &&
        n.anchor.page === r.pos &&
        n.anchor.quote &&
        (!kind || n.anchor.kind === kind),
    )
    const ranges = highlighted(text, notes, current?.anchor)
    const found = new Set(ranges.map((m) => m.id))
    checkPassages(
      notes.map((n) => n.id),
      notes.filter((n) => !found.has(n.id)).map((n) => n.id),
    )
    const active: { name: string; range: Range; id: string }[] = []
    let focusRange: Range | undefined
    for (const match of ranges) {
      const range = rangeFor(nodes, match.start, match.end)
      if (!range) continue
      const name = match.focus ? 'visited-passage' : 'mark-' + match.color
      if (match.focus) focusRange = range
      if (typeof Highlight !== 'undefined' && CSS.highlights) {
        if (!CSS.highlights.has(name)) CSS.highlights.set(name, new Highlight())
        const h = CSS.highlights.get(name)!
        if (match.focus) h.priority = 1
        h.add(range)
      }
      active.push({ name, range, id: match.id })
    }
    if (current?.anchor.quote && replay.current !== current.nonce) {
      replay.current = current.nonce
      if (!resolve(text, current.anchor))
        notify('Passage needs review. The original excerpt is preserved.')
      else if (focusRange) {
        const scroller = root.closest('.pane-scroll')
        if (scroller) {
          const box = focusRange.getBoundingClientRect()
          scroller.scrollTop +=
            box.top - scroller.getBoundingClientRect().top - scroller.clientHeight * 0.32
        }
      }
    }
    const click = (e: MouseEvent) => {
      if (!window.getSelection()?.isCollapsed) return
      select(null)
      const target = active.find(
        (a) =>
          a.id !== 'jump' &&
          [...a.range.getClientRects()].some(
            (b) =>
              e.clientX >= b.left &&
              e.clientX <= b.right &&
              e.clientY >= b.top &&
              e.clientY <= b.bottom,
          ),
      )
      if (target) inspect('Notes', r.id, target.id)
    }
    document.addEventListener('selectionchange', selected)
    root.addEventListener('click', click)
    return () => {
      document.removeEventListener('selectionchange', selected)
      root.removeEventListener('click', click)
      for (const a of active) CSS.highlights?.get(a.name)?.delete(a.range)
    }
  }, [
    r,
    ready,
    w.notes,
    current,
    select,
    kind,
    focusPane,
    inspect,
    notify,
    children,
    checkPassages,
  ])
  return (
    <div className={className} ref={ref} data-surface={r.id}>
      {children}
    </div>
  )
}
