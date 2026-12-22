import {
  StreamLanguage,
  HighlightStyle,
  syntaxHighlighting,
  type StreamParser,
} from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { javascript } from '@codemirror/lang-javascript'
import { markdown } from '@codemirror/lang-markdown'
import { python } from '@codemirror/lang-python'
import { sql } from '@codemirror/lang-sql'
import { css } from '@codemirror/lang-css'
import { html } from '@codemirror/lang-html'
import { json } from '@codemirror/lang-json'
import { r } from '@codemirror/legacy-modes/mode/r'
import { julia } from '@codemirror/legacy-modes/mode/julia'
import { stex } from '@codemirror/legacy-modes/mode/stex'
import { shell } from '@codemirror/legacy-modes/mode/shell'
import { yaml } from '@codemirror/legacy-modes/mode/yaml'
import { toml } from '@codemirror/legacy-modes/mode/toml'
const bib: StreamParser<unknown> = {
  token(stream) {
    if (stream.match(/^%.*$/)) return 'comment'
    if (stream.match(/^@[a-z]+/i)) return 'keyword'
    if (stream.match(/^[a-z_]+(?=\s*=)/i)) return 'propertyName'
    if (stream.match(/^\d+/)) return 'number'
    stream.next()
    return null
  },
}
const csv: StreamParser<unknown> = {
  token(stream) {
    if (stream.match(/^"(?:[^"]|"")*"/)) return 'string'
    if (stream.match(/^-?[\d.]+(?=,|$)/)) return 'number'
    if (stream.eat(',')) return 'punctuation'
    stream.eatWhile(/[^,]/)
    return 'variableName'
  },
}
export function language(format: string) {
  switch (format) {
    case 'Markdown':
      return markdown()
    case 'LaTeX':
      return StreamLanguage.define(stex)
    case 'Python':
      return python()
    case 'JavaScript':
    case 'TypeScript':
      return javascript({ typescript: format === 'TypeScript', jsx: true })
    case 'R':
      return StreamLanguage.define(r)
    case 'Julia':
      return StreamLanguage.define(julia)
    case 'Bash':
      return StreamLanguage.define(shell)
    case 'SQL':
      return sql()
    case 'HTML':
      return html()
    case 'JSON':
      return json()
    case 'CSS':
      return css()
    case 'YAML':
      return StreamLanguage.define(yaml)
    case 'TOML':
      return StreamLanguage.define(toml)
    case 'CSV':
      return StreamLanguage.define(csv)
    case 'BibTeX':
      return StreamLanguage.define(bib)
    default:
      return []
  }
}
export const highlight = syntaxHighlighting(
  HighlightStyle.define([
    {
      tag: [tags.keyword, tags.controlKeyword, tags.meta, tags.tagName],
      color: 'var(--accent-fg)',
      fontWeight: '550',
    },
    { tag: [tags.heading, tags.strong], color: 'var(--ink)', fontWeight: '700' },
    { tag: tags.emphasis, fontStyle: 'italic' },
    { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
    {
      tag: [tags.propertyName, tags.attributeName, tags.function(tags.variableName), tags.typeName],
      color: 'var(--syntax-function)',
    },
    { tag: [tags.string, tags.url, tags.link, tags.quote], color: 'var(--syntax-string)' },
    {
      tag: [tags.number, tags.bool, tags.literal, tags.operator, tags.punctuation],
      color: 'var(--syntax-literal)',
    },
  ]),
)
