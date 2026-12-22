import { produce } from 'immer'
import {
  now,
  problem,
  uid,
  resourceSchema,
  limitProblem,
  workspaceSchema,
  type Resource,
  type Workspace,
  type AttachmentMap,
} from '../domain/model'
import { Conflict, applyDelta, collect, diff, groups, persist, type Delta } from './library'

type State = {
  data: Workspace
  status: 'Saved Locally' | 'Saving' | 'Unsaved'
  message: string
  conflict: boolean
}
type Journal = { key: string; base: number; delta: Delta; digests?: Record<string, string> }
export type Recovery = {
  name: string
  data: Workspace
  conflict: boolean
  missing: Resource[]
  digests: Record<string, string>
}
const prefix = 'ros/recover/'
export function recoveries(key: string, base: Workspace) {
  const found: Recovery[] = []
  const savedFiles = new Set(base.items.filter((r) => r.attached).map((r) => r.id))
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const name = localStorage.key(i)
      if (!name?.startsWith(prefix)) continue
      try {
        const j: Journal = JSON.parse(localStorage.getItem(name)!)
        if (j.key !== key) continue
        const data = applyDelta(base, j.delta)
        const missing = data.items.filter((r) => r.attached && !savedFiles.has(r.id))
        found.push({ name, data, conflict: j.base !== base.rev, missing, digests: j.digests ?? {} })
      } catch {
        /* An interrupted journal must never prevent loading the committed workspace. */
      }
    }
  } catch {}
  return found
}
export function dismissRecovery(name: string) {
  try {
    localStorage.removeItem(name)
  } catch {}
}
function validateChanges(w: Workspace, old: Workspace) {
  for (const group of groups) {
    if (w[group] === old[group]) continue
    const error = limitProblem(group, w[group].length)
    if (error) throw new Error(error)
    const oldRows = new Map(old[group].map((r) => [r.id, r]))
    for (const row of w[group]) {
      if (oldRows.get(row.id) === row) continue
      if (group === 'items') resourceSchema.parse(row)
      else workspaceSchema.shape[group].element.parse(row)
    }
  }
}
export type Edit = (data: Workspace) => void
export class Session {
  readonly key: string
  private journal = prefix + uid()
  private saved: Workspace
  private view: State
  private files: AttachmentMap = new Map()
  private digests = new Map<string, string>()
  private listeners = new Set<() => void>()
  private writing: Promise<void> | null = null
  constructor(key: string, data: Workspace) {
    this.key = key
    this.saved = data
    this.view = { data, status: 'Saved Locally', message: '', conflict: false }
  }
  get = () => this.view
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  private set(update: Partial<State>) {
    this.view = { ...this.view, ...update }
    this.listeners.forEach((fn) => fn())
  }
  private remember(data: Workspace) {
    try {
      localStorage.setItem(
        this.journal,
        JSON.stringify({
          key: this.key,
          base: this.saved.rev,
          delta: diff(this.saved, data),
          digests: Object.fromEntries(this.digests),
        } satisfies Journal),
      )
    } catch {
      /* Quota or blocked storage. Keep the in-memory draft and warn before leaving. */
    }
  }
  edit = (change: Edit, files?: AttachmentMap, digests?: ReadonlyMap<string, string>) => {
    const old = this.view.data
    const changed = produce(old, (draft) => {
      change(draft)
    })
    if (old === changed) return
    const next = produce(changed, (draft) => {
      draft.rev++
      for (const group of ['items', 'notes', 'projects'] as const) {
        if (changed[group] === old[group]) continue
        const before = new Map<string, { id: string }>(old[group].map((r) => [r.id, r]))
        changed[group].forEach((r, i) => {
          if (before.has(r.id) && before.get(r.id) !== r) {
            draft[group][i].revision++
            draft[group][i].updated = now()
          }
        })
      }
    })
    validateChanges(next, old)
    if (files)
      for (const [id, file] of files) {
        this.files.set(id, file)
        const digest = digests?.get(id)
        if (digest) this.digests.set(id, digest)
      }
    this.remember(next)
    if (this.view.status === 'Unsaved') {
      this.set({ data: next })
      return
    }
    this.set({ data: next, status: 'Saving' })
    void this.flush()
  }
  private async write() {
    while (this.saved !== this.view.data) {
      const data = this.view.data
      const pending = new Map(this.files)
      try {
        await persist(this.key, this.saved, data, pending)
        this.saved = data
        for (const id of pending.keys()) {
          this.files.delete(id)
          this.digests.delete(id)
        }
        if (this.saved === this.view.data) {
          dismissRecovery(this.journal)
          this.set({ status: 'Saved Locally', message: '', conflict: false })
        } else this.remember(this.view.data)
      } catch (error) {
        this.remember(this.view.data)
        this.set({
          status: 'Unsaved',
          message: problem(error) || 'Storage unavailable',
          conflict: error instanceof Conflict,
        })
        return
      }
    }
  }
  flush = async (): Promise<boolean> => {
    if (!this.writing) {
      this.writing = this.write().finally(() => {
        this.writing = null
      })
    }
    await this.writing
    if (this.view.status === 'Saving' && this.saved !== this.view.data) return this.flush()
    return this.view.status === 'Saved Locally'
  }
  retry = () => {
    if (this.view.status !== 'Unsaved') return this.flush()
    this.set({ status: 'Saving' })
    return this.flush()
  }
  discardJournal = () => dismissRecovery(this.journal)
  bundle = () => collect(this.key, this.view.data, this.files)
  pending = (id: string) => this.files.get(id)
}
