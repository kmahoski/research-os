import { useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowsLeftRight,
  CaretLeft,
  CaretRight,
  FolderSimple,
  Note,
  Files,
  Graph,
} from '@phosphor-icons/react'
import { countLabel } from '@/ui/labels'
import { usePageValue } from './viewMemory'
import { graph, type Vertex } from '@/domain/graph'
import { byId } from '@/domain/model'
import { useStudio } from './context'
import { Scope } from './Resources'
import { Action, Empty } from '@/ui/primitives'

const kindIcons = { Project: FolderSimple, Resource: Files, Note }
const pageSize = 10
const edgePageSize = 80
function short(s: string, n = 68) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s
}

type Neighbour = { node: Vertex; verbs: string[] }

function ConnectionsMap({
  hub,
  center,
  links,
  visit,
  choose,
}: {
  hub: Ref<HTMLButtonElement>
  center: Vertex
  links: Neighbour[]
  visit: () => void
  choose: (n: Vertex) => void
}) {
  const [active, setActive] = useState('')
  const even = Math.ceil(links.length / 2)
  const height = Math.max(256, even * 79 + 30)
  const positions = links.map(({ node, verbs }, index) => {
    const right = index % 2 === 1
    const rows = right ? links.length - even : even
    const y = ((Math.floor(index / 2) + 0.5) * height) / rows
    const start = right ? 62 : 38
    const end = right ? 72 : 28
    const mid = (start + end) / 2
    return {
      node,
      verb: verbs.join(' · '),
      y,
      right,
      path:
        'M ' +
        start +
        ' ' +
        height / 2 +
        ' C ' +
        mid +
        ' ' +
        height / 2 +
        ' ' +
        mid +
        ' ' +
        y +
        ' ' +
        end +
        ' ' +
        y,
    }
  })
  const MainIcon = kindIcons[center.kind]
  return (
    <div className="graph-board" role="group" aria-label={'Connections of ' + center.label}>
      <div className="map" style={{ minHeight: height }}>
        <svg viewBox={'0 0 100 ' + height} preserveAspectRatio="none" aria-hidden="true">
          {positions.map(({ path, node }) => (
            <path
              key={node.key}
              className={active === node.key ? 'lit' : ''}
              vectorEffect="non-scaling-stroke"
              d={path}
            />
          ))}
        </svg>
        <button ref={hub} className="hub" onClick={visit} title={'Open ' + center.label}>
          <span className="sr-only">Open </span>
          <span>
            <MainIcon size={15} weight="duotone" />
            {center.kind}
            <ArrowUpRight size={14} />
          </span>
          <strong>{short(center.label, 90)}</strong>
        </button>
        {positions.map(({ node, verb, right, y }) => {
          const Icon = kindIcons[node.kind]
          return (
            <button
              key={node.key}
              title={'Explore ' + node.label + ' · ' + verb}
              className={'neighbour ' + (right ? 'east' : 'west')}
              style={{ top: (100 * y) / height + '%' }}
              onMouseEnter={() => setActive(node.key)}
              onMouseLeave={() => setActive('')}
              onFocus={() => setActive(node.key)}
              onBlur={() => setActive('')}
              onClick={() => {
                setActive('')
                choose(node)
              }}
            >
              <span className="sr-only">Explore {node.kind} </span>
              <span className={'node-symbol ' + node.kind}>
                <Icon size={17} weight="duotone" />
              </span>
              <span className="grow">
                <small className="truncate">{verb}</small>
                <strong className="truncate">{short(node.label, 96)}</strong>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

const inverse: Record<string, string> = {
  'belongs to': 'Contains',
  annotates: 'Annotated by',
  cites: 'Cited by',
  'links to': 'Linked from',
  'related to': 'Related to',
}
export function KnowledgeGraph() {
  const { w, open, go, edit, show } = useStudio()
  const { nodes, edges } = useMemo(() => graph(w), [w])
  const [path, setPath] = usePageValue('path', [])
  const [offset, page] = usePageValue('offset', 0)
  const [kind, setKind] = usePageValue('kind', '')
  const [limit, more] = usePageValue('limit', edgePageSize)
  const hub = useRef<HTMLButtonElement>(null)
  const explore = useRef<HTMLSelectElement>(null)
  const returnToCenter = useRef(false)
  useLayoutEffect(() => {
    // A graph action can remove the button that had keyboard focus.
    if (returnToCenter.current) {
      returnToCenter.current = false
      const target = hub.current ?? explore.current
      target?.focus()
    }
  })
  const root = nodes.find((n) => n.key === 'Resource-' + w.active) ?? nodes[0]
  const center = nodes.find((n) => n.key === path.at(-1)) ?? root
  const neighbours = new Map<string, Neighbour>()
  const focus = edges.filter((edge) => {
    if (edge.from !== center && edge.to !== center) return false
    const outgoing = edge.from === center
    const node = outgoing ? edge.to : edge.from
    if (kind && node.kind !== kind) return false
    const verb = outgoing
      ? edge.verb.charAt(0).toUpperCase() + edge.verb.slice(1)
      : (inverse[edge.verb] ?? edge.verb)
    const old = neighbours.get(node.key)
    if (!old) neighbours.set(node.key, { node, verbs: [verb] })
    else if (verb === 'Related to') old.verbs.push(verb)
    else old.verbs.unshift(verb)
    return true
  })
  const links = [...neighbours.values()].sort(
    (a, b) => a.verbs[0].localeCompare(b.verbs[0]) || a.node.label.localeCompare(b.node.label),
  )
  const start = offset < links.length ? offset : 0
  const visible = links.slice(start, start + pageSize)
  function choose(n: Vertex, focus = true) {
    if (n === center) return
    returnToCenter.current = focus
    more(edgePageSize)
    setPath([...path.slice(-29), n.key])
    setKind('')
    page(0)
  }
  function visit(node: Vertex) {
    if (node.kind === 'Resource') open(node.id)
    if (node.kind === 'Note') {
      const note = byId(w.notes, node.id)!
      if (note.target) open(note.target, note.anchor)
      else show({ name: 'Note', id: note.id })
    }
    if (node.kind === 'Project') {
      edit((d) => {
        d.project = node.id
      })
      go('Projects')
    }
  }
  return (
    <div className="page-body graph-page">
      <div className="page-heading">
        <h1>Knowledge Graph</h1>
        <div className="filters">
          <Scope />
        </div>
      </div>
      {!center ? (
        <Empty title="No Connections Yet">
          <p>Add a project, resource or note to explore its links here.</p>
        </Empty>
      ) : (
        <>
          <div className="filters graph-filters">
            <Action
              label="Previous Graph Node"
              icon={ArrowLeft}
              disabled={!path.length}
              onClick={() => {
                returnToCenter.current = true
                more(edgePageSize)
                setPath(path.slice(0, -1))
                setKind('')
                page(0)
              }}
            />
            <select
              className="grow"
              ref={explore}
              aria-label="Explore Connections"
              value={center.key}
              onChange={(e) =>
                choose(
                  nodes.find((n) => n.key === e.target.value)!,
                  false,
                )
              }
            >
              {nodes.map((n) => (
                <option key={n.key} value={n.key}>
                  {n.kind} · {short(n.label)}
                </option>
              ))}
            </select>
            <select
              aria-label="Connection Type"
              value={kind}
              onChange={(e) => {
                more(edgePageSize)
                setKind(e.target.value)
                page(0)
              }}
            >
              <option value="">All Connections</option>
              <option value="Project">Projects</option>
              <option value="Resource">Resources</option>
              <option value="Note">Notes</option>
            </select>
          </div>
          {links.length > 0 ? (
            <>
              <ConnectionsMap
                hub={hub}
                center={center}
                links={visible}
                choose={choose}
                visit={() => visit(center)}
              />
              <div className="graph-meta">
                <small>
                  <Graph size={16} /> Choose a connection to explore it. Open the central item to
                  view it.
                </small>
                {links.length > pageSize && (
                  <div className="row">
                    <Action
                      icon={CaretLeft}
                      label="Previous Connections"
                      disabled={!start}
                      onClick={() => {
                        returnToCenter.current = true
                        page(start - pageSize)
                      }}
                    />
                    <span aria-live="polite">
                      {start + 1}–{start + visible.length} of {countLabel(links.length, 'item')}
                    </span>
                    <Action
                      icon={CaretRight}
                      label="Next Connections"
                      disabled={start + pageSize >= links.length}
                      onClick={() => {
                        returnToCenter.current = true
                        page(start + pageSize)
                      }}
                    />
                  </div>
                )}
              </div>
            </>
          ) : (
            <Empty title="No Connections Found">
              <p>
                {kind
                  ? 'Try another connection type.'
                  : 'Open the item and link another resource in Related.'}
              </p>
              <button className="secondary" onClick={() => visit(center)}>
                Open {center.kind}
                <ArrowUpRight />
              </button>
            </Empty>
          )}
          {!!focus.length && (
            <>
              <h2 className="graph-heading">
                Connections{' '}
                <span>
                  {countLabel(links.length, 'item')} · {countLabel(focus.length, 'relationship')}
                </span>
              </h2>
              <ul className="edge-list">
                {focus.slice(0, limit).map((e, i) => (
                  <li key={i}>
                    <button title={e.from.label} onClick={() => visit(e.from)}>
                      {short(e.from.label, 100)}
                    </button>
                    <span>
                      {e.verb === 'related to' && <ArrowsLeftRight size={14} />} {e.verb}
                    </span>
                    <button title={e.to.label} onClick={() => visit(e.to)}>
                      {short(e.to.label, 100)}
                    </button>
                  </li>
                ))}
              </ul>
              {focus.length > limit && (
                <button
                  className="secondary more-results"
                  onClick={() => more(limit + edgePageSize)}
                >
                  Show More Connections · {focus.length - limit} remaining
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
