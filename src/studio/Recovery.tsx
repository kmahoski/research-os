import { countLabel } from '@/ui/labels'
import { useState } from 'react'
import {
  ArrowCounterClockwise,
  DownloadSimple,
  FileArrowUp,
  CheckCircle,
} from '@phosphor-icons/react'
import { problem, type Package, type AttachmentMap } from '@/domain/model'
import { dismissRecovery, recoveries, type Recovery } from '@/storage/session'
import { collect, createWorkspace } from '@/storage/library'
import { fileChecksum } from '@/io/files'
import { download, exportZip } from '@/io/export'
import { Dialog } from '@/ui/primitives'
import { useStudio } from './context'

function PendingSave({
  entry,
  recover,
  dismiss,
}: {
  entry: Recovery
  recover: (bundle: Package, name?: string) => Promise<void>
  dismiss: () => void
}) {
  const { session } = useStudio()
  const [files, setFiles] = useState<AttachmentMap>(new Map())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirming, confirm] = useState(false)
  const missing = entry.missing.filter((r) => !files.has(r.id))
  const verified = entry.missing.every((r) => entry.digests[r.id])
  async function match(candidates: File[]) {
    setBusy(true)
    setError('')
    try {
      const next = new Map(files)
      for (const candidate of candidates) {
        const options = missing.filter((r) => r.size === candidate.size)
        if (!options.length) continue
        const digest = await fileChecksum(candidate)
        for (const r of options) {
          const expected = entry.digests[r.id]
          if (expected ? digest === expected : candidate.name === r.filename)
            next.set(r.id, candidate)
        }
      }
      if (next.size === files.size)
        setError('No original matched. Choose the unchanged file from the interrupted import.')
      setFiles(next)
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }
  async function restore() {
    setBusy(true)
    setError('')
    try {
      const data = entry.data
      // A partial recovery is always a new copy. Keep the full journal for a later retry.
      const unavailable = new Set(missing.map((r) => r.id))
      const items = data.items.map((r) =>
        unavailable.has(r.id) ? { ...r, attached: false, size: 0 } : r,
      )
      const bundle = await collect(session.key, { ...data, items }, files)
      await recover(bundle, unavailable.size ? undefined : entry.name)
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <fieldset className="stack pending-save" disabled={busy}>
      <p>
        A pending save was found for <strong>{entry.data.name}</strong>.{' '}
        {entry.conflict ? 'Another tab may have saved since then. ' : ''}Recover it in a separate
        workspace to compare.
      </p>
      {entry.missing.length > 0 && (
        <>
          <div className="note-source">
            <strong>
              {files.size} of {countLabel(entry.missing.length, 'original file')} matched
            </strong>
            {missing.slice(0, 5).map((r) => (
              <span key={r.id}>{r.filename || r.title}</span>
            ))}
            {missing.length > 5 && <span>And {missing.length - 5} more</span>}
          </div>
          {missing.length > 0 ? (
            <>
              <p>
                These files were interrupted before they could be saved. Choose the originals to
                reconnect them.{' '}
                {verified
                  ? 'The app checks the contents of each file.'
                  : 'For older saves the app can only check names and sizes.'}
              </p>
              <label className="secondary file-button">
                <FileArrowUp />
                Choose Originals
                <input
                  type="file"
                  multiple
                  onChange={(e) => {
                    const selected = Array.from(e.currentTarget.files ?? [])
                    if (selected.length) void match(selected)
                    e.currentTarget.value = ''
                  }}
                />
              </label>
              <small>
                You can also recover the text, notes, and links now. This recovery entry will remain
                available for the missing files.
              </small>
            </>
          ) : (
            <span className="current-workspace row">
              <CheckCircle />
              All files matched
            </span>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="primary" onClick={restore}>
        {missing.length ? 'Recover Without Missing Files' : 'Recover as New Workspace'}
      </button>
      {confirming ? (
        <>
          <p>This deletes the recovery copy. Your saved workspace will stay intact.</p>
          <div className="row wrap">
            <button className="secondary" onClick={() => confirm(false)}>
              Cancel
            </button>
            <button className="danger destructive" onClick={dismiss}>
              Discard Recovery Copy
            </button>
          </div>
        </>
      ) : (
        <button className="secondary" onClick={() => confirm(true)}>
          Dismiss Copy
        </button>
      )}
    </fieldset>
  )
}

export function SaveRecovery() {
  const { w, session, load, notify, show } = useStudio()
  const [entries, setEntries] = useState(() => recoveries(session.key, w))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirming, confirm] = useState(false)
  const { message, conflict, status } = session.get()
  async function run(job: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await job()
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }
  async function saveCopy(bundle: Package, name?: string) {
    const key = await createWorkspace({
      ...bundle,
      data: { ...bundle.data, name: ('Recovered · ' + bundle.data.name).slice(0, 1000) },
    })
    if (name) dismissRecovery(name)
    else if (status === 'Unsaved') session.discardJournal()
    await load(key)
  }
  return (
    <Dialog
      title={status === 'Unsaved' ? 'Unsaved Changes' : 'Recovery Copies'}
      onClose={() => {
        if (!busy) show(null)
      }}
    >
      <fieldset className="stack" disabled={busy}>
        {error && <p role="alert">{error}</p>}
        {status === 'Unsaved' ? (
          <>
            <p role="alert">{message}</p>
            <p>
              Keep this tab open until your changes are saved or exported. Saving a separate copy
              leaves the other version intact.
            </p>
            <button
              className="primary"
              onClick={() =>
                run(async () => {
                  if (await session.retry()) {
                    show(null)
                    notify('Saved locally')
                  }
                })
              }
            >
              <ArrowCounterClockwise />
              Retry
            </button>
            <button
              className="secondary"
              onClick={() => run(async () => saveCopy(await session.bundle()))}
            >
              Save as New Workspace
            </button>
            <button
              className="secondary"
              onClick={() =>
                run(async () => download(await exportZip(await session.bundle()), 'recovery.zip'))
              }
            >
              <DownloadSimple />
              Download Recovery ZIP
            </button>
            {conflict &&
              (confirming ? (
                <>
                  <p>Discard this tab’s unsaved changes and open the saved version?</p>
                  <div className="row wrap">
                    <button className="secondary" onClick={() => confirm(false)}>
                      Cancel
                    </button>
                    <button
                      className="danger destructive"
                      onClick={() =>
                        run(async () => {
                          session.discardJournal()
                          await load(session.key)
                          show(null)
                        })
                      }
                    >
                      Discard and Reopen
                    </button>
                  </div>
                </>
              ) : (
                <button className="danger" onClick={() => confirm(true)}>
                  Discard My Changes
                </button>
              ))}
          </>
        ) : entries.length ? (
          entries.map((entry) => (
            <PendingSave
              key={entry.name}
              entry={entry}
              recover={(bundle, name) => run(() => saveCopy(bundle, name))}
              dismiss={() => {
                dismissRecovery(entry.name)
                setEntries(entries.filter((r) => r !== entry))
                if (entries.length === 1) show(null)
              }}
            />
          ))
        ) : (
          <p>No recovery copies are available for this workspace.</p>
        )}
        {busy && <small role="status">Working on your local copy…</small>}
      </fieldset>
    </Dialog>
  )
}
