import { memo } from 'react'
import { visit } from 'unist-util-visit'
import type { Root } from 'mdast'
import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import math from 'remark-math'
import katex from 'rehype-katex'
import { useStudio } from '@/studio/context'
import type { Citation } from '@/domain/citations'
import { safeUrl } from '@/domain/model'
import { locator } from '@/domain/anchors'
// A single-line $$…$$ equation in a legacy draft is also display math.
// Adjust only the parsed math node. Fenced examples and raw source stay intact.
function displayEquations() {
  return (tree: Root) =>
    visit(tree, 'inlineMath', (node) => {
      const pos = node.position
      if (
        pos &&
        pos.end.offset !== undefined &&
        pos.start.offset !== undefined &&
        pos.start.line === pos.end.line &&
        pos.end.offset - pos.start.offset === node.value.length + 4
      ) {
        node.data = { ...node.data, hProperties: { className: ['math-display'] } }
      }
    })
}
function Cite({ cite: c }: { cite: Citation }) {
  const { open } = useStudio()
  const r = c.source
  if (!r) return <span className="missing-citation">Missing source · {c.key}</span>
  const author = r.author
    .split(/, | and /)[0]
    .trim()
    .split(/\s+/)
    .at(-1)
  const name = c.asset ? r.title : [author || r.title, r.year].filter(Boolean).join(' ')
  const label = [name, c.locator || locator(c.anchor)].filter(Boolean).join(', ')
  return (
    <button
      className="citation"
      title={r.title}
      data-cite={c.key}
      onClick={() => open(r.id, c.anchor)}
    >
      {c.asset ? label : '(' + label + ')'}
    </button>
  )
}
export const SafeMarkdown = memo(function SafeMarkdown({
  text,
  refs = [],
}: {
  text: string
  refs?: Citation[]
}) {
  return (
    <Markdown
      skipHtml
      remarkPlugins={[gfm, math, displayEquations]}
      rehypePlugins={[[katex, { trust: false, maxExpand: 500, maxSize: 10, throwOnError: false }]]}
      components={{
        img: ({ alt }) => <span className="muted">[Image omitted{alt ? ' · ' + alt : ''}]</span>,
        a: ({ href, children }) => {
          const index = href?.match(/^#ros-cite-(\d+)$/)?.[1]
          const ref = index && refs[+index]
          if (ref) return <Cite cite={ref} />
          if (href?.startsWith('#user-content-')) return <a href={href}>{children}</a>
          if (!href || !safeUrl(href)) return <span>{children}</span>
          return (
            <a rel="noreferrer" href={safeUrl(href)} target="_blank">
              {children}
            </a>
          )
        },
        table: ({ children }) => (
          <div className="table-wrap">
            <table>{children}</table>
          </div>
        ),
      }}
    >
      {text}
    </Markdown>
  )
})
