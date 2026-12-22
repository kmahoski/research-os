import { countLabel } from '@/ui/labels'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  CheckCircle,
  DownloadSimple,
  UploadSimple,
  Trash,
  FolderOpen,
  Books,
  WarningCircle,
  HardDrive,
  Palette,
  Keyboard,
  Database,
  Info,
} from '@phosphor-icons/react'
import { useStudio } from './context'
import { createWorkspace, listWorkspaces, type Summary } from '@/storage/library'
import { recoveries } from '@/storage/session'
import { emptyPackage, problem, type Package } from '@/domain/model'
import { example } from '@/domain/example'
import { previewZip } from '@/io/archive'
import { download, exportZip } from '@/io/export'

import { RemoveLocal } from './Workspaces'
import { Appearance } from './Appearance'

export function Settings() {
  const { w, session, load, show, notify, edit, modal } = useStudio()
  const status = session.get().status
  const pending = useMemo(
    () => (!modal && status === 'Saved Locally' ? recoveries(session.key, w).length : 0),
    [modal, session, status, w],
  )
  const [list, setList] = useState<Summary[]>([])
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof previewZip>>>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [title, setTitle] = useState(w.name)
  useEffect(() => {
    listWorkspaces()
      .then(setList)
      .catch((e) => setError(problem(e)))
  }, [])
  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      if (!(await session.flush())) {
        show({ name: 'Save' })
        return
      }
      await fn()
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }
  const start = (bundle: Package) => run(async () => load(await createWorkspace(bundle)))
  const [removing, remove] = useState<Summary>()
  const attached = w.items.filter((i) => i.attached)
  const total = attached.reduce((sum, item) => sum + item.size, 0)
  const size =
    total >= 1048576 ? (total / 1048576).toFixed(1) + ' MiB' : Math.ceil(total / 1024) + ' KiB'
  return (
    <div className="settings page-body">
      <div className="page-heading">
        <h1>Settings</h1>
        <button className="secondary" onClick={() => show({ name: 'Shortcuts' })}>
          <Keyboard />
          Keyboard Shortcuts
        </button>
      </div>
      {removing && (
        <RemoveLocal
          workspace={removing}
          cancel={() => remove(undefined)}
          done={() => {
            remove(undefined)
            setList((old) => old.filter((row) => row.id !== removing.id))
            notify('Workspace removed')
          }}
        />
      )}
      <p className="muted">
        Public edition · Data lives in this browser profile on this address. Back up before clearing
        site data or moving computers.
      </p>
      <fieldset disabled={busy}>
        <section>
          <h2>
            <Database /> Workspace Backup
          </h2>
          <div className="workspace-summary">
            <strong>{w.name}</strong>
            <small>
              {countLabel(w.items.length, 'resource')} · {countLabel(w.notes.length, 'note')} ·{' '}
              {countLabel(w.versions.length, 'snapshot')} · {countLabel(attached.length, 'file')} (
              {size})
            </small>
          </div>
          <p>
            Import a Studio export or a Research OS backup. Each restore creates a separate
            workspace.
          </p>
          <div className="row wrap">
            <button
              className="primary"
              onClick={() =>
                run(async () => download(await exportZip(await session.bundle()), w.name + '.zip'))
              }
            >
              <DownloadSimple />
              Export Workspace ZIP
            </button>
            <label className="secondary file-button">
              <UploadSimple />
              Import Workspace ZIP
              <input
                type="file"
                accept=".zip"
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0]
                  e.currentTarget.value = ''
                  if (!file) return
                  setPreview(undefined)
                  void run(async () => {
                    const result = await previewZip(file, file.name.replace(/\.zip$/i, ''))
                    setPreview(result)
                    setName(result.data.name)
                  })
                }}
              />
            </label>
          </div>
          {pending > 0 && (
            <button className="text-action recovery-access" onClick={() => show({ name: 'Save' })}>
              Review Recovery Copies ({pending})
            </button>
          )}
          {busy && <p role="status">Checking local data…</p>}
          {error && <p role="alert">{error}</p>}
          {preview && (
            <div className="import-preview">
              <h3>{preview.legacy ? 'Studio v1' : 'Research OS v2'} · Import Preview</h3>
              <p>
                {countLabel(preview.data.items.length, 'resource')} ·{' '}
                {countLabel(preview.data.notes.length, 'note')} ·{' '}
                {countLabel(preview.data.projects.length, 'project')} ·{' '}
                {countLabel(preview.data.tabs.length, 'tab')} ·{' '}
                {countLabel(preview.data.versions.length, 'snapshot')} ·{' '}
                {countLabel(preview.files.size, 'file')}
              </p>
              {preview.warnings.map((m, i) => (
                <p role="alert" key={i}>
                  <WarningCircle /> {m}
                </p>
              ))}
              <label>
                Workspace Name
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
              </label>
              <div className="buttons">
                <button className="secondary" onClick={() => setPreview(undefined)}>
                  Cancel
                </button>
                <button
                  className="primary"
                  disabled={!name.trim()}
                  onClick={() =>
                    start({ data: { ...preview.data, name: name.trim() }, files: preview.files })
                  }
                >
                  Restore to New Workspace
                </button>
              </div>
            </div>
          )}
        </section>
        <section>
          <h2>
            <HardDrive />
            Local Workspaces
          </h2>
          <label htmlFor="workspace-title" className="rename-label">
            Current Workspace Name
          </label>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault()
              edit((d) => {
                d.name = title.trim()
              })
              notify('Workspace renamed')
            }}
          >
            <input
              id="workspace-title"
              value={title}
              maxLength={100}
              onChange={(e) => setTitle(e.target.value)}
            />
            <button className="secondary" disabled={!title.trim() || title.trim() === w.name}>
              Rename
            </button>
          </form>
          {list.map((s) => (
            <div key={s.id} className="work-row">
              <div className="grow">
                <strong>{s.id === session.key ? w.name : s.name}</strong>
                <div className="muted">
                  {countLabel(s.items, 'resource')} · {countLabel(s.notes, 'note')}
                </div>
              </div>
              {s.id === session.key ? (
                <span className="row current-workspace">
                  <CheckCircle />
                  Current
                </span>
              ) : (
                <>
                  <button className="secondary" onClick={() => run(() => load(s.id))}>
                    Open
                    <ArrowRight />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={'Remove ' + s.name}
                    onClick={() => remove(s)}
                  >
                    <Trash />
                  </button>
                </>
              )}
            </div>
          ))}
          <div className="row wrap">
            <button className="secondary" onClick={() => show({ name: 'Blank' })}>
              <FolderOpen />
              Start Blank
            </button>
            <button className="secondary" onClick={() => start(emptyPackage(example()))}>
              <Books />
              Explore Example
            </button>
          </div>
        </section>
        <section>
          <h2>
            <Palette />
            Appearance
          </h2>
          <Appearance />
        </section>
        <section>
          <h2>
            <Info />
            About Research OS
          </h2>
          <p>
            Local profile. No accounts, remote previews, or AI requests. Example projects contain
            fictional teaching material. Remove a sample workspace after switching to a different
            workspace.
          </p>
          <a href="/notices.txt" target="_blank" rel="noreferrer">
            Third-Party Licenses
          </a>
        </section>
      </fieldset>
    </div>
  )
}
