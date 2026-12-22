import { citations, citationIndex } from './citations'
import { isMember, type Workspace } from './model'
import { projectNotes } from './search'
export type Vertex = {
  id: string
  kind: 'Project' | 'Resource' | 'Note'
  label: string
  key: string
}
export type Edge = { from: Vertex; to: Vertex; verb: string }

export function graph(w: Workspace) {
  const nodes: Vertex[] = []
  const seen = new Set<string>()
  const add = (id: string, kind: Vertex['kind'], label: string) => {
    const node = { id, kind, label, key: kind + '-' + id }
    nodes.push(node)
    return node
  }
  const projects = new Map(
    w.projects
      .filter((v) => !v.archived && (!w.project || v.id === w.project))
      .map((p) => [p.id, add(p.id, 'Project', p.name)]),
  )
  const scope = w.items.filter((r) => !r.archived && isMember(r, w.project))
  const items = new Map(scope.map((r) => [r.id, add(r.id, 'Resource', r.title)]))
  const refs = citationIndex(w.items)
  const edges: Edge[] = []
  function connect(from: Vertex, verb: string, to?: Vertex) {
    if (!to) return
    const key = JSON.stringify([
      verb,
      ...(verb === 'related to' ? [from.key, to.key].sort() : [from.key, to.key]),
    ])
    if (seen.has(key)) return
    edges.push({ from, verb, to })
    seen.add(key)
  }
  for (const r of scope) {
    const from = items.get(r.id)!
    r.projects.forEach((p) => connect(from, 'belongs to', projects.get(p)))
    r.related.forEach((v) => connect(from, 'related to', items.get(v)))
    citations(r, refs).forEach(
      (c) => c.source && connect(from, c.asset ? 'links to' : 'cites', items.get(c.source.id)),
    )
  }
  for (const n of projectNotes(w)) {
    const from = add(n.id, 'Note', n.text || n.anchor.quote || 'Note')
    if (n.target) connect(from, 'annotates', items.get(n.target))
    else n.projects.forEach((p) => connect(from, 'belongs to', projects.get(p)))
  }
  return { nodes, edges }
}
