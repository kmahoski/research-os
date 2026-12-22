import { createContext, useContext, type Dispatch, type SetStateAction } from 'react'
import type { Workspace, Resource, Anchor } from '../domain/model'
import type { Session, Edit } from '../storage/session'
import type { Desk } from '../editor/history'
import type { PageState } from './viewMemory'
import type { Preferences } from './preferences'

export const routes = [
  'Home',
  'Library',
  'Documents',
  'Notes',
  'References',
  'Research Assets',
  'Experiments',
  'Knowledge Graph',
  'AI Assistant',
  'Projects',
] as const
export type Route = (typeof routes)[number] | 'Studio' | 'Settings' | 'Archive'
export type InspectorTab = 'Notes' | 'Details' | 'Related'
export type Modal = {
  name:
    | 'Blank'
    | 'New'
    | 'Resource'
    | 'Note'
    | 'Insert'
    | 'History'
    | 'Export'
    | 'Project'
    | 'Files'
    | 'Search'
    | 'Split'
    | 'Archive'
    | 'Archive Project'
    | 'BibTeX'
    | 'Appearance'
    | 'Shortcuts'
    | 'Projects'
    | 'Outline'
    | 'Bookmarks'
    | 'Contents'
    | 'Document Actions'
    | 'Save'
  id?: string
  item?: string
  type?: string
  anchor?: Anchor
  color?: number
  files?: File[]
}
export type Destination = { id: string; anchor: Anchor; nonce: string }
export type Selection = { id: string; anchor: Anchor }
export type PromptDraft = { question: string; chosen: string[]; passage: Selection | null }
export type StudioState = {
  prefs: Preferences
  change: (values: Partial<Preferences>) => void
  pages: Map<Route, Partial<PageState>>
  prompt: PromptDraft
  setPrompt: Dispatch<SetStateAction<PromptDraft>>
  w: Workspace
  session: Session
  desk: Desk
  edit: Session['edit']
  load: (key?: string) => Promise<void>
  route: Route
  go: (route: Route) => void
  open: (id: string, anchor?: Anchor) => void
  back: (() => void) | null
  jump: Destination | null
  clearJump: () => void
  select: (selection: Selection | null) => void
  selection: Selection | null
  review: ReadonlySet<string>
  checkPassages: (ids: string[], missing: string[]) => void
  modal: Modal | null
  show: (modal: Modal | null) => void
  notify: (message: string) => void
  patch: (id: string, change: Partial<Resource>) => void
  undo: (id: string, kind: 'undo' | 'redo') => void
  inspect: (tab: InspectorTab | null, id?: string, noteId?: string) => void
  requestedNote: { id: string; nonce: string } | null
  inspector: InspectorTab | null
  inspected?: Resource
  split: (source: string, draft: string, prepare?: Edit) => void
  mobile: boolean
  focus: boolean
  focused: string | null
  focusPane: (id: string) => void
  color: number
  setColor: (value: number) => void
}
export const Context = createContext<StudioState | null>(null)
export function useStudio() {
  const s = useContext(Context)
  if (!s) throw new Error('Missing studio context')
  return s
}
