import { parse, type DefaultTreeAdapterTypes } from 'parse5'
import { limits, unpack, safePath } from './archive'
type Node = DefaultTreeAdapterTypes.Node
type Element = DefaultTreeAdapterTypes.Element
const ignore = new Set([
  'head',
  'script',
  'style',
  'link',
  'iframe',
  'object',
  'embed',
  'svg',
  'noscript',
  'template',
  'audio',
  'video',
  'form',
  'canvas',
])
const blocks = new Set(
  'p h1 h2 h3 h4 h5 h6 li tr th td br hr article section div pre blockquote figcaption'.split(' '),
)

// parse5 builds plain objects. No document, image, script, stylesheet, or frame gets loaded.
export function htmlText(source: string) {
  const parts: string[] = []
  function walk(node: Node, depth = 0) {
    if (depth > 256) throw new Error('HTML nesting is too deep.')
    if ('tagName' in node && ignore.has(node.tagName)) return
    if ('value' in node && node.nodeName === '#text') parts.push(node.value.replace(/\s+/g, ' '))
    const boundary = 'tagName' in node && blocks.has(node.tagName)
    if (boundary) parts.push('\n')
    if ('childNodes' in node) for (const child of node.childNodes) walk(child, depth + 1)
    if (boundary) parts.push('\n')
  }
  walk(parse(source))
  return parts
    .join('')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .join('\n')
}
function elements(source: string) {
  const result: Element[] = []
  const stack: Node[] = [parse(source)]
  while (stack.length) {
    const n = stack.pop()!
    if ('tagName' in n) result.push(n)
    if ('childNodes' in n)
      for (let i = n.childNodes.length - 1; i >= 0; i--) stack.push(n.childNodes[i])
  }
  return result
}
const attr = (node: Element | undefined, name: string) =>
  node?.attrs.find((a) => a.name === name)?.value ?? ''
function member(from: string, path: string) {
  const href = decodeURIComponent(path.split('#')[0])
  if (!href || href.startsWith('/') || /[:\\]/.test(href)) throw new Error('Unsafe EPUB path.')
  const parts = from.split('/').slice(0, -1)
  for (const p of href.split('/')) {
    if (p === '..') {
      if (!parts.length) throw new Error('EPUB path escapes the book.')
      parts.pop()
    } else if (p !== '.') parts.push(p)
  }
  const result = parts.join('/')
  if (!safePath(result)) throw new Error('Invalid EPUB chapter.')
  return result
}
export async function epub(blob: Blob) {
  const entries = await unpack(blob, 'book')
  if (entries.has('META-INF/encryption.xml'))
    throw new Error('Protected or encrypted EPUBs are unsupported.')
  async function read(path: string) {
    const file = entries.get(path)
    if (!file) throw new Error('Missing EPUB file ' + path)
    if (file.size > limits.text) throw new Error('EPUB chapter exceeds 4 MiB.')
    return file.text()
  }
  const roots = elements(await read('META-INF/container.xml'))
  const pkg = attr(
    roots.find((n) => n.tagName === 'rootfile'),
    'full-path',
  )
  if (!safePath(pkg)) throw new Error('Missing or unsafe EPUB package.')
  const nodes = elements(await read(pkg))
  const items = new Map(
    nodes.filter((n) => n.tagName === 'item').map((n) => [attr(n, 'id'), attr(n, 'href')]),
  )
  const index: string[] = []
  let total = 0
  for (const ref of nodes.filter((n) => n.tagName === 'itemref')) {
    const href = items.get(attr(ref, 'idref'))
    if (!href) throw new Error('Invalid EPUB reading order.')
    const chapter = htmlText(await read(member(pkg, href)))
    total += chapter.length
    if (total > limits.text) throw new Error('EPUB text exceeds 4 MiB.')
    index.push(chapter)
  }
  if (!index.some(Boolean)) throw new Error('EPUB has no readable chapters.')
  return index
}
