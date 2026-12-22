import type { Resource } from '../domain/model'

export type Position = { anchor: number; head: number; top: number; preview: number }
export type Revision = Pick<Resource, 'body' | 'links' | 'eol' | 'breaks'> & { selection: Position }
type History = { undo: Revision[]; redo: Revision[]; last: number }
const initial = (): Position => ({ anchor: 0, head: 0, top: 0, preview: 0 })

// Cursor and scroll changes do not change resource revisions, or compete with another tab.
export class Desk {
  private focusOnOpen: string | null = null
  private history = new Map<string, History>()
  private positions = new Map<string, Position>()
  private readonly prefix: string
  constructor(key: string) {
    this.prefix = 'ros/view/' + key + '/'
  }
  requestFocus(id: string) {
    this.focusOnOpen = id
  }
  takeFocus(id: string) {
    if (this.focusOnOpen !== id) return false
    this.focusOnOpen = null
    return true
  }
  position(id: string): Position {
    if (!this.positions.has(id)) {
      try {
        const saved = JSON.parse(localStorage.getItem(this.prefix + id) || 'null')
        if (
          saved &&
          ['anchor', 'head', 'top', 'preview'].every(
            (k) => Number.isFinite(saved[k]) && saved[k] >= 0,
          )
        )
          this.positions.set(id, saved)
      } catch {}
    }
    return this.positions.get(id) ?? initial()
  }
  move(id: string, update: Partial<Position>) {
    const p = { ...this.position(id), ...update }
    this.positions.set(id, p)
    try {
      localStorage.setItem(this.prefix + id, JSON.stringify(p))
    } catch {}
  }
  private stack(id: string) {
    if (!this.history.has(id)) this.history.set(id, { undo: [], redo: [], last: 0 })
    return this.history.get(id)!
  }
  private frame(r: Resource): Revision {
    return {
      body: r.body,
      links: r.links,
      eol: r.eol,
      breaks: r.breaks,
      selection: this.position(r.id),
    }
  }
  changed(r: Resource, typing = false) {
    const s = this.stack(r.id)
    if (!typing || Date.now() - s.last > 600) {
      s.undo.push(this.frame(r))
      let length = 0
      for (let i = s.undo.length - 1; i >= 0; i--) {
        length += s.undo[i].body.length
        // Even a very large draft needs one undo step for citation insertion.
        if (i < s.undo.length - 1 && (length > 12_000_000 || s.undo.length - i > 150)) {
          s.undo.splice(0, i + 1)
          break
        }
      }
    }
    s.last = typing ? Date.now() : 0
    s.redo = []
  }
  can(id: string, direction: 'undo' | 'redo') {
    return this.stack(id)[direction].length > 0
  }
  step(r: Resource, direction: 'undo' | 'redo') {
    const s = this.stack(r.id)
    const revision = s[direction].pop()
    if (!revision) return
    s[direction === 'undo' ? 'redo' : 'undo'].push(this.frame(r))
    s.last = 0
    this.move(r.id, revision.selection)
    return revision
  }
}
