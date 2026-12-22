import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { RenderTask, TextLayer } from 'pdfjs-dist'
import { loadPdf, type LoadedPdf } from '@/io/pdf'
import { problem, type Resource } from '@/domain/model'
import { Surface } from './Surface'

export function Pdf({ r, file, onReady }: { r: Resource; file: Blob; onReady: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const [document, setDocument] = useState<LoadedPdf>()
  const [width, setWidth] = useState(0)
  const [ready, setReady] = useState('')
  const [error, setError] = useState('')
  const [scanned, setScanned] = useState(false)
  const frame = r.pos + '-' + r.zoom + '-' + width
  useLayoutEffect(() => {
    if (ready === frame) onReady()
  }, [ready, frame, onReady])
  useEffect(() => {
    let closed = false,
      loaded: LoadedPdf | undefined
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.floor(entry.contentRect.width))
    })
    observer.observe(host.current!)
    loadPdf(file)
      .then((result) => {
        if (closed) {
          void result.task.destroy()
          return
        }
        loaded = result
        setDocument(result)
      })
      .catch((e) => {
        if (!closed) setError(problem(e))
      })
    return () => {
      observer.disconnect()
      closed = true
      void loaded?.task.destroy()
    }
  }, [file])
  useEffect(() => {
    if (!document || !width) return
    const node = canvas.current!,
      container = layer.current!
    let cancelled = false,
      render: RenderTask | undefined,
      text: TextLayer | undefined
    const draw = async () => {
      setReady('')
      setError('')
      const page = await document.doc.getPage(r.pos)
      if (cancelled) return
      // Fit the entire page at 100%. Limit canvas allocation independently of CSS zoom.
      const scale = (r.zoom * Math.min(width, 940)) / page.getViewport({ scale: 1 }).width
      const viewport = page.getViewport({ scale })
      const { width: w, height: h } = viewport
      if (!isFinite(h) || h <= 0 || h > 30000) throw new Error('Unsupported page dimensions.')
      const ratio = Math.min(
        window.devicePixelRatio || 1,
        2,
        Math.sqrt(16_000_000 / (w * h)),
        8192 / Math.max(w, h),
      )
      node.width = Math.floor(w * ratio)
      node.height = Math.floor(h * ratio)
      node.style.width = w + 'px'
      node.style.height = h + 'px'
      container.replaceChildren()
      container.style.setProperty('--total-scale-factor', String(scale * page.userUnit))
      render = page.render({
        canvas: node,
        viewport,
        transform: [ratio, 0, 0, ratio, 0, 0],
        annotationMode: document.pdf.AnnotationMode.DISABLE,
      })
      await render.promise
      if (cancelled) return
      const content = await page.getTextContent()
      if (cancelled) return
      text = new document.pdf.TextLayer({ textContentSource: content, viewport, container })
      await text.render()
      if (!cancelled) {
        setScanned(!text.textContentItemsStr.join('').trim())
        setReady(frame)
      }
    }
    draw().catch((e) => {
      if (!cancelled) setError(problem(e))
    })
    return () => {
      cancelled = true
      render?.cancel()
      text?.cancel()
    }
  }, [document, width, frame, r.pos, r.zoom])
  return (
    <div className="pdf-host" ref={host}>
      {error ? (
        <p role="alert">{error}</p>
      ) : ready !== frame ? (
        <p className="loading" role="status">
          Rendering page {r.pos}…
        </p>
      ) : scanned ? (
        <p className="loading">No selectable text on this page. You can add a page note.</p>
      ) : null}
      <div className="pdf-page" style={{ visibility: ready === frame ? 'visible' : 'hidden' }}>
        <canvas ref={canvas} aria-label={r.title + ', page ' + r.pos} />
        <Surface r={r} ready={ready === frame}>
          <div ref={layer} className="textLayer" />
        </Surface>
      </div>
    </div>
  )
}
