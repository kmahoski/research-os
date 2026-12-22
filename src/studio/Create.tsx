import { useState } from 'react'
import {
  FileText,
  NotePencil,
  FolderPlus,
  Quotes,
  Cube,
  Flask,
  FileArrowUp,
  BookOpen,
  ArrowRight,
  FolderSimple,
  Check,
  Folders,
} from '@phosphor-icons/react'
import {
  assetTypes,
  types,
  documentTypes,
  byId,
  getItem,
  resource,
  recordBase,
  limitProblem,
  sources,
  splitList,
  safeUrl,
  keyPattern,
  showItem,
  problem,
  type Resource,
} from '@/domain/model'
import { duplicate, suggestKey, normalizeDoi } from '@/io/bibtex'
import { FilterSearch } from './Resources'
import { contains } from '@/domain/search'
import { useStudio, type Modal } from './context'
import { Buttons, Dialog } from '@/ui/primitives'

export function New() {
  const { show } = useStudio()
  const actions: [string, typeof FileText, Modal][] = [
    ['Document', FileText, { name: 'Resource', type: 'Document' }],
    ['Import Files', FileArrowUp, { name: 'Files' }],
    ['Standalone Note', NotePencil, { name: 'Note' }],
    ['Reference', Quotes, { name: 'Resource', type: 'Reference' }],
    ['Web Reference', BookOpen, { name: 'Resource', type: 'Web Reference' }],
    ['Research Asset', Cube, { name: 'Resource', type: 'Asset' }],
    ['Experiment', Flask, { name: 'Resource', type: 'Experiment' }],
    ['Project', FolderPlus, { name: 'Project' }],
  ]
  return (
    <Dialog title="New">
      <div
        className="new-choices"
        role="group"
        aria-label="New Item"
        onKeyDown={(e) => {
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
          const choices = Array.from(e.currentTarget.querySelectorAll('button'))
          const current = choices.indexOf(e.target as HTMLButtonElement)
          const next =
            e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? choices.length - 1
                : (current + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length
          e.preventDefault()
          choices[next]?.focus()
        }}
      >
        {actions.map(([label, Icon, target], index) => (
          <button
            className="result new-option"
            data-autofocus={index === 0 ? true : undefined}
            key={label}
            onClick={() => show(target)}
          >
            <span className="option-icon">
              <Icon size={19} weight="duotone" />
            </span>
            <span className="grow">{label}</span>
            <ArrowRight size={16} />
          </button>
        ))}
      </div>
    </Dialog>
  )
}
export function ProjectsMenu() {
  const { w, show, edit, go, route } = useStudio()
  function choose(id: string | null) {
    edit((d) => {
      d.project = id
    })
    show(null)
    if (route === 'Studio') go('Projects')
  }
  return (
    <Dialog title="Switch Project">
      <button className="result" aria-pressed={!w.project} onClick={() => choose(null)}>
        <Folders /> <span className="grow">All Projects</span>
        {!w.project && <Check />}
      </button>
      {w.projects
        .filter((p) => !p.archived)
        .map((p) => (
          <button
            key={p.id}
            className="result"
            aria-pressed={w.project === p.id}
            onClick={() => choose(p.id)}
          >
            <FolderSimple weight="duotone" />
            <span className="grow">{p.name}</span>
            {w.project === p.id && <Check />}
          </button>
        ))}
      <button className="result text-action" onClick={() => show({ name: 'Project' })}>
        <FolderPlus />
        New Project
      </button>
    </Dialog>
  )
}
export function ProjectForm() {
  const { w, modal, edit, show, go } = useStudio()
  const prev = byId(w.projects, modal?.id)
  const [name, setName] = useState(prev?.name ?? '')
  const limit = prev ? '' : limitProblem('projects', w.projects.length + 1)
  const duplicate = w.projects.some(
    (p) => p.id !== prev?.id && p.name.toLowerCase() === name.trim().toLowerCase(),
  )
  return (
    <Dialog title={prev ? 'Rename Project' : 'New Project'}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim() || duplicate || limit) return
          const p = { ...(prev ?? recordBase()), name: name.trim() }
          edit((d) => {
            if (prev) byId(d.projects, prev.id)!.name = p.name
            else {
              d.projects.push(p)
              if (modal?.item) getItem(d, modal.item)!.projects.push(p.id)
              else d.project = p.id
            }
          })
          show(null)
          if (!modal?.item) go('Projects')
        }}
      >
        <label>
          Project Name
          <input
            required
            data-autofocus
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {duplicate && <p role="alert">This project name is in use.</p>}
        {limit && <p role="alert">{limit}</p>}
        <Buttons>
          <button className="primary" disabled={duplicate || !!limit || !name.trim()}>
            {prev ? 'Rename' : 'Create Project'}
          </button>
        </Buttons>
      </form>
    </Dialog>
  )
}

