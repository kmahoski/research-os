import { isCode, makeAnchor, type Resource, type Anchor } from './model'

export function capture(
  item: Resource,
  fullText: string,
  start: number,
  end: number,
  section = '',
  kind?: Anchor['kind'],
): Anchor {
  const a = makeAnchor(item)
  const selected = fullText.slice(start, end)
  const quote = selected.trim()
  const from = start + selected.indexOf(quote)
  const to = from + quote.length
  a.kind =
    kind ??
    (a.kind !== 'item' ? a.kind : isCode(item) ? (item.format === 'CSV' ? 'row' : 'code') : 'text')
  if (a.kind === 'code' || a.kind === 'row') {
    const first = fullText.slice(0, from).split('\n').length
    const last = first + quote.split('\n').length - 1
    a.label = (a.kind === 'row' ? 'row ' : 'line ') + first + (last === first ? '' : '–' + last)
  }
  return {
    ...a,
    section,
    quote,
    start: from,
    end: to,
    before: fullText.slice(Math.max(0, from - 48), from),
    after: fullText.slice(to, to + 48),
  }
}
export function locator(a: Anchor, compact = true) {
  if (a.label) return a.label
  if (a.kind === 'page') return (compact ? 'p. ' : 'Page ') + a.page
  if (a.kind === 'chapter') return (compact ? 'ch. ' : 'Chapter ') + a.page
  return a.section
}
export type Match = { start: number; end: number }
// Old offsets alone cannot distinguish two copies after an edit.
// Require unique context whenever the excerpt occurs more than once.
export function resolve(text: string, a: Anchor): Match | null {
  if (!a.quote) return null
  let count = 0,
    unique = -1,
    exact = -1,
    exactCount = 0
  for (let i = text.indexOf(a.quote); i >= 0; i = text.indexOf(a.quote, i + 1)) {
    unique = i
    count++
    const end = i + a.quote.length
    if (
      (a.before || a.after) &&
      text.slice(Math.max(0, i - a.before.length), i) === a.before &&
      text.slice(end, end + a.after.length) === a.after
    ) {
      exact = i
      exactCount++
    }
  }
  const start = count === 1 ? unique : exactCount === 1 ? exact : -1
  return start === -1 ? null : { start, end: start + a.quote.length }
}
export function highlighted(
  text: string,
  anchors: { anchor: Anchor; color: number; id: string }[],
  focus?: Anchor,
) {
  const ranges = anchors.flatMap(({ anchor, color, id }) => {
    const hit = resolve(text, anchor)
    return hit ? [{ ...hit, color, id, focus: false }] : []
  })
  if (focus) {
    const hit = resolve(text, focus)
    if (hit) {
      const matching = ranges.find((r) => r.start === hit.start && r.end === hit.end)
      ranges.push({ ...hit, color: matching?.color ?? 0, id: 'jump', focus: true })
    }
  }
  return ranges
}
