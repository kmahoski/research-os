import { useEffect, useState } from 'react'
import type { Resource } from '@/domain/model'
import { problem, safeUrl } from '@/domain/model'
import { attachment } from '@/storage/library'
import { useStudio } from '@/studio/context'
import { Surface } from './Surface'
import { Pdf } from './Pdf'

export function Media({ r, onReady }: { r: Resource; onReady: () => void }) {
  const { session, show } = useStudio()
  const [file, setFile] = useState<Blob>()
  const [src, setSrc] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    if (!r.attached || !['PDF', 'Image'].includes(r.format)) return
    let cancelled = false,
      url = ''
    Promise.resolve(session.pending(r.id) ?? attachment(session.key, r.id))
      .then((blob) => {
        if (cancelled) return
        if (r.format === 'Image') {
          url = URL.createObjectURL(blob)
          setSrc(url)
        }
        setFile(blob)
      })
      .catch((e) => setError(problem(e)))
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [r.id, r.attached, r.format, session])
  if (error) return <p role="alert">{error}</p>
  if (r.format === 'PDF')
    return file ? (
      <Pdf r={r} file={file} onReady={onReady} />
    ) : (
      <p role="status">{r.attached ? 'Opening PDF…' : 'Missing PDF attachment'}</p>
    )
  return (
    <article
      className="paper-sheet"
      style={{ fontSize: 'calc(var(--reading-size) * ' + r.zoom + ')' }}
    >
      <div className="rubric">
        {r.type} · {r.format}
      </div>
      <Surface r={r}>
        <h1>{r.title}</h1>
        <p>{r.author}</p>
        <p>
          {r.venue} {r.year}
        </p>
        {r.format === 'EPUB' &&
          r.index[r.pos - 1]?.split('\n').map((line, i) => <p key={i}>{line}</p>)}
        {r.format === 'Image' && !r.attached && <p role="status">Missing image attachment</p>}
        {r.format === 'Image' && src && (
          <img
            src={src}
            style={{ width: r.zoom * 100 + '%' }}
            alt={r.title}
            onLoad={onReady}
            onError={() =>
              setError('Unable to display this image. The original is available in Export.')
            }
          />
        )}
        {r.body && <p style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>}
      </Surface>
      {safeUrl(r.url) && (
        <p>
          <a href={safeUrl(r.url)} target="_blank" rel="noreferrer">
            Open External Link
          </a>
        </p>
      )}
      {r.doi && <p>DOI · {r.doi}</p>}
      <button className="secondary" onClick={() => show({ name: 'Resource', item: r.id })}>
        Edit Details
      </button>
    </article>
  )
}
