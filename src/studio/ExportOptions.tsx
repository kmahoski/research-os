import { useState } from 'react'
import {
  FileArrowDown,
  FileCode,
  FileZip,
  Note,
  Quotes,
  ArrowDown,
  type Icon,
} from '@phosphor-icons/react'
import { fileName, draftZip, download, matchingBib, notesMarkdown } from '@/io/export'
import { bibtex } from '@/io/bibtex'
import { problem, sourceText, type Resource } from '@/domain/model'
import { attachment } from '@/storage/library'
import { Dialog, Kind } from '@/ui/primitives'
import { useStudio } from './context'

export function ExportOptions({ r }: { r: Resource }) {
  const { session, w } = useStudio()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const options: {
    label: string
    icon: Icon
    detail: string
    filename: string
    create: () => string | Blob | Promise<Blob>
  }[] = []
  const name = fileName(r)
  if (r.attached)
    options.push({
      label: 'Download Original',
      icon: FileArrowDown,
      detail: 'Unmodified file · ' + name,
      filename: name,
      create: () => session.pending(r.id) ?? attachment(session.key, r.id),
    })
  if (r.authored || r.body) {
    options.push({
      label: 'Download Source',
      icon: FileCode,
      detail: 'Current source · ' + name,
      filename: name,
      create: () => sourceText(r),
    })
    if (r.format === 'Markdown' || r.format === 'LaTeX') {
      options.push(
        {
          label: 'Matching BibTeX',
          icon: Quotes,
          detail: 'References cited in this document',
          filename: 'references.bib',
          create: () => matchingBib(w, r),
        },
        {
          label: 'Source and BibTeX ZIP',
          icon: FileZip,
          detail: 'Editable source and references.bib',
          filename: r.title + '.zip',
          create: () => draftZip(w, r),
        },
      )
    }
  }
  if (r.reference && r.key)
    options.push({
      label: 'Export Reference',
      icon: Quotes,
      detail: 'BibTeX · @' + r.key,
      filename: 'reference.bib',
      create: () => bibtex([r]),
    })
  options.push({
    label: 'Export Notes',
    icon: Note,
    detail: 'Excerpts and commentary · Markdown',
    filename: 'notes.md',
    create: () => notesMarkdown(w, r.id),
  })
  return (
    <Dialog title="Export">
      <div className="export-name row">
        <Kind r={r} />
        <strong>{r.title}</strong>
      </div>
      {options.map(({ label, icon: Icon, detail, create, filename }) => (
        <button
          key={label}
          className="result export-choice"
          aria-label={label}
          disabled={!!busy}
          onClick={async () => {
            setError('')
            setBusy(label)
            try {
              download(await create(), filename)
            } catch (e) {
              setError(problem(e))
            } finally {
              setBusy('')
            }
          }}
        >
          <Icon size={20} />
          <span className="grow">
            {label}
            <small>{busy === label ? 'Preparing file…' : detail}</small>
          </span>
          <ArrowDown size={16} />
        </button>
      ))}
      {error && <p role="alert">{error}</p>}
    </Dialog>
  )
}
