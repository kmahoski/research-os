import { useState } from 'react'
import { ArrowRight } from '@phosphor-icons/react'
type Point = [number, number]
type Edge = [number, number]
const residue: Point[] = [
  [15, 64],
  [27, 36],
  [52, 26],
  [62, 56],
  [39, 81],
  [72, 92],
  [91, 68],
  [102, 35],
  [126, 50],
  [123, 88],
  [146, 70],
  [79, 18],
]
const bonds: Edge[] = [
  [0, 1],
  [0, 4],
  [1, 2],
  [1, 3],
  [2, 3],
  [3, 4],
  [4, 5],
  [3, 5],
  [5, 6],
  [6, 7],
  [3, 6],
  [2, 11],
  [11, 7],
  [7, 8],
  [6, 8],
  [6, 9],
  [8, 9],
  [8, 10],
  [9, 10],
  [7, 3],
]
const shades = [
  '#655bea',
  '#80a0fb',
  '#31b4a5',
  '#8e86ef',
  '#655bea',
  '#82a2ef',
  '#35b4a7',
  '#5b50d7',
  '#88a8ef',
  '#655bea',
  '#37b4a2',
  '#655bea',
]
function Network({ points, edges }: { points: Point[]; edges: Edge[] }) {
  return (
    <>
      {edges.map(([a, b], i) => (
        <line
          key={i}
          x1={points[a][0]}
          y1={points[a][1]}
          x2={points[b][0]}
          y2={points[b][1]}
          stroke="#8993c3"
          strokeWidth="2.6"
        />
      ))}
      {points.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={7.8}
          stroke="var(--paper)"
          strokeWidth="1.6"
          fill={shades[i]}
        />
      ))}
    </>
  )
}
export function Pipeline() {
  return (
    <figure className="pipeline" aria-label="Graph classification pipeline">
      <div
        className="flow-figure"
        role="img"
        aria-label="A network of residues passes through connected layers. Node vectors are pooled into a single representation for classification."
      >
        <div>
          <svg viewBox="0 0 160 110">
            <Network points={residue} edges={bonds} />
          </svg>
          Residue graph
        </div>
        <ArrowRight size={22} />
        <div>
          <svg viewBox="0 0 160 110">
            {[0, 1, 2].map((col) => (
              <g key={col}>
                {[0, 1, 2, 3].map((row) => (
                  <g key={row}>
                    {col < 2 &&
                      [0, 1, 2, 3].map((next) => (
                        <line
                          key={next}
                          x1={30 + col * 50}
                          x2={80 + col * 50}
                          y1={16 + row * 26}
                          y2={16 + next * 26}
                          stroke="#a8afd4"
                          strokeWidth="1.3"
                        />
                      ))}{' '}
                  </g>
                ))}
              </g>
            ))}
            {[0, 1, 2].map((col) => (
              <g key={col}>
                {[0, 1, 2, 3].map((row) => (
                  <circle
                    key={row}
                    cx={30 + col * 50}
                    cy={16 + row * 26}
                    r="8.4"
                    fill={['#8aa5f6', '#665be5', '#38b4a8'][col]}
                    stroke="var(--paper)"
                    strokeWidth="1.5"
                  />
                ))}
              </g>
            ))}
          </svg>
          Message passing
        </div>
        <ArrowRight size={22} />
        <div>
          <svg viewBox="0 0 148 110">
            {[0.4, 0.85, 0.63, 0.24, 0.7, 0.48, 0.98, 0.52].map((alpha, i) => (
              <rect
                x={12 + i * 16}
                y={32}
                width={14}
                height={46}
                rx={3}
                key={i}
                fill="#6155ea"
                opacity={alpha}
              />
            ))}
          </svg>
          Graph readout
        </div>
        <ArrowRight size={22} />
        <div>
          <svg viewBox="0 0 135 110">
            {[31, 72, 46].map((v, i) => (
              <rect
                x={19 + 36 * i}
                y={92 - v}
                height={v}
                width="24"
                key={i}
                fill={['#a5b8fa', '#5e53dd', '#39b4a8'][i]}
                rx="4"
              />
            ))}
          </svg>
          Classification
        </div>
      </div>
      <figcaption>
        <strong>Figure 1.</strong> From a residue graph to a graph-level prediction.
      </figcaption>
    </figure>
  )
}

const ring: Edge[] = Array.from({ length: 6 }, (_, i) => [i, (i + 1) % 6])
const triangles: Edge[] = [
  [0, 1],
  [1, 2],
  [2, 0],
  [3, 4],
  [4, 5],
  [5, 3],
]
function stats(edges: Edge[], rounds: number) {
  const nodes = [0, 1, 2, 3, 4, 5]
  const adjacent = nodes.map((i) =>
    edges.filter((e) => e.includes(i)).map(([a, b]) => (a === i ? b : a)),
  )
  const mean = (v: number[]) => v.reduce((sum, n) => sum + n, 0) / v.length
  let values = nodes.map(() => Number(1))
  for (let round = 0; round < rounds; round++)
    values = adjacent.map((list) => mean(list.map((i) => values[i])))
  const count =
    edges.reduce(
      (sum, [a, b]) => sum + adjacent[a].filter((i) => adjacent[b].includes(i)).length,
      0,
    ) / 3
  return { count, readout: mean(values), degree: adjacent[0].length }
}
export function Explorer() {
  const [rounds, setRounds] = useState(1)
  const [triangle, setTriangle] = useState(false)
  return (
    <section className="explorer">
      <h2>Ring or Two Triangles?</h2>
      <p>
        Each node starts at one. In each round, replace it with the mean of its two neighbors.
        Switch graphs and change the number of rounds.
      </p>
      <div className="row wrap">
        <button className="secondary" aria-pressed={!triangle} onClick={() => setTriangle(false)}>
          Six-Node Ring
        </button>
        <button className="secondary" aria-pressed={triangle} onClick={() => setTriangle(true)}>
          Two Triangles
        </button>
      </div>
      <svg
        viewBox="0 0 240 132"
        role="img"
        aria-label={
          (triangle ? 'Two disconnected triangles' : 'A six-node ring') +
          ', each node has value one.'
        }
      >
        <Network
          points={
            triangle
              ? [
                  [18, 97],
                  [58, 26],
                  [98, 97],
                  [142, 97],
                  [182, 26],
                  [222, 97],
                ]
              : [
                  [62, 66],
                  [91, 16],
                  [149, 16],
                  [178, 66],
                  [149, 116],
                  [91, 116],
                ]
          }
          edges={triangle ? triangles : ring}
        />
      </svg>
      <label>
        Averaging Rounds · {rounds}
        <input
          type="range"
          min={0}
          max={8}
          value={rounds}
          onChange={(e) => setRounds(+e.target.value)}
        />
      </label>
      <table>
        <caption>Illustrative baseline after {rounds} rounds</caption>
        <thead>
          <tr>
            <th>Graph</th>
            <th>Degree</th>
            <th>Mean</th>
            <th>Triangles</th>
          </tr>
        </thead>
        <tbody>
          {[ring, triangles].map((edges, i) => {
            const s = stats(edges, rounds)
            return (
              <tr key={i} className={Boolean(i) === triangle ? 'selected' : ''}>
                <th>{i ? 'Two triangles' : 'Ring'}</th>
                <td>{s.degree}</td>
                <td>{s.readout}</td>
                <td>{s.count}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p>
        The mean stays one in both cases. Counting triangles distinguishes these graphs. This is a
        calculation on fictional data.
      </p>
    </section>
  )
}
