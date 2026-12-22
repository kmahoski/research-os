import {
  ArrowCounterClockwise,
  ArrowClockwise,
  ListBullets,
  ClockCounterClockwise,
} from '@phosphor-icons/react'
import { ArchiveProject } from './Projects'
import { Search } from './Search'
import { History, ArchiveItem, Outline } from './History'
import { BlankWorkspace } from './Workspaces'
import { New, ProjectsMenu, ProjectForm, ResourceForm } from './Create'
import { FileImport, BibImport } from './Imports'
import { useStudio } from './context'
import { SaveRecovery } from './Recovery'
import { Appearance } from './Appearance'
import { NoteForm } from './Notes'
import { Insert } from './Insert'
import { Dialog } from '@/ui/primitives'
import { Contents } from '@/reader/Contents'
import { getItem } from '@/domain/model'
import { ExportOptions } from './ExportOptions'

function Shortcuts() {
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'
  const keys = [
    ['Search workspace', mod, 'K'],
    ['Settings', mod, ','],
    ['Show or hide navigation', mod, '\\'],
    ['Focus mode', mod, 'Shift', 'F'],
    ['Find in source', mod, 'F'],
    ['Go to line in source', mod, mod === '⌘' ? 'Option' : 'Alt', 'G'],
    ['Undo', mod, 'Z'],
    ['Redo', mod, 'Shift', 'Z'],
    ['Choose search result', '↑', '↓', 'Enter'],
    ['Change page in reader', '←', '→'],
    ['Resize selected divider', '←', '→'],
    ['Reset selected divider', 'Home'],
    ['Close or exit focus mode', 'Esc'],
    ['Keyboard shortcuts', '?'],
  ]
  return (
    <Dialog title="Keyboard Shortcuts">
      <div className="shortcut-list">
        {keys.map(([action, ...inputs]) => (
          <div className="display-row" key={action}>
            {action}
            <span className="row">
              {inputs.map((input) => (
                <kbd key={input}>{input}</kbd>
              ))}
            </span>
          </div>
        ))}
      </div>
    </Dialog>
  )
}

export function Dialogs() {
  const { modal, w, desk, show, undo } = useStudio()

  const r = getItem(w, modal?.item)
  if (!modal) return null
  switch (modal.name) {
    case 'Appearance':
      return (
        <Dialog title="Appearance">
          <Appearance />
        </Dialog>
      )
    case 'Save':
      return <SaveRecovery />
    case 'Note':
      return <NoteForm />
    case 'Insert':
      return <Insert />
    case 'Contents':
    case 'Bookmarks':
      return r && <Contents r={r} bookmarks={modal.name === 'Bookmarks'} />
    case 'Document Actions':
      return (
        r && (
          <Dialog title="Document Actions">
            <button
              className="result"
              disabled={!desk.can(r.id, 'undo')}
              onClick={() => {
                undo(r.id, 'undo')
                show(null)
              }}
            >
              <ArrowCounterClockwise />
              Undo
            </button>
            <button
              className="result"
              disabled={!desk.can(r.id, 'redo')}
              onClick={() => {
                undo(r.id, 'redo')
                show(null)
              }}
            >
              <ArrowClockwise />
              Redo
            </button>
            <button className="result" onClick={() => show({ name: 'Outline', item: r.id })}>
              <ListBullets />
              Outline
            </button>
            <button className="result" onClick={() => show({ name: 'History', item: r.id })}>
              <ClockCounterClockwise />
              Snapshots
            </button>
          </Dialog>
        )
      )
    case 'History':
      return r && <History r={r} />
    case 'Archive Project':
      return <ArchiveProject />
    case 'Archive':
      return r && <ArchiveItem r={r} />
    case 'Outline':
      return r && <Outline r={r} />
    case 'Projects':
      return <ProjectsMenu />
    case 'Resource':
      return <ResourceForm />
    case 'Project':
      return <ProjectForm />
    case 'BibTeX':
      return <BibImport />
    case 'Files':
      return <FileImport />
    case 'Export':
      return r && <ExportOptions r={r} />
    case 'Shortcuts':
      return <Shortcuts />
    case 'Blank':
      return <BlankWorkspace />
    case 'New':
      return <New />
    case 'Split':
      return <Search pair />
    case 'Search':
      return <Search />
  }
}
