import type { Resource } from '@/domain/model'
import type { Citation } from '@/domain/citations'

function latexToMarkdown(source: string) {
  const lines = source.split('\n')
  let verbatim = false
  return lines
    .map((line) => {
      if (/\\begin\{(verbatim\*?|lstlisting|minted)\}/.test(line)) {
        verbatim = true
        return '~~~'
      }
      if (/\\end\{(verbatim\*?|lstlisting|minted)\}/.test(line)) {
        verbatim = false
        return '~~~'
      }
      if (verbatim) return line
      return line
        .replace(
          /\\(chapter|section|subsection|subsubsection)\*?\{([^{}]+)\}/g,
          (_, cmd, label) =>
            '\n' +
            (cmd === 'subsection' ? '##' : cmd === 'subsubsection' ? '###' : '#') +
            ' ' +
            label +
            '\n',
        )
        .replace(/\\textbf\{([^{}]+)\}/g, '**$1**')
        .replace(/\\(?:emph|textit)\{([^{}]+)\}/g, '*$1*')
        .replace(/\\\[/g, () => '$$')
        .replace(/\\\]/g, () => '$$')
        .replace(/\\[()]/g, '$')
        .replace(/\\(?:begin|end)\{equation\*?\}/g, () => '$$')
    })
    .join('\n')
}
export function previewText(doc: Resource, cites: Citation[]) {
  let start = 0
  const chunks: string[] = []
  for (const [i, c] of cites.entries()) {
    chunks.push(doc.body.slice(start, c.offset), '[citation](#ros-cite-' + i + ')')
    start = c.offset + c.token.length
  }
  chunks.push(doc.body.slice(start))
  const source = chunks.join('')
  return doc.format === 'LaTeX' ? latexToMarkdown(source) : source
}
