import { limits } from './archive'

export async function loadPdf(blob: Blob) {
  const pdf = await import('pdfjs-dist')
  const base = location.origin + '/pdfjs/'
  pdf.GlobalWorkerOptions.workerSrc = base + 'build/pdf.worker.min.mjs'
  const task = pdf.getDocument({
    data: new Uint8Array(await blob.arrayBuffer()),
    enableXfa: false,
    verbosity: pdf.VerbosityLevel.ERRORS,
    cMapUrl: base + 'cmaps/',
    cMapPacked: true,
    wasmUrl: base + 'wasm/',
    standardFontDataUrl: base + 'standard_fonts/',
    iccUrl: base + 'iccs/',
    maxImageSize: 32_000_000,
    canvasMaxAreaInBytes: 64 * 1024 * 1024,
  })
  try {
    const doc = await task.promise
    return { pdf, doc, task }
  } catch (error) {
    await task.destroy()
    if (error instanceof Error && error.name === 'PasswordException')
      throw new Error('Locked PDF. Import an unlocked copy.')
    throw new Error('Could not read this PDF. It may be damaged or locked.')
  }
}
export type LoadedPdf = Awaited<ReturnType<typeof loadPdf>>
export async function indexPdf(blob: Blob) {
  const { doc, task } = await loadPdf(blob)
  const index: string[] = []
  let total = 0
  try {
    if (doc.numPages > 5000) throw new Error('PDF exceeds the 5,000 page limit.')
    for (let n = 1; n <= doc.numPages && total < limits.text; n++) {
      const page = await doc.getPage(n)
      const content = await page.getTextContent()
      const text = content.items
        .map((x) => ('str' in x ? x.str + (x.hasEOL ? '\n' : '') : ''))
        .join('')
        .trim()
      index.push(text.slice(0, limits.text - total))
      total += text.length
      page.cleanup()
    }
    return { count: doc.numPages, index }
  } finally {
    await task.destroy()
  }
}