function defaults(type: string): Partial<Resource> {
  switch (type) {
    case 'Asset':
      return { type: 'Code', format: 'Python', authored: false }
    case 'Experiment':
      return { type, format: 'Markdown', authored: false }
    case 'Web Reference':
    case 'Reference':
      return {
        type: type === 'Reference' ? 'Paper' : type,
        format: 'Reference',
        reference: true,
        authored: false,
      }
    default:
      return { type: 'Document' }
  }
}
function Memberships({
  title,
  choices,
  values,
  change,
}: {
  title: string
  choices: { id: string; label: string }[]
  values: string[]
  change: (values: string[]) => void
}) {
  const [query, setQuery] = useState('')
  const [limit, more] = useState(48)
  if (!choices.length) return null
  const visible = query ? choices.filter((v) => contains(v.label, query)) : choices
  const checked = new Set(values)
  return (
    <fieldset className="checklist memberships">
      <legend>{title}</legend>
      {choices.length > 10 && (
        <div className="filters">
          <FilterSearch label={'Search ' + title} value={query} onChange={setQuery} />
          <small role="status">{values.length} selected</small>
        </div>
      )}
      <div className="grid-checks">
        {visible.slice(0, limit).map((v) => (
          <label key={v.id}>
            <input
              type="checkbox"
              checked={checked.has(v.id)}
              onChange={(e) =>
                change(e.target.checked ? [...values, v.id] : values.filter((id) => id !== v.id))
              }
            />
            {v.label}
          </label>
        ))}
      </div>
      {!visible.length && <small>No matches for this search.</small>}
      {visible.length > limit && (
        <button type="button" className="text-action" onClick={() => more(limit + 48)}>
          Show More
        </button>
      )}
    </fieldset>
  )
}
const fields = ['Question', 'Inputs', 'Configuration', 'Method', 'Outcomes', 'Limitations']
export function ResourceForm() {
  const { w, modal, edit, show, open, desk, notify } = useStudio()
  const prev = getItem(w, modal?.item)
  const kind = modal?.type || 'Document'
  const doc = kind === 'Document'
  const asset = kind === 'Asset'
  const experiment = kind === 'Experiment'
  const [r, set] = useState<Resource>(
    () =>
      prev || resource({ title: '', ...defaults(kind), projects: w.project ? [w.project] : [] }),
  )
  const [tags, setTags] = useState(r.tags.join(', '))
  const [error, setError] = useState('')
  const [body, setBody] = useState(r.body)
  const link = ['Application', 'Repository', 'Model', 'Other'].includes(r.type)
  const key = r.key.trim() || (r.reference ? suggestKey(w.items, r.title) : '')
  const collision = duplicate(w.items, key, r.doi, r.id)
  const options = prev
    ? types
    : doc
      ? documentTypes
      : asset
        ? assetTypes
        : ['Paper', 'Article', 'Book', 'Web Reference', 'Chapter', 'Report', 'Technical Note']
  function submit(data: FormData) {
    if (!r.title.trim() || collision) return
    if (key && !keyPattern.test(key)) {
      setError('Use letters, digits, periods, dashes, colons or underscores in the key.')
      return
    }
    if (r.url && !safeUrl(r.url)) {
      setError('Enter an http or https link without credentials.')
      return
    }
    const aliases = r.aliases.filter((a) => a !== key)
    if (prev?.key && prev.key !== key) aliases.push(prev.key)
    const next: Resource = {
      ...r,
      key,
      aliases,
      doi: normalizeDoi(r.doi),
      title: r.title.trim(),
      tags: splitList(tags),
    }
    if (next.format === 'Reference') next.body = body
    if (!prev) {
      if (experiment)
        next.body =
          '# ' +
          next.title +
          '\n\n' +
          fields.map((field) => '## ' + field + '\n\n' + data.get(field)).join('\n\n') +
          '\n'
      else if (next.format === 'CSV') next.mode = 'Table'
    }
    try {
      edit((d) => {
        if (prev) Object.assign(getItem(d, r.id)!, next)
        else {
          d.items.unshift(next)
          showItem(d, next)
        }
      })
      if (!prev) {
        if (next.mode === 'Source' && !next.body && sources.includes(next.format))
          desk.requestFocus(next.id)
        open(next.id)
      }
      show(null)
      if (prev) notify('Resource updated')
    } catch (e) {
      setError(problem(e))
    }
  }
  return (
    <Dialog title={prev ? 'Edit Details' : 'New ' + (asset ? 'Research Asset' : kind)} wide>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          submit(new FormData(e.currentTarget))
        }}
      >
        <label>
          Title
          <input
            required
            maxLength={400}
            data-autofocus
            value={r.title}
            onChange={(e) => set({ ...r, title: e.target.value })}
          />
        </label>
        {!experiment && (
          <div className="field-grid">
            <label>
              Type
              <select
                value={r.type}
                onChange={(e) => {
                  const type = e.target.value
                  const next: Resource = { ...r, type }
                  if (!prev && asset)
                    next.format =
                      type === 'Code'
                        ? 'Python'
                        : type === 'Dataset'
                          ? 'CSV'
                          : type === 'Configuration'
                            ? 'JSON'
                            : 'Reference'
                  set(next)
                }}
              >
                {[...new Set([r.type, ...options])].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            {!prev && (doc || asset) ? (
              <label>
                Format
                <select value={r.format} onChange={(e) => set({ ...r, format: e.target.value })}>
                  {asset && <option value="Reference">Link and Metadata</option>}
                  {sources.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                Format
                <input readOnly value={r.format} />
              </label>
            )}
          </div>
        )}
        {experiment && (
          <div className="field-grid experiment-fields">
            {fields.map((field) => (
              <label key={field}>
                {field}
                <textarea name={field} rows={2} />
              </label>
            ))}
          </div>
        )}
        <label>
          Tags
          <input
            maxLength={1000}
            placeholder="Separate tags with commas"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
          />
        </label>
        {(prev || link || asset || r.reference) && (
          <label>
            URL
            <input
              type="url"
              maxLength={2000}
              placeholder="https://"
              value={r.url}
              onChange={(e) => set({ ...r, url: e.target.value })}
            />
          </label>
        )}
        {r.format === 'Reference' && (
          <label>
            Description
            <textarea value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
        )}
        <div className="checklist form-options">
          <label>
            <input
              type="checkbox"
              checked={r.authored}
              onChange={(e) => set({ ...r, authored: e.target.checked })}
            />
            Show in Documents as My Work
          </label>
          <label>
            <input
              type="checkbox"
              checked={r.reference}
              onChange={(e) => set({ ...r, reference: e.target.checked })}
            />
            Include in References
          </label>
        </div>
        {r.reference && (
          <>
            <label>
              Authors
              <input
                maxLength={2000}
                value={r.author}
                onChange={(e) => set({ ...r, author: e.target.value })}
              />
            </label>
            <div className="field-grid">
              <label>
                Year
                <input
                  maxLength={40}
                  value={r.year}
                  onChange={(e) => set({ ...r, year: e.target.value })}
                />
              </label>
              <label>
                Venue
                <input
                  maxLength={1000}
                  value={r.venue}
                  onChange={(e) => set({ ...r, venue: e.target.value })}
                />
              </label>
              <label>
                DOI
                <input
                  maxLength={500}
                  value={r.doi}
                  onChange={(e) => set({ ...r, doi: e.target.value })}
                />
              </label>
              <label>
                Citation Key
                <input
                  maxLength={200}
                  value={r.key}
                  placeholder={key}
                  onChange={(e) => set({ ...r, key: e.target.value })}
                />
              </label>
            </div>
            <label>
              BibTeX Entry Type
              <select value={r.bibType} onChange={(e) => set({ ...r, bibType: e.target.value })}>
                {[
                  ...new Set([
                    r.bibType,
                    'article',
                    'book',
                    'inproceedings',
                    'incollection',
                    'techreport',
                    'misc',
                    'phdthesis',
                  ]),
                ].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            {prev?.key && prev.key !== key && (
              <small>The old key will remain an alias in existing drafts.</small>
            )}
          </>
        )}
        <Memberships
          title="Projects"
          choices={w.projects.filter((p) => !p.archived).map((p) => ({ id: p.id, label: p.name }))}
          values={r.projects}
          change={(projects) => set({ ...r, projects })}
        />
        {experiment && (
          <Memberships
            title="Linked Resources"
            choices={w.items.filter((v) => !v.archived).map((v) => ({ id: v.id, label: v.title }))}
            values={r.related}
            change={(related) => set({ ...r, related })}
          />
        )}
        {(collision || error) && <p role="alert">{collision || error}</p>}
        <Buttons>
          <button className="primary" disabled={!r.title.trim() || !!collision}>
            {prev ? 'Save Changes' : 'Create ' + (asset ? 'Asset' : kind)}
          </button>
        </Buttons>
      </form>
    </Dialog>
  )
}
