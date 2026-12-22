import { countLabel } from '@/ui/labels'
import { useState } from 'react'
import { DownloadSimple, Trash, WarningCircle } from '@phosphor-icons/react'
import { blank, emptyPackage, problem } from '@/domain/model'
import {
  createWorkspace,
  readWorkspace,
  collect,
  removeWorkspace,
  type Summary,
} from '@/storage/library'
import { recoveries } from '@/storage/session'
import { download, exportZip } from '@/io/export'
import { Buttons, Dialog } from '@/ui/primitives'
import { useStudio } from './context'

export function BlankWorkspace() {
  const { session, load, show } = useStudio()
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Dialog
      title="Start Blank"
      onClose={() => {
        if (!busy) show(null)
      }}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy) return
          setBusy(true)
          try {
            if (!(await session.flush())) {
              show({ name: 'Save' })
              return
            }
            await load(await createWorkspace(emptyPackage(blank(value.trim() || 'My Workspace'))))
          } catch (e) {
            setError(problem(e))
          } finally {
            setBusy(false)
          }
        }}
      >
        <p>
          Start an empty library in this browser. You can return to your current workspace from
          Settings.
        </p>
        <label>
          New Workspace Name
          <input
            data-autofocus
            value={value}
            maxLength={100}
            placeholder="My Workspace"
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <fieldset disabled={busy}>
          <Buttons>
            <button className="primary">Create Workspace</button>
          </Buttons>
        </fieldset>
      </form>
    </Dialog>
  )
}

export function RemoveLocal({
  workspace: s,
  cancel,
  done,
}: {
  workspace: Summary
  cancel: () => void
  done: () => void
}) {
  const [backed, setBacked] = useState<number>()
  const [checked, confirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function proceed() {
    setError('')
    setBusy(true)
    try {
      const data = await readWorkspace(s.id)
      if (recoveries(s.id, data).length) {
        throw new Error(
          'This workspace has pending changes. Open it and review the recovery copies before removing it.',
        )
      }
      if (backed === undefined) {
        if (data.rev !== s.rev)
          throw new Error('This workspace changed. Reopen Settings and review its contents.')
        const backup = await exportZip(await collect(s.id, data))
        download(backup, data.name + '-backup.zip')
        setBacked(data.rev)
      } else if (checked) {
        await removeWorkspace(s.id, backed)
        try {
          for (const stored of Object.keys(localStorage))
            if (stored.startsWith('ros/view/' + s.id + '/')) localStorage.removeItem(stored)
        } catch {}
        done()
      }
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={backed === undefined ? 'Back Up Before Removal' : 'Remove Workspace?'}
      onClose={() => {
        if (!busy) cancel()
      }}
    >
      <div className="stack">
        <div className="note-source">
          <strong>{s.name}</strong>
          <span>
            {countLabel(s.items, 'resource')} · {countLabel(s.notes, 'note')}
          </span>
        </div>
        {backed === undefined ? (
          <p>
            Download a complete ZIP before removing this workspace. Nothing will be removed until
            you confirm the backup.
          </p>
        ) : (
          <>
            <p>
              <WarningCircle size={18} /> This permanently removes the workspace and all its files
              from this browser. You can restore it later using the ZIP.
            </p>
            <fieldset className="checklist">
              <label>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => confirm(e.target.checked)}
                />
                I verified that the backup ZIP was saved.
              </label>
            </fieldset>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="buttons">
          <button className="secondary" onClick={cancel} disabled={busy}>
            Cancel
          </button>
          {backed === undefined ? (
            <button className="primary" disabled={busy} onClick={proceed}>
              <DownloadSimple />
              Download Backup
            </button>
          ) : (
            <button className="danger destructive" disabled={busy || !checked} onClick={proceed}>
              <Trash />
              Remove Workspace
            </button>
          )}
        </div>
      </div>
    </Dialog>
  )
}
